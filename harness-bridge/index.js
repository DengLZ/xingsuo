/**
 * Morph AI bridge — a tiny Host-only DSH bundle that shares the configured Harness
 * model route with a companion localhost app over token-protected loopback routes.
 * It intentionally does not expose tools, sessions, providers, or credential data.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const name = "morph-ai-bridge";
export const inject = ["llm", "agentDefaultModel", "webServer"];

const ROUTE_HEALTH = "/morph-ai/health";
const ROUTE_COMPLETE = "/morph-ai/complete";
const MAX_BODY_BYTES = 2_000_000;
const MAX_INPUT_CHARS = 1_200_000;
const DEFAULT_TOKEN_FILE = fileURLToPath(new URL("../data/.harness-bridge-token", import.meta.url));

function ensureToken(tokenFile) {
  const file = path.resolve(tokenFile);
  try {
    const existing = fs.readFileSync(file, "utf8").trim();
    if (existing.length >= 32) return;
  } catch {
    /* create below */
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
  try { fs.chmodSync(file, 0o600); } catch { /* best effort */ }
}

function loadToken(tokenFile) {
  try { return fs.readFileSync(tokenFile, "utf8").trim(); } catch { return ""; }
}

function sendJson(res, status, payload) {
  if (res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function authorized(req, expected) {
  if (typeof req.headers.origin === "string" && req.headers.origin.length > 0) return false;
  if (!expected) return false;
  const header = req.headers.authorization;
  if (typeof header !== "string" || !header.startsWith("Bearer ")) return false;
  const got = Buffer.from(header.slice(7).trim());
  const want = Buffer.from(expected);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request body too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function flattenMessages(messages) {
  const systemParts = [];
  const turns = [];
  for (const m of messages) {
    if (m.role === "system") systemParts.push(m.content);
    else if (m.role === "user") turns.push(m.content);
    else if (m.role === "assistant") turns.push(`[Previous assistant reply]\n${m.content}`);
    else throw Object.assign(new Error("Unsupported message role"), { status: 400 });
  }
  return { system: systemParts.join("\n\n"), user: turns.join("\n\n") };
}

export function apply(ctx, config = {}) {
  const tokenFile = path.resolve(config.tokenFile || process.env.MORPH_BRIDGE_TOKEN_FILE || DEFAULT_TOKEN_FILE);
  ensureToken(tokenFile);
  const disposers = [];
  let active = 0;

  const healthHandler = async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") return sendJson(res, 405, { error: "Method not allowed" });
    if (!authorized(req, loadToken(tokenFile))) return sendJson(res, 401, { error: "Unauthorized" });
    try {
      const selection = ctx.agentDefaultModel.currentSelection();
      let modelInfo = null;
      try {
        const info = await ctx.llm.resolveModelInfo(selection.provider, selection.model);
        modelInfo = { id: info.id ?? selection.model, provider: info.provider ?? selection.provider, reasoning: info.reasoning ?? null, maxOutputTokens: info.maxOutputTokens ?? null };
      } catch { /* capability metadata is optional */ }
      return sendJson(res, 200, {
        ok: true,
        bridge: "morph-ai-bridge",
        bridgeVersion: "1.0.0",
        selection: { provider: selection.provider, model: selection.model, reasoningEffort: selection.reasoningEffort ?? null },
        providers: ctx.llm.listProviders().map((p) => (typeof p === "string" ? p : p.id ?? p.name ?? String(p))),
        modelInfo,
        reasoningOptions: modelInfo?.reasoning?.efforts?.map((e) => e.id) ?? [],
        activeRequests: active,
      });
    } catch (err) {
      ctx.logger?.("morph-ai-bridge")?.warn?.("health failed", err);
      return sendJson(res, 500, { error: err instanceof Error ? err.message : "Health check failed" });
    }
  };

  const completeHandler = async (req, res) => {
    if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
    if (!authorized(req, loadToken(tokenFile))) return sendJson(res, 401, { error: "Unauthorized" });
    if (active >= 4) return sendJson(res, 429, { error: "Harness AI bridge is handling too many concurrent requests. Please retry shortly." });
    let payload;
    try {
      const raw = await readBody(req);
      payload = JSON.parse(raw);
    } catch (err) {
      return sendJson(res, err?.status ?? 400, { error: err?.status === 413 ? "Request body exceeds 2 MB" : "Invalid JSON request body" });
    }
    try {
      if (!payload || !Array.isArray(payload.messages) || payload.messages.length === 0) throw Object.assign(new Error("messages must be a non-empty array"), { status: 400 });
      const messages = payload.messages.map((m) => {
        if (!m || typeof m !== "object" || typeof m.content !== "string") throw Object.assign(new Error("Each message needs a string content"), { status: 400 });
        return { role: m.role, content: m.content };
      });
      const totalChars = messages.reduce((n, m) => n + m.content.length, 0);
      if (totalChars > MAX_INPUT_CHARS) throw Object.assign(new Error("Conversation is too large for the bridge"), { status: 413 });
      const { system, user } = flattenMessages(messages);
      if (!user.trim()) throw Object.assign(new Error("At least one user message is required"), { status: 400 });
      const selection = ctx.agentDefaultModel.currentSelection();
      const maxTokens = Math.max(64, Math.min(32768, Number.isFinite(Number(payload.maxTokens)) ? Math.round(Number(payload.maxTokens)) : 4096));
      const temperature = Math.max(0, Math.min(2, Number.isFinite(Number(payload.temperature)) ? Number(payload.temperature) : 0.4));
      let reasoningEffort = selection.reasoningEffort;
      if (typeof payload.reasoningEffort === "string" && payload.reasoningEffort.trim()) {
        const requested = payload.reasoningEffort.trim();
        try {
          const info = await ctx.llm.resolveModelInfo(selection.provider, selection.model);
          const allowed = info?.reasoning?.efforts?.map((e) => e.id) ?? [];
          if (allowed.length > 0 && !allowed.includes(requested)) throw Object.assign(new Error(`Unsupported reasoning effort for this model. Allowed: ${allowed.join(", ")}`), { status: 400 });
        } catch (err) {
          if (err?.status === 400) throw err;
        }
        reasoningEffort = requested;
      }

      const abort = new AbortController();
      const onClose = () => { if (!res.writableEnded) abort.abort(); };
      res.on("close", onClose);
      active += 1;
      const started = Date.now();
      let text = "";
      let blockText = "";
      let reasoningChars = 0;
      let finish = null;
      let usage = null;
      try {
        const request = {
          provider: selection.provider,
          model: selection.model,
          ...(reasoningEffort ? { reasoningEffort } : {}),
          messages: [{ role: "user", content: [{ type: "text", text: user }] }],
          ...(system ? { system } : {}),
          maxTokens,
          temperature,
          signal: abort.signal,
        };
        for await (const chunk of ctx.llm.stream(request)) {
          if (!chunk || typeof chunk !== "object") continue;
          if (chunk.type === "text-delta" && typeof chunk.text === "string") text += chunk.text;
          else if (chunk.type === "reasoning-delta" && typeof chunk.text === "string") reasoningChars += chunk.text.length;
          else if (chunk.type === "block-end" && chunk.block?.type === "text" && typeof chunk.block.text === "string") blockText = chunk.block.text;
          else if (chunk.type === "usage") usage = chunk.usage ?? null;
          else if (chunk.type === "finish") finish = chunk.reason ?? null;
        }
      } finally {
        active -= 1;
        res.off("close", onClose);
      }
      if (finish && (finish.kind === "error" || finish.kind === "aborted")) {
        const failure = finish.failure ?? {};
        return sendJson(res, 502, { error: String(failure.message || "Harness model call failed"), code: failure.code, providerStatus: failure.status, provider: selection.provider, model: selection.model, finish: finish.kind, reasoningChars });
      }
      if (!text.trim() && blockText.trim()) text = blockText;
      if (!text.trim()) return sendJson(res, 502, { error: "Harness model returned no text", provider: selection.provider, model: selection.model, finish: finish?.kind ?? null, reasoningChars, maxTokens, reasoningEffort });
      return sendJson(res, 200, {
        text,
        provider: selection.provider,
        model: selection.model,
        reasoningEffort: reasoningEffort ?? null,
        finish: finish?.kind ?? "stop",
        usage,
        reasoningChars,
        durationMs: Date.now() - started,
      });
    } catch (err) {
      const status = err?.status && err.status >= 400 && err.status < 500 ? err.status : 500;
      if (status === 500) ctx.logger?.("morph-ai-bridge")?.warn?.("complete failed", err);
      return sendJson(res, status, { error: err instanceof Error ? err.message : "Bridge request failed" });
    }
  };

  disposers.push(ctx.webServer.register({ kind: "exact", path: ROUTE_HEALTH, auth: "anonymous", handler: healthHandler }));
  disposers.push(ctx.webServer.register({ kind: "exact", path: ROUTE_COMPLETE, auth: "anonymous", handler: completeHandler }));
  ctx.logger?.("morph-ai-bridge")?.info?.(`registered ${ROUTE_HEALTH} and ${ROUTE_COMPLETE}`);
  ctx.effect(() => () => { for (const dispose of disposers) { try { dispose(); } catch { /* ignore */ } } });
}

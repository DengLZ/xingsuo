/**
 * Client for the local "Morph AI bridge" DSH Host bundle (harness-bridge/ in this repo).
 * It lets the studio share the Harness account + currently selected default model without
 * copying credentials. Both processes are on loopback; the bridge requires a bearer token
 * stored in data/.harness-bridge-token (mode 0600).
 */
import fs from "node:fs";
import path from "node:path";
import type { PromptMessage, CompletionOptions } from "./providers";

export interface HarnessHealth {
  ok: boolean;
  bridge: string;
  bridgeVersion: string;
  selection: { provider: string; model: string; reasoningEffort: string | null };
  providers: string[];
  modelInfo?: unknown;
  activeRequests?: number;
}

export class HarnessBridgeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HarnessBridgeError";
  }
}

function bridgeBaseUrl(): string {
  const raw = process.env.MORPH_HARNESS_URL || process.env.DSH_WEB_URL || "http://127.0.0.1:58686";
  return raw.replace(/\/+$/, "");
}

function tokenFilePath(): string {
  return path.resolve(process.env.MORPH_HARNESS_TOKEN_FILE || path.join(process.cwd(), "data", ".harness-bridge-token"));
}

function readBridgeToken(): string {
  try {
    return fs.readFileSync(tokenFilePath(), "utf8").trim();
  } catch {
    return "";
  }
}

function describeBridgeFailure(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || err.name === "AbortError") return "Harness AI 响应超时，请稍后重试，或换用更快的 Harness 默认模型。";
    if (/fetch failed|ECONNREFUSED|ENOTFOUND|network|other side closed/i.test(err.message)) {
      return `无法连接本机 Harness AI 桥接（${bridgeBaseUrl()}）。请确认 DeepSeek Harness 正在运行，并已在插件管理中启用「Morph AI 共享桥」。`;
    }
  }
  return "调用 Harness AI 失败，请稍后重试。";
}

async function parseBridgeResponse(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { error: text.slice(0, 400) || `HTTP ${res.status}` };
  }
}

function bridgeAuthError(): HarnessBridgeError {
  return new HarnessBridgeError(
    `Harness AI 桥接令牌缺失或无效。请确认 DeepSeek Harness 已启用「Morph AI 共享桥」插件，且本应用能读取 ${tokenFilePath()}。`,
  );
}

/** Read the current Harness default selection through the local bridge. */
export async function harnessHealth(timeoutMs = 4000): Promise<HarnessHealth> {
  const token = readBridgeToken();
  if (!token) throw bridgeAuthError();
  let res: Response;
  try {
    res = await fetch(`${bridgeBaseUrl()}/morph-ai/health`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    throw new HarnessBridgeError(describeBridgeFailure(err));
  }
  const data = await parseBridgeResponse(res);
  if (!res.ok) {
    if (res.status === 401) throw bridgeAuthError();
    throw new HarnessBridgeError(typeof data.error === "string" ? `Harness AI 桥接不可用：${data.error}` : `Harness AI 桥接不可用（HTTP ${res.status}）。`);
  }
  const selection = data.selection as HarnessHealth["selection"] | undefined;
  if (!data.ok || !selection?.provider || !selection?.model) throw new HarnessBridgeError("Harness AI 桥接返回了无法识别的状态。");
  return data as unknown as HarnessHealth;
}

/** One-shot text completion through Harness's current default provider/model. */
export async function completeViaHarness(messages: PromptMessage[], opts: CompletionOptions = {}): Promise<string> {
  const token = readBridgeToken();
  if (!token) throw bridgeAuthError();
  const timeoutMs = opts.timeoutMs ?? 180000;
  let res: Response;
  try {
    res = await fetch(`${bridgeBaseUrl()}/morph-ai/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages, maxTokens: opts.maxTokens ?? 4096, temperature: opts.temperature ?? 0.4, ...(opts.reasoningEffort ? { reasoningEffort: opts.reasoningEffort } : {}) }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    throw new HarnessBridgeError(describeBridgeFailure(err));
  }
  const data = await parseBridgeResponse(res);
  if (!res.ok) {
    if (res.status === 401) throw bridgeAuthError();
    const detail = typeof data.error === "string" ? data.error : `HTTP ${res.status}`;
    const code = typeof data.code === "string" ? ` (${data.code})` : "";
    throw new HarnessBridgeError(`Harness AI 调用失败${code}：${detail}`);
  }
  const text = typeof data.text === "string" ? data.text : "";
  if (data.finish === "max-tokens") {
    throw new HarnessBridgeError(`Harness 模型输出达到本次长度上限（${opts.maxTokens ?? 4096} tokens），内容被截断。请重试；若仍被截断，可调高模型输出上限或换用演示引擎。`);
  }
  if (!text.trim()) throw new HarnessBridgeError("Harness 模型返回了空内容，请重试。");
  return text;
}

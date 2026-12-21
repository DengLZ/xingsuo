import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getSetting, setSetting } from "../store";
import type { ProviderId, SettingsInfo } from "../types";
import { harnessHealth } from "./harness";

export interface ResolvedAIConfig {
  provider: ProviderId;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export const PROVIDER_DEFAULTS: Record<ProviderId, { baseUrl: string; model: string; label: string }> = {
  demo: { baseUrl: "", model: "morph-demo-1", label: "Morph 演示引擎" },
  harness: { baseUrl: "", model: "", label: "Harness AI（共享）" },
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4.1-mini", label: "OpenAI 兼容接口" },
  anthropic: { baseUrl: "https://api.anthropic.com/v1", model: "claude-sonnet-4-5", label: "Anthropic Messages" },
};

function secretKey(): Buffer {
  let secret = process.env.APP_SECRET || "";
  if (!secret) {
    try {
      const file = path.join(path.dirname(process.env.DATABASE_PATH || path.join(process.cwd(), "data", "morph.db")), ".secret");
      if (fs.existsSync(file)) {
        secret = fs.readFileSync(file, "utf8").trim();
      } else {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        secret = crypto.randomBytes(32).toString("hex");
        fs.writeFileSync(file, secret, { mode: 0o600 });
      }
    } catch {
      secret = "morph-local-development-secret";
    }
  }
  return crypto.scryptSync(secret, "morph-ai-key-v1", 32);
}

export function encryptApiKey(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", secretKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${data.toString("base64")}`;
}

export function decryptApiKey(stored: string | null): string {
  if (!stored) return "";
  try {
    const [ivB64, tagB64, dataB64] = stored.split(".");
    if (!ivB64 || !tagB64 || !dataB64) return "";
    const decipher = crypto.createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

function envProvider(): { provider: ProviderId; apiKey: string; baseUrl: string; model: string } | null {
  const raw = (process.env.AI_PROVIDER || "").toLowerCase();
  const key = process.env.AI_API_KEY || "";
  if (!raw || raw === "demo" || raw === "harness" || !key) return null;
  const provider: ProviderId = raw === "anthropic" ? "anthropic" : "openai";
  const d = PROVIDER_DEFAULTS[provider];
  return { provider, apiKey: key, baseUrl: process.env.AI_BASE_URL || d.baseUrl, model: process.env.AI_MODEL || d.model };
}

export function resolveAIConfig(): ResolvedAIConfig {
  const provider = getSetting("ai_provider") as ProviderId | null;
  if (provider && provider in PROVIDER_DEFAULTS) {
    const d = PROVIDER_DEFAULTS[provider];
    if (provider === "demo") return { provider: "demo", ...PROVIDER_DEFAULTS.demo, apiKey: "" };
    if (provider === "harness") return { provider: "harness", baseUrl: "", model: "", apiKey: "" };
    const env = envProvider();
    const envMatches = env && env.provider === provider ? env : null;
    return {
      provider,
      baseUrl: getSetting("ai_base_url") || envMatches?.baseUrl || d.baseUrl,
      model: getSetting("ai_model") || envMatches?.model || d.model,
      apiKey: decryptApiKey(getSetting("ai_key_enc")) || envMatches?.apiKey || "",
    };
  }
  const env = envProvider();
  if (env) return env;
  return { provider: "demo", ...PROVIDER_DEFAULTS.demo, apiKey: "" };
}

function maskKey(key: string): string {
  if (!key) return "";
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 3)}••••••${key.slice(-4)}`;
}

export async function getSettingsInfo(): Promise<SettingsInfo> {
  const cfg = resolveAIConfig();
  const stored = getSetting("ai_provider");
  const source: SettingsInfo["source"] = stored ? "database" : envProvider() ? "env" : "default";
  let engineName = cfg.provider === "demo" ? "Morph 演示引擎" : `${PROVIDER_DEFAULTS[cfg.provider].label} · ${cfg.model}`;
  let model = cfg.model;
  let bridgeOnline: boolean | undefined;
  let bridgeDetail: string | undefined;
  if (cfg.provider === "harness") {
    try {
      const health = await harnessHealth(3500);
      model = health.selection.model;
      engineName = `Harness AI · ${health.selection.provider}/${model}`;
      bridgeOnline = true;
    } catch (err) {
      bridgeOnline = false;
      bridgeDetail = err instanceof Error ? err.message : "Harness AI 桥接不可用";
      engineName = "Harness AI · 未连接";
      model = "未连接";
    }
  }
  return {
    provider: cfg.provider,
    baseUrl: cfg.baseUrl,
    model,
    hasKey: cfg.provider === "demo" || cfg.provider === "harness" ? true : !!cfg.apiKey,
    maskedKey: cfg.provider === "demo" || cfg.provider === "harness" ? "" : maskKey(cfg.apiKey),
    source,
    engineName,
    ...(cfg.provider === "harness" ? { bridgeOnline, bridgeDetail } : {}),
  };
}

export async function saveSettings(input: { provider?: string; baseUrl?: string; model?: string; apiKey?: string; clearKey?: boolean }): Promise<SettingsInfo> {
  const provider = input.provider as ProviderId | undefined;
  if (provider && !(provider in PROVIDER_DEFAULTS)) throw new Error("不支持的 AI 引擎类型");
  if (provider === "harness") {
    // The shared provider stores no URL/key/model: it always follows Harness's current selection.
    setSetting("ai_provider", "harness");
    return getSettingsInfo();
  }
  if (provider) setSetting("ai_provider", provider);
  if (input.baseUrl !== undefined) setSetting("ai_base_url", input.baseUrl.trim());
  if (input.model !== undefined) setSetting("ai_model", input.model.trim());
  if (input.clearKey) setSetting("ai_key_enc", "");
  else if (input.apiKey && input.apiKey.trim()) setSetting("ai_key_enc", encryptApiKey(input.apiKey.trim()));
  return getSettingsInfo();
}

export function hasUsableRealProvider(): boolean {
  const cfg = resolveAIConfig();
  return cfg.provider !== "demo" && !!cfg.apiKey && !!cfg.model;
}

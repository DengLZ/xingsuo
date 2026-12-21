import type { ResolvedAIConfig } from "./config";
import { completeViaHarness } from "./harness";

export interface PromptMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionOptions {
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  /** Harness-provider only: adapter reasoning effort for this one-shot call. */
  reasoningEffort?: string;
}

export class AIProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIProviderError";
  }
}

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  try {
    const data = JSON.parse(text) as { error?: { message?: string } | string; message?: string };
    if (typeof data.error === "string") return data.error;
    if (data.error && typeof data.error === "object" && data.error.message) return data.error.message;
    if (data.message) return data.message;
  } catch {
    /* plain text error */
  }
  return text.slice(0, 400) || `HTTP ${res.status}`;
}

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) return String((part as { text?: unknown }).text ?? "");
        return "";
      })
      .join("");
  }
  return "";
}

/** Call an OpenAI-compatible or Anthropic Messages endpoint. Never used for the offline demo engine. */
export async function completeChat(config: ResolvedAIConfig, messages: PromptMessage[], opts: CompletionOptions = {}): Promise<string> {
  if (config.provider === "demo") throw new AIProviderError("演示引擎不需要远程模型调用");
  if (config.provider === "harness") return completeViaHarness(messages, opts);
  if (!config.apiKey) throw new AIProviderError("尚未配置 API Key。请在左下角「AI 引擎设置」中填写，或切换回演示引擎。");
  if (!config.model) throw new AIProviderError("尚未配置模型名称。");
  const maxTokens = opts.maxTokens ?? 4096;
  const temperature = opts.temperature ?? 0.4;
  const timeoutMs = opts.timeoutMs ?? 180000;
  const signal = AbortSignal.timeout(timeoutMs);

  if (config.provider === "openai") {
    const base = config.baseUrl.replace(/\/+$/, "");
    const url = /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({ model: config.model, messages, temperature, max_tokens: maxTokens, stream: false }),
        signal,
      });
    } catch (e) {
      throw new AIProviderError(describeNetworkError(e));
    }
    if (!res.ok) {
      const msg = await readError(res);
      // Some newer OpenAI models expect max_completion_tokens instead of max_tokens. Retry once.
      if (res.status === 400 && /max_tokens|max_completion_tokens|unsupported parameter/i.test(msg)) {
        try {
          const retry = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
            body: JSON.stringify({ model: config.model, messages, temperature, max_completion_tokens: maxTokens, stream: false }),
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (retry.ok) {
            const data = (await retry.json()) as { choices?: Array<{ message?: { content?: unknown } }> };
            const text = contentToText(data.choices?.[0]?.message?.content);
            if (!text.trim()) throw new AIProviderError("模型返回了空内容，请重试。");
            return text;
          }
          throw new AIProviderError(`AI 服务返回错误（${retry.status}）：${await readError(retry)}`);
        } catch (e) {
          if (e instanceof AIProviderError) throw e;
          throw new AIProviderError(describeNetworkError(e));
        }
      }
      throw new AIProviderError(`AI 服务返回错误（${res.status}）：${msg}`);
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: unknown }; finish_reason?: string }> };
    const text = contentToText(data.choices?.[0]?.message?.content);
    if (!text.trim()) throw new AIProviderError("模型返回了空内容，请重试。");
    return text;
  }

  // Anthropic Messages API
  const base = config.baseUrl.replace(/\/+$/, "");
  const url = /\/messages$/.test(base) ? base : `${base}/messages`;
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const turns = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content }));
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": config.apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: config.model, max_tokens: maxTokens, temperature, system: system || undefined, messages: turns }),
      signal,
    });
  } catch (e) {
    throw new AIProviderError(describeNetworkError(e));
  }
  if (!res.ok) throw new AIProviderError(`AI 服务返回错误（${res.status}）：${await readError(res)}`);
  const data = (await res.json()) as { content?: Array<{ type?: string; text?: string }> };
  const text = (data.content ?? []).filter((b) => b.type === "text" || typeof b.text === "string").map((b) => b.text ?? "").join("");
  if (!text.trim()) throw new AIProviderError("模型返回了空内容，请重试。");
  return text;
}

function describeNetworkError(e: unknown): string {
  if (e instanceof Error) {
    if (e.name === "TimeoutError" || e.name === "AbortError") return "AI 服务响应超时，请稍后重试，或换用响应更快的模型。";
    if (/fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(e.message)) return `无法连接到 AI 服务，请检查 Base URL 与网络（${e.message}）。`;
    return `调用 AI 服务失败：${e.message}`;
  }
  return "调用 AI 服务失败，请检查配置后重试。";
}

/** Test connectivity with a tiny prompt. */
export async function testProvider(config: ResolvedAIConfig): Promise<{ ok: boolean; message: string; latencyMs: number }> {
  const started = Date.now();
  try {
    const reply = await completeChat(config, [{ role: "user", content: "请只回复：连接成功" }], { maxTokens: 32, temperature: 0, timeoutMs: 30000 });
    return { ok: true, message: `连接成功，模型返回：${reply.trim().slice(0, 40)}`, latencyMs: Date.now() - started };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "连接失败", latencyMs: Date.now() - started };
  }
}

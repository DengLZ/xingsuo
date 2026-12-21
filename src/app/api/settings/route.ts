import { NextRequest, NextResponse } from "next/server";
import { PROVIDER_DEFAULTS, getSettingsInfo, resolveAIConfig, saveSettings } from "@/lib/ai/config";
import { testProvider } from "@/lib/ai/providers";
import { harnessHealth } from "@/lib/ai/harness";
import type { ProviderId } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ info: await getSettingsInfo(), defaults: PROVIDER_DEFAULTS });
  } catch (err) {
    console.error("[api/settings] GET failed", err);
    return NextResponse.json({ error: "读取 AI 设置失败。" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }
  try {
    const action = typeof body.action === "string" ? body.action : "save";
    if (action === "test") {
      const cfg = resolveAIConfig();
      if (cfg.provider === "demo") return NextResponse.json({ ok: true, message: "演示引擎已就绪，无需联网即可体验完整流程。", latencyMs: 0 });
      const result = await testProvider(cfg);
      return NextResponse.json(result);
    }
    if (action === "save") {
      const provider = body.provider as ProviderId | undefined;
      if (!provider || !(provider in PROVIDER_DEFAULTS)) return NextResponse.json({ error: "请选择有效的 AI 引擎。" }, { status: 400 });
      const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl.trim() : undefined;
      const model = typeof body.model === "string" ? body.model.trim() : undefined;
      const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
      const clearKey = body.clearKey === true;
      if (provider === "harness") {
        try {
          await harnessHealth(6000);
        } catch (err) {
          return NextResponse.json({ error: err instanceof Error ? err.message : "Harness AI 桥接不可用。" }, { status: 400 });
        }
      } else if (provider !== "demo") {
        if (baseUrl !== undefined && !/^https?:\/\//i.test(baseUrl)) return NextResponse.json({ error: "Base URL 需要以 http:// 或 https:// 开头。" }, { status: 400 });
        if (model !== undefined && !model) return NextResponse.json({ error: "请填写模型名称。" }, { status: 400 });
        const current = resolveAIConfig();
        const hasExistingKey = clearKey ? false : current.provider === provider ? !!current.apiKey : !!process.env.AI_API_KEY;
        if (!apiKey && !hasExistingKey) return NextResponse.json({ error: "请填写 API Key。密钥只会加密保存在本机服务端。" }, { status: 400 });
      }
      const info = await saveSettings({ provider, baseUrl, model, apiKey: apiKey || undefined, clearKey });
      return NextResponse.json({ info, defaults: PROVIDER_DEFAULTS });
    }
    return NextResponse.json({ error: "未知操作。" }, { status: 400 });
  } catch (err) {
    console.error("[api/settings] POST failed", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "保存设置失败。" }, { status: 500 });
  }
}

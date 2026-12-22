import { NextRequest, NextResponse } from "next/server";
import { getAppState, getProject, getRevision } from "@/lib/store";
import { getPlatformHost, getPublicScheme, getPublicationByHost, normalizeHost } from "@/lib/publication";
import { injectPreviewRuntime } from "@/lib/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorPage(status: number, title: string, message: string) {
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · 形所 MORPH</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f0e8;color:#1b1a17;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}main{max-width:520px;padding:40px 32px;background:#fcfaf6;border:1px solid #e3ddd1;border-radius:24px;box-shadow:0 24px 60px rgba(27,26,23,.08)}.mark{width:44px;height:44px;border-radius:14px;background:#ff5b2b;color:#fff;display:grid;place-items:center;font-size:22px;font-weight:800;margin-bottom:18px}h1{font-size:26px;letter-spacing:-.03em;margin:0 0 10px}p{margin:0;color:#736c60;line-height:1.8;font-size:14px}a{display:inline-block;margin-top:20px;color:#d94317;font-weight:700;text-decoration:none}</style></head><body><main><div class="mark">形</div><h1>${title}</h1><p>${message}</p><a href="${getPublicScheme()}://${getPlatformHost()}/">去 形所 MORPH 看看 →</a></main></body></html>`;
  return new NextResponse(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
}

export async function GET(req: NextRequest) {
  const rawHost = req.nextUrl.searchParams.get("host") || req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const host = normalizeHost(rawHost.split(",")[0] || "");
  const pub = getPublicationByHost(host);
  if (!pub || pub.status !== "active") {
    return errorPage(404, "这个演示地址还没有上线", "该链接尚未发布、已被关闭，或者地址拼写有误。请向项目创建者确认在线体验地址。");
  }
  const project = getProject(pub.projectId);
  if (!project || !project.currentRevisionId) {
    return errorPage(404, "这个演示地址暂时不可用", "对应项目不存在，或还没有可用的交付版本。");
  }
  const revision = getRevision(project.currentRevisionId);
  if (!revision || revision.status !== "ready" || !revision.html) {
    return errorPage(503, "应用正在更新，请稍后再试", "这个项目当前没有处于可用状态的版本。请稍后刷新页面。");
  }
  const appState = getAppState(project.id);
  const html = injectPreviewRuntime(revision.html, appState.state);
  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Referrer-Policy": "no-referrer",
      "X-Morph-Public-Site": "1",
    },
  });
}

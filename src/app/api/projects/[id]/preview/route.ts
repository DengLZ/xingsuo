import { NextRequest, NextResponse } from "next/server";
import { getAppState, getProject, getRevision } from "@/lib/store";
import { injectPreviewRuntime } from "@/lib/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREVIEW_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data: blob: https:",
  "font-src data: https:",
  "media-src data: blob:",
  "connect-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

function errorHtml(title: string, detail: string): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f2ec;color:#1e1d1a;font-family:-apple-system,"PingFang SC",sans-serif}.box{text-align:center;padding:36px;max-width:420px}h1{font-size:20px;margin:0 0 10px}p{font-size:13px;line-height:1.8;color:#746e65;margin:0}</style></head><body><div class="box"><h1>${esc(title)}</h1><p>${esc(detail)}</p></div></body></html>`;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const project = getProject(id);
    if (!project) return new NextResponse(errorHtml("项目不存在", "它可能已被删除，请返回工作台。"), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    const requested = req.nextUrl.searchParams.get("rev");
    const revId = requested || project.currentRevisionId;
    if (!revId) return new NextResponse(errorHtml("还没有可预览的版本", "完成构建后，生成的应用会出现在这里。"), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    const rev = getRevision(revId);
    if (!rev || rev.projectId !== id) return new NextResponse(errorHtml("版本不存在", "找不到对应的应用版本。"), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    if (rev.status !== "ready") return new NextResponse(errorHtml(rev.status === "failed" ? "构建失败" : "版本正在生成中", rev.status === "failed" ? "请查看构建日志或重新发起构建。" : "请稍候，页面会自动刷新。"), { status: 409, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    const app = getAppState(id);
    const html = injectPreviewRuntime(rev.html, app.state);
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, max-age=0",
        "Content-Security-Policy": PREVIEW_CSP,
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[api/preview] failed", err);
    return new NextResponse(errorHtml("预览加载失败", "服务暂时不可用，请稍后重试。"), { status: 500, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
}

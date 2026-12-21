import { NextRequest, NextResponse } from "next/server";
import { getAppState, getProject, getRevision } from "@/lib/store";
import { injectPreviewRuntime } from "@/lib/runtime";
import { slugify } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const rev = getRevision(id);
    if (!rev || rev.status !== "ready") return NextResponse.json({ error: "版本不存在或尚未构建完成。" }, { status: 404 });
    const project = getProject(rev.projectId);
    if (!project) return NextResponse.json({ error: "项目不存在。" }, { status: 404 });
    const app = getAppState(project.id);
    const html = injectPreviewRuntime(rev.html, app.state);
    const filename = `${slugify(project.name)}-v${rev.version}.html`;
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="morph-app-v${rev.version}.html"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[api/download] failed", err);
    return NextResponse.json({ error: "导出失败，请稍后重试。" }, { status: 500 });
  }
}

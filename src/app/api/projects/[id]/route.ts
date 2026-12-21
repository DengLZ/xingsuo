import { NextRequest, NextResponse } from "next/server";
import { addEvent, deleteProject, getActiveJob, getProject, getProjectState, updateProject } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Params) {
  const { id } = await ctx.params;
  try {
    const state = getProjectState(id);
    if (!state) return NextResponse.json({ error: "项目不存在或已被删除。" }, { status: 404 });
    return NextResponse.json({ state });
  } catch (err) {
    console.error("[api/project] GET failed", err);
    return NextResponse.json({ error: "读取项目失败，请稍后重试。" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, ctx: Params) {
  const { id } = await ctx.params;
  try {
    const project = getProject(id);
    if (!project) return NextResponse.json({ error: "项目不存在或已被删除。" }, { status: 404 });
    const body = (await req.json()) as { name?: unknown };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 40) return NextResponse.json({ error: "项目名称需为 1–40 个字符。" }, { status: 400 });
    updateProject(id, { name });
    addEvent(id, "renamed", "重命名项目", `新名称：${name}`);
    return NextResponse.json({ project: getProject(id) });
  } catch (err) {
    console.error("[api/project] PATCH failed", err);
    return NextResponse.json({ error: "重命名失败，请稍后重试。" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, ctx: Params) {
  const { id } = await ctx.params;
  try {
    const project = getProject(id);
    if (!project) return NextResponse.json({ error: "项目不存在或已被删除。" }, { status: 404 });
    if (getActiveJob(id)) return NextResponse.json({ error: "项目正在构建新版本，请等待构建结束后再删除。" }, { status: 409 });
    deleteProject(id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("[api/project] DELETE failed", err);
    return NextResponse.json({ error: "删除项目失败，请稍后重试。" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { addEvent, createProject, deleteProject, listProjectSummaries, replaceQuestions, updateProject } from "@/lib/store";
import { runDiscover } from "@/lib/ai";
import { truncate } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ projects: listProjectSummaries() });
  } catch (err) {
    console.error("[api/projects] GET failed", err);
    return NextResponse.json({ error: "读取项目列表失败，请稍后重试。" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let prompt = "";
  try {
    const body = (await req.json()) as { prompt?: unknown };
    prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }
  if (prompt.length < 4) return NextResponse.json({ error: "再多描述一点你的想法吧（至少 4 个字）。" }, { status: 400 });
  if (prompt.length > 3000) return NextResponse.json({ error: "需求描述请控制在 3000 字以内。" }, { status: 400 });
  const project = createProject({ prompt, name: "正在分析需求…" });
  try {
    const { analysis, questions } = await runDiscover(prompt);
    updateProject(project.id, { name: analysis.appName, analysis });
    replaceQuestions(project.id, questions);
    addEvent(project.id, "created", "记录产品想法", truncate(prompt, 110));
    const missing = analysis.conditions.filter((c) => c.status === "missing").length;
    addEvent(project.id, "analysis_completed", "完成任务拆解与必要条件分析", `${analysis.tasks.length} 项任务 · ${missing} 个待确认条件 · ${questions.length} 个澄清问题`);
    return NextResponse.json({ projectId: project.id }, { status: 201 });
  } catch (err) {
    deleteProject(project.id);
    console.error("[api/projects] POST discover failed", err);
    const message = err instanceof Error ? err.message : "AI 分析失败，请重试。";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

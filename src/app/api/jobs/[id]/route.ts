import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const job = getJob(id);
    if (!job) return NextResponse.json({ error: "构建任务不存在。" }, { status: 404 });
    return NextResponse.json({ job });
  } catch (err) {
    console.error("[api/job] GET failed", err);
    return NextResponse.json({ error: "读取构建进度失败。" }, { status: 500 });
  }
}

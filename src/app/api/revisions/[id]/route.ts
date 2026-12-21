import { NextRequest, NextResponse } from "next/server";
import { getRevision } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const revision = getRevision(id);
    if (!revision) return NextResponse.json({ error: "版本不存在。" }, { status: 404 });
    return NextResponse.json({ revision });
  } catch (err) {
    console.error("[api/revision] GET failed", err);
    return NextResponse.json({ error: "读取版本失败。" }, { status: 500 });
  }
}

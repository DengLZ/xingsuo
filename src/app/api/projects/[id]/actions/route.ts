import { NextRequest, NextResponse } from "next/server";
import {
  addEvent, addMessage, deleteWorkItem, getActiveJob, getFeatures, getProject, getQuestions,
  getRevision, listMessages, replaceFeatures, saveAnswers, updateProject, updateWorkItem,
  createWorkItem, getWorkItem, activateRevision, updateRevision, setAppState, touchProject,
} from "@/lib/store";
import type { DesignDirection, Feature, InlineEditOp, Priority, WorkItem, WorkItemStatus, WorkItemType } from "@/lib/types";
import { answerFilled, newId, nowIso, truncate } from "@/lib/utils";
import { runChat, runPlan, runRevisePlan, runRefineRequest, runRequirementReview, DemoPatchError } from "@/lib/ai";
import { BuildStartError, applyInlineEdits, startInitialBuild, startIterationJob } from "@/lib/jobs";
import { mergeRuntimeQA, type RuntimeReport } from "@/lib/qa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

class ActionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function parseFeatures(raw: unknown): Feature[] {
  if (!Array.isArray(raw)) throw new ActionError("功能清单格式不正确。");
  const seen = new Set<string>();
  const out: Feature[] = [];
  for (const [i, item] of raw.entries()) {
    if (!item || typeof item !== "object") continue;
    const x = item as Record<string, unknown>;
    const title = typeof x.title === "string" ? x.title.trim().slice(0, 80) : "";
    if (!title) throw new ActionError(`第 ${i + 1} 项功能缺少标题。`);
    const priority: Priority = x.priority === "P0" || x.priority === "P2" ? x.priority : "P1";
    let id = typeof x.id === "string" && x.id.trim() ? x.id.trim().slice(0, 80) : newId("feat");
    if (seen.has(id)) id = newId("feat");
    seen.add(id);
    const acceptance = Array.isArray(x.acceptance) ? x.acceptance.map((a) => String(a).trim()).filter(Boolean).slice(0, 5) : [];
    out.push({
      id,
      key: typeof x.key === "string" && x.key ? x.key.slice(0, 40) : undefined,
      title,
      description: typeof x.description === "string" ? x.description.trim().slice(0, 500) : "",
      priority,
      acceptance: acceptance.length ? acceptance : ["操作路径可完整走通并即时反馈"],
      included: priority === "P0" ? true : x.included !== false,
      status: x.status === "done" || x.status === "deferred" ? x.status : "planned",
    });
  }
  if (!out.length) throw new ActionError("方案里至少需要保留一项功能。");
  if (out.length > 20) throw new ActionError("功能清单最多 20 项，请合并相近的能力。");
  if (!out.some((f) => f.included)) throw new ActionError("至少保留一项进入首版的功能。");
  return out;
}

function errorResponse(err: unknown, fallback = "操作失败，请稍后重试。") {
  if (err instanceof ActionError) return NextResponse.json({ error: err.message }, { status: err.status });
  if (err instanceof BuildStartError) return NextResponse.json({ error: err.message }, { status: 409 });
  if (err instanceof DemoPatchError) return NextResponse.json({ error: err.message }, { status: 422 });
  console.error("[api/actions] failed", err);
  const message = err instanceof Error ? err.message : fallback;
  // Errors from remote AI providers are user-actionable; expose a trimmed version.
  return NextResponse.json({ error: truncate(message, 600) }, { status: 502 });
}

function requireProject(id: string) {
  const project = getProject(id);
  if (!project) throw new ActionError("项目不存在或已被删除。", 404);
  return project;
}

function rejectWhileBuilding(id: string) {
  if (getActiveJob(id)) throw new ActionError("当前正在构建新版本，请等待完成后再操作。", 409);
}

/** A changed requirement list invalidates the previous expert review so it can be re-run. */
function invalidateExpertReview(id: string): void {
  const fresh = getProject(id);
  if (fresh?.analysis?.expertReview) {
    updateProject(id, { analysis: { ...fresh.analysis, expertReview: null } });
  }
}

function normalizeHexColor(input: string): string | null {
  const raw = input.trim();
  const short = raw.match(/^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
  const hex = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : raw;
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : null;
}

export async function POST(req: NextRequest, ctx: Params) {
  const { id } = await ctx.params;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "请求格式不正确。" }, { status: 400 });
  }
  const type = String(body.type || "");
  try {
    const project = requireProject(id);

    switch (type) {
      case "save_answers": {
        rejectWhileBuilding(id);
        const answers = (body.answers && typeof body.answers === "object" ? body.answers : {}) as Record<string, unknown>;
        const questions = saveAnswers(id, answers);
        invalidateExpertReview(id);
        const answered = questions.filter((q) => answerFilled(q.answer)).length;
        addEvent(id, "answers_updated", "更新需求回答", `${answered}/${questions.length} 个问题已填写`);
        return NextResponse.json({ questions, analysis: getProject(id)?.analysis ?? null });
      }

      case "chat": {
        rejectWhileBuilding(id);
        const message = typeof body.message === "string" ? body.message.trim() : "";
        if (message.length < 1) throw new ActionError("请输入你想补充的内容。");
        if (message.length > 1000) throw new ActionError("补充内容请控制在 1000 字以内。");
        const questions = getQuestions(id);
        addMessage(id, "user", message);
        addEvent(id, "chat_message", "补充了一条需求说明", truncate(message, 80));
        try {
          const reply = await runChat(project, questions, message);
          const saved = addMessage(id, "assistant", reply);
          return NextResponse.json({ reply: saved });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "AI 暂时无法回复，请稍后再试。";
          throw new ActionError(`补充内容已保存，但 AI 回复失败：${msg}`, 502);
        }
      }

      case "refine_request": {
        rejectWhileBuilding(id);
        const text = typeof body.text === "string" ? body.text.trim() : "";
        if (text.length < 1) throw new ActionError("先随便写下你的想法，哪怕只有几个字，我再帮你整理成具体需求。");
        if (text.length > 1000) throw new ActionError("原始描述请控制在 1000 字以内。");
        const itemType = body.itemType === "bug" || body.itemType === "feature" ? body.itemType : "change";
        const severity = body.severity === "low" || body.severity === "high" ? body.severity : "medium";
        try {
          const refined = await runRefineRequest({
            type: itemType,
            severity,
            text,
            targetLabel: typeof body.targetLabel === "string" ? body.targetLabel.slice(0, 200) : null,
            targetSelector: typeof body.targetSelector === "string" ? body.targetSelector.slice(0, 400) : null,
            appName: project.name,
          });
          return NextResponse.json({ text: refined });
        } catch (err) {
          throw new ActionError(`整理描述失败：${err instanceof Error ? err.message : "请稍后再试"}`, 502);
        }
      }

      case "generate_plan": {
        rejectWhileBuilding(id);
        const questions = getQuestions(id);
        const missing = questions.filter((q) => q.required && !answerFilled(q.answer));
        if (missing.length) throw new ActionError(`还有 ${missing.length} 个必要问题没有回答，补全后我再为你生成方案。`);
        const notes = listMessages(id).filter((m) => m.role === "user").map((m) => m.content);
        const result = await runPlan(project, questions, notes);
        const planVersion = project.planVersion + 1;
        const cleanFeatures: Feature[] = result.features.map((f) => ({ ...f, id: f.id || newId("feat"), status: "planned" }));
        replaceFeatures(id, cleanFeatures);
        updateProject(id, {
          name: result.projectName,
          blueprint: result.blueprint,
          accent: result.accent,
          planVersion,
          planApprovedAt: null,
          stage: "blueprint",
        });
        invalidateExpertReview(id);
        addEvent(id, "plan_generated", `生成原型与功能方案 v${planVersion}`, `${result.blueprint.screens.length} 个关键界面 · ${cleanFeatures.length} 项功能`);
        return NextResponse.json({ blueprint: result.blueprint, features: cleanFeatures, planVersion, projectName: result.projectName, accent: result.accent });
      }

      case "revise_plan": {
        rejectWhileBuilding(id);
        if (!project.blueprint) throw new ActionError("当前还没有可调整的方案，请先生成方案。");
        const feedback = typeof body.feedback === "string" ? body.feedback.trim() : "";
        if (feedback.length < 2) throw new ActionError("请用一句话说明想调整的地方，例如「色调更沉稳一些」或「增加导出功能」。");
        if (feedback.length > 1000) throw new ActionError("调整意见请控制在 1000 字以内。");
        const questions = getQuestions(id);
        const features = getFeatures(id);
        const result = await runRevisePlan(project, questions, project.blueprint, features, feedback);
        if (!result.changed) {
          return NextResponse.json({
            changed: false,
            blueprint: project.blueprint,
            features,
            planVersion: project.planVersion,
            message: "演示引擎没有识别到可执行的结构化修改。可以试试更明确的表达，例如「改成暗色风格」「主色换成墨绿」「增加导出功能」「去掉搜索功能」；接入真实模型后可进行开放式调整。",
          });
        }
        const planVersion = project.planVersion + 1;
        const cleanFeatures: Feature[] = result.features.map((f) => ({ ...f, id: f.id || newId("feat"), status: "planned" }));
        replaceFeatures(id, cleanFeatures);
        const primary = result.blueprint.design.palette.find((p) => p.name.startsWith("主色") || p.role.includes("按钮"));
        updateProject(id, {
          name: result.blueprint.appName,
          blueprint: result.blueprint,
          accent: primary?.hex ?? project.accent,
          planVersion,
        });
        const noteText = result.notes.length ? result.notes.join("；") : truncate(feedback, 40);
        invalidateExpertReview(id);
        addEvent(id, "plan_revised", `方案调整至 v${planVersion}`, noteText);
        return NextResponse.json({ changed: true, blueprint: result.blueprint, features: cleanFeatures, planVersion, notes: result.notes, message: `方案已更新为 v${planVersion}：${noteText}` });
      }

      case "update_features": {
        rejectWhileBuilding(id);
        const features = parseFeatures(body.features);
        const saved = replaceFeatures(id, features);
        invalidateExpertReview(id);
        addEvent(id, "requirements_updated", "更新功能需求清单", `${saved.length} 项需求 · ${saved.filter((f) => f.included).length} 项进入首版`);
        touchProject(id);
        return NextResponse.json({ features: saved });
      }

      case "update_design": {
        rejectWhileBuilding(id);
        if (!project.blueprint) throw new ActionError("还没有可调整的原型设计，请先生成方案。");
        const raw = (body.design && typeof body.design === "object" ? body.design : {}) as Record<string, unknown>;
        const current = project.blueprint.design;
        const rawPalette = Array.isArray(raw.palette) ? raw.palette : current.palette;
        if (rawPalette.length < 2 || rawPalette.length > 8) throw new ActionError("配色需要保留 2–8 个颜色。");
        const palette = rawPalette.map((entry, i) => {
          const x = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
          const hex = normalizeHexColor(typeof x.hex === "string" ? x.hex : "");
          if (!hex) throw new ActionError(`第 ${i + 1} 个颜色需要是有效的十六进制颜色（例如 #6D56C9）。`);
          return {
            name: (typeof x.name === "string" && x.name.trim() ? x.name.trim() : current.palette[i]?.name || `颜色 ${i + 1}`).slice(0, 24),
            hex,
            role: (typeof x.role === "string" && x.role.trim() ? x.role.trim() : current.palette[i]?.role || "辅助色").slice(0, 60),
          };
        });
        const textField = (key: "mood" | "typography" | "layout" | "signature", max: number) => {
          const value = typeof raw[key] === "string" ? (raw[key] as string).trim() : current[key];
          if (!value) throw new ActionError("设计方向不能为空。");
          return value.slice(0, max);
        };
        const design: DesignDirection = {
          ...current,
          palette,
          mood: textField("mood", 100),
          typography: textField("typography", 400),
          layout: textField("layout", 400),
          signature: textField("signature", 200),
        };
        const concept = typeof body.concept === "string" ? body.concept.trim().slice(0, 600) : project.blueprint.concept;
        if (!concept) throw new ActionError("产品概念不能为空。");
        const nextBlueprint = { ...project.blueprint, concept, design };
        const primary = palette.find((p) => p.name.includes("主色") || p.role.includes("按钮"));
        updateProject(id, { blueprint: nextBlueprint, accent: primary?.hex ?? project.accent });
        addEvent(id, "design_updated", "调整原型视觉方向", `${design.mood} · ${design.layout}`.slice(0, 120));
        touchProject(id);
        return NextResponse.json({ blueprint: nextBlueprint });
      }

      case "review_requirements": {
        rejectWhileBuilding(id);
        const reviewFeatures = getFeatures(id);
        if (!reviewFeatures.length) throw new ActionError("还没有功能需求清单，请先生成方案。");
        try {
          const review = await runRequirementReview(project, getQuestions(id), reviewFeatures, listMessages(id).filter((m) => m.role === "user").map((m) => m.content));
          const fresh = getProject(id);
          if (fresh?.analysis) updateProject(id, { analysis: { ...fresh.analysis, expertReview: review } });
          addEvent(id, "requirements_reviewed", "专家评审功能需求", review.verdict === "reasonable" ? "整体合理，建议保持范围" : "发现需要收敛或替换的需求");
          return NextResponse.json({ review });
        } catch (err) {
          throw new ActionError(`专业评审失败：${err instanceof Error ? err.message : "请稍后再试"}`, 502);
        }
      }

      case "approve_plan": {
        rejectWhileBuilding(id);
        if (!project.blueprint) throw new ActionError("还没有可确认的原型方案。");
        if (project.planApprovedAt) return NextResponse.json({ approvedAt: project.planApprovedAt, already: true });
        const features = getFeatures(id);
        if (!features.some((f) => f.included)) throw new ActionError("至少保留一项首版功能后才能确认方案。");
        const approvedAt = nowIso();
        updateProject(id, { planApprovedAt: approvedAt });
        addEvent(id, "plan_approved", `确认方案 v${project.planVersion}`, `${features.filter((f) => f.included).length} 项功能进入首版 · P0 ${features.filter((f) => f.priority === "P0").length} 项`);
        return NextResponse.json({ approvedAt, planVersion: project.planVersion });
      }

      case "start_build": {
        const job = startInitialBuild(id);
        return NextResponse.json({ job });
      }

      case "create_item": {
        rejectWhileBuilding(id);
        const kind = body.itemType;
        const itemType: WorkItemType = kind === "bug" || kind === "feature" ? kind : "change";
        const description = typeof body.description === "string" ? body.description.trim() : "";
        let title = typeof body.title === "string" ? body.title.trim() : "";
        if (!description && !title) throw new ActionError("请描述你希望修改、修复或新增的内容。");
        if (description.length > 1200) throw new ActionError("修改说明请控制在 1200 字以内。");
        if (!title) title = truncate(description.split("\n")[0], 30);
        if (title.length > 80) title = title.slice(0, 79) + "…";
        const rect = body.targetRect && typeof body.targetRect === "object" ? (body.targetRect as { x?: number; y?: number; width?: number; height?: number }) : null;
        const source = body.source === "annotation" ? "annotation" : "manual";
        const item = createWorkItem({
          projectId: id,
          source,
          type: itemType,
          title,
          description,
          targetSelector: typeof body.targetSelector === "string" ? body.targetSelector.slice(0, 400) : null,
          targetLabel: typeof body.targetLabel === "string" ? body.targetLabel.slice(0, 160) : null,
          targetText: typeof body.targetText === "string" ? body.targetText.slice(0, 300) : null,
          targetRect: rect ? { x: Number(rect.x) || 0, y: Number(rect.y) || 0, width: Number(rect.width) || 0, height: Number(rect.height) || 0 } : null,
          severity: body.severity === "low" || body.severity === "high" ? body.severity : "medium",
          status: "open",
        });
        const typeLabel = itemType === "bug" ? "缺陷" : itemType === "feature" ? "新功能" : "修改";
        addEvent(id, "item_created", `新增${typeLabel}：${item.title}`, item.targetLabel ? `定位：${item.targetLabel}` : item.description.slice(0, 100));
        return NextResponse.json({ item });
      }

      case "update_item": {
        rejectWhileBuilding(id);
        const itemId = String(body.itemId || "");
        const existing = getWorkItem(itemId);
        if (!existing || existing.projectId !== id) throw new ActionError("工作项不存在。", 404);
        const patch = (body.patch && typeof body.patch === "object" ? body.patch : {}) as Record<string, unknown>;
        const fields: Parameters<typeof updateWorkItem>[1] = {};
        if (typeof patch.title === "string" && patch.title.trim()) fields.title = patch.title.trim().slice(0, 80);
        if (typeof patch.description === "string") fields.description = patch.description.trim().slice(0, 1200);
        if (patch.type === "change" || patch.type === "bug" || patch.type === "feature") fields.type = patch.type;
        if (patch.severity === "low" || patch.severity === "medium" || patch.severity === "high") fields.severity = patch.severity;
        if (patch.status === "open" || patch.status === "closed" || patch.status === "resolved") {
          const nextStatus = patch.status as WorkItemStatus;
          if (existing.status !== nextStatus) {
            fields.status = nextStatus;
            if (nextStatus === "open") fields.revisionId = null;
          }
        }
        const updated = updateWorkItem(itemId, fields);
        if (fields.status === "closed") addEvent(id, "item_closed", `关闭工作项：${existing.title}`, "标记为不处理或已完成，不再进入迭代");
        if (fields.status === "open" && existing.status !== "open") addEvent(id, "item_reopened", `重新打开工作项：${existing.title}`, "重新进入待处理队列");
        touchProject(id);
        return NextResponse.json({ item: updated });
      }

      case "delete_item": {
        rejectWhileBuilding(id);
        const itemId = String(body.itemId || "");
        const existing = getWorkItem(itemId);
        if (!existing || existing.projectId !== id) throw new ActionError("工作项不存在。", 404);
        if (existing.status === "in_progress") throw new ActionError("正在处理中的工作项不能删除。");
        deleteWorkItem(itemId);
        addEvent(id, "item_deleted", `删除工作项：${existing.title}`);
        return NextResponse.json({ deleted: true });
      }

      case "start_iteration": {
        const ids = Array.isArray(body.itemIds) ? body.itemIds.map(String) : [];
        const job = startIterationJob(id, ids);
        return NextResponse.json({ job });
      }

      case "inline_edits": {
        const edits = (Array.isArray(body.edits) ? body.edits : []) as InlineEditOp[];
        const result = applyInlineEdits(id, edits);
        return NextResponse.json({ revisionId: result.revision.id, version: result.revision.version, count: result.created.length, previousVersion: result.previousVersion });
      }

      case "activate_revision": {
        rejectWhileBuilding(id);
        const revisionId = String(body.revisionId || "");
        const rev = activateRevision(id, revisionId);
        if (!rev) throw new ActionError("目标版本不存在或尚未构建完成。", 404);
        addEvent(id, "version_switched", `切换当前版本为 v${rev.version}`, `${rev.label} · ${rev.summary.slice(0, 80)}`);
        return NextResponse.json({ currentRevisionId: revisionId, version: rev.version });
      }

      case "app_state": {
        const state = (body.state && typeof body.state === "object" ? body.state : {}) as Record<string, unknown>;
        const entries = Object.entries(state).slice(0, 200);
        const clean: Record<string, string> = {};
        let total = 0;
        for (const [k, v] of entries) {
          const key = String(k).slice(0, 240);
          const val = String(v ?? "");
          total += key.length + val.length;
          if (total > 2_500_000) throw new ActionError("应用数据超过 2.5MB 上限，未能保存。", 413);
          clean[key] = val;
        }
        const updatedAt = setAppState(id, clean);
        return NextResponse.json({ updatedAt });
      }

      case "qa_report": {
        const revisionId = String(body.revisionId || "");
        const rev = getRevision(revisionId);
        if (!rev || rev.projectId !== id) throw new ActionError("版本不存在。", 404);
        if (rev.status !== "ready") return NextResponse.json({ ignored: true });
        const raw = (body.report && typeof body.report === "object" ? body.report : {}) as Record<string, unknown>;
        const runtime: RuntimeReport = {
          bridge: raw.bridge === true,
          errors: Array.isArray(raw.errors) ? raw.errors.slice(-10).map((e) => String(e).slice(0, 300)) : [],
          metrics: {
            interactive: Number((raw.metrics as Record<string, unknown> | undefined)?.interactive) || 0,
            textLength: Number((raw.metrics as Record<string, unknown> | undefined)?.textLength) || 0,
            title: String((raw.metrics as Record<string, unknown> | undefined)?.title ?? "").slice(0, 120),
          },
        };
        const qa = mergeRuntimeQA(rev.qa, runtime);
        updateRevision(rev.id, { qa });
        // Only the currently active revision's runtime result affects the project summary.
        return NextResponse.json({ qa });
      }

      default:
        throw new ActionError(`不支持的操作类型：${type || "(空)"}`, 400);
    }
  } catch (err) {
    return errorResponse(err);
  }
}

// Keep type-only imports referenced for emitted metadata.
export type { WorkItem };

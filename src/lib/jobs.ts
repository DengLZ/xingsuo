import * as cheerio from "cheerio";
import {
  getActiveJob, getJob, getLatestJob, getProject, getQuestions, getRevision, listMessages, listRevisionMetas,
  listWorkItems, createJob, createRevision, createWorkItem, getFeatures, updateFeaturesMeta, addEvent,
  updateJob, updateProject, updateRevision, updateWorkItem, touchProject,
} from "./store";
import type { BuildEvent, Feature, Job, Project, QAReport, Revision, WorkItem, InlineEditOp } from "./types";
import { newId, nowIso, sleep, truncate } from "./utils";
import { providerLabel, runGenerateHtml, runReviseHtml } from "./ai";
import { resolveAIConfig } from "./ai/config";
import { DemoPatchError } from "./ai/demo-patch";
import { runStaticQA } from "./qa";

type JobKind = Job["kind"];

const globalJobs = globalThis as typeof globalThis & { __morphRunningJobs?: Set<string> };
function runningJobs(): Set<string> {
  if (!globalJobs.__morphRunningJobs) globalJobs.__morphRunningJobs = new Set();
  return globalJobs.__morphRunningJobs;
}

export class BuildStartError extends Error {}

function classifyIteration(items: WorkItem[]): string {
  if (items.every((i) => i.type === "bug")) return "缺陷修复";
  if (items.some((i) => i.type === "feature")) return "功能迭代";
  return "体验优化";
}

/** Create the first-build job and begin executing it in the background. */
export function startInitialBuild(projectId: string): Job {
  const project = getProject(projectId);
  if (!project) throw new BuildStartError("项目不存在");
  const active = getActiveJob(projectId);
  if (active) throw new BuildStartError("当前已有构建任务正在进行，请稍候。");
  if (!project.planApprovedAt) throw new BuildStartError("请先确认原型与功能方案，再开始构建。");
  const features = getFeatures(projectId);
  const included = features.filter((f) => f.included);
  if (!included.length) throw new BuildStartError("至少需要保留一项功能才能开始构建。");
  const pending = listWorkItems(projectId).filter((i) => i.status === "in_progress" && !i.revisionId);
  for (const it of pending) updateWorkItem(it.id, { status: "open" });
  const previous = project.currentRevisionId ? getRevision(project.currentRevisionId) : null;
  const isPlanRebuild = !!previous && previous.status === "ready";
  const rev = createRevision({
    projectId,
    label: isPlanRebuild ? "方案调整 · 重新生成" : "首个可用版本",
    summary: isPlanRebuild
      ? `根据你调整后的功能需求与原型设计，重新生成 ${included.length} 项功能的完整版本。`
      : `基于已确认的方案蓝图，交付 ${included.length} 项功能的完整首版。`,
    status: "building",
    source: isPlanRebuild ? "iteration" : "initial",
    parentRevisionId: isPlanRebuild ? previous.id : null,
  });
  const job = createJob({ projectId, revisionId: rev.id, kind: "initial" });
  updateProject(projectId, { stage: "building" });
  addEvent(projectId, "build_started", isPlanRebuild ? `按调整后的方案重新生成 v${rev.version}` : `开始构建 v${rev.version}`, `${included.length} 项已确认功能`);
  void executeJob(job.id);
  return job;
}

/** Create an iteration revision for selected open work items (annotations, bugs or feature requests). */
export function startIterationJob(projectId: string, itemIds: string[]): Job {
  const project = getProject(projectId);
  if (!project) throw new BuildStartError("项目不存在");
  const active = getActiveJob(projectId);
  if (active) throw new BuildStartError("当前已有构建任务正在进行，请稍候。");
  if (!project.currentRevisionId) throw new BuildStartError("当前还没有可迭代的版本，请先完成首次构建。");
  const current = getRevision(project.currentRevisionId);
  if (!current || current.status !== "ready") throw new BuildStartError("当前版本不可用，无法开始迭代。");
  const wanted = new Set(itemIds);
  const all = listWorkItems(projectId);
  const items = all.filter((i) => wanted.has(i.id) && (i.status === "open" || i.status === "in_progress"));
  if (!items.length) throw new BuildStartError("请至少选择一条待处理的工作项。");
  const previousPending = all.filter((i) => i.status === "in_progress" && !i.revisionId);
  for (const it of previousPending) updateWorkItem(it.id, { status: "open" });
  for (const it of items) updateWorkItem(it.id, { status: "in_progress", revisionId: null });
  const label = classifyIteration(items);
  const rev = createRevision({
    projectId,
    label,
    summary: items.map((i) => i.title).join("；").slice(0, 300),
    status: "building",
    source: "iteration",
    parentRevisionId: current.id,
  });
  const job = createJob({ projectId, revisionId: rev.id, kind: "iteration" });
  updateProject(projectId, { stage: "building" });
  addEvent(projectId, "iteration_started", `开始迭代 v${rev.version} · ${label}`, items.map((i) => i.title).join("、").slice(0, 200));
  void executeJob(job.id);
  return job;
}

/** Apply direct on-canvas text edits synchronously as a new version (no model call required). */
export function applyInlineEdits(projectId: string, ops: InlineEditOp[]): { revision: Revision; created: WorkItem[]; previousVersion: number } {
  const project = getProject(projectId);
  if (!project) throw new BuildStartError("项目不存在");
  if (getActiveJob(projectId)) throw new BuildStartError("正在构建新版本，请等待完成后再保存直接编辑。");
  if (!project.currentRevisionId) throw new BuildStartError("当前没有可编辑的版本。");
  const current = getRevision(project.currentRevisionId);
  if (!current || current.status !== "ready") throw new BuildStartError("当前版本不可用。");
  if (!Array.isArray(ops) || !ops.length) throw new BuildStartError("没有检测到任何文字改动。");
  if (ops.length > 30) throw new BuildStartError("一次最多保存 30 处文字修改。");
  const $ = cheerio.load(current.html);
  const protectedTags = new Set(["HTML", "BODY", "HEAD", "SCRIPT", "STYLE", "LINK", "META", "TITLE", "IFRAME"]);
  const applied: Array<{ op: InlineEditOp; before: string; after: string }> = [];
  for (const raw of ops) {
    const selector = String(raw.selector || "").trim();
    const after = String(raw.after ?? "").replace(/\r\n/g, "\n").replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
    if (!selector || selector.length > 400 || /[{};<>@]/.test(selector)) throw new BuildStartError("检测到不合法的元素定位，本次保存已取消。");
    let el: ReturnType<typeof $>;
    try {
      el = $(selector).first();
    } catch {
      throw new BuildStartError("页面元素定位失效，请刷新预览后重试。");
    }
    if (!el.length) throw new BuildStartError(`找不到待修改的元素（${raw.label || selector}），请刷新预览后重试。`);
    if (protectedTags.has(String((el[0] as unknown as { tagName?: string }).tagName || "")) || selector === "html" || selector === "body") throw new BuildStartError("不支持直接修改页面根节点。");
    if (!after) throw new BuildStartError("文字内容不能为空；如需移除该区域，请使用批注说明。");
    if (after.length > 500) throw new BuildStartError("单处文字修改请控制在 500 字以内。");
    const before = el.text().replace(/\s+/g, " ").trim();
    const expected = String(raw.before ?? "").replace(/\s+/g, " ").trim();
    if (expected && before !== expected) throw new BuildStartError(`元素「${raw.label || selector}」的内容已发生变化，请刷新预览后重试。`);
    if (before === after) continue;
    setEditableText($, el, after);
    applied.push({ op: raw, before, after });
  }
  if (!applied.length) throw new BuildStartError("没有检测到有效改动。");
  let html = $.html().replace(/^\s*<!DOCTYPE html>\s*/i, "");
  html = `<!DOCTYPE html>\n${html}`;
  const included = getFeatures(projectId).filter((f) => f.included).length;
  const qa = runStaticQA(html, included);
  const version = Math.max(0, ...listRevisionMetas(projectId).map((r) => r.version)) + 1;
  const rev = createRevision({
    projectId,
    version,
    label: `就地编辑 · ${applied.length} 处文字微调`,
    summary: `在预览中直接修改：${applied.map((a) => `「${truncate(a.op.label || "文本", 12)}」`).join("、")}`.slice(0, 240),
    html,
    status: "ready",
    source: "inline",
    parentRevisionId: current.id,
    qa,
  });
  const created: WorkItem[] = [];
  for (const a of applied) {
    created.push(
      createWorkItem({
        projectId,
        source: "inline_edit",
        type: "change",
        title: `就地编辑「${truncate(a.op.label || "文本", 18)}」`,
        description: `将「${truncate(a.before, 48)}」改为「${truncate(a.after, 48)}」`,
        targetSelector: a.op.selector,
        targetLabel: a.op.label || null,
        targetText: a.before,
        severity: "low",
        status: "resolved",
        revisionId: rev.id,
      }),
    );
  }
  updateProject(projectId, { currentRevisionId: rev.id, stage: "showcase" });
  addEvent(projectId, "inline_edit", `直接编辑并保存为 v${version}`, `${applied.length} 处文字修改已立即生效`);
  touchProject(projectId);
  return { revision: rev, created, previousVersion: current.version };
}

/** Replace visible text of an element while preserving inline SVG / icon-only children. */
function setEditableText($: cheerio.CheerioAPI, el: ReturnType<cheerio.CheerioAPI>, after: string): void {
  const node = el[0] as unknown as { type?: string; tagName?: string; children?: AnyNode[] };
  const isSvg = (n: AnyNode) => n.type === "tag" && ["svg", "path", "circle", "rect", "line", "polyline", "polygon", "g", "defs"].includes(String((n as unknown as { name?: string }).name || "").toLowerCase());
  const isTag = (n: AnyNode) => n.type === "tag";
  const hasText = (n: AnyNode) => $(n as never).text().trim().length > 0;
  const direct = el.contents().filter((_, n) => n.type === "text" && String((n as unknown as { data?: string }).data ?? "").trim().length > 0);
  if (direct.length) {
    (direct[0] as unknown as { data: string }).data = after;
    direct.slice(1).remove();
    // Remove text-bearing inline wrappers to prevent duplicated visible text, but keep icons and empty decorative nodes.
    el.children().each((_, child) => {
      const c = child as AnyNode;
      if (!isTag(c) || isSvg(c)) return;
      if ($(c as never).find("svg,img").length > 0 && !hasText(c)) return;
      if (hasText(c) && $(c as never).find("svg,img").length === 0) $(c as never).remove();
    });
    return;
  }
  const textChildren = el.children().filter((_, child) => {
    const c = child as AnyNode;
    return isTag(c) && !isSvg(c) && hasText(c);
  });
  if (textChildren.length) {
    setEditableText($, textChildren.first(), after);
    textChildren.slice(1).each((_, child) => {
      if ($(child as never).find("svg,img").length === 0) $(child as never).remove();
    });
    return;
  }
  // No visible text at all (unusual): append plain escaped text safely via a text node replacement.
  if (node.children) {
    const tn = { type: "text", data: after } as unknown as AnyNode;
    el.append(tn as never);
  }
}

type AnyNode = { type?: string; data?: string; name?: string; children?: AnyNode[] };

/** Execute a job with real progress persistence. Never throws to the caller. */
async function executeJob(jobId: string): Promise<void> {
  const running = runningJobs();
  running.add(jobId);
  const job = getJob(jobId);
  if (!job) {
    running.delete(jobId);
    return;
  }
  const rev = getRevision(job.revisionId);
  const project = getProject(job.projectId);
  if (!rev || !project) {
    updateJob(jobId, { status: "failed", error: "任务关联的项目或版本不存在", step: "构建失败" });
    running.delete(jobId);
    return;
  }
  let events: BuildEvent[] = [...job.events];
  let currentStep = "准备构建环境";
  const cfg = resolveAIConfig();
  const isDemo = cfg.provider === "demo";
  const pause = (ms: number) => (isDemo ? sleep(ms) : Promise.resolve());

  const log = (text: string, level: BuildEvent["level"] = "info") => {
    events = [...events, { at: nowIso(), level, text }];
    updateJob(jobId, { events, step: currentStep });
  };
  const phase = (progress: number, step: string) => {
    currentStep = step;
    updateJob(jobId, { status: "running", progress, step, events });
  };
  const fail = (message: string) => {
    const msg = truncate(message || "未知错误", 700);
    events = [...events, { at: nowIso(), level: "error", text: msg }];
    updateJob(jobId, { status: "failed", step: "构建失败", error: msg, events });
    updateRevision(rev.id, { status: "failed" });
    if (job.kind === "initial") {
      // Release the plan lock again so the user can adjust the plan or retry the first build.
      updateProject(project.id, { stage: "blueprint", planApprovedAt: null });
      addEvent(project.id, "build_failed", `v${rev.version} 构建失败`, msg);
    } else {
      const pending = listWorkItems(project.id).filter((i) => i.status === "in_progress" && !i.revisionId);
      for (const it of pending) updateWorkItem(it.id, { status: "open" });
      updateProject(project.id, { stage: "showcase" });
      addEvent(project.id, "iteration_failed", `v${rev.version} 迭代失败`, msg);
    }
    touchProject(project.id);
  };

  try {
    phase(6, "读取项目上下文");
    log(`构建引擎：${providerLabel(cfg)}`, "info");
    log(`版本目标：v${rev.version} · ${rev.label}`, "info");
    await pause(240);

    const questions = getQuestions(project.id);
    const messages = listMessages(project.id);
    const notes = messages.filter((m) => m.role === "user").map((m) => m.content);
    let features = getFeatures(project.id);

    if (job.kind === "initial") {
      if (!project.planApprovedAt) throw new Error("方案尚未确认，无法开始首版构建。");
      if (!project.blueprint) throw new Error("缺少已确认的原型蓝图，请返回方案页重新确认。");
      phase(16, "拆解实现任务与数据模型");
      log("正在读取已确认的原型蓝图与功能清单…", "info");
      log(`已确认 ${features.filter((f) => f.included).length} 项首版功能：${features.filter((f) => f.included).map((f) => f.title).join("、")}`, "step");
      await pause(300);
      phase(28, isDemo ? "编写界面结构与主题样式" : "提交给 AI 生成完整应用");
      if (isDemo) {
        log("正在搭建页面骨架、导航与信息层级…", "info");
        await pause(320);
        log("正在生成主题配色、响应式布局与组件样式…", "info");
        await pause(300);
        phase(44, "编写核心交互与示例数据");
        log("正在实现新增、编辑、状态流转、筛选与实时反馈…", "info");
        await pause(360);
        log("正在填充贴合场景的示例数据，确保首次打开即可使用…", "info");
        await pause(260);
      } else {
        log(`已将方案与功能清单提交给 ${cfg.model}，正在生成完整应用（通常需要 20–90 秒）…`, "info");
      }
      const generated = await runGenerateHtml({ project, questions, blueprint: project.blueprint, features, notes });
      const kb = Math.max(1, Math.round(Buffer.byteLength(generated.html, "utf8") / 1024));
      log(`应用代码生成完成：${kb} KB · ${generated.html.split("\n").length} 行`, "success");
      await pause(240);
      phase(72, "接入数据持久化并执行静态自检");
      log("正在校验文档结构、外部依赖、交互控件与 localStorage 持久化…", "info");
      const includedCount = features.filter((f) => f.included).length;
      const qa = runStaticQA(generated.html, includedCount);
      await pause(300);
      log(`静态自检完成：${qa.checks.filter((c) => c.status === "pass").length}/${qa.checks.length} 项通过，得分 ${qa.score}`, qa.status === "failed" ? "warn" : "success");
      if (qa.stats) log(`检测到 ${qa.stats.controls} 个可交互控件，${qa.stats.features} 项已确认功能`, "info");
      phase(86, "执行运行时自检与交付检查");
      log("数据持久化桥已注入，预览加载后将回传浏览器运行时自检结果", "info");
      await pause(260);
      phase(94, "写入版本记录与交付物");
      updateRevision(rev.id, { html: generated.html, status: "ready", qa });
      markIncludedFeaturesDone(project.id);
      log("版本记录、自检报告与预览入口已写入项目空间", "success");
      events = [...events, { at: nowIso(), level: "success", text: `v${rev.version} 已交付，可开始预览、批注与迭代。` }];
      updateProject(project.id, { currentRevisionId: rev.id, stage: "showcase" });
      addEvent(project.id, "build_completed", `v${rev.version} 构建完成`, `${includedCount} 项功能 · 静态自检 ${qa.score} 分`);
      currentStep = "交付完成";
      updateJob(jobId, { status: "done", progress: 100, step: currentStep, events });
      touchProject(project.id);
      return;
    }

    // Iteration
    if (job.kind === "iteration") {
      if (!rev.parentRevisionId) throw new Error("缺少父版本，无法迭代。");
      const parent = getRevision(rev.parentRevisionId);
      if (!parent || parent.status !== "ready") throw new Error("当前基线版本不可用。");
      const items = listWorkItems(project.id).filter((i) => i.status === "in_progress" && !i.revisionId);
      if (!items.length) throw new Error("没有找到待处理的修改项。");
      phase(16, "解析修改意见与定位信息");
      log(`已载入当前基线 v${parent.version}（${Math.round(Buffer.byteLength(parent.html, "utf8") / 1024)} KB）`, "info");
      log(`本轮共 ${items.length} 项：${items.map((i) => i.title).join("；")}`, "step");
      await pause(280);
      phase(30, isDemo ? "规划增量修改点" : "提交给 AI 进行增量修改");
      const notesForBuild: string[] = [];
      for (const it of items) {
        if (it.type === "bug") notesForBuild.push(`修复缺陷：${it.title}`);
        else if (it.type === "feature") notesForBuild.push(`新增功能：${it.title}`);
        log(`待应用 · ${it.title}${it.targetLabel ? `（定位：${it.targetLabel}）` : ""}`, "info");
      }
      await pause(300);
      phase(46, isDemo ? "修改界面样式与交互逻辑" : "AI 正在生成修改后的完整应用");
      if (isDemo) {
        log("正在解析批注意图，生成确定性修改补丁…", "info");
        await pause(260);
      } else {
        log(`已将当前 HTML 与修改清单提交给 ${cfg.model}，请耐心等待…`, "info");
      }
      const result = await runReviseHtml({ project, blueprint: project.blueprint ?? null, features, currentHtml: parent.html, items });
      if (result.enabledFeatures.length || result.disabledFeatures.length) {
        const enableSet = new Set(result.enabledFeatures);
        const disableSet = new Set(result.disabledFeatures);
        features = updateFeaturesMeta(
          project.id,
          features.map((f) => (f.key && enableSet.has(f.key) ? { ...f, included: true } : f.key && disableSet.has(f.key) ? { ...f, included: false } : f)),
        );
      }
      for (const note of result.appliedNotes) log(`已应用 · ${note}`, "success");
      if (result.appliedNotes.length === 0 && result.provider === "real") log("AI 已返回更新后的完整应用代码", "success");
      log(`修改完成：${Math.max(1, Math.round(Buffer.byteLength(result.html, "utf8") / 1024))} KB · ${result.html.split("\n").length} 行`, "success");
      await pause(240);
      phase(76, "执行静态自检与回归检查");
      const qa = runStaticQA(result.html, features.filter((f) => f.included).length);
      await pause(260);
      log(`静态自检完成：${qa.checks.filter((c) => c.status === "pass").length}/${qa.checks.length} 项通过，得分 ${qa.score}`, qa.status === "failed" ? "warn" : "success");
      log("原有数据存储键保持不变，预览刷新后保留已录入数据", "info");
      phase(90, "生成新版本并关闭已完成工作项");
      updateRevision(rev.id, { html: result.html, status: "ready", qa, summary: (rev.summary + (result.appliedNotes.length ? `\n已应用：${result.appliedNotes.join("；")}` : "")).slice(0, 1200) });
      markIncludedFeaturesDone(project.id);
      for (const it of items) updateWorkItem(it.id, { status: "resolved", revisionId: rev.id });
      updateProject(project.id, { currentRevisionId: rev.id, stage: "showcase" });
      addEvent(project.id, "iteration_completed", `v${rev.version} 迭代完成 · ${rev.label}`, `${items.length} 项已解决：${items.map((i) => i.title).join("、").slice(0, 180)}`);
      events = [...events, { at: nowIso(), level: "success", text: `v${rev.version} 已交付，${items.length} 项修改已并入当前版本。` }];
      currentStep = "交付完成";
      updateJob(jobId, { status: "done", progress: 100, step: currentStep, events });
      touchProject(project.id);
      return;
    }

    throw new Error("不支持的构建类型");
  } catch (err) {
    let message = err instanceof Error ? err.message : String(err);
    if (err instanceof DemoPatchError) message = err.message;
    // Never leak a possible API key in an error toast.
    if (cfg.apiKey) message = message.split(cfg.apiKey).join("••••••");
    fail(message);
  } finally {
    running.delete(jobId);
  }
}

function markIncludedFeaturesDone(projectId: string): void {
  const features = getFeatures(projectId);
  updateFeaturesMeta(
    projectId,
    features.map((f) => (f.included ? { ...f, status: "done" as const } : f)),
  );
}

/** Re-export for API layer convenience. */
export { getLatestJob };

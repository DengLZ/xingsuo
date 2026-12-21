import type { Analysis, Blueprint, Feature, NecessaryCondition, Priority, Project, ProtoBlock, Question, UserFlow, WorkItem } from "../types";
import { newId, parseJson, truncate } from "../utils";
import { resolveAIConfig, type ResolvedAIConfig } from "./config";
import { completeChat } from "./providers";
import { chatMessages, discoverMessages, extractHtmlDocument, extractJsonObject, htmlBuildMessages, htmlReviseMessages, planMessages, revisePlanMessages } from "./prompts";
import { ARCHETYPES, STYLE_OPTIONS, detectArchetype, makeFeatures, styleDesign, type ArchetypeSpec, type StyleKey } from "./archetypes";
import { answersMap, demoChatReply, demoDiscover, demoPlan, demoRevisePlan, specForProject, type QuestionDraft, type RevisePlanResult } from "./demo-plan";
import { buildDemoHtml } from "./demo-html";
import { applyDemoPatches, DemoPatchError } from "./demo-patch";
import { themeFrom, themePalette } from "./themes";

export { DemoPatchError };

function asString(v: unknown, fallback = ""): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  return fallback;
}

function asStringArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => asString(x)).filter(Boolean);
  if (typeof v === "string" && v.trim()) return [v.trim()];
  return [];
}

function normalizeDiscover(raw: unknown, prompt: string): { analysis: Analysis; questions: QuestionDraft[] } {
  const fallback = demoDiscover(prompt);
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const a = (obj.analysis && typeof obj.analysis === "object" ? obj.analysis : obj) as Record<string, unknown>;
  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : Array.isArray(a.questions) ? a.questions : [];
  const seen = new Set<string>();
  const questions: QuestionDraft[] = [];
  rawQuestions.forEach((rq, i) => {
    if (!rq || typeof rq !== "object") return;
    const q = rq as Record<string, unknown>;
    let key = asString(q.key, `q${i + 1}`).replace(/[^a-zA-Z0-9_]/g, "_");
    if (!key) key = `q${i + 1}`;
    if (seen.has(key)) key = `${key}_${i + 1}`;
    seen.add(key);
    const type: Question["type"] = q.type === "multi" || q.type === "text" ? q.type : "single";
    let options = asStringArray(q.options);
    if (type !== "text" && options.length < 2) options = [...fallback.questions[0].options];
    questions.push({
      key,
      category: asString(q.category, "需求澄清"),
      question: asString(q.question, "还有哪些需要确认的偏好？"),
      why: asString(q.why, "这个回答会影响方案的范围与细节。"),
      type,
      options: type === "text" ? [] : options.slice(0, 6),
      placeholder: asString(q.placeholder) || undefined,
      required: typeof q.required === "boolean" ? q.required : i < 4,
    });
  });
  if (questions.length < 3) {
    // A model that ignored the format should not block the flow: repair with the fallback set.
    return fallback;
  }
  const qKeys = questions.map((q) => q.key);
  const conditions: NecessaryCondition[] = (Array.isArray(a.conditions) ? a.conditions : []).map((rc, i) => {
    const c = (rc && typeof rc === "object" ? rc : {}) as Record<string, unknown>;
    const status: NecessaryCondition["status"] = c.status === "known" || c.status === "assumption" || c.status === "missing" ? c.status : "missing";
    let questionKey = asString(c.questionKey) || undefined;
    if (questionKey && !qKeys.includes(questionKey)) questionKey = undefined;
    if (status === "missing" && !questionKey) questionKey = qKeys[Math.min(i, qKeys.length - 1)];
    return {
      key: asString(c.key, `condition_${i + 1}`),
      label: asString(c.label, "必要条件"),
      why: asString(c.why, "影响方案的完整性与可实施性。"),
      status,
      value: asString(c.value) || undefined,
      questionKey,
    };
  });
  const fbConds = fallback.analysis.conditions;
  const finalConds = conditions.length >= 3 ? conditions : fbConds;
  const tasks = (Array.isArray(a.tasks) ? a.tasks : [])
    .map((rt, i) => {
      if (typeof rt === "string") return { title: `${i + 1}. ${rt}`, description: "按工程化流程推进并产出可验证结果。", output: "阶段产出" };
      const t = (rt && typeof rt === "object" ? rt : {}) as Record<string, unknown>;
      const title = asString(t.title, `${i + 1}. 阶段任务`);
      return { title: /^\d/.test(title) ? title : `${i + 1}. ${title}`, description: asString(t.description, "拆解关键动作并逐步完成。"), output: asString(t.output, "阶段产出") };
    })
    .filter((t) => t.title.length > 2);
  const analysis: Analysis = {
    appName: asString(a.appName, fallback.analysis.appName).slice(0, 20),
    tagline: asString(a.tagline, fallback.analysis.tagline).slice(0, 36),
    summary: asString(a.summary, fallback.analysis.summary),
    goal: asString(a.goal, fallback.analysis.goal),
    targetUsers: asString(a.targetUsers, fallback.analysis.targetUsers),
    tasks: tasks.length >= 3 ? tasks.slice(0, 7) : fallback.analysis.tasks,
    conditions: finalConds,
    assumptions: asStringArray(a.assumptions).length ? asStringArray(a.assumptions).slice(0, 5) : fallback.analysis.assumptions,
  };
  return { analysis, questions };
}

function normalizeBlueprint(raw: unknown, spec: ArchetypeSpec, appNameFallback: string, style: StyleKey | null): Blueprint {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = (b.design && typeof b.design === "object" ? b.design : {}) as Record<string, unknown>;
  const fallbackDesign = { ...spec.design, ...styleDesign(spec, style) };
  const fallbackTheme = themeFrom(spec, style);
  let palette = Array.isArray(d.palette)
    ? d.palette.map((p, i) => {
        const x = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
        const hex = asString(x.hex);
        return { name: asString(x.name, ["主色", "辅色", "墨色", "纸面"][i] ?? "颜色"), hex: /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "", role: asString(x.role, "界面色彩") };
      })
    : [];
  palette = palette.filter((p) => p.hex);
  if (palette.length < 2) palette = themePalette(fallbackTheme);
  const screensRaw = Array.isArray(b.screens) ? b.screens : [];
  const screens = screensRaw
    .map((rs, i) => {
      const s = (rs && typeof rs === "object" ? rs : {}) as Record<string, unknown>;
      const blocks: ProtoBlock[] = (Array.isArray(s.blocks) ? s.blocks : []).map((rb) => {
        const x = (rb && typeof rb === "object" ? rb : {}) as Record<string, unknown>;
        const span = x.span === "half" || x.span === "third" || x.span === "full" ? x.span : undefined;
        return { type: asString(x.type, "cards"), label: asString(x.label, "内容区块"), hint: asString(x.hint) || undefined, span };
      });
      return {
        id: asString(s.id, `screen_${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_"),
        name: asString(s.name, `界面 ${i + 1}`),
        purpose: asString(s.purpose, "承载核心任务"),
        layout: asString(s.layout, "dashboard"),
        blocks: blocks.length ? blocks.slice(0, 10) : spec.screens[0].blocks,
      };
    })
    .filter((s) => s.name.length > 0)
    .slice(0, 4);
  const flows: UserFlow[] = (Array.isArray(b.flows) ? b.flows : [])
    .map((rf) => {
      const f = (rf && typeof rf === "object" ? rf : {}) as Record<string, unknown>;
      return { title: asString(f.title, "关键流程"), steps: asStringArray(f.steps).slice(0, 7) };
    })
    .filter((f) => f.steps.length > 0)
    .slice(0, 5);
  return {
    appName: asString(b.appName, appNameFallback).slice(0, 20) || appNameFallback,
    tagline: asString(b.tagline, spec.tagline).slice(0, 40) || spec.tagline,
    concept: asString(b.concept, `为「${spec.defaultAudience}」打造的${spec.label}应用。${spec.valueProp}。`),
    design: {
      mood: asString(d.mood, fallbackDesign.mood),
      palette: palette.slice(0, 6),
      typography: asString(d.typography, fallbackDesign.typography),
      layout: asString(d.layout, fallbackDesign.layout),
      signature: asString(d.signature, fallbackDesign.signature),
      styleKey: style ?? undefined,
    },
    screens: screens.length ? screens : parseJson<Blueprint["screens"]>(JSON.stringify(spec.screens), []),
    flows: flows.length ? flows : spec.flows,
  };
}

function normalizeFeatures(raw: unknown, spec: ArchetypeSpec, existing?: Feature[]): Feature[] {
  const arr = Array.isArray(raw) ? raw : [];
  const existingByKey = new Map((existing ?? []).map((f) => [f.key, f]));
  const existingById = new Map((existing ?? []).map((f) => [f.id, f]));
  const builtInByTitle = new Map(spec.features.map((f) => [f.title, f]));
  const used = new Set<string>();
  const out: Feature[] = [];
  arr.forEach((rf, i) => {
    if (!rf || typeof rf !== "object") return;
    const x = rf as Record<string, unknown>;
    const title = asString(x.title, `功能 ${i + 1}`);
    if (!title) return;
    const priority: Priority = x.priority === "P0" || x.priority === "P2" ? x.priority : "P1";
    const matchedBuiltIn = builtInByTitle.get(title);
    const oldCandidate = existingById.get(asString(x.id)) ?? existingByKey.get(asString(x.key)) ?? (matchedBuiltIn ? existingByKey.get(matchedBuiltIn.key) : undefined);
    let key = asString(x.key) || matchedBuiltIn?.key || oldCandidate?.key;
    if (key && used.has(key)) key = undefined;
    let id = asString(x.id);
    if (!id || out.some((f) => f.id === id)) id = oldCandidate?.id ?? newId("feat");
    if (used.has(id)) id = newId("feat");
    used.add(id);
    if (key) used.add(key);
    const acceptance = asStringArray(x.acceptance);
    out.push({
      id,
      key: key || undefined,
      title,
      description: asString(x.description, "可用的功能模块，具体行为见验收标准。"),
      priority,
      acceptance: acceptance.length ? acceptance.slice(0, 4) : ["操作路径可完整走通并即时反馈"],
      included: typeof x.included === "boolean" ? x.included : priority !== "P2",
      status: oldCandidate?.status ?? "planned",
    });
  });
  if (out.length < 3) return makeFeatures(spec, {});
  return out.slice(0, 12);
}

export interface PlanResult {
  blueprint: Blueprint;
  features: Feature[];
  projectName: string;
  accent: string;
}

export async function runDiscover(prompt: string): Promise<{ analysis: Analysis; questions: QuestionDraft[] }> {
  const cfg = resolveAIConfig();
  if (cfg.provider === "demo") return demoDiscover(prompt);
  const text = await completeChat(cfg, discoverMessages(prompt), { maxTokens: cfg.provider === "harness" ? 12000 : 4500, temperature: 0.45, ...(cfg.provider === "harness" ? { reasoningEffort: "high" } : {}) });
  const raw = extractJsonObject(text);
  return normalizeDiscover(raw, prompt);
}

export async function runPlan(project: Project, questions: Question[], notes: string[]): Promise<PlanResult> {
  const cfg = resolveAIConfig();
  if (cfg.provider === "demo") return demoPlan(project, questions, notes.join(" "));
  const spec = specForProject(project);
  const answers = answersMap(questions);
  const style = (STYLE_OPTIONS.find((s) => String(answers.style ?? "").includes(s.label))?.key ?? null) as StyleKey | null;
  const text = await completeChat(cfg, planMessages(project, questions, notes), { maxTokens: cfg.provider === "harness" ? 16000 : 6000, temperature: 0.5, ...(cfg.provider === "harness" ? { reasoningEffort: "high" } : {}) });
  const raw = extractJsonObject(text) as Record<string, unknown>;
  const blueprint = normalizeBlueprint(raw.blueprint ?? raw, spec, project.name, style);
  const features = normalizeFeatures(raw.features, spec);
  const primary = blueprint.design.palette.find((p) => p.name.includes("主色") || p.role.includes("按钮"));
  return { blueprint, features, projectName: blueprint.appName, accent: primary?.hex ?? themeFrom(spec, style).accent };
}

export async function runRevisePlan(project: Project, questions: Question[], blueprint: Blueprint, features: Feature[], feedback: string): Promise<RevisePlanResult> {
  const cfg = resolveAIConfig();
  if (cfg.provider === "demo") return demoRevisePlan(project, questions, blueprint, features, feedback);
  const spec = specForProject(project);
  const answers = answersMap(questions);
  const style = (STYLE_OPTIONS.find((s) => String(answers.style ?? "").includes(s.label))?.key ?? null) as StyleKey | null;
  const text = await completeChat(cfg, revisePlanMessages(project, questions, blueprint, features, feedback), { maxTokens: cfg.provider === "harness" ? 16000 : 6000, temperature: 0.45, ...(cfg.provider === "harness" ? { reasoningEffort: "high" } : {}) });
  const raw = extractJsonObject(text) as Record<string, unknown>;
  const nextBlueprint = normalizeBlueprint(raw.blueprint ?? raw, spec, blueprint.appName, (blueprint.design.styleKey as StyleKey | undefined) ?? style);
  const nextFeatures = normalizeFeatures(raw.features, spec, features);
  return { blueprint: nextBlueprint, features: nextFeatures, changed: true, notes: asStringArray(raw.notes).slice(0, 4) };
}

export async function runChat(project: Pick<Project, "prompt">, questions: Question[], message: string): Promise<string> {
  const cfg = resolveAIConfig();
  if (cfg.provider === "demo") return demoChatReply(project, message);
  const reply = await completeChat(cfg, chatMessages(project as Project, questions, message), { maxTokens: cfg.provider === "harness" ? 1500 : 400, temperature: 0.6, timeoutMs: 60000, ...(cfg.provider === "harness" ? { reasoningEffort: "off" } : {}) });
  return truncate(reply.trim().replace(/^["“]|["”]$/g, ""), 260);
}

export interface RefineRequestInput {
  type: WorkItem["type"];
  severity: WorkItem["severity"];
  text: string;
  targetLabel?: string | null;
  targetSelector?: string | null;
  appName?: string | null;
}

/**
 * Turn a vague, emotional comment ("this looks bad") into a small, scoped, executable
 * request for the code-generating model. Read-only helper: it never creates a WorkItem.
 */
export async function runRefineRequest(input: RefineRequestInput): Promise<string> {
  const cfg = resolveAIConfig();
  const raw = input.text.trim().replace(/\s+/g, " ").slice(0, 800);
  const target = input.targetLabel ? `选中的元素：${input.targetLabel}` : "没有选中特定元素（按整体流程理解）";
  if (cfg.provider === "demo") {
    const subject = input.targetLabel ? `「${input.targetLabel}」` : "这个功能";
    if (input.type === "bug") {
      return `修复${subject}的异常：${raw}。期望恢复正常显示和可用行为并给出明确反馈；只改相关逻辑，其他功能、文案与数据保持不变。`;
    }
    if (input.type === "feature") {
      return `为${subject}新增能力：${raw}。要求入口清晰、有操作反馈，刷新后结果仍保留；不影响已有功能与数据。`;
    }
    if (/挤|拥挤|留白/.test(raw)) return `调整${subject}的间距：适当增加内边距与留白，精简次要信息，让层级更清楚；只改这个元素，整体风格与数据保持不变。`;
    if (/丑|不好看|不搭|不协调/.test(raw)) return `让${subject}更协调、更好看：提高文字对比度与视觉层次，减少不必要的装饰，保持整体风格统一；只改这个元素，其他功能与数据保持不变。`;
    if (/小|大|醒目|显眼/.test(raw)) return `调整${subject}的视觉层级：${raw}。用适度的字号、字重或色彩对比提高可读性；只改这个元素，其他功能与数据保持不变。`;
    return `调整${subject}：${raw}。请做最小且可验收的改动，只调整这个元素及其直接关联的交互；其他功能、文案、布局与数据保持不变。`;
  }
  const system = `你是「形所 MORPH」的需求整理助手。用户选中了应用中的一块区域，但不知道怎么把不满说清楚。请把用户含糊的原始想法改写成一条简洁、可执行、范围可控的中文修改需求，交给代码生成模型执行。\n只输出改写后的需求正文（1–3 句、≤180 字），不要解释、不要编号、不要 Markdown。规则：1. 保留用户原意，不要擅自发明新功能；2. 有选中元素时明确指向该元素；3. 需求必须可验收、尽量具体（例如把“好看一点”具体为层级/对比度/留白，但不要过度假设）；4. 明确写出“只改相关部分，其他功能、文案、布局与数据保持不变”；5. 缺陷只描述现象与期望行为；6. 如果用户原话已经足够清楚，可以轻微整理，不要改写过度。`;
  const user = `应用：${input.appName || "当前应用"}\n意见类型：${input.type === "bug" ? "缺陷修复" : input.type === "feature" ? "新增功能" : "体验修改"}\n优先级：${input.severity}\n${target}\n${input.targetSelector ? `元素选择器：${input.targetSelector}\n` : ""}用户原话：${raw}\n\n请输出一条可以直接执行的修改需求。`;
  const text = await completeChat(cfg, [{ role: "system", content: system }, { role: "user", content: user }], {
    maxTokens: cfg.provider === "harness" ? 1200 : 500,
    temperature: 0.2,
    timeoutMs: 60000,
    ...(cfg.provider === "harness" ? { reasoningEffort: "off" as string } : {}),
  });
  const cleaned = text.trim().replace(/^["“]|["”]$/g, "").replace(/^```[\s\S]*?\n/, "").trim();
  if (!cleaned) throw new Error("AI 没有返回整理后的描述，请重试。");
  return cleaned.slice(0, 300);
}

export interface GenerateHtmlInput {
  project: Project;
  questions: Question[];
  blueprint: Blueprint | null;
  features: Feature[];
  notes?: string[];
}

export async function runGenerateHtml(input: GenerateHtmlInput): Promise<{ html: string; provider: "demo" | "real" }> {
  const cfg = resolveAIConfig();
  if (cfg.provider === "demo") {
    return { html: buildDemoHtml({ project: input.project, questions: input.questions, blueprint: input.blueprint, features: input.features }), provider: "demo" };
  }
  if (!input.blueprint) throw new Error("方案尚未生成，无法开始实现。");
  const text = await completeChat(cfg, htmlBuildMessages({ project: input.project, questions: input.questions, blueprint: input.blueprint, features: input.features, notes: input.notes ?? [] }), { maxTokens: cfg.provider === "harness" ? 30000 : 18000, temperature: 0.35, timeoutMs: 480000, ...(cfg.provider === "harness" ? { reasoningEffort: "off" } : {}) });
  return { html: extractHtmlDocument(text), provider: "real" };
}

export interface ReviseHtmlInput {
  project: Project;
  blueprint: Blueprint | null;
  features: Feature[];
  currentHtml: string;
  items: WorkItem[];
}

export interface ReviseHtmlOutput {
  html: string;
  appliedNotes: string[];
  enabledFeatures: string[];
  disabledFeatures: string[];
  provider: "demo" | "real";
}

export async function runReviseHtml(input: ReviseHtmlInput): Promise<ReviseHtmlOutput> {
  const cfg = resolveAIConfig();
  if (cfg.provider === "demo") {
    const spec = specForProject(input.project);
    const res = applyDemoPatches(input.currentHtml, input.items, spec);
    return { html: res.html, appliedNotes: res.applied, enabledFeatures: res.enabledFeatures, disabledFeatures: res.disabledFeatures, provider: "demo" };
  }
  const text = await completeChat(cfg, htmlReviseMessages({ project: input.project, blueprint: input.blueprint, currentHtml: input.currentHtml, items: input.items }), { maxTokens: cfg.provider === "harness" ? 30000 : 18000, temperature: 0.3, timeoutMs: 480000, ...(cfg.provider === "harness" ? { reasoningEffort: "off" } : {}) });
  return { html: extractHtmlDocument(text), appliedNotes: [], enabledFeatures: [], disabledFeatures: [], provider: "real" };
}

export function providerLabel(cfg: ResolvedAIConfig): string {
  if (cfg.provider === "demo") return "Morph 演示引擎";
  if (cfg.provider === "harness") return "Harness AI（共享当前默认模型）";
  return `${cfg.provider === "anthropic" ? "Anthropic" : "OpenAI 兼容"} · ${cfg.model}`;
}

export function specFor(prompt: string): ArchetypeSpec {
  return detectArchetype(prompt) ?? ARCHETYPES.generic;
}

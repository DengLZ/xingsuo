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

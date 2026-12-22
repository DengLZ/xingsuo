import type { Analysis, Blueprint, Feature, NecessaryCondition, Priority, Project, ProtoBlock, Question, RequirementReview, RequirementReviewItem, RequirementVerdict, UserFlow, WorkItem } from "../types";
import { formatAnswer, newId, parseJson, truncate } from "../utils";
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

const REVIEW_VERDICTS: RequirementVerdict[] = ["reasonable", "needs_adjustment", "risky"];

function demoRequirementReview(features: Feature[]): RequirementReview {
  const included = features.filter((f) => f.included);
  const items: RequirementReviewItem[] = features.map((f) => {
    const t = f.title;
    if (/上传|附件|文档|图片|视频|导入/.test(t)) {
      return { requirement: t, verdict: "needs_adjustment", reason: "当前交付边界是单文件前端，数据保存在浏览器 localStorage；直接存储大文件或复杂导入会受容量、格式解析与浏览器兼容性限制。", suggestion: "首版先支持文本、链接或小体量 JSON；文件解析与云存储明确放到后续版本。" };
    }
    if (/权限|角色|登录|账号|注册|多人|协作|支付|实时|通知|消息/.test(t)) {
      return { requirement: t, verdict: "needs_adjustment", reason: "这类能力依赖账号体系或后端服务，超出“免登录、单页、本地保存”的首版约束；勉强做容易变成无法验收的假功能。", suggestion: "先服务单个使用者的完整闭环；账号/协作作为下一阶段，并同步规划后端与数据迁移。" };
    }
    if (/AI|智能|自动|推荐|生成/.test(t)) {
      return { requirement: t, verdict: "needs_adjustment", reason: "如果没有清晰规则与失败回退，智能能力难以验证，容易成为不透明的黑箱。", suggestion: "先做可解释的规则版（少量可手工校正），确认价值后再接入模型。" };
    }
    if (/导出|导入/.test(t)) {
      return { requirement: t, verdict: "reasonable", reason: "导出能降低数据被锁死的风险，实现成本也相对独立；放在核心闭环之后更合适。", suggestion: "按当前优先级作为 P1/P2 的增强项，保留入口即可。" };
    }
    if (/统计|图表|概览|目标|预算|分析/.test(t)) {
      return { requirement: t, verdict: "reasonable", reason: "总览能把数据变成反馈，适合作为体验层增强；但要避免为了图表堆砌无关指标。", suggestion: "只保留能指导下一步行动的 2–4 个核心指标，不必追求大屏。" };
    }
    if (/搜索|筛选|分类|标签/.test(t)) {
      return { requirement: t, verdict: "reasonable", reason: "当内容逐步积累时，检索和筛选能显著降低找东西的成本；首版可先做关键词与最关键的一个筛选维度。", suggestion: "等核心数据能持续录入后再加复杂筛选，避免空数据时入口显得多余。" };
    }
    if (/删除|编辑|新增|新建|记录|添加/.test(t)) {
      return { requirement: t, verdict: "reasonable", reason: "这是数据完整生命周期的基础，不应当为了简洁砍掉。", suggestion: "保留，并为破坏性操作加确认或可撤销反馈。" };
    }
    return { requirement: t, verdict: "reasonable", reason: f.priority === "P0" ? "它支撑首版的核心价值闭环，范围聚焦，建议保留。" : "作为增强项可以保留，但需要可观察的验收标准，避免变成摆设。", suggestion: f.included ? undefined : "当前不进入首版也可以；用真实使用频率决定何时加入。" };
  });
  const risky = items.filter((i) => i.verdict !== "reasonable");
  let summary = "整体需求与首版目标基本一致：核心数据的增删改与关键视图构成闭环，增强项也没有抢夺主线。建议保持“核心先跑通，增强后置”的顺序，不必为了显得完整而堆功能。";
  if (included.length > 7) summary = `当前进入首版的需求有 ${included.length} 项，范围偏大。首版应优先保证核心闭环可用，建议把增强项后置（例如先保留 P0/P1 的主路径，把导出、统计等留到下一轮）；否则每项都只做到 60 分，体验反而下降。`;
  if (risky.length > 0) summary = `本次评审发现 ${risky.length} 项需求需要先收敛或换一种更轻的做法：${risky.map((i) => i.requirement).join("、")}。它们不是“不能做”，而是以当前单页、本地存储的交付方式，投入产出比不够稳定，建议先缩小范围。`;
  const alternatives = Array.from(new Set(items.map((i) => i.suggestion).filter((s): s is string => !!s))).slice(0, 4);
  return {
    summary,
    verdict: risky.length > 0 ? "needs_adjustment" : "reasonable",
    principles: [
      "先保证核心操作闭环，再投入增强项；不为“看起来完整”堆功能。",
      "每项需求都要能用 1–2 个可观察的结果验收，而不是停在口号。",
      "超出单页与 localStorage 约束的重能力（账号、协作、支付、云存储）先记录，不混进首版。",
    ],
    items,
    alternatives,
    reviewedAt: new Date().toISOString(),
  };
}

function normalizeRequirementReview(raw: unknown, features: Feature[]): RequirementReview {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawItems = Array.isArray(o.items) ? o.items : [];
  const items: RequirementReviewItem[] = rawItems.slice(0, 20).map((x) => {
    const it = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    return {
      requirement: asString(it.requirement || it.title || it.feature).slice(0, 100) || "未命名需求",
      verdict: (REVIEW_VERDICTS.includes(it.verdict as RequirementVerdict) ? it.verdict : "reasonable") as RequirementVerdict,
      reason: asString(it.reason || it.why).slice(0, 500) || "建议结合首版目标进一步验收。",
      suggestion: asString(it.suggestion || it.alternative || it.better).slice(0, 400) || undefined,
    };
  });
  if (!items.length) throw new Error("专家评审没有返回逐条评估结果，请重试。");
  // Ensure every feature has at least a fallback row even if the model omitted one.
  for (const f of features) {
    if (!items.some((it) => it.requirement === f.title || it.requirement.includes(f.title) || f.title.includes(it.requirement))) {
      items.push({ requirement: f.title, verdict: "reasonable", reason: "模型未单独点评这一项；从首版范围看可以保留，但仍需按验收标准逐条验证。", suggestion: f.included ? undefined : "如资源有限可继续后置。" });
    }
  }
  const verdict = REVIEW_VERDICTS.includes(o.verdict as RequirementVerdict) ? (o.verdict as RequirementVerdict) : (items.some((i) => i.verdict !== "reasonable") ? "needs_adjustment" : "reasonable");
  return {
    summary: asString(o.summary).slice(0, 900) || "专家已对当前需求逐项给出评估。",
    verdict,
    principles: asStringArray(o.principles).slice(0, 6),
    items,
    alternatives: asStringArray(o.alternatives || o.alternativeSuggestions).slice(0, 5),
    reviewedAt: new Date().toISOString(),
  };
}

/** Professionally critique the functional requirements: is each one sensible, and is there a lighter/better alternative? */
export async function runRequirementReview(project: Project, questions: Question[], features: Feature[], notes: string[] = []): Promise<RequirementReview> {
  const cfg = resolveAIConfig();
  if (cfg.provider === "demo") return demoRequirementReview(features);
  const qa = questions.map((q) => `- ${q.question} → ${formatAnswer(q.answer) || "（未回答）"}`).join("\n");
  const reqs = features.map((f, i) => `${i + 1}. [${f.priority}${f.included ? " · 首版" : " · 后续"}] ${f.title}：${f.description}`).join("\n");
  const system = `你是「形所 MORPH」的资深产品负责人，必须站在专业者立场辩证地评审用户的需求，而不是一味附和。\n当前交付约束：单文件前端应用、浏览器 localStorage、无独立后端/账号/支付；首版应该聚焦一个可验证的核心闭环。\n请逐条判断需求是否合理、是否过度设计、是否与用户目标冲突，并给出更小、更具体、更可验收的替代方案。用户已经提供的信息要充分尊重，不要把必需的 P0 核心砍掉；也不要为了“高级”新增用户没提出的能力。\n只输出合法 JSON（不要 Markdown）：{\"summary\":\"整体评价 2–4 句\",\"verdict\":\"reasonable|needs_adjustment|risky\",\"principles\":[\"3–5 条评审原则\"],\"items\":[{\"requirement\":\"对应需求标题\",\"verdict\":\"reasonable|needs_adjustment|risky\",\"reason\":\"为什么\",\"suggestion\":\"更好的解决方案（没有可省略）\"}],\"alternatives\":[\"2–4 条整体建议\"]}\n规则：items 要覆盖每一条功能需求（用功能标题作为 requirement）；suggestion 必须具体可执行，不能只说“优化体验”；中文、克制、直接。`;
  const user = `原始需求：${project.prompt}\n\n需求问答：\n${qa}\n\n补充沟通：\n${notes.length ? notes.join("\n") : "（无）"}\n\n当前功能需求：\n${reqs}\n\n请评审。`;
  const text = await completeChat(cfg, [{ role: "system", content: system }, { role: "user", content: user }], {
    maxTokens: cfg.provider === "harness" ? 9000 : 5000,
    temperature: 0.3,
    timeoutMs: 180000,
    ...(cfg.provider === "harness" ? { reasoningEffort: "low" } : {}),
  });
  return normalizeRequirementReview(extractJsonObject(text), features);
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

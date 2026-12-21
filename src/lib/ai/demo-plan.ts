import type { Analysis, Blueprint, Feature, Project, Question, UserFlow } from "../types";
import { parseJson, truncate } from "../utils";
import {
  ARCHETYPES,
  STYLE_OPTIONS,
  buildFlows,
  detectArchetype,
  makeFeatures,
  styleDesign,
  styleKeyFromAnswer,
  type ArchetypeSpec,
  type StyleKey,
} from "./archetypes";
import { themeFrom, themePalette } from "./themes";

export interface QuestionDraft {
  key: string;
  category: string;
  question: string;
  why: string;
  type: Question["type"];
  options: string[];
  placeholder?: string;
  required: boolean;
}

export function answersMap(questions: Array<Pick<Question, "key" | "answer">>): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const q of questions) {
    if (q.answer === null || q.answer === undefined) continue;
    if (Array.isArray(q.answer) ? q.answer.length : q.answer.trim()) out[q.key] = q.answer;
  }
  return out;
}

function asText(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function asList(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

export function cleanAppName(raw: string): string {
  return raw
    .replace(/^[「“"'《\s]+|[」”"'》\s]+$/g, "")
    .replace(/[，。,.；;！!？?]+$/g, "")
    .trim()
    .slice(0, 20);
}

function extractNameFromPrompt(prompt: string): string | null {
  const patterns = [
    /(?:叫做|取名为|取名叫|名字叫|名字是|名为|名叫|命名为)\s*[「“"'《]?([^，。,.；;！!？?\s」”"'》]{2,16})/,
    /[「“"《]([^」”"》]{2,12})[」”"》]\s*(?:这|是|的)?(?:个|款)?(?:应用|APP|App|app|工具|系统|网页|网站|小程序|平台)/,
  ];
  for (const re of patterns) {
    const m = prompt.match(re);
    if (m?.[1]) {
      const name = cleanAppName(m[1]);
      if (name && !/^(一个|这个|那个|我们|我的)/.test(name)) return name;
    }
  }
  return null;
}

function inferAudience(prompt: string, spec: ArchetypeSpec): string {
  const m = prompt.match(/(?:面向|给)([^，。,；;]{2,24}?)(?:使用|用的|打造|做|搭建|设计|，|,|。)/);
  if (m?.[1]) {
    const candidate = m[1].replace(/^(我|我们|一个|一款|一套)/, "").trim();
    if (candidate.length >= 2 && !/^(自己|我|个人|大家)$/.test(candidate)) return candidate;
  }
  return spec.defaultAudience;
}

/** Offline, deterministic "product strategist": task analysis + necessary conditions + questions. */
export function demoDiscover(prompt: string): { analysis: Analysis; questions: QuestionDraft[] } {
  const spec = detectArchetype(prompt);
  const appName = extractNameFromPrompt(prompt) ?? spec.defaultName;
  const audience = inferAudience(prompt, spec);
  const shortPrompt = truncate(prompt, 64);

  const analysis: Analysis = {
    appName,
    tagline: spec.tagline,
    summary: `你想做一款「${spec.label}」应用。它的核心价值不是堆功能，而是${spec.valueProp}。我会先把这件事拆成可交付的任务，再只追问真正影响方案的必要条件。`,
    goal: `为「${audience}」打造一款真正可用的${spec.label}应用，首版跑通「${spec.coreFlow}」，并让数据在刷新后仍然保留。`,
    targetUsers: audience,
    tasks: spec.tasks.map((t, index) => ({
      title: `${index + 1}. ${t.title}`,
      description: t.description,
      output: t.output,
    })),
    conditions: [
      { key: "audience", label: "目标用户与使用场景", why: "决定首屏默认视图、信息密度与示例内容的措辞。", status: "missing", questionKey: "audience" },
      { key: "core_features", label: "首版核心范围", why: "用来排定 P0 / P1，避免把首版做成大而全的后台。", status: "missing", questionKey: "core_features" },
      { key: "data_fields", label: "关键数据与字段", why: "字段决定数据模型、表单与后续扩展方式，是生成可用应用的必要输入。", status: "missing", questionKey: "data_fields" },
      { key: "design_tone", label: "品牌气质与视觉方向", why: "视觉方向会落到配色、圆角、字体与原型上，提前确认能减少返工。", status: "missing", questionKey: "style" },
      { key: "scope", label: "交付边界与运行约束", why: "明确本次交付边界；不额外说明时，默认按「轻量单页、免注册、数据自动保存」推进。", status: "assumption", value: "轻量单页应用 · 打开即用 · 无需注册", questionKey: "scope" },
    ],
    assumptions: [
      `原始需求已记录：「${shortPrompt}」`,
      "首版以单页 Web 应用交付，优先保证核心闭环可真实操作，不引入登录、支付或第三方服务依赖。",
      "应用数据自动保存在项目空间，刷新页面或下一次打开时继续保留；可随时随版本导出。",
    ],
  };

  const questions: QuestionDraft[] = [
    {
      key: "audience",
      category: "用户与场景",
      question: `「${appName}」主要给谁使用？`,
      why: "不同使用者的默认视图和操作路径不同。选一个最贴近的场景即可。",
      type: "single",
      options: spec.audienceOptions,
      required: true,
    },
    {
      key: "core_features",
      category: "核心范围",
      question: "第一版最想先解决哪些问题？（可多选）",
      why: "我会把你选中的能力放入首版，其余进入 P2 或后续迭代，避免范围失控。",
      type: "multi",
      options: spec.questionFeatures,
      required: true,
    },
    {
      key: "data_fields",
      category: "数据与规则",
      question: spec.dataQuestion,
      why: "这决定真正要保存哪些数据，也决定新增 / 编辑表单里出现哪些字段。",
      type: "single",
      options: spec.dataOptions,
      required: true,
    },
    {
      key: "style",
      category: "视觉与体验",
      question: "你希望它第一眼给人什么感觉？",
      why: "我会把选择落到真实的配色、字体、圆角和原型稿上。",
      type: "single",
      options: STYLE_OPTIONS.map((s) => s.value),
      required: true,
    },
    {
      key: "scope",
      category: "交付边界",
      question: "首版交付节奏，你更倾向哪一种？",
      why: "轻量单页能更快跑通闭环；完整工作台会默认开启全部 P1 能力。不选则按轻量单页推进。",
      type: "single",
      options: ["先做轻量单页，跑通核心流程", "做成更完整的工作台，包含统计与辅助视图"],
      required: false,
    },
    {
      key: "app_name",
      category: "品牌命名",
      question: "有想好的应用名字吗？（选填）",
      why: "名字会出现在标题、浏览器标签与导出的应用里；不填就使用我建议的名字。",
      type: "text",
      placeholder: spec.defaultName,
      options: [],
      required: false,
    },
  ];

  return { analysis, questions };
}

export function specForProject(project: Pick<Project, "prompt">): ArchetypeSpec {
  return detectArchetype(project.prompt);
}

function buildBlueprint(spec: ArchetypeSpec, appName: string, audience: string, dataChoice: string, style: StyleKey | null): Blueprint {
  const theme = themeFrom(spec, style);
  const design = styleDesign(spec, style);
  const firstLine = spec.flows[0]?.steps ?? [];
  const extra: UserFlow = {
    title: "体验与数据闭环",
    steps: [
      `打开「${appName}」即可看到真实示例数据与清晰的主操作入口。`,
      `围绕「${dataChoice || spec.dataSummary}」组织字段，新增或修改后即时生效。`,
      "关键操作都有空状态、校验提示与成功反馈，不依赖外部服务。",
      "每次变更自动写入数据层，刷新页面或下次打开依然保留。",
    ],
  };
  const flows = buildFlows(spec, firstLine.length >= 4 ? firstLine.slice(0, 4) : ["选择核心入口", "完成关键操作", "看到即时反馈", "数据自动保存"]);
  return {
    appName,
    tagline: spec.tagline,
    concept: `为「${audience}」打造的${spec.label}应用。${spec.valueProp}。数据上重点关注：${dataChoice || spec.dataSummary}。`,
    design: { ...design, palette: themePalette(theme), styleKey: style ?? undefined },
    screens: parseJson<Blueprint["screens"]>(JSON.stringify(spec.screens), []),
    flows: [...flows.filter((f) => f.title !== "体验与数据闭环"), extra],
  };
}

/** Offline plan: prototype + design direction + prioritised, testable feature list. */
export function demoPlan(
  project: Pick<Project, "prompt">,
  questions: Array<Pick<Question, "key" | "answer">>,
  extraNotes = "",
): { blueprint: Blueprint; features: Feature[]; projectName: string; accent: string } {
  const spec = detectArchetype(project.prompt);
  const answers = answersMap(questions);
  const style = styleKeyFromAnswer(answers.style) ?? (extraNotes ? parseStyleFromText(extraNotes) : null);
  const appName = cleanAppName(asText(answers.app_name)) || extractNameFromPrompt(project.prompt) || spec.defaultName;
  const audience = asText(answers.audience) || spec.defaultAudience;
  const selected = asList(answers.core_features);
  const scope = asText(answers.scope);
  const lightweight = scope.startsWith("先做轻量");
  const dataChoice = asText(answers.data_fields);
  const feedbackAdd = extraNotes ? detectFeatureIntents(spec, extraNotes).add : [];
  const features = makeFeatures(spec, { selected, lightweight, feedbackAdd });
  const blueprint = buildBlueprint(spec, appName, audience, dataChoice, style);
  return { blueprint, features, projectName: appName, accent: themeFrom(spec, style).accent };
}

/* ------------------------------------------------------------------ */
/* Feedback interpretation for plan revisions                          */
/* ------------------------------------------------------------------ */

const FEATURE_HINTS: Record<string, string[]> = {
  export: ["导出", "备份", "下载数据", "下载文件"],
  archive: ["归档", "清理已完成", "清理完成"],
  insights: ["统计", "概览", "仪表盘", "数据看板", "完成率", "看板概览", "数据总览", "总结"],
  budget: ["预算", "超支", "提醒"],
  chart: ["图表", "可视化", "环形图", "柱状图", "趋势图", "占比图", "支出占比"],
  goal: ["储蓄目标", "存钱目标", "存钱", "攒钱"],
  pick: ["帮我选", "随机推荐", "抽一本", "随机一首"],
  report: ["周报", "复盘", "周报卡"],
  quote: ["每日一句", "鼓励语", "鸡汤", "每日提醒"],
  service_manage: ["服务管理", "新增服务", "管理服务", "添加服务"],
  order_notes: ["取餐方式", "订单备注", "备注", "堂食", "外带", "口味"],
  promo: ["满减", "优惠", "折扣", "促销", "优惠券"],
  pin: ["置顶"],
  search: ["搜索", "筛选", "过滤", "排序", "查找"],
};

export function featureTokens(d: { key: string; title: string; terms?: string[] }): string[] {
  const cleaned = d.title.replace(/[（）()、，,。：:\s]/g, "");
  const tokens = new Set<string>([cleaned, ...(d.terms ?? []), ...(FEATURE_HINTS[d.key] ?? [])]);
  // Add meaningful sub-phrases from Chinese titles (split on "与/和/的").
  d.title.split(/[与和、，,/／及]|的/).forEach((part) => {
    const p = part.trim();
    if (p.length >= 2) tokens.add(p);
  });
  return [...tokens].filter((t) => t.length >= 2);
}

function detectFeatureIntents(spec: ArchetypeSpec, feedback: string): { add: string[]; remove: string[] } {
  const add = new Set<string>();
  const remove = new Set<string>();
  const clauses = feedback.split(/[，。；;！!？?\n]/).map((s) => s.trim()).filter(Boolean);
  const addWords = /增加|添加|加上|加入|新增|需要|想要|要有|支持|补充|多一个|加一个|加个|来一个|再加|还要|顺便|希望有|提供|开启|打开/;
  const removeWords = /去掉|删除掉|删掉|移除|不要|取消|不需要|拿掉|隐藏|关掉|去除|精简掉/;
  for (const clause of clauses) {
    for (const d of spec.features) {
      const matched = featureTokens(d).some((t) => clause.includes(t));
      if (!matched) continue;
      if (removeWords.test(clause) && d.priority !== "P0") remove.add(d.key);
      else if (addWords.test(clause)) add.add(d.key);
    }
  }
  return { add: [...add], remove: [...remove] };
}

function parseStyleFromText(text: string): StyleKey | null {
  const patterns: Array<[StyleKey, RegExp]> = [
    ["dark", /暗色|深色|夜间|黑夜|深墨|暗黑|dark|黑金|黑底/i],
    ["minimal", /极简|简约|克制|留白|性冷淡|极简主义|黑白|商务/],
    ["fresh", /清新|自然|森系|治愈|清爽|鼠尾草|原木风|日系/],
    ["bold", /大胆|鲜明|撞色|高饱和|波普|多巴胺|活力|抢眼|醒目/],
    ["warm", /温暖|手作|奶油|柔和|米白|陶土|温馨|复古|手账|暖色|暖调/],
  ];
  for (const [key, re] of patterns) if (re.test(text)) return key;
  return null;
}

const COLOR_WORDS: Array<[RegExp, string, string]> = [
  [/深蓝|藏蓝|海军蓝|靛蓝/, "#27408B", "深蓝"],
  [/天蓝|浅蓝|雾蓝/, "#4E8FD8", "天蓝"],
  [/蓝/, "#3461D9", "蓝色"],
  [/墨绿|深绿|松绿/, "#1F5A46", "墨绿"],
  [/薄荷|青绿|青色/, "#1D9A8A", "青绿"],
  [/绿/, "#3F7D5A", "绿色"],
  [/紫|薰衣草/, "#7256C8", "紫色"],
  [/粉|玫瑰|樱/, "#D9678A", "粉色"],
  [/红|朱红|正红/, "#D6453A", "红色"],
  [/橘|橙|陶土/, "#E5602F", "橙色"],
  [/金|黄|琥珀/, "#D09A24", "金色"],
  [/棕|咖啡|焦糖/, "#8A5A36", "棕色"],
  [/黑|石墨/, "#242321", "黑色"],
];

function parseColorFromText(text: string): { hex: string; name: string } | null {
  if (!/主色|主题色|强调色|按钮颜色|配色|颜色|色调|换成|改成|改为|换成/.test(text)) return null;
  for (const [re, hex, name] of COLOR_WORDS) if (re.test(text)) return { hex, name };
  return null;
}

export interface RevisePlanResult {
  blueprint: Blueprint;
  features: Feature[];
  changed: boolean;
  notes: string[];
}

/** Apply natural-language plan feedback in the offline demo engine. */
export function demoRevisePlan(
  project: Pick<Project, "prompt">,
  questions: Array<Pick<Question, "key" | "answer">>,
  blueprint: Blueprint,
  features: Feature[],
  feedback: string,
): RevisePlanResult {
  const spec = detectArchetype(project.prompt);
  const answers = answersMap(questions);
  const notes: string[] = [];
  let changed = false;
  const nextBlueprint: Blueprint = JSON.parse(JSON.stringify(blueprint));
  let nextFeatures: Feature[] = features.map((x) => ({ ...x }));

  // 1. Rename
  const renameMatch = feedback.match(/(?:改名为|名字(?:改成|改为|换成)|更名为|叫做|命名为)\s*[「“"'《]?([^，。,.；;！!？?\n」”"'》]{2,16})/);
  if (renameMatch?.[1]) {
    const name = cleanAppName(renameMatch[1]);
    if (name) {
      nextBlueprint.appName = name;
      notes.push(`应用更名为「${name}」`);
      changed = true;
    }
  }

  // 2. Visual direction (style presets first, then single-colour overrides)
  let style = (nextBlueprint.design.styleKey as StyleKey | undefined) ?? styleKeyFromAnswer(answers.style) ?? null;
  const parsedStyle = parseStyleFromText(feedback);
  const colorPick = parseColorFromText(feedback);
  if (parsedStyle && /风格|气质|感觉|氛围|模式|风|一点|一些|沉稳|活泼|高级|温柔|专业|改成|换成|更|太|偏/.test(feedback)) {
    style = parsedStyle;
    const design = styleDesign(spec, style);
    nextBlueprint.design = { ...design, palette: themePalette(themeFrom(spec, style)), styleKey: style };
    notes.push(`视觉方向切换为「${STYLE_OPTIONS.find((s) => s.key === style)?.label}」`);
    changed = true;
  }
  if (colorPick) {
    const t = themeFrom(spec, style);
    const palette = [...nextBlueprint.design.palette];
    const idx = palette.findIndex((p) => p.role.includes("按钮") || p.name === "主色");
    if (idx >= 0) palette[idx] = { ...palette[idx], hex: colorPick.hex, name: `主色 · ${colorPick.name}` };
    else palette.unshift({ name: `主色 · ${colorPick.name}`, hex: colorPick.hex, role: "按钮、选中态与关键强调" });
    nextBlueprint.design.palette = palette;
    nextBlueprint.design.signature = `以${colorPick.name}为主色，${t.dark ? "深色沉浸" : "明亮清爽"}界面与清晰的信息层级`;
    nextBlueprint.design.styleKey = style ?? undefined;
    notes.push(`主色调整为${colorPick.name}`);
    changed = true;
  }

  // 3. Feature intents
  const intents = detectFeatureIntents(spec, feedback);
  const addSet = new Set(intents.add);
  const removeSet = new Set(intents.remove);
  if (/全部功能|都要|完整功能|所有功能|都加上|全都要/.test(feedback)) {
    spec.features.forEach((d) => addSet.add(d.key));
  }
  if (/只要核心|只保留核心|精简功能|去掉不必要|功能少一点/.test(feedback)) {
    spec.features.forEach((d) => {
      if (d.priority !== "P0") removeSet.add(d.key);
    });
  }
  for (const key of addSet) {
    const existing = nextFeatures.find((x) => x.key === key);
    if (existing && !existing.included) {
      existing.included = true;
      const def = spec.features.find((d) => d.key === key);
      notes.push(`加入「${def?.title ?? existing.title}」`);
      changed = true;
    }
  }
  for (const key of removeSet) {
    const existing = nextFeatures.find((x) => x.key === key);
    const def = spec.features.find((d) => d.key === key);
    if (existing?.included && def?.priority !== "P0") {
      existing.included = false;
      notes.push(`移除「${def?.title ?? existing.title}」`);
      changed = true;
    }
  }
  // 4. Optional: use the feedback wording to refine the concept/personality.
  if (/更简洁|简洁一点|克制|大气|高级/.test(feedback) && !changed) {
    nextBlueprint.design.mood = `${nextBlueprint.design.mood.split(" · ")[0]} · 更克制简洁`;
    notes.push("视觉气质调整为更克制、简洁");
    changed = true;
  }
  if (/更有温度|温暖一点|更亲切|更活泼|可爱一点/.test(feedback)) {
    if (!style && !colorPick) {
      const design = styleDesign(spec, "warm");
      nextBlueprint.design = { ...design, palette: themePalette(themeFrom(spec, "warm")), styleKey: "warm" };
      notes.push("视觉气质调整为更温暖亲切");
      changed = true;
    } else if (!notes.some((n) => n.includes("视觉"))) {
      notes.push("文案与微交互将更亲切、有温度");
      changed = true;
    }
  }
  return { blueprint: nextBlueprint, features: nextFeatures, changed, notes };
}

export function demoChatReply(project: Pick<Project, "prompt">, message: string): string {
  const spec = detectArchetype(project.prompt);
  const parsedStyle = parseStyleFromText(message);
  const intents = detectFeatureIntents(spec, message);
  const bits: string[] = [];
  if (parsedStyle) bits.push(`视觉上倾向「${STYLE_OPTIONS.find((s) => s.key === parsedStyle)?.label}」`);
  if (intents.add.length) {
    bits.push(`会重点考虑：${intents.add.map((k) => spec.features.find((d) => d.key === k)?.title).filter(Boolean).join("、")}`);
  }
  if (/名字|叫做|名为|改名/.test(message)) bits.push("应用命名会以你的偏好为准");
  if (!bits.length) bits.push(`已把「${truncate(message, 36)}」记进需求上下文`);
  return `收到，${bits.join("；")}。这些补充会在生成原型与功能清单时一并纳入；如果还有必须满足的规则，也可以继续告诉我。`;
}

export function blueprintAccent(project: Pick<Project, "prompt">, blueprint: Blueprint | null, questions: Array<Pick<Question, "key" | "answer">>): string {
  const spec = detectArchetype(project.prompt);
  const style = styleKeyFromAnswer(answersMap(questions).style);
  const base = themeFrom(spec, style).accent;
  const primary = blueprint?.design.palette.find((p) => p.name.startsWith("主色") || p.role.includes("按钮"));
  return primary?.hex ?? base;
}

export { ARCHETYPES };

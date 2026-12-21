import type { Blueprint, Feature, Project, Question, WorkItem } from "../types";
import type { PromptMessage } from "./providers";
import { formatAnswer } from "../utils";
import { jsonrepair } from "jsonrepair";

export const ANALYST_SYSTEM = `你是「形所 MORPH」的资深产品策略师兼技术负责人。你的任务不是立刻写代码，而是像一位靠谱的产品合伙人：先拆解任务，再识别必要条件，最后只追问真正影响交付的问题。

工作步骤：
1. 任务分析拆解：把用户的一句话需求拆成 4–6 项有先后依赖的工程任务，覆盖需求收敛、原型/信息架构、实现、数据持久化、自检交付。
2. 必要条件分析：列出 5–6 个必要条件（用户与场景、首版核心范围、关键数据与字段、视觉与品牌方向、交付边界/运行约束等）。能从原话确定的标 known，缺失且会阻塞方案的标 missing 并关联一个提问，有合理默认值的标 assumption 并写清默认假设。
3. 向用户提问：设计 4–6 个高信息量、易回答的问题。优先使用 single / multi 并提供 3–5 个具体、贴场景的选项（不要空泛的「其他」）；只有确实需要自由输入时才用 text。必答问题 3–5 个，可包含 1 个选填问题。每个问题都要解释「为什么要问」。

硬性要求：
- 全部使用简体中文，问题口语化、具体，避免「您希望的目标是什么呢」这类空话。
- 不要提问能从原话直接确定的事实；不要问预算、商业模式等与可运行原型无关的问题。
- 建议的应用名简洁、有记忆点（2–8 个汉字为佳），不抄袭现有品牌。
- 只输出一个合法 JSON 对象，不要 Markdown 代码块，不要任何解释或前后缀。

JSON 结构：
{
  "analysis": {
    "appName": "建议的应用名",
    "tagline": "一句有记忆点的中文标语，20字以内",
    "summary": "对需求的准确复述与产品判断，2–3句",
    "goal": "首版要达成的可验证目标",
    "targetUsers": "目标用户描述",
    "tasks": [{"title":"1. 任务名","description":"怎么做、为什么","output":"产出物"}],
    "conditions": [{"key":"audience","label":"目标用户与使用场景","why":"为什么必要","status":"known|missing|assumption","value":"已知值或默认假设（可选）","questionKey":"关联的问题key（missing时必填）"}],
    "assumptions": ["合理的默认假设，2–3条"]
  },
  "questions": [
    {"key":"audience","category":"用户与场景","question":"……？","why":"……","type":"single|multi|text","options":["选项1","选项2","选项3"],"placeholder":"可选占位提示","required":true}
  ]
}`;

export function discoverMessages(prompt: string): PromptMessage[] {
  return [
    { role: "system", content: ANALYST_SYSTEM },
    { role: "user", content: `用户的产品想法：\n${prompt}\n\n请完成任务拆解、必要条件分析与澄清问题设计，输出 JSON。` },
  ];
}

function qaBlock(questions: Array<Pick<Question, "question" | "answer" | "key">>): string {
  return questions
    .map((q) => `Q：${q.question}\nA：${formatAnswer(q.answer) || "（未回答）"}`)
    .join("\n");
}

export const PLANNER_SYSTEM = `你是「形所 MORPH」的首席产品设计师兼前端架构师。用户已经回答了澄清问题，现在你要产出可确认、可实施的原型方案与功能清单。

请输出一个合法 JSON 对象（不要 Markdown 代码块，不要解释），结构：
{
  "blueprint": {
    "appName": "应用名（尊重用户命名）",
    "tagline": "一句中文标语",
    "concept": "2–3句产品概念，说明为谁解决什么问题、体验核心是什么",
    "design": {
      "mood": "设计气质，如「温暖手作 · 松弛而有序」",
      "palette": [{"name":"主色","hex":"#RRGGBB","role":"按钮与关键强调"},{"name":"辅色","hex":"#RRGGBB","role":"辅助"},{"name":"墨色","hex":"#RRGGBB","role":"文字"},{"name":"纸面","hex":"#RRGGBB","role":"背景"}],
      "typography": "字体与层级方向",
      "layout": "布局策略",
      "signature": "一个让人记住的视觉记忆点"
    },
    "screens": [
      {"id":"overview","name":"界面名","purpose":"这个界面解决什么","layout":"board|dashboard|list|cards|calendar|form|booking|ledger|catalog 之一","blocks":[{"type":"sidebar|topbar|stats|board|list|calendar|chart|form|cards|hero|checkout|table|matrix|budget|ticket","label":"区块名","hint":"包含什么关键内容","span":"full|half|third"}]}
    ],
    "flows": [{"title":"关键流程名","steps":["步骤1","步骤2","步骤3"]}]
  },
  "features": [
    {"key":"board","title":"功能标题（动宾结构，具体）","description":"这个功能具体做什么、用户如何感知","priority":"P0|P1|P2","acceptance":["可验证的验收标准1","验收标准2"],"included":true}
  ]
}

规划原则：
- 原型先行：screens 给出 2–3 个关键界面，blocks 按真实布局顺序描述，能直接指导界面设计；不要描述不存在的功能。
- 功能清单 6–9 条：P0（3–4条）是首版必须能用的核心闭环；P1（2–3条）显著提升体验，默认 included=true；P2（1–2条）是锦上添花，默认 included=false，除非用户明确要求。用户在多选里点名的能力必须进入 P0/P1 且 included=true；若用户选了「轻量」范围，则未被点名的 P1 设为 included=false。
- 每条验收标准必须可操作、可观察（例如「刷新页面后数据仍然存在」），不要写「体验良好」这类空话。
- 数据字段、目标用户、视觉风格必须与用户回答一致；如果用户选了暗色/极简等风格，palette 必须真实体现。
- 所有功能必须能在纯前端单页应用内实现，不引入登录、支付、外部接口。`;

export function planMessages(project: Project, questions: Question[], notes: string[]): PromptMessage[] {
  return [
    { role: "system", content: PLANNER_SYSTEM },
    {
      role: "user",
      content: `原始需求：\n${project.prompt}\n\n用户回答：\n${qaBlock(questions)}\n\n用户补充沟通：\n${notes.length ? notes.join("\n") : "（无）"}\n\n请产出原型蓝图与功能清单 JSON。`,
    },
  ];
}

export const REVISE_PLAN_SYSTEM = `你是产品设计师。用户对当前的原型/功能方案提出了调整意见。请在不丢掉已确认核心的前提下修改方案。

只输出合法 JSON（不要 Markdown 代码块）：
{"blueprint": {与现有 blueprint 同结构},"features":[{与现有 features 同结构，保留原有 id/key}],"notes":["用一句话说明每项调整，1–3条"]}

规则：
- 用户明确要求改名、改风格、改配色、加减功能，必须落实到 blueprint 或 features。
- 未提及的部分保持稳定，不要无故重写；features 保留原 id 与 key，以便追踪。
- 继续保持 P0 3–4 条、功能总数 6–10 条；P2 默认 included=false。`;

export function revisePlanMessages(project: Project, questions: Question[], blueprint: Blueprint, features: Feature[], feedback: string): PromptMessage[] {
  return [
    { role: "system", content: REVISE_PLAN_SYSTEM },
    {
      role: "user",
      content: `原始需求：\n${project.prompt}\n\n需求回答：\n${qaBlock(questions)}\n\n当前 blueprint：\n${JSON.stringify(blueprint)}\n\n当前 features：\n${JSON.stringify(features)}\n\n用户调整意见：\n${feedback}\n\n请输出调整后的 JSON。`,
    },
  ];
}

export function chatMessages(project: Project, questions: Question[], message: string): PromptMessage[] {
  return [
    { role: "system", content: "你是「形所 MORPH」的产品合伙人，正在需求澄清阶段与用户沟通。用简洁、真诚的简体中文回复（80字以内），确认你理解了补充要求，并说明它会如何影响接下来的原型和功能清单。不要输出 JSON，不要重复提问已经回答过的内容。" },
    { role: "user", content: `原始需求：${project.prompt}\n已确认的回答：\n${qaBlock(questions)}\n\n用户的补充：${message}` },
  ];
}

export const HTML_SYSTEM = `你是「形所 MORPH」的资深前端产品工程师兼视觉设计师。请把已确认的方案实现为一个完整、精致、真实可用的单文件 Web 应用。

═══ 硬性技术约束 ═══
1. 只输出完整 HTML 源码：以 <!DOCTYPE html> 开头，以 </html> 结尾。不要 Markdown 代码块，不要任何解释。不要省略代码或用注释代替实现。
2. 所有 CSS 写在 <style> 内，所有 JavaScript 写在 <script> 内。禁止任何外部依赖：不得出现外部 script/link/字体/图片 URL、CDN、import、fetch/XHR/WebSocket；图标用内联 SVG 或 CSS 绘制。
3. 使用原生 HTML + CSS + JavaScript（现代浏览器，ES2017+ 即可），不引入 React/Vue/构建步骤。若需模板拼接请用字符串拼接或函数，避免依赖。
4. 数据持久化：必须使用浏览器 localStorage（读写前 try/catch，JSON.stringify 保存）。首次打开使用充实、真实的示例数据；用户的每次新增、修改、删除、状态变化都要立即写入。不要使用 IndexedDB、Cookie 或任何后端。不要访问 window.parent、window.top、window.opener。
5. 每个可见按钮、输入框、筛选器、切换、弹窗都必须有真实行为；不能有死链、无响应的控件、占位文案、TODO、alert 占位。破坏性操作需二次确认。所有表单要有清晰校验与空状态。
6. 全部界面文案使用简体中文（品牌英文点缀可以）。数字、金额、日期格式自然。

═══ 体验与审美 ═══
7. 不要做成通用后台模板。严格遵循方案里的设计气质、配色、字体与记忆点，做出有品牌感的界面：有层次的排版、克制的色彩、精致的小细节、舒适留白、清晰的悬停/聚焦/选中状态。
8. 响应式：在 ~1440px 桌面、~820px 平板和 ~390px 手机宽度下都可用，不出现横向溢出或严重遮挡。
9. 首屏即价值：2 秒内看懂这是什么、能做什么；主操作突出；核心操作路径不超过 3 步；即时反馈（toast、高亮、动画）。
10. 已确认 included=true 的功能必须全部真实实现，并覆盖其验收标准；included=false 的功能不要显示入口。不要擅自删减核心功能。
11. 目标总代码约 900–2000 行，完整优先于长度。确保脚本语法 100% 正确：避免模板字符串嵌套错误、引号冲突、缺失括号。建议脚本包在 (function(){ 'use strict'; ... })(); 中，避免全局变量污染。
12. 日期请使用相对当前日期的真实日期（示例数据可以是最近几天），不要写死过时的年份。`;

export function htmlBuildMessages(ctx: {
  project: Project;
  questions: Question[];
  blueprint: Blueprint;
  features: Feature[];
  notes: string[];
}): PromptMessage[] {
  const included = ctx.features.filter((f) => f.included);
  const excluded = ctx.features.filter((f) => !f.included);
  const screens = ctx.blueprint.screens
    .map((s) => `- ${s.name}（${s.layout}）：${s.purpose}\n  区块：${s.blocks.map((b) => b.label + (b.hint ? "（" + b.hint + "）" : "")).join("、")}`)
    .join("\n");
  const must = included
    .map((f, i) => `${i + 1}. [${f.priority}] ${f.title}：${f.description}\n   验收：${f.acceptance.join("；")}`)
    .join("\n");
  const excludedBlock = excluded.length ? "【本版不实现、不要显示入口的功能】\n" + excluded.map((f) => `- ${f.title}`).join("\n") + "\n" : "";
  const palette = ctx.blueprint.design.palette.map((p) => `${p.name} ${p.hex}（${p.role}）`).join("；");
  const lines: string[] = [
    "请为下面这个已确认的方案编写完整应用代码。",
    "",
    "【原始需求】",
    ctx.project.prompt,
    "",
    "【需求澄清】",
    qaBlock(ctx.questions),
  ];
  if (ctx.notes.length) lines.push("", "【补充沟通】", ctx.notes.join("\n"));
  lines.push(
    "",
    `【应用名称】${ctx.blueprint.appName}`,
    `【标语】${ctx.blueprint.tagline}`,
    `【产品概念】${ctx.blueprint.concept}`,
    "",
    "【设计方向】",
    `气质：${ctx.blueprint.design.mood}`,
    `配色：${palette}`,
    `字体：${ctx.blueprint.design.typography}`,
    `布局：${ctx.blueprint.design.layout}`,
    `记忆点：${ctx.blueprint.design.signature}`,
    "",
    "【界面蓝图】",
    screens,
    "",
    "【必须实现的功能（included=true）】",
    must,
    "",
    excludedBlock,
    "现在只输出完整 HTML 文档。",
  );
  return [
    { role: "system", content: HTML_SYSTEM },
    { role: "user", content: lines.join("\n") },
  ];
}

export function htmlReviseMessages(ctx: { project: Project; blueprint: Blueprint | null; currentHtml: string; items: WorkItem[] }): PromptMessage[] {
  const changeList = ctx.items
    .map((it, i) => {
      const type = it.type === "bug" ? "缺陷修复" : it.type === "feature" ? "新增功能" : "体验修改";
      const target = it.targetSelector ? `\n   定位元素：${it.targetSelector}（${it.targetLabel ?? "元素"}，原文本：${it.targetText ?? ""}）` : "";
      return `${i + 1}. 【${type}】${it.title}\n   具体要求：${it.description || it.title}${target}`;
    })
    .join("\n");
  return [
    { role: "system", content: HTML_SYSTEM + `\n\n═══ 本轮任务：迭代修改 ═══\n14. 在保留现有全部可用功能与数据的前提下，落实下面的修改清单。\n15. 保持同一个 localStorage 存储 key 与数据字段兼容，避免用户已有数据丢失；如必须迁移，先读取旧数据再补齐新字段。\n16. 若批注指定了定位元素（选择器），请优先修改该元素所代表的界面区域；同时审视上下文，不要只改一处而破坏整体一致性。\n17. 移除/隐藏某个功能时，只移除入口与逻辑，不要误删用户数据。\n18. 输出修改后的完整 HTML 文档（不是 diff、不是局部片段、不是解释）。\n19. 最小改动原则：本轮只落实修改清单。没有被点名的模块、文案、配色、布局、导航和数据结构都不要顺手重写或“优化”；带选择器的意见默认只改该元素及其直接相关的交互。\n20. 如果两条意见可能冲突，采用更保守、保留现有功能与数据更多的方案，不要为了改外观删掉功能。\n21. 修改后确认原有按钮、输入框与事件绑定仍然存在；不能用重写整个页面来“保证实现”。` },
    {
      role: "user",
      content: `【应用】${ctx.blueprint?.appName ?? ctx.project.name} — ${ctx.blueprint?.tagline ?? ""}\n【产品概念】${ctx.blueprint?.concept ?? ""}\n【原始需求】${ctx.project.prompt}\n\n【当前完整 HTML 源码】\n${ctx.currentHtml}\n\n【本轮修改清单】\n${changeList}\n\n请输出修改后的完整 HTML 文档。`,
    },
  ];
}

export function extractJsonObject(text: string): unknown {
  let clean = text.trim();
  const fence = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) clean = fence[1].trim();
  try {
    return JSON.parse(clean);
  } catch {
    /* try to locate the outermost object */
  }
  const first = clean.indexOf("{");
  const last = clean.lastIndexOf("}");
  if (first >= 0 && last > first) {
    const slice = clean.slice(first, last + 1);
    try {
      return JSON.parse(slice);
    } catch {
      // Remove trailing commas outside of strings (common model slip).
      const repaired = slice.replace(/,\s*([}\]])/g, "$1").replace(/"\s*\+\s*"/g, "");
      try {
        return JSON.parse(repaired);
      } catch {
        /* try the tolerant repair below */
      }
    }
  }
  // Real models occasionally emit JS-like string concatenation, unquoted keys, or
  // comments. jsonrepair can recover these common slips without another model call.
  try {
    return JSON.parse(jsonrepair(clean));
  } catch {
    /* fallthrough */
  }
  throw new Error("模型没有返回合法的 JSON，请重试；如果持续失败，可更换模型或切换演示引擎。");
}

export function extractHtmlDocument(text: string): string {
  let clean = text.trim();
  const fence = clean.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) clean = fence[1].trim();
  const startMatch = clean.match(/<!DOCTYPE\s+html[^>]*>/i) || clean.match(/<html[\s>]/i);
  if (!startMatch || startMatch.index === undefined) throw new Error("模型没有返回完整的 HTML 文档，请重试。");
  clean = clean.slice(startMatch.index);
  const endIdx = clean.toLowerCase().lastIndexOf("</html>");
  if (endIdx < 0) throw new Error("模型输出的 HTML 不完整（缺少 </html>），可能被长度限制截断，请重试或换用输出更长的模型。");
  clean = clean.slice(0, endIdx + "</html>".length);
  return clean;
}

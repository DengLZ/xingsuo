import { qOne, qRun } from "./db";
import { buildDemoHtml } from "./ai/demo-html";
import { demoDiscover, demoPlan } from "./ai/demo-plan";
import { STYLE_OPTIONS, detectArchetype, type ArchetypeSpec } from "./ai/archetypes";
import type { Analysis, Feature, Project, Question } from "./types";
import { answerFilled, formatAnswer, nowIso, parseJson } from "./utils";
import { runStaticQA } from "./qa";

const globalSeed = globalThis as typeof globalThis & { __morphSeeded?: boolean };

interface SampleDef {
  id: string;
  prompt: string;
  answers: Record<string, string | string[]>;
  ageMinutes: number;
}

const styleValue = (key: string) => STYLE_OPTIONS.find((s) => s.key === key)?.value ?? STYLE_OPTIONS[0].value;

const SAMPLES: SampleDef[] = [
  {
    id: "sample_reading",
    ageMinutes: 14,
    prompt: "我想做一个叫做「半页书房」的个人阅读管理应用，给喜欢读书的人整理想读、在读和已读完的书。可以记录阅读进度、评分和书摘，还希望有年度阅读目标和阅读统计。",
    answers: {
      audience: "个人阅读记录，想养成稳定阅读习惯",
      core_features: ["书架卡片与阅读状态", "添加、编辑与移除书籍", "阅读进度与评分记录", "阅读统计与年度目标", "帮我选一本"],
      data_fields: "在上一项基础上，再加入阅读笔记与书摘",
      style: styleValue("warm"),
      scope: "做成更完整的工作台，包含统计与辅助视图",
      app_name: "半页书房",
    },
  },
  {
    id: "sample_booking",
    ageMinutes: 190,
    prompt: "请帮我给一家叫做「巷口咖啡」的独立咖啡店做顾客预约系统，展示手冲体验、双人咖啡品鉴和拉花入门小班。顾客可以选择日期时段并填写称呼和手机号，店家可以在日程里查看预约、改期、完成或取消。",
    answers: {
      audience: "小型门店，2–6 位服务人员共享日程",
      core_features: ["服务项目展示与选择", "可预约时段选择与冲突校验", "预约单的新建、改期与取消", "按日期查看预约日程", "今日预约与营收概览", "按顾客或服务检索预约"],
      data_fields: "在上一项基础上，再加入备注与预约来源",
      style: styleValue("fresh"),
      scope: "做成更完整的工作台，包含统计与辅助视图",
      app_name: "巷口咖啡",
    },
  },
  {
    id: "sample_finance",
    ageMinutes: 1500,
    prompt: "我想做一个叫做「小满账本」的个人记账与预算应用，可以快速记录收入和支出、按分类查看流水，有月度收支总览、分类预算提醒和趋势图表，数据要保存在本地。",
    answers: {
      audience: "个人日常记账，控制每月开销",
      core_features: ["快速记录收入与支出", "按时间倒序的流水明细", "月度收支与结余总览", "分类预算与进度提醒", "趋势与分类占比可视化", "按月份、分类与关键词筛选"],
      data_fields: "在上一项基础上，再加入支付方式与预算归属",
      style: styleValue("minimal"),
      scope: "做成更完整的工作台，包含统计与辅助视图",
      app_name: "小满账本",
    },
  },
];

function insertSample(def: SampleDef): void {
  const now = Date.now();
  const created = new Date(now - (def.ageMinutes + 25) * 60000).toISOString();
  const updated = new Date(now - def.ageMinutes * 60000).toISOString();
  const disc = demoDiscover(def.prompt);
  const spec = detectSpecFromPrompt(def.prompt);
  const questions: Array<Question> = disc.questions.map((q, i) => {
    const raw = def.answers[q.key] ?? null;
    const answer = raw === null ? null : Array.isArray(raw) ? raw : String(raw);
    return {
      id: `sq_${def.id}_${i}`,
      projectId: def.id,
      key: q.key,
      category: q.category,
      question: q.question,
      why: q.why,
      type: q.type,
      options: q.options,
      placeholder: q.placeholder,
      required: q.required,
      answer,
      status: answerFilled(answer) ? "answered" : "pending",
      sort: i,
    };
  });
  const analysis: Analysis = parseJson<Analysis>(JSON.stringify(disc.analysis), disc.analysis);
  analysis.conditions = analysis.conditions.map((c) => {
    if (!c.questionKey) return c;
    const q = questions.find((x) => x.key === c.questionKey);
    if (q && answerFilled(q.answer)) return { ...c, status: "known", value: formatAnswer(q.answer) };
    return c;
  });
  const draftProject = { prompt: def.prompt } as Project;
  const plan = demoPlan(draftProject, questions, "");
  const features: Feature[] = plan.features.map((f) => (f.included ? { ...f, status: "done" } : { ...f, status: "planned" }));
  const blueprint = plan.blueprint;
  const projectName = plan.projectName;
  const html = buildDemoHtml({ project: { id: def.id, prompt: def.prompt, name: projectName }, questions, blueprint, features });
  const included = features.filter((f) => f.included).length;
  const qa = runStaticQA(html, included);
  const revId = `rev_${def.id}_v1`;
  const version = 1;
  const approvedAt = new Date(now - (def.ageMinutes + 12) * 60000).toISOString();

  qRun(
    `INSERT INTO projects (id, name, prompt, stage, accent, icon, is_sample, analysis, blueprint, plan_version, plan_approved_at, current_revision_id, created_at, updated_at)
     VALUES (?, ?, ?, 'showcase', ?, ?, 1, ?, ?, 1, ?, ?, ?, ?)`,
    [def.id, projectName, def.prompt, plan.accent, spec.icon, JSON.stringify(analysis), JSON.stringify(blueprint), approvedAt, revId, created, updated],
  );
  for (const q of questions) {
    qRun(
      `INSERT INTO questions (id, project_id, key, category, question, why, type, options, placeholder, required, answer, status, sort, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [q.id, def.id, q.key, q.category, q.question, q.why, q.type, JSON.stringify(q.options), q.placeholder ?? null, q.required ? 1 : 0, q.answer === null ? null : JSON.stringify(q.answer), q.status, q.sort, created, updated],
    );
  }
  features.forEach((f, i) => {
    qRun(
      `INSERT INTO features (id, project_id, key, title, description, priority, acceptance, included, status, sort, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [f.id, def.id, f.key ?? null, f.title, f.description, f.priority, JSON.stringify(f.acceptance), f.included ? 1 : 0, f.status, i, created, updated],
    );
  });
  qRun(
    `INSERT INTO revisions (id, project_id, version, label, summary, html, status, source, parent_revision_id, qa, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'ready', 'initial', NULL, ?, ?, ?)`,
    [revId, def.id, version, "首个可用版本", `基于已确认的方案蓝图，交付 ${included} 项功能的完整首版。`, html, JSON.stringify(qa), approvedAt, updated],
  );
  const ev = (type: string, title: string, detail: string, at: string) => qRun("INSERT INTO events (id, project_id, type, title, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)", [`ev_${def.id}_${type}`, def.id, type, title, detail, at]);
  ev("created", "记录产品想法", def.prompt.slice(0, 90), created);
  ev("plan_approved", "确认原型与功能方案", `${features.length} 项功能 · P0 ${features.filter((f) => f.priority === "P0").length} 项`, approvedAt);
  ev("build_completed", `v${version} 构建完成`, `${included} 项功能 · 静态自检 ${qa.score} 分`, updated);
}

function detectSpecFromPrompt(prompt: string): ArchetypeSpec {
  return detectArchetype(prompt);
}

export function ensureSeeded(): void {
  if (globalSeed.__morphSeeded) return;
  if (process.env.MORPH_SEED === "0") {
    globalSeed.__morphSeeded = true;
    return;
  }
  const flag = qOne<{ value: string }>("SELECT value FROM settings WHERE key = 'seeded_v1'");
  if (flag?.value === "1") {
    globalSeed.__morphSeeded = true;
    return;
  }
  try {
    const existing = qOne<{ c: number }>("SELECT COUNT(*) AS c FROM projects");
    if ((existing?.c ?? 0) === 0) {
      for (const sample of SAMPLES) insertSample(sample);
    }
    qRun("INSERT INTO settings (key, value) VALUES ('seeded_v1', '1') ON CONFLICT(key) DO UPDATE SET value = '1'");
    globalSeed.__morphSeeded = true;
  } catch (err) {
    console.error("[morph] sample seeding failed:", err);
    throw err;
  }
}

export { nowIso };

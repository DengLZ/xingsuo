"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, Bot, Check, CheckCircle2, CircleDashed, CircleHelp, Info, LoaderCircle, MessageSquareText,
  Save, Send, Sparkles, Target, UserRound,
} from "lucide-react";
import { useToast } from "@/components/providers";
import type { ProjectState, Question } from "@/lib/types";
import { answerFilled } from "@/lib/utils";
import { RequirementsEditor } from "./RequirementsEditor";

type AnswerValue = string | string[];
type Drafts = Record<string, AnswerValue>;
type Act = (body: Record<string, unknown>) => Promise<Record<string, unknown>>;

interface Props {
  state: ProjectState;
  act: Act;
  refresh: () => Promise<void>;
  onGenerated: (planVersion: number) => void;
}

function buildDrafts(questions: Question[]): Drafts {
  const d: Drafts = {};
  for (const q of questions) {
    if (q.answer === null || q.answer === undefined) d[q.key] = q.type === "multi" ? [] : "";
    else d[q.key] = Array.isArray(q.answer) ? [...q.answer] : q.answer;
  }
  return d;
}

function draftFilled(v: AnswerValue | undefined): boolean {
  return Array.isArray(v) ? v.length > 0 : String(v ?? "").trim().length > 0;
}

export function DiscoverView({ state, act, refresh, onGenerated }: Props) {
  const { toast } = useToast();
  const { project, analysis, questions, messages } = state;
  const [drafts, setDrafts] = useState<Drafts>(() => buildDrafts(questions));
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [chatText, setChatText] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [genThought, setGenThought] = useState(0);

  // Sync server answers into the local draft when they arrive from a refresh (e.g. after autosave or chat).
  const serverSnapshot = useMemo(() => JSON.stringify(buildDrafts(questions)), [questions]);
  const lastSynced = useRef(serverSnapshot);
  useEffect(() => {
    if (serverSnapshot !== lastSynced.current) {
      lastSynced.current = serverSnapshot;
      setDrafts(buildDrafts(questions));
    }
  }, [serverSnapshot, questions]);

  useEffect(() => {
    if (!generating) {
      setGenThought(0);
      return;
    }
    const timer = window.setInterval(() => setGenThought((n) => (n + 1) % 4), 1400);
    return () => window.clearInterval(timer);
  }, [generating]);

  const requiredQuestions = questions.filter((q) => q.required);
  const answeredRequired = requiredQuestions.filter((q) => draftFilled(drafts[q.key])).length;
  const allRequired = answeredRequired === requiredQuestions.length && requiredQuestions.length > 0;
  const dirty = useMemo(() => JSON.stringify(drafts) !== serverSnapshot, [drafts, serverSnapshot]);
  const knownConditions = (analysis?.conditions ?? []).filter((c) => c.status === "known").length;
  const missingConditions = (analysis?.conditions ?? []).filter((c) => c.status === "missing").length;
  const assumptionConditions = (analysis?.conditions ?? []).filter((c) => c.status === "assumption").length;
  const totalConditions = analysis?.conditions.length ?? 0;
  const progressPct = requiredQuestions.length ? Math.round((answeredRequired / requiredQuestions.length) * 100) : 0;
  // Once requirements exist this page becomes a compact editor, not the full discovery report.
  const hasRequirements = state.features.length > 0;

  const setAnswer = (q: Question, value: AnswerValue) => {
    setDrafts((prev) => ({ ...prev, [q.key]: value }));
  };

  const chooseSingle = (q: Question, option: string) => {
    setAnswer(q, option);
  };

  const toggleMulti = (q: Question, option: string) => {
    const current = Array.isArray(drafts[q.key]) ? (drafts[q.key] as string[]) : [];
    setAnswer(q, current.includes(option) ? current.filter((x) => x !== option) : [...current, option]);
  };

  const persist = async (silent = false): Promise<boolean> => {
    try {
      await act({ type: "save_answers", answers: drafts });
      await refresh();
      if (!silent) toast("回答已保存，必要条件清单已同步更新", "success");
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : "保存失败，请重试", "error");
      return false;
    }
  };

  const handleSave = async () => {
    if (saving || generating) return;
    setSaving(true);
    await persist(false);
    setSaving(false);
  };

  const handleGenerate = async () => {
    if (saving || generating) return;
    if (!allRequired) {
      toast(`还有 ${requiredQuestions.length - answeredRequired} 个必要问题没有回答。`, "info");
      return;
    }
    setGenerating(true);
    try {
      // Always save the latest draft first so the plan is generated from what the user actually sees.
      const ok = await persist(true);
      if (!ok) {
        setGenerating(false);
        return;
      }
      const res = await act({ type: "generate_plan" });
      const pv = Number(res.planVersion) || project.planVersion + 1;
      toast(`原型与功能清单 v${pv} 已生成，请确认或提出调整`, "success");
      await refresh();
      onGenerated(pv);
    } catch (err) {
      toast(err instanceof Error ? err.message : "生成方案失败，请重试", "error");
    } finally {
      setGenerating(false);
    }
  };

  const sendChat = async () => {
    const text = chatText.trim();
    if (!text || chatSending) return;
    setChatSending(true);
    try {
      // Persist any pending answers along with the note so nothing gets lost.
      if (dirty) await persist(true);
      await act({ type: "chat", message: text });
      setChatText("");
      await refresh();
      window.setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
    } catch (err) {
      toast(err instanceof Error ? err.message : "发送失败，请重试", "error");
      // The user message is usually saved server-side even if the AI reply failed; refresh to show it.
      await refresh().catch(() => undefined);
    } finally {
      setChatSending(false);
    }
  };

  const scrollToQuestion = (key?: string) => {
    if (!key) return;
    document.getElementById(`question-${key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const genThoughts = ["正在梳理界面结构与信息层级…", "正在推敲品牌气质与配色…", "正在把能力拆成可验收的功能清单…", "正在整理优先级与关键流程…"];
  const currentYear = new Date().getFullYear();

  return (
    <div className="pw-view">
      <header className="pw-head">
        <div className="pw-head-main">
          <div className="ui-kicker"><span className="ui-kicker-dot" /> 01 / 需求 · REQUIREMENTS</div>
          <h1>{hasRequirements ? <>需要改什么，<em className="font-display italic">直接点开。</em></> : <>把要做什么，<em className="font-display italic">理清楚。</em></>}</h1>
          <p>{hasRequirements ? "按类别折叠展示功能需求。点开一类就能改文字、优先级、首版范围或增删；保存后专家会重新评审。色调与布局请到原型页调整。" : "先通过问答补全关键信息。信息齐备后会生成一份可继续修改的功能需求清单，并由专家逐条判断是否合理、有没有更优解。"}</p>
        </div>
        <div className="pw-head-side hidden xl:flex">
          <div className="pw-head-stat"><span>{hasRequirements ? "操作" : "当前阶段"}</span><strong>{hasRequirements ? "调整需求" : "需求澄清"}</strong></div>
          <div className="pw-head-stat"><span>方案版本</span><strong>v{Math.max(1, project.planVersion || 0)}</strong></div>
        </div>
      </header>

      <div className={`discover-grid ${hasRequirements ? "requirements-mode" : ""}`}>
        <div className="discover-main">
          {/* User prompt */}
          <section className="d-card prompt-bubble">
            <div className="prompt-avatar"><UserRound size={17} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <span className="text-[11.5px] font-code tracking-[0.1em] text-muted">你的原始需求</span>
                <span className="text-[11px] text-muted-2">{new Date(project.createdAt).toLocaleString("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
              <p className="text-[15px] leading-[1.8] font-medium text-ink whitespace-pre-wrap break-words">{project.prompt}</p>
            </div>
          </section>

          {state.features.length > 0 && (
            <RequirementsEditor state={state} act={act} refresh={refresh} />
          )}

          {!hasRequirements && (
            <>
          {/* Analysis */}
          {analysis && (
            <section className="d-card analysis-card">
              <div className="d-card-head">
                <div className="flex items-center gap-3">
                  <span className="ai-avatar"><Sparkles size={17} /></span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2>任务分析与拆解</h2>
                      <span className="ui-pill ui-pill-green"><CheckCircle2 size={11} /> 已完成</span>
                    </div>
                    <p className="d-card-sub">把一句话需求，拆成可交付的工程任务</p>
                  </div>
                </div>
                <span className="font-code text-[10px] text-muted-2 tracking-wider">STEP 01 / 03</span>
              </div>

              <p className="analysis-summary">{analysis.summary}</p>
              <div className="goal-box">
                <span className="goal-box-icon"><Target size={18} /></span>
                <div>
                  <div className="text-[10.5px] font-code tracking-[0.12em] text-[var(--accent-deep)] font-semibold mb-1">首版可验证目标</div>
                  <p className="text-[13.5px] leading-[1.75] font-medium">{analysis.goal}</p>
                </div>
              </div>

              <div className="analysis-meta">
                <div><span>建议名称</span><strong>{analysis.appName}</strong></div>
                <div><span>一句标语</span><strong>{analysis.tagline}</strong></div>
                <div><span>目标用户</span><strong>{analysis.targetUsers}</strong></div>
              </div>

              <div className="task-list">
                {analysis.tasks.map((t, i) => (
                  <div className="task-item" key={i}>
                    <div className="task-rail">
                      <span className="task-num">{String(i + 1).padStart(2, "0")}</span>
                      {i < analysis.tasks.length - 1 && <span className="task-line" />}
                    </div>
                    <div className="task-body">
                      <div className="flex items-start justify-between gap-3">
                        <h3>{t.title.replace(/^\d+\.\s*/, "")}</h3>
                        {t.output && <span className="task-output">{t.output}</span>}
                      </div>
                      <p>{t.description}</p>
                    </div>
                  </div>
                ))}
              </div>

              {analysis.assumptions.length > 0 && (
                <div className="assumption-box">
                  <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-muted mb-2"><Info size={13} /> 我暂时采用的合理假设</div>
                  <ul>{analysis.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul>
                </div>
              )}
            </section>
          )}

          {/* Conditions */}
          {analysis && (
            <section className="d-card conditions-card">
              <div className="d-card-head">
                <div className="flex items-center gap-3">
                  <span className="ai-avatar !bg-[var(--amber-soft)] !text-[var(--amber)]"><CircleHelp size={17} /></span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2>必要条件清单</h2>
                      <span className={`ui-pill ${missingConditions === 0 ? "ui-pill-green" : "ui-pill-amber"}`}>{missingConditions === 0 ? <CheckCircle2 size={11} /> : <CircleDashed size={11} />} {knownConditions} / {totalConditions} 已明确</span>
                    </div>
                    <p className="d-card-sub">做这件事之前，哪些条件必须先确定？</p>
                  </div>
                </div>
                <span className="font-code text-[10px] text-muted-2 tracking-wider">STEP 02 / 03</span>
              </div>
              <div className="condition-grid">
                {analysis.conditions.map((c) => {
                  const stateCls = c.status === "known" ? "known" : c.status === "assumption" ? "assume" : "missing";
                  return (
                    <button key={c.key} type="button" className={`condition-item ${stateCls}`} onClick={() => c.status === "missing" && scrollToQuestion(c.questionKey)} disabled={c.status !== "missing"} title={c.status === "missing" ? "点击前往对应问题" : undefined}>
                      <div className="condition-top">
                        <span className="condition-icon">
                          {c.status === "known" ? <CheckCircle2 size={17} /> : c.status === "assumption" ? <Info size={17} /> : <CircleDashed size={17} />}
                        </span>
                        <div className="min-w-0">
                          <strong>{c.label}</strong>
                          <span className="condition-state">{c.status === "known" ? "已明确" : c.status === "assumption" ? "默认假设" : "待确认 · 去回答"}</span>
                        </div>
                      </div>
                      <p className="condition-why">{c.why}</p>
                      {c.status === "known" && c.value && <div className="condition-value"><Check size={12} /> {c.value}</div>}
                      {c.status === "assumption" && c.value && <div className="condition-value assume"><Info size={12} /> {c.value}</div>}
                      {c.status === "missing" && <div className="condition-cta">回答下方问题即可补全 <ArrowRight size={12} /></div>}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Questions */}
          <section className="d-card convo-card" id="questions">
            <div className="d-card-head">
              <div className="flex items-center gap-3">
                <span className="ai-avatar !bg-[var(--ink)] !text-[var(--lime)]"><MessageSquareText size={17} /></span>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2>与用户沟通 · 获取必要条件</h2>
                    <span className={`ui-pill ${allRequired ? "ui-pill-green" : "ui-pill-accent"}`}>{allRequired ? <CheckCircle2 size={11} /> : <CircleDashed size={11} />} 必答 {answeredRequired} / {requiredQuestions.length}</span>
                  </div>
                  <p className="d-card-sub">只需要回答这些真正影响交付的问题；没有标准答案，选最贴近的就好。</p>
                </div>
              </div>
              <span className="font-code text-[10px] text-muted-2 tracking-wider">STEP 03 / 03</span>
            </div>

            <div className="question-list">
              {questions.map((q, qi) => {
                const value = drafts[q.key];
                const filled = draftFilled(value);
                return (
                  <div className={`question-card ${filled ? "answered" : ""}`} key={q.id} id={`question-${q.key}`}>
                    <div className="question-head">
                      <span className="q-index">Q{qi + 1}</span>
                      <span className="q-cat">{q.category}</span>
                      <span className={`ui-pill ml-auto ${q.required ? (filled ? "ui-pill-green" : "ui-pill-accent") : "ui-pill-neutral"}`}>{q.required ? (filled ? <><Check size={11} /> 已回答</> : "必答") : "选填"}</span>
                    </div>
                    <h3 className="question-title">{q.question}</h3>
                    <p className="question-why"><Info size={13} /> {q.why}</p>

                    {q.type === "single" && (
                      <div className="option-list" role="radiogroup" aria-label={q.question}>
                        {q.options.map((opt, oi) => {
                          const selected = value === opt;
                          const isStyle = q.key === "style";
                          const label = isStyle ? opt.split("：")[0] : opt;
                          const desc = isStyle ? opt.split("：").slice(1).join("：") : "";
                          return (
                            <button key={opt} type="button" role="radio" aria-checked={selected} className={`option-btn ${selected ? "selected" : ""}`} onClick={() => chooseSingle(q, opt)}>
                              <span className="option-radio">{selected && <Check size={12} strokeWidth={3} />}</span>
                              <span className="min-w-0">
                                <span className="option-label">{label}</span>
                                {desc && <span className="option-desc">{desc}</span>}
                              </span>
                              {isStyle && <span className="style-dots" aria-hidden="true">{["#F3EADB", q.options[oi].includes("极简") ? "#1D1D1B" : q.options[oi].includes("大胆") ? "#3157FF" : q.options[oi].includes("暗色") ? "#111317" : q.options[oi].includes("清透") ? "#4E7C65" : "#E5602F", q.options[oi].includes("大胆") ? "#FF4D24" : q.options[oi].includes("暗色") ? "#B6F36B" : "#D3A758"].map((c, ci) => <i key={ci} style={{ background: c }} />)}</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {q.type === "multi" && (
                      <>
                        <div className="text-[11.5px] text-muted-2 mb-2">可多选 · 已选 {Array.isArray(value) ? value.length : 0} 项</div>
                        <div className="option-list grid sm:grid-cols-2" role="group" aria-label={q.question}>
                          {q.options.map((opt) => {
                            const selected = Array.isArray(value) && value.includes(opt);
                            return (
                              <button key={opt} type="button" role="checkbox" aria-checked={selected} className={`option-btn ${selected ? "selected" : ""}`} onClick={() => toggleMulti(q, opt)}>
                                <span className="option-check">{selected && <Check size={12} strokeWidth={3} />}</span>
                                <span className="option-label">{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                        {q.key === "core_features" && <div className="text-[11.5px] text-muted-2 mt-2.5 leading-relaxed">选中的能力会进入首版；其余会根据交付节奏放入后续版本，不会悄悄丢掉。</div>}
                      </>
                    )}

                    {q.type === "text" && (
                      q.key === "app_name" ? (
                        <input className="ui-input" value={String(value ?? "")} onChange={(e) => setAnswer(q, e.target.value.slice(0, 24))} placeholder={q.placeholder ? `例如：${q.placeholder}（不填则由 AI 取名）` : "请输入"} maxLength={24} />
                      ) : (
                        <textarea className="ui-input min-h-[92px] resize-y leading-relaxed" value={String(value ?? "")} onChange={(e) => setAnswer(q, e.target.value.slice(0, 800))} placeholder={q.placeholder ?? "请输入你的想法…"} maxLength={800} />
                      )
                    )}
                  </div>
                );
              })}
            </div>

            {/* Supplementary chat */}
            <div className="chat-block">
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="text-[12.5px] font-bold flex items-center gap-2"><MessageSquareText size={15} className="text-[var(--accent-deep)]" /> 还有其他想补充的？直接告诉 AI</div>
                <span className="text-[10.5px] text-muted-2">会一并纳入方案生成</span>
              </div>
              {messages.length > 0 && (
                <div className="chat-history">
                  {messages.map((m) => (
                    <div key={m.id} className={`chat-msg ${m.role}`}>
                      {m.role === "assistant" && <span className="chat-avatar"><Bot size={14} /></span>}
                      <div className="chat-bubble">{m.content}</div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
              )}
              <div className="chat-input-row">
                <input
                  className="ui-input"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value.slice(0, 1000))}
                  placeholder="例如：一定要能导出数据；希望名字叫「拾光」；整体要更沉稳一些…"
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); void sendChat(); } }}
                  disabled={chatSending || generating}
                  aria-label="补充需求说明"
                />
                <button type="button" className="ui-btn ui-btn-dark" onClick={() => void sendChat()} disabled={!chatText.trim() || chatSending || generating}>
                  {chatSending ? <LoaderCircle size={16} className="ui-spinner" /> : <Send size={15} />} {chatSending ? "思考中…" : "发送"}
                </button>
              </div>
            </div>
          </section>
            </>
          )}
        </div>

        {!hasRequirements && (
        <aside className="discover-aside">
          <div className="progress-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-[14px] font-extrabold tracking-[-0.01em]">需求就绪度</div>
                <div className="text-[11.5px] text-muted mt-0.5">回答完必答问题即可生成方案</div>
              </div>
              <span className="font-code text-[10px] text-muted-2">LIVE</span>
            </div>
            <div className="readiness">
              <div className="readiness-ring">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle cx="60" cy="60" r="50" fill="none" stroke="var(--paper-deep)" strokeWidth="10" />
                  <circle cx="60" cy="60" r="50" fill="none" stroke="var(--accent)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(progressPct / 100) * 314.159} 314.159`} transform="rotate(-90 60 60)" style={{ transition: "stroke-dasharray .5s cubic-bezier(.2,.8,.2,1)" }} />
                </svg>
                <div className="readiness-center"><strong>{progressPct}<small>%</small></strong><span>必答完成</span></div>
              </div>
              <div className="readiness-stats">
                <div><span className="dot accent" /> 必答问题 <strong>{answeredRequired}<small> / {requiredQuestions.length}</small></strong></div>
                <div><span className="dot green" /> 已明确条件 <strong>{knownConditions}<small> / {totalConditions}</small></strong></div>
                <div><span className="dot amber" /> 待确认条件 <strong>{missingConditions}</strong></div>
                <div><span className="dot gray" /> 默认假设 <strong>{assumptionConditions}</strong></div>
              </div>
            </div>

            <div className="progress-steps">
              <div className="progress-step done"><span><Check size={12} /></span><div><strong>任务拆解</strong><small>{analysis?.tasks.length ?? 0} 项工程任务已梳理</small></div></div>
              <div className={`progress-step ${totalConditions - missingConditions > 0 ? "done" : "current"}`}><span>{missingConditions === 0 ? <Check size={12} /> : <CircleDashed size={12} />}</span><div><strong>必要条件分析</strong><small>{missingConditions === 0 ? "全部条件已明确或有默认假设" : `还有 ${missingConditions} 个条件等待你的回答`}</small></div></div>
              <div className={`progress-step ${allRequired ? "current" : ""}`}><span>{allRequired ? <Sparkles size={12} /> : <CircleDashed size={12} />}</span><div><strong>生成原型与功能清单</strong><small>{allRequired ? "信息已齐备，下一步进入方案确认" : "获取完必要信息后解锁"}</small></div></div>
            </div>

            {knownConditions > 0 && (
              <div className="confirmed-list">
                <div className="text-[11px] font-code tracking-[0.1em] text-muted mb-2">ALREADY CONFIRMED</div>
                {analysis?.conditions.filter((c) => c.status === "known").map((c) => (
                  <div key={c.key} className="confirmed-item"><CheckCircle2 size={14} /><div><strong>{c.label}</strong><span>{c.value}</span></div></div>
                ))}
              </div>
            )}

            <div className="aside-tip">
              <strong>为什么要先问再做？</strong>
              <p>目标用户、首版范围、数据字段和视觉方向，只要有一样靠猜，后面就可能返工。把必要条件说清楚，构建才能一次更接近你想要的结果。</p>
            </div>
          </div>
        </aside>
        )}
      </div>

      {/* Bottom action bar */}
      <div className="generate-bar">
        <div className="generate-info">
          <span className={`gen-status-dot ${allRequired ? "ready" : ""}`} />
          <div>
            <div className="text-[13px] font-bold">
              {generating ? genThoughts[genThought] : allRequired ? (state.features.length > 0 ? "需求清单可以继续修改，或前往原型页调整视觉" : "必要信息已齐备，可以生成完整需求与原型") : `还有 ${Math.max(0, requiredQuestions.length - answeredRequired)} 个必要问题待回答`}
            </div>
            <div className="text-[11.5px] text-muted mt-0.5">
              {generating ? (state.activeJob ? "AI 正在工作…" : "正在整理功能需求、原型设计与分级清单") : dirty ? "有未保存的回答修改，保存后会同步更新必要条件与专业评审" : state.features.length > 0 ? "需求可以随时修改；保存后专家评审会更新，新的需求会在下一版原型与应用中生效" : "接下来会产出完整功能需求、专业评审与可调整的原型设计；确认后才开始生成应用。"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-none">
          {!hasRequirements && (
            <button type="button" className="ui-btn ui-btn-outline" onClick={() => void handleSave()} disabled={saving || generating || !dirty}>
              {saving ? <LoaderCircle size={15} className="ui-spinner" /> : <Save size={15} />} {saving ? "保存中…" : dirty ? "保存回答" : "已保存"}
            </button>
          )}
          {state.features.length > 0 ? (
            <button type="button" className="ui-btn ui-btn-accent" onClick={() => onGenerated(project.planVersion)} disabled={saving || generating || dirty}>
              去原型页调整视觉 <ArrowRight size={16} />
            </button>
          ) : (
            <button type="button" className="ui-btn ui-btn-accent" onClick={() => void handleGenerate()} disabled={!allRequired || saving || generating}>
              {generating ? <><LoaderCircle size={16} className="ui-spinner" /> 正在设计原型与功能…</> : <>生成需求与原型方案 <ArrowRight size={16} /></>}
            </button>
          )}
        </div>
      </div>
      <div className="text-center text-[10.5px] text-muted-2 mt-4 pb-2">{project.name} · 需求洞察 · {currentYear}</div>
    </div>
  );
}

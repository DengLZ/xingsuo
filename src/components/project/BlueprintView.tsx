"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, Check, CheckCircle2, CircleCheckBig, Eye, Layers, ListChecks, LoaderCircle, LockKeyhole,
  MessageSquareText, Palette, Plus, Save, Sparkles, Trash2, Wand2, X,
} from "lucide-react";
import { useToast } from "@/components/providers";
import type { Feature, Priority, ProjectState } from "@/lib/types";
import { PrototypeCanvas } from "./PrototypeCanvas";

type Act = (body: Record<string, unknown>) => Promise<Record<string, unknown>>;

interface Props {
  state: ProjectState;
  act: Act;
  refresh: () => Promise<void>;
  onApproveAndStart: () => Promise<void>;
  onBackToShowcase: () => void;
  building: boolean;
}

const PRIORITY_META: Record<Priority, { label: string; cls: string }> = {
  P0: { label: "P0 · 必须有", cls: "ui-pill-accent" },
  P1: { label: "P1 · 很重要", cls: "ui-pill-amber" },
  P2: { label: "P2 · 锦上添花", cls: "ui-pill-neutral" },
};

function snapshotOf(features: Feature[]): string {
  return JSON.stringify(features.map((f) => ({ id: f.id, title: f.title, description: f.description, priority: f.priority, acceptance: f.acceptance, included: f.included })));
}

export function BlueprintView({ state, act, refresh, onApproveAndStart, onBackToShowcase, building }: Props) {
  const { toast } = useToast();
  const { project, blueprint } = state;
  const approved = !!project.planApprovedAt;
  const [features, setFeatures] = useState<Feature[]>(state.features);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [planNote, setPlanNote] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [addingOpen, setAddingOpen] = useState(false);
  const serverSnapshot = useMemo(() => JSON.stringify(state.features), [state.features]);
  const lastServer = useRef(serverSnapshot);
  const localSnapshot = snapshotOf(features);
  const serverLocalSnapshot = useMemo(() => snapshotOf(state.features), [state.features]);
  const dirty = localSnapshot !== serverLocalSnapshot;

  useEffect(() => {
    if (serverSnapshot !== lastServer.current) {
      lastServer.current = serverSnapshot;
      setFeatures(state.features);
    }
  }, [serverSnapshot, state.features]);

  if (!blueprint) {
    return (
      <div className="pw-view flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-16 h-16 rounded-[22px] bg-[var(--accent-soft)] text-[var(--accent-deep)] grid place-items-center mb-4"><Layers size={28} /></div>
        <h2 className="text-[22px] font-extrabold">方案还没有生成</h2>
        <p className="text-[13px] text-muted mt-2 max-w-[420px] leading-relaxed">请先回到需求洞察，回答完必要问题后生成原型与功能清单。</p>
        <button type="button" className="ui-btn ui-btn-dark mt-5" onClick={() => window.dispatchEvent(new CustomEvent("morph:go-discover"))}>回到需求洞察 <ArrowRight size={15} /></button>
      </div>
    );
  }

  const included = features.filter((f) => f.included);
  const p0 = features.filter((f) => f.priority === "P0");
  const p1 = features.filter((f) => f.priority === "P1");
  const p2 = features.filter((f) => f.priority === "P2");

  const updateFeature = (id: string, patch: Partial<Feature>) => {
    setFeatures((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const toggleIncluded = (f: Feature) => {
    if (f.priority === "P0") {
      toast("P0 是首版可用闭环的核心能力，不能移除；如确实不需要，可让 AI 调整方案。", "info");
      return;
    }
    updateFeature(f.id, { included: !f.included });
  };

  const removeFeature = (f: Feature) => {
    if (f.priority === "P0") {
      toast("P0 核心功能不可直接删除，请通过「让 AI 调整方案」重写范围。", "info");
      return;
    }
    setFeatures((prev) => prev.filter((x) => x.id !== f.id));
  };

  const addFeature = () => {
    const title = newTitle.trim();
    if (!title) {
      toast("请先填写功能标题，例如「支持导出数据」。", "info");
      return;
    }
    if (features.some((f) => f.title === title)) {
      toast("功能清单里已经有同名功能了。", "info");
      return;
    }
    const nf: Feature = {
      id: `feat_custom_${Date.now().toString(36)}`,
      title: title.slice(0, 60),
      description: newDesc.trim().slice(0, 240) || "由你补充的自定义功能。确认后会纳入首版实现范围。",
      priority: "P1",
      acceptance: ["功能入口可见，核心操作路径可完整走通", "操作结果有即时反馈，刷新后数据仍保留"],
      included: true,
      status: "planned",
    };
    setFeatures((prev) => [...prev, nf]);
    setNewTitle("");
    setNewDesc("");
    setAddingOpen(false);
    toast("已加入功能清单，记得保存修改或直接确认方案", "success");
  };

  const saveFeatures = async (silent = false): Promise<boolean> => {
    if (saving) return false;
    if (!dirty) return true;
    setSaving(true);
    try {
      const res = await act({ type: "update_features", features });
      if (Array.isArray(res.features)) {
        const next = res.features as Feature[];
        lastServer.current = JSON.stringify(next);
        setFeatures(next);
      }
      await refresh();
      if (!silent) toast("功能清单修改已保存", "success");
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : "保存失败", "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const revise = async (text?: string) => {
    const message = (text ?? feedback).trim();
    if (adjusting || saving) return;
    if (message.length < 2) {
      toast("请用一句话告诉我想怎么调整，例如「色调更沉稳一些」。", "info");
      return;
    }
    setAdjusting(true);
    setPlanNote("");
    try {
      if (dirty) {
        const ok = await saveFeatures(true);
        if (!ok) return;
      }
      const res = await act({ type: "revise_plan", feedback: message });
      if (res.changed === false) {
        setPlanNote(String(res.message ?? "未识别到可执行的调整。"));
        toast(String(res.message ?? "未识别到可执行的调整。"), "info");
        return;
      }
      setFeedback("");
      await refresh();
      setPlanNote(String(res.message ?? "方案已根据你的意见更新。"));
      toast(String(res.message ?? "方案已更新"), "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "调整方案失败", "error");
    } finally {
      setAdjusting(false);
    }
  };

  const confirmPlan = async () => {
    if (confirming || building || approved) return;
    if (!included.length) {
      toast("至少保留一项进入首版的功能。", "info");
      return;
    }
    setConfirming(true);
    try {
      if (dirty) {
        const ok = await saveFeatures(true);
        if (!ok) return;
      }
      await onApproveAndStart();
    } finally {
      setConfirming(false);
    }
  };

  const design = blueprint.design;

  return (
    <div className="pw-view">
      <header className="pw-head">
        <div className="pw-head-main">
          <div className="ui-kicker"><span className="ui-kicker-dot" /> 02 / 原型与功能蓝图 · BLUEPRINT</div>
          <h1>先对齐要做什么，<em className="font-display italic">再开始写代码。</em></h1>
          <p>这是根据你的回答生成的原型设计与功能清单。确认之前不会写业务代码：你可以调整视觉方向、让 AI 重写方案，或直接编辑功能及其优先级；确认后方案会被锁定并进入工程化构建。</p>
        </div>
        <div className="pw-head-side hidden xl:flex">
          <div className="pw-head-stat"><span>方案版本</span><strong>v{Math.max(1, project.planVersion)}</strong></div>
          <div className="pw-head-stat"><span>关键界面</span><strong>{blueprint.screens.length} 个</strong></div>
          <div className="pw-head-stat"><span>进入首版</span><strong>{included.length} 项</strong></div>
        </div>
      </header>

      {approved && (
        <div className="plan-approved-banner">
          <span className="w-9 h-9 rounded-xl bg-[var(--green-soft)] text-[var(--green)] grid place-items-center flex-none"><LockKeyhole size={17} /></span>
          <div className="flex-1 min-w-0">
            <strong>方案 v{project.planVersion} 已确认，当前为只读视图</strong>
            <p>确认时间：{new Date(project.planApprovedAt!).toLocaleString("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}。{project.currentRevisionId ? "构建已完成，可回到交付预览继续批注迭代；如需新增功能或修复问题，请在工作台创建迭代，不必重写方案。" : "构建正在进行或上次未完成，可查看构建现场或返回确认页重试。"}</p>
          </div>
          {project.currentRevisionId ? (
            <button type="button" className="ui-btn ui-btn-dark ui-btn-sm flex-none" onClick={onBackToShowcase}><Eye size={15} /> 查看交付预览</button>
          ) : (
            <button type="button" className="ui-btn ui-btn-dark ui-btn-sm flex-none" onClick={onBackToShowcase}>{building ? <><LoaderCircle size={15} className="ui-spinner" /> 查看构建现场</> : "返回方案确认"}</button>
          )}
        </div>
      )}

      <div className="plan-grid">
        <div className="plan-left">
          <section className="plan-card">
            <div className="plan-card-head">
              <div>
                <div className="flex items-center gap-2 flex-wrap"><h2>原型设计</h2><span className="ui-pill ui-pill-accent">高保真线框</span></div>
                <p>把关键界面、区块与信息层级先画出来，确认交互骨架是否符合预期。</p>
              </div>
              <span className="font-code text-[10px] text-muted-2 whitespace-nowrap">BLUEPRINT v{Math.max(1, project.planVersion)}</span>
            </div>
            <PrototypeCanvas blueprint={blueprint} />
          </section>

          <section className="plan-card">
            <div className="plan-card-head">
              <div>
                <div className="flex items-center gap-2 flex-wrap"><h2>视觉与体验方向</h2><span className="ui-pill ui-pill-neutral"><Palette size={11} /> 可直接提调整</span></div>
                <p>颜色、字体与布局会真实落入后续生成的应用，而不是只停留在文档里。</p>
              </div>
            </div>
            <div className="design-grid">
              <div className="design-palette">
                {design.palette.map((c, i) => (
                  <div className="swatch" key={i}>
                    <div className="swatch-color" style={{ background: c.hex }}><span>{c.hex.toUpperCase()}</span></div>
                    <strong>{c.name}</strong>
                    <small>{c.role}</small>
                  </div>
                ))}
              </div>
              <div className="design-notes">
                <div><span>气质</span><p>{design.mood}</p></div>
                <div><span>字体与层级</span><p>{design.typography}</p></div>
                <div><span>布局策略</span><p>{design.layout}</p></div>
              </div>
            </div>
            <div className="design-signature">
              <span className="w-8 h-8 rounded-[10px] bg-[var(--ink)] text-[var(--lime)] grid place-items-center flex-none"><Sparkles size={15} /></span>
              <div><span className="font-code text-[9.5px] tracking-[0.12em] text-muted">ONE THING TO REMEMBER</span><strong>{design.signature}</strong></div>
            </div>
            <div className="design-concept"><span>产品概念</span><p>{blueprint.concept}</p></div>
          </section>

          <section className="plan-card">
            <div className="plan-card-head">
              <div>
                <div className="flex items-center gap-2 flex-wrap"><h2>关键用户流程</h2><span className="ui-pill ui-pill-neutral">{blueprint.flows.length} 条流程</span></div>
                <p>每一步都对应应用里的真实操作，验收时也会沿这些路径逐条走通。</p>
              </div>
            </div>
            <div className="flow-cards">
              {blueprint.flows.map((flow, fi) => (
                <div className="flow-card" key={fi}>
                  <div className="flex items-center gap-2 mb-3"><span className="w-6 h-6 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-deep)] font-code text-[10px] font-semibold grid place-items-center">{String(fi + 1).padStart(2, "0")}</span><strong>{flow.title}</strong></div>
                  <div className="flow-steps">
                    {flow.steps.map((step, si) => (
                      <div className="flow-step-item" key={si}>
                        <span className="flow-step-dot">{si + 1}</span>
                        <span>{step}</span>
                        {si < flow.steps.length - 1 && <ArrowRight size={13} className="text-muted-2 flex-none" />}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="plan-right">
          <section className="plan-card features-card">
            <div className="plan-card-head !mb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap"><h2>功能清单</h2><span className="ui-pill ui-pill-green">{included.length} 项进入首版</span></div>
                <p>按 MoSCoW 思路分级：P0 必须有，P1 很重要，P2 是锦上添花。取消勾选的能力不会出现在首版里。</p>
              </div>
            </div>
            <div className="feature-legend">
              <span><i className="dot p0" /> P0 · 核心闭环（锁定）</span>
              <span><i className="dot p1" /> P1 · 默认进入首版</span>
              <span><i className="dot p2" /> P2 · 默认后续版本</span>
            </div>

            <div className="feature-groups">
              {([["P0", p0, "必须有 · 首版核心闭环"], ["P1", p1, "很重要 · 显著提升体验"], ["P2", p2, "锦上添花 · 后续版本候选"]] as Array<[Priority, Feature[], string]>).map(([pri, list, hint]) => list.length > 0 && (
                <div className="feature-group" key={pri}>
                  <div className="feature-group-head"><span className={`ui-pill ${PRIORITY_META[pri].cls}`}>{PRIORITY_META[pri].label}</span><small>{hint}</small></div>
                  <div className="feature-list">
                    {list.map((f) => (
                      <div key={f.id} className={`feature-row ${f.included ? "included" : "excluded"} ${approved ? "locked" : ""}`}>
                        <button type="button" className={`feature-toggle ${f.included ? "on" : ""}`} onClick={() => toggleIncluded(f)} disabled={approved || f.priority === "P0"} aria-pressed={f.included} aria-label={`${f.included ? "取消" : "纳入"}首版：${f.title}`} title={f.priority === "P0" ? "P0 核心功能必须进入首版" : f.included ? "点击移出首版" : "点击纳入首版"}>
                          {f.included && <Check size={14} strokeWidth={3} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="feature-title">{f.title}</h3>
                            {!approved && f.priority !== "P0" && (
                              <div className="flex items-center gap-1 flex-none">
                                <select className="feature-priority-select" value={f.priority} onChange={(e) => updateFeature(f.id, { priority: e.target.value as Priority })} aria-label={`${f.title} 的优先级`}>
                                  <option value="P1">P1</option>
                                  <option value="P2">P2</option>
                                </select>
                                <button type="button" className="feature-remove" onClick={() => removeFeature(f)} aria-label={`删除功能：${f.title}`} title="删除功能"><Trash2 size={13} /></button>
                              </div>
                            )}
                          </div>
                          <p className="feature-desc">{f.description}</p>
                          {f.acceptance.length > 0 && (
                            <ul className="feature-accept">
                              {f.acceptance.map((a, i) => <li key={i}><CheckCircle2 size={12} /><span>{a}</span></li>)}
                            </ul>
                          )}
                          {f.priority === "P2" && !approved && (
                            <div className="text-[10.5px] text-muted-2 mt-1.5">{f.included ? "已纳入首版 · 可以在构建中实现" : "当前不进入首版 · 可在后续迭代或直接勾选纳入"}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {!approved && (
              <div className="feature-add-wrap">
                {addingOpen ? (
                  <div className="feature-add-form">
                    <div className="flex items-center justify-between mb-2"><strong className="text-[12.5px] font-bold">补充一项功能</strong><button type="button" className="ui-iconbtn !w-7 !h-7" onClick={() => setAddingOpen(false)} aria-label="收起"><X size={14} /></button></div>
                    <input className="ui-input !py-2 text-[12.5px]" placeholder="功能标题，例如：支持导出为 CSV" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={60} autoFocus onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addFeature(); } }} />
                    <textarea className="ui-input !py-2 text-[12.5px] min-h-[62px] resize-y mt-2" placeholder="补充说明（选填）：希望它怎么工作？" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} maxLength={240} />
                    <div className="flex justify-end gap-2 mt-2.5"><button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setAddingOpen(false)}>取消</button><button type="button" className="ui-btn ui-btn-dark ui-btn-sm" onClick={addFeature}><Plus size={14} /> 加入清单</button></div>
                  </div>
                ) : (
                  <button type="button" className="feature-add-btn" onClick={() => setAddingOpen(true)}><Plus size={15} /> 添加一项功能 <span>补充清单里没有但你需要的能力</span></button>
                )}
              </div>
            )}

            {!approved && (
              <div className={`feature-save-bar ${dirty ? "dirty" : ""}`}>
                <div className="flex items-center gap-2 text-[11.5px]">
                  {dirty ? <><span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" /><span className="text-ink font-semibold">清单有未保存的修改</span></> : <><CheckCircle2 size={13} className="text-[var(--green)]" /><span className="text-muted">清单与方案一致</span></>}
                </div>
                <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => void saveFeatures(false)} disabled={!dirty || saving || adjusting}>
                  {saving ? <LoaderCircle size={14} className="ui-spinner" /> : <Save size={14} />} {saving ? "保存中…" : "保存修改"}
                </button>
              </div>
            )}
          </section>

          {!approved ? (
            <section className="plan-card confirm-card">
              <div className="plan-card-head !mb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap"><h2>用户确认与调整</h2><span className="ui-pill ui-pill-accent"><Sparkles size={11} /> 等待你确认</span></div>
                  <p>不满意的地方可以直接提，也可以在左边功能清单里手动调整。</p>
                </div>
              </div>

              <div className="confirm-checks">
                <div><CheckCircle2 size={16} /><span>原型蓝图</span><strong>{blueprint.screens.length} 个关键界面已设计</strong></div>
                <div><CheckCircle2 size={16} /><span>首版范围</span><strong>{included.length} 项功能，其中 {p0.length} 项 P0</strong></div>
                <div><CheckCircle2 size={16} /><span>视觉方向</span><strong>{design.mood.split("·")[0].trim()}</strong></div>
              </div>

              <div className="feedback-box">
                <label htmlFor="plan-feedback" className="flex items-center gap-2 text-[12.5px] font-bold"><MessageSquareText size={15} className="text-[var(--accent-deep)]" /> 想调整？直接告诉 AI</label>
                <textarea id="plan-feedback" className="ui-input mt-2.5 min-h-[88px] resize-y leading-relaxed text-[13px]" placeholder="例如：整体色调更沉稳一些；把主色换成墨绿；增加导出功能；去掉搜索功能；改名为「拾光」…" value={feedback} onChange={(e) => setFeedback(e.target.value.slice(0, 1000))} disabled={adjusting || saving} maxLength={1000} />
                <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                  <span className="text-[10px] text-muted-2 mr-0.5">不知道怎么提？点一个例子：</span>
                  {["整体风格更克制简洁", "主色换成墨绿", "信息层次更清楚", "布局更宽敞松弛", "增加导出功能"].map((ex) => (
                    <button key={ex} type="button" className="feedback-chip" onClick={() => setFeedback(ex)} disabled={adjusting || saving}>{ex}</button>
                  ))}
                </div>
                <p className="text-[10px] leading-relaxed text-muted-2 mt-2">点击只会填入输入框，你仍可删改；没有写到的部分会保持稳定，AI 只按你的意见调整方案。</p>
                {planNote && <div className="plan-note"><Sparkles size={13} /> <span>{planNote}</span></div>}
                <button type="button" className="ui-btn ui-btn-outline w-full mt-3" onClick={() => void revise()} disabled={adjusting || saving || feedback.trim().length < 2}>
                  {adjusting ? <><LoaderCircle size={16} className="ui-spinner" /> AI 正在根据意见调整方案…</> : <><Wand2 size={16} /> 让 AI 按意见调整方案</>}
                </button>
              </div>

              <div className="confirm-cta">
                <div className="confirm-cta-note"><LockKeyhole size={13} /><span>确认后会锁定方案并开始工程化构建，生成首个可预览、可操作的版本。之后仍可在交付页批注或直接编辑来继续迭代。</span></div>
                <button type="button" className="ui-btn ui-btn-accent ui-btn-lg w-full" onClick={() => void confirmPlan()} disabled={confirming || building || saving || adjusting}>
                  {confirming || building ? <><LoaderCircle size={17} className="ui-spinner" /> {building ? "正在进入构建现场…" : "正在保存并确认方案…"}</> : <><CircleCheckBig size={18} /> 确认方案，开始构建 <ArrowRight size={17} /></>}
                </button>
                <div className="text-center text-[11px] text-muted-2 mt-2.5">确认即表示你认可当前原型方向与 {included.length} 项首版功能</div>
              </div>
            </section>
          ) : (
            <section className="plan-card confirm-card approved-card">
              <div className="w-12 h-12 rounded-2xl bg-[var(--green-soft)] text-[var(--green)] grid place-items-center mb-3"><CheckCircle2 size={24} /></div>
              <h2 className="!text-[19px]">方案已确认并锁定</h2>
              <p className="text-[12.5px] text-muted leading-[1.8] mt-2">v{project.planVersion} · {included.length} 项功能进入首版。{project.currentRevisionId ? "当前版本已交付，你可以回到交付预览页体验、批注或直接编辑文案；后续新增功能与缺陷修复统一在工作台管理。" : "构建尚未完成，请查看构建现场或稍后重试。"}</p>
              <div className="confirm-checks mt-4">
                <div><CheckCircle2 size={16} /><span>已确认时间</span><strong>{new Date(project.planApprovedAt!).toLocaleString("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</strong></div>
                <div><CheckCircle2 size={16} /><span>首版功能</span><strong>{included.length} 项（P0 {p0.length} 项）</strong></div>
                {state.revisions.filter((r) => r.status === "ready").slice(0, 1).map((r) => <div key={r.id}><CheckCircle2 size={16} /><span>最新版本</span><strong>v{r.version} · 自检 {r.qa.score} 分</strong></div>)}
              </div>
              <button type="button" className="ui-btn ui-btn-accent w-full mt-5" onClick={onBackToShowcase}>{project.currentRevisionId ? <><Eye size={16} /> 返回交付预览</> : building ? <><LoaderCircle size={16} className="ui-spinner" /> 查看构建现场</> : <><ListChecks size={16} /> 去构建现场重试</>} <ArrowRight size={16} /></button>
              <div className="text-center text-[11px] text-muted-2 mt-3 leading-relaxed">如需大范围重写方案，可在工作台新建一个项目；当前项目保留完整版本记录。</div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

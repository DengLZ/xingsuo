"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, CheckCircle2, CircleCheckBig, Eye, Layers, LoaderCircle, MessageSquareText, Palette, Plus, Save, Sparkles, Trash2, Wand2, X,
} from "lucide-react";
import { useToast } from "@/components/providers";
import type { Blueprint, DesignDirection, ProjectState } from "@/lib/types";
import { PrototypeCanvas } from "./PrototypeCanvas";

type Act = (body: Record<string, unknown>) => Promise<Record<string, unknown>>;

interface Props {
  state: ProjectState;
  act: Act;
  refresh: () => Promise<void>;
  onApproveAndStart: () => Promise<void>;
  onBackToShowcase: () => void;
  onOpenRequirements: () => void;
  building: boolean;
}

function cloneDesign(d: DesignDirection): DesignDirection {
  return { ...d, palette: d.palette.map((c) => ({ ...c })) };
}

export function PrototypeView(props: Props) {
  const { state, onOpenRequirements } = props;
  if (!state.blueprint) {
    return (
      <div className="pw-view flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-16 h-16 rounded-[22px] bg-[var(--accent-soft)] text-[var(--accent-deep)] grid place-items-center mb-4"><Layers size={28} /></div>
        <h2 className="text-[22px] font-extrabold">还没有原型方案</h2>
        <p className="text-[13px] text-muted mt-2 max-w-[420px] leading-relaxed">请先到需求页回答必要问题并生成完整需求与原型，再在这里调整前端视觉。</p>
        <button type="button" className="ui-btn ui-btn-dark mt-5" onClick={onOpenRequirements}>回到需求页 <ArrowRight size={15} /></button>
      </div>
    );
  }
  return <PrototypeEditor {...props} blueprint={state.blueprint} />;
}

function PrototypeEditor({ state, act, refresh, onApproveAndStart, onBackToShowcase, onOpenRequirements, building, blueprint }: Props & { blueprint: Blueprint }) {
  const { toast } = useToast();
  const { project } = state;
  const [designDraft, setDesignDraft] = useState<DesignDirection>(() => cloneDesign(blueprint.design));
  const [concept, setConcept] = useState(blueprint.concept);
  const [feedback, setFeedback] = useState("");
  const [planNote, setPlanNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Re-sync when a new plan arrives from the AI or another tab refresh.
  useEffect(() => {
    setDesignDraft(cloneDesign(blueprint.design));
    setConcept(blueprint.concept);
  }, [blueprint]);

  const design = designDraft;
  const included = state.features.filter((f) => f.included);
  const p0 = state.features.filter((f) => f.priority === "P0");
  const currentRevision = state.project.currentRevisionId ? state.revisions.find((r) => r.id === state.project.currentRevisionId) ?? null : null;
  const nextVersion = state.revisions.reduce((m, r) => Math.max(m, r.version), 0) + 1;
  const serverDesign = useMemo(() => JSON.stringify({ design: blueprint.design, concept: blueprint.concept }), [blueprint]);
  const localDesign = JSON.stringify({ design, concept });
  const designDirty = serverDesign !== localDesign;
  const previewBlueprint: Blueprint = { ...blueprint, design, concept };

  const updateColor = (i: number, patch: Partial<DesignDirection["palette"][number]>) => {
    setDesignDraft((prev) => ({ ...prev, palette: prev.palette.map((c, ci) => (ci === i ? { ...c, ...patch } : c)) }));
  };
  const addColor = () => {
    if (design.palette.length >= 8) return;
    setDesignDraft((prev) => ({ ...prev, palette: [...prev.palette, { name: `辅助色 ${prev.palette.length}`, hex: "#8B7CF6", role: "辅助强调" }] }));
  };
  const removeColor = (i: number) => {
    if (design.palette.length <= 2) return;
    setDesignDraft((prev) => ({ ...prev, palette: prev.palette.filter((_, ci) => ci !== i) }));
  };

  const saveDesign = async (silent = false): Promise<boolean> => {
    if (saving) return false;
    if (!designDirty) return true;
    setSaving(true);
    try {
      await act({ type: "update_design", design, concept });
      await refresh();
      if (!silent) toast("原型视觉已保存；重新生成后才会进入应用", "success");
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : "保存原型设计失败", "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const revise = async (text?: string) => {
    const message = (text ?? feedback).trim();
    if (adjusting || saving) return;
    if (message.length < 2) {
      toast("请用一句话告诉我想怎么调整，例如「整体更清爽」「主色换成墨绿」。", "info");
      return;
    }
    setAdjusting(true);
    setPlanNote("");
    try {
      if (designDirty) {
        const ok = await saveDesign(true);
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
      setPlanNote(String(res.message ?? "原型方案已根据你的意见更新。"));
      toast(String(res.message ?? "原型方案已更新"), "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "调整原型失败", "error");
    } finally {
      setAdjusting(false);
    }
  };

  const confirmAndStart = async () => {
    if (confirming || building || adjusting) return;
    if (!included.length) {
      toast("至少保留一项进入首版的需求；请先到需求页调整。", "info");
      return;
    }
    setConfirming(true);
    try {
      if (designDirty) {
        const ok = await saveDesign(true);
        if (!ok) return;
      }
      await onApproveAndStart();
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="pw-view prototype-view">
      <header className="pw-head">
        <div className="pw-head-main">
          <div className="ui-kicker"><span className="ui-kicker-dot" /> 02 / 原型设计 · FRONTEND DIRECTION</div>
          <h1>先把前端感觉，<em className="font-display italic">调对。</em></h1>
          <p>这一页聚焦前端体验：色调、字体气质、布局策略与界面线框。功能需求请到「需求」页调整；这里保存的改动会进入下一次重新生成，不会直接替换当前应用。</p>
        </div>
        <div className="pw-head-side hidden xl:flex">
          <div className="pw-head-stat"><span>方案版本</span><strong>v{Math.max(1, project.planVersion)}</strong></div>
          <div className="pw-head-stat"><span>关键界面</span><strong>{blueprint.screens.length} 个</strong></div>
          <div className="pw-head-stat"><span>当前交付</span><strong>{currentRevision ? `v${currentRevision.version}` : "未生成"}</strong></div>
        </div>
      </header>

      {state.project.planVersion > 0 && (
        <div className="proto-version-note"><Sparkles size={14} /><span>需求清单有 {included.length} 项进入首版（P0 {p0.length} 项）。{currentRevision ? `当前线上版本为 v${currentRevision.version}；这里的修改保存后，点击下方「保存并重新生成」即可生效。` : "确认原型后会自动生成首版应用。"}</span><button type="button" onClick={onOpenRequirements}>去需求页修改功能需求 <ArrowRight size={13} /></button></div>
      )}

      <div className="plan-grid">
        <div className="plan-left">
          <section className="plan-card">
            <div className="plan-card-head">
              <div>
                <div className="flex items-center gap-2 flex-wrap"><h2>界面线框</h2><span className="ui-pill ui-pill-accent">高保真线框</span></div>
                <p>先看信息层级与关键路径的骨架，再决定要改哪一块；下方的色板与布局设置会即时反映到这张预览中。</p>
              </div>
              <span className="font-code text-[10px] text-muted-2 whitespace-nowrap">BLUEPRINT v{Math.max(1, project.planVersion)}</span>
            </div>
            <PrototypeCanvas blueprint={previewBlueprint} />
          </section>

          <section className="plan-card">
            <div className="plan-card-head">
              <div>
                <div className="flex items-center gap-2 flex-wrap"><h2>当前视觉方向</h2><span className="ui-pill ui-pill-neutral"><Palette size={11} /> 可调</span></div>
                <p>配色、字体、布局与记忆点都会写进下一版生成指令，而不是只停留在文档里。</p>
              </div>
            </div>
            <div className="design-grid">
              <div className="design-palette">
                {design.palette.map((c, i) => (
                  <div className="swatch" key={i}>
                    <div className="swatch-color" style={{ background: c.hex }}><span>{c.hex.toUpperCase()}</span></div>
                    <strong>{c.name}</strong><small>{c.role}</small>
                  </div>
                ))}
              </div>
              <div className="design-notes">
                <div><span>气质</span><p>{design.mood}</p></div>
                <div><span>字体与层级</span><p>{design.typography}</p></div>
                <div><span>布局策略</span><p>{design.layout}</p></div>
              </div>
            </div>
            <div className="design-concept"><span>产品概念</span><p>{concept}</p></div>
          </section>

          <section className="plan-card">
            <div className="plan-card-head"><div><div className="flex items-center gap-2 flex-wrap"><h2>关键用户流程</h2><span className="ui-pill ui-pill-neutral">{blueprint.flows.length} 条流程</span></div><p>前端体验围绕这些步骤展开；功能细节可以去需求页继续改。</p></div></div>
            <div className="flow-cards">
              {blueprint.flows.map((flow, fi) => (
                <div className="flow-card" key={fi}>
                  <div className="flex items-center gap-2 mb-3"><span className="w-6 h-6 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-deep)] font-code text-[10px] font-semibold grid place-items-center">{String(fi + 1).padStart(2, "0")}</span><strong>{flow.title}</strong></div>
                  <div className="flow-steps">{flow.steps.map((step, si) => <div className="flow-step-item" key={si}><span className="flow-step-dot">{si + 1}</span><span>{step}</span>{si < flow.steps.length - 1 && <ArrowRight size={13} className="text-muted-2 flex-none" />}</div>)}</div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="plan-right">
          <section className="plan-card design-editor-card">
            <div className="plan-card-head !mb-3">
              <div><div className="flex items-center gap-2 flex-wrap"><h2>调整色调与布局</h2><span className="ui-pill ui-pill-accent">前端设计</span></div><p>改颜色、语气、密度与布局，实时看上方线框。保存不会立刻替换当前应用，需要之后重新生成。</p></div>
            </div>
            <div className="design-edit-palette">
              {design.palette.map((c, i) => (
                <div className="design-edit-color" key={i}>
                  <input type="color" value={/^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : "#000000"} onChange={(e) => updateColor(i, { hex: e.target.value })} aria-label={`${c.name} 颜色`} />
                  <div className="min-w-0 flex-1">
                    <input className="ui-input !py-1.5 text-[11px] w-full" value={c.name} onChange={(e) => updateColor(i, { name: e.target.value.slice(0, 24) })} aria-label="颜色名称" />
                    <input className="ui-input !py-1.5 text-[10px] w-full mt-1 font-code" value={c.role} onChange={(e) => updateColor(i, { role: e.target.value.slice(0, 60) })} aria-label="颜色用途" />
                  </div>
                  <button type="button" className="feature-remove" onClick={() => removeColor(i)} disabled={design.palette.length <= 2} aria-label={`删除颜色 ${c.name}`} title="删除颜色"><Trash2 size={13} /></button>
                </div>
              ))}
              <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={addColor} disabled={design.palette.length >= 8}><Plus size={13} /> 添加颜色</button>
            </div>
            <div className="design-edit-fields">
              <label><span>气质</span><input className="ui-input !py-2 text-[12px]" value={design.mood} onChange={(e) => setDesignDraft({ ...design, mood: e.target.value.slice(0, 100) })} /></label>
              <label><span>字体与层级</span><textarea className="ui-input !py-2 text-[12px] min-h-[64px]" value={design.typography} onChange={(e) => setDesignDraft({ ...design, typography: e.target.value.slice(0, 400) })} /></label>
              <label><span>布局策略</span><textarea className="ui-input !py-2 text-[12px] min-h-[64px]" value={design.layout} onChange={(e) => setDesignDraft({ ...design, layout: e.target.value.slice(0, 400) })} /></label>
              <label><span>记忆点</span><input className="ui-input !py-2 text-[12px]" value={design.signature} onChange={(e) => setDesignDraft({ ...design, signature: e.target.value.slice(0, 200) })} /></label>
              <label><span>产品概念</span><textarea className="ui-input !py-2 text-[12px] min-h-[70px]" value={concept} onChange={(e) => setConcept(e.target.value.slice(0, 600))} /></label>
            </div>
            <div className="flex items-center justify-between gap-2 mt-3">
              <span className="text-[10.5px] text-muted-2">{designDirty ? "有未保存的原型调整" : "原型设计与服务器一致"}</span>
              <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => void saveDesign()} disabled={!designDirty || saving || adjusting}>{saving ? <LoaderCircle size={14} className="ui-spinner" /> : <Save size={14} />} {saving ? "保存中…" : "保存设计"}</button>
            </div>
          </section>

          <section className="plan-card">
            <div className="plan-card-head !mb-3"><div><div className="flex items-center gap-2 flex-wrap"><h2>让 AI 调整视觉</h2><span className="ui-pill ui-pill-neutral"><Sparkles size={11} /> 直接说想法</span></div><p>只描述前端感觉就行，例如色调、气质、信息层次、留白和布局。</p></div></div>
            <label htmlFor="plan-feedback" className="flex items-center gap-2 text-[12.5px] font-bold"><MessageSquareText size={15} className="text-[var(--accent-deep)]" /> 想怎么调整？</label>
            <textarea id="plan-feedback" className="ui-input mt-2.5 min-h-[84px] resize-y leading-relaxed text-[13px]" placeholder="例如：整体更清爽克制；主色换成墨绿；信息层次更清楚；布局更宽敞松弛…" value={feedback} onChange={(e) => setFeedback(e.target.value.slice(0, 1000))} disabled={adjusting || saving} maxLength={1000} />
            <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
              <span className="text-[10px] text-muted-2 mr-0.5">不知道怎么说？点一个：</span>
              {["整体风格更克制简洁", "主色换成墨绿", "信息层次更清楚", "布局更宽敞松弛", "字体更有书卷气"].map((ex) => <button key={ex} type="button" className="feedback-chip" onClick={() => setFeedback(ex)} disabled={adjusting || saving}>{ex}</button>)}
            </div>
            {planNote && <div className="plan-note"><Sparkles size={13} /><span>{planNote}</span></div>}
            <button type="button" className="ui-btn ui-btn-outline w-full mt-3" onClick={() => void revise()} disabled={adjusting || saving || feedback.trim().length < 2}>{adjusting ? <><LoaderCircle size={16} className="ui-spinner" /> AI 正在调整视觉…</> : <><Wand2 size={16} /> 让 AI 按意见调整原型</>}</button>
          </section>

          <section className="plan-card confirm-card">
            <div className="plan-card-head !mb-3"><div><div className="flex items-center gap-2 flex-wrap"><h2>{currentRevision ? "保存修改并重新生成" : "确认原型，开始生成"}</h2><span className="ui-pill ui-pill-accent"><Sparkles size={11} /> {currentRevision ? "已交付，可再调整" : "等待你确认"}</span></div><p>{currentRevision ? `当前版本 v${currentRevision.version} 会保留；新需求与视觉调整会生成新的 v${nextVersion}。` : "确认后才会开始生成真实应用；功能需求可在需求页继续改。"}</p></div></div>
            <div className="confirm-checks">
              <div><CheckCircle2 size={16} /><span>关键界面</span><strong>{blueprint.screens.length} 个线框已设计</strong></div>
              <div><CheckCircle2 size={16} /><span>首版功能</span><strong>{included.length} 项，其中 {p0.length} 项 P0</strong></div>
              <div><CheckCircle2 size={16} /><span>视觉方向</span><strong>{design.mood.split("·")[0].trim()}</strong></div>
            </div>
            <div className="proto-help-row"><button type="button" onClick={onOpenRequirements}>功能需求要改？去需求页 <ArrowRight size={13} /></button>{currentRevision && <button type="button" onClick={onBackToShowcase}><Eye size={13} /> 查看当前交付 v{currentRevision.version}</button>}</div>
            <div className="confirm-cta">
              <div className="confirm-cta-note"><CheckCircle2 size={13} /><span>{currentRevision ? "点击后会保存当前原型设计，并生成一个新版本；旧版本和已有数据都会保留。" : "点击后会保存当前原型设计，并生成首个可操作、可批注的交付版本。"}</span></div>
              <button type="button" className="ui-btn ui-btn-accent ui-btn-lg w-full" onClick={() => void confirmAndStart()} disabled={confirming || building || saving || adjusting || (designDirty && saving)}>
                {confirming || building ? <><LoaderCircle size={17} className="ui-spinner" /> {building ? "正在生成应用…" : "正在保存原型…"}</> : currentRevision ? <><CircleCheckBig size={18} /> 保存原型并重新生成 v{nextVersion} <ArrowRight size={17} /></> : <><CircleCheckBig size={18} /> 确认原型，生成首版应用 <ArrowRight size={17} /></>}
              </button>
              <div className="text-center text-[11px] text-muted-2 mt-2.5">需求是功能的源头，原型是前端的方向；两个页面都可以随时回来修改。</div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

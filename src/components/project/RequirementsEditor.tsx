"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check, CheckCircle2, ChevronDown, Info, LoaderCircle, Pencil, Plus, RefreshCw, Save, ShieldAlert, Sparkles, Trash2, X,
} from "lucide-react";
import { useToast } from "@/components/providers";
import type { Feature, Priority, ProjectState, RequirementReview, RequirementVerdict } from "@/lib/types";

type Act = (body: Record<string, unknown>) => Promise<Record<string, unknown>>;

interface Props {
  state: ProjectState;
  act: Act;
  refresh: () => Promise<void>;
}

const PRIORITY_META: Record<Priority, { label: string; cls: string }> = {
  P0: { label: "P0 · 必须有", cls: "ui-pill-accent" },
  P1: { label: "P1 · 很重要", cls: "ui-pill-amber" },
  P2: { label: "P2 · 锦上添花", cls: "ui-pill-neutral" },
};
const PRIORITY_ORDER: Priority[] = ["P0", "P1", "P2"];
const REQUIREMENT_GROUPS: Array<{ key: Priority; title: string; hint: string }> = [
  { key: "P0", title: "核心功能", hint: "不做就不成立，首版必须有" },
  { key: "P1", title: "增强功能", hint: "很有价值，但可以取舍" },
  { key: "P2", title: "后续想法", hint: "可以以后再做的加分项" },
];
const VERDICT_META: Record<RequirementVerdict, { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  reasonable: { label: "合理", cls: "ui-pill-green", icon: CheckCircle2 },
  needs_adjustment: { label: "建议调整", cls: "ui-pill-amber", icon: Info },
  risky: { label: "风险较高", cls: "ui-pill-red", icon: ShieldAlert },
};

function snapshotOf(features: Feature[]): string {
  return JSON.stringify(features.map((f) => ({ id: f.id, title: f.title, description: f.description, priority: f.priority, acceptance: f.acceptance, included: f.included })));
}

export function RequirementsEditor({ state, act, refresh }: Props) {
  const { toast } = useToast();
  const [features, setFeatures] = useState<Feature[]>(state.features);
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [addingOpen, setAddingOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const serverSnapshot = useMemo(() => JSON.stringify(state.features), [state.features]);
  const serverLocal = useMemo(() => snapshotOf(state.features), [state.features]);
  const lastServer = useRef(serverSnapshot);
  const autoReviewKey = useRef("");
  const localSnapshot = snapshotOf(features);
  const dirty = localSnapshot !== serverLocal;
  const review = state.analysis?.expertReview ?? null;
  const reviewingRef = useRef(false);

  useEffect(() => {
    if (serverSnapshot !== lastServer.current) {
      lastServer.current = serverSnapshot;
      setFeatures(state.features);
    }
  }, [serverSnapshot, state.features]);

  const included = features.filter((f) => f.included);
  const sorted = useMemo(() => [...features].sort((a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)), [features]);
  const groups = REQUIREMENT_GROUPS.map((g) => ({ ...g, items: sorted.filter((f) => f.priority === g.key) })).filter((g) => g.items.length > 0);
  const actionableReview = review ? review.items.filter((it) => it.verdict !== "reasonable") : [];

  const updateFeature = (id: string, patch: Partial<Feature>) => setFeatures((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const toggleIncluded = (f: Feature) => {
    if (f.priority === "P0") {
      toast("P0 是首版闭环的核心，不能直接移除；如要缩小范围，可以改成 P2 或在右侧让 AI 评审。", "info");
      return;
    }
    updateFeature(f.id, { included: !f.included });
  };

  const removeFeature = (f: Feature) => {
    if (f.priority === "P0") {
      toast("P0 核心需求不能直接删除。可以把它改为 P1/P2 后再决定是否进入首版。", "info");
      return;
    }
    setFeatures((prev) => prev.filter((x) => x.id !== f.id));
  };

  const editFeature = (f: Feature) => {
    setEditingId(f.id);
    setEditTitle(f.title);
    setEditDesc(f.description);
  };

  const saveEdit = () => {
    const id = editingId;
    if (!id) return;
    const title = editTitle.trim();
    if (!title) {
      toast("需求标题不能为空。", "info");
      return;
    }
    if (features.some((f) => f.id !== id && f.title === title)) {
      toast("需求清单里已有同名条目，请换一个更具体的说法。", "info");
      return;
    }
    updateFeature(id, { title: title.slice(0, 80), description: editDesc.trim().slice(0, 500) });
    setEditingId(null);
    toast("已更新需求文字，记得点击「保存需求」", "success");
  };

  const addFeature = () => {
    const title = newTitle.trim();
    if (!title) {
      toast("请先写下一条需求，例如「支持导出数据」。", "info");
      return;
    }
    if (features.some((f) => f.title === title)) {
      toast("需求清单里已经有同名条目了。", "info");
      return;
    }
    const nf: Feature = {
      id: `feat_custom_${Date.now().toString(36)}`,
      title: title.slice(0, 80),
      description: newDesc.trim().slice(0, 500) || "由你补充的自定义需求。",
      priority: "P1",
      acceptance: ["功能入口可见，核心操作路径可完整走通", "操作结果有即时反馈，刷新后数据仍保留"],
      included: true,
      status: "planned",
    };
    setFeatures((prev) => [...prev, nf]);
    setNewTitle("");
    setNewDesc("");
    setAddingOpen(false);
    toast("已加入需求清单，记得保存；专家会重新评审当前需求。", "success");
  };

  const save = async (silent = false): Promise<boolean> => {
    if (saving) return false;
    if (!dirty) return true;
    setSaving(true);
    try {
      const res = await act({ type: "update_features", features });
      const next = Array.isArray(res.features) ? (res.features as Feature[]) : features;
      lastServer.current = JSON.stringify(next);
      setFeatures(next);
      await refresh();
      if (!silent) toast("需求清单已保存", "success");
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : "保存需求失败，请重试", "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const runReview = async (silent = false) => {
    if (reviewingRef.current) return;
    reviewingRef.current = true;
    setReviewing(true);
    try {
      await act({ type: "review_requirements" });
      await refresh();
      if (!silent) toast("专家评审已更新", "success");
    } catch (err) {
      if (!silent) toast(err instanceof Error ? err.message : "专家评审失败，请稍后再试", "error");
    } finally {
      reviewingRef.current = false;
      setReviewing(false);
    }
  };

  // Automatically ask for a critique whenever features exist and have no up-to-date review.
  // The backend clears expertReview after edits so this also re-runs after new requirements are saved.
  useEffect(() => {
    if (!features.length || review || reviewingRef.current) return;
    const key = localSnapshot;
    if (autoReviewKey.current === key) return;
    autoReviewKey.current = key;
    void runReview(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSnapshot, review]);

  return (
    <section className="d-card requirements-card">
      <div className="d-card-head !mb-3">
        <div className="flex items-center gap-3">
          <span className="ai-avatar"><CheckCircle2 size={17} /></span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2>调整需求</h2>
              <span className="ui-pill ui-pill-green">{included.length} 项进入首版</span>
              {dirty && <span className="ui-pill ui-pill-amber">有未保存修改</span>}
            </div>
            <p className="d-card-sub">点开类别，直接修改需求文字、优先级和是否进入首版。</p>
          </div>
        </div>
        <span className="font-code text-[10px] text-muted-2 tracking-wider">REQUIREMENTS</span>
      </div>

      <div className="req-toolbar">
        <div className="text-[11px] text-muted-2">点击分类展开 · 共 {features.length} 项，{included.length} 项进入首版</div>
        <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setAddingOpen((v) => !v)} disabled={saving}><Plus size={14} /> 添加需求</button>
      </div>

      {addingOpen && (
        <div className="feature-add-form mb-3">
          <div className="flex items-center justify-between mb-2"><strong className="text-[12.5px] font-bold">补充一条功能需求</strong><button type="button" className="ui-iconbtn !w-7 !h-7" onClick={() => setAddingOpen(false)} aria-label="收起"><X size={14} /></button></div>
          <input className="ui-input !py-2 text-[12.5px]" placeholder="需求标题，例如：支持导出为 CSV" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={80} autoFocus onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addFeature(); } }} />
          <textarea className="ui-input !py-2 text-[12.5px] min-h-[62px] resize-y mt-2" placeholder="补充说明（选填）：它应该怎样工作、解决什么问题？" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} maxLength={500} />
          <div className="flex justify-end gap-2 mt-2.5"><button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setAddingOpen(false)}>取消</button><button type="button" className="ui-btn ui-btn-dark ui-btn-sm" onClick={addFeature}><Plus size={14} /> 加入需求</button></div>
        </div>
      )}

      <div className="req-groups">
        {groups.map((group) => (
          <details className="req-group" key={group.key}>
            <summary className="req-group-summary">
              <span className={`ui-pill ${PRIORITY_META[group.key].cls}`}>{group.key}</span>
              <span className="req-group-title"><strong>{group.title}</strong><small>{group.hint}</small></span>
              <span className="req-group-meta">{group.items.filter((f) => f.included).length} / {group.items.length} 进入首版</span>
              <ChevronDown size={15} className="req-group-chevron" />
            </summary>
            <div className="feature-list req-list">
              {group.items.map((f) => (
          <div key={f.id} className={`feature-row ${f.included ? "included" : "excluded"}`}>
            <button type="button" className={`feature-toggle ${f.included ? "on" : ""}`} onClick={() => toggleIncluded(f)} disabled={f.priority === "P0"} aria-pressed={f.included} aria-label={`${f.included ? "移出" : "纳入"}首版：${f.title}`} title={f.priority === "P0" ? "P0 核心需求必须进入首版" : f.included ? "点击移出首版" : "点击纳入首版"}>
              {f.included && <Check size={14} strokeWidth={3} />}
            </button>
            <div className="min-w-0 flex-1">
              {editingId === f.id ? (
                <div className="req-edit-form">
                  <input className="ui-input !py-2 text-[12.5px]" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={80} autoFocus aria-label="需求标题" />
                  <textarea className="ui-input !py-2 text-[12px] min-h-[62px] resize-y mt-2" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} maxLength={500} aria-label="需求说明" />
                  <div className="flex justify-end gap-2 mt-2"><button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setEditingId(null)}>取消</button><button type="button" className="ui-btn ui-btn-dark ui-btn-sm" onClick={saveEdit}>确定</button></div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="feature-title">{f.title}</h3>
                    <p className="feature-desc">{f.description}</p>
                  </div>
                  <div className="flex items-center gap-1 flex-none">
                    <select className="feature-priority-select" value={f.priority} onChange={(e) => updateFeature(f.id, { priority: e.target.value as Priority })} aria-label={`${f.title} 的优先级`}>
                      <option value="P0">P0</option><option value="P1">P1</option><option value="P2">P2</option>
                    </select>
                    <button type="button" className="feature-remove" onClick={() => editFeature(f)} aria-label={`编辑需求：${f.title}`} title="编辑需求"><Pencil size={13} /></button>
                    {f.priority !== "P0" && <button type="button" className="feature-remove" onClick={() => removeFeature(f)} aria-label={`删除需求：${f.title}`} title="删除需求"><Trash2 size={13} /></button>}
                  </div>
                </div>
              )}
            </div>
          </div>
              ))}
            </div>
          </details>
        ))}
      </div>

      <div className={`feature-save-bar ${dirty ? "dirty" : ""}`}>
        <div className="flex items-center gap-2 text-[11.5px]">
          {dirty ? <><span className="w-1.5 h-1.5 rounded-full bg-[var(--amber)]" /><span className="text-ink font-semibold">需求清单有未保存的修改</span></> : <><CheckCircle2 size={13} className="text-[var(--green)]" /><span className="text-muted">需求清单已保存 · 共 {features.length} 项</span></>}
        </div>
        <div className="flex items-center gap-2">
          {dirty && <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setFeatures(state.features)} disabled={saving}>放弃修改</button>}
          <button type="button" className="ui-btn ui-btn-dark ui-btn-sm" onClick={() => void save()} disabled={!dirty || saving}>{saving ? <LoaderCircle size={14} className="ui-spinner" /> : <Save size={14} />} {saving ? "保存中…" : "保存需求"}</button>
        </div>
      </div>
      <div className="req-change-hint"><Info size={12} /><span>保存后需求会更新；进入「原型」页点击「保存原型并重新生成」后，才会成为新的交付版本。</span></div>

      {/* Professional critique: collapsed by default, only actionable items demand attention. */}
      <details className="expert-review">
        <summary className="expert-review-summary">
          <span className="expert-review-title"><Sparkles size={14} /> 专家评审</span>
          {review ? (
            <>
              <span className={`ui-pill ${VERDICT_META[review.verdict].cls}`}>{VERDICT_META[review.verdict].label}</span>
              <span className="expert-review-meta">{actionableReview.length > 0 ? `${actionableReview.length} 项需要你确认` : "没有需要调整的项"}</span>
            </>
          ) : <span className="expert-review-meta">{reviewing ? "正在评审需求…" : "等待评审"}</span>}
          <ChevronDown size={15} className="req-group-chevron" />
        </summary>
        <div className="expert-review-body">
          <div className="expert-body-head">
            <p>专业视角只挑出值得你确认的判断；其余项默认视为合理。</p>
            <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => void runReview(false)} disabled={reviewing || saving}>{reviewing ? <><LoaderCircle size={13} className="ui-spinner" /> 评审中…</> : <><RefreshCw size={13} /> {review ? "重新评审" : "开始评审"}</>}</button>
          </div>
          {review ? (
            <>
              <p className="expert-summary">{review.summary}</p>
              {actionableReview.length > 0 ? (
                <div className="expert-items">
                  {actionableReview.map((it, i) => {
                const meta = VERDICT_META[it.verdict] ?? VERDICT_META.reasonable;
                const Icon = meta.icon;
                return (
                  <div className={`expert-item ${it.verdict}`} key={`${it.requirement}-${i}`}>
                    <span className="expert-item-icon"><Icon size={14} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap"><strong>{it.requirement}</strong><span className={`ui-pill ${meta.cls}`}>{meta.label}</span></div>
                      <p>{it.reason}</p>
                      {it.suggestion && <div className="expert-suggestion"><b>更好的方案</b><span>{it.suggestion}</span></div>}
                    </div>
                  </div>
                );
                  })}
                </div>
              ) : (
                <div className="expert-ok"><CheckCircle2 size={14} /> 专家认为当前 {review.items.length} 项需求整体合理，没有需要你额外确认的调整。</div>
              )}
              {review.items.length > 0 && (
                <details className="expert-all">
                  <summary>查看全部 {review.items.length} 条评审</summary>
                  <div className="expert-items">
                    {review.items.map((it, i) => {
                const meta = VERDICT_META[it.verdict] ?? VERDICT_META.reasonable;
                const Icon = meta.icon;
                return (
                  <div className={`expert-item ${it.verdict}`} key={`${it.requirement}-${i}`}>
                    <span className="expert-item-icon"><Icon size={14} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap"><strong>{it.requirement}</strong><span className={`ui-pill ${meta.cls}`}>{meta.label}</span></div>
                      <p>{it.reason}</p>
                      {it.suggestion && <div className="expert-suggestion"><b>更好的方案</b><span>{it.suggestion}</span></div>}
                    </div>
                  </div>
                );
                    })}
                  </div>
                </details>
              )}
              {review.principles.length > 0 && <div className="expert-principles">{review.principles.map((p, i) => <span key={i}><Sparkles size={11} />{p}</span>)}</div>}
              {review.alternatives.length > 0 && (
                <div className="expert-alternatives"><strong>可以怎样收敛范围</strong><ul>{review.alternatives.map((a, i) => <li key={i}>{a}</li>)}</ul></div>
              )}
            </>
          ) : (
            <div className="expert-waiting">{reviewing ? <><LoaderCircle size={14} className="ui-spinner" /> 专家正在逐条评估当前需求，给出是否合理与更优解…</> : <><ShieldAlert size={14} /> 点击「开始评审」，让 AI 从专业者的角度判断这些需求。</>}</div>
          )}
        </div>
      </details>
    </section>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  Activity, ArrowRight, Ban, Bug, Check, CheckCircle2, ChevronRight, CircleAlert, CircleDashed, Clock3, Download,
  Edit3, Eye, FileCode2, Globe2, History, Layers, ListChecks, LoaderCircle, Plus, RotateCcw, ShieldCheck, Sparkles, Trash2,
  TriangleAlert, Wrench, X, Zap,
} from "lucide-react";
import { useToast } from "@/components/providers";
import type { ProjectState, QAReport, RevisionMeta, SettingsInfo, WorkItem, WorkItemStatus, WorkItemType } from "@/lib/types";
import { formatDateTime, timeAgo, truncate } from "@/lib/utils";

type Act = (body: Record<string, unknown>) => Promise<Record<string, unknown>>;
type Tab = "items" | "versions" | "quality";
type StatusFilter = "all" | "pending" | "resolved" | "closed";

interface Props {
  state: ProjectState;
  act: Act;
  refresh: () => Promise<void>;
  settings: SettingsInfo | null;
  onStartIteration: (itemIds: string[]) => Promise<void>;
  onOpenRevision: (revisionId: string) => void;
  onOpenCurrent: () => void;
  onOpenPublish: () => void;
  busy: boolean;
}

const TYPE_META: Record<WorkItemType, { label: string; cls: string; icon: typeof Wrench }> = {
  change: { label: "修改", cls: "ui-pill-accent", icon: Wrench },
  bug: { label: "缺陷", cls: "ui-pill-red", icon: Bug },
  feature: { label: "新功能", cls: "ui-pill-green", icon: Sparkles },
};
const STATUS_META: Record<WorkItemStatus, { label: string; cls: string }> = {
  open: { label: "待处理", cls: "ui-pill-accent" },
  in_progress: { label: "应用中", cls: "ui-pill-amber" },
  resolved: { label: "已解决", cls: "ui-pill-green" },
  closed: { label: "已关闭", cls: "ui-pill-neutral" },
};
const QA_META: Record<QAReport["status"], { label: string; cls: string; tone: string }> = {
  passed: { label: "全部通过", cls: "ui-pill-green", tone: "var(--green)" },
  warning: { label: "有提醒项", cls: "ui-pill-amber", tone: "var(--amber)" },
  failed: { label: "存在失败项", cls: "ui-pill-red", tone: "var(--red)" },
  pending: { label: "等待自检", cls: "ui-pill-neutral", tone: "var(--muted)" },
};
const SOURCE_LABEL: Record<string, string> = { annotation: "预览批注", inline_edit: "就地编辑", manual: "手动创建", qa: "自检发现" };
const REV_SOURCE: Record<string, string> = { initial: "首次构建", iteration: "迭代构建", inline: "就地编辑" };

function EventGlyph({ type }: { type: string }) {
  const cls = /failed/.test(type) ? "text-[var(--red)] bg-[var(--red-soft)]" : /completed|approved|resolved/.test(type) ? "text-[var(--green)] bg-[var(--green-soft)]" : /started|revised/.test(type) ? "text-[var(--amber)] bg-[var(--amber-soft)]" : "text-[var(--muted)] bg-ink/[0.055]";
  const Icon = /failed/.test(type) ? CircleAlert : /completed/.test(type) ? CheckCircle2 : /approved/.test(type) ? ShieldCheck : /started/.test(type) ? LoaderCircle : /revised|generated/.test(type) ? Sparkles : /created|item_/.test(type) ? ListChecks : /inline_edit/.test(type) ? Edit3 : /version_switched/.test(type) ? History : Activity;
  return <span className={`w-7 h-7 rounded-[9px] grid place-items-center flex-none ${cls}`}><Icon size={14} /></span>;
}

export function WorkbenchView({ state, act, refresh, settings, onStartIteration, onOpenRevision, onOpenCurrent, onOpenPublish, busy }: Props) {
  const { toast } = useToast();
  const { project, items, revisions, events, features } = state;
  const [tab, setTab] = useState<Tab>("items");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | WorkItemType>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(items.filter((i) => i.status === "open").map((i) => i.id)));
  const knownOpenRef = useRef<Set<string> | null>(null);
  const [starting, setStarting] = useState(false);
  const [currentAction, setCurrentAction] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorkItem | null>(null);
  const [formType, setFormType] = useState<WorkItemType>("feature");
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formSeverity, setFormSeverity] = useState<WorkItem["severity"]>("medium");
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const currentRevision = revisions.find((r) => r.id === project.currentRevisionId) ?? null;
  const nextVersion = revisions.reduce((m, r) => Math.max(m, r.version), 0) + 1;
  const openItems = useMemo(() => items.filter((i) => i.status === "open"), [items]);
  const workingItems = useMemo(() => items.filter((i) => i.status === "in_progress"), [items]);
  const pendingCount = openItems.length + workingItems.length;
  const readyRevisions = revisions.filter((r) => r.status === "ready");
  const openKey = items.filter((i) => i.status === "open").map((i) => i.id).join("|");
  useEffect(() => {
    const current = new Set(items.filter((i) => i.status === "open").map((i) => i.id));
    if (knownOpenRef.current === null) {
      knownOpenRef.current = current;
      return;
    }
    const known = knownOpenRef.current;
    setSelectedIds((prev) => {
      const next = new Set<string>();
      for (const id of current) if (prev.has(id) || !known.has(id)) next.add(id);
      return next;
    });
    knownOpenRef.current = current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey]);

  const filteredItems = useMemo(() => {
    return items
      .filter((it) => {
        if (statusFilter === "pending" && it.status !== "open" && it.status !== "in_progress") return false;
        if (statusFilter === "resolved" && it.status !== "resolved") return false;
        if (statusFilter === "closed" && it.status !== "closed") return false;
        if (typeFilter !== "all" && it.type !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [items, statusFilter, typeFilter]);

  const counts = useMemo(() => ({ all: items.length, pending: pendingCount, resolved: items.filter((i) => i.status === "resolved").length, closed: items.filter((i) => i.status === "closed").length }), [items, pendingCount]);
  const selectedOpenIds = openItems.filter((i) => selectedIds.has(i.id)).map((i) => i.id);

  const openEditor = (item: WorkItem | null) => {
    setEditing(item);
    setFormType(item?.type ?? "feature");
    setFormTitle(item?.title ?? "");
    setFormDesc(item?.description ?? "");
    setFormSeverity(item?.severity ?? "medium");
    setFormError("");
    setModalOpen(true);
  };

  const saveItem = async () => {
    if (formSaving) return;
    const title = formTitle.trim();
    const description = formDesc.trim();
    if (!title && !description) {
      setFormError("请至少填写标题或详细说明。");
      return;
    }
    if (!title && !editing) {
      setFormError("请为这个工作项填写一个清晰的标题。");
      return;
    }
    setFormSaving(true);
    setFormError("");
    try {
      if (editing) {
        await act({ type: "update_item", itemId: editing.id, patch: { title: title || editing.title, description, type: formType, severity: formSeverity } });
        toast("工作项已更新", "success");
      } else {
        await act({ type: "create_item", itemType: formType, title, description, severity: formSeverity, source: "manual" });
        toast(`已新建${TYPE_META[formType].label}工作项`, "success");
      }
      await refresh();
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "保存失败，请重试。");
    } finally {
      setFormSaving(false);
    }
  };

  const changeItemStatus = async (item: WorkItem, status: WorkItemStatus) => {
    if (currentAction) return;
    if (status === "closed" && !window.confirm(`确定关闭「${item.title}」吗？关闭后不再进入迭代，可随时重新打开。`)) return;
    setCurrentAction(item.id);
    try {
      await act({ type: "update_item", itemId: item.id, patch: { status } });
      await refresh();
      toast(status === "closed" ? "已关闭该工作项，不再进入迭代" : "已重新打开，进入待处理清单", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "操作失败", "error");
    } finally {
      setCurrentAction(null);
    }
  };

  const deleteItem = async (item: WorkItem) => {
    if (currentAction) return;
    if (!window.confirm(`确定永久删除工作项「${item.title}」吗？此操作无法恢复。`)) return;
    setCurrentAction(item.id);
    try {
      await act({ type: "delete_item", itemId: item.id });
      await refresh();
      toast("已删除工作项", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "删除失败", "error");
    } finally {
      setCurrentAction(null);
    }
  };

  const startIteration = async () => {
    if (starting || busy) return;
    if (!currentRevision) {
      toast("还没有可迭代的版本，请先完成首次构建。", "info");
      return;
    }
    if (!selectedOpenIds.length) {
      toast("请至少勾选一条待处理工作项。", "info");
      return;
    }
    setStarting(true);
    try {
      await onStartIteration(selectedOpenIds);
    } finally {
      setStarting(false);
    }
  };

  const activateVersion = async (rev: RevisionMeta) => {
    if (currentAction) return;
    if (rev.id === project.currentRevisionId) return;
    if (!window.confirm(`确定把当前生效版本切换为 v${rev.version}「${rev.label}」吗？应用数据会保留，但请确认旧版本与新版本的数据结构兼容。`)) return;
    const key = `activate-${rev.id}`;
    setCurrentAction(key);
    try {
      await act({ type: "activate_revision", revisionId: rev.id });
      await refresh();
      toast(`当前版本已切换为 v${rev.version}`, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "切换版本失败", "error");
    } finally {
      setCurrentAction(null);
    }
  };

  const readyFeatures = features.filter((f) => f.status === "done").length;
  const qaCurrent = currentRevision?.qa ?? null;
  const qaMeta = qaCurrent ? QA_META[qaCurrent.status] : QA_META.pending;
  const engineName = settings?.engineName ?? "读取中…";

  return (
    <div className="pw-view workbench-view">
      <header className="pw-head">
        <div className="pw-head-main">
          <div className="ui-kicker"><span className="ui-kicker-dot" /> 项目工作台 · PROJECT OS</div>
          <h1>把每一次修改，<em className="font-display italic">都管起来。</em></h1>
          <p>需求变更、缺陷修复和新功能都进入同一个工作项池，按优先级统一排进迭代。每次迭代都会生成不可变的新版本与自检报告：可预览、可对比、可回退，已解决的问题也能重新打开继续追踪。</p>
        </div>
        <div className="pw-head-side hidden xl:flex">
          <div className="flex items-center gap-2">
            <button type="button" className="ui-btn ui-btn-outline" onClick={onOpenPublish} title="管理公网体验地址、阿里云 DNS 解析与发布状态"><Globe2 size={15} /> 公网发布</button>
            <button type="button" className="ui-btn ui-btn-dark" onClick={() => openEditor(null)}><Plus size={16} /> 新建工作项</button>
          </div>
        </div>
      </header>

      {/* Stats */}
      <div className="wb-stats">
        <div className="wb-stat">
          <div className="wb-stat-top"><span>当前生效版本</span><span className="wb-stat-icon"><History size={16} /></span></div>
          <div className="wb-stat-value">{currentRevision ? `v${currentRevision.version}` : "—"}</div>
          <div className="wb-stat-hint">{currentRevision ? <><span className="text-[var(--green)] font-semibold">{currentRevision.label}</span> · {timeAgo(currentRevision.updatedAt)}交付</> : "尚未完成首次构建"}</div>
        </div>
        <div className="wb-stat">
          <div className="wb-stat-top"><span>待处理工作项</span><span className="wb-stat-icon amber"><ListChecks size={16} /></span></div>
          <div className="wb-stat-value">{pendingCount}</div>
          <div className="wb-stat-hint">{workingItems.length > 0 ? `含 ${workingItems.length} 项正在应用中` : openItems.length > 0 ? `其中缺陷 ${items.filter((i) => i.status === "open" && i.type === "bug").length} 项 · 新功能 ${items.filter((i) => i.status === "open" && i.type === "feature").length} 项` : "当前没有待处理的意见或缺陷，保持得很好"}</div>
        </div>
        <div className="wb-stat">
          <div className="wb-stat-top"><span>已交付版本</span><span className="wb-stat-icon green"><Layers size={16} /></span></div>
          <div className="wb-stat-value">{readyRevisions.length}<span className="wb-stat-unit">个</span></div>
          <div className="wb-stat-hint">{revisions.some((r) => r.status === "failed") ? `${revisions.filter((r) => r.status === "failed").length} 次失败构建保留在历史中` : "每次迭代都有独立的版本号与变更记录"}</div>
        </div>
        <div className="wb-stat">
          <div className="wb-stat-top"><span>当前版本自检</span><span className="wb-stat-icon"><ShieldCheck size={16} /></span></div>
          <div className="wb-stat-value" style={{ color: qaCurrent ? qaMeta.tone : undefined }}>{qaCurrent ? `${qaCurrent.score}` : "—"}<span className="wb-stat-unit">/ 100</span></div>
          <div className="wb-stat-hint">{qaCurrent ? <><span className={`ui-pill ${qaMeta.cls} !py-0.5`}>{qaMeta.label}</span> {qaCurrent.checks.filter((c) => c.status === "pass").length}/{qaCurrent.checks.length} 项通过</> : "版本构建完成后会自动执行自检"}</div>
        </div>
      </div>

      <div className="wb-grid">
        <section className="wb-main">
          <div className="wb-tabs" role="tablist" aria-label="工作台视图">
            <button type="button" role="tab" aria-selected={tab === "items"} className={tab === "items" ? "active" : ""} onClick={() => setTab("items")}><ListChecks size={15} /> 工作项池 <span className="tab-count">{items.length}</span></button>
            <button type="button" role="tab" aria-selected={tab === "versions"} className={tab === "versions" ? "active" : ""} onClick={() => setTab("versions")}><History size={15} /> 版本历史 <span className="tab-count">{revisions.length}</span></button>
            <button type="button" role="tab" aria-selected={tab === "quality"} className={tab === "quality" ? "active" : ""} onClick={() => setTab("quality")}><ShieldCheck size={15} /> 质量与自检</button>
            <button type="button" className="ui-btn ui-btn-dark ui-btn-sm wb-tabs-new" onClick={() => openEditor(null)}><Plus size={14} /> 新建工作项</button>
          </div>

          {tab === "items" && (
            <div className="wb-panel">
              <div className="wb-filters">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {([["all", "全部", counts.all], ["pending", "待处理", counts.pending], ["resolved", "已解决", counts.resolved], ["closed", "已关闭", counts.closed]] as Array<[StatusFilter, string, number]>).map(([k, label, n]) => (
                    <button key={k} type="button" className={`wb-filter-chip ${statusFilter === k ? "active" : ""}`} onClick={() => setStatusFilter(k)}>{label}<span>{n}</span></button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {([["all", "全部类型"], ["change", "修改"], ["bug", "缺陷"], ["feature", "新功能"]] as Array<["all" | WorkItemType, string]>).map(([k, label]) => (
                    <button key={k} type="button" className={`type-filter-chip ${typeFilter === k ? "active" : ""}`} onClick={() => setTypeFilter(k)}>{label}</button>
                  ))}
                  {statusFilter === "pending" && openItems.length > 0 && (
                    <button type="button" className="text-[11.5px] font-semibold text-[var(--accent-deep)] hover:underline ml-1" onClick={() => setSelectedIds((prev) => (selectedOpenIds.length === openItems.length ? new Set() : new Set(openItems.map((i) => i.id))))}>{selectedOpenIds.length === openItems.length ? "取消全选" : "全选待处理"}</button>
                  )}
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <div className="wb-empty">
                  <div className="wb-empty-icon"><ListChecks size={26} /></div>
                  <h3>{items.length === 0 ? "工作项池还是空的" : "当前筛选条件下没有工作项"}</h3>
                  <p>{items.length === 0 ? "后续的功能添加、缺陷修复和体验优化都可以记录在这里：可以手动新建工作项，也可以在交付预览里直接点选页面元素写批注。" : "试试切换状态或类型筛选。"}</p>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <button type="button" className="ui-btn ui-btn-dark ui-btn-sm" onClick={() => openEditor(null)}><Plus size={14} /> 新建工作项</button>
                    <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={onOpenCurrent}><Eye size={14} /> 去预览里批注</button>
                  </div>
                </div>
              ) : (
                <div className="wb-item-list">
                  {filteredItems.map((it) => {
                    const tm = TYPE_META[it.type];
                    const sm = STATUS_META[it.status];
                    const TypeIcon = tm.icon;
                    const rev = it.revisionId ? revisions.find((r) => r.id === it.revisionId) : null;
                    const selectable = it.status === "open";
                    const checked = selectable && selectedIds.has(it.id);
                    return (
                      <div key={it.id} className={`wb-item ${it.status === "closed" ? "closed" : ""} ${it.status === "resolved" ? "resolved" : ""}`}>
                        <button type="button" className={`item-check ${checked ? "on" : ""}`} disabled={!selectable} onClick={() => setSelectedIds((prev) => { const n = new Set(prev); if (n.has(it.id)) n.delete(it.id); else n.add(it.id); return n; })} aria-label={checked ? "取消选择此工作项" : "选择此工作项加入迭代"} aria-pressed={checked} title={!selectable ? "只有待处理工作项可以加入下一次迭代" : checked ? "已选中，将进入下一次迭代" : "点击选中"}>{checked && <Check size={12} strokeWidth={3} />}</button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                            <span className={`ui-pill ${tm.cls}`}><TypeIcon size={11} /> {tm.label}</span>
                            <span className={`ui-pill ${sm.cls}`}>{it.status === "in_progress" && <LoaderCircle size={10} className="ui-spinner" />}{sm.label}</span>
                            <span className="ui-pill ui-pill-neutral">{SOURCE_LABEL[it.source] ?? it.source}</span>
                            <span className={`sev-dot ${it.severity}`} title={`优先级：${it.severity === "high" ? "高" : it.severity === "medium" ? "中" : "低"}`} />
                            <span className="font-code text-[10px] text-muted-2">{formatDateTime(it.createdAt)}</span>
                          </div>
                          <h3 className="wb-item-title">{it.title}</h3>
                          {it.description && it.description !== it.title && <p className="wb-item-desc">{it.description}</p>}
                          {it.targetLabel && <div className="wb-item-target"><span className="font-code">定位</span><span className="truncate">{it.targetLabel}</span></div>}
                          <div className="flex items-center gap-2 flex-wrap mt-2.5">
                            {rev && it.status === "resolved" && <button type="button" className="wb-link" onClick={() => onOpenRevision(rev.id)}><CheckCircle2 size={12} /> 已在 v{rev.version} 解决 · 预览该版本</button>}
                            {it.status === "closed" && <span className="text-[11px] text-muted-2">已关闭，不进入迭代；可重新打开继续跟进</span>}
                            {pendingCount > 0 && (it.status === "open") && <span className="text-[11px] text-muted-2">{checked ? "已选中，将纳入下一次迭代" : "未选中，本轮保持不变"}</span>}
                          </div>
                        </div>
                        <div className="wb-item-actions">
                          {it.status === "open" && <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => openEditor(it)} disabled={currentAction === it.id}><Edit3 size={13} /> 编辑</button>}
                          {it.status === "open" && <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => void changeItemStatus(it, "closed")} disabled={currentAction === it.id}><Ban size={13} /> 关闭</button>}
                          {(it.status === "resolved" || it.status === "closed") && <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => void changeItemStatus(it, "open")} disabled={currentAction === it.id}>{currentAction === it.id ? <LoaderCircle size={13} className="ui-spinner" /> : <RotateCcw size={13} />} 重新打开</button>}
                          {it.status === "open" && <button type="button" className="ui-iconbtn !w-8 !h-8 hover:!bg-[var(--red-soft)] hover:!text-[var(--red)]" onClick={() => void deleteItem(it)} disabled={currentAction === it.id} title="删除工作项" aria-label="删除工作项"><Trash2 size={14} /></button>}
                          {it.status === "in_progress" && <span className="ui-pill ui-pill-amber"><LoaderCircle size={11} className="ui-spinner" /> 正在迭代中…</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {statusFilter === "pending" && openItems.length > 0 && (
                <div className="wb-batch-bar">
                  <div><strong>已选 {selectedOpenIds.length} / {openItems.length} 项</strong><span>将按修改、缺陷、新功能合并生成 v{nextVersion}；未选中的保持待处理。</span></div>
                  <button type="button" className="ui-btn ui-btn-accent" onClick={() => void startIteration()} disabled={starting || busy || selectedOpenIds.length === 0 || !currentRevision}>
                    {starting || busy ? <><LoaderCircle size={16} className="ui-spinner" /> 正在启动迭代…</> : <><Sparkles size={16} /> 发布迭代 · 生成 v{nextVersion} <ArrowRight size={15} /></>}
                  </button>
                </div>
              )}
              {statusFilter !== "pending" && openItems.length > 0 && (
                <div className="wb-batch-bar subtle">
                  <div><strong>{openItems.length} 项待处理工作项等待安排</strong><span>切换到「待处理」筛选，勾选后即可合并发布下一次迭代。</span></div>
                  <button type="button" className="ui-btn ui-btn-dark" onClick={() => { setStatusFilter("pending"); setTypeFilter("all"); }}>查看并选择 <ArrowRight size={15} /></button>
                </div>
              )}
            </div>
          )}

          {tab === "versions" && (
            <div className="wb-panel">
              {revisions.length === 0 ? (
                <div className="wb-empty"><div className="wb-empty-icon"><History size={26} /></div><h3>还没有版本记录</h3><p>完成首次构建后，每个可交付版本都会出现在这里，包含变更摘要、自检得分与可回退的完整应用。</p></div>
              ) : (
                <div className="version-list">
                  {revisions.map((rev, idx) => {
                    const isCurrent = rev.id === project.currentRevisionId;
                    const isReady = rev.status === "ready";
                    const resolvedHere = items.filter((i) => i.revisionId === rev.id);
                    const qa = rev.qa;
                    const meta = QA_META[qa?.status ?? "pending"];
                    const prev = revisions[idx + 1];
                    return (
                      <article key={rev.id} className={`version-card ${isCurrent ? "current" : ""} ${rev.status === "failed" ? "failed" : ""}`}>
                        <div className="version-badge">
                          <span className="font-code text-[9px] tracking-[0.1em] text-muted">VERSION</span>
                          <strong>v{rev.version}</strong>
                          {isCurrent && <em>当前</em>}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1.5">
                            <h3>{rev.label}</h3>
                            {rev.status === "ready" && <span className="ui-pill ui-pill-green"><CheckCircle2 size={11} /> 已交付</span>}
                            {rev.status === "failed" && <span className="ui-pill ui-pill-red"><CircleAlert size={11} /> 构建失败</span>}
                            {rev.status === "building" && <span className="ui-pill ui-pill-amber"><LoaderCircle size={11} className="ui-spinner" /> 构建中</span>}
                            <span className="ui-pill ui-pill-neutral">{REV_SOURCE[rev.source] ?? rev.source}</span>
                            {isCurrent && <span className="ui-pill ui-pill-accent">当前生效版本</span>}
                          </div>
                          <p className="version-summary">{rev.summary}</p>
                          {rev.status === "ready" && qa && (
                            <div className="version-meta">
                              {prev && <span><ArrowRight size={12} /> 基于 v{prev.version}</span>}
                              <span><ShieldCheck size={12} /> 自检 {qa.score} 分 · {meta.label}</span>
                              <span><Zap size={12} /> {qa.stats?.sizeKb ?? "—"} KB · {qa.stats?.lines ?? "—"} 行 · {qa.stats?.features ?? "—"} 项首版功能</span>
                              <span><Clock3 size={12} /> {formatDateTime(rev.createdAt)}</span>
                            </div>
                          )}
                          {resolvedHere.length > 0 && (
                            <div className="version-changes">
                              <span className="text-[10.5px] font-code tracking-[0.08em] text-muted">本次变更 · {resolvedHere.length} 项</span>
                              <div className="flex flex-wrap gap-1.5 mt-1.5">
                                {resolvedHere.map((it) => <span key={it.id} className="version-change-chip"><Check size={11} /> {truncate(it.title, 26)}</span>)}
                              </div>
                            </div>
                          )}
                          {isReady && (
                            <div className="version-actions">
                              <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => (isCurrent ? onOpenCurrent() : onOpenRevision(rev.id))}><Eye size={14} /> {isCurrent ? "打开预览" : "预览此版本"}</button>
                              {!isCurrent && <button type="button" className="ui-btn ui-btn-dark ui-btn-sm" onClick={() => void activateVersion(rev)} disabled={currentAction !== null || state.activeJob !== null}>{currentAction === `activate-${rev.id}` ? <LoaderCircle size={14} className="ui-spinner" /> : <RotateCcw size={14} />} 设为当前版本</button>}
                              <a className="ui-btn ui-btn-ghost ui-btn-sm" href={`/api/revisions/${rev.id}/download`} download><Download size={14} /> 下载 HTML</a>
                            </div>
                          )}
                          {rev.status === "failed" && <div className="version-failed-note"><TriangleAlert size={13} /> 该次构建未产出可用版本，工作项已自动退回待处理，可在修正配置后重新发起迭代。</div>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "quality" && (
            <div className="wb-panel">
              {!currentRevision || !qaCurrent ? (
                <div className="wb-empty"><div className="wb-empty-icon"><ShieldCheck size={26} /></div><h3>还没有可检查的版本</h3><p>完成首次构建后，这里会展示每个版本的静态与运行时自检明细。</p></div>
              ) : (
                <>
                  <div className="wb-quality-hero">
                    <div className="qa-score" style={{ "--qa-tone": qaMeta.tone } as CSSProperties}><strong>{qaCurrent.score}</strong><span>/ 100</span></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap"><span className={`ui-pill ${qaMeta.cls}`}>{qaMeta.label}</span><span className="font-code text-[10px] text-muted-2">v{currentRevision.version} · {currentRevision.label}</span></div>
                      <h3>当前版本质量健康度</h3>
                      <p>静态检查在构建时执行；运行时检查由真实浏览器中的预览自动回传。建议每次迭代后都查看本页，必要时把问题登记为缺陷。</p>
                    </div>
                    <button type="button" className="ui-btn ui-btn-outline ui-btn-sm flex-none" onClick={onOpenCurrent}><Eye size={14} /> 打开当前版本</button>
                  </div>
                  <div className="qa-stats">
                    <div><span>应用大小</span><strong>{qaCurrent.stats?.sizeKb ?? "—"} KB</strong></div>
                    <div><span>可交互控件</span><strong>{qaCurrent.stats?.controls ?? qaCurrent.runtime?.metrics.interactive ?? "—"}</strong></div>
                    <div><span>首版功能</span><strong>{qaCurrent.stats?.features ?? features.filter((f) => f.included).length} 项</strong></div>
                    <div><span>已完成功能项</span><strong>{readyFeatures} / {features.filter((f) => f.included).length}</strong></div>
                  </div>
                  <div className="qa-section-title"><span>静态自检</span><small>{qaCurrent.checks.filter((c) => c.source === "static" && c.status === "pass").length} / {qaCurrent.checks.filter((c) => c.source === "static").length} 通过</small></div>
                  <div className="qa-checks">{qaCurrent.checks.filter((c) => c.source === "static").map((c) => <div className={`qa-check ${c.status}`} key={c.id}><span className="qa-check-icon">{c.status === "pass" ? <CheckCircle2 size={16} /> : c.status === "warn" ? <TriangleAlert size={16} /> : <CircleAlert size={16} />}</span><div className="min-w-0"><strong>{c.label}</strong><p>{c.detail}</p></div></div>)}</div>
                  <div className="qa-section-title"><span>运行时自检</span><small>{qaCurrent.runtime ? `回传于 ${formatDateTime(qaCurrent.runtime.at)}` : "等待在预览中加载"}</small></div>
                  {qaCurrent.checks.some((c) => c.source === "runtime") ? (
                    <div className="qa-checks">{qaCurrent.checks.filter((c) => c.source === "runtime").map((c) => <div className={`qa-check ${c.status}`} key={c.id}><span className="qa-check-icon">{c.status === "pass" ? <CheckCircle2 size={16} /> : c.status === "warn" ? <TriangleAlert size={16} /> : <CircleAlert size={16} />}</span><div className="min-w-0"><strong>{c.label}</strong><p>{c.detail}</p></div></div>)}</div>
                  ) : (
                    <div className="qa-pending"><LoaderCircle size={15} className="ui-spinner" /> 打开交付预览后，浏览器会自动运行并回传运行时自检结果。</div>
                  )}
                  <div className="qa-section-title"><span>各版本自检记录</span><small>{readyRevisions.length} 个可用版本</small></div>
                  <div className="wb-qa-history">
                    {readyRevisions.map((r) => {
                      const m = QA_META[r.qa.status] ?? QA_META.pending;
                      return <button key={r.id} type="button" className="wb-qa-row" onClick={() => onOpenRevision(r.id)}><span className="font-code text-[11px] font-semibold w-7">v{r.version}</span><span className="flex-1 min-w-0 text-left"><strong className="block text-[12.5px] truncate">{r.label}</strong><span className="text-[10.5px] text-muted">{formatDateTime(r.createdAt)} · {REV_SOURCE[r.source]}</span></span><span className="font-code text-[13px] font-bold" style={{ color: m.tone }}>{r.qa.score}</span><span className={`ui-pill ${m.cls}`}>{m.label}</span><ChevronRight size={14} className="text-muted-2" /></button>;
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        <aside className="wb-aside">
          <section className="plan-card wb-activity">
            <div className="flex items-center justify-between mb-1"><h2 className="!text-[15px]">项目动态</h2><span className="font-code text-[10px] text-muted-2">ACTIVITY</span></div>
            <p className="text-[11.5px] text-muted leading-relaxed mb-4">需求澄清、方案确认、每次构建、工作项状态变化与版本切换都会记录在案。</p>
            {events.length === 0 ? <div className="text-[12px] text-muted-2 py-5 text-center">暂无动态</div> : (
              <div className="wb-timeline">
                {events.slice(0, 16).map((ev) => (
                  <div className="wb-event" key={ev.id}>
                    <EventGlyph type={ev.type} />
                    <div className="min-w-0 flex-1"><strong>{ev.title}</strong>{ev.detail && <p>{ev.detail}</p>}<span className="font-code text-[9.5px] text-muted-2">{timeAgo(ev.createdAt)} · {formatDateTime(ev.createdAt)}</span></div>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section className="plan-card wb-rules">
            <h2 className="!text-[14px] mb-3">体系化管理约定</h2>
            <ul>
              <li><span>01</span><div><strong>单一工作项池</strong><p>批注、直接编辑、手动新增与自检发现统一进入同一队列，按修改 / 缺陷 / 新功能分类并标注优先级。</p></div></li>
              <li><span>02</span><div><strong>一次迭代 = 一个版本</strong><p>选中的开放工作项合并交付为新版本；构建成功自动标记为已解决并关联版本，失败则退回待处理。</p></div></li>
              <li><span>03</span><div><strong>版本不可变、可回退</strong><p>历史版本只读保留，可随时预览或设为当前版本；已解决的问题可重新打开以追踪回归。</p></div></li>
              <li><span>04</span><div><strong>质量随版本留痕</strong><p>每个版本保存独立的静态与运行时自检报告，当前引擎：{engineName}。</p></div></li>
            </ul>
          </section>
        </aside>
      </div>

      {/* Item editor modal */}
      {modalOpen && (
        <div className="ui-overlay" onMouseDown={(e) => e.target === e.currentTarget && !formSaving && setModalOpen(false)} role="presentation">
          <div className="ui-modal" style={{ width: "min(580px, 100%)" }} role="dialog" aria-modal="true" aria-labelledby="wb-modal-title">
            <div className="flex items-start justify-between gap-4 px-7 pt-7 pb-4">
              <div>
                <div className="ui-kicker mb-2"><span className="ui-kicker-dot" /> {editing ? "EDIT WORK ITEM" : "NEW WORK ITEM"}</div>
                <h2 id="wb-modal-title" className="text-[22px] font-extrabold tracking-[-0.03em]">{editing ? "编辑工作项" : "新建工作项"}</h2>
                <p className="text-[12.5px] text-muted mt-1.5 leading-relaxed">{editing ? "修改后会保留原有的创建时间、来源与关联定位。" : "记录一个后续要做的功能、要修的缺陷或要调整的体验。它会进入待处理池，由你决定何时排进迭代。"}</p>
              </div>
              <button type="button" className="ui-iconbtn" onClick={() => !formSaving && setModalOpen(false)} aria-label="关闭"><X size={18} /></button>
            </div>
            <div className="px-7 pb-7 space-y-4">
              <div className="settings-field">
                <label>工作项类型</label>
                <div className="type-toggle">
                  {(Object.keys(TYPE_META) as WorkItemType[]).map((t) => <button key={t} type="button" className={`${formType === t ? "active" : ""} ${t}`} onClick={() => { setFormType(t); setFormSeverity(t === "bug" ? "high" : "medium"); }}>{TYPE_META[t].label}</button>)}
                </div>
              </div>
              <div className="settings-field">
                <label htmlFor="wb-title">标题 <span className="text-[var(--accent)]">*</span></label>
                <input id="wb-title" className="ui-input" placeholder={formType === "bug" ? "例如：手机端筛选后列表无法滚动" : formType === "feature" ? "例如：支持把账单导出为 JSON 备份" : "例如：把首页主按钮改得更醒目"} value={formTitle} onChange={(e) => setFormTitle(e.target.value.slice(0, 80))} maxLength={80} autoFocus />
              </div>
              <div className="settings-field">
                <label htmlFor="wb-desc">详细说明</label>
                <textarea id="wb-desc" className="ui-input min-h-[112px] resize-y leading-relaxed text-[13px] py-2.5" placeholder={formType === "bug" ? "复现步骤、期望结果与实际结果…" : formType === "feature" ? "希望它怎么工作？在什么场景下使用？越具体越容易验收。" : "当前哪里不满意？希望调整成什么样？"} value={formDesc} onChange={(e) => setFormDesc(e.target.value.slice(0, 1200))} maxLength={1200} />
              </div>
              <div className="settings-field">
                <label>优先级</label>
                <div className="flex items-center gap-2">
                  {(["low", "medium", "high"] as Array<WorkItem["severity"]>).map((s) => <button key={s} type="button" className={`wb-sev-option ${formSeverity === s ? "active" : ""}`} onClick={() => setFormSeverity(s)}><i className={`sev-dot ${s}`} /> {s === "low" ? "低 · 有空再处理" : s === "medium" ? "中 · 正常排期" : "高 · 尽快处理"}</button>)}
                </div>
              </div>
              {formError && <div className="flex items-start gap-2 rounded-xl bg-[var(--red-soft)] text-[var(--red)] px-3.5 py-2.5 text-[12.5px] leading-relaxed"><CircleAlert size={15} className="mt-0.5 flex-none" /> {formError}</div>}
              <div className="flex justify-end gap-2 pt-4 border-t border-line">
                <button type="button" className="ui-btn ui-btn-ghost" onClick={() => setModalOpen(false)} disabled={formSaving}>取消</button>
                <button type="button" className="ui-btn ui-btn-accent" onClick={() => void saveItem()} disabled={formSaving}>{formSaving ? <><LoaderCircle size={15} className="ui-spinner" /> 保存中…</> : <><Check size={15} /> {editing ? "保存修改" : "创建工作项"}</>}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

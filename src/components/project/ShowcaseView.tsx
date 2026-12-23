"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight, Check, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, CircleDashed, CloudCheck, CloudOff,
  CloudUpload, Code2, Copy, Crosshair, Download, FileCode2, History, Info, LoaderCircle, Maximize2, MessageSquarePlus, Minimize2, Monitor,
  Plus, RefreshCw, RotateCcw, Send, ShieldCheck, Smartphone, Sparkles, Tablet, Trash2, TriangleAlert,
  Type, X, Zap,
} from "lucide-react";
import { useToast } from "@/components/providers";
import { api } from "@/lib/client";
import type { InlineEditOp, ProjectState, QAReport, Revision, RuntimeTarget, SettingsInfo, WorkItem, WorkItemType } from "@/lib/types";
import { formatTime, timeAgo, truncate } from "@/lib/utils";

type Act = (body: Record<string, unknown>) => Promise<Record<string, unknown>>;
type Device = "desktop" | "tablet" | "mobile";
type Mode = "browse" | "inspect" | "edit";
type SideTab = "feedback" | "qa" | "code";

interface Props {
  state: ProjectState;
  act: Act;
  refresh: () => Promise<void>;
  settings: SettingsInfo | null;
  onStartIteration: (itemIds: string[]) => Promise<void>;
  requestedRevisionId: string | null;
  onClearRequestedRevision: () => void;
  busy: boolean;
}

const DEVICES: Record<Device, { label: string; width: number; icon: typeof Monitor }> = {
  desktop: { label: "桌面", width: 1280, icon: Monitor },
  tablet: { label: "平板", width: 834, icon: Tablet },
  mobile: { label: "手机", width: 390, icon: Smartphone },
};

const TYPE_META: Record<WorkItemType, { label: string; cls: string }> = {
  change: { label: "修改", cls: "ui-pill-accent" },
  bug: { label: "缺陷", cls: "ui-pill-red" },
  feature: { label: "新功能", cls: "ui-pill-green" },
};

const QA_META: Record<QAReport["status"], { label: string; cls: string; tone: string }> = {
  passed: { label: "全部通过", cls: "ui-pill-green", tone: "var(--green)" },
  warning: { label: "有提醒项", cls: "ui-pill-amber", tone: "var(--amber)" },
  failed: { label: "存在失败项", cls: "ui-pill-red", tone: "var(--red)" },
  pending: { label: "等待自检", cls: "ui-pill-neutral", tone: "var(--muted)" },
};

interface PinInfo {
  id: string;
  selector: string;
}

const QUICK_CHANGE_PROMPTS: Array<{ label: string; text: string }> = [
  { label: "更醒目", text: "让这个元素的视觉更醒目：适当加强字号、字重或对比度，让重点更清楚；只改这个元素，其他功能与数据保持不变。" },
  { label: "更克制", text: "让这个元素更克制、不抢眼：降低不必要的强调、饱和度或阴影，同时保持可读性；只改这个元素，其他功能与数据保持不变。" },
  { label: "留白多一点", text: "这个元素周围太挤了：请增加内边距和间距，适当精简次要信息，让内容更舒展；只改这个元素，其他功能与数据保持不变。" },
  { label: "字号大一点", text: "这个元素字号偏小：请适当放大文字，保持层级协调与可读性；只改这个元素，其他功能与数据保持不变。" },
  { label: "文案更简洁", text: "请精简这个元素的文案：保留原意，删去冗余词语，表达更短更清楚；只改这个元素，其他功能与数据保持不变。" },
  { label: "语气更亲切", text: "请把这个元素的文案改得更亲切、自然、像在对用户说话，但不要增加营销口号；只改这个元素，其他功能与数据保持不变。" },
];

const QUICK_BUG_PROMPTS: Array<{ label: string; text: string }> = [
  { label: "点击没反应", text: "这个元素点击后没有反应或行为不符合预期。请修复相关交互并给出明确反馈；只改相关逻辑，其他功能与数据保持不变。" },
  { label: "显示被遮挡 / 错位", text: "这个元素显示异常，存在错位、重叠或被遮挡。请检查布局与样式，让它在桌面与窄屏下都正常显示；只改这个元素，其他功能与数据保持不变。" },
  { label: "刷新后数据丢失", text: "这里的修改在刷新页面后就丢失了。请检查数据持久化并修复，让结果刷新后仍然保留；只改相关逻辑，其他功能与数据保持不变。" },
  { label: "操作时出现报错", text: "操作这个元素时出现异常或报错。请定位原因并修复，恢复正确行为且不引入新的错误；只改相关逻辑，其他功能与数据保持不变。" },
];

export function ShowcaseView({ state, act, refresh, settings, onStartIteration, requestedRevisionId, onClearRequestedRevision, busy }: Props) {
  const { toast } = useToast();
  const { project, items } = state;
  const currentRevision = state.revisions.find((r) => r.id === project.currentRevisionId) ?? null;
  const viewRevision = state.revisions.find((r) => r.id === (requestedRevisionId ?? project.currentRevisionId)) ?? currentRevision;
  const isHistorical = !!viewRevision && viewRevision.id !== currentRevision?.id;
  const nextVersion = state.revisions.reduce((m, r) => Math.max(m, r.version), 0) + 1;

  const [device, setDevice] = useState<Device>("desktop");
  const [mode, setModeState] = useState<Mode>("browse");
  const modeRef = useRef<Mode>("browse");
  const [sideTab, setSideTab] = useState<SideTab>("feedback");
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsPanelOpen, setFsPanelOpen] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const [draftTarget, setDraftTarget] = useState<RuntimeTarget | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftType, setDraftType] = useState<WorkItemType>("change");
  const [draftSeverity, setDraftSeverity] = useState<WorkItem["severity"]>("medium");
  const [draftText, setDraftText] = useState("");
  const [addingItem, setAddingItem] = useState(false);
  const [refining, setRefining] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(items.filter((i) => i.status === "open").map((i) => i.id)));
  const knownOpenRef = useRef<Set<string> | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [starting, setStarting] = useState(false);
  const [pinPositions, setPinPositions] = useState<Record<string, { visible: boolean; x: number; y: number }>>({});
  const [pendingEdits, setPendingEdits] = useState<InlineEditOp[]>([]);
  const pendingEditsRef = useRef<InlineEditOp[]>([]);
  pendingEditsRef.current = pendingEdits;
  const pendingSaveRef = useRef(false);
  const ignoreEditsRef = useRef(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editTargetLabel, setEditTargetLabel] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">(state.appDataUpdatedAt ? "saved" : "idle");
  const [runtimeReady, setRuntimeReady] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(state.appDataUpdatedAt ?? null);
  const saveTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef<Record<string, string> | null>(null);
  const qaSentRef = useRef<Set<string>>(new Set());
  const [sourceHtml, setSourceHtml] = useState<string>("");
  const [sourceLoading, setSourceLoading] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);

  // Preview scaling: desktop/tablet/preset widths are rendered at real logical widths then uniformly scaled to fit.
  const viewportRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [vp, setVp] = useState({ w: 760, h: 680 });
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) setVp({ w: Math.round(rect.width), h: Math.round(rect.height) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewRevision?.id, sideTab]);
  // In fullscreen the desktop canvas grows to fill the screen instead of staying at 1280px.
  const fillScreen = isFullscreen && device === "desktop";
  const logicalW = fillScreen ? Math.max(1280, vp.w) : DEVICES[device].width;
  const scale = fillScreen ? 1 : Math.min(1, vp.w / logicalW);
  const logicalH = fillScreen ? Math.max(420, vp.h) : Math.max(420, Math.round(vp.h / Math.max(0.2, scale)));
  const frameWidth = Math.round(logicalW * scale);

  const openItems = useMemo(() => items.filter((i) => i.status === "open" || i.status === "in_progress").sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))), [items]);
  const resolvedItems = useMemo(() => items.filter((i) => i.status === "resolved" || i.status === "closed").sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))), [items]);
  const resolvedThisRevision = useMemo(
    () => items.filter((i) => i.status === "resolved" && i.revisionId === viewRevision?.id),
    [items, viewRevision?.id],
  );
  const pinItems = useMemo(() => openItems.filter((i) => i.targetSelector), [openItems]);
  const pinIndex = useMemo(() => new Map(pinItems.map((p, i) => [p.id, i + 1])), [pinItems]);
  const pinList: PinInfo[] = useMemo(() => pinItems.map((i) => ({ id: i.id, selector: i.targetSelector as string })), [pinItems]);
  const pinListRef = useRef<PinInfo[]>(pinList);
  pinListRef.current = pinList;
  const pinKey = pinList.map((p) => `${p.id}:${p.selector}`).join("|");

  // Keep selection in sync with open items; newly appearing open items are selected by default.
  const openKey = openItems.map((i) => i.id).join("|");
  useEffect(() => {
    const current = new Set(openItems.map((i) => i.id));
    if (knownOpenRef.current === null) {
      knownOpenRef.current = current;
      return;
    }
    const known = knownOpenRef.current;
    setSelectedIds((prev) => {
      const next = new Set<string>();
      for (const id of current) {
        if (prev.has(id) || !known.has(id)) next.add(id);
      }
      return next;
    });
    knownOpenRef.current = current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey]);

  // Mode ref for runtime init.
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // Fullscreen preview: native Fullscreen API when available, with a fixed viewport
  // overlay fallback via the is-fullscreen class. Both keep the same iframe alive.
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
        setFsPanelOpen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);
  useEffect(() => {
    if (!isFullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [isFullscreen]);

  const postToFrame = useCallback((msg: Record<string, unknown>) => {
    try {
      iframeRef.current?.contentWindow?.postMessage({ source: "morph-parent", ...msg }, "*");
    } catch {
      /* frame not ready */
    }
  }, []);

  const requestInit = useCallback(() => {
    postToFrame({ type: "init", mode: modeRef.current, annotations: pinListRef.current });
  }, [postToFrame]);

  // Push annotation pin list to runtime whenever it changes.
  useEffect(() => {
    if (isHistorical) {
      setPinPositions({});
    }
    postToFrame({ type: "annotations", annotations: isHistorical ? [] : pinList });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKey, isHistorical]);

  // When revision or reload key changes, reset runtime transient state.
  const src = viewRevision ? `/api/projects/${project.id}/preview?rev=${viewRevision.id}&r=${reloadKey}` : "";
  useEffect(() => {
    setPinPositions({});
    setPendingEdits([]);
    pendingEditsRef.current = [];
    pendingSaveRef.current = false;
    setEditTargetLabel(null);
    setEditSaving(false);
    setRuntimeReady(false);
    setSaveStatus("idle");
    setSavedAt(state.appDataUpdatedAt ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewRevision?.id, reloadKey]);

  const persistState = useCallback(
    async (appState: Record<string, string>) => {
      try {
        const res = await act({ type: "app_state", state: appState });
        setSaveStatus("saved");
        setSavedAt(typeof res.updatedAt === "string" ? res.updatedAt : new Date().toISOString());
      } catch {
        setSaveStatus("error");
      }
    },
    [act],
  );

  const doSaveEdits = useCallback(
    async (edits: InlineEditOp[]) => {
      if (!edits.length) {
        setEditSaving(false);
        toast("还没有任何文字改动。点击页面里的文字直接修改后再保存。", "info");
        return;
      }
      try {
        const res = await act({ type: "inline_edits", edits });
        const v = Number(res.version) || nextVersion;
        pendingSaveRef.current = false;
        setPendingEdits([]);
        pendingEditsRef.current = [];
        setModeState("browse");
        modeRef.current = "browse";
        setEditTargetLabel(null);
        await refresh();
        toast(`已保存为 v${v}，${edits.length} 处文字修改立即生效`, "success");
      } catch (err) {
        toast(err instanceof Error ? err.message : "保存直接编辑失败", "error");
      } finally {
        setEditSaving(false);
      }
    },
    [act, refresh, toast, nextVersion],
  );
  const doSaveEditsRef = useRef(doSaveEdits);
  doSaveEditsRef.current = doSaveEdits;

  // Runtime message bridge.
  useEffect(() => {
    if (!viewRevision) return;
    const revisionId = viewRevision.id;
    const onMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const d = event.data as Record<string, unknown> | null;
      if (!d || d.source !== "morph-runtime") return;
      const type = String(d.type || "");
      if (type === "ready") {
        ignoreEditsRef.current = false;
        setRuntimeReady(true);
        requestInit();
        return;
      }
      if (type === "pick") {
        if (modeRef.current !== "inspect" || isHistorical) return;
        const target = d.target as RuntimeTarget | undefined;
        if (!target || typeof target.selector !== "string") return;
        setDraftTarget(target);
        setComposerOpen(true);
        setDraftType("change");
        setDraftSeverity("medium");
        setDraftText("");
        setSideTab("feedback");
        setFocusedItemId(null);
        setFsPanelOpen(true);
        window.setTimeout(() => document.querySelector(".composer-box")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 140);
        return;
      }
      if (type === "pins:update") {
        const pins = Array.isArray(d.pins) ? (d.pins as Array<{ id?: unknown; visible?: unknown; x?: unknown; y?: unknown }>) : [];
        const next: Record<string, { visible: boolean; x: number; y: number }> = {};
        for (const p of pins) {
          if (typeof p.id === "string") next[p.id] = { visible: !!p.visible, x: Number(p.x) || 0, y: Number(p.y) || 0 };
        }
        setPinPositions(next);
        return;
      }
      if (type === "state:save") {
        if (isHistorical) return;
        const appState = (d.state && typeof d.state === "object" ? d.state : {}) as Record<string, string>;
        latestStateRef.current = appState;
        setSaveStatus("saving");
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          if (latestStateRef.current) void persistState(latestStateRef.current);
        }, 320);
        return;
      }
      if (type === "edit:map") {
        if (ignoreEditsRef.current) return;
        const edits = (Array.isArray(d.edits) ? d.edits : []) as InlineEditOp[];
        const clean = edits.filter((e) => e && typeof e.selector === "string" && typeof e.after === "string" && e.after !== e.before);
        pendingEditsRef.current = clean;
        setPendingEdits(clean);
        if (pendingSaveRef.current) {
          pendingSaveRef.current = false;
          void doSaveEditsRef.current(clean);
        }
        return;
      }
      if (type === "edit:activate") {
        const target = d.target as { label?: string } | undefined;
        setEditTargetLabel(target?.label ?? "页面文字");
        return;
      }
      if (type === "mode:escape") {
        if (pendingEditsRef.current.length > 0) {
          // Keep edit mode active in the parent so the user can still save the committed changes.
          modeRef.current = "edit";
          setModeState("edit");
          postToFrame({ type: "mode", mode: "edit" });
        } else {
          modeRef.current = "browse";
          setModeState("browse");
        }
        return;
      }
      if (type === "qa:report") {
        const report = d.report as { bridge?: boolean; errors?: string[]; metrics?: { interactive?: number; textLength?: number; title?: string } } | undefined;
        if (!report) return;
        const dedupeKey = `${revisionId}:${report.bridge ? 1 : 0}:${(report.errors ?? []).join("|")}`;
        if (qaSentRef.current.has(dedupeKey)) return;
        qaSentRef.current.add(dedupeKey);
        void act({ type: "qa_report", revisionId, report })
          .then(() => refresh())
          .catch(() => undefined);
        return;
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewRevision?.id, reloadKey]);

  // Cleanup state save timer on unmount — flush the latest state.
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (latestStateRef.current) {
        const payload = JSON.stringify({ type: "app_state", state: latestStateRef.current });
        try {
          fetch(`/api/projects/${project.id}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => undefined);
        } catch {
          /* ignore */
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeMode = (next: Mode) => {
    if (isHistorical) {
      toast("历史版本仅支持只读预览；请先回到当前版本再进行批注或编辑。", "info");
      return;
    }
    if (mode === "edit" && next !== "edit" && pendingEdits.length > 0) {
      toast("还有未保存的文字修改：请先「保存为新版本」或「放弃修改」。", "info");
      return;
    }
    if (mode === "edit" && next !== "edit") {
      postToFrame({ type: "edit:discard" });
      ignoreEditsRef.current = true;
      setPendingEdits([]);
      setEditTargetLabel(null);
      setDraftTarget(null);
      setComposerOpen(false);
    }
    if (next === "inspect") {
      setDraftTarget(null);
      setComposerOpen(false);
    }
    if (next === "browse") {
      setDraftTarget(null);
      setComposerOpen(false);
    }
    modeRef.current = next;
    setModeState(next);
    postToFrame({ type: "mode", mode: next });
  };

  const enterFullscreen = async () => {
    if (mode === "edit" && pendingEdits.length > 0) {
      toast("还有未保存的文字修改：请先「保存为新版本」或「放弃修改」，再进入全屏。", "info");
      return;
    }
    if (mode !== "browse" && !isHistorical) changeMode("browse");
    setIsFullscreen(true);
    setFsPanelOpen(false);
    try {
      const el = gridRef.current;
      if (el?.requestFullscreen && !document.fullscreenElement) await el.requestFullscreen();
    } catch {
      /* Native fullscreen unavailable: the fixed overlay below still covers the viewport. */
    }
  };

  const exitFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch {
      /* ignore */
    }
    setIsFullscreen(false);
    setFsPanelOpen(false);
  };

  const reloadPreview = () => {
    if (pendingEdits.length > 0 && !window.confirm("刷新预览会放弃尚未保存的直接编辑，确定继续吗？")) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      if (latestStateRef.current) void persistState(latestStateRef.current);
    }
    pendingSaveRef.current = false;
    setPendingEdits([]);
    setEditTargetLabel(null);
    setEditSaving(false);
    if (mode === "edit" || mode === "inspect") {
      modeRef.current = "browse";
      setModeState("browse");
    }
    setDraftTarget(null);
    setComposerOpen(false);
    setReloadKey((k) => k + 1);
  };

  const discardEdits = () => {
    pendingSaveRef.current = false;
    setEditSaving(false);
    ignoreEditsRef.current = true;
    postToFrame({ type: "edit:discard" });
    setPendingEdits([]);
    pendingEditsRef.current = [];
    setEditTargetLabel(null);
    setReloadKey((k) => k + 1);
    toast("已放弃尚未保存的直接编辑，页面已恢复原样", "info");
  };

  const requestSaveEdits = () => {
    if (editSaving) return;
    setEditSaving(true);
    pendingSaveRef.current = true;
    postToFrame({ type: "edit:commit" });
  };

  // If runtime doesn't reply (edge case), don't leave the button stuck forever.
  useEffect(() => {
    if (!editSaving || !pendingSaveRef.current) return;
    const timer = window.setTimeout(() => {
      if (pendingSaveRef.current) {
        pendingSaveRef.current = false;
        setEditSaving(false);
        if (pendingEditsRef.current.length) void doSaveEditsRef.current(pendingEditsRef.current);
        else toast("还没有任何文字改动。点击页面里的文字直接修改后再保存。", "info");
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [editSaving]);

  const submitDraft = async () => {
    const description = draftText.trim();
    if (!description) {
      toast("请描述你希望修改、修复或新增的内容。", "info");
      return;
    }
    if (addingItem) return;
    setAddingItem(true);
    try {
      await act({
        type: "create_item",
        itemType: draftType,
        description,
        severity: draftSeverity,
        source: draftTarget ? "annotation" : "manual",
        targetSelector: draftTarget?.selector,
        targetLabel: draftTarget?.label,
        targetText: draftTarget?.text,
        targetRect: draftTarget?.rect,
      });
      await refresh();
      setDraftText("");
      setDraftTarget(null);
      setComposerOpen(false);
      setFocusedItemId(null);
      toast(draftTarget ? "批注已记录，可在右侧选择并开始迭代" : "工作项已创建，已加入待处理清单", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "添加失败，请重试", "error");
    } finally {
      setAddingItem(false);
    }
  };

  const refineDraft = async () => {
    const raw = draftText.trim();
    if (!raw) {
      toast("先用一句话或几个字写下哪里不满意，我再来帮你整理成具体、范围可控的需求。", "info");
      return;
    }
    if (refining) return;
    setRefining(true);
    try {
      const res = await act({
        type: "refine_request",
        text: raw,
        itemType: draftType,
        severity: draftSeverity,
        targetLabel: draftTarget?.label ?? null,
        targetSelector: draftTarget?.selector ?? null,
      });
      const refined = typeof res.text === "string" ? res.text.trim() : "";
      if (refined) setDraftText(refined.slice(0, 1200));
      toast("已整理成明确、范围可控的描述；你仍可以继续修改。", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "整理描述失败，请稍后再试", "error");
    } finally {
      setRefining(false);
    }
  };

  const reopenItem = async (item: WorkItem) => {
    try {
      await act({ type: "update_item", itemId: item.id, patch: { status: "open" } });
      await refresh();
      setFocusedItemId(item.id);
      setSideTab("feedback");
      toast("已重新打开并自动勾选：可补充说明，或再次开始迭代", "success");
      window.setTimeout(() => document.getElementById(`item-card-${item.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 260);
    } catch (err) {
      toast(err instanceof Error ? err.message : "重新打开失败，请重试", "error");
    }
  };

  const deleteItem = async (item: WorkItem) => {
    if (!window.confirm(`确定删除这条「${item.title}」吗？`)) return;
    try {
      await act({ type: "delete_item", itemId: item.id });
      await refresh();
      setSelectedIds((prev) => {
        const n = new Set(prev);
        n.delete(item.id);
        return n;
      });
      toast("已删除该工作项", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "删除失败", "error");
    }
  };

  const toggleSelected = (id: string) => setSelectedIds((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const selectedOpenIds = openItems.filter((i) => i.status === "open" && selectedIds.has(i.id)).map((i) => i.id);
  const startIteration = async () => {
    if (starting || busy) return;
    if (isHistorical) {
      toast("请先回到当前版本，再基于当前版本发起迭代。", "info");
      return;
    }
    if (!selectedOpenIds.length) {
      toast("请至少勾选一条待处理的修改项。", "info");
      return;
    }
    if (pendingEdits.length > 0) {
      toast("还有未保存的直接编辑，请先保存或放弃后再发起迭代。", "info");
      return;
    }
    setStarting(true);
    try {
      await onStartIteration(selectedOpenIds);
    } finally {
      setStarting(false);
    }
  };

  const focusItem = (id: string) => {
    setSideTab("feedback");
    setFocusedItemId(id);
    setDraftTarget(null);
    setComposerOpen(false);
    window.setTimeout(() => document.getElementById(`item-card-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
  };

  const retryQa = () => {
    qaSentRef.current = new Set();
    postToFrame({ type: "request:qa" });
    toast("已请求预览重新回传运行时自检结果", "info");
  };

  // Source code panel.
  useEffect(() => {
    if (sideTab !== "code" || !viewRevision) return;
    let cancelled = false;
    setSourceLoading(true);
    setSourceError(null);
    api<{ revision: Revision }>(`/api/revisions/${viewRevision.id}`)
      .then((data) => {
        if (!cancelled) setSourceHtml(data.revision.html);
      })
      .catch((err) => !cancelled && setSourceError(err instanceof Error ? err.message : "加载源码失败"))
      .finally(() => !cancelled && setSourceLoading(false));
    return () => {
      cancelled = true;
    };
  }, [sideTab, viewRevision?.id]);

  const copySource = async () => {
    if (!sourceHtml) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(sourceHtml);
        toast("完整 HTML 源码已复制到剪贴板", "success");
        return;
      }
    } catch {
      /* fall through to legacy copy */
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = sourceHtml;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      toast(ok ? "完整 HTML 源码已复制到剪贴板" : "复制失败，请手动选择源码复制", ok ? "success" : "error");
    } catch {
      toast("复制失败，请手动选择源码复制", "error");
    }
  };

  if (!currentRevision || !viewRevision) {
    return (
      <div className="pw-view flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-16 h-16 rounded-[22px] bg-[var(--accent-soft)] text-[var(--accent-deep)] grid place-items-center mb-4"><Sparkles size={28} /></div>
        <h2 className="text-[22px] font-extrabold">还没有可预览的版本</h2>
        <p className="text-[13px] text-muted mt-2 max-w-[420px] leading-relaxed">请先在需求洞察回答必要问题、确认方案并完成首次构建。</p>
      </div>
    );
  }

  const qa = viewRevision.qa ?? { status: "pending", score: 0, checks: [] };
  const qaMeta = QA_META[qa.status] ?? QA_META.pending;
  const staticChecks = qa.checks.filter((c) => c.source === "static");
  const runtimeChecks = qa.checks.filter((c) => c.source === "runtime");
  const sourceLines = sourceHtml ? sourceHtml.split("\n").length : 0;
  const engineName = settings?.engineName ?? "读取中…";
  const mobileBarOpen = mode === "edit" || pendingEdits.length > 0;

  return (
    <div className="pw-view showcase-view">
      <header className="pw-head !pb-4">
        <div className="pw-head-main">
          <div className="ui-kicker"><span className="ui-kicker-dot" /> 04 / 交付与预览 · SHOWCASE</div>
          <h1>做出来了，<em className="font-display italic">用起来看看。</em></h1>
          <p>交付不是终点：在预览里点选元素写批注、切换「文字调整」直接改，或手动新增开发需求；在右侧勾选意见后点「开始开发迭代」，AI 会修改代码并交付下一版，旧版本永久保留。</p>
        </div>
        <div className="pw-head-side hidden xl:flex">
          <div className="pw-head-stat"><span>当前版本</span><strong>v{currentRevision.version}</strong></div>
          <div className="pw-head-stat"><span>自检得分</span><strong className="!text-[var(--green)]">{qa.score} 分</strong></div>
        </div>
      </header>

      {isHistorical && (
        <div className="history-banner">
          <span className="w-8 h-8 rounded-xl bg-[var(--amber-soft)] text-[var(--amber)] grid place-items-center flex-none"><History size={16} /></span>
          <div className="flex-1 min-w-0"><strong>正在查看历史版本 v{viewRevision.version} · {viewRevision.label}</strong><p>当前生效版本为 v{currentRevision.version}（{currentRevision.label}）。历史版本为只读预览，不能直接批注或调整文字。</p></div>
          <button type="button" className="ui-btn ui-btn-dark ui-btn-sm flex-none" onClick={() => { onClearRequestedRevision(); }}><RotateCcw size={14} /> 回到当前版本 v{currentRevision.version}</button>
        </div>
      )}

      <div ref={gridRef} className={`showcase-grid ${isFullscreen ? "is-fullscreen" : ""} ${fsPanelOpen ? "fs-panel-open" : ""}`}>
        {/* Preview column */}
        <section className="preview-shell">
          <div className="preview-toolbar">
            <div className="mode-switch" role="group" aria-label="预览交互模式">
              <button type="button" className={isFullscreen ? "active" : ""} onClick={() => void (isFullscreen ? exitFullscreen() : enterFullscreen())} title={isFullscreen ? "退出全屏，回到工作区（Esc）" : "全屏展示并直接体验生成的应用"}> {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />} {isFullscreen ? "退出全屏" : "全屏"}</button>
              <button type="button" className={mode === "inspect" ? "active inspect" : ""} onClick={() => changeMode("inspect")} disabled={isHistorical || editSaving || (mode === "edit" && pendingEdits.length > 0)} title="点击页面元素添加批注"><MessageSquarePlus size={14} /> 批注</button>
              <button type="button" className={mode === "edit" ? "active edit" : ""} onClick={() => changeMode("edit")} disabled={isHistorical || editSaving} title="点击页面文字直接调整"><Type size={14} /> 文字调整</button>
            </div>
            <div className="device-switch" role="group" aria-label="预览设备尺寸">
              {(Object.keys(DEVICES) as Device[]).map((d) => {
                const D = DEVICES[d];
                const Icon = D.icon;
                return <button key={d} type="button" className={device === d ? "active" : ""} onClick={() => setDevice(d)} title={`${D.label} · ${D.width}px`} aria-label={`${D.label}预览`}><Icon size={15} /></button>;
              })}
            </div>
            {isFullscreen && !isHistorical && (
              <button type="button" className={`fs-panel-toggle ${fsPanelOpen ? "active" : ""}`} onClick={() => setFsPanelOpen((v) => !v)} title="展开或收起批注、修改清单与开始迭代按钮" aria-expanded={fsPanelOpen}><MessageSquarePlus size={14} /> 修改面板{openItems.length > 0 && <span>{openItems.length}</span>}</button>
            )}
            <div className="toolbar-spacer" />
            <div className={`save-status ${isHistorical ? "saved" : saveStatus}`} title={isHistorical ? "历史版本为只读预览，不会写入项目数据" : "生成应用的数据会实时同步到项目空间"}>
              {isHistorical ? <><History size={14} /> 历史版本 · 只读预览</> : saveStatus === "saving" ? <><CloudUpload size={14} className="animate-pulse" /> 数据同步中…</> : saveStatus === "error" ? <><CloudOff size={14} /> 同步失败</> : saveStatus === "saved" ? <><CloudCheck size={14} /> 数据已保存{savedAt ? ` ${formatTime(savedAt).slice(0, 5)}` : ""}</> : runtimeReady ? <><CloudCheck size={14} /> 应用已就绪 · 变更自动保存</> : <><CloudCheck size={14} /> 正在连接应用…</>}
            </div>
            <button type="button" className="preview-tool" onClick={reloadPreview} title="重新加载预览（会放弃未保存的直接编辑）" aria-label="重新加载预览"><RefreshCw size={15} /></button>
            <a className="preview-tool" href={`/api/revisions/${viewRevision.id}/download`} title="下载完整 HTML 应用（含当前数据快照）" aria-label="下载 HTML" download><Download size={15} /></a>
          </div>

          <div className="browser-chrome">
            <div className="flex items-center gap-1.5 flex-none"><i className="w-2.5 h-2.5 rounded-full bg-[#FF6058]" /><i className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" /><i className="w-2.5 h-2.5 rounded-full bg-[#28C840]" /></div>
            <div className="address-bar">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3CB371] flex-none" />
              <span className="font-code text-[11px] text-muted truncate">morph.app / {project.name.toLowerCase().replace(/\s+/g, "-")} / v{viewRevision.version}</span>
              <span className="address-live">LIVE</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 flex-none text-[10.5px] text-muted font-code"><Zap size={12} className="text-[var(--accent)]" /> {logicalW} × {logicalH}</div>
          </div>

          <div className="preview-viewport" ref={viewportRef}>
            <div className={`preview-device device-${device}`} style={{ width: frameWidth, height: "100%" }}>
              <iframe
                ref={iframeRef}
                key={`${viewRevision.id}-${reloadKey}`}
                src={src}
                title={`${project.name} v${viewRevision.version} 预览`}
                sandbox="allow-scripts allow-forms allow-modals allow-downloads"
                allow="clipboard-write"
                onLoad={() => window.setTimeout(requestInit, 80)}
                style={{ width: logicalW, height: logicalH, transform: `scale(${scale})` }}
              />
              {!isHistorical && pinItems.map((it) => {
                const pos = pinPositions[it.id];
                if (!pos || !pos.visible) return null;
                const idx = pinIndex.get(it.id) ?? 1;
                return (
                  <button key={it.id} type="button" className={`pin-marker ${it.status}`} style={{ left: pos.x * scale, top: pos.y * scale }} onClick={() => focusItem(it.id)} title={`批注 ${idx}：${it.description || it.title}`} aria-label={`查看批注 ${idx}：${it.title}`}>
                    {idx}
                  </button>
                );
              })}
              {mode === "inspect" && !isHistorical && (
                <div className="inspect-hint"><Crosshair size={14} /> 点击应用中的任意元素添加批注 · 按 Esc 退出</div>
              )}
              {mode === "edit" && !isHistorical && (
                <div className="inspect-hint edit"><Type size={14} /> 点击页面中的文字直接修改{editTargetLabel ? ` · 正在编辑：${truncate(editTargetLabel, 22)}` : ""} · Esc 退出</div>
              )}
              {mode === "edit" && !isHistorical && (
                <div className="edit-bar">
                  <div className="edit-bar-info"><span className="edit-count">{pendingEdits.length}</span><div><strong>处文字已修改{pendingEdits.length > 0 ? "（尚未保存）" : ""}</strong><small>{pendingEdits.length ? pendingEdits.map((e) => `「${truncate(e.label, 14)}」`).join("、") : "点击预览里的标题、按钮文字或段落，即可直接改；保存后生成新版本，可随时回滚。"}</small></div></div>
                  <div className="flex items-center gap-2 flex-none">
                    <button type="button" className="ui-btn ui-btn-light ui-btn-sm" onClick={discardEdits} disabled={editSaving || (pendingEdits.length === 0 && !editTargetLabel)}><RotateCcw size={14} /> 放弃修改</button>
                    <button type="button" className="ui-btn ui-btn-accent ui-btn-sm" onClick={requestSaveEdits} disabled={editSaving}>{editSaving ? <><LoaderCircle size={14} className="ui-spinner" /> 正在保存…</> : <><Check size={14} /> 保存为 v{nextVersion}</>}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="preview-foot">
            <div className="flex items-center gap-2 min-w-0"><span className="w-5 h-5 rounded-md bg-[var(--accent)] text-white grid place-items-center flex-none"><Sparkles size={11} /></span><span className="font-code text-[10px] tracking-[0.08em] text-muted truncate">MORPH GENERATED · {engineName} · {viewRevision.source === "initial" ? "首次构建" : viewRevision.source === "inline" ? "直接编辑" : "迭代构建"} · 单文件 HTML</span></div>
            <span className="text-[10.5px] text-muted-2 whitespace-nowrap hidden sm:inline">预览运行在隔离沙箱中，数据同步回项目空间</span>
          </div>
        </section>

        {/* Right panel */}
        <aside className="side-panel">
          <div className="side-tabs" role="tablist" aria-label="项目面板">
            <button type="button" role="tab" aria-selected={sideTab === "feedback"} className={sideTab === "feedback" ? "active" : ""} onClick={() => setSideTab("feedback")}><MessageSquarePlus size={14} /> 批注与修改 {openItems.length > 0 && <span className="tab-count">{openItems.length}</span>}</button>
            <button type="button" role="tab" aria-selected={sideTab === "qa"} className={sideTab === "qa" ? "active" : ""} onClick={() => setSideTab("qa")}><ShieldCheck size={14} /> 自检报告</button>
            <button type="button" role="tab" aria-selected={sideTab === "code"} className={sideTab === "code" ? "active" : ""} onClick={() => setSideTab("code")}><Code2 size={14} /> 源代码</button>
            {isFullscreen && <button type="button" className="fs-panel-close" onClick={() => setFsPanelOpen(false)} aria-label="收起修改面板" title="收起修改面板"><X size={15} /></button>}
          </div>

          {sideTab === "feedback" && (
            <>
              <div className="side-body">
                <div className="feedback-summary">
                  <div className="flex items-center justify-between gap-2">
                    <div><div className="text-[11px] font-code tracking-[0.1em] text-muted">CURRENT DELIVERY</div><div className="text-[14px] font-extrabold mt-1">v{viewRevision.version} · {viewRevision.label}</div></div>
                    <span className={`ui-pill ${isHistorical ? "ui-pill-amber" : "ui-pill-green"}`}>{isHistorical ? <><History size={11} /> 历史只读</> : <><CheckCircle2 size={11} /> 已交付</>}</span>
                  </div>
                  <p>{viewRevision.summary}</p>
                  <div className="flex items-center gap-2 flex-wrap mt-2.5">
                    <span className="mini-meta"><ShieldCheck size={12} /> 自检 {qa.score} 分</span>
                    <span className="mini-meta"><MessageSquarePlus size={12} /> {openItems.length} 项待处理</span>
                    <span className="mini-meta"><History size={12} /> {state.revisions.filter((r) => r.status === "ready").length} 个可用版本</span>
                  </div>
                </div>

                {/* Verify what this revision changed; reopen anything that still misses. */}
                {!isHistorical && resolvedThisRevision.length > 0 && (
                  <div className="review-box">
                    <div className="review-head">
                      <div><strong><CheckCircle2 size={13} /> v{viewRevision.version} 改动核对</strong><span className="ui-pill ui-pill-green">本次已实现 {resolvedThisRevision.length} 项</span></div>
                      <small>先对照验收，再决定是否继续改</small>
                    </div>
                    <div className="review-list">
                      {resolvedThisRevision.map((it) => (
                        <div className="review-row" key={it.id}>
                          <CheckCircle2 size={13} className="text-[var(--green)] flex-none" />
                          <div className="min-w-0 flex-1"><strong>{it.title}</strong><span>{it.source === "inline_edit" ? "来自就地编辑" : it.source === "annotation" ? "来自预览批注" : it.source === "manual" ? "来自手动工作项" : "来自自检"}</span></div>
                          <button type="button" className="review-reopen" onClick={() => void reopenItem(it)} disabled={starting}>没改到位</button>
                        </div>
                      ))}
                    </div>
                    <p className="review-note">没改到位时会重新打开并自动勾选；请补充具体说明，或直接再次开始迭代。若结果符合预期，继续批注下一处即可。</p>
                  </div>
                )}

                {/* Composer */}
                {composerOpen && !isHistorical ? (
                  <div className="composer-box">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <strong className="text-[12.5px] font-bold">{draftTarget ? "在选中元素上添加批注" : "手动新增工作项"}</strong>
                      <button type="button" className="ui-iconbtn !w-7 !h-7" aria-label="关闭批注输入" onClick={() => { setComposerOpen(false); setDraftTarget(null); setDraftText(""); }}><X size={14} /></button>
                    </div>
                    {draftTarget ? (
                      <div className="target-chip"><Crosshair size={13} /><div className="min-w-0"><strong>{draftTarget.label}</strong><span className="font-code">{truncate(draftTarget.selector, 42)}</span></div></div>
                    ) : (
                      <div className="target-chip manual"><Info size={13} /><div><strong>不针对特定元素</strong><span>适合记录「新增一个功能」或「修复某个流程」等整体要求</span></div></div>
                    )}
                    <div className="type-toggle">
                      {(Object.keys(TYPE_META) as WorkItemType[]).map((t) => (
                        <button key={t} type="button" className={`${draftType === t ? "active" : ""} ${t}`} onClick={() => { setDraftType(t); setDraftSeverity(t === "bug" ? "high" : t === "feature" ? "medium" : "medium"); }}>{TYPE_META[t].label}</button>
                      ))}
                    </div>
                    {(draftType === "change" || draftType === "bug") && (
                      <div className="quick-adjust">
                        <span>不知道怎么描述？点一个方向填入</span>
                        <div className="quick-adjust-list">
                          {(draftType === "bug" ? QUICK_BUG_PROMPTS : QUICK_CHANGE_PROMPTS).map((q) => (
                            <button key={q.label} type="button" className="quick-adjust-chip" onClick={() => setDraftText(q.text)} disabled={addingItem || refining}>{q.label}</button>
                          ))}
                        </div>
                      </div>
                    )}
                    <textarea className="ui-input !py-2.5 text-[13px] min-h-[96px] resize-y leading-relaxed" placeholder={draftType === "bug" ? "哪里不对？描述复现步骤或看到的错误现象…" : draftType === "feature" ? "想新增什么能力？例如：增加导出数据为 JSON 的功能…" : "哪里不满意？希望改成什么样？例如：把标题改成「…」、按钮大一点、主色换成墨绿…"} value={draftText} onChange={(e) => setDraftText(e.target.value.slice(0, 1200))} maxLength={1200} autoFocus disabled={addingItem} />
                    <div className="composer-helper">
                      <span>写不具体也没关系：</span>
                      <button type="button" className="composer-refine-btn" onClick={() => void refineDraft()} disabled={addingItem || refining || !draftText.trim()}>
                        {refining ? <><LoaderCircle size={12} className="ui-spinner" /> 正在整理…</> : <><Sparkles size={12} /> AI 帮我整理成可执行描述</>}
                      </button>
                      <span className="composer-helper-note">会补全“改哪里、期望结果、保持其他不变”</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2.5 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-muted">优先级</span>
                        {(["low", "medium", "high"] as Array<WorkItem["severity"]>).map((s) => <button key={s} type="button" className={`sev-chip ${draftSeverity === s ? "active" : ""}`} onClick={() => setDraftSeverity(s)}>{s === "low" ? "低" : s === "medium" ? "中" : "高"}</button>)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => { setComposerOpen(false); setDraftTarget(null); setDraftText(""); }} disabled={addingItem}>取消</button>
                        <button type="button" className="ui-btn ui-btn-accent ui-btn-sm" onClick={() => void submitDraft()} disabled={addingItem || !draftText.trim()}>{addingItem ? <><LoaderCircle size={14} className="ui-spinner" /> 添加中…</> : <><Send size={13} /> 添加批注</>}</button>
                      </div>
                    </div>
                    <div className="composer-hint">{draftTarget ? "提示：真实模型可以理解任意自然语言改版；演示引擎擅长明确的文案、颜色、字号、显隐与功能开关类修改。" : "手动工作项和预览批注进入同一个待处理池，统一纳入迭代与版本管理。"}</div>
                  </div>
                ) : null}

                {/* Open items */}
                <div className="items-head">
                  <div><strong>待处理</strong><span>{openItems.length} 项</span></div>
                  {openItems.filter((i) => i.status === "open").length > 0 && <button type="button" className="text-[11.5px] font-semibold text-[var(--accent-deep)] hover:underline" onClick={() => { const allOpen = openItems.filter((i) => i.status === "open").map((i) => i.id); setSelectedIds((prev) => (prev.size >= allOpen.length ? new Set() : new Set(allOpen))); }}>{selectedOpenIds.length === openItems.filter((i) => i.status === "open").length ? "取消全选" : "全选可处理项"}</button>}
                </div>

                {openItems.length === 0 && !composerOpen ? (
                  <div className="side-empty">
                    <div className="side-empty-icon"><MessageSquarePlus size={24} /></div>
                    <h3>下一步：继续开发，交付 v{nextVersion}</h3>
                    <p>{isHistorical ? "历史版本只读；回到当前版本后即可批注或直接编辑。" : "① 点上方「批注」在预览里点选要改的元素，或「文字调整」直接改文案；② 在右侧勾选意见；③ 点右下角「开始开发迭代」，AI 会修改代码并生成新版本。也可以直接写下一条新功能或缺陷。"}</p>
                    {!isHistorical && <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => { setDraftTarget(null); setDraftType("feature"); setDraftSeverity("medium"); setDraftText(""); setComposerOpen(true); }}><Plus size={14} /> 手动新增开发需求</button>}
                  </div>
                ) : (
                  <div className="item-list">
                    {openItems.map((it) => {
                      const meta = TYPE_META[it.type];
                      const idx = pinIndex.get(it.id);
                      const checked = it.status === "open" && selectedIds.has(it.id);
                      return (
                        <div key={it.id} id={`item-card-${it.id}`} className={`item-card ${focusedItemId === it.id ? "focused" : ""} ${it.status === "in_progress" ? "working" : ""}`}>
                          <div className="flex items-start gap-2.5">
                            <button type="button" className={`item-check ${checked ? "on" : ""}`} disabled={it.status !== "open"} onClick={() => toggleSelected(it.id)} aria-label={checked ? "取消选择此工作项" : "选择此工作项"} aria-pressed={checked} title={it.status === "in_progress" ? "正在应用中" : checked ? "已选中，将进入本次迭代" : "点击选中"}>{checked && <Check size={12} strokeWidth={3} />}</button>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                {idx && <span className="pin-index">{idx}</span>}
                                <span className={`ui-pill ${meta.cls}`}>{meta.label}</span>
                                {it.source === "manual" && <span className="ui-pill ui-pill-neutral">手动</span>}
                                {it.source === "qa" && <span className="ui-pill ui-pill-neutral">自检发现</span>}
                                {it.status === "in_progress" && <span className="ui-pill ui-pill-amber"><LoaderCircle size={10} className="ui-spinner" /> 应用中</span>}
                              </div>
                              <div className="item-title">{it.title}</div>
                              {it.description && it.description !== it.title && <p className="item-desc">{it.description}</p>}
                              {it.targetLabel && <div className="item-target"><Crosshair size={11} /><span className="truncate">{it.targetLabel}</span></div>}
                              {it.revisionId && <div className="item-resolved">已在 v{state.revisions.find((r) => r.id === it.revisionId)?.version ?? "?"} 解决</div>}
                            </div>
                            {it.status === "open" && !isHistorical && <button type="button" className="ui-iconbtn !w-7 !h-7 item-del" onClick={() => void deleteItem(it)} aria-label="删除工作项" title="删除"><Trash2 size={13} /></button>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!composerOpen && !isHistorical && openItems.length > 0 && (
                  <button type="button" className="manual-add-btn" onClick={() => { setDraftTarget(null); setDraftType("change"); setDraftSeverity("medium"); setDraftText(""); setComposerOpen(true); setFocusedItemId(null); }}><Plus size={14} /> 手动新增修改 / 缺陷 / 新功能</button>
                )}

                {resolvedItems.length > 0 && (
                  <div className="resolved-wrap">
                    <button type="button" className="resolved-toggle" onClick={() => setShowResolved((v) => !v)}>{showResolved ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<CheckCircle2 size={14} className="text-[var(--green)]" /> 已处理 {resolvedItems.length} 项<span>历史记录</span></button>
                    {showResolved && (
                      <div className="resolved-list">
                        {resolvedItems.slice(0, 20).map((it) => (
                          <div key={it.id} className="resolved-item">
                            {it.status === "closed" ? <CircleDashed size={13} /> : <CheckCircle2 size={13} className="text-[var(--green)]" />}
                            <div className="min-w-0 flex-1"><strong>{it.title}</strong><span>{it.status === "closed" ? "已关闭 · 不进入迭代" : `已在 v${state.revisions.find((r) => r.id === it.revisionId)?.version ?? "?"} 解决`}{it.source === "inline_edit" ? " · 就地编辑" : ""} · {timeAgo(it.updatedAt)}</span></div>
                            {!isHistorical && <button type="button" className="ui-iconbtn !w-7 !h-7 flex-none" onClick={() => void deleteItem(it)} aria-label={`删除工作项：${it.title}`} title="删除工作项"><Trash2 size={13} /></button>}
                          </div>
                        ))}
                        {resolvedItems.length > 20 && <div className="text-[11px] text-muted-2 px-1 py-1">还有 {resolvedItems.length - 20} 条，请在项目工作台查看完整记录。</div>}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="side-foot">
                {isHistorical ? (
                  <button type="button" className="ui-btn ui-btn-dark w-full" onClick={onClearRequestedRevision}><RotateCcw size={15} /> 回到当前版本 v{currentRevision.version} 继续迭代</button>
                ) : (
                  <>
                    <div className="side-foot-info">
                      <span>已选 <strong>{selectedOpenIds.length}</strong> 项可处理意见{openItems.length - selectedOpenIds.length - openItems.filter((i) => i.status === "in_progress").length > 0 ? ` · ${openItems.length - selectedOpenIds.length - openItems.filter((i) => i.status === "in_progress").length} 项保留待处理` : ""}</span>
                      <span className="font-code text-[10px] text-muted-2">NEXT → v{nextVersion}</span>
                    </div>
                    <button type="button" className="ui-btn ui-btn-accent w-full" onClick={() => void startIteration()} disabled={starting || busy || selectedOpenIds.length === 0 || pendingEdits.length > 0 || editSaving}>
                      {starting ? <><LoaderCircle size={16} className="ui-spinner" /> 正在启动迭代构建…</> : <><Sparkles size={16} /> 开始开发迭代，生成 v{nextVersion} <ArrowRight size={15} /></>}
                    </button>
                    <div className="side-foot-note"><Zap size={11} /> {selectedOpenIds.length === 0 && pendingEdits.length === 0 && !starting && !busy ? "先批注、改文字或新增工作项；勾选后即可让 AI 修改代码并生成下一版" : "未选中的意见不会丢失，会继续留在待处理清单中"}</div>
                  </>
                )}
              </div>
            </>
          )}

          {sideTab === "qa" && (
            <div className="side-body qa-panel">
              <div className="qa-hero">
                <div className="qa-score" style={{ "--qa-tone": qaMeta.tone } as CSSProperties}><strong>{qa.score}</strong><span>/ 100</span></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap"><span className={`ui-pill ${qaMeta.cls}`}>{qaMeta.label}</span><span className="font-code text-[10px] text-muted-2">v{viewRevision.version}</span></div>
                  <h3 className="text-[15px] font-extrabold mt-2">自检报告</h3>
                  <p className="text-[11.5px] text-muted leading-[1.7] mt-1">静态检查在构建时完成；运行时检查由真实浏览器中的预览回传，二者合并为最终得分。</p>
                </div>
              </div>
              <div className="qa-stats">
                <div><span>应用大小</span><strong>{qa.stats?.sizeKb ?? "—"} KB</strong></div>
                <div><span>可交互控件</span><strong>{qa.stats?.controls ?? qa.runtime?.metrics.interactive ?? "—"}</strong></div>
                <div><span>首版功能</span><strong>{qa.stats?.features ?? state.features.filter((f) => f.included).length} 项</strong></div>
                <div><span>代码行数</span><strong>{qa.stats?.lines ?? "—"}</strong></div>
              </div>
              <div className="qa-section-title"><span>静态自检</span><small>构建时 · {staticChecks.filter((c) => c.status === "pass").length}/{staticChecks.length} 通过</small></div>
              <div className="qa-checks">
                {staticChecks.map((c) => <QaCheckRow key={c.id} check={c} />)}
              </div>
              <div className="qa-section-title"><span>运行时自检</span><small>{qa.runtime ? `回传于 ${formatTime(qa.runtime.at)}` : "等待预览回传"}</small></div>
              {runtimeChecks.length > 0 ? (
                <div className="qa-checks">{runtimeChecks.map((c) => <QaCheckRow key={c.id} check={c} />)}</div>
              ) : (
                <div className="qa-pending"><LoaderCircle size={15} className="ui-spinner" /> 正在等待浏览器中的预览回传运行时自检结果…</div>
              )}
              {qa.runtime && qa.runtime.errors.length > 0 && (
                <div className="qa-error-detail"><strong>运行时错误</strong>{qa.runtime.errors.map((e, i) => <code key={i}>{e}</code>)}</div>
              )}
              <button type="button" className="ui-btn ui-btn-outline ui-btn-sm w-full mt-3" onClick={retryQa}><RefreshCw size={14} /> 重新运行运行时自检</button>
              <div className="qa-copy-note"><ShieldCheck size={13} /><span>自检结果会随版本保存。若运行时出现错误，可切换到工作台登记缺陷，下一轮迭代修复。</span></div>
            </div>
          )}

          {sideTab === "code" && (
            <div className="side-body code-panel">
              <div className="code-head">
                <div className="min-w-0"><div className="flex items-center gap-2"><FileCode2 size={15} className="text-[var(--accent-deep)]" /><strong className="text-[13px]">完整 HTML 源码</strong><span className="ui-pill ui-pill-neutral">v{viewRevision.version}</span></div><p className="text-[11px] text-muted mt-1.5 leading-relaxed">这里是只读源码视图，可复制或下载 HTML；要继续改代码，请在「批注与修改」里提出需求并开始开发迭代，AI 会改动源码并生成新版本。平台运行时只在预览时注入，不写入源码。</p></div>
              </div>
              <div className="code-actions">
                <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => void copySource()} disabled={!sourceHtml}><Copy size={13} /> 复制源码</button>
                <a className="ui-btn ui-btn-dark ui-btn-sm" href={`/api/revisions/${viewRevision.id}/download`} download><Download size={13} /> 下载 HTML</a>
                <span className="ml-auto font-code text-[10px] text-muted-2">{sourceHtml ? `${sourceLines} 行` : ""}</span>
              </div>
              {sourceLoading && <div className="space-y-2 py-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="ui-shimmer h-4 rounded" style={{ width: `${92 - i * 9}%` }} />)}</div>}
              {sourceError && <div className="qa-pending !text-[var(--red)]"><CircleAlert size={15} /> {sourceError}<button type="button" className="underline ml-2" onClick={() => { setSideTab("qa"); window.setTimeout(() => setSideTab("code"), 40); }}>重试</button></div>}
              {!sourceLoading && !sourceError && sourceHtml && (
                <pre className="source-code" tabIndex={0} aria-label="生成的源码"><code>{sourceHtml.split("\n").map((line, i) => <span className="code-line" key={i}><span className="ln">{i + 1}</span><span className="lc">{line || " "}</span></span>)}</code></pre>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function QaCheckRow({ check }: { check: QAReport["checks"][number] }) {
  return (
    <div className={`qa-check ${check.status}`}>
      <span className="qa-check-icon">{check.status === "pass" ? <CheckCircle2 size={16} /> : check.status === "warn" ? <TriangleAlert size={16} /> : <CircleAlert size={16} />}</span>
      <div className="min-w-0"><strong>{check.label}</strong><p>{check.detail}</p></div>
    </div>
  );
}

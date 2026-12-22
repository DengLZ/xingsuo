"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, RefreshCw, SearchX, Sparkles } from "lucide-react";
import { useToast } from "@/components/providers";
import { BrandMark } from "@/components/Logo";
import { SettingsDialog } from "@/components/SettingsDialog";
import { PublishDialog } from "@/components/PublishDialog";
import { api } from "@/lib/client";
import type { Job, ProjectState, SettingsInfo } from "@/lib/types";
import { PrototypeView } from "./PrototypeView";
import { BuildView } from "./BuildView";
import { DiscoverView } from "./DiscoverView";
import { ProjectRail, type ViewKey } from "./ProjectRail";
import { ShowcaseView } from "./ShowcaseView";
import { WorkbenchView } from "./WorkbenchView";

interface Props {
  projectId: string;
}

export function ProjectWorkspace({ projectId }: Props) {
  const { toast } = useToast();
  const [state, setState] = useState<ProjectState | null>(null);
  const [settings, setSettings] = useState<SettingsInfo | null>(null);
  const [view, setView] = useState<ViewKey>("discover");
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [requestedRevisionId, setRequestedRevisionId] = useState<string | null>(null);
  const returnViewRef = useRef<"showcase" | "workbench">("showcase");
  const initializedRef = useRef(false);
  const jobIdRef = useRef<string | null>(null);
  jobIdRef.current = job?.id ?? null;

  const act = useCallback(
    async (body: Record<string, unknown>): Promise<Record<string, unknown>> => {
      return api<Record<string, unknown>>(`/api/projects/${projectId}/actions`, { method: "POST", body });
    },
    [projectId],
  );

  const fetchState = useCallback(async (): Promise<ProjectState> => {
    const data = await api<{ state: ProjectState }>(`/api/projects/${projectId}`);
    return data.state;
  }, [projectId]);

  const refresh = useCallback(async () => {
    const next = await fetchState();
    setState(next);
  }, [fetchState]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [data, s] = await Promise.all([api<{ state: ProjectState }>(`/api/projects/${projectId}`), api<{ info: SettingsInfo }>("/api/settings")]);
        if (cancelled) return;
        setSettings(s.info);
        const st = data.state;
        setState(st);
        if (!initializedRef.current) {
          initializedRef.current = true;
          if (st.project.stage === "building" && st.activeJob) {
            setJob(st.activeJob);
            setView("building");
          } else if (st.project.stage === "building") {
            // Stale state after a restart: fall back to the latest deliverable.
            setView(st.project.currentRevisionId ? "showcase" : "blueprint");
          } else if (st.project.stage === "showcase" && st.project.currentRevisionId) {
            setView("showcase");
          } else if (st.project.stage === "blueprint") {
            setView("blueprint");
          } else {
            setView("discover");
          }
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "加载项目失败";
        if (/不存在|已被删除/.test(msg)) setNotFound(true);
        else setLoadError(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // Listen for a fallback navigation event from deep child views.
  useEffect(() => {
    const onGoDiscover = () => setView("discover");
    window.addEventListener("morph:go-discover", onGoDiscover);
    return () => window.removeEventListener("morph:go-discover", onGoDiscover);
  }, []);

  // Poll the active build job. The effect intentionally depends only on jobId: reacting to job.status changes
  // would tear down the poller mid-transition (after the backend marks the job done but before UI state catches up).
  const jobId = job?.id;
  useEffect(() => {
    if (!jobId) return;
    let stopped = false;
    let inFlight = false;
    let timer = 0;
    const tick = async () => {
      if (inFlight || stopped) return;
      inFlight = true;
      try {
        const data = await api<{ job: Job }>(`/api/jobs/${jobId}`);
        if (stopped) return;
        const nextJob = data.job;
        if (nextJob.status === "done") {
          const nextState = await fetchState();
          if (stopped) return;
          stopped = true;
          window.clearInterval(timer);
          setState(nextState);
          const cur = nextState.revisions.find((r) => r.id === nextState.project.currentRevisionId);
          const target = nextState.project.currentRevisionId ? (returnViewRef.current === "workbench" ? "workbench" : "showcase") : "showcase";
          setRequestedRevisionId(null);
          setJob(null);
          setView(target);
          toast(`v${cur?.version ?? ""} 已交付${target === "workbench" ? "，可在工作台继续管理版本与工作项" : "，现在可以在预览里体验、批注或直接编辑"}`, "success");
        } else if (nextJob.status === "failed") {
          const nextState = await fetchState();
          if (stopped) return;
          stopped = true;
          window.clearInterval(timer);
          setState(nextState);
          setJob(nextJob);
          toast(nextJob.error || "构建失败，请查看日志后重试", "error");
        } else {
          setJob(nextJob);
        }
      } catch {
        /* transient network error — next tick retries */
      } finally {
        inFlight = false;
      }
    };
    timer = window.setInterval(() => void tick(), 520);
    void tick();
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [jobId, fetchState, toast]);

  const navigate = (next: ViewKey) => {
    if (next === "building" && view !== "building") return;
    if (next !== "showcase") setRequestedRevisionId(null);
    setView(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const approveAndStart = useCallback(async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await act({ type: "approve_plan" });
      const res = await act({ type: "start_build" });
      const newJob = res.job as Job;
      const nextState = await fetchState();
      setState(nextState);
      returnViewRef.current = "showcase";
      setRequestedRevisionId(null);
      setJob(newJob);
      setView("building");
    } catch (err) {
      toast(err instanceof Error ? err.message : "启动构建失败，请重试", "error");
    } finally {
      setActionBusy(false);
    }
  }, [act, actionBusy, fetchState, toast]);

  const startIteration = useCallback(
    async (itemIds: string[], from: "showcase" | "workbench"): Promise<void> => {
      if (actionBusy) return;
      setActionBusy(true);
      try {
        returnViewRef.current = from;
        const res = await act({ type: "start_iteration", itemIds });
        const nextState = await fetchState();
        setState(nextState);
        setRequestedRevisionId(null);
        setJob(res.job as Job);
        setView("building");
      } catch (err) {
        toast(err instanceof Error ? err.message : "启动迭代失败，请重试", "error");
      } finally {
        setActionBusy(false);
      }
    },
    [act, actionBusy, fetchState, toast],
  );

  const exitFailedBuild = () => {
    if (!job) return;
    if (job.kind === "initial") {
      const target = state?.project.currentRevisionId ? "showcase" : "blueprint";
      setJob(null);
      setView(target);
    } else {
      const target = returnViewRef.current;
      setJob(null);
      setView(target);
      setRequestedRevisionId(null);
    }
  };

  useEffect(() => {
    document.title = state ? `${state.project.name} · 形所 MORPH` : "形所 MORPH";
  }, [state]);

  // Every stage change starts at the top of the new view.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [view]);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--paper)]">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <BrandMark size={48} />
            <span className="absolute -right-1.5 -bottom-1.5 w-5 h-5 rounded-full bg-[var(--paper)] grid place-items-center"><LoaderCircle size={18} className="ui-spinner text-[var(--accent)]" /></span>
          </div>
          <div className="text-[13px] font-semibold text-muted">正在打开项目空间…</div>
        </div>
      </div>
    );
  }

  if (notFound || !state) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--paper)] px-5">
        <div className="ui-card p-10 max-w-[460px] text-center">
          <div className="w-16 h-16 rounded-[22px] bg-[var(--accent-soft)] text-[var(--accent-deep)] grid place-items-center mx-auto mb-4">{notFound ? <SearchX size={28} /> : <RefreshCw size={28} />}</div>
          <h1 className="text-[22px] font-extrabold">{notFound ? "找不到这个项目" : "项目加载失败"}</h1>
          <p className="text-[13px] text-muted leading-[1.8] mt-2">{notFound ? "它可能已被删除，或者链接不正确。返回项目列表，重新选择一个想法开始吧。" : loadError ?? "服务暂时不可用，请稍后重试。"}</p>
          <Link href="/" className="ui-btn ui-btn-dark mt-5"><ArrowLeft size={16} /> 返回项目列表</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pw-shell">
      <ProjectRail state={state} view={view} settings={settings} onNavigate={navigate} onOpenSettings={() => setSettingsOpen(true)} />
      <main className="pw-main">
        {view === "discover" && <DiscoverView state={state} act={act} refresh={refresh} onGenerated={() => setView("blueprint")} />}
        {view === "blueprint" && (
          <PrototypeView
            state={state}
            act={act}
            refresh={refresh}
            onApproveAndStart={approveAndStart}
            onBackToShowcase={() => {
              setRequestedRevisionId(null);
              setView(state.project.stage === "building" && state.activeJob ? "building" : state.project.currentRevisionId ? "showcase" : "blueprint");
            }}
            onOpenRequirements={() => setView("discover")}
            building={actionBusy || state.project.stage === "building"}
          />
        )}
        {view === "building" && job && (
          <BuildView
            job={job}
            state={state}
            engineName={settings?.engineName ?? "读取中…"}
            exitLabel={job.kind === "initial" ? "返回方案页重试" : returnViewRef.current === "workbench" ? "返回项目工作台" : "返回交付预览"}
            onExit={exitFailedBuild}
          />
        )}
        {view === "showcase" && (
          <ShowcaseView
            state={state}
            act={act}
            refresh={refresh}
            settings={settings}
            onStartIteration={(ids) => startIteration(ids, "showcase")}
            requestedRevisionId={requestedRevisionId}
            onClearRequestedRevision={() => setRequestedRevisionId(null)}
            busy={actionBusy}
          />
        )}
        {view === "workbench" && (
          <WorkbenchView
            state={state}
            act={act}
            refresh={refresh}
            settings={settings}
            onStartIteration={(ids) => startIteration(ids, "workbench")}
            onOpenRevision={(revId) => {
              setRequestedRevisionId(revId);
              setView("showcase");
            }}
            onOpenCurrent={() => {
              setRequestedRevisionId(null);
              setView("showcase");
            }}
            onOpenPublish={() => setPublishOpen(true)}
            busy={actionBusy}
          />
        )}
      </main>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} onSaved={(info) => { setSettings(info); toast(info.provider === "demo" ? "已切换到演示引擎" : `AI 引擎已切换为 ${info.model}`, "success"); }} />
      {state.project.currentRevisionId && (
        <PublishDialog
          open={publishOpen}
          onClose={() => setPublishOpen(false)}
          projectId={state.project.id}
          projectName={state.project.name}
          currentVersion={state.revisions.find((r) => r.id === state.project.currentRevisionId)?.version ?? 1}
          onChanged={refresh}
        />
      )}
    </div>
  );
}

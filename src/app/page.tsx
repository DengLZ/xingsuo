"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarClock, CheckCircle2, CircleDashed, Clock3, Coffee, FileText,
  FolderOpen, Layers, LayoutGrid, ListTodo, LoaderCircle, NotebookPen, PenTool, Plus, Search, Settings2,
  ShoppingBag, Sparkles, Sprout, Trash2, TriangleAlert, Wallet, Wand2, X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { SettingsDialog } from "@/components/SettingsDialog";
import { useToast } from "@/components/providers";
import { api } from "@/lib/client";
import type { ProjectSummary, SettingsInfo } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

type FilterKey = "all" | "delivered" | "progress" | "samples";

const STAGE_META: Record<string, { label: string; cls: string }> = {
  discover: { label: "需求洞察", cls: "ui-pill-accent" },
  blueprint: { label: "方案确认", cls: "ui-pill-amber" },
  building: { label: "构建中", cls: "ui-pill-dark" },
  showcase: { label: "已交付", cls: "ui-pill-green" },
};

const TEMPLATES: Array<{ title: string; desc: string; prompt: string; icon: ComponentType<{ size?: number; style?: CSSProperties }>; tone: string }> = [
  { title: "独立咖啡店预约", desc: "选服务、选时段、防撞单的到店预约与日程管理。", prompt: "帮我给一家独立咖啡店做一个顾客预约系统：展示手冲体验、双人咖啡品鉴和拉花入门小班；顾客可以选择未来 7 天的可约时段并填写称呼和手机号；店家能在日程里查看预约、改期、完成或取消。", icon: Coffee, tone: "#1E6B52" },
  { title: "个人阅读书房", desc: "整理想读、在读与已读，记录进度、评分与书摘。", prompt: "我想做一个个人阅读书房应用，可以管理想读、在读和已读完的书，记录阅读进度、评分和书摘，还有年度阅读目标和阅读统计，帮我从想读清单里随机挑一本。", icon: BookOpen, tone: "#8A5A36" },
  { title: "温柔习惯打卡", desc: "一键打卡、本周矩阵、连续天数、热力图与周复盘。", prompt: "我想做一个手账风的习惯打卡应用，可以创建习惯、每天一键打卡、查看本周打卡矩阵、连续打卡天数、月度热力图，还能根据真实的打卡数据生成本周复盘卡片。", icon: Sprout, tone: "#D95D39" },
  { title: "个人记账与预算", desc: "快速记账、月度收支、分类预算与趋势图表。", prompt: "我想做一个个人记账与预算应用，可以快速记录收入和支出、按时间查看流水明细，有月度收支总览、分类预算提醒、支出结构图和每日趋势图，数据要保存在本地。", icon: Wallet, tone: "#D99A1B" },
  { title: "客户跟进 CRM", desc: "四阶段销售管道、金额概览与下次跟进提醒。", prompt: "帮我做一个给小型设计工作室用的客户跟进 CRM：按新线索、初次沟通、方案报价、已成交四个阶段用看板管理商机，可以记录联系人、公司、预计金额、负责人、下次跟进日期和备注。", icon: BriefcaseIcon, tone: "#4F5BD5" },
  { title: "小店点单与订单", desc: "商品陈列、购物袋、下单结算与店主订单看板。", prompt: "帮我给一家手作面包小店做一个线上点单应用：可以按分类浏览和搜索面包甜点、加入购物袋、调整数量、填写取餐称呼和备注并下单；店主能在订单看板里推进新订单、制作中和已完成状态。", icon: ShoppingBag, tone: "#B84A32" },
  { title: "荧光灵感笔记墙", desc: "彩色便签卡片、标签、置顶、搜索与随机回顾。", prompt: "我想做一个彩色便签风格的灵感笔记应用，可以新建、编辑、删除笔记，添加多个标签和便签颜色，支持置顶、全文搜索、标签筛选和随机回顾一条旧灵感。", icon: NotebookPen, tone: "#6D5BD0" },
  { title: "团队任务看板", desc: "三列拖拽看板、负责人、优先级与完成率概览。", prompt: "我想做一个给 5 人内容团队使用的任务看板：可以新建、编辑、删除任务，设置负责人、优先级和截止日期，在待处理、进行中、已完成三列之间拖拽推进，并能搜索筛选、查看完成率概览。", icon: ListTodo, tone: "#F25C2A" },
];

function BriefcaseIcon(props: { size?: number; style?: CSSProperties }) {
  return <Layers {...props} />;
}

function ProjectThumbnail({ project }: { project: ProjectSummary }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  const ready = project.stage === "showcase" && !!project.currentRevisionId;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / 1440);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="project-thumb" ref={ref}>
      {ready ? (
        <iframe
          src={`/api/projects/${project.id}/preview?rev=${project.currentRevisionId}`}
          title={`${project.name} 预览`}
          sandbox="allow-scripts"
          tabIndex={-1}
          style={{ transform: `scale(${scale})` }}
        />
      ) : (
        <div className="project-thumb-fallback" style={{ "--card-accent": project.accent } as CSSProperties}>
          {project.stage === "building" ? <LoaderCircle size={36} className="ui-spinner text-[var(--accent)]" /> : project.stage === "blueprint" ? <PenTool size={34} className="text-[var(--accent)]" /> : <CircleDashed size={34} className="text-[var(--accent)]" />}
          <div className="text-center relative z-[1] px-6">
            <div className="font-display italic text-[25px] leading-tight text-ink">{project.stage === "building" ? "正在把想法变成应用" : project.stage === "blueprint" ? "原型与功能清单待确认" : "几个问题，让想法更清晰"}</div>
            <div className="text-[11.5px] text-muted mt-2">{project.stage === "building" ? "工程化构建进行中，稍后即可预览" : project.stage === "blueprint" ? "确认方案后即可开始工程化构建" : "回答完必要问题，AI 将生成原型与功能清单"}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SettingsInfo | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState(0);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [activeNav, setActiveNav] = useState<"projects" | "templates" | "how">("projects");
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [todayLabel, setTodayLabel] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stepTimer = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([api<{ projects: ProjectSummary[] }>("/api/projects"), api<{ info: SettingsInfo }>("/api/settings")]);
      setProjects(p.projects);
      setSettings(s.info);
    } catch (err) {
      toast(err instanceof Error ? err.message : "加载失败", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
    const d = new Date();
    setTodayLabel(d.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" }));
    return () => {
      if (stepTimer.current) window.clearInterval(stepTimer.current);
    };
  }, [load]);

  const isDemo = !settings || settings.provider === "demo";
  const steps = isDemo ? ["理解你的想法…", "拆解任务与依赖…", "识别缺失的必要条件…", "设计澄清问题…"] : ["AI 正在理解需求…", "拆解任务与依赖…", "分析缺失的必要条件…", "设计澄清问题…"];

  const focusComposer = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => textareaRef.current?.focus(), 260);
  };

  const submit = async () => {
    if (submitting) return;
    const value = prompt.trim();
    if (value.length < 4) {
      toast("再多描述一点你的想法吧，比如给谁用、想解决什么问题。", "info");
      textareaRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setSubmitStep(0);
    if (stepTimer.current) window.clearInterval(stepTimer.current);
    stepTimer.current = window.setInterval(() => setSubmitStep((s) => Math.min(steps.length - 1, s + 1)), isDemo ? 900 : 1600);
    try {
      const res = await api<{ projectId: string }>("/api/projects", { method: "POST", body: { prompt: value } });
      if (stepTimer.current) window.clearInterval(stepTimer.current);
      router.push(`/projects/${res.projectId}`);
    } catch (err) {
      if (stepTimer.current) window.clearInterval(stepTimer.current);
      setSubmitting(false);
      toast(err instanceof Error ? err.message : "分析失败，请重试。", "error");
    }
  };

  const useTemplate = (tpl: (typeof TEMPLATES)[number]) => {
    if (submitting) return;
    setPrompt(tpl.prompt);
    focusComposer();
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api(`/api/projects/${deleteTarget.id}`, { method: "DELETE" });
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast(`已删除项目「${deleteTarget.name}」`, "success");
      setDeleteTarget(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : "删除失败", "error");
    } finally {
      setDeleting(false);
    }
  };

  const counts = useMemo(
    () => ({
      all: projects.length,
      delivered: projects.filter((p) => p.stage === "showcase").length,
      progress: projects.filter((p) => p.stage !== "showcase").length,
      samples: projects.filter((p) => p.isSample).length,
    }),
    [projects],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter === "delivered" && p.stage !== "showcase") return false;
      if (filter === "progress" && p.stage === "showcase") return false;
      if (filter === "samples" && !p.isSample) return false;
      if (q && !`${p.name} ${p.prompt}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [projects, filter, query]);

  const scrollTo = (id: "projects" | "templates" | "how") => {
    setActiveNav(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="dash-shell">
      {/* Sidebar */}
      <aside className="dash-side hidden lg:flex fixed inset-y-0 left-0 z-30 w-[252px] flex-col border-r border-line px-5 py-6">
        <div className="px-1"><Logo /></div>
        <button type="button" className="ui-btn ui-btn-dark w-full mt-8 justify-between" onClick={focusComposer}>
          <span className="flex items-center gap-2"><Plus size={16} /> 新建应用</span>
          <span className="font-code text-[10px] font-normal text-white/40">NEW</span>
        </button>
        <div className="mt-8 px-2 text-[10px] font-code tracking-[0.16em] text-muted-2">工作区</div>
        <nav className="mt-3 flex flex-col gap-1.5" aria-label="工作区导航">
          <button type="button" className={`dash-nav-item ${activeNav === "projects" ? "active" : ""}`} onClick={() => scrollTo("projects")}>
            <LayoutGrid size={17} /> 我的项目 <span className="count">{projects.length}</span>
          </button>
          <button type="button" className={`dash-nav-item ${activeNav === "templates" ? "active" : ""}`} onClick={() => scrollTo("templates")}>
            <Wand2 size={17} /> 灵感模板
          </button>
          <button type="button" className={`dash-nav-item ${activeNav === "how" ? "active" : ""}`} onClick={() => scrollTo("how")}>
            <Layers size={17} /> 工作流程
          </button>
        </nav>

        <div className="mt-8 px-2 text-[10px] font-code tracking-[0.16em] text-muted-2">最近编辑</div>
        <div className="mt-3 flex flex-col gap-0.5 overflow-y-auto">
          {projects.slice(0, 4).map((p) => (
            <button key={p.id} type="button" onClick={() => router.push(`/projects/${p.id}`)} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-ink/[0.05] transition-colors group">
              <span className="w-1.5 h-1.5 rounded-full flex-none" style={{ background: p.accent }} />
              <span className="flex-1 min-w-0">
                <span className="block text-[12.5px] font-semibold truncate">{p.name}</span>
                <span className="block text-[10.5px] text-muted mt-0.5">{STAGE_META[p.stage]?.label} · {timeAgo(p.updatedAt)}</span>
              </span>
              <ArrowUpRight size={13} className="text-muted-2 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          ))}
          {!loading && projects.length === 0 && <div className="px-2.5 text-[11.5px] text-muted leading-relaxed">还没有项目。写下第一个想法，我会陪你把它做成应用。</div>}
          {loading && <div className="space-y-2 px-2.5">{[0, 1, 2].map((i) => <div key={i} className="ui-shimmer h-9 rounded-xl" />)}</div>}
        </div>

        <div className="mt-auto pt-6">
          <div className="engine-mini">
            <span className={`engine-dot ${isDemo ? "demo" : ""}`} />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] text-muted font-code tracking-wider">当前引擎</div>
              <div className="text-[12px] font-semibold truncate mt-0.5">{settings?.engineName ?? "读取中…"}</div>
            </div>
            <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm !px-2.5" onClick={() => setSettingsOpen(true)} aria-label="更换 AI 引擎"><Settings2 size={15} /></button>
          </div>
          <div className="mt-4 px-2 text-[10.5px] text-muted-2 leading-relaxed">先把问题问对，再把产品做出来。<br />MORPH Studio · v1.0</div>
        </div>
      </aside>

      {/* Mobile topbar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-5 h-16 bg-[var(--paper)]/85 backdrop-blur-xl border-b border-line">
        <Logo />
        <div className="flex items-center gap-1.5">
          <button type="button" className="ui-btn ui-btn-soft ui-btn-sm" onClick={() => setSettingsOpen(true)}><Sparkles size={14} /> {isDemo ? "演示引擎" : "AI 已连接"}</button>
          <button type="button" className="ui-btn ui-btn-dark ui-btn-sm" onClick={focusComposer}><Plus size={14} /> 新建</button>
        </div>
      </header>

      <div className="lg:ml-[252px]">
        <main className="mx-auto w-full max-w-[1240px] px-5 sm:px-8 xl:px-11 pb-20 pt-6 lg:pt-8">
          {/* top utilities */}
          <div className="flex items-center justify-between gap-3 mb-6">
            <div className="hidden lg:flex items-center gap-2 text-[12px] text-muted">
              <span className="ui-kicker"><span className="ui-kicker-dot" /> AI PRODUCT STUDIO</span>
              <span className="text-muted-2">/</span>
              <span suppressHydrationWarning>{todayLabel || "今天"}</span>
            </div>
            <button type="button" className="hidden lg:inline-flex items-center gap-2 text-[12px] font-semibold text-muted hover:text-ink transition-colors" onClick={() => setSettingsOpen(true)}>
              <span className={`engine-dot ${isDemo ? "demo" : ""}`} />
              {isDemo ? "演示引擎 · 免配置体验" : settings?.engineName}
              <span className="text-muted-2 font-normal">切换</span>
            </button>
          </div>

          {/* Hero */}
          <section className="flex items-center justify-between gap-8 pt-1">
            <div className="max-w-[820px]">
              <h1 className="dash-hero-title ui-fade-up">
                别只停留在想法，
                <br />
                把它做成 <span className="hero-underline">能用的应用</span>。
              </h1>
              <p className="mt-5 text-[14.5px] sm:text-[15.5px] leading-[1.85] text-muted max-w-[650px] ui-fade-up" style={{ animationDelay: "80ms" }}>
                说出你想做的事。形所会先拆解任务、追问必要条件，再和你确认原型与功能清单；确认后才开始工程化构建、自检并交付——不满意，直接在预览里批注或编辑，持续迭代成真正好用的产品。
              </p>
            </div>
            <div className="hero-orb hidden xl:block" aria-hidden="true">
              <div className="hero-orb-ring" />
              <div className="hero-orb-core"><Sparkles size={58} strokeWidth={1.5} /></div>
              <div className="hero-orb-chip" style={{ right: -18, top: 14 }}><CheckCircle2 size={13} className="text-[var(--green)]" /> 先澄清，再动手</div>
              <div className="hero-orb-chip" style={{ left: -34, bottom: 22, animationDelay: "1.4s" }}><PenTool size={13} className="text-[var(--accent)]" /> 可预览 · 可批注 · 可迭代</div>
            </div>
          </section>

          {/* Composer */}
          <section className="mt-7 relative ui-fade-up" style={{ animationDelay: "130ms" }}>
            <div className="composer-card p-5 sm:p-6">
              <div className="flex items-center justify-between mb-1 px-1">
                <div className="flex items-center gap-2 text-[12px] text-muted">
                  <span className="w-7 h-7 rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-deep)] grid place-items-center"><Sparkles size={15} /></span>
                  <span>描述你的产品想法，越具体越好</span>
                </div>
                <span className="font-code text-[10.5px] text-muted-2">{prompt.length} / 3000</span>
              </div>
              <textarea
                ref={textareaRef}
                className="composer-textarea mt-2 px-1"
                placeholder="比如：帮我给一家独立咖啡店做一个顾客预约系统，顾客可以选择手冲体验和到店时段，店家能在日程里查看、改期和取消……"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value.slice(0, 3000))}
                disabled={submitting}
                maxLength={3000}
                aria-label="描述你希望生成的应用"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void submit();
                  }
                }}
              />
              {submitting && (
                <div className="mx-1 mb-4 flex items-center gap-3 rounded-2xl bg-[var(--accent-faint)] border border-[rgba(255,90,43,.18)] px-4 py-3">
                  <span className="relative flex w-6 h-6 items-center justify-center flex-none">
                    <span className="absolute inset-0 rounded-full border-2 border-[var(--accent-soft)]" />
                    <LoaderCircle size={22} className="ui-spinner text-[var(--accent)]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--accent-deep)]">{steps[submitStep]}</div>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {steps.map((_, i) => <span key={i} className="h-1 rounded-full transition-all duration-500" style={{ width: i <= submitStep ? 30 : 14, background: i <= submitStep ? "var(--accent)" : "rgba(255,90,43,.18)" }} />)}
                      <span className="text-[10.5px] text-muted ml-1.5">通常在数秒内完成，请稍候</span>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                <div className="flex items-center gap-2 text-[11.5px] text-muted-2">
                  <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-ink/[0.045] px-2 py-1 font-code text-[10px]">Enter 发送</span>
                  <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-ink/[0.045] px-2 py-1 font-code text-[10px]">Shift + Enter 换行</span>
                  <button type="button" className="inline-flex items-center gap-1.5 hover:text-ink transition-colors sm:ml-1" onClick={() => setSettingsOpen(true)}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isDemo ? "bg-[var(--amber)]" : "bg-[var(--green)]"}`} />
                    {isDemo ? "演示引擎 · 零配置体验" : settings?.engineName}
                  </button>
                </div>
                <button type="button" className="ui-btn ui-btn-accent ui-btn-xl" onClick={() => void submit()} disabled={submitting || prompt.trim().length === 0}>
                  {submitting ? <><LoaderCircle size={18} className="ui-spinner" /> AI 正在分析…</> : <><Sparkles size={17} /> 开始分析需求 <ArrowRight size={17} /></>}
                </button>
              </div>
            </div>

            {/* Suggestions */}
            <div className="mt-4 flex items-start gap-3">
              <span className="hidden sm:flex items-center gap-1.5 text-[11.5px] text-muted-2 pt-2 whitespace-nowrap flex-none"><Wand2 size={13} /> 没想好？试试</span>
              <div className="flex items-center gap-2 flex-wrap">
                {TEMPLATES.slice(0, 6).map((tpl) => (
                  <button key={tpl.title} type="button" className="suggestion-chip" onClick={() => useTemplate(tpl)} disabled={submitting}>
                    <tpl.icon size={13} style={{ color: tpl.tone }} /> {tpl.title}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Flow strip */}
          <section id="how" className="mt-10 scroll-mt-8">
            <div className="flex items-end justify-between gap-4 mb-3 px-1">
              <div>
                <div className="ui-kicker"><span className="ui-kicker-dot" /> HOW IT WORKS</div>
                <h2 className="text-[19px] font-extrabold tracking-[-0.02em] mt-1.5">不是一句话甩给你一个页面，而是一条完整的交付链路</h2>
              </div>
              <span className="hidden md:inline text-[11.5px] text-muted whitespace-nowrap">每一步都有产出、有确认、有记录</span>
            </div>
            <div className="flow-strip">
              {[
                { n: "01", title: "需求 · 功能与专家评审", desc: "问答和沟通形成完整的可编辑功能需求清单；从专业视角辩证：是否合理、能不能换更轻的方案。" },
                { n: "02", title: "原型 · 色调与布局", desc: "专注前端：改色板、字体气质、布局与线框；可手动调整或让 AI 按意见改，保存后才生成应用。" },
                { n: "03", title: "交付预览 · 全屏实操", desc: "点「全屏」像真实用户一样操作；演示数据是假的，但核心功能都能完整体验，并可直接批注/改文字。" },
                { n: "04", title: "工作台 · 版本迭代", desc: "生成与自检在后台自动完成，不再占用独立页面；修改、缺陷、新功能与历史版本统一在这里管理。" },
              ].map((s) => (
                <div className="flow-step" key={s.n}>
                  <span className="flow-step-num">{s.n}</span>
                  <div><strong>{s.title}</strong><span>{s.desc}</span></div>
                </div>
              ))}
            </div>
          </section>

          {/* Projects */}
          <section id="projects" className="mt-12 scroll-mt-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
              <div>
                <div className="ui-kicker"><span className="ui-kicker-dot" /> YOUR PROJECTS</div>
                <h2 className="text-[24px] font-extrabold tracking-[-0.03em] mt-1.5 flex items-center gap-2.5">最近的项目 <span className="text-[12px] font-code font-medium text-muted bg-ink/[0.055] rounded-full px-2.5 py-1">{projects.length}</span></h2>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {([
                  ["all", "全部", counts.all],
                  ["delivered", "已交付", counts.delivered],
                  ["progress", "进行中", counts.progress],
                  ["samples", "示例", counts.samples],
                ] as Array<[FilterKey, string, number]>).map(([key, label, n]) => (
                  <button key={key} type="button" className={`suggestion-chip !py-1.5 !px-3.5 ${filter === key ? "!bg-[var(--ink)] !text-[#fbf9f4] !border-[var(--ink)]" : ""}`} onClick={() => setFilter(key)}>
                    {label}<span className={`font-code text-[10px] ${filter === key ? "text-white/55" : "text-muted-2"}`}>{n}</span>
                  </button>
                ))}
                <div className="relative hidden sm:block ml-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-2" />
                  <input className="h-9 w-[168px] rounded-full border border-line bg-[var(--cream)] pl-8 pr-7 text-[12px] outline-none focus:border-[var(--accent)] transition-colors placeholder:text-muted-2" placeholder="搜索项目…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="搜索项目" />
                  {query && <button type="button" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-2 hover:text-ink" onClick={() => setQuery("")} aria-label="清空搜索"><X size={12} /></button>}
                </div>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">{[0, 1, 2].map((i) => <div key={i} className="ui-card overflow-hidden"><div className="ui-shimmer aspect-[16/10]" /><div className="p-5 space-y-3"><div className="ui-shimmer h-5 w-2/3 rounded-lg" /><div className="ui-shimmer h-4 w-full rounded-lg" /><div className="ui-shimmer h-4 w-4/5 rounded-lg" /></div></div>)}</div>
            ) : filtered.length === 0 ? (
              <div className="ui-card p-10 sm:p-14 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-[22px] bg-[var(--accent-soft)] text-[var(--accent-deep)] grid place-items-center mb-4"><FolderOpen size={28} /></div>
                <h3 className="text-[18px] font-bold">{projects.length === 0 ? "还没有项目，从第一个想法开始" : "没有符合条件的项目"}</h3>
                <p className="text-[13px] text-muted mt-2 leading-relaxed max-w-[380px]">{projects.length === 0 ? "在上面的输入框里描述你想做的应用，或者从灵感模板里挑一个，几秒钟就能看到任务拆解与澄清问题。" : "试试切换筛选条件或清空搜索关键词。"}</p>
                <button type="button" className="ui-btn ui-btn-accent mt-5" onClick={projects.length === 0 ? focusComposer : () => { setFilter("all"); setQuery(""); }}>{projects.length === 0 ? <><Plus size={16} /> 写下第一个想法</> : "查看全部项目"}</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filtered.map((p, i) => {
                  const stage = STAGE_META[p.stage] ?? STAGE_META.discover;
                  return (
                    <article key={p.id} className="project-card" style={{ animationDelay: `${Math.min(i * 55, 280)}ms` }} onClick={() => router.push(`/projects/${p.id}`)} role="link" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") router.push(`/projects/${p.id}`); }} aria-label={`打开项目 ${p.name}`}>
                      <ProjectThumbnail project={p} />
                      <button type="button" className="project-delete" aria-label={`删除项目 ${p.name}`} title="删除项目" onClick={(e) => { e.stopPropagation(); setDeleteTarget(p); }} onKeyDown={(e) => e.stopPropagation()}><Trash2 size={15} /></button>
                      <div className="project-card-body">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-[17.5px] font-extrabold tracking-[-0.02em] truncate">{p.name}</h3>
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                              {p.isSample && <span className="ui-pill ui-pill-neutral"><Sparkles size={11} /> 示例</span>}
                              <span className={`ui-pill ${stage.cls}`}>{p.stage === "building" && <LoaderCircle size={11} className="ui-spinner" />}{stage.label}</span>
                              {p.version !== null && <span className="font-code text-[10.5px] text-muted">v{p.version}{p.revisionCount > 1 ? ` · ${p.revisionCount} 个版本` : ""}</span>}
                            </div>
                          </div>
                          <span className="w-9 h-9 rounded-full bg-ink/[0.055] text-ink grid place-items-center flex-none transition-all group-hover:bg-[var(--ink)]"><ArrowUpRight size={17} /></span>
                        </div>
                        <p className="text-[12.5px] leading-[1.7] text-muted line-clamp-2 min-h-[42px]">{p.prompt}</p>
                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-dashed border-line">
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted"><Clock3 size={12} /> {timeAgo(p.updatedAt)}更新</span>
                          <span className="flex items-center gap-2">
                            {p.openItems > 0 && <span className="ui-pill ui-pill-amber">{p.openItems} 项待处理</span>}
                            {p.openItems === 0 && p.stage === "showcase" && p.qaScore !== null && <span className="ui-pill ui-pill-green"><CheckCircle2 size={11} /> 自检 {p.qaScore} 分</span>}
                            {p.stage !== "showcase" && <span className="text-[11.5px] font-semibold text-[var(--accent-deep)] inline-flex items-center gap-1">继续推进 <ArrowRight size={13} /></span>}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Templates */}
          <section id="templates" className="mt-14 scroll-mt-6">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <div className="ui-kicker"><span className="ui-kicker-dot" /> STARTING POINTS</div>
                <h2 className="text-[24px] font-extrabold tracking-[-0.03em] mt-1.5">从一个灵感模板开始</h2>
                <p className="text-[13px] text-muted mt-1.5">点击任意模板会把它填入输入框，你仍然可以修改成自己的需求，再交给 AI 分析与澄清。</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {TEMPLATES.map((tpl) => (
                <button key={tpl.title} type="button" className="template-card" onClick={() => useTemplate(tpl)} disabled={submitting}>
                  <span className="tpl-icon" style={{ background: `${tpl.tone}16`, color: tpl.tone }}><tpl.icon size={19} /></span>
                  <strong>{tpl.title}</strong>
                  <p>{tpl.desc}</p>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--accent-deep)]">用这个灵感 <ArrowRight size={13} /></span>
                </button>
              ))}
            </div>
          </section>

          <footer className="mt-16 pt-6 border-t border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11.5px] text-muted-2">
            <span className="inline-flex items-center gap-2"><span className="w-5 h-5 rounded-md bg-[var(--accent)] text-white grid place-items-center"><Sparkles size={11} /></span> 形所 MORPH · 把想法，养成一个真正能用的产品。</span>
            <span className="flex items-center gap-4"><span>需求 → 原型 → 交付预览 → 工作台</span><button type="button" className="hover:text-ink transition-colors inline-flex items-center gap-1" onClick={() => setSettingsOpen(true)}><Settings2 size={12} /> AI 引擎设置</button></span>
          </footer>
        </main>
      </div>

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="ui-overlay" onMouseDown={(e) => e.target === e.currentTarget && !deleting && setDeleteTarget(null)} role="presentation">
          <div className="ui-modal ui-modal-sm p-7" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <div className="w-12 h-12 rounded-2xl bg-[var(--red-soft)] text-[var(--red)] grid place-items-center mb-4"><TriangleAlert size={22} /></div>
            <h3 id="delete-title" className="text-[20px] font-extrabold tracking-[-0.02em]">删除项目「{deleteTarget.name}」？</h3>
            <p className="text-[13px] text-muted leading-[1.8] mt-2">项目里的需求分析、原型方案、所有版本、生成的应用数据和批注工作项都会一并删除，且无法恢复。{deleteTarget.isSample ? "这是一个示例项目，删除后不会自动重新生成。" : ""}</p>
            <div className="flex justify-end gap-2 mt-6">
              <button type="button" className="ui-btn ui-btn-ghost" onClick={() => setDeleteTarget(null)} disabled={deleting}>先保留</button>
              <button type="button" className="ui-btn ui-btn-danger" onClick={() => void confirmDelete()} disabled={deleting}>{deleting ? <><LoaderCircle size={15} className="ui-spinner" /> 删除中…</> : <><Trash2 size={15} /> 确认删除</>}</button>
            </div>
          </div>
        </div>
      )}

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} onSaved={(info) => setSettings(info)} />
    </div>
  );
}

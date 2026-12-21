"use client";

import Link from "next/link";
import {
  ArrowLeft, Check, CircleDashed, Hammer, LayoutDashboard, LockKeyhole, MonitorPlay, PenTool, ScanSearch, Settings2, Sparkles,
} from "lucide-react";
import { BrandMark } from "@/components/Logo";
import type { ProjectState, SettingsInfo } from "@/lib/types";

export type ViewKey = "discover" | "blueprint" | "building" | "showcase" | "workbench";

interface Props {
  state: ProjectState;
  view: ViewKey;
  settings: SettingsInfo | null;
  onNavigate: (view: ViewKey) => void;
  onOpenSettings: () => void;
}

interface FlowItem {
  key: ViewKey;
  step: string;
  label: string;
  sub: string;
  icon: typeof ScanSearch;
  unlocked: boolean;
  done: boolean;
  locked: boolean;
}

export function ProjectRail({ state, view, settings, onNavigate, onOpenSettings }: Props) {
  const { project } = state;
  const stage = project.stage;
  const hasBlueprint = !!project.blueprint || stage !== "discover";
  const hasRevision = !!project.currentRevisionId;
  const isDemo = !settings || settings.provider === "demo";

  const flow: FlowItem[] = [
    { key: "discover", step: "01", label: "需求洞察", sub: "拆解 · 必要条件 · 澄清", icon: ScanSearch, unlocked: true, done: stage !== "discover", locked: false },
    { key: "blueprint", step: "02", label: "原型方案", sub: "原型 · 功能清单确认", icon: PenTool, unlocked: hasBlueprint, done: !!project.planApprovedAt && (stage === "building" || stage === "showcase"), locked: !hasBlueprint },
    { key: "building", step: "03", label: "构建自检", sub: "工程化实施与验证", icon: Hammer, unlocked: view === "building", done: hasRevision, locked: !hasRevision && view !== "building" },
    { key: "showcase", step: "04", label: "交付预览", sub: "预览 · 批注 · 直接编辑", icon: MonitorPlay, unlocked: hasRevision, done: stage === "showcase" && hasRevision, locked: !hasRevision },
  ];

  const workbenchUnlocked = hasBlueprint || state.items.length > 0 || state.revisions.length > 0;
  const projectIcon = project.icon === "Handshake" ? "🤝" : null;

  const renderFlowButton = (item: FlowItem, mobile = false) => {
    const Icon = item.icon;
    const active = view === item.key;
    const canClick = item.key === "discover" || item.key === "showcase" || item.key === "blueprint" ? item.unlocked : item.key === "workbench" ? workbenchUnlocked : false;
    if (mobile) {
      return (
        <button key={item.key} type="button" className={`pw-mobile-tab ${active ? "active" : ""}`} disabled={!item.unlocked || item.key === "building"} onClick={() => canClick && onNavigate(item.key)}>
          {item.done && !active ? <Check size={12} /> : item.locked ? <LockKeyhole size={11} /> : <Icon size={13} />}
          <span>{item.label}</span>
        </button>
      );
    }
    return (
      <button
        key={item.key}
        type="button"
        className={`rail-step ${active ? "active" : ""} ${item.done ? "done" : ""} ${item.locked ? "locked" : ""}`}
        disabled={!canClick}
        onClick={() => canClick && onNavigate(item.key)}
        title={item.locked ? (item.key === "building" ? "开始构建后进入构建现场" : item.key === "showcase" ? "完成首次构建后可预览" : item.key === "blueprint" ? "先完成需求澄清并生成方案" : undefined) : undefined}
      >
        <span className="rail-step-rail">
          <span className="rail-step-dot">{active ? <Icon size={15} /> : item.done && item.key !== "building" ? <Check size={14} strokeWidth={2.8} /> : item.locked ? <LockKeyhole size={12} /> : item.key === "building" && hasRevision ? <Check size={14} strokeWidth={2.8} /> : <span>{item.step}</span>}</span>
          {item.key !== "showcase" && <span className="rail-step-line" />}
        </span>
        <span className="rail-step-text">
          <strong>{item.label}{active && <i />}</strong>
          <small>{item.sub}</small>
        </span>
      </button>
    );
  };

  return (
    <>
      <aside className="pw-rail hidden lg:flex">
        <div className="flex items-center justify-between px-1">
          <Link href="/" className="inline-flex items-center gap-2.5 text-[#FAF6EE]" aria-label="返回形所首页">
            <BrandMark size={34} />
            <span className="flex flex-col leading-none"><span className="font-extrabold text-[16px] tracking-[0.02em]">形所</span><span className="font-code text-[7.5px] tracking-[0.22em] text-white/40 mt-1">MORPH STUDIO</span></span>
          </Link>
          <Link href="/" className="rail-iconbtn" title="返回项目列表" aria-label="返回项目列表"><ArrowLeft size={16} /></Link>
        </div>

        <div className="rail-project">
          <div className="rail-project-top">
            <span className="rail-project-mark" style={{ background: project.accent }}>{projectIcon ?? <Sparkles size={17} />}</span>
            <div className="min-w-0">
              <h2 title={project.name}>{project.name}</h2>
              <span>{isDemo ? "演示引擎" : settings?.model ?? "AI 引擎"} · {project.isSample ? "示例项目" : "我的项目"}</span>
            </div>
          </div>
          <p className="rail-project-prompt" title={project.prompt}>{project.prompt}</p>
        </div>

        <div className="rail-label">交付流程</div>
        <nav className="rail-flow" aria-label="项目交付流程">
          {flow.map((item) => renderFlowButton(item))}
        </nav>

        <div className="rail-divider" />
        <div className="rail-label">项目管理</div>
        <button type="button" className={`rail-workbench ${view === "workbench" ? "active" : ""}`} disabled={!workbenchUnlocked} onClick={() => workbenchUnlocked && onNavigate("workbench")} title={!workbenchUnlocked ? "完成或开始需求方案后解锁" : undefined}>
          <span className="rail-workbench-icon"><LayoutDashboard size={17} /></span>
          <span className="min-w-0 flex-1 text-left"><strong>项目工作台</strong><small>工作项 · 版本 · 自检 · 动态</small></span>
          {state.items.filter((i) => i.status === "open" || i.status === "in_progress").length > 0 && <span className="rail-badge">{state.items.filter((i) => i.status === "open" || i.status === "in_progress").length}</span>}
          {!workbenchUnlocked && <LockKeyhole size={12} className="opacity-40" />}
        </button>

        <div className="rail-foot">
          <button type="button" className="rail-engine" onClick={onOpenSettings}>
            <span className={`engine-dot ${isDemo ? "demo" : ""}`} />
            <span className="min-w-0 flex-1 text-left"><em>当前引擎</em><strong>{settings?.engineName ?? "读取中…"}</strong></span>
            <Settings2 size={15} className="opacity-55" />
          </button>
          <div className="rail-footnote">先把问题问对，再把产品做出来。<span>v1.0 · 数据自动保存</span></div>
        </div>
      </aside>

      <header className="pw-mobilebar lg:hidden">
        <div className="pw-mobilebar-top">
          <Link href="/" className="inline-flex items-center gap-2 text-[#FAF6EE]" aria-label="返回项目列表"><ArrowLeft size={17} /><BrandMark size={27} /><span className="font-bold text-[14.5px] truncate max-w-[170px]">{project.name}</span></Link>
          <button type="button" className="rail-iconbtn" onClick={onOpenSettings} aria-label="AI 引擎设置"><Settings2 size={16} /></button>
        </div>
        <div className="pw-mobilebar-tabs">
          {flow.map((item) => renderFlowButton(item, true))}
          <button type="button" className={`pw-mobile-tab ${view === "workbench" ? "active" : ""}`} disabled={!workbenchUnlocked} onClick={() => workbenchUnlocked && onNavigate("workbench")}><LayoutDashboard size={13} /><span>工作台</span></button>
        </div>
      </header>
    </>
  );
}

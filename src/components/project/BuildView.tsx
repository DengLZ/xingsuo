"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  AlertTriangle, ArrowLeft, Check, CheckCircle2, CircleDashed, Clock3, Code2, FileCode2, Layers,
  LoaderCircle, RotateCcw, ScanLine, ShieldCheck, Sparkles, TerminalSquare, Workflow,
} from "lucide-react";
import type { BuildEvent, Job, ProjectState } from "@/lib/types";
import { formatTime } from "@/lib/utils";

interface Props {
  job: Job;
  state: ProjectState;
  engineName: string;
  exitLabel: string;
  onExit: () => void;
}

const LOG_ICON: Record<BuildEvent["level"], string> = { info: "·", success: "✓", warn: "!", error: "✕", step: "▸" };

export function BuildView({ job, state, engineName, exitLabel, onExit }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const failed = job.status === "failed";
  const done = job.status === "done";
  const running = job.status === "running" || job.status === "queued";
  const revision = state.revisions.find((r) => r.id === job.revisionId);
  const version = revision?.version ?? state.revisions.reduce((m, r) => Math.max(m, r.version), 0) + (revision ? 0 : 1);
  const included = state.features.filter((f) => f.included).length;
  const progress = done ? 100 : Math.max(0, Math.min(99, job.progress));

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [job.events.length]);

  const steps = useMemo(() => {
    const p = job.progress;
    const defs = [
      { title: "读取方案与上下文", desc: "锁定已确认的原型蓝图与功能清单", at: 16 },
      { title: job.kind === "initial" ? "生成界面与交互代码" : "解析意见并增量修改", desc: "编写真实可用的 HTML / CSS / JS", at: job.kind === "initial" ? 72 : 76 },
      { title: "接入持久化并执行自检", desc: "静态结构检查 + 浏览器运行时验证", at: 94 },
      { title: "写入版本记录并交付", desc: "生成可预览、可回滚、可导出的版本", at: 100 },
    ];
    return defs.map((d, i) => {
      const prevAt = i === 0 ? 0 : defs[i - 1].at;
      const status: "done" | "active" | "pending" = p >= d.at || done ? "done" : p >= prevAt && running ? "active" : p >= prevAt && failed ? "active" : "pending";
      return { ...d, status };
    });
  }, [job.progress, job.kind, done, running, failed]);

  const kindLabel = job.kind === "initial" ? "首次工程化构建" : "增量迭代构建";
  const circ = 2 * Math.PI * 62;
  const dash = (progress / 100) * circ;

  return (
    <div className="pw-view build-view">
      <header className="pw-head">
        <div className="pw-head-main">
          <div className="ui-kicker"><span className="ui-kicker-dot" /> 03 / 工程化构建 · BUILD &amp; SELF-CHECK</div>
          <h1>{failed ? <>这次构建<em className="font-display italic">没有完成。</em></> : done ? <>版本已<em className="font-display italic">准备就绪。</em></> : <>正在把方案，<em className="font-display italic">变成应用。</em></>}</h1>
          <p>需求澄清与方案确认已经完成，现在按工程化方式实施：先拆解实现任务，再编写界面与真实交互、接入数据持久化，最后执行静态与运行时自检并写入版本记录。整个过程实时记录在构建日志里。</p>
        </div>
        <div className="pw-head-side hidden xl:flex">
          <div className="pw-head-stat"><span>构建引擎</span><strong className="!text-[12px] max-w-[180px] truncate">{engineName}</strong></div>
          <div className="pw-head-stat"><span>目标版本</span><strong>v{version}</strong></div>
        </div>
      </header>

      <div className="build-grid">
        <div className="build-main">
          <section className={`build-status-card ${failed ? "failed" : done ? "done" : "running"}`}>
            <div className="build-ring">
              <svg viewBox="0 0 148 148" aria-hidden="true">
                <circle cx="74" cy="74" r="62" fill="none" stroke="var(--paper-deep)" strokeWidth="10" />
                <circle cx="74" cy="74" r="62" fill="none" stroke={failed ? "var(--red)" : done ? "var(--green)" : "var(--accent)"} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${dash} ${circ}`} transform="rotate(-90 74 74)" style={{ transition: "stroke-dasharray .6s cubic-bezier(.2,.8,.2,1)" }} />
              </svg>
              <div className="build-ring-center">
                {failed ? <AlertTriangle size={30} className="text-[var(--red)]" /> : done ? <Check size={34} strokeWidth={2.6} className="text-[var(--green)]" /> : <><strong>{progress}<small>%</small></strong><span>构建进度</span></>}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`ui-pill ${failed ? "ui-pill-red" : done ? "ui-pill-green" : "ui-pill-accent"}`}>{failed ? <AlertTriangle size={11} /> : done ? <CheckCircle2 size={11} /> : <LoaderCircle size={11} className="ui-spinner" />} {failed ? "构建失败" : done ? "交付完成" : job.status === "queued" ? "等待调度" : "正在构建"}</span>
                <span className="font-code text-[10.5px] text-muted-2">{kindLabel} · v{version}</span>
              </div>
              <h2>{failed ? "构建中断，别担心，已完成的步骤都保留着。" : done ? "新版本已写入项目空间，即将进入预览。" : job.step || "正在准备构建环境…"}</h2>
              <p>{failed ? "请查看下方日志中的错误原因。修复配置或调整输入后可以重试；工作项与已有版本都不会丢失。" : done ? "版本记录、自检报告与预览入口均已创建，正在为你打开交付预览。" : "AI 正在生成完整应用并逐项验证。通常只需数秒；接入真实模型时可能需要 20–90 秒，请保持页面打开。"}</p>
              {!failed && (
                <div className="build-progress-track"><span style={{ width: `${progress}%` }} className={done ? "done" : ""} /></div>
              )}
              {failed && job.error && <div className="build-error-box"><AlertTriangle size={15} className="flex-none mt-0.5" /><div><strong>错误信息</strong><p>{job.error}</p></div></div>}
            </div>
          </section>

          <section className="build-console">
            <div className="console-head">
              <div className="flex items-center gap-2.5">
                <span className="flex gap-1.5"><i className="w-2.5 h-2.5 rounded-full bg-[#ff6058]" /><i className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" /><i className="w-2.5 h-2.5 rounded-full bg-[#28c840]" /></span>
                <span className="font-code text-[11px] text-white/50">build.log — v{version} · {job.kind}</span>
              </div>
              <span className={`console-live ${failed ? "failed" : done ? "done" : ""}`}><i />{failed ? "FAILED" : done ? "DONE" : "LIVE"}</span>
            </div>
            <div className="console-body" ref={scrollRef}>
              {job.events.length === 0 && (
                <div className="console-line info"><span className="ct">--:--:--</span><span className="ci">·</span><span className="cm">构建任务已排队，等待执行器调度…</span></div>
              )}
              {job.events.map((ev, i) => (
                <div className={`console-line ${ev.level}`} key={`${ev.at}-${i}`}>
                  <span className="ct">{formatTime(ev.at)}</span>
                  <span className="ci">{LOG_ICON[ev.level] ?? "·"}</span>
                  <span className="cm">{ev.text}</span>
                </div>
              ))}
              {running && <div className="console-cursor"><span /><span /><span /></div>}
            </div>
            <div className="console-foot">
              <span><span className="w-1.5 h-1.5 rounded-full bg-white/35" /> {job.events.length} 条日志</span>
              <span>项目：{state.project.name}</span>
              {failed && <button type="button" className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 text-[11.5px] font-semibold transition-colors" onClick={onExit}><RotateCcw size={13} /> {exitLabel}</button>}
            </div>
          </section>
        </div>

        <aside className="build-aside">
          <section className="plan-card build-pipeline-card">
            <div className="plan-card-head !mb-4">
              <div><h2>工程化实施步骤</h2><p>每一步的进度都会记录下来，刷新页面也不会丢失任务状态。</p></div>
            </div>
            <div className="build-steps">
              {steps.map((s, i) => (
                <div className={`build-step ${s.status}`} key={i}>
                  <div className="build-step-rail">
                    <span className="build-step-dot">{s.status === "done" ? <Check size={13} strokeWidth={3} /> : s.status === "active" ? (failed ? <AlertTriangle size={13} /> : <LoaderCircle size={13} className="ui-spinner" />) : <span>{i + 1}</span>}</span>
                    {i < steps.length - 1 && <span className="build-step-line" />}
                  </div>
                  <div className="pb-4">
                    <strong>{s.title}</strong>
                    <p>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="plan-card build-info-card">
            <div className="flex items-center justify-between mb-3"><h2 className="!text-[14px]">本次构建清单</h2><span className="font-code text-[10px] text-muted-2">JOB {job.id.slice(-8).toUpperCase()}</span></div>
            <div className="build-info-rows">
              <div><span><Workflow size={14} /> 构建类型</span><strong>{kindLabel}</strong></div>
              <div><span><Layers size={14} /> 版本目标</span><strong>v{version} · {revision?.label ?? "新版本"}</strong></div>
              <div><span><Code2 size={14} /> 交付形态</span><strong>单文件 HTML 应用</strong></div>
              <div><span><FileCode2 size={14} /> 首版功能</span><strong>{included} 项（P0/P1 已纳入）</strong></div>
              <div><span><Clock3 size={14} /> 开始时间</span><strong>{new Date(job.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</strong></div>
            </div>
          </section>

          <section className="build-assurances">
            <div className="build-assurance"><span><ShieldCheck size={16} /></span><div><strong>静态自检 + 运行时自检</strong><small>文档结构、交互控件、持久化能力先静态检查；预览加载后再由浏览器运行时回传脚本错误与渲染结果。</small></div></div>
            <div className="build-assurance"><span><ScanLine size={16} /></span><div><strong>数据写入真实保留</strong><small>生成的应用通过 localStorage 保存数据，预览运行时会把改动同步回项目空间，刷新或换设备再打开都在。</small></div></div>
            <div className="build-assurance"><span><Sparkles size={16} /></span><div><strong>版本可追溯、可回滚</strong><small>每次构建都会生成不可变版本与自检报告，可在项目工作台查看历史、切换当前版本或导出 HTML。</small></div></div>
          </section>

          {failed && (
            <button type="button" className="ui-btn ui-btn-dark w-full" onClick={onExit}><ArrowLeft size={16} /> {exitLabel}</button>
          )}
        </aside>
      </div>
    </div>
  );
}

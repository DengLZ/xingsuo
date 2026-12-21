"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowUpRight, Check, Plus, Search, Sparkles } from "lucide-react";
import type { Blueprint, BlueprintScreen, ProtoBlock } from "@/lib/types";
import { mixHex } from "@/lib/ai/themes";

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0.8;
  const v = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}

function Bar({ w = "100%", h = 6, dim = false, style }: { w?: string; h?: number; dim?: boolean; style?: CSSProperties }) {
  return <span className={`wf-bar ${dim ? "dim" : ""}`} style={{ width: w, height: h, ...style }} />;
}

function MiniStats({ labels }: { labels?: string[] }) {
  const defaults = ["总览", "进行中", "已完成", "完成率"];
  const values = ["128", "24", "86", "92%"];
  return (
    <div className="wf-stats">
      {(labels && labels.length >= 3 ? labels.slice(0, 4) : defaults).map((l, i) => (
        <div className="wf-stat" key={i}>
          <div className="flex items-center justify-between gap-1"><span className="wf-small-label">{l}</span><span className="wf-stat-dot" style={{ opacity: i === 3 ? 0.4 : 1 }} /></div>
          <strong>{values[i] ?? "12"}</strong>
          <Bar w={i % 2 ? "58%" : "72%"} h={4} dim />
        </div>
      ))}
    </div>
  );
}

function MiniBoard({ cols, label }: { cols?: string[]; label?: string }) {
  const tasks = [
    ["梳理官网改版后的核心用户路径", "高", "林知夏", "今天"],
    ["确认秋季新品发布物料的最终文案", "高", "周予安", "明天"],
    ["整理本周客户访谈纪要", "中", "陈默", "12月24日"],
    ["准备下周团队例会的复盘材料", "中", "林知夏", "12月27日"],
    ["上线新用户引导邮件", "低", "周予安", "已完成"],
  ];
  return (
    <div className="wf-board" style={{ gridTemplateColumns: `repeat(${cols?.length || 3}, minmax(0,1fr))` }}>
      {(cols && cols.length ? cols : ["待处理", "进行中", "已完成"]).slice(0, 4).map((c, ci) => (
        <div className="wf-col" key={ci}>
          <div className="wf-col-head"><span className="wf-col-dot" style={{ background: ci === 0 ? "var(--p-accent2)" : ci === 1 ? "var(--p-accent)" : "#2A9D78" }} /><span>{c}</span><i>{[2, 1, 1][ci] ?? 1}</i></div>
          {[0, 1].map((n) => {
            const t = tasks[(ci + n) % tasks.length];
            return (
              <div className="wf-card" key={n}>
                <div className="flex items-center justify-between"><span className={`wf-prio p${(ci + n) % 3}`}>{t[1]}</span><span className="wf-tiny">···</span></div>
                <div className="wf-card-title">{t[0]}</div>
                <Bar w="88%" h={4} dim />
                <div className="wf-card-foot"><span className="wf-avatar">{t[2].slice(0, 1)}</span><span className="wf-tiny">{t[3]}</span></div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function MiniList({ rows = 4, avatars = true }: { rows?: number; avatars?: boolean }) {
  return (
    <div className="wf-list">
      {Array.from({ length: rows }).map((_, i) => (
        <div className="wf-row" key={i}>
          {avatars ? <span className="wf-avatar" style={{ opacity: 1 - i * 0.13 }}>{["林", "周", "陈", "苏", "何"][i % 5]}</span> : <span className="wf-sq" />}
          <div className="min-w-0 flex-1"><Bar w={`${72 - i * 8}%`} h={6} /><Bar w={`${46 + (i % 2) * 12}%`} h={4} dim style={{ marginTop: 6 }} /></div>
          <span className="wf-amount">{["¥128", "¥228", "¥268", "¥88", "¥36"][i % 5]}</span>
          <span className={`wf-status s${i % 3}`}>{["待到店", "已完成", "已取消"][i % 3]}</span>
        </div>
      ))}
    </div>
  );
}

function MiniCards({ label, variant = "book" }: { label?: string; variant?: string }) {
  const isNote = /笔记|灵感|便签/.test(label ?? "");
  const colors = isNote ? ["#DDD5FA", "#CFEBDD", "#FFE8A6", "#C9E4F7"] : ["var(--p-accent)", "var(--p-accent2)", "#4F5BD5", "#D99A1B"];
  return (
    <div className="wf-cards">
      {[0, 1, 2, 3].map((i) => (
        <div className={`wf-item-card ${isNote ? "note" : ""}`} key={i}>
          <div className="wf-item-cover" style={{ background: isNote ? colors[i] : `linear-gradient(140deg, ${colors[i]}, color-mix(in srgb, ${colors[i]} 62%, #1b1b1b))` }}>
            {isNote ? <><Bar w="62%" h={6} style={{ background: "rgba(30,25,20,.55)" }} /><Bar w="90%" h={4} dim style={{ background: "rgba(30,25,20,.25)", marginTop: 7 }} /><Bar w="76%" h={4} dim style={{ background: "rgba(30,25,20,.25)", marginTop: 5 }} /></> : <><span className="wf-cover-author">{["兰小欢", "原研哉", "圣埃克苏佩里", "赫拉利"][i]}</span><strong>{["置身事内", "设计中的设计", "小王子", "人类简史"][i]}</strong></>}
          </div>
          <Bar w="74%" h={5} />
          <div className="flex items-center justify-between gap-2 mt-1"><Bar w="38%" h={4} dim /><span className="wf-tiny">{["62%", "100%", "100%", "0%"][i]}</span></div>
          <div className="wf-progress"><span style={{ width: ["62%", "100%", "100%", "8%"][i] }} /></div>
        </div>
      ))}
    </div>
  );
}

function MiniMatrix() {
  return (
    <div className="wf-matrix">
      <div className="wf-matrix-head"><span /><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span><span>达成</span></div>
      {[0, 1, 2, 3].map((r) => (
        <div className="wf-matrix-row" key={r}>
          <span className="wf-habit"><i style={{ background: ["var(--p-accent)", "var(--p-accent2)", "#6B93B8", "#D9A441"][r] }} /><Bar w="70%" h={5} /></span>
          {[0, 1, 2, 3, 4, 5, 6].map((c) => {
            const done = (r * 3 + c * 5) % 4 !== 0;
            return <span key={c} className={`wf-check ${done ? "done" : ""}`} style={done ? { background: ["var(--p-accent)", "var(--p-accent2)", "#6B93B8", "#D9A441"][r] } : undefined}>{done && <Check size={9} strokeWidth={3} />}</span>;
          })}
          <span className="wf-tiny">{[5, 6, 4, 3][r]}/7</span>
        </div>
      ))}
    </div>
  );
}

function MiniChart({ variant = "donut" }: { variant?: string }) {
  if (variant === "bars") {
    const heights = [22, 38, 30, 62, 44, 78, 52, 88, 66, 48, 32, 58];
    return <div className="wf-bars">{heights.map((h, i) => <span key={i} style={{ height: `${h}%`, background: i === 7 ? "var(--p-accent2)" : i >= 10 ? "var(--p-accent)" : "color-mix(in srgb, var(--p-accent) 72%, var(--p-surface))" }} />)}</div>;
  }
  const segs = [
    { c: "var(--p-accent)", p: 42 },
    { c: "var(--p-accent2)", p: 24 },
    { c: "#D99A1B", p: 18 },
    { c: "#8B8FA3", p: 16 },
  ];
  let acc = 0;
  const stops = segs.map((s) => { const from = acc; acc += s.p; return `${s.c} ${from}% ${acc}%`; }).join(", ");
  return (
    <div className="wf-donut-wrap">
      <div className="wf-donut" style={{ background: `conic-gradient(${stops})` }}><span><strong>¥6,017</strong><small>本月支出</small></span></div>
      <div className="wf-legend">{segs.map((s, i) => <div key={i}><i style={{ background: s.c }} /><span>{["餐饮", "居家", "购物", "其他"][i]}</span><Bar w="48px" h={4} dim /><b>{s.p}%</b></div>)}</div>
    </div>
  );
}

function MiniBudget() {
  const rows = [["餐饮", 66, "var(--p-accent)"], ["购物", 42, "var(--p-accent2)"], ["交通", 28, "#4F7AC8"], ["娱乐", 82, "#D99A1B"]] as Array<[string, number, string]>;
  return (
    <div className="wf-budget">{rows.map(([name, pct, color], i) => (
      <div key={i}><div className="flex items-center justify-between"><span className="flex items-center gap-1.5"><i className="wf-budget-dot" style={{ background: color }} />{name}</span><span className="wf-tiny">¥{[1, 2, 3, 4][i] * 400} / 2,000</span></div><div className="wf-budget-track"><span style={{ width: `${pct}%`, background: color }} /></div></div>
    ))}</div>
  );
}

function MiniForm({ label }: { label?: string }) {
  const isBooking = /预约/.test(label ?? "");
  return (
    <div className="wf-form">
      <div className="wf-field"><span>怎么称呼你 <b>*</b></span><div><Bar w="38%" h={5} dim /></div></div>
      <div className="wf-field"><span>{isBooking ? "手机号码" : "日期 / 分类"}</span><div><Bar w="52%" h={5} dim /></div></div>
      <div className="wf-field"><span>{isBooking ? "想提前告诉我们的事" : "备注（选填）"}</span><div style={{ height: 38 }}><Bar w="62%" h={5} dim /></div></div>
      <div className="wf-btn"><span>{isBooking ? "确认预约" : "保存"}</span><ArrowUpRight size={12} /></div>
    </div>
  );
}

function MiniBooking() {
  return (
    <div className="wf-booking">
      <div className="wf-date-tabs">{[["今天", "12/21"], ["周二", "12/22"], ["周三", "12/23"], ["周四", "12/24"], ["周五", "12/25"]].map((d, i) => <div key={i} className={i === 1 ? "active" : ""}><span>{d[0]}</span><strong>{d[1]}</strong></div>)}</div>
      <div className="wf-slots">{["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"].map((t, i) => <span key={t} className={i === 1 || i === 4 ? "selected" : i === 0 || i === 3 || i === 5 ? "disabled" : ""}>{t}</span>)}</div>
    </div>
  );
}

function MiniTable() {
  return (
    <div className="wf-table">
      <div className="wf-tr head"><span>物料</span><span>库存</span><span>安全库存</span><span>状态</span></div>
      {[["燕麦奶 1L", "24 瓶", "12", "充足"], ["咖啡豆 250g", "6 包", "8", "偏低"], ["杯盖 12oz", "0 件", "100", "缺货"], ["纸杯 12oz", "180 件", "100", "充足"]].map((r, i) => (
        <div className="wf-tr" key={i}><span className="flex items-center gap-1.5"><i className="wf-sq" />{r[0]}</span><span><strong>{r[1]}</strong></span><span>{r[2]}</span><span><em className={`wf-status s${i === 2 ? 2 : i === 1 ? 3 : 1}`}>{r[3]}</em></span></div>
      ))}
    </div>
  );
}

function MiniCatalog() {
  const items = [["海盐焦糖拿铁", "¥32", "#C88B5D"], ["桂花燕麦拿铁", "¥34", "#D9B65B"], ["手冲耶加雪菲", "¥38", "#E5B27A"]];
  return (
    <div className="wf-catalog">{items.map(([name, price, c], i) => (
      <div className="wf-product" key={i}><div style={{ background: `linear-gradient(140deg, ${c}, color-mix(in srgb, ${c} 60%, #20140d))` }}><Sparkles size={22} /></div><strong>{name}</strong><Bar w="86%" h={4} dim /><div className="flex items-center justify-between"><b>{price}</b><span className="wf-add"><Plus size={11} /></span></div></div>
    ))}</div>
  );
}

function MiniHero({ label, hint }: { label?: string; hint?: string }) {
  return (
    <div className="wf-hero">
      <div><span className="wf-tiny">{hint ?? "每日新鲜 · 到店自取"}</span><h4>{label ?? "把时间，留给真正重要的人。"}</h4><Bar w="64%" h={5} dim style={{ marginTop: 10 }} /><div className="wf-hero-pills"><span>今日营业</span><span>现点现做</span><span>到店自取</span></div></div>
      <div className="wf-hero-art"><span /></div>
    </div>
  );
}

function MiniCheckout() {
  return (
    <div className="wf-checkout">
      {[["海盐焦糖拿铁 × 1", "¥32"], ["伯爵红茶巴斯克 × 1", "¥36"], ["开心果可颂 × 2", "¥52"]].map(([n, p], i) => <div key={i} className="flex items-center justify-between"><span className="flex items-center gap-2"><i className="wf-sq" />{n}</span><strong>{p}</strong></div>)}
      <div className="wf-checkout-total"><span>合计</span><strong>¥120</strong></div>
      <div className="wf-btn"><span>去结算</span><ArrowUpRight size={12} /></div>
    </div>
  );
}

function BlockBody({ block }: { block: ProtoBlock }) {
  const label = block.label ?? "";
  const hint = block.hint ?? "";
  switch (block.type) {
    case "topbar":
      return <div className="wf-topbar"><div className="wf-search"><Search size={12} /><Bar w="42%" h={5} dim /></div><div className="flex items-center gap-1.5"><span className="wf-top-pill" /><span className="wf-top-btn"><Plus size={11} /> {label.includes("线索") || label.includes("物料") ? "新建" : label.includes("预约") ? "新增预约" : "新建"}</span></div></div>;
    case "stats":
      return <MiniStats labels={label.split(/[·、，,\/]/).map((s) => s.trim()).filter(Boolean)} />;
    case "board": {
      const hintCols = hint.split("·")[0].split("/").map((s) => s.trim()).filter((s) => s && !s.includes("可拖拽"));
      return <MiniBoard cols={hintCols.length >= 3 ? hintCols : undefined} label={label} />;
    }
    case "list":
      return <MiniList rows={/提醒|日程|预约/.test(label + hint) ? 4 : 4} avatars={!/日志|提醒|最近流水/.test(label)} />;
    case "table":
      return <MiniTable />;
    case "cards":
      return <MiniCards label={label + hint} />;
    case "matrix":
      return <MiniMatrix />;
    case "chart":
      return <MiniChart variant={/趋势|柱状|每日/.test(label + hint) ? "bars" : "donut"} />;
    case "budget":
      return <MiniBudget />;
    case "form":
      return <MiniForm label={label + hint} />;
    case "booking":
      return <MiniBooking />;
    case "calendar":
      return <MiniBooking />;
    case "checkout":
      return <MiniCheckout />;
    case "catalog":
      return <MiniCatalog />;
    case "hero":
      return <MiniHero label={label} hint={hint} />;
    case "ledger":
      return <MiniList rows={4} avatars={false} />;
    case "ticket":
      return <MiniCheckout />;
    case "timeline":
      return <MiniList rows={3} avatars={false} />;
    default:
      return <div className="wf-generic"><Bar w="68%" h={6} /><Bar w="92%" h={4} dim /><Bar w="80%" h={4} dim /></div>;
  }
}

function SidebarWire({ label, accent }: { label: string; accent: string }) {
  return (
    <div className="wf-sidebar">
      <div className="wf-brand"><span style={{ background: accent }}><Sparkles size={12} /></span><Bar w="54%" h={6} /></div>
      <div className="wf-side-label" />
      {["概览", "工作台", "记录", "统计"].map((n, i) => (
        <div key={n} className={`wf-nav-item ${i === 0 ? "active" : ""}`} style={i === 0 ? { background: accent } : undefined}><i /><span>{n}</span></div>
      ))}
      <div className="wf-side-card"><Bar w="58%" h={5} /><Bar w="86%" h={4} dim /><Bar w="72%" h={4} dim /></div>
      <div className="wf-side-foot"><i /><Bar w="48%" h={4} dim /></div>
    </div>
  );
}

export function PrototypeCanvas({ blueprint }: { blueprint: Blueprint }) {
  const [activeId, setActiveId] = useState(blueprint.screens[0]?.id ?? "");
  useEffect(() => {
    if (!blueprint.screens.some((s) => s.id === activeId)) setActiveId(blueprint.screens[0]?.id ?? "");
  }, [blueprint, activeId]);
  const screen: BlueprintScreen | undefined = blueprint.screens.find((s) => s.id === activeId) ?? blueprint.screens[0];
  const styleVars = useMemo<CSSProperties>(() => {
    const palette = blueprint.design.palette;
    const pick = (needle: string[], fallback: string) => palette.find((p) => needle.some((n) => p.name.includes(n) || p.role.includes(n)))?.hex ?? fallback;
    const bg = pick(["纸面", "背景"], "#f5f1e8");
    const ink = pick(["墨色", "文字"], "#24211c");
    const accent = pick(["主色", "按钮", "强调"], "#ff5a2b");
    const accent2 = pick(["辅色", "辅助"], "#3f7d6a");
    const dark = luminance(bg) < 0.35;
    const surface = dark ? mixHex(bg, ink, 0.94) : mixHex(bg, "#ffffff", 0.55);
    const surface2 = dark ? mixHex(bg, ink, 0.88) : mixHex(bg, "#ffffff", 0.22);
    return { "--p-bg": bg, "--p-surface": surface, "--p-surface2": surface2, "--p-ink": ink, "--p-accent": accent, "--p-accent2": accent2, "--p-muted": mixHex(ink, bg, 0.55), "--p-line": mixHex(ink, bg, dark ? 0.2 : 0.13) } as CSSProperties;
  }, [blueprint]);

  if (!screen) return <div className="proto-empty">方案里还没有界面原型，试试让 AI 调整方案。</div>;

  const sidebarBlock = screen.blocks.find((b) => b.type === "sidebar");
  const mainBlocks = screen.blocks.filter((b) => b.type !== "sidebar" && b.type !== "hero" && b.type !== "topbar");
  const heroBlock = screen.blocks.find((b) => b.type === "hero");
  const topbarBlock = screen.blocks.find((b) => b.type === "topbar");
  const accent = (styleVars as Record<string, string>)["--p-accent"];

  const spanClass = (b: ProtoBlock) => (b.span === "half" ? "col-span-6" : b.span === "third" ? "col-span-4" : "col-span-12");

  return (
    <div className="proto-shell">
      <div className="proto-tabs" role="tablist" aria-label="原型界面">
        {blueprint.screens.map((s, i) => (
          <button key={s.id} type="button" role="tab" aria-selected={s.id === screen.id} className={`proto-tab ${s.id === screen.id ? "active" : ""}`} onClick={() => setActiveId(s.id)}>
            <span className="font-code text-[9.5px] opacity-55">{String(i + 1).padStart(2, "0")}</span>{s.name}
          </button>
        ))}
      </div>
      <div className="proto-stage" style={styleVars}>
        <div className="proto-frame">
          <div className="proto-chrome">
            <div className="flex items-center gap-1.5"><i /><i /><i /></div>
            <div className="proto-url"><span className="w-1.5 h-1.5 rounded-full bg-[#5FBF8F]" /> {blueprint.appName.toLowerCase().replace(/\s+/g, "-")}.morph.app</div>
            <span className="proto-badge">高保真线框原型</span>
          </div>
          <div className="proto-screen">
            {screen.layout === "form" && !sidebarBlock ? null : null}
            {sidebarBlock && (
              <div className="proto-side"><SidebarWire label={sidebarBlock.label} accent={accent} /></div>
            )}
            <div className={`proto-main ${sidebarBlock ? "" : "full"}`}>
              {topbarBlock && <BlockBody block={topbarBlock} />}
              {heroBlock && <div className="proto-block col-span-12 !p-0 !border-0 !bg-transparent"><BlockBody block={heroBlock} /></div>}
              <div className="proto-grid">
                {mainBlocks.map((b, i) => (
                  <div className={`proto-block ${spanClass(b)}`} key={`${b.type}-${i}`}>
                    <div className="pb-label"><span className="pb-dot" />{b.label}{b.hint && <em>{b.hint}</em>}</div>
                    <BlockBody block={b} />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="proto-fade" />
        </div>
      </div>
      <div className="proto-foot">
        <div className="flex items-start gap-2.5">
          <span className="w-6 h-6 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-deep)] grid place-items-center flex-none mt-0.5"><Sparkles size={13} /></span>
          <div><strong className="text-[12.5px] font-bold">{screen.name}</strong><p className="text-[12px] text-muted leading-[1.7] mt-0.5">{screen.purpose}</p></div>
        </div>
        <span className="font-code text-[10px] text-muted-2 whitespace-nowrap">{screen.blocks.length} 个区块 · {screen.layout}</span>
      </div>
    </div>
  );
}

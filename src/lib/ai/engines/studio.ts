import type { ArchetypeSpec } from "../archetypes";
import type { Theme } from "../themes";
import { BASE_CSS, escHtml, featureGates, htmlDocument, icon, iconMapScript, scriptJson, themeCssVars, type DataMode } from "./shared";
import { buildStudioConfig, type StudioConfig } from "./studio-config";

export interface EngineArgs {
  spec: ArchetypeSpec;
  prompt: string;
  theme: Theme;
  enabled: Set<string>;
  dataMode: DataMode;
  appName: string;
  tagline: string;
  projectId: string;
}

const STUDIO_CSS = `
body{background:var(--bg);background-image:radial-gradient(circle at 92% -8%,var(--accent-faint),transparent 34%)}
.app{min-height:100vh}
.side{position:fixed;left:0;top:0;bottom:0;width:244px;background:var(--sidebar);color:var(--sidebar-ink);padding:28px 18px 22px;display:flex;flex-direction:column;z-index:20;overflow-y:auto}
.brand{display:flex;align-items:center;gap:11px;padding:0 8px;margin-bottom:34px}
.brand-mark{width:38px;height:38px;border-radius:13px;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;flex:none;box-shadow:0 8px 20px rgba(0,0,0,.18)}
.brand-text strong{display:block;font-size:17px;letter-spacing:.02em;font-weight:700}
.brand-text span{font-size:10.5px;color:var(--sidebar-muted);letter-spacing:.1em;text-transform:uppercase}
.side-label{font-size:10px;letter-spacing:.16em;color:var(--sidebar-muted);padding:0 12px;margin-bottom:10px}
.nav{display:flex;flex-direction:column;gap:4px}
.nav-item{display:flex;align-items:center;gap:11px;width:100%;padding:10px 12px;border-radius:12px;font-size:13.5px;color:var(--sidebar-muted);text-align:left;transition:.18s}
.nav-item:hover{color:var(--sidebar-ink);background:rgba(255,255,255,.07)}
.nav-item.active{background:var(--accent);color:var(--on-accent);font-weight:650;box-shadow:0 8px 20px color-mix(in srgb,var(--accent) 28%,transparent)}
.nav-item svg{flex:none}
.side-foot{margin-top:auto;padding-top:22px}
.side-note{padding:14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);font-size:12px;line-height:1.65;color:var(--sidebar-muted);margin-bottom:12px}
.side-note strong{display:block;color:var(--sidebar-ink);font-size:12.5px;margin-bottom:3px}
.saved-pill{display:flex;align-items:center;gap:8px;color:var(--sidebar-muted);font-size:11.5px;padding:0 4px}
.saved-dot{width:7px;height:7px;border-radius:50%;background:#6DE0AD;box-shadow:0 0 0 4px rgba(109,224,173,.13)}
.main{margin-left:244px;padding:0 34px 56px;min-height:100vh}
.main-inner{max-width:1380px;margin:0 auto}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 0 10px}
.search-wrap{display:flex;align-items:center;gap:9px;height:42px;min-width:240px;max-width:430px;flex:1;background:var(--surface);border:var(--border-w) solid var(--line);border-radius:999px;padding:0 14px;color:var(--muted);box-shadow:var(--shadow-soft);transition:.2s}
.search-wrap:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.search-wrap input{flex:1;border:none;background:transparent;font-size:13px;min-width:0;color:var(--ink)}
.search-wrap input::placeholder{color:var(--muted);opacity:.85}
.search-wrap kbd{font-family:var(--font-mono);font-size:10.5px;padding:2px 6px;border-radius:6px;background:var(--surface2);border:1px solid var(--line);color:var(--muted)}
.top-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 15px;border-radius:12px;font-size:13px;font-weight:650;white-space:nowrap;transition:.18s;border:var(--border-w) solid transparent}
.btn:active{transform:translateY(1px)}
.btn.primary{background:var(--accent);color:var(--on-accent);box-shadow:0 8px 18px color-mix(in srgb,var(--accent) 26%,transparent)}
.btn.primary:hover{filter:brightness(1.04);transform:translateY(-1px)}
.btn.ghost{background:var(--surface);border-color:var(--line);color:var(--ink);box-shadow:var(--shadow-soft)}
.btn.ghost:hover{border-color:var(--accent);color:var(--accent)}
.btn.soft{background:var(--accent-soft);color:var(--accent-deep);border-color:transparent}
.btn.soft:hover{background:var(--accent);color:var(--on-accent)}
.btn.danger{background:color-mix(in srgb,var(--danger) 11%,var(--surface));color:var(--danger);border-color:color-mix(in srgb,var(--danger) 25%,transparent)}
.btn.sm{height:32px;padding:0 11px;border-radius:9px;font-size:12px}
.icon-btn{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;color:var(--muted);transition:.18s;flex:none}
.icon-btn:hover{background:var(--surface2);color:var(--ink)}
.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding:22px 0 24px}
.eyebrow{font-family:var(--font-mono);font-size:10.5px;letter-spacing:.14em;color:var(--accent-deep);font-weight:650;margin-bottom:10px}
.theme-dark .eyebrow{color:var(--accent)}
.page-head h1{font-size:clamp(26px,3vw,38px);line-height:1.2;letter-spacing:-.035em;font-weight:760}
.page-head h1 em{font-family:var(--font-serif);font-weight:400;font-style:italic;color:var(--accent)}
.page-head p{font-size:13px;color:var(--muted);margin-top:9px}
.page-meta{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted);white-space:nowrap;background:var(--surface);border:var(--border-w) solid var(--line);border-radius:999px;padding:8px 13px;box-shadow:var(--shadow-soft)}
.live-dot{width:7px;height:7px;border-radius:50%;background:var(--ok)}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:18px}
.stat-card{background:var(--surface);border:var(--border-w) solid var(--line);border-radius:var(--radius);padding:18px 18px 16px;position:relative;overflow:hidden;box-shadow:var(--shadow-soft);animation:morphIn .4s both}
.stat-card::after{content:"";position:absolute;right:-28px;top:-28px;width:88px;height:88px;border-radius:50%;background:var(--accent-faint)}
.stat-top{display:flex;align-items:center;justify-content:space-between;color:var(--muted);font-size:12px;margin-bottom:10px;position:relative;z-index:1}
.stat-icon{width:32px;height:32px;border-radius:10px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center}
.theme-dark .stat-icon{color:var(--accent)}
.stat-value{font-family:var(--font-latin);font-size:28px;line-height:1.12;font-weight:750;letter-spacing:-.035em;position:relative;z-index:1;font-variant-numeric:tabular-nums;white-space:nowrap}
.stat-hint{font-size:11.5px;color:var(--muted);margin-top:7px;position:relative;z-index:1}
.stat-hint b{color:var(--ok);font-weight:650}
.stat-card.goal-card .stat-value{font-size:26px}
.stat-card.goal-card input{width:46px;border:none;border-bottom:1px dashed var(--muted);background:transparent;text-align:center;padding:0 1px;font-size:13px;color:var(--ink);font-family:var(--font-sans)}
.filter-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:16px}
.filter-bar:empty{display:none}
.chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:550;color:var(--muted);background:var(--surface);border:var(--border-w) solid var(--line);transition:.15s;white-space:nowrap}
.chip:hover{color:var(--ink);border-color:var(--muted)}
.chip.active{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.chip .chip-count{font-family:var(--font-mono);font-size:10.5px;opacity:.65}
.content{animation:morphIn .35s both}
.board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}
.board.cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}
.board-col{background:color-mix(in srgb,var(--surface2) 78%,var(--bg));border:var(--border-w) solid var(--line);border-radius:calc(var(--radius) + 4px);padding:14px;min-height:380px;transition:.18s}
.board-col.drag-over{border-color:var(--accent);background:var(--accent-soft);box-shadow:inset 0 0 0 2px var(--accent)}
.col-head{display:flex;align-items:center;gap:8px;padding:4px 4px 13px}
.col-title{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700}
.col-dot{width:8px;height:8px;border-radius:50%}
.col-count{font-family:var(--font-mono);font-size:11px;color:var(--muted);background:var(--surface);border:1px solid var(--line);padding:2px 8px;border-radius:999px}
.col-sum{font-family:var(--font-mono);font-size:11px;color:var(--muted);margin-left:auto}
.col-body{display:flex;flex-direction:column;gap:10px;min-height:290px}
.col-empty{display:flex;align-items:center;justify-content:center;text-align:center;color:var(--muted);font-size:12px;border:1.5px dashed var(--line);border-radius:var(--radius-sm);min-height:96px;padding:16px;line-height:1.6}
.task-card{background:var(--surface);border:var(--border-w) solid var(--line);border-radius:var(--radius-sm);padding:15px 15px 12px;box-shadow:var(--shadow-soft);cursor:grab;transition:transform .18s,box-shadow .18s,border-color .18s;position:relative;animation:morphIn .3s both}
.task-card:hover{transform:translateY(-2px);box-shadow:var(--shadow);border-color:color-mix(in srgb,var(--accent) 38%,var(--line))}
.task-card.dragging{opacity:.45;transform:rotate(2deg);cursor:grabbing}
.card-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap}
.pill{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:999px;font-size:10.5px;font-weight:650;line-height:1.5;white-space:nowrap}
.pill-high{background:color-mix(in srgb,var(--danger) 13%,var(--surface));color:var(--danger)}
.pill-mid{background:color-mix(in srgb,var(--warn) 15%,var(--surface));color:var(--warn)}
.pill-low{background:var(--surface2);color:var(--muted)}
.task-title{font-size:14px;font-weight:680;line-height:1.48;letter-spacing:-.01em;margin-bottom:5px}
.task-desc{font-size:12px;color:var(--muted);line-height:1.62;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:10px}
.card-tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:11px;align-items:center}
.tag{display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;background:var(--surface2);color:var(--muted);font-size:10.5px;white-space:nowrap}
.card-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px dashed var(--line);padding-top:10px}
.card-people{display:flex;align-items:center;gap:7px;font-size:11.5px;color:var(--muted);min-width:0}
.avatar{width:24px;height:24px;border-radius:50%;display:inline-grid;place-items:center;color:#fff;font-size:10px;font-weight:700;flex:none;line-height:1}
.card-due{display:inline-flex;align-items:center;gap:5px;font-size:11px;color:var(--muted);white-space:nowrap}
.card-due.overdue{color:var(--danger);font-weight:650}
.card-due.today{color:var(--warn);font-weight:650}
.advance-btn{width:26px;height:26px;border-radius:8px;display:inline-grid;place-items:center;color:var(--muted);background:var(--surface2);transition:.16s;flex:none}
.advance-btn:hover{background:var(--accent);color:var(--on-accent)}
.advance-btn svg{width:14px;height:14px}
.amount{font-family:var(--font-latin);font-weight:750;font-size:18px;letter-spacing:-.02em;color:var(--ink);margin:2px 0 8px;font-variant-numeric:tabular-nums}
.contact-line{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--muted);margin-bottom:7px}
.table-card{background:var(--surface);border:var(--border-w) solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow-soft);overflow:hidden}
.table-scroll{overflow-x:auto}
table.stock-table{width:100%;border-collapse:collapse;min-width:840px}
.stock-table th{text-align:left;font-size:11px;font-weight:650;color:var(--muted);letter-spacing:.04em;padding:14px 18px;border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--surface2) 55%,var(--surface));white-space:nowrap}
.stock-table td{padding:15px 18px;border-bottom:1px solid var(--line);vertical-align:middle;font-size:13px}
.stock-table tr:last-child td{border-bottom:none}
.stock-table tbody tr{transition:background .15s;cursor:pointer}
.stock-table tbody tr:hover{background:var(--accent-faint)}
.item-cell{display:flex;align-items:center;gap:11px}
.item-avatar{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:var(--surface2);color:var(--accent-deep);flex:none}
.theme-dark .item-avatar{color:var(--accent)}
.item-name{font-weight:660;font-size:13.5px;white-space:nowrap}
.item-sub{font-size:11px;color:var(--muted);margin-top:2px;white-space:nowrap}
.stock-amount{font-family:var(--font-latin);font-size:18px;font-weight:750;font-variant-numeric:tabular-nums}
.stock-unit{font-size:11px;color:var(--muted);margin-left:3px}
.status-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;font-size:11px;font-weight:650;white-space:nowrap}
.status-badge i{width:6px;height:6px;border-radius:50%;background:currentColor;display:block}
.stock-actions{display:flex;align-items:center;gap:6px;justify-content:flex-end}
.stock-btn{width:30px;height:30px;border-radius:9px;border:1px solid var(--line);display:inline-grid;place-items:center;background:var(--surface);transition:.16s}
.stock-btn:hover{border-color:var(--accent);color:var(--accent);background:var(--accent-soft)}
.stock-btn:disabled{opacity:.35;cursor:not-allowed}
.book-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(228px,1fr));gap:18px}
.book-card{background:var(--surface);border:var(--border-w) solid var(--line);border-radius:var(--radius);padding:13px;box-shadow:var(--shadow-soft);cursor:pointer;transition:.22s;display:flex;flex-direction:column;animation:morphIn .35s both}
.book-card:hover{transform:translateY(-4px);box-shadow:var(--shadow);border-color:color-mix(in srgb,var(--accent) 35%,var(--line))}
.book-cover{height:174px;border-radius:calc(var(--radius-sm) + 2px);position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;padding:17px 18px 14px 22px;color:#fff;margin-bottom:14px}
.book-cover::before{content:"";position:absolute;left:9px;top:0;bottom:0;width:1px;background:rgba(255,255,255,.24);box-shadow:2px 0 0 rgba(0,0,0,.08)}
.book-cover::after{content:"";position:absolute;right:-40px;bottom:-48px;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.11)}
.cover-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;position:relative;z-index:1}
.cover-author{font-size:10.5px;letter-spacing:.08em;opacity:.82;text-transform:uppercase;max-width:65%;line-height:1.5}
.cover-badge{font-size:10px;font-weight:650;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.2);color:#fff;white-space:nowrap;backdrop-filter:blur(4px)}
.cover-title{font-family:var(--font-serif);font-size:25px;line-height:1.3;font-weight:700;letter-spacing:-.01em;max-width:92%;position:relative;z-index:1;text-wrap:balance}
.cover-mark{font-family:var(--font-serif);font-style:italic;font-size:12.5px;opacity:.8;position:relative;z-index:1}
.book-info{display:flex;flex-direction:column;gap:9px;flex:1}
.book-title{font-size:14.5px;font-weight:700;line-height:1.4}
.book-author{font-size:12px;color:var(--muted);margin-top:2px}
.book-progress-row{display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--muted);margin-bottom:5px}
.progress-track{height:6px;border-radius:99px;background:var(--surface2);overflow:hidden}
.progress-fill{height:100%;border-radius:99px;background:var(--accent);transition:width .4s}
.stars{color:#D9951A;font-size:12px;letter-spacing:1px}
.book-note{font-family:var(--font-serif);font-size:12px;line-height:1.75;color:var(--muted);background:var(--surface2);padding:10px 12px;border-radius:10px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:2px}
.notes-wall{columns:3;column-gap:16px}
.note-card{break-inside:avoid;margin:0 0 16px;border-radius:18px;padding:19px 19px 15px;border:var(--border-w) solid color-mix(in srgb,var(--note-color) 55%,var(--line));background:color-mix(in srgb,var(--note-color) 78%,var(--surface));color:#2B2520;cursor:pointer;position:relative;box-shadow:0 6px 18px rgba(45,32,20,.06);transition:transform .2s,box-shadow .2s;animation:morphIn .35s both;display:block}
.note-card:hover{transform:translateY(-3px) rotate(-.4deg);box-shadow:0 14px 30px rgba(45,32,20,.12)}
.theme-dark .note-card{background:color-mix(in srgb,var(--note-color) 17%,var(--surface));color:var(--ink);border-color:color-mix(in srgb,var(--note-color) 26%,var(--line))}
.theme-dark .note-card .note-tag{background:rgba(255,255,255,.07);color:var(--muted)}
.note-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;min-height:20px}
.note-pin{display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:650;opacity:.68}
.note-title{font-size:16px;font-weight:750;line-height:1.45;letter-spacing:-.015em;margin-bottom:6px}
.note-content{font-size:13px;line-height:1.78;white-space:pre-wrap;overflow-wrap:anywhere;opacity:.88;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}
.note-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:13px;flex-wrap:wrap}
.note-tags{display:flex;gap:5px;flex-wrap:wrap}
.note-tag{font-size:10.5px;font-weight:550;padding:2px 7px;border-radius:6px;background:rgba(43,37,32,.07);opacity:.8}
.note-date{font-family:var(--font-mono);font-size:10px;opacity:.55;margin-left:auto}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:56px 24px;background:var(--surface);border:1.5px dashed var(--line);border-radius:var(--radius);color:var(--muted)}
.empty-icon{width:56px;height:56px;border-radius:18px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center;margin-bottom:14px}
.empty h3{font-size:16px;color:var(--ink);font-weight:700;margin-bottom:6px}
.empty p{font-size:12.5px;max-width:330px;line-height:1.75;margin-bottom:16px}
.archive-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
.archive-item{background:var(--surface);border:var(--border-w) solid var(--line);border-radius:var(--radius-sm);padding:16px;display:flex;flex-direction:column;gap:7px;box-shadow:var(--shadow-soft);cursor:pointer}
.archive-title{font-size:13.5px;font-weight:680;line-height:1.45}
.archive-sub{font-size:12px;color:var(--muted);line-height:1.6;flex:1}
.archive-actions{display:flex;align-items:center;gap:7px;margin-top:6px}
.overlay{position:fixed;inset:0;background:rgba(12,10,8,.38);backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:.25s;z-index:40}
.overlay.open{opacity:1;pointer-events:auto}
.drawer{position:fixed;top:12px;right:12px;bottom:12px;width:min(448px,calc(100vw - 24px));background:var(--surface);border:var(--border-w) solid var(--line);border-radius:calc(var(--radius) + 4px);box-shadow:0 24px 70px rgba(0,0,0,.25);z-index:50;transform:translateX(calc(100% + 26px));transition:transform .32s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column;overflow:hidden}
.drawer.open{transform:none}
.drawer-body{overflow-y:auto;padding:24px 24px 18px;flex:1}
.drawer-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:19px}
.drawer-eyebrow{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--muted);margin-bottom:10px;letter-spacing:.04em}
.drawer-title{font-size:22px;font-weight:740;line-height:1.34;letter-spacing:-.025em}
.drawer-section{padding:16px 0;border-top:1px solid var(--line)}
.drawer-label{font-size:10.5px;letter-spacing:.1em;color:var(--muted);font-weight:650;margin-bottom:10px}
.drawer-text{font-size:13.5px;line-height:1.82;color:var(--ink);white-space:pre-wrap;overflow-wrap:anywhere}
.drawer-grid{display:grid;grid-template-columns:1fr 1fr;gap:17px 16px}
.kv-label{font-size:11px;color:var(--muted);margin-bottom:5px}
.kv-value{font-size:13px;font-weight:600;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.drawer-foot{padding:15px 24px 19px;border-top:1px solid var(--line);display:flex;align-items:center;gap:8px;background:var(--surface)}
.drawer-foot .spacer{flex:1}
.status-track{display:flex;gap:6px;flex-wrap:wrap}
.status-step{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:10px;border:1px solid var(--line);font-size:12px;font-weight:600;color:var(--muted);background:var(--surface);transition:.16s}
.status-step:hover{border-color:var(--accent);color:var(--ink)}
.status-step.active{background:color-mix(in srgb,var(--step-color) 14%,var(--surface));border-color:var(--step-color);color:var(--ink)}
.status-step i{width:6px;height:6px;border-radius:50%;background:var(--step-color)}
.stock-panel{display:flex;align-items:center;gap:12px;background:var(--surface2);padding:15px;border-radius:14px}
.stock-panel .kv-label{margin-bottom:2px}
.stock-big{font-family:var(--font-latin);font-size:32px;font-weight:750;line-height:1.1;font-variant-numeric:tabular-nums}
.stock-big span{font-size:12px;font-weight:500;color:var(--muted);margin-left:3px}
.stock-edit{display:flex;gap:8px;margin-top:11px;align-items:center}
.stock-edit input{width:86px;padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:var(--bg);font-size:13px}
.modal-layer{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(12,10,8,.42);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:.2s}
.modal-layer.open{opacity:1;pointer-events:auto}
.modal-card{width:min(560px,100%);max-height:calc(100vh - 40px);overflow-y:auto;background:var(--surface);border:var(--border-w) solid var(--line);border-radius:calc(var(--radius) + 4px);padding:24px;box-shadow:0 30px 80px rgba(0,0,0,.28);transform:translateY(10px) scale(.98);transition:.22s}
.modal-layer.open .modal-card{transform:none}
.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:20px}
.modal-title{font-size:20px;font-weight:740;letter-spacing:-.02em}
.modal-sub{font-size:12px;color:var(--muted);margin-top:4px;line-height:1.6}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 16px}
.field{display:flex;flex-direction:column;gap:6px}
.field.span-2{grid-column:span 2}
.field label{font-size:12px;font-weight:650;color:var(--ink)}
.field label .req{color:var(--accent);margin-left:2px}
.field input,.field select,.field textarea{width:100%;padding:10px 12px;border-radius:10px;border:var(--border-w) solid var(--line);background:var(--bg);font-size:13px;transition:.15s;color:var(--ink)}
.field textarea{resize:vertical;min-height:82px;line-height:1.6}
.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);background:var(--surface)}
.field input::placeholder,.field textarea::placeholder{color:var(--muted);opacity:.72}
.field select{appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23777' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center;padding-right:30px}
.form-error{font-size:12px;color:var(--danger);margin-top:11px;display:none;line-height:1.5}
.form-error.show{display:block}
.modal-foot{display:flex;justify-content:flex-end;gap:9px;margin-top:22px;padding-top:16px;border-top:1px solid var(--line)}
.toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);background:var(--ink);color:var(--surface);padding:11px 17px;border-radius:999px;font-size:12.5px;font-weight:600;z-index:80;opacity:0;pointer-events:none;transition:.25s;box-shadow:0 14px 36px rgba(0,0,0,.22);display:inline-flex;align-items:center;gap:8px;max-width:calc(100vw - 36px);text-align:center}
.toast.show{opacity:1;transform:translate(-50%,0)}
.toast.err{background:var(--danger);color:#fff}
@media (max-width:1240px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.notes-wall{columns:2}}
@media (max-width:1040px){.board.cols-4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.side{position:sticky;top:0;bottom:auto;width:100%;height:auto;flex-direction:row;align-items:center;padding:10px 14px;gap:10px;overflow-x:auto}.brand{margin-bottom:0;padding:0;flex:none}.brand-mark{width:32px;height:32px;border-radius:10px}.brand-text span,.side-label,.side-foot{display:none}.brand-text strong{font-size:14px;white-space:nowrap}.nav{flex-direction:row;margin-left:8px;gap:4px}.nav-item{padding:8px 10px;font-size:12px;white-space:nowrap;width:auto}.main{margin-left:0;padding:0 18px 40px}.topbar{padding-top:16px}.page-head{padding:14px 0 18px;flex-direction:column;align-items:flex-start;gap:12px}.page-meta{display:none}}
@media (max-width:760px){.board,.board.cols-4{grid-template-columns:1fr}.board-col{min-height:0}.col-body{min-height:70px}.notes-wall{columns:1}.topbar{flex-wrap:wrap}.search-wrap{min-width:100%;max-width:none;order:2;flex-basis:100%}.top-actions{flex:1;justify-content:flex-start}.top-actions .btn.ghost{display:none}.form-grid{grid-template-columns:1fr}.field.span-2{grid-column:span 1}.drawer{top:auto;height:88vh;bottom:0;right:0;left:0;width:100%;border-radius:24px 24px 0 0}.modal-card{padding:20px}.book-grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}}
`;

const STUDIO_JS = `
(function(){
'use strict';
var CFG = __CONFIG__;
var SEED = __SEED__;
var ICONS = __ICONS__;
var DATA_MODE = __DATA_MODE__;
var STORE_KEY = CFG.storageKey;
var KIND = CFG.kind;
function $(s,root){return (root||document).querySelector(s);}
function $$(s,root){return Array.prototype.slice.call((root||document).querySelectorAll(s));}
function ic(name,size){return ICONS[name]||'';}
function esc(v){return String(v===undefined||v===null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function clone(v){return JSON.parse(JSON.stringify(v));}
function nowIso(){return new Date().toISOString();}
function loadState(){
  try{
    var raw=localStorage.getItem(STORE_KEY);
    if(raw){var p=JSON.parse(raw); if(p && Array.isArray(p.records)) return {records:p.records,meta:p.meta||{},updatedAt:p.updatedAt||null};}
  }catch(e){}
  return clone(SEED);
}
var state=loadState();
if(!state.meta) state.meta={};
var ui={nav:'all',query:'',category:'全部',tag:'全部',editingId:null,selectedId:null,draggingId:null,drawerOpen:false};
var toastTimer=null;
function showToast(msg,type){
  var el=$('#toast'); el.textContent=msg; el.className='toast show'+(type==='err'?' err':'');
  clearTimeout(toastTimer); toastTimer=setTimeout(function(){el.className='toast'+(type==='err'?' err':'');},2300);
}
function saveState(){
  state.updatedAt=nowIso();
  try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){showToast('保存失败：当前环境不支持本地存储','err');}
}
function find(id){for(var i=0;i<state.records.length;i++){if(state.records[i].id===id)return state.records[i];}return null;}
function todayStr(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function parseTags(v){
  if(Array.isArray(v)) return v.map(function(x){return String(x).trim();}).filter(Boolean);
  return String(v||'').split(/[,，、#\\s]+/).map(function(x){return x.trim();}).filter(Boolean);
}
function uniq(arr){var out=[];arr.forEach(function(x){if(out.indexOf(x)<0)out.push(x);});return out;}
function dateObj(ds){if(!ds)return null;var p=String(ds).slice(0,10).split('-');if(p.length!==3)return null;return new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));}
function formatDate(ds){var d=dateObj(ds);if(!d||isNaN(d.getTime()))return '';return (d.getMonth()+1)+'月'+d.getDate()+'日';}
function dayDiff(ds){var d=dateObj(ds);if(!d)return null;var t=new Date();t.setHours(0,0,0,0);return Math.round((d.getTime()-t.getTime())/86400000);}
function relativeDue(ds,verb){
  if(!ds)return {text:'未设置日期',cls:''};
  var diff=dayDiff(ds); if(diff===null)return {text:'未设置日期',cls:''};
  if(diff<0)return {text:(verb||'')+'已逾期 '+(0-diff)+' 天',cls:'overdue'};
  if(diff===0)return {text:(verb||'')+'今天',cls:'today'};
  if(diff===1)return {text:(verb||'')+'明天',cls:'today'};
  return {text:(verb||'')+formatDate(ds),cls:''};
}
function money(n){return '¥'+Math.round(Number(n)||0).toLocaleString('zh-CN');}
function moneyShort(n){n=Number(n)||0;if(n>=100000)return '¥'+(n/10000).toFixed(1)+'万';return '¥'+Math.round(n).toLocaleString('zh-CN');}
function colorFor(name){
  var palette=['#F25C2A','#3461C9','#1E8A6E','#9B5BD0','#C48A1A','#C4506C']; var n=0; var s=String(name||'我');
  for(var i=0;i<s.length;i++) n=(n*31+s.charCodeAt(i))%9973; return palette[n%palette.length];
}
function initials(name){var s=String(name||'我').trim();return s.slice(0,1).toUpperCase();}
function statusMeta(id){for(var i=0;i<CFG.statuses.length;i++){if(CFG.statuses[i].id===id)return CFG.statuses[i];}return {id:id,label:id,color:'#888'};}
function statusFor(r){
  if(KIND==='inventory'){var s=Number(r.stock)||0;var t=Number(r.threshold)||0;if(s<=0)return 'out';if(s<=t)return 'low';return 'healthy';}
  return r.status;
}
function statusBadge(st){return '<span class="status-badge" style="color:'+st.color+';background:color-mix(in srgb,'+st.color+' 13%,var(--surface))"><i></i>'+esc(st.label)+'</span>';}
function priorityPill(p){var cls=p==='高'?'pill-high':p==='低'?'pill-low':'pill-mid';return '<span class="pill '+cls+'">'+esc(p||'中')+' 优先级</span>';}
function visibleFields(){return CFG.fields.filter(function(f){return !f.modes||f.modes.indexOf(DATA_MODE)>=0;});}
function hasField(key){return visibleFields().some(function(f){return f.key===key;});}
function activeRecords(){return state.records.filter(function(r){return !r.archived;});}
function sortRecords(recs){
  var pw={'高':0,'中':1,'低':2};
  recs.sort(function(a,b){
    if(KIND==='notes'){if(!!b.pinned!==!!a.pinned)return (b.pinned?1:0)-(a.pinned?1:0);return String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||''));}
    if(KIND==='crm'){if(statusFor(a)==='won'!==(statusFor(b)==='won'))return statusFor(a)==='won'?1:-1;return (Number(b.amount)||0)-(Number(a.amount)||0);}
    if(KIND==='inventory'){var rank={out:0,low:1,healthy:2};var d=(rank[statusFor(a)]||0)-(rank[statusFor(b)]||0);if(d)return d;return String(a.name||'').localeCompare(String(b.name||''),'zh-CN');}
    if(KIND==='reading'){return String(b.updatedAt||'').localeCompare(String(a.updatedAt||''));}
    var s=statusFor(a)==='done'?1:0; var t=statusFor(b)==='done'?1:0; if(s!==t)return s-t;
    var p=(pw[a.priority]||1)-(pw[b.priority]||1); if(p)return p;
    return String(a.due||'9999').localeCompare(String(b.due||'9999'));
  });
  return recs;
}
function matchNav(r){
  var today=todayStr(); var st=statusFor(r);
  switch(ui.nav){
    case 'today': return st!=='done' && r.due && r.due<=today;
    case 'high': return r.priority==='高' && st!=='done';
    case 'done': return st==='done';
    case 'followup': return st!=='won' && r.nextFollow && r.nextFollow<=today;
    case 'highvalue': return (Number(r.amount)||0)>=50000 && st!=='won';
    case 'won': return st==='won';
    case 'low': return st==='low'||st==='out';
    case 'healthy': return st==='healthy';
    case 'wish': return r.status==='wish';
    case 'reading': return r.status==='reading';
    case 'read': return r.status==='read';
    case 'pinned': return !!r.pinned;
    default: return true;
  }
}
function filteredRecords(){
  var recs=state.records.slice();
  if(ui.nav==='archived'){recs=recs.filter(function(r){return !!r.archived;});}
  else{recs=recs.filter(function(r){return !r.archived && matchNav(r);});}
  if(ui.query){var q=ui.query.toLowerCase();recs=recs.filter(function(r){return CFG.searchKeys.some(function(k){return String(r[k]||'').toLowerCase().indexOf(q)>=0;});});}
  if(ui.category!=='全部') recs=recs.filter(function(r){return r.category===ui.category;});
  if(ui.tag!=='全部') recs=recs.filter(function(r){return parseTags(r.tags).indexOf(ui.tag)>=0;});
  return sortRecords(recs);
}
function displayTitle(r){if(KIND==='inventory')return r.name||'未命名物料';if(KIND==='notes')return r.title||String(r.content||'未命名灵感').slice(0,24);if(KIND==='reading')return r.title||'未命名书籍';return r.title||'未命名'+CFG.entity;}

/* ---------- rendering ---------- */
function renderNav(){$$('.nav-item').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-nav')===ui.nav);});}

function renderFilters(){
  var bar=$('#filterBar'); var html='';
  if(KIND==='inventory'||(KIND==='notes')||(CFG.hasCategoryFilter&&DATA_MODE==='plus')){
    if(KIND==='notes'){
      var active=activeRecords(); var tags=[]; var counts={};
      active.forEach(function(r){parseTags(r.tags).forEach(function(t){if(tags.indexOf(t)<0)tags.push(t);counts[t]=(counts[t]||0)+1;});});
      if(ui.tag!=='全部' && tags.indexOf(ui.tag)<0) ui.tag='全部';
      html+='<button class="chip'+(ui.tag==='全部'?' active':'')+'" data-filter="tag" data-value="全部">全部标签<span class="chip-count">'+active.length+'</span></button>';
      tags.forEach(function(t){html+='<button class="chip'+(ui.tag===t?' active':'')+'" data-filter="tag" data-value="'+esc(t)+'">#'+esc(t)+'<span class="chip-count">'+counts[t]+'</span></button>';});
    } else {
      var base=activeRecords(); var cats=[]; var cc={};
      base.forEach(function(r){if(r.category){if(cats.indexOf(r.category)<0)cats.push(r.category);cc[r.category]=(cc[r.category]||0)+1;}});
      if(ui.category!=='全部' && cats.indexOf(ui.category)<0) ui.category='全部';
      if(cats.length>1){html+='<button class="chip'+(ui.category==='全部'?' active':'')+'" data-filter="category" data-value="全部">全部分类<span class="chip-count">'+base.length+'</span></button>';cats.forEach(function(c){html+='<button class="chip'+(ui.category===c?' active':'')+'" data-filter="category" data-value="'+esc(c)+'">'+esc(c)+'<span class="chip-count">'+cc[c]+'</span></button>';});}
    }
  }
  bar.innerHTML=html;
}

function statCard(iconName,label,value,hint){
  return '<div class="stat-card"><div class="stat-top"><span>'+esc(label)+'</span><span class="stat-icon">'+ic(iconName)+'</span></div><div class="stat-value">'+value+'</div><div class="stat-hint">'+hint+'</div></div>';
}
function renderStats(){
  var box=$('#statsGrid'); if(!box)return; var all=state.records; var active=activeRecords(); var html='';
  if(KIND==='tasks'||KIND==='generic'){
    var done=active.filter(function(r){return r.status==='done';}).length; var doing=active.filter(function(r){return r.status==='doing';}).length; var todo=active.length-done-doing; var rate=active.length?Math.round(done/active.length*100):0;
    html+=statCard('layers','全部'+CFG.entity,active.length,'待处理 '+todo+' 条，稳步推进');
    html+=statCard('eye','进行中',doing,doing?'保持节奏，一次做好一件事':'当前没有进行中的事项');
    html+=statCard('checkCircle','已完成',done,'已归档 '+all.filter(function(r){return r.archived;}).length+' 条历史记录');
    html+=statCard('trend','整体完成率',rate+'%',rate>=60?'<b>进展不错</b>，继续保持':(active.length?'从最重要的一件开始':'新建第一条记录，开始积累进展'));
  } else if(KIND==='crm'){
    var open=active.filter(function(r){return r.status!=='won';}); var total=active.reduce(function(s,r){return s+(Number(r.amount)||0);},0);
    var weighted=active.reduce(function(s,r){var st=statusMeta(statusFor(r));return s+(Number(r.amount)||0)*((st.probability||0)/100);},0);
    var today=todayStr(); var due=open.filter(function(r){return r.nextFollow && r.nextFollow<=today;}).length;
    html+=statCard('users','活跃线索',active.length,'其中 '+open.length+' 条仍在推进');
    html+=statCard('wallet','管道总金额',moneyShort(total),'含已成交与推进中的商机');
    html+=statCard('trend','加权预计成交',moneyShort(weighted),'按各阶段成交概率估算');
    html+=statCard('clock','待跟进',due,due?'<b>'+due+' 位客户</b>需要今天或更早跟进':'今天没有逾期或到期的跟进');
  } else if(KIND==='inventory'){
    var totalStock=active.reduce(function(s,r){return s+(Number(r.stock)||0);},0); var low=active.filter(function(r){return statusFor(r)==='low'||statusFor(r)==='out';}).length; var out=active.filter(function(r){return statusFor(r)==='out';}).length; var rate=active.length?Math.round((active.length-low)/active.length*100):100;
    html+=statCard('package','在库物料',active.length,'归档 '+all.filter(function(r){return r.archived;}).length+' 条记录');
    html+=statCard('layers','库存总量',totalStock.toLocaleString('zh-CN'),'所有在库物料数量合计');
    html+=statCard('alert','库存预警',low,low?'其中 <b>'+out+' 项</b> 已经缺货，建议尽快补货':'所有物料均高于安全库存');
    html+=statCard('trend','库存充足率',rate+'%',rate>=85?'<b>库存健康</b>，保持定期盘点':(low?'优先处理库存预警清单':'状态良好，记得定期盘点'));
  } else if(KIND==='reading'){
    var readCount=all.filter(function(r){return r.status==='read';}).length; var reading=active.filter(function(r){return r.status==='reading';}).length; var wish=active.filter(function(r){return r.status==='wish';}).length;
    var goal=Number(state.meta.goal)||24; var pct=Math.min(100,Math.round(readCount/goal*100));
    html+=statCard('book','藏书总数',active.length,'想读 '+wish+' 本 · 在读 '+reading+' 本');
    html+=statCard('eye','正在阅读',reading,reading?'同时最多读两本，吸收会更充分':'从书架挑一本，开始今天的阅读');
    html+=statCard('checkCircle','已读完',readCount,readCount?'读过的书都会留下痕迹':'读完第一本时，这里会亮起来');
    html+='<div class="stat-card goal-card"><div class="stat-top"><span>年度阅读目标</span><span class="stat-icon">'+ic('target')+'</span></div><div class="stat-value">'+readCount+' <span style="font-size:13px;font-weight:500;color:var(--muted);letter-spacing:0">/ <input id="goalInput" type="number" min="1" max="365" value="'+goal+'" aria-label="年度阅读目标"> 本</span></div><div class="stat-hint">'+(readCount>=goal?'<b>目标已达成</b>，每一本都是额外的礼物':'已完成 '+pct+'%，按自己的节奏读下去')+'</div></div>';
  } else if(KIND==='notes'){
    var week=Date.now()-7*86400000; var recent=active.filter(function(r){return new Date(r.createdAt||0).getTime()>=week;}).length; var tags=[]; active.forEach(function(r){parseTags(r.tags).forEach(function(t){if(tags.indexOf(t)<0)tags.push(t);});}); var pinned=active.filter(function(r){return !!r.pinned;}).length;
    html+=statCard('note','全部灵感',active.length,'归档 '+all.filter(function(r){return r.archived;}).length+' 条');
    html+=statCard('sparkles','近 7 天新增',recent,recent?'<b>灵感正在发生</b>，继续保持记录':'随手记下一个此刻的念头');
    html+=statCard('tag','使用中的标签',tags.length,tags.length?'标签让旧想法更容易被找到':'给笔记加上第一个标签');
    html+=statCard('pin','置顶灵感',pinned,pinned?'最重要的想法，放在最前面':'把最在意的那条置顶');
  }
  box.innerHTML=html;
  var goalInput=$('#goalInput'); if(goalInput){goalInput.addEventListener('change',function(){var v=parseInt(this.value,10);if(isNaN(v)||v<1)v=24;if(v>365)v=365;state.meta.goal=v;saveState();renderStats();showToast('年度阅读目标已更新为 '+v+' 本','success');});}
}

function emptyHtml(recs){
  var filtered=ui.query||ui.category!=='全部'||ui.tag!=='全部';
  if(ui.nav==='archived') return '<div class="empty"><div class="empty-icon">'+ic('archive')+'</div><h3>归档箱是空的</h3><p>归档后的记录会安全地保存在这里，随时可以恢复。</p></div>';
  if(filtered) return '<div class="empty"><div class="empty-icon">'+ic('search')+'</div><h3>没有找到匹配的'+esc(CFG.entity)+'</h3><p>换一个关键词，或者清空筛选条件再试试。</p><div style="display:flex;gap:8px"><button class="btn soft sm" data-action="clear-filters">清空筛选</button><button class="btn ghost sm" data-action="new">'+ic('plus')+'新建'+esc(CFG.entity)+'</button></div></div>';
  var navTitle=KIND==='crm'&&ui.nav==='followup'?'今天没有待跟进的客户':KIND==='tasks'&&ui.nav==='today'?'今天没有到期任务，享受专注时光':'这里还没有'+esc(CFG.entity);
  var desc=KIND==='notes'?'第一个念头，值得被认真接住。点击右上角，记下此刻想到的事。':KIND==='reading'?'从想读的第一本书开始，慢慢搭起属于你的书架。':'点击右上角新建，只需几秒，让第一条记录出现在这里。';
  return '<div class="empty"><div class="empty-icon">'+ic(KIND==='reading'?'book':KIND==='notes'?'note':KIND==='inventory'?'package':'layers')+'</div><h3>'+esc(navTitle)+'</h3><p>'+desc+'</p><button class="btn primary sm" data-action="new">'+ic('plus')+' '+esc(CFG.newLabel)+'</button></div>';
}

function dueHtml(r,verb){
  if(!r.due)return '<span class="card-due">'+ic('calendar')+' 未设日期</span>';
  var info=relativeDue(r.due,verb);
  return '<span class="card-due '+info.cls+'">'+ic('calendar')+' '+esc(info.text)+'</span>';
}
function boardCardHtml(r){
  var st=statusMeta(statusFor(r)); var nextIdx=-1;
  for(var k=0;k<CFG.statuses.length;k++){if(CFG.statuses[k].id===st.id){nextIdx=k+1;break;}}
  var canAdvance=nextIdx>=0 && nextIdx<CFG.statuses.length;
  var adv=canAdvance?'<button class="advance-btn" data-action="advance" data-id="'+r.id+'" title="推进到「'+esc(CFG.statuses[nextIdx].label)+'」" aria-label="推进状态">'+ic('arrowRight')+'</button>':'';
  if(KIND==='crm'){
    var fol=hasField('nextFollow')?(r.nextFollow?'<span class="card-due '+relativeDue(r.nextFollow).cls+'">'+ic('calendar')+' '+esc(relativeDue(r.nextFollow,'跟进').text)+'</span>':'<span class="card-due">'+ic('calendar')+' 待安排跟进</span>'):'';
    var tags='';
    if(hasField('contact')&&r.contact)tags+='<span class="tag">'+ic('user')+' '+esc(r.contact)+'</span>';
    if(hasField('owner')&&r.owner)tags+='<span class="tag"><span class="avatar" style="width:16px;height:16px;font-size:8px;background:'+colorFor(r.owner)+'">'+esc(initials(r.owner))+'</span>'+esc(r.owner)+'</span>';
    return '<article class="task-card" draggable="true" data-id="'+esc(r.id)+'">'+
      '<div class="card-top"><span class="tag">'+esc(hasField('source')&&r.source?r.source:st.label)+'</span><span class="pill pill-mid">'+Math.round(st.probability||0)+'% 成交概率</span></div>'+
      '<h3 class="task-title">'+esc(r.title)+'</h3>'+
      (hasField('company')&&r.company?'<div class="contact-line">'+ic('building')+'<span>'+esc(r.company)+'</span></div>':'')+
      '<div class="amount">'+money(r.amount)+'</div>'+
      (tags?'<div class="card-tags">'+tags+'</div>':'')+
      '<div class="card-foot"><div class="card-people">'+fol+'</div>'+adv+'</div></article>';
  }
  var cardTags='';
  if(hasField('category')&&r.category)cardTags+='<span class="tag">'+esc(r.category)+'</span>';
  if(hasField('tags'))parseTags(r.tags).slice(0,2).forEach(function(t){cardTags+='<span class="tag">#'+esc(t)+'</span>';});
  var people=hasField('owner')?(r.owner?'<span class="avatar" style="background:'+colorFor(r.owner)+'">'+esc(initials(r.owner))+'</span><span>'+esc(r.owner)+'</span>':'<span>未分配负责人</span>'):'';
  return '<article class="task-card" draggable="true" data-id="'+esc(r.id)+'">'+
    '<div class="card-top">'+priorityPill(r.priority)+'</div>'+
    '<h3 class="task-title">'+esc(r.title)+'</h3>'+
    (hasField('description')&&r.description?'<p class="task-desc">'+esc(r.description)+'</p>':'')+
    (cardTags?'<div class="card-tags">'+cardTags+'</div>':'')+
    '<div class="card-foot"><div class="card-people">'+people+'</div><div style="display:flex;align-items:center;gap:6px">'+dueHtml(r)+adv+'</div></div></article>';
}
function renderBoard(recs){
  var cols=CFG.statuses.map(function(st){
    var list=recs.filter(function(r){return statusFor(r)===st.id;});
    var sum=0; if(KIND==='crm')list.forEach(function(r){sum+=Number(r.amount)||0;});
    return '<section class="board-col" data-status="'+st.id+'"><div class="col-head"><div class="col-title"><span class="col-dot" style="background:'+st.color+'"></span>'+esc(st.label)+'</div><span class="col-count">'+list.length+'</span>'+(KIND==='crm'?'<span class="col-sum">'+moneyShort(sum)+'</span>':'')+'</div><div class="col-body">'+(list.length?list.map(boardCardHtml).join(''):'<div class="col-empty">'+ic('drag')+'<br>'+(KIND==='crm'?'暂时没有客户，把线索卡片拖到这里':'把'+esc(CFG.entity)+'拖到这里，或新建一条')+'</div>')+'</div></section>';
  }).join('');
  return '<div class="board cols-'+CFG.statuses.length+'">'+cols+'</div>';
}

function renderTable(recs){
  var rows=recs.map(function(r){
    var st=statusMeta(statusFor(r)); var stock=Number(r.stock)||0;
    var loc=[]; if(hasField('location')&&r.location)loc.push(r.location); if(hasField('supplier')&&r.supplier)loc.push(r.supplier);
    return '<tr data-id="'+esc(r.id)+'">'+
      '<td><div class="item-cell"><div class="item-avatar">'+ic('package')+'</div><div><div class="item-name">'+esc(r.name)+'</div><div class="item-sub">'+esc(r.category||'未分类')+(hasField('notes')&&r.notes?' · '+esc(String(r.notes).slice(0,20)):'')+'</div></div></div></td>'+
      '<td><span class="stock-amount">'+stock+'</span><span class="stock-unit">'+esc(r.unit||'件')+'</span></td>'+
      '<td><span style="color:var(--muted)">'+(hasField('threshold')?Number(r.threshold)||0:'—')+'</span></td>'+
      '<td>'+statusBadge(st)+'</td>'+
      '<td><div style="font-size:12.5px">'+(loc.length?esc(loc.join(' · ')):'<span style="color:var(--muted)">未登记</span>')+'</div></td>'+
      '<td><div class="stock-actions"><button class="stock-btn" data-action="dec" data-id="'+esc(r.id)+'" title="出库 1" aria-label="出库 1"'+(stock<=0?' disabled':'')+'>'+ic('minus')+'</button><button class="stock-btn" data-action="inc" data-id="'+esc(r.id)+'" title="入库 1" aria-label="入库 1">'+ic('plus')+'</button></div></td>'+
      '</tr>';
  }).join('');
  return '<div class="table-card"><div class="table-scroll"><table class="stock-table"><thead><tr><th>物料</th><th>当前库存</th><th>安全库存</th><th>状态</th><th>库位 / 供应商</th><th style="text-align:right">快速调整</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
}

function coverBg(color){return 'background:linear-gradient(145deg,'+color+',color-mix(in srgb,'+color+' 68%,#111))';}
function renderBooks(recs){
  var cards=recs.map(function(r,i){
    var st=statusMeta(r.status); var prog=Math.max(0,Math.min(100,Number(r.progress)||0)); var rating=Number(r.rating)||0;
    var stars=rating?'★'.repeat(rating)+'☆'.repeat(5-rating):'';
    return '<article class="book-card" data-id="'+esc(r.id)+'" style="animation-delay:'+Math.min(i*35,210)+'ms">'+
      '<div class="book-cover" style="'+coverBg(r.color||'#8A5A36')+'">'+
        '<div class="cover-top"><span class="cover-author">'+esc(r.author||'')+'</span><span class="cover-badge">'+esc(st.label)+'</span></div>'+
        '<div class="cover-title">'+esc(r.title||'')+'</div>'+
        '<div class="cover-mark">半页书房 · 藏书</div>'+
      '</div>'+
      '<div class="book-info">'+
        '<div><div class="book-title">'+esc(r.title||'')+'</div><div class="book-author">'+esc(r.author||'')+'</div></div>'+
        (hasField('progress')?'<div><div class="book-progress-row"><span>阅读进度</span><span>'+prog+'%</span></div><div class="progress-track"><div class="progress-fill" style="width:'+prog+'%"></div></div></div>':'')+
        (hasField('rating')?'<div class="book-progress-row"><span class="stars">'+(stars||'尚未评分')+'</span><span>'+esc(st.label)+'</span></div>':'')+
        (hasField('notes')&&r.notes?'<div class="book-note">'+esc(r.notes)+'</div>':'')+
      '</div></article>';
  }).join('');
  return '<div class="book-grid">'+cards+'</div>';
}

function shortDate(iso){var d=new Date(iso||0);if(isNaN(d.getTime()))return '';return (d.getMonth()+1)+'.'+String(d.getDate()).padStart(2,'0');}
function renderNotes(recs){
  var cards=recs.map(function(r,i){
    var tags=parseTags(r.tags); var color=r.color||'#FFE8A6';
    return '<article class="note-card" data-id="'+esc(r.id)+'" style="--note-color:'+esc(color)+';animation-delay:'+Math.min(i*40,240)+'ms">'+
      '<div class="note-head">'+(r.pinned?'<span class="note-pin">'+ic('pin')+' 置顶</span>':'<span></span>')+'<span class="note-pin" style="opacity:.4">'+ic('more')+'</span></div>'+
      (r.title?'<h3 class="note-title">'+esc(r.title)+'</h3>':'')+
      '<div class="note-content">'+esc(r.content||'')+'</div>'+
      '<div class="note-foot"><div class="note-tags">'+tags.map(function(t){return '<span class="note-tag">#'+esc(t)+'</span>';}).join('')+'</div><span class="note-date">'+shortDate(r.updatedAt||r.createdAt)+'</span></div>'+
    '</article>';
  }).join('');
  return '<div class="notes-wall">'+cards+'</div>';
}

function renderArchive(recs){
  if(!recs.length)return emptyHtml(recs);
  return '<div class="archive-list">'+recs.map(function(r){
    var sub=''; if(KIND==='notes')sub=String(r.content||'').slice(0,68); else if(KIND==='reading')sub=(r.author||'')+(r.rating?' · '+r.rating+' 星':''); else if(KIND==='inventory')sub=(r.category||'')+' · 库存 '+(Number(r.stock)||0)+(r.unit||''); else if(KIND==='crm')sub=(r.company||'')+' · '+money(r.amount); else sub=(r.description||r.status||'');
    return '<div class="archive-item" data-id="'+esc(r.id)+'"><div class="archive-title">'+esc(displayTitle(r))+'</div><div class="archive-sub">'+esc(sub||'—')+'</div><div class="archive-actions"><button class="btn soft sm" data-action="restore" data-id="'+esc(r.id)+'">'+ic('restore')+' 恢复</button><button class="btn ghost sm" data-action="open" data-id="'+esc(r.id)+'">查看详情</button></div></div>';
  }).join('')+'</div>';
}

function renderContent(){
  var content=$('#content'); var recs=filteredRecords();
  renderNav();
  if(ui.nav==='archived'){content.innerHTML=renderArchive(recs);return;}
  if(!recs.length){content.innerHTML=emptyHtml(recs);return;}
  if(CFG.mode==='board')content.innerHTML=renderBoard(recs);
  else if(CFG.mode==='table')content.innerHTML=renderTable(recs);
  else content.innerHTML=KIND==='notes'?renderNotes(recs):renderBooks(recs);
}
function refresh(){renderNav();renderFilters();renderStats();renderContent();}

/* ---------- drawer ---------- */
function statusTrack(r){
  if(!CFG.statuses.length||KIND==='inventory'||KIND==='notes')return '';
  var cur=statusFor(r);
  return '<div class="drawer-section" style="border-top:none;padding-top:0;padding-bottom:15px"><div class="drawer-label">'+esc(KIND==='crm'?'推进销售阶段':'当前状态')+'</div><div class="status-track">'+CFG.statuses.map(function(st){return '<button class="status-step'+(st.id===cur?' active':'')+'" style="--step-color:'+st.color+'" data-action="set-status" data-status="'+st.id+'">'+(st.id===cur?ic('check'):'<i></i>')+esc(st.label)+'</button>';}).join('')+'</div></div>';
}
function kv(label,value){return '<div><div class="kv-label">'+esc(label)+'</div><div class="kv-value">'+value+'</div></div>';}
function drawerHead(r,st){
  return '<div class="drawer-head"><div><div class="drawer-eyebrow">'+statusBadge(st)+'<span>'+esc(CFG.entity)+'详情</span></div><h2 class="drawer-title">'+esc(displayTitle(r))+'</h2></div><button class="icon-btn" data-action="close-drawer" aria-label="关闭详情">'+ic('x')+'</button></div>';
}
function drawerFoot(r){
  var archiveBtn=r.archived
    ? '<button class="btn soft sm" data-action="restore" data-id="'+esc(r.id)+'" data-morph-feature="archive">'+ic('restore')+' 恢复</button>'
    : '<button class="btn ghost sm" data-action="archive-record" data-id="'+esc(r.id)+'" data-morph-feature="archive">'+ic('archive')+' 归档</button>';
  return '<div class="drawer-foot"><button class="btn ghost sm" data-action="edit-record" data-id="'+esc(r.id)+'">'+ic('edit')+' 编辑</button>'+archiveBtn+'<span class="spacer"></span><button class="btn danger sm" data-action="delete-record" data-id="'+esc(r.id)+'">'+ic('trash')+' 删除</button></div>';
}
function renderDrawer(){
  var r=find(ui.selectedId); if(!r){closeDrawer();return;}
  var st=statusMeta(statusFor(r)); var body='';
  if(KIND==='tasks'||KIND==='generic'){
    body+=statusTrack(r);
    if(hasField('description')&&r.description)body+='<div class="drawer-section"><div class="drawer-label">描述</div><div class="drawer-text">'+esc(r.description)+'</div></div>';
    var cells=kv('优先级',priorityPill(r.priority));
    if(hasField('owner'))cells+=kv('负责人',r.owner?'<span class="avatar" style="background:'+colorFor(r.owner)+'">'+esc(initials(r.owner))+'</span>'+esc(r.owner):'未分配');
    cells+=kv('截止日期',r.due?'<span class="'+(relativeDue(r.due).cls==='overdue'?'':'' )+'" style="color:'+(relativeDue(r.due).cls==='overdue'?'var(--danger)':relativeDue(r.due).cls==='today'?'var(--warn)':'var(--ink)')+'">'+esc(formatDate(r.due))+' · '+esc(relativeDue(r.due).text)+'</span>':'未设置');
    cells+=kv('创建日期',esc(formatDate(r.createdAt)||'—'));
    if(hasField('category')&&r.category)cells+=kv('项目分组',esc(r.category));
    if(hasField('tags')&&parseTags(r.tags).length)cells+=kv('标签',parseTags(r.tags).map(function(t){return '<span class="tag">#'+esc(t)+'</span>';}).join(''));
    body+='<div class="drawer-section"><div class="drawer-grid">'+cells+'</div></div>';
  } else if(KIND==='crm'){
    body+=statusTrack(r);
    body+='<div class="drawer-section" style="padding-top:0;border-top:none"><div class="drawer-label">预计金额</div><div style="font-family:var(--font-latin);font-size:32px;font-weight:760;letter-spacing:-.03em">'+money(r.amount)+'</div><div style="font-size:11.5px;color:var(--muted);margin-top:4px">按当前阶段估算成交概率 '+Math.round(st.probability||0)+'%，加权金额 '+money((Number(r.amount)||0)*((st.probability||0)/100))+'</div></div>';
    if(hasField('notes')&&r.notes)body+='<div class="drawer-section"><div class="drawer-label">备注 / 跟进记录</div><div class="drawer-text">'+esc(r.notes)+'</div></div>';
    var cc='';
    if(hasField('company'))cc+=kv('公司 / 品牌',esc(r.company||'—'));
    if(hasField('contact'))cc+=kv('联系人',esc(r.contact||'—'));
    if(hasField('owner'))cc+=kv('负责人',r.owner?'<span class="avatar" style="background:'+colorFor(r.owner)+'">'+esc(initials(r.owner))+'</span>'+esc(r.owner):'未分配');
    if(hasField('nextFollow')){var nf=r.nextFollow?relativeDue(r.nextFollow,'跟进'):null;cc+=kv('下次跟进',nf?'<span style="color:'+(nf.cls==='overdue'?'var(--danger)':nf.cls==='today'?'var(--warn)':'var(--ink)')+'">'+esc(formatDate(r.nextFollow))+' · '+esc(nf.text)+'</span>':'待安排');}
    if(hasField('source'))cc+=kv('线索来源',esc(r.source||'—'));
    cc+=kv('创建日期',esc(formatDate(r.createdAt)||'—'));
    body+='<div class="drawer-section"><div class="drawer-grid">'+cc+'</div></div>';
  } else if(KIND==='inventory'){
    var stock=Number(r.stock)||0;
    body+='<div class="drawer-section" style="border-top:none;padding-top:0"><div class="stock-panel"><div><div class="kv-label">当前库存</div><div class="stock-big">'+stock+'<span>'+esc(r.unit||'件')+'</span></div></div><div style="margin-left:auto">'+statusBadge(st)+'</div></div>'+
      '<div class="stock-edit"><input id="stockDelta" type="number" min="1" step="1" value="10" aria-label="调整数量"><button class="btn soft sm" data-action="stock-restock">入库 +</button><button class="btn ghost sm" data-action="stock-issue">出库 −</button></div>'+
      '<div style="font-size:11px;color:var(--muted);margin-top:9px">安全库存 '+(Number(r.threshold)||0)+' '+(r.unit||'件')+'，低于或等于安全库存时自动预警。</div></div>';
    if(hasField('notes')&&r.notes)body+='<div class="drawer-section"><div class="drawer-label">备注</div><div class="drawer-text">'+esc(r.notes)+'</div></div>';
    var icells=kv('分类',esc(r.category||'—'));
    if(hasField('threshold'))icells+=kv('安全库存',(Number(r.threshold)||0)+' '+esc(r.unit||'件'));
    if(hasField('location'))icells+=kv('库位',esc(r.location||'未登记'));
    if(hasField('supplier'))icells+=kv('供应商',esc(r.supplier||'未登记'));
    icells+=kv('登记日期',esc(formatDate(r.createdAt)||'—'));
    body+='<div class="drawer-section"><div class="drawer-grid">'+icells+'</div></div>';
  } else if(KIND==='reading'){
    body+=statusTrack(r);
    var prog=Math.max(0,Math.min(100,Number(r.progress)||0)); var rating=Number(r.rating)||0;
    body+='<div class="drawer-section"><div class="book-progress-row"><span>阅读进度</span><span>'+prog+'%</span></div><div class="progress-track" style="height:8px"><div class="progress-fill" style="width:'+prog+'%"></div></div></div>';
    if(hasField('rating'))body+='<div class="drawer-section"><div class="drawer-label">我的评分</div><div class="stars" style="font-size:18px">'+(rating?'★'.repeat(rating)+'☆'.repeat(5-rating):'<span style="font-family:var(--font-sans);font-size:12px;color:var(--muted);letter-spacing:0">读完后，给这本书打个分吧</span>')+'</div></div>';
    if(hasField('notes')&&r.notes)body+='<div class="drawer-section"><div class="drawer-label">书摘 / 读后感</div><div class="drawer-text" style="font-family:var(--font-serif);line-height:1.9">'+esc(r.notes)+'</div></div>';
    body+='<div class="drawer-section"><div class="drawer-grid">'+kv('作者',esc(r.author||'—'))+kv('加入书架',esc(formatDate(r.createdAt)||'—'))+'</div></div>';
  } else if(KIND==='notes'){
    var tags=parseTags(r.tags);
    body+='<div class="drawer-section" style="border-top:none;padding-top:0"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">'+(r.pinned?'<span class="pill pill-mid">'+ic('pin')+' 已置顶</span>':'')+tags.map(function(t){return '<span class="tag">#'+esc(t)+'</span>';}).join('')+'<span class="tag">'+esc(formatDate(r.createdAt))+'</span></div></div>';
    if(r.content)body+='<div class="drawer-section"><div class="drawer-label">正文</div><div class="drawer-text">'+esc(r.content)+'</div></div>';
    body+='<div class="drawer-section"><div class="drawer-grid">'+kv('创建时间',esc(formatDate(r.createdAt)||'—'))+kv('最近更新',esc(formatDate(r.updatedAt)||'—'))+'</div></div>';
  }
  var drawer=$('#drawer'); drawer.innerHTML='<div class="drawer-body">'+drawerHead(r,st)+body+'</div>'+drawerFoot(r); drawer.classList.add('open'); drawer.setAttribute('aria-hidden','false');
}
function openDrawer(id){var r=find(id);if(!r)return;ui.selectedId=id;ui.drawerOpen=true;renderDrawer();$('#drawerBackdrop').classList.add('open');document.body.style.overflow='hidden';}
function closeDrawer(){ui.drawerOpen=false;ui.selectedId=null;$('#drawer').classList.remove('open');$('#drawer').setAttribute('aria-hidden','true');$('#drawerBackdrop').classList.remove('open');if(!$('#modalLayer').classList.contains('open'))document.body.style.overflow='';}

/* ---------- modal & mutations ---------- */
function fieldControl(f,value){
  var v=(value===undefined||value===null)?(f.default!==undefined?f.default:''):value;
  var attrs='name="'+esc(f.key)+'" id="f_'+esc(f.key)+'"';
  if(f.required)attrs+=' required';
  if(f.type==='textarea')return '<textarea '+attrs+' rows="'+(f.rows||3)+'" placeholder="'+esc(f.placeholder||'')+'">'+esc(v)+'</textarea>';
  if(f.type==='select')return '<select '+attrs+'>'+(f.options||[]).map(function(o){return '<option value="'+esc(o.value)+'"'+(String(v)===String(o.value)?' selected':'')+'>'+esc(o.label)+'</option>';}).join('')+'</select>';
  var extra=''; if(f.min!==undefined)extra+=' min="'+f.min+'"'; if(f.max!==undefined)extra+=' max="'+f.max+'"'; if(f.step!==undefined)extra+=' step="'+f.step+'"';
  return '<input type="'+f.type+'" '+attrs+' value="'+esc(v)+'" placeholder="'+esc(f.placeholder||'')+'"'+extra+'>';
}
function openModal(id){
  ui.editingId=id||null; var rec=id?find(id):null; var fields=visibleFields();
  $('#modalTitle').textContent=rec?CFG.editLabel:CFG.newLabel;
  $('#modalSub').textContent=rec?'修改后保存，立即生效并自动同步。':'填写'+CFG.entity+'信息，带 * 的为必填项。';
  $('#formFields').innerHTML=fields.map(function(f){return '<div class="field'+(f.span===2?' span-2':'')+'"><label for="f_'+esc(f.key)+'">'+esc(f.label)+(f.required?'<span class="req">*</span>':'')+'</label>'+fieldControl(f,rec?rec[f.key]:undefined)+'</div>';}).join('');
  $('#formError').classList.remove('show');$('#formError').textContent='';
  $('#modalLayer').classList.add('open');setTimeout(function(){var first=$('#formFields input,#formFields textarea,#formFields select');if(first)first.focus();},80);
}
function closeModal(){$('#modalLayer').classList.remove('open');ui.editingId=null;if(!ui.drawerOpen)document.body.style.overflow='';}
function formError(msg){var e=$('#formError');e.textContent=msg;e.classList.add('show');}
function saveRecord(e){
  e.preventDefault();var fd=new FormData(e.target);var fields=visibleFields();var data={};var err='';
  fields.forEach(function(f){
    var raw=fd.get(f.key); if(raw===null)return;
    if(f.type==='number'){
      var num=raw===''?NaN:Number(raw);
      if(isNaN(num)){if(f.required)err='请填写有效的'+f.label+'；';return;}
      if(f.min!==undefined&&num<f.min){err+=f.label+'不能小于 '+f.min+'；';return;}
      if(f.max!==undefined&&num>f.max){err+=f.label+'不能大于 '+f.max+'；';return;}
      if(KIND==='inventory')num=Math.max(0,Math.round(num));
      data[f.key]=num;
    } else {
      var str=String(raw).trim();
      if(f.required&&!str){err+='请填写「'+f.label+'」；';return;}
      data[f.key]=str;
    }
  });
  if(KIND==='notes'&&!data.title&&!data.content)err='标题和正文至少填写一项。';
  if(err){formError(err);return;}
  var rec=null;
  if(ui.editingId){rec=find(ui.editingId);if(!rec){formError('记录不存在，可能已被删除。');return;}Object.assign(rec,data);rec.updatedAt=nowIso();}
  else{
    rec=Object.assign({id:'r_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),createdAt:nowIso(),updatedAt:nowIso(),archived:false},data);
    if(KIND==='notes')rec.pinned=false;
    if(CFG.statuses.length&&!rec.status)rec.status=CFG.statuses[0].id;
    state.records.unshift(rec);ui.nav='all';ui.query='';ui.category='全部';ui.tag='全部';var si=$('#searchInput');if(si)si.value='';
  }
  if(KIND==='reading'){if(rec.status==='read')rec.progress=100;else if(rec.status==='reading'&&(!rec.progress||rec.progress<=0))rec.progress=5;else if(rec.progress>=100&&rec.status==='reading')rec.status='read';}
  saveState();closeModal();refresh();if(ui.drawerOpen&&ui.selectedId===rec.id)renderDrawer();showToast(ui.editingId?'已保存修改':'已新建'+CFG.entity,'success');
}
function setStatus(id,status){
  var r=find(id);if(!r||statusFor(r)===status)return;r.status=status;if(KIND==='reading'){if(status==='read')r.progress=100;if(status==='wish')r.progress=0;if(status==='reading'&&(!r.progress||r.progress<=0))r.progress=5;}r.updatedAt=nowIso();saveState();refresh();if(ui.drawerOpen&&ui.selectedId===id)renderDrawer();showToast('状态已更新为「'+statusMeta(status).label+'」','success');
}
function advance(id){var r=find(id);if(!r)return;for(var i=0;i<CFG.statuses.length-1;i++){if(CFG.statuses[i].id===statusFor(r)){setStatus(id,CFG.statuses[i+1].id);return;}}}
function archiveRecord(id){var r=find(id);if(!r)return;r.archived=true;r.archivedAt=nowIso();r.updatedAt=nowIso();saveState();refresh();if(ui.drawerOpen&&ui.selectedId===id)renderDrawer();showToast('已归档，可在「已归档」中恢复','success');}
function restoreRecord(id){var r=find(id);if(!r)return;r.archived=false;r.archivedAt=null;r.updatedAt=nowIso();saveState();refresh();if(ui.drawerOpen&&ui.selectedId===id)renderDrawer();showToast('已恢复到主视图','success');}
function deleteRecord(id){
  var r=find(id);if(!r)return;var name=displayTitle(r);if(!window.confirm('确定删除「'+name+'」吗？此操作不可恢复。'))return;state.records=state.records.filter(function(x){return x.id!==id;});if(ui.selectedId===id)closeDrawer();saveState();refresh();showToast('已删除','success');
}
function bulkArchive(){
  var label=CFG.bulkArchiveLabel;if(!label)return;var targets=activeRecords().filter(function(r){if(KIND==='crm')return r.status==='won';if(KIND==='tasks'||KIND==='generic')return r.status==='done';if(KIND==='inventory')return (Number(r.stock)||0)<=0;if(KIND==='reading')return r.status==='read';return false;});
  if(!targets.length){showToast('当前没有可归档的'+CFG.entity,'info');return;}
  if(!window.confirm('将 '+targets.length+' 条'+CFG.entity+'移入归档？归档后仍可在「已归档」中查看和恢复。'))return;
  targets.forEach(function(r){r.archived=true;r.archivedAt=nowIso();r.updatedAt=nowIso();});saveState();refresh();if(ui.drawerOpen)renderDrawer();showToast('已归档 '+targets.length+' 条'+CFG.entity,'success');
}
function changeStock(id,delta){
  var r=find(id);if(!r)return;var cur=Number(r.stock)||0;var next=cur+delta;if(next<0){showToast('出库数量不能大于当前库存（'+cur+'）','err');return;}
  r.stock=next;r.updatedAt=nowIso();saveState();refresh();if(ui.drawerOpen&&ui.selectedId===id)renderDrawer();
  var st=statusMeta(statusFor(r));showToast((delta>0?'已入库 ':'已出库 ')+Math.abs(delta)+' '+(r.unit||'件')+'，当前 '+next+' · '+st.label,delta>0?'success':'info');
}
function pickRandom(){
  var pool=activeRecords();if(KIND==='reading')pool=pool.filter(function(r){return r.status==='wish';});if(!pool.length){showToast(KIND==='reading'?'「想读」清单还是空的，先添加几本吧':'先记下几条灵感，再回来回顾吧','info');return;}
  var pick=pool[Math.floor(Math.random()*pool.length)];openDrawer(pick.id);showToast(KIND==='reading'?'为你抽到《'+pick.title+'》，今天就翻开它吧':'随机回顾：'+(pick.title||'一条旧灵感'),'success');
}
function exportData(){
  var payload={app:CFG.appName,exportedAt:nowIso(),records:state.records,meta:state.meta};
  var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});var url=URL.createObjectURL(blob);var a=document.createElement('a');a.href=url;a.download=String(CFG.appName).replace(/[^a-zA-Z0-9\\u4e00-\\u9fa5_-]/g,'')+'-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1200);showToast('已导出 JSON 备份文件','success');
}

/* ---------- events ---------- */
$$('.nav-item').forEach(function(b){b.addEventListener('click',function(){ui.nav=b.getAttribute('data-nav');ui.category='全部';ui.tag='全部';refresh();});});
$('#newBtn').addEventListener('click',function(){openModal(null);});
var searchInput=$('#searchInput');if(searchInput){searchInput.addEventListener('input',function(){ui.query=this.value.trim();renderContent();});}
$('#filterBar').addEventListener('click',function(e){var chip=e.target.closest('[data-filter]');if(!chip)return;var f=chip.getAttribute('data-filter');var v=chip.getAttribute('data-value');if(f==='category')ui.category=v;if(f==='tag')ui.tag=v;renderFilters();renderContent();});
$('#exportBtn').addEventListener('click',exportData);
var archiveBtn=$('#archiveBtn');if(archiveBtn)archiveBtn.addEventListener('click',bulkArchive);
var pickBtn=$('#pickBtn');if(pickBtn)pickBtn.addEventListener('click',pickRandom);
var contentEl=$('#content');
contentEl.addEventListener('click',function(e){
  var a=e.target.closest('[data-action]');
  if(a){var act=a.getAttribute('data-action');var id=a.getAttribute('data-id');
    if(act==='advance'){e.stopPropagation();advance(id);return;}
    if(act==='restore'){restoreRecord(id);return;}
    if(act==='open'){openDrawer(id);return;}
    if(act==='new'){openModal(null);return;}
    if(act==='clear-filters'){ui.query='';ui.category='全部';ui.tag='全部';var si=$('#searchInput');if(si)si.value='';refresh();return;}
    if(act==='inc'){changeStock(id,1);return;}
    if(act==='dec'){changeStock(id,-1);return;}
  }
  var card=e.target.closest('[data-id]');if(card&&!e.target.closest('button'))openDrawer(card.getAttribute('data-id'));
});
contentEl.addEventListener('dragstart',function(e){var card=e.target.closest('.task-card');if(!card)return;ui.draggingId=card.getAttribute('data-id');card.classList.add('dragging');try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',ui.draggingId);}catch(err){}});
contentEl.addEventListener('dragend',function(e){var card=e.target.closest('.task-card');if(card)card.classList.remove('dragging');ui.draggingId=null;$$('.board-col.drag-over',contentEl).forEach(function(c){c.classList.remove('drag-over');});});
contentEl.addEventListener('dragover',function(e){var col=e.target.closest('.board-col');if(!col||!ui.draggingId)return;e.preventDefault();try{e.dataTransfer.dropEffect='move';}catch(err){}$$('.board-col.drag-over',contentEl).forEach(function(c){if(c!==col)c.classList.remove('drag-over');});col.classList.add('drag-over');});
contentEl.addEventListener('dragleave',function(e){var col=e.target.closest('.board-col');if(col&&!col.contains(e.relatedTarget))col.classList.remove('drag-over');});
contentEl.addEventListener('drop',function(e){var col=e.target.closest('.board-col');if(!col)return;e.preventDefault();col.classList.remove('drag-over');var id=ui.draggingId||'';try{id=id||e.dataTransfer.getData('text/plain');}catch(err){}ui.draggingId=null;var r=find(id);if(!r)return;var target=col.getAttribute('data-status');if(statusFor(r)!==target)setStatus(id,target);});
$('#drawer').addEventListener('click',function(e){
  var a=e.target.closest('[data-action]');if(!a)return;var act=a.getAttribute('data-action');var id=a.getAttribute('data-id')||ui.selectedId;
  if(act==='close-drawer'){closeDrawer();return;}
  if(act==='edit-record'){openModal(id);return;}
  if(act==='delete-record'){deleteRecord(id);return;}
  if(act==='archive-record'){archiveRecord(id);return;}
  if(act==='restore'){restoreRecord(id);return;}
  if(act==='set-status'){setStatus(id,a.getAttribute('data-status'));return;}
  if(act==='stock-restock'||act==='stock-issue'){var input=$('#stockDelta');var n=input?parseInt(input.value,10):NaN;if(isNaN(n)||n<=0){showToast('请输入大于 0 的调整数量','err');return;}changeStock(id,act==='stock-restock'?n:-n);return;}
});
$('#drawerBackdrop').addEventListener('click',closeDrawer);
$('#modalClose').addEventListener('click',closeModal);$('#cancelBtn').addEventListener('click',closeModal);
$('#recordForm').addEventListener('submit',saveRecord);
$('#modalLayer').addEventListener('mousedown',function(e){if(e.target===this)closeModal();});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){if($('#modalLayer').classList.contains('open'))closeModal();else if(ui.drawerOpen)closeDrawer();return;}
  var tag=(e.target&&e.target.tagName)||'';var typing=tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(e.target&&e.target.isContentEditable);
  if(e.key==='/'&&!typing){var si=$('#searchInput');if(si&&si.offsetParent!==null){e.preventDefault();si.focus();}}
});
refresh();
saveState();
})();
`;

function scriptReplace(template: string, config: StudioConfig, seed: unknown, dataMode: DataMode): string {
  const icons = iconMapScript([
    "plus", "minus", "x", "edit", "trash", "archive", "restore", "pin", "star", "clock", "calendar",
    "user", "search", "alert", "checkCircle", "trend", "package", "book", "layers", "sparkles",
    "download", "check", "arrowRight", "fire", "target", "eye", "tag", "copy", "info", "refresh", "building",
    "drag", "more", "note", "wallet", "flag", "sun",
  ]);
  return template
    .replace("__CONFIG__", () => scriptJson(config))
    .replace("__SEED__", () => scriptJson(seed))
    .replace("__ICONS__", () => icons)
    .replace("__DATA_MODE__", () => scriptJson(dataMode));
}

export function buildStudioHtml(args: EngineArgs): string {
  const { spec, theme, enabled, dataMode, appName, tagline, projectId } = args;
  const { config, seed } = buildStudioConfig(spec, theme, dataMode, appName, tagline, projectId);
  const allKeys = spec.features.map((f) => f.key);
  const brandIcon = spec.key === "reading" ? "book" : spec.key === "notes" ? "note" : spec.key === "inventory" ? "package" : spec.key === "crm" ? "briefcase" : "layers";
  const todayLabel = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "short" }).format(new Date());
  const sideNotes: Record<string, { title: string; body: string }> = {
    tasks: { title: "今日小提示", body: "先完成最重要的一件事，再打开下一件。看板支持直接拖拽卡片。" },
    generic: { title: "今日小提示", body: "先完成最重要的一件事，再打开下一件。看板支持直接拖拽卡片。" },
    crm: { title: "跟进原则", body: "每一次沟通结束前，都约定好下一次跟进的时间。" },
    inventory: { title: "库存小提示", body: "库存数量低于或等于安全库存时，会自动进入预警状态。" },
    reading: { title: "阅读小提示", body: "不必追求读得快，读过的每一页都会留下痕迹。" },
    notes: { title: "记录提示", body: "先记下来，再慢慢整理。每一条灵感都值得被接住。" },
  };
  const sideNote = sideNotes[config.kind] ?? sideNotes.generic;
  const navHtml = config.nav
    .map((n) => `<button class="nav-item${n.id === "all" ? " active" : ""}" data-nav="${n.id}"${n.feature ? ` data-morph-feature="${n.feature}"` : ""}>${icon(n.icon, 18)}<span>${escHtml(n.label)}</span></button>`)
    .join("");

  const body = `<div class="app">
  <aside class="side">
    <div class="brand"><div class="brand-mark">${icon(brandIcon, 20)}</div><div class="brand-text"><strong>${escHtml(appName)}</strong><span>${escHtml(config.workspaceLabel)}</span></div></div>
    <div class="side-label">工作区</div>
    <nav class="nav" aria-label="工作区导航">${navHtml}</nav>
    <div class="side-foot">
      <div class="side-note"><strong>${escHtml(sideNote.title)}</strong>${escHtml(sideNote.body)}</div>
      <div class="saved-pill"><span class="saved-dot"></span><span>数据已自动保存</span></div>
    </div>
  </aside>
  <main class="main">
    <div class="main-inner">
      <header class="topbar">
        <div class="search-wrap" data-morph-feature="search">${icon("search", 17)}<input id="searchInput" type="search" placeholder="${escHtml(config.searchPlaceholder)}" autocomplete="off" aria-label="搜索"><kbd>/</kbd></div>
        <div class="top-actions">
          ${config.pickFeature ? `<button id="pickBtn" class="btn soft" data-morph-feature="${config.pickFeature}">${icon("sparkles", 16)}<span>${escHtml(config.pickLabel ?? "随机回顾")}</span></button>` : ""}
          <button id="exportBtn" class="btn ghost" data-morph-feature="export">${icon("download", 16)}<span>导出</span></button>
          ${config.bulkArchiveLabel ? `<button id="archiveBtn" class="btn ghost" data-morph-feature="archive">${icon("archive", 16)}<span>${escHtml(config.bulkArchiveLabel)}</span></button>` : ""}
          <button id="newBtn" class="btn primary">${icon("plus", 17)}<span>${escHtml(config.newLabel)}</span></button>
        </div>
      </header>
      <section class="page-head">
        <div>
          <div class="eyebrow">${escHtml(config.pageEyebrow)}</div>
          <h1>${escHtml(config.pageTitle)}</h1>
          <p>${escHtml(config.pageSub)}</p>
        </div>
        <div class="page-meta"><span class="live-dot"></span>${escHtml(todayLabel)} · 实时同步</div>
      </section>
      <section class="stats" id="statsGrid" data-morph-feature="insights" aria-label="数据概览"></section>
      <div class="filter-bar" id="filterBar"></div>
      <section class="content" id="content" aria-live="polite"></section>
    </div>
  </main>
</div>
<div class="overlay" id="drawerBackdrop"></div>
<aside class="drawer" id="drawer" aria-hidden="true" aria-label="详情"></aside>
<div class="modal-layer" id="modalLayer" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
  <div class="modal-card">
    <div class="modal-head"><div><div class="modal-title" id="modalTitle">新建</div><div class="modal-sub" id="modalSub"></div></div><button class="icon-btn" id="modalClose" type="button" aria-label="关闭">${icon("x", 18)}</button></div>
    <form id="recordForm" novalidate>
      <div class="form-grid" id="formFields"></div>
      <div class="form-error" id="formError" role="alert"></div>
      <div class="modal-foot"><button class="btn ghost" type="button" id="cancelBtn">取消</button><button class="btn primary" type="submit">${icon("check", 16)}<span>保存</span></button></div>
    </form>
  </div>
</div>
<div class="toast" id="toast" role="status"></div>`;

  const script = scriptReplace(STUDIO_JS, config, seed, dataMode);
  return htmlDocument({
    title: `${appName} · ${config.workspaceLabel}`,
    description: `${appName} — ${tagline}`,
    head: featureGates(allKeys, enabled),
    css: themeCssVars(theme) + BASE_CSS + STUDIO_CSS,
    body,
    script,
    theme,
  });
}

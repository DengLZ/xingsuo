import type { Theme } from "../themes";
import { BASE_CSS, escHtml, featureGates, htmlDocument, icon, iconMapScript, scriptJson, themeCssVars } from "./shared";
import type { EngineArgs } from "./studio";

const pad2 = (n: number) => String(n).padStart(2, "0");
function dsOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function buildHabitSeed() {
  const habits = [
    { id: "h1", name: "晨间阅读 20 分钟", icon: "book", color: "#718C72", frequency: "每天", encouragement: "翻开书，世界就安静下来。", archived: false, createdAt: dsOffset(-60) },
    { id: "h2", name: "喝够 6 杯水", icon: "heart", color: "#6B93B8", frequency: "每天", encouragement: "身体会记得每一次照顾。", archived: false, createdAt: dsOffset(-60) },
    { id: "h3", name: "运动 30 分钟", icon: "fire", color: "#E06A4A", frequency: "每周 5 次", encouragement: "动起来，坏情绪就追不上你。", archived: false, createdAt: dsOffset(-60) },
    { id: "h4", name: "23:00 前放下手机", icon: "moon", color: "#9A85C7", frequency: "每天", encouragement: "好好睡觉，是今天的最后一件事。", archived: false, createdAt: dsOffset(-48) },
    { id: "h5", name: "写三行日记", icon: "note", color: "#D9A441", frequency: "每周 3 次", encouragement: "把今天轻轻收好。", archived: false, createdAt: dsOffset(-40) },
    { id: "h6", name: "晨间拉伸 5 分钟", icon: "sun", color: "#D4829C", frequency: "每天", encouragement: "醒来后先伸个懒腰，和身体说早安。", archived: true, createdAt: dsOffset(-80) },
  ];
  const checkins: Record<string, Record<string, { note?: string }>> = {};
  const ensure = (id: string) => {
    if (!checkins[id]) checkins[id] = {};
    return checkins[id];
  };
  const densities: Record<string, number> = { h1: 84, h2: 88, h3: 62, h4: 70, h5: 48, h6: 40 };
  for (const h of habits) {
    for (let ago = 1; ago <= 70; ago++) {
      const date = dsOffset(-ago);
      const code = (ago * 37 + h.id.charCodeAt(1) * 19) % 100;
      dense: {
        // Ensure a few realistic streaks rather than pure noise.
      }
      let hit = code < (densities[h.id] ?? 50);
      if (h.id === "h1" && ago <= 12) hit = true;
      if (h.id === "h2" && ago <= 4) hit = true;
      if (h.id === "h3" && [3, 7, 8, 11, 15].includes(ago)) hit = true;
      if (h.id === "h4" && [1, 2, 4, 5, 6, 9, 10].includes(ago)) hit = true;
      if (h.id === "h5" && [2, 5, 9, 14, 17, 23].includes(ago)) hit = true;
      if (hit) ensure(h.id)[date] = {};
    }
  }
  // Today's partial progress: one habit already checked in.
  ensure("h2")[dsOffset(0)] = { note: "上午已经喝完三杯，继续保持。" };
  ensure("h1")[dsOffset(-1)] = { note: "读到一句很喜欢的话：慢一点，也是在前进。" };
  ensure("h3")[dsOffset(-3)] = { note: "下班后快走了三十分钟，晚风很舒服。" };
  return { habits, checkins, meta: {} };
}

const HABIT_CSS = `
body{background:var(--bg);background-image:radial-gradient(circle at 86% -6%,var(--accent-faint),transparent 34%),radial-gradient(circle at 10% 100%,color-mix(in srgb,var(--accent-2) 9%,transparent),transparent 32%)}
.app{min-height:100vh}
.side{position:fixed;left:0;top:0;bottom:0;width:232px;background:var(--sidebar);color:var(--sidebar-ink);padding:30px 18px 22px;display:flex;flex-direction:column;z-index:20;overflow-y:auto}
.brand{display:flex;align-items:center;gap:11px;padding:0 7px;margin-bottom:36px}
.brand-mark{width:39px;height:39px;border-radius:14px 14px 14px 4px;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;flex:none;box-shadow:0 8px 20px rgba(0,0,0,.18)}
.brand-text strong{display:block;font-family:var(--font-serif);font-size:20px;line-height:1.2;font-weight:700;letter-spacing:.03em}
.brand-text span{font-size:9.5px;color:var(--sidebar-muted);letter-spacing:.17em;text-transform:uppercase}
.side-label{font-size:10px;letter-spacing:.16em;color:var(--sidebar-muted);padding:0 12px;margin-bottom:11px}
.nav{display:flex;flex-direction:column;gap:4px}
.nav-item{display:flex;align-items:center;gap:11px;width:100%;padding:10px 12px;border-radius:12px;font-size:13.5px;color:var(--sidebar-muted);text-align:left;transition:.18s}
.nav-item:hover{color:var(--sidebar-ink);background:rgba(255,255,255,.07)}
.nav-item.active{background:var(--accent);color:var(--on-accent);font-weight:680;box-shadow:0 8px 20px rgba(0,0,0,.18)}
.side-foot{margin-top:auto;padding-top:24px}
.side-note{border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:15px;background:rgba(255,255,255,.045);margin-bottom:13px}
.side-note strong{display:block;font-family:var(--font-serif);font-size:16px;font-weight:600;color:var(--sidebar-ink);margin-bottom:5px;letter-spacing:.02em}
.side-note p{font-size:11px;line-height:1.75;color:var(--sidebar-muted)}
.saved-pill{display:flex;align-items:center;gap:8px;color:var(--sidebar-muted);font-size:11px;padding:0 4px}
.saved-dot{width:7px;height:7px;border-radius:50%;background:#6DE0AD;box-shadow:0 0 0 4px rgba(109,224,173,.13)}
.main{margin-left:232px;padding:0 34px 64px;min-height:100vh}
.main-inner{max-width:1220px;margin:0 auto}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:23px 0 10px;flex-wrap:wrap}
.date-chip{display:inline-flex;align-items:center;gap:8px;font-size:12px;color:var(--muted);background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:8px 14px;box-shadow:var(--shadow-soft)}
.date-chip svg{color:var(--accent-deep)}
.top-actions{display:flex;align-items:center;gap:8px;margin-left:auto}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 15px;border-radius:12px;font-size:13px;font-weight:650;white-space:nowrap;transition:.18s;border:1px solid transparent}
.btn:active{transform:translateY(1px)}
.btn.primary{background:var(--accent);color:var(--on-accent);box-shadow:0 8px 18px color-mix(in srgb,var(--accent) 25%,transparent)}
.btn.primary:hover{filter:brightness(1.05);transform:translateY(-1px)}
.btn.ghost{background:var(--surface);border-color:var(--line);color:var(--ink);box-shadow:var(--shadow-soft)}
.btn.ghost:hover{border-color:var(--accent);color:var(--accent-deep)}
.btn.soft{background:var(--accent-soft);color:var(--accent-deep);border-color:transparent}
.btn.soft:hover{background:var(--accent);color:var(--on-accent)}
.btn.sm{height:32px;padding:0 11px;border-radius:9px;font-size:12px}
.icon-btn{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:10px;color:var(--muted);transition:.18s;flex:none}
.icon-btn:hover{background:var(--surface2);color:var(--ink)}
.hero{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:26px;background:linear-gradient(118deg,var(--surface) 20%,color-mix(in srgb,var(--accent) 10%,var(--surface)));border:1px solid var(--line);border-radius:calc(var(--radius) + 6px);padding:32px 34px;margin:14px 0 20px;box-shadow:var(--shadow);animation:morphIn .45s both}
.hero::before{content:"";position:absolute;right:-80px;top:-110px;width:300px;height:300px;border-radius:50%;background:color-mix(in srgb,var(--accent) 13%,transparent);pointer-events:none}
.hero::after{content:"";position:absolute;right:88px;bottom:-80px;width:150px;height:150px;border-radius:50%;border:1.5px dashed color-mix(in srgb,var(--accent) 32%,transparent);pointer-events:none}
.hero-copy{position:relative;z-index:1;max-width:690px}
.eyebrow{font-family:var(--font-mono);font-size:10.5px;letter-spacing:.15em;color:var(--accent-deep);font-weight:650;margin-bottom:11px}
.hero h1{font-family:var(--font-serif);font-size:clamp(30px,4vw,46px);line-height:1.2;letter-spacing:-.025em;font-weight:700}
.hero-sub{font-size:13px;color:var(--muted);line-height:1.75;margin-top:11px}
.hero-quote{display:inline-flex;align-items:center;gap:8px;margin-top:17px;padding:8px 13px;border-radius:999px;background:var(--accent-soft);color:var(--accent-deep);font-size:12px;font-family:var(--font-serif);letter-spacing:.02em;line-height:1.5}
.hero-ring{position:relative;z-index:1;flex:none;width:148px;height:148px}
.hero-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ring-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.ring-center strong{font-family:var(--font-latin);font-size:28px;font-weight:750;letter-spacing:-.035em;line-height:1.1}
.ring-center strong small{font-size:13px;color:var(--muted);font-weight:500}
.ring-center span{font-size:10.5px;color:var(--muted);margin-top:4px}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:20px}
.stat-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:17px 18px 15px;position:relative;overflow:hidden;box-shadow:var(--shadow-soft);animation:morphIn .42s both}
.stat-card::after{content:"";position:absolute;right:-28px;top:-28px;width:86px;height:86px;border-radius:50%;background:var(--accent-faint)}
.stat-top{display:flex;align-items:center;justify-content:space-between;color:var(--muted);font-size:12px;margin-bottom:9px;position:relative;z-index:1}
.stat-icon{width:32px;height:32px;border-radius:10px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center}
.stat-value{font-family:var(--font-latin);font-size:27px;line-height:1.15;font-weight:750;letter-spacing:-.035em;position:relative;z-index:1;font-variant-numeric:tabular-nums}
.stat-value small{font-size:12px;font-weight:500;color:var(--muted);margin-left:3px;letter-spacing:0}
.stat-hint{font-size:11.5px;color:var(--muted);margin-top:6px;line-height:1.55}
.stat-hint b{color:var(--accent-deep);font-weight:650}
.section{scroll-margin-top:20px;margin-bottom:27px;animation:morphIn .4s both}
.section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:13px;padding:0 2px}
.section-head h2{font-size:18px;font-weight:750;letter-spacing:-.02em;display:flex;align-items:center;gap:9px}
.section-head h2 svg{color:var(--accent-deep)}
.section-head p{font-size:12px;color:var(--muted);margin-top:4px;line-height:1.6}
.section-tools{display:flex;align-items:center;gap:7px;flex:none}
.habit-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(285px,1fr));gap:14px}
.habit-card{position:relative;overflow:hidden;border:1px solid color-mix(in srgb,var(--hcolor) 28%,var(--line));border-radius:calc(var(--radius) + 2px);padding:19px 19px 16px;background:color-mix(in srgb,var(--hcolor) 13%,var(--surface));box-shadow:var(--shadow-soft);transition:.22s;animation:morphIn .35s both;display:flex;flex-direction:column;min-height:196px}
.theme-dark .habit-card{background:color-mix(in srgb,var(--hcolor) 9%,var(--surface));border-color:color-mix(in srgb,var(--hcolor) 25%,var(--line))}
.habit-card:hover{transform:translateY(-3px);box-shadow:var(--shadow)}
.habit-card.done{border-color:color-mix(in srgb,var(--hcolor) 55%,var(--line))}
.habit-card::after{content:"";position:absolute;right:-34px;top:-34px;width:116px;height:116px;border-radius:50%;background:color-mix(in srgb,var(--hcolor) 14%,transparent);pointer-events:none}
.habit-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px;position:relative;z-index:1}
.habit-icon{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:var(--hcolor);color:#fff;box-shadow:0 6px 14px color-mix(in srgb,var(--hcolor) 30%,transparent)}
.habit-tools{display:flex;gap:2px;opacity:.65;transition:.15s}
.habit-card:hover .habit-tools{opacity:1}
.habit-tools .icon-btn{width:29px;height:29px}
.habit-name{font-size:16px;font-weight:730;letter-spacing:-.015em;line-height:1.4;position:relative;z-index:1}
.habit-encourage{font-family:var(--font-serif);font-size:12.5px;color:var(--muted);line-height:1.7;margin-top:5px;position:relative;z-index:1;flex:1}
.habit-tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;position:relative;z-index:1}
.habit-tag{font-size:10px;font-weight:550;padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--hcolor) 15%,var(--surface));color:color-mix(in srgb,var(--hcolor) 70%,var(--ink));display:inline-flex;align-items:center;gap:4px}
.habit-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:13px;border-top:1px dashed color-mix(in srgb,var(--hcolor) 26%,var(--line));position:relative;z-index:1}
.check-btn{display:inline-flex;align-items:center;gap:8px;padding:8px 14px 8px 9px;border-radius:999px;background:var(--surface);border:1.5px solid color-mix(in srgb,var(--hcolor) 42%,var(--line));font-size:12.5px;font-weight:680;color:var(--ink);transition:.2s;box-shadow:0 3px 10px rgba(0,0,0,.04)}
.check-btn:hover{border-color:var(--hcolor);transform:translateY(-1px)}
.check-btn .ck-circle{width:25px;height:25px;border-radius:50%;border:2px solid var(--hcolor);display:grid;place-items:center;color:transparent;transition:.2s;flex:none}
.check-btn.checked{background:var(--hcolor);border-color:var(--hcolor);color:#fff;box-shadow:0 6px 16px color-mix(in srgb,var(--hcolor) 30%,transparent)}
.check-btn.checked .ck-circle{background:rgba(255,255,255,.22);border-color:transparent;color:#fff;animation:morphPop .35s both}
.habit-streak{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--muted);font-weight:550;white-space:nowrap}
.habit-streak svg{color:var(--hcolor)}
.habit-note{margin-top:10px;position:relative;z-index:1}
.habit-note input{width:100%;border:none;border-bottom:1px dashed color-mix(in srgb,var(--hcolor) 35%,var(--line));background:transparent;padding:6px 2px;font-size:11.5px;color:var(--muted);transition:.15s}
.habit-note input:focus{border-color:var(--hcolor);color:var(--ink)}
.habit-note input::placeholder{color:var(--muted);opacity:.75}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:48px 24px;background:var(--surface);border:1.5px dashed var(--line);border-radius:var(--radius);color:var(--muted)}
.empty-icon{width:56px;height:56px;border-radius:18px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center;margin-bottom:14px}
.empty h3{font-size:16px;color:var(--ink);font-weight:700;margin-bottom:6px}
.empty p{font-size:12.5px;max-width:330px;line-height:1.75;margin-bottom:16px}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 2px);padding:22px 24px;box-shadow:var(--shadow-soft);animation:morphIn .42s both}
.week-nav{display:flex;align-items:center;gap:4px;background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:3px}
.week-nav button{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;color:var(--muted);transition:.15s}
.week-nav button:hover:not(:disabled){background:var(--surface);color:var(--ink)}
.week-nav button:disabled{opacity:.3;cursor:not-allowed}
.week-range{font-family:var(--font-latin);font-size:11.5px;font-weight:650;padding:0 5px;min-width:126px;text-align:center}
.week-scroll{overflow-x:auto;padding-bottom:4px}
.week-grid{display:grid;grid-template-columns:minmax(134px,1.5fr) repeat(7,minmax(40px,1fr)) 46px;gap:6px 5px;align-items:center;min-width:620px}
.wk-head{text-align:center;padding:4px 0 7px}
.wk-head .wd{display:block;font-size:10.5px;color:var(--muted);margin-bottom:3px}
.wk-head .wn{display:inline-grid;place-items:center;width:27px;height:27px;font-family:var(--font-latin);font-size:12px;font-weight:600;border-radius:50%;color:var(--muted)}
.wk-head.today .wn{background:var(--accent);color:var(--on-accent)}
.wk-head.future{opacity:.45}
.wk-label{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 0}
.wk-dot{width:28px;height:28px;border-radius:9px;display:grid;place-items:center;flex:none;color:#fff}
.wk-name{font-size:12.5px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wk-cell{width:100%;aspect-ratio:1.45/1;min-height:33px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg);display:grid;place-items:center;color:transparent;transition:.16s;margin:0 auto;max-width:52px}
.wk-cell:hover:not(:disabled){border-color:var(--hcolor)}
.wk-cell.checked{background:color-mix(in srgb,var(--hcolor) 82%,var(--surface));border-color:transparent;color:#fff;box-shadow:0 4px 10px color-mix(in srgb,var(--hcolor) 24%,transparent)}
.wk-cell.today{border-color:var(--accent);border-style:dashed}
.wk-cell.today.checked{border-style:solid}
.wk-cell:disabled{opacity:.35;cursor:not-allowed;background:transparent}
.wk-total{font-family:var(--font-mono);font-size:10.5px;color:var(--muted);text-align:center}
.wk-total b{color:var(--ink);font-weight:650}
.week-foot{display:flex;align-items:center;justify-content:flex-end;gap:14px;margin-top:14px;padding-top:13px;border-top:1px dashed var(--line);font-size:11px;color:var(--muted)}
.legend-inline{display:inline-flex;align-items:center;gap:5px}
.legend-dot{width:9px;height:9px;border-radius:3px;display:inline-block}
.heat-wrap{display:flex;gap:12px;align-items:flex-start}
.heat-weekdays{display:grid;grid-template-rows:repeat(7,13px);gap:4px;font-size:9.5px;color:var(--muted);padding-top:17px;flex:none;line-height:13px}
.heat-scroll{overflow-x:auto;flex:1;padding-bottom:4px}
.heat-months{display:grid;grid-auto-flow:column;grid-auto-columns:13px;gap:4px;font-size:9.5px;color:var(--muted);margin-bottom:4px;min-width:max-content}
.heat-months span{white-space:nowrap;overflow:visible}
.heat-grid{display:grid;grid-template-rows:repeat(7,13px);grid-auto-flow:column;grid-auto-columns:13px;gap:4px;min-width:max-content}
.heat-cell{width:13px;height:13px;border-radius:3px;background:var(--surface2);transition:.15s}
.heat-cell:hover{outline:2px solid var(--accent);outline-offset:1px}
.heat-cell.future{background:transparent;box-shadow:inset 0 0 0 1px var(--line)}
.heat-cell.l1{background:color-mix(in srgb,var(--accent) 24%,var(--surface2))}
.heat-cell.l2{background:color-mix(in srgb,var(--accent) 46%,var(--surface2))}
.heat-cell.l3{background:color-mix(in srgb,var(--accent) 72%,var(--surface2))}
.heat-cell.l4{background:var(--accent)}
.heat-legend{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;padding-top:13px;border-top:1px dashed var(--line);font-size:11px;color:var(--muted);flex-wrap:wrap}
.heat-scale{display:flex;align-items:center;gap:4px}
.heat-scale i{width:11px;height:11px;border-radius:3px;display:inline-block}
.report-layout{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:20px;align-items:center}
.report-paper{background:var(--bg);border:1px dashed var(--line);border-radius:16px;padding:20px 22px;position:relative}
.report-paper::before{content:"“";position:absolute;right:18px;top:4px;font-family:var(--font-serif);font-size:70px;line-height:1;color:var(--accent-soft);pointer-events:none}
.report-title{font-family:var(--font-serif);font-size:18px;font-weight:700;margin-bottom:10px;letter-spacing:.01em}
.report-text{font-size:13px;line-height:1.95;color:var(--ink);white-space:pre-wrap;opacity:.88;position:relative;z-index:1}
.report-aside{display:flex;flex-direction:column;align-items:center;gap:10px;min-width:130px}
.report-badge{width:84px;height:84px;border-radius:50%;border:1.5px dashed var(--accent);display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--accent-deep);background:var(--accent-faint)}
.report-badge strong{font-family:var(--font-latin);font-size:21px;font-weight:750;line-height:1.1}
.report-badge span{font-size:9.5px;margin-top:2px}
.modal-layer{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(20,14,8,.42);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:.2s}
.modal-layer.open{opacity:1;pointer-events:auto}
.modal-card{width:min(530px,100%);max-height:calc(100vh - 40px);overflow-y:auto;background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 4px);padding:25px;box-shadow:0 30px 80px rgba(0,0,0,.28);transform:translateY(10px) scale(.98);transition:.22s}
.modal-layer.open .modal-card{transform:none}
.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}
.modal-title{font-size:21px;font-weight:750;letter-spacing:-.02em;font-family:var(--font-serif)}
.modal-sub{font-size:12px;color:var(--muted);margin-top:5px;line-height:1.6}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px 15px}
.field{display:flex;flex-direction:column;gap:6px}
.field.span-2{grid-column:span 2}
.field label{font-size:11.5px;font-weight:650}
.field input,.field select{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-size:13px;color:var(--ink)}
.field select{appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23777' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center;padding-right:30px}
.field input:focus,.field select:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);background:var(--surface)}
.form-error{font-size:12px;color:var(--danger);margin-top:11px;display:none}
.form-error.show{display:block}
.modal-foot{display:flex;justify-content:flex-end;gap:9px;margin-top:21px;padding-top:16px;border-top:1px solid var(--line)}
.manage-list{display:flex;flex-direction:column;gap:8px}
.manage-row{display:flex;align-items:center;gap:11px;padding:11px 13px;border-radius:13px;background:var(--bg);border:1px solid var(--line)}
.manage-icon{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;color:#fff;flex:none}
.manage-info{flex:1;min-width:0}
.manage-info strong{display:block;font-size:13px;font-weight:680}
.manage-info span{font-size:11px;color:var(--muted)}
.manage-section{font-size:10.5px;letter-spacing:.1em;color:var(--muted);font-weight:650;margin:14px 0 7px}
.manage-section:first-child{margin-top:0}
.toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);background:var(--ink);color:var(--surface);padding:11px 18px;border-radius:999px;font-size:12.5px;font-weight:600;z-index:80;opacity:0;pointer-events:none;transition:.25s;box-shadow:0 14px 36px rgba(0,0,0,.22);max-width:calc(100vw - 36px);text-align:center}
.toast.show{opacity:1;transform:translate(-50%,0)}
.toast.err{background:var(--danger);color:#fff}
@media (max-width:1080px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.hero{padding:27px 26px}.hero-ring{width:128px;height:128px}}
@media (max-width:900px){.side{position:sticky;top:0;bottom:auto;width:100%;height:auto;flex-direction:row;align-items:center;padding:10px 14px;gap:10px;overflow-x:auto}.brand{margin-bottom:0;padding:0;flex:none}.brand-mark{width:32px;height:32px}.brand-text span,.side-label,.side-foot{display:none}.brand-text strong{font-size:17px;white-space:nowrap}.nav{flex-direction:row;margin-left:8px;gap:4px}.nav-item{padding:8px 10px;font-size:12px;white-space:nowrap;width:auto}.main{margin-left:0;padding:0 18px 44px}.topbar{padding-top:16px}.hero{flex-direction:column;align-items:flex-start;gap:20px}.hero-ring{position:absolute;right:20px;top:20px;width:96px;height:96px}.ring-center strong{font-size:20px}.ring-center span{font-size:9px}.hero-copy{padding-right:88px}.hero h1{font-size:29px}}
@media (max-width:640px){.hero-copy{padding-right:0}.hero-ring{position:static;width:112px;height:112px;align-self:flex-end;margin-top:-4px}.hero h1{font-size:28px}.hero{padding:23px 20px}.stats{grid-template-columns:1fr 1fr}.panel{padding:18px 16px}.report-layout{grid-template-columns:1fr}.report-aside{flex-direction:row;justify-content:flex-start}.top-actions .btn.ghost span{display:none}.form-grid{grid-template-columns:1fr}.field.span-2{grid-column:span 1}.modal-card{padding:20px}.habit-grid{grid-template-columns:1fr}.section-head{flex-direction:column;align-items:flex-start;gap:9px}}
`;

const HABIT_JS = `
(function(){
'use strict';
var CFG=__CONFIG__;
var SEED=__SEED__;
var ICONS=__ICONS__;
var DATA_MODE=__DATA_MODE__;
var STORE_KEY=CFG.storageKey;
var $=function(s,root){return (root||document).querySelector(s);};
var $$=function(s,root){return Array.prototype.slice.call((root||document).querySelectorAll(s));};
function ic(name){return ICONS[name]||'';}
function esc(v){return String(v===undefined||v===null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function clone(v){return JSON.parse(JSON.stringify(v));}
function pad(n){return String(n).padStart(2,'0');}
function loadState(){try{var raw=localStorage.getItem(STORE_KEY);if(raw){var p=JSON.parse(raw);if(p&&Array.isArray(p.habits)&&p.checkins)return {habits:p.habits,checkins:p.checkins,meta:p.meta||{}};}}catch(e){}return clone(SEED);}
var state=loadState();
if(!state.meta)state.meta={};
var ui={weekOffset:0,editingId:null};
var COLORS=[['#E06A4A','陶土橙'],['#718C72','鼠尾草绿'],['#D9A441','暖阳黄'],['#6B93B8','雾霭蓝'],['#9A85C7','丁香紫'],['#D4829C','玫瑰粉']];
var ICON_OPTIONS=[['sun','晨光'],['book','阅读'],['heart','关爱'],['fire','运动'],['leaf','自然'],['moon','睡眠'],['note','记录'],['coffee','饮食'],['target','目标'],['sparkles','小确幸']];
var FREQS=['每天','工作日','每周 3 次','每周 5 次'];
var QUOTES=['你不必一下子变得很好，只要今天比昨天多走一小步。','坚持不是绷紧的弦，而是温柔地回到自己的节奏。','把大事拆成今天能完成的一小件，就已经很了不起。','慢一点没关系，只要方向是自己喜欢的。','每一次微小的完成，都在悄悄塑造明天的你。','状态不好的时候，做一件最小的事也算胜利。','照顾好自己的节奏，比追赶别人的进度更重要。'];
function todayStr(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function dateObj(ds){var p=String(ds).split('-');return new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));}
function fmtDate(ds){var d=(ds instanceof Date)?ds:dateObj(ds);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function addDays(ds,n){var d=dateObj(ds);d.setDate(d.getDate()+n);return fmtDate(d);}
function dateLabel(ds){var d=dateObj(ds);return (d.getMonth()+1)+'月'+d.getDate()+'日';}
function weekday(ds){return ['周日','周一','周二','周三','周四','周五','周六'][dateObj(ds).getDay()];}
function saveState(){try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){showToast('保存失败：当前环境不支持本地存储','err');}}
var toastTimer=null;
function showToast(msg,type){var el=$('#toast');el.textContent=msg;el.className='toast show'+(type==='err'?' err':'');clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.className='toast'+(type==='err'?' err':'');},2500);}
function activeHabits(){return state.habits.filter(function(h){return !h.archived;});}
function findHabit(id){for(var i=0;i<state.habits.length;i++){if(state.habits[i].id===id)return state.habits[i];}return null;}
function checked(id,date){return !!(state.checkins[id]&&state.checkins[id][date]);}
function getNote(id,date){return (state.checkins[id]&&state.checkins[id][date]&&state.checkins[id][date].note)||'';}
function todayDone(){var a=activeHabits();return a.filter(function(h){return checked(h.id,todayStr());}).length;}
function streakFor(id){var d=todayStr();if(!checked(id,d))d=addDays(d,-1);var n=0;while(checked(id,d)){n++;d=addDays(d,-1);if(n>3650)break;}return n;}
function bestStreak(id){var dates=Object.keys(state.checkins[id]||{}).filter(function(d){return state.checkins[id][d]&&checked(id,d);}).sort();var best=0,run=0,prev=null;dates.forEach(function(d){if(prev&&addDays(prev,1)===d)run++;else run=1;if(run>best)best=run;prev=d;});return best;}
function monthPrefix(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1);}
function weekStart(ds,offsetWeeks){var d=dateObj(ds);var dow=(d.getDay()+6)%7;d.setDate(d.getDate()-dow+(offsetWeeks||0)*7);return fmtDate(d);}
function weekDates(offset){var start=weekStart(todayStr(),offset);var arr=[];for(var i=0;i<7;i++)arr.push(addDays(start,i));return arr;}
function countBetween(id,from,to){var c=0;var d=from;var guard=0;while(d<=to&&guard<5000){if(checked(id,d))c++;d=addDays(d,1);guard++;}return c;}
function allCheckinCount(from,to){var c=0;activeHabits().forEach(function(h){c+=countBetween(h.id,from,to);});return c;}

function heroHtml(){
  var d=new Date();var active=activeHabits();var done=active.filter(function(h){return checked(h.id,todayStr());}).length;var total=active.length;var pct=total?done/total:0;var circ=2*Math.PI*54;var dash=circ*pct;
  var dayIndex=Math.floor((d.getTime()-new Date(d.getFullYear(),0,0).getTime())/86400000);
  var ring='<div class="hero-ring"><svg viewBox="0 0 140 140" role="img" aria-label="今日完成进度"><circle cx="70" cy="70" r="54" fill="none" stroke="var(--surface2)" stroke-width="12"></circle><circle cx="70" cy="70" r="54" fill="none" stroke="var(--accent)" stroke-width="12" stroke-linecap="round" stroke-dasharray="'+dash.toFixed(2)+' '+(circ-dash).toFixed(2)+'"></circle></svg><div class="ring-center"><strong>'+done+'<small>/'+total+'</small></strong><span>今日已完成</span></div></div>';
  return '<section class="hero"><div class="hero-copy"><div class="eyebrow">DAILY RITUAL · '+dateLabel(todayStr())+' '+weekday(todayStr())+'</div><h1>'+esc(CFG.tagline)+'</h1><p class="hero-sub">'+esc(CFG.appName)+' · 今天也为自己留一点时间，做一件让明天更好的小事。</p><span class="hero-quote" data-morph-feature="quote">'+ic('sun')+' 今日一句：'+QUOTES[dayIndex%QUOTES.length]+'</span></div>'+ring+'</section>';
}
function statsHtml(){
  var active=activeHabits();if(!active.length)return '';
  var bestCur=0,bestCurName='';var bestEver=0,bestEverName='';
  active.forEach(function(h){var s=streakFor(h.id);if(s>bestCur){bestCur=s;bestCurName=h.name;}var b=bestStreak(h.id);if(b>bestEver){bestEver=b;bestEverName=h.name;}});
  var mp=monthPrefix();var monthCount=0;var d=new Date();var guard=0;while(fmtDate(d).slice(0,7)===mp&&guard<40){var ds=fmtDate(d);active.forEach(function(h){if(checked(h.id,ds))monthCount++;});d.setDate(d.getDate()-1);guard++;}
  var from30=addDays(todayStr(),-29);var done30=allCheckinCount(from30,todayStr());var pct30=Math.round(done30/(active.length*30)*100);
  return '<div class="stats" data-morph-feature="streak"><div class="stat-card"><div class="stat-top"><span>当前最长连续</span><span class="stat-icon">'+ic('fire')+'</span></div><div class="stat-value">'+bestCur+'<small>天</small></div><div class="stat-hint">'+(bestCur?'来自「<b>'+esc(bestCurName)+'</b>」，今天也继续吧':'从今天的一次打卡开始积累')+'</div></div><div class="stat-card" style="animation-delay:.04s"><div class="stat-top"><span>历史最佳连续</span><span class="stat-icon">'+ic('target')+'</span></div><div class="stat-value">'+bestEver+'<small>天</small></div><div class="stat-hint">'+(bestEver?'「'+esc(bestEverName)+'」曾做到过，你可以再次做到':'每一次坚持都会刷新这里的记录')+'</div></div><div class="stat-card" style="animation-delay:.08s"><div class="stat-top"><span>本月打卡</span><span class="stat-icon">'+ic('checkCircle')+'</span></div><div class="stat-value">'+monthCount+'<small>次</small></div><div class="stat-hint">'+esc((new Date().getMonth()+1)+'月')+'以来，每个小勾都算数</div></div><div class="stat-card" style="animation-delay:.12s"><div class="stat-top"><span>近 30 天完成率</span><span class="stat-icon">'+ic('trend')+'</span></div><div class="stat-value">'+pct30+'<small>%</small></div><div class="stat-hint">'+done30+' 次打卡 / 30 天 · '+(pct30>=70?'<b>节奏很稳</b>':'慢慢找到自己的节奏')+'</div></div></div>';
}
function habitCardHtml(h,index){
  var done=checked(h.id,todayStr());var streak=streakFor(h.id);
  var freq=DATA_MODE==='minimal'?'':(DATA_MODE==='plus'&&h.frequency?h.frequency:'');
  var enc=DATA_MODE!=='minimal'&&h.encouragement?'<div class="habit-encourage">'+esc(h.encouragement)+'</div>':'<div class="habit-encourage"></div>';
  var note=DATA_MODE==='plus'&&done?'<div class="habit-note"><input type="text" data-note-habit="'+esc(h.id)+'" maxlength="80" placeholder="写一句今日感受…" value="'+esc(getNote(h.id,todayStr()))+'"></div>':'';
  return '<article class="habit-card'+(done?' done':'')+'" style="--hcolor:'+esc(h.color)+';animation-delay:'+Math.min(index*45,225)+'ms"><div class="habit-top"><span class="habit-icon">'+ic(h.icon||'sparkles')+'</span><span class="habit-tools"><button type="button" class="icon-btn" data-action="edit-habit" data-id="'+esc(h.id)+'" aria-label="编辑习惯" title="编辑">'+ic('edit')+'</button><button type="button" class="icon-btn" data-action="archive-habit" data-id="'+esc(h.id)+'" aria-label="归档习惯" title="归档">'+ic('archive')+'</button></span></div><h3 class="habit-name">'+esc(h.name)+'</h3>'+enc+'<div class="habit-tags">'+(freq?'<span class="habit-tag">'+ic('calendar')+' '+esc(freq)+'</span>':'')+'<span class="habit-tag">'+ic('sparkles')+' 已坚持 '+streak+' 天</span></div><div class="habit-foot"><button type="button" class="check-btn'+(done?' checked':'')+'" data-action="toggle-today" data-id="'+esc(h.id)+'" aria-pressed="'+(done?'true':'false')+'"><span class="ck-circle">'+ic('check')+'</span>'+(done?'今日已完成':'点一下，完成打卡')+'</button><span class="habit-streak">'+ic('fire')+' 连续 '+streak+' 天</span></div>'+note+'</article>';
}
function todaySection(){
  var active=activeHabits();
  var body=active.length?'<div class="habit-grid">'+active.map(habitCardHtml).join('')+'</div>':'<div class="empty"><div class="empty-icon">'+ic('sun')+'</div><h3>还没有正在进行的习惯</h3><p>从一件很小、今天就能做到的事开始吧。比如读两页书，或者喝一杯水。</p><div style="display:flex;gap:8px"><button type="button" class="btn primary sm" data-action="new-habit">'+ic('plus')+' 新建习惯</button><button type="button" class="btn ghost sm" data-action="manage-habits">查看已归档</button></div></div>';
  return '<section class="section" id="today"><div class="section-head"><div><h2>'+ic('sun')+' 今天要做的</h2><p>一天一次，点一下就算完成。不必完美，只要出现。</p></div></div>'+body+'</section>';
}
function weekSection(){
  var dates=weekDates(ui.weekOffset);var active=activeHabits();var today=todayStr();
  var heads='<div></div>'+dates.map(function(ds){var isToday=ds===today;var future=ds>today;return '<div class="wk-head'+(isToday?' today':'')+(future?' future':'')+'"><span class="wd">'+weekday(ds).replace('周','')+'</span><span class="wn">'+Number(ds.slice(8,10))+'</span></div>';}).join('')+'<div class="wk-head"><span class="wd">达成</span></div>';
  var rows='';
  active.forEach(function(h){var total=dates.filter(function(ds){return checked(h.id,ds);}).length;rows+='<div class="wk-label"><span class="wk-dot" style="background:'+esc(h.color)+'">'+ic(h.icon||'sparkles')+'</span><span class="wk-name">'+esc(h.name)+'</span></div>'+dates.map(function(ds){var ck=checked(h.id,ds);var future=ds>today;return '<button type="button" class="wk-cell'+(ck?' checked':'')+(ds===today?' today':'')+'" style="--hcolor:'+esc(h.color)+'" data-action="toggle-cell" data-habit="'+esc(h.id)+'" data-date="'+ds+'"'+(future?' disabled':'')+' title="'+dateLabel(ds)+(ck?' · 已完成':' · 未完成')+'" aria-label="'+esc(h.name)+' '+dateLabel(ds)+(ck?' 已完成':' 未完成')+'">'+ic('check')+'</button>';}).join('')+'<div class="wk-total"><b>'+total+'</b>/7</div>';});
  if(!active.length)rows='<div style="grid-column:1/-1;padding:22px;text-align:center;color:var(--muted);font-size:12.5px">新建习惯后，这里会出现你的一周打卡矩阵。</div>';
  var start=dates[0],end=dates[6];var range=dateLabel(start)+(start.slice(0,4)!==end.slice(0,4)?' '+start.slice(0,4):'')+' – '+dateLabel(end);
  return '<section class="section" id="week"><div class="section-head"><div><h2>'+ic('calendar')+' 本周打卡矩阵</h2><p>过去的日子可以补记，未来的日子留给未来的你。</p></div><div class="section-tools"><div class="week-nav"><button type="button" data-action="prev-week" aria-label="上一周">'+ic('chevronLeft')+'</button><span class="week-range">'+(ui.weekOffset===0?'本周 · ':'')+range+'</span><button type="button" data-action="next-week" aria-label="下一周"'+(ui.weekOffset>=0?' disabled':'')+'>'+ic('chevronRight')+'</button></div></div></div><div class="panel"><div class="week-scroll"><div class="week-grid">'+heads+rows+'</div></div><div class="week-foot"><span class="legend-inline"><i class="legend-dot" style="background:var(--accent);border-radius:50%"></i>已打卡</span><span class="legend-inline"><i class="legend-dot" style="box-shadow:inset 0 0 0 1.5px var(--line);background:var(--bg)"></i>未打卡</span><span>点击格子可补记或撤销</span></div></div></section>';
}
function heatmapSection(){
  var active=activeHabits();if(!active.length)return '';
  var today=todayStr();var todayDate=dateObj(today);var dow=(todayDate.getDay()+6)%7;var curMonday=addDays(today,-dow);var start=addDays(curMonday,-11*7);var total=0;var cells='';var months={};
  for(var w=0;w<12;w++){for(var d=0;d<7;d++){var ds=addDays(start,w*7+d);var date=dateObj(ds);if(d===0||date.getDate()===1){var mk=ds.slice(0,7);if(!months[w])months[w]=(date.getMonth()+1)+'月';}if(ds>today){cells+='<span class="heat-cell future" title="'+dateLabel(ds)+'"></span>';continue;}var count=active.filter(function(h){return checked(h.id,ds);}).length;var ratio=count/active.length;var level=count===0?0:ratio<0.34?1:ratio<0.67?2:ratio<1?3:4;total+=count;cells+='<span class="heat-cell l'+level+'" title="'+dateLabel(ds)+' '+weekday(ds)+' · 完成 '+count+'/'+active.length+' 个习惯"></span>';}}
  var monthRow='';for(var w2=0;w2<12;w2++){monthRow+='<span>'+(months[w2]||'')+'</span>';}
  return '<section class="section" id="heatmap" data-morph-feature="heatmap"><div class="section-head"><div><h2>'+ic('fire')+' 坚持热力图</h2><p>最近 12 周，颜色越深代表那一天完成得越多。</p></div></div><div class="panel"><div class="heat-wrap"><div class="heat-weekdays"><span>一</span><span></span><span>三</span><span></span><span>五</span><span></span><span>日</span></div><div class="heat-scroll"><div class="heat-months">'+monthRow+'</div><div class="heat-grid">'+cells+'</div></div></div><div class="heat-legend"><span>过去 12 周共打卡 <b style="color:var(--ink)">'+total+'</b> 次，每一天都算数。</span><span class="heat-scale">少 <i style="background:var(--surface2)"></i><i style="background:color-mix(in srgb,var(--accent) 24%,var(--surface2))"></i><i style="background:color-mix(in srgb,var(--accent) 46%,var(--surface2))"></i><i style="background:color-mix(in srgb,var(--accent) 72%,var(--surface2))"></i><i style="background:var(--accent)"></i> 多</span></div></div></section>';
}
function reportData(){
  var dates=weekDates(0);var today=todayStr();var past=dates.filter(function(ds){return ds<=today;});var active=activeHabits();
  var per=active.map(function(h){var c=0;past.forEach(function(ds){if(checked(h.id,ds))c++;});return {habit:h,count:c,total:past.length};}).sort(function(a,b){return b.count-a.count;});
  var done=per.reduce(function(s,p){return s+p.count;},0);var possible=active.length*past.length;var rate=possible?Math.round(done/possible*100):0;
  return {dates:dates,done:done,possible:possible,rate:rate,per:per};
}
function reportText(){
  var r=reportData();var lines=[];lines.push('【本周复盘】'+dateLabel(r.dates[0])+' – '+dateLabel(r.dates[6]));lines.push('本周我完成了 '+r.done+' 次打卡，整体完成率 '+r.rate+'%。');
  if(r.per.length){var top=r.per[0];lines.push('做得最好的是「'+top.habit.name+'」，完成了 '+top.count+'/'+top.total+' 天。');if(r.per.length>1){var low=r.per[r.per.length-1];if(low.count<low.total)lines.push('「'+low.habit.name+'」还有提升空间，下周为它留一个更小的开始。');}}
  lines.push(r.rate>=75?'这一周节奏很稳，记得谢谢坚持的自己。':'偶尔中断也没关系，愿意回来就是坚持的一部分。');return lines.join('\\n');
}
function reportSection(){
  var r=reportData();if(!activeHabits().length)return '';
  return '<section class="section" id="report" data-morph-feature="report"><div class="section-head"><div><h2>'+ic('note')+' 本周复盘卡片</h2><p>根据本周真实打卡记录自动生成，可以复制下来作为周记。</p></div></div><div class="panel"><div class="report-layout"><div class="report-paper"><div class="report-title">写给这一周的你</div><div class="report-text" id="reportText">'+esc(reportText())+'</div></div><div class="report-aside"><div class="report-badge"><strong>'+r.rate+'%</strong><span>本周完成率</span></div><button type="button" class="btn soft sm" data-action="copy-report">'+ic('copy')+' 复制复盘</button></div></div></div></section>';
}
function render(){
  var active=activeHabits();var stats=statsHtml();$('#content').innerHTML=heroHtml()+stats+todaySection()+weekSection()+heatmapSection()+reportSection();
  var pending=active.filter(function(h){return checked(h.id,todayStr());}).length;
  $$('.nav-item').forEach(function(b){b.classList.remove('active');});var first=$('.nav-item[data-target="today"]');if(first)first.classList.add('active');
  saveState();
}
function refresh(){render();}
function toggleCheckin(id,date){
  var h=findHabit(id);if(!h||h.archived)return;if(date>todayStr()){showToast('未来的日子还不能打卡哦','info');return;}
  if(!state.checkins[id])state.checkins[id]={};
  if(state.checkins[id][date]){delete state.checkins[id][date];saveState();refresh();showToast(date===todayStr()?'已撤销今日打卡，按自己的节奏来':'已撤销 '+dateLabel(date)+' 的打卡记录','info');}
  else{state.checkins[id][date]={note:''};saveState();refresh();showToast('打卡成功！「'+h.name+'」'+(date===todayStr()?'今日已完成':'已补记 '+dateLabel(date)),'success');}
}
function archiveHabit(id){var h=findHabit(id);if(!h)return;if(!window.confirm('确定归档「'+h.name+'」吗？归档后不再出现在打卡清单，历史记录仍会保留，可随时恢复。'))return;h.archived=true;saveState();refresh();showToast('已归档「'+h.name+'」，可在管理习惯中恢复','success');}
function restoreHabit(id){var h=findHabit(id);if(!h)return;h.archived=false;saveState();if($('#manageLayer').classList.contains('open'))renderManager();refresh();showToast('已恢复「'+h.name+'」','success');}
function fieldHtml(label,inner,full){return '<div class="field'+(full?' span-2':'')+'"><label>'+label+'</label>'+inner+'</div>';}
function openHabitModal(id){
  ui.editingId=id||null;var h=id?findHabit(id):null;
  var fields='';
  fields+=fieldHtml('习惯名称', '<input name="name" type="text" maxlength="24" placeholder="例如：每天读 10 页书" value="'+esc(h?h.name:'')+'" required>', true);
  if(DATA_MODE!=='minimal'){
    fields+=fieldHtml('图标','<select name="icon">'+ICON_OPTIONS.map(function(it){return '<option value="'+it[0]+'"'+((h?h.icon:'sun')===it[0]?' selected':'')+'>'+it[1]+'</option>';}).join('')+'</select>','');
    fields+=fieldHtml('卡片颜色','<select name="color">'+COLORS.map(function(it){return '<option value="'+it[0]+'"'+((h?h.color:'#E06A4A')===it[0]?' selected':'')+'>'+it[1]+'</option>';}).join('')+'</select>','');
    fields+=fieldHtml('期望频率','<select name="frequency">'+FREQS.map(function(f){return '<option value="'+f+'"'+((h?h.frequency:'每天')===f?' selected':'')+'>'+f+'</option>';}).join('')+'</select>','');
    fields+=fieldHtml('一句鼓励语','<input name="encouragement" type="text" maxlength="40" placeholder="做到时，想对自己说什么？" value="'+esc(h?h.encouragement:'')+'">','');
  }
  $('#habitFields').innerHTML=fields;$('#habitModalTitle').textContent=h?'编辑习惯':'新建一个小习惯';$('#habitModalSub').textContent=h?'调整后立即生效，过去的打卡记录不会改变。':'从一个今天就能做到的小动作开始，比宏大的目标更容易坚持。';$('#habitError').classList.remove('show');$('#habitLayer').classList.add('open');setTimeout(function(){var el=$('#habitFields [name="name"]');if(el)el.focus();},80);
}
function closeHabitModal(){$('#habitLayer').classList.remove('open');ui.editingId=null;}
function saveHabit(e){
  e.preventDefault();var fd=new FormData(e.target);var name=String(fd.get('name')||'').trim();var err=$('#habitError');if(!name){err.textContent='请给这个习惯起一个名字。';err.classList.add('show');return;}if(name.length>24){err.textContent='习惯名称请控制在 24 个字以内。';err.classList.add('show');return;}
  if(ui.editingId){var h=findHabit(ui.editingId);if(!h){err.textContent='这个习惯已经不存在了。';err.classList.add('show');return;}h.name=name;if(DATA_MODE!=='minimal'){h.icon=String(fd.get('icon')||h.icon);h.color=String(fd.get('color')||h.color);h.frequency=String(fd.get('frequency')||h.frequency);h.encouragement=String(fd.get('encouragement')||'').trim();}saveState();closeHabitModal();refresh();showToast('已保存「'+name+'」的修改','success');}
  else{var nh={id:'h_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:name,icon:DATA_MODE==='minimal'?'sparkles':String(fd.get('icon')||'sun'),color:DATA_MODE==='minimal'?'#E06A4A':String(fd.get('color')||'#E06A4A'),frequency:DATA_MODE==='minimal'?'每天':String(fd.get('frequency')||'每天'),encouragement:DATA_MODE==='minimal'?'':String(fd.get('encouragement')||'').trim(),archived:false,createdAt:todayStr()};state.habits.push(nh);saveState();closeHabitModal();refresh();showToast('新习惯「'+name+'」已创建，今天就点一下打卡吧','success');}
}
function renderManager(){
  var list=$('#manageList');var active=state.habits.filter(function(h){return !h.archived;});var archived=state.habits.filter(function(h){return h.archived;});
  function row(h){return '<div class="manage-row"><span class="manage-icon" style="background:'+esc(h.color)+'">'+ic(h.icon||'sparkles')+'</span><div class="manage-info"><strong>'+esc(h.name)+'</strong><span>'+esc(h.frequency||'每天')+' · 历史打卡 '+Object.keys(state.checkins[h.id]||{}).length+' 次</span></div>'+(h.archived?'<button type="button" class="btn ghost sm" data-action="restore-habit" data-id="'+esc(h.id)+'">'+ic('restore')+' 恢复</button>':'<span style="font-size:11px;color:var(--muted)">进行中</span>')+'</div>';}
  list.innerHTML='<div class="manage-section">进行中的习惯</div>'+(active.length?active.map(row).join(''):'<div style="font-size:12px;color:var(--muted);padding:9px 2px">暂无进行中的习惯。</div>')+'<div class="manage-section">已归档的习惯</div>'+(archived.length?archived.map(row).join(''):'<div style="font-size:12px;color:var(--muted);padding:9px 2px">归档的习惯会出现在这里，随时可以恢复。</div>');
}
function openManager(){renderManager();$('#manageLayer').classList.add('open');}
function closeManager(){$('#manageLayer').classList.remove('open');}
function copyReport(){
  var text=reportText();
  function fallback(){try{var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();var ok=document.execCommand('copy');ta.remove();showToast(ok?'周复盘已复制到剪贴板':'复制失败，请手动选择文字复制',ok?'success':'err');}catch(e){showToast('复制失败，请手动选择文字复制','err');}}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){showToast('周复盘已复制到剪贴板','success');}).catch(fallback);}else fallback();
}
function exportData(){var payload={app:CFG.appName,exportedAt:new Date().toISOString(),habits:state.habits,checkins:state.checkins};var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});var url=URL.createObjectURL(blob);var a=document.createElement('a');a.href=url;a.download=String(CFG.appName).replace(/[^a-zA-Z0-9\\u4e00-\\u9fa5_-]/g,'')+'-habits.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1200);showToast('已导出习惯与打卡记录','success');}

$('#newHabitBtn').addEventListener('click',function(){openHabitModal(null);});
$('#manageBtn').addEventListener('click',openManager);
$('#exportBtn').addEventListener('click',exportData);
$$('.nav-item').forEach(function(b){b.addEventListener('click',function(){$$('.nav-item').forEach(function(x){x.classList.remove('active');});b.classList.add('active');var target=b.getAttribute('data-target');var el=document.getElementById(target);if(el&&el.offsetParent!==null)el.scrollIntoView({behavior:'smooth',block:'start'});});});
var content=$('#content');
content.addEventListener('click',function(e){var a=e.target.closest('[data-action]');if(!a)return;var act=a.getAttribute('data-action');var id=a.getAttribute('data-id');if(act==='toggle-today'){toggleCheckin(id,todayStr());return;}if(act==='toggle-cell'){toggleCheckin(a.getAttribute('data-habit'),a.getAttribute('data-date'));return;}if(act==='edit-habit'){openHabitModal(id);return;}if(act==='archive-habit'){archiveHabit(id);return;}if(act==='new-habit'){openHabitModal(null);return;}if(act==='manage-habits'){openManager();return;}if(act==='prev-week'){ui.weekOffset--;refresh();return;}if(act==='next-week'){if(ui.weekOffset<0){ui.weekOffset++;refresh();}return;}if(act==='copy-report'){copyReport();return;}});
content.addEventListener('change',function(e){var t=e.target;if(!t||!t.getAttribute)return;var hid=t.getAttribute('data-note-habit');if(hid){if(!state.checkins[hid])state.checkins[hid]={};var ds=todayStr();if(!state.checkins[hid][ds])state.checkins[hid][ds]={};state.checkins[hid][ds].note=t.value.trim();saveState();showToast('今日感受已记录','success');}});
$('#habitModalClose').addEventListener('click',closeHabitModal);$('#habitCancel').addEventListener('click',closeHabitModal);$('#habitForm').addEventListener('submit',saveHabit);$('#habitLayer').addEventListener('mousedown',function(e){if(e.target===this)closeHabitModal();});
$('#manageClose').addEventListener('click',closeManager);$('#manageDone').addEventListener('click',closeManager);$('#manageLayer').addEventListener('mousedown',function(e){if(e.target===this)closeManager();});
$('#manageList').addEventListener('click',function(e){var b=e.target.closest('[data-action="restore-habit"]');if(b)restoreHabit(b.getAttribute('data-id'));});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if($('#habitLayer').classList.contains('open')){closeHabitModal();return;}if($('#manageLayer').classList.contains('open'))closeManager();});
render();
})();
`;

export function buildHabitHtml(args: EngineArgs): string {
  const { spec, theme, enabled, dataMode, appName, tagline, projectId } = args;
  const seed = buildHabitSeed();
  const config = { appName, tagline, storageKey: `morph.habit.${projectId}` };
  const allKeys = spec.features.map((f) => f.key);
  const icons = iconMapScript(["sun", "book", "heart", "fire", "leaf", "moon", "note", "coffee", "target", "sparkles", "users", "plus", "download", "check", "x", "edit", "trash", "archive", "restore", "copy", "calendar", "settings", "chevronLeft", "chevronRight", "checkCircle", "alert", "info", "message", "layers", "trend", "wallet"]);
  const script = HABIT_JS
    .replace("__CONFIG__", () => scriptJson(config))
    .replace("__SEED__", () => scriptJson(seed))
    .replace("__ICONS__", () => icons)
    .replace("__DATA_MODE__", () => scriptJson(dataMode));
  const body = `<div class="app">
  <aside class="side">
    <div class="brand"><div class="brand-mark">${icon("sun", 20)}</div><div class="brand-text"><strong>${escHtml(appName)}</strong><span>DAILY RITUAL</span></div></div>
    <div class="side-label">今日与回顾</div>
    <nav class="nav" aria-label="页面导航">
      <button class="nav-item" data-target="today">${icon("sun", 18)}<span>今日打卡</span></button>
      <button class="nav-item" data-target="week">${icon("calendar", 18)}<span>本周矩阵</span></button>
      <button class="nav-item" data-target="heatmap" data-morph-feature="heatmap">${icon("fire", 18)}<span>热力日历</span></button>
      <button class="nav-item" data-target="report" data-morph-feature="report">${icon("note", 18)}<span>本周复盘</span></button>
    </nav>
    <div class="side-foot">
      <div class="side-note"><strong>慢慢来，比较快。</strong><p>不必追求满格，只要今天比昨天多走一小步。中断了也没关系，回来就好。</p></div>
      <div class="saved-pill"><span class="saved-dot"></span><span>打卡记录已自动保存</span></div>
    </div>
  </aside>
  <main class="main">
    <div class="main-inner">
      <header class="topbar">
        <div class="date-chip">${icon("calendar", 15)}<span id="dateChipText"></span></div>
        <div class="top-actions">
          <button id="exportBtn" class="btn ghost" data-morph-feature="export">${icon("download", 16)}<span>导出记录</span></button>
          <button id="manageBtn" class="btn ghost">${icon("settings", 16)}<span>管理习惯</span></button>
          <button id="newHabitBtn" class="btn primary">${icon("plus", 17)}<span>新建习惯</span></button>
        </div>
      </header>
      <div id="content" aria-live="polite"></div>
    </div>
  </main>
</div>
<div class="modal-layer" id="habitLayer" role="dialog" aria-modal="true" aria-labelledby="habitModalTitle">
  <div class="modal-card">
    <div class="modal-head"><div><div class="modal-title" id="habitModalTitle">新建一个小习惯</div><div class="modal-sub" id="habitModalSub"></div></div><button class="icon-btn" id="habitModalClose" type="button" aria-label="关闭">${icon("x", 18)}</button></div>
    <form id="habitForm" novalidate><div class="form-grid" id="habitFields"></div><div class="form-error" id="habitError" role="alert"></div><div class="modal-foot"><button class="btn ghost" type="button" id="habitCancel">取消</button><button class="btn primary" type="submit">${icon("check", 16)} 保存习惯</button></div></form>
  </div>
</div>
<div class="modal-layer" id="manageLayer" role="dialog" aria-modal="true" aria-labelledby="manageTitle">
  <div class="modal-card">
    <div class="modal-head"><div><div class="modal-title" id="manageTitle">管理习惯</div><div class="modal-sub">进行中的习惯与已归档的习惯都在这里。归档不会删除任何打卡记录。</div></div><button class="icon-btn" id="manageClose" type="button" aria-label="关闭">${icon("x", 18)}</button></div>
    <div class="manage-list" id="manageList"></div>
    <div class="modal-foot"><button class="btn ghost" type="button" id="manageDone">完成</button></div>
  </div>
</div>
<div class="toast" id="toast" role="status"></div>
<script>var __habitDate=document.getElementById('dateChipText');if(__habitDate){var __hd=new Date();__habitDate.textContent=(__hd.getMonth()+1)+'月'+__hd.getDate()+'日 '+['周日','周一','周二','周三','周四','周五','周六'][__hd.getDay()]+' · 今天也好好生活';}</script>`;
  return htmlDocument({
    title: `${appName} · 习惯打卡`,
    description: `${appName} — ${tagline}`,
    head: featureGates(allKeys, enabled),
    css: themeCssVars(theme) + BASE_CSS + HABIT_CSS,
    body,
    script,
    theme,
  });
}

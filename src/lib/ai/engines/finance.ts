import type { Theme } from "../themes";
import { BASE_CSS, escHtml, featureGates, htmlDocument, icon, iconMapScript, scriptJson, themeCssVars } from "./shared";
import type { EngineArgs } from "./studio";

const pad2 = (n: number) => String(n).padStart(2, "0");
function ymOf(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
function dayOf(year: number, monthIndex: number, day: number): string {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  const d = new Date(year, monthIndex, Math.min(last, Math.max(1, day)));
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function buildSeed() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const day = now.getDate();
  const cur = (dd: number) => dayOf(y, m, Math.min(day, dd));
  const ago = (n: number) => dayOf(y, m, day - n);
  const prev = (dd: number) => dayOf(y, m - 1, dd);
  const iso = (date: string, hour: number) => `${date}T${pad2(hour)}:${pad2((hour * 7) % 60)}:00.000Z`;
  const tx = (id: string, type: "income" | "expense", amount: number, category: string, date: string, note: string, account = "微信支付") => ({
    id, type, amount, category, date, note, account, createdAt: iso(date, type === "income" ? 10 : 12),
  });
  const monthTag = `${m + 1}月`;
  const transactions = [
    tx("f01", "expense", 4200, "housing", cur(2), `${monthTag}房租`, "银行卡"),
    tx("f02", "expense", 38, "food", cur(day), "午餐 · 公司楼下", "微信支付"),
    tx("f03", "expense", 6, "transport", cur(day), "地铁通勤往返", "交通卡"),
    tx("f04", "expense", 32, "food", ago(1), "燕麦拿铁", "微信支付"),
    tx("f05", "expense", 46, "food", ago(1), "加班晚餐外卖", "支付宝"),
    tx("f06", "expense", 286, "shopping", ago(2), "周末超市采购", "银行卡"),
    tx("f07", "expense", 98, "fun", ago(3), "周末电影票", "微信支付"),
    tx("f08", "expense", 359, "shopping", ago(5), "换季添了一件外套", "信用卡"),
    tx("f09", "expense", 199, "study", ago(6), "产品设计进阶课", "支付宝"),
    tx("f10", "expense", 268, "food", ago(4), "和老朋友吃火锅", "微信支付"),
    tx("f11", "expense", 186, "housing", ago(6), "水电燃气缴费", "银行卡"),
    tx("f12", "expense", 299, "health", cur(Math.min(day, 4)), "月度健身卡", "银行卡"),
    tx("f13", "income", 18500, "salary", cur(Math.min(day, 10)), "本月工资", "银行卡"),
    tx("f14", "income", 3200, "side", ago(5), "品牌文案项目尾款", "银行卡"),
    tx("f15", "income", 86, "investment", ago(8), "货币基金收益", "银行卡"),
    // Previous month — keeps month-over-month and ledger useful from day one.
    tx("p01", "expense", 4200, "housing", prev(2), "上月房租", "银行卡"),
    tx("p02", "expense", 201, "housing", prev(6), "水电燃气缴费", "银行卡"),
    tx("p03", "expense", 1480, "food", prev(12), "上月餐饮合集", "微信支付"),
    tx("p04", "expense", 1280, "shopping", prev(15), "添置冬装与日用品", "信用卡"),
    tx("p05", "expense", 260, "transport", prev(18), "通勤交通", "交通卡"),
    tx("p06", "expense", 620, "fun", prev(20), "演出与聚会", "微信支付"),
    tx("p07", "expense", 299, "health", prev(5), "月度健身卡", "银行卡"),
    tx("p08", "expense", 399, "study", prev(22), "线上课程", "支付宝"),
    tx("p09", "income", 18500, "salary", prev(10), "上月工资", "银行卡"),
    tx("p10", "income", 1800, "side", prev(17), "插画约稿尾款", "微信支付"),
  ];
  return {
    transactions,
    budgets: { food: 1200, shopping: 1000, transport: 300, fun: 500, housing: 4600, health: 300 },
    goal: 10000,
    meta: { currentMonth: ymOf(now) },
  };
}

const FINANCE_CSS = `
body{background:var(--bg);background-image:radial-gradient(circle at 92% -10%,var(--accent-faint),transparent 34%)}
.app{min-height:100vh}
.side{position:fixed;left:0;top:0;bottom:0;width:228px;background:var(--sidebar);color:var(--sidebar-ink);padding:29px 18px 22px;display:flex;flex-direction:column;z-index:20;overflow-y:auto}
.brand{display:flex;align-items:center;gap:11px;padding:0 7px;margin-bottom:36px}
.brand-mark{width:38px;height:38px;border-radius:12px;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;flex:none;box-shadow:0 8px 20px rgba(0,0,0,.22)}
.brand-text strong{display:block;font-size:17px;letter-spacing:.02em;font-weight:720}
.brand-text span{font-size:9.5px;color:var(--sidebar-muted);letter-spacing:.15em;text-transform:uppercase}
.side-label{font-size:10px;letter-spacing:.16em;color:var(--sidebar-muted);padding:0 12px;margin-bottom:11px}
.nav{display:flex;flex-direction:column;gap:4px}
.nav-item{display:flex;align-items:center;gap:11px;width:100%;padding:10px 12px;border-radius:12px;font-size:13.5px;color:var(--sidebar-muted);text-align:left;transition:.18s}
.nav-item:hover{color:var(--sidebar-ink);background:rgba(255,255,255,.07)}
.nav-item.active{background:var(--accent);color:var(--on-accent);font-weight:680;box-shadow:0 8px 20px rgba(0,0,0,.2)}
.side-foot{margin-top:auto;padding-top:24px}
.side-note{border:1px solid rgba(255,255,255,.1);border-radius:15px;padding:15px;background:rgba(255,255,255,.045);margin-bottom:13px}
.side-note strong{display:block;font-family:var(--font-serif);font-size:15px;font-weight:600;color:var(--sidebar-ink);margin-bottom:5px;letter-spacing:.02em}
.side-note p{font-size:11px;line-height:1.72;color:var(--sidebar-muted)}
.saved-pill{display:flex;align-items:center;gap:8px;color:var(--sidebar-muted);font-size:11px;padding:0 4px}
.saved-dot{width:7px;height:7px;border-radius:50%;background:#6DE0AD;box-shadow:0 0 0 4px rgba(109,224,173,.13)}
.main{margin-left:228px;padding:0 34px 60px;min-height:100vh}
.main-inner{max-width:1240px;margin:0 auto}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:23px 0 10px;flex-wrap:wrap}
.search-wrap{display:flex;align-items:center;gap:9px;height:42px;min-width:230px;max-width:390px;flex:1;background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:0 14px;color:var(--muted);transition:.2s}
.search-wrap:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.search-wrap input{flex:1;border:none;background:transparent;font-size:13px;min-width:0;color:var(--ink)}
.top-actions{display:flex;align-items:center;gap:9px;margin-left:auto;flex-wrap:wrap;justify-content:flex-end}
.month-switch{display:inline-flex;align-items:center;gap:2px;background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:4px;box-shadow:var(--shadow-soft)}
.month-switch button{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;color:var(--muted);transition:.16s}
.month-switch button:hover{background:var(--surface2);color:var(--ink)}
.month-label{font-family:var(--font-latin);font-size:12.5px;font-weight:680;min-width:102px;text-align:center;padding:0 4px;font-variant-numeric:tabular-nums}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 15px;border-radius:12px;font-size:13px;font-weight:650;white-space:nowrap;transition:.18s;border:1px solid transparent}
.btn:active{transform:translateY(1px)}
.btn.primary{background:var(--accent);color:var(--on-accent);box-shadow:0 8px 18px color-mix(in srgb,var(--accent) 23%,transparent)}
.btn.primary:hover{filter:brightness(1.06);transform:translateY(-1px)}
.btn.ghost{background:var(--surface);border-color:var(--line);color:var(--ink);box-shadow:var(--shadow-soft)}
.btn.ghost:hover{border-color:var(--accent);color:var(--accent-deep)}
.btn.soft{background:var(--accent-soft);color:var(--accent-deep);border-color:transparent}
.btn.sm{height:32px;padding:0 11px;border-radius:9px;font-size:12px}
.icon-btn{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;color:var(--muted);transition:.18s;flex:none}
.icon-btn:hover{background:var(--surface2);color:var(--ink)}
.page-head{padding:20px 0 23px}
.eyebrow{font-family:var(--font-mono);font-size:10.5px;letter-spacing:.15em;color:var(--accent-deep);font-weight:650;margin-bottom:10px}
.page-head h1{font-family:var(--font-serif);font-size:clamp(30px,4vw,46px);line-height:1.18;letter-spacing:-.03em;font-weight:700}
.page-head h1 em{font-style:italic;color:var(--accent-deep)}
.page-head p{font-size:13px;color:var(--muted);margin-top:10px}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:16px}
.stat-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:18px 18px 16px;position:relative;overflow:hidden;box-shadow:var(--shadow-soft);animation:morphIn .4s both}
.stat-card::after{content:"";position:absolute;right:-28px;top:-28px;width:90px;height:90px;border-radius:50%;background:var(--accent-faint)}
.stat-top{display:flex;align-items:center;justify-content:space-between;color:var(--muted);font-size:12px;margin-bottom:10px;position:relative;z-index:1}
.stat-icon{width:32px;height:32px;border-radius:10px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center}
.stat-value{font-family:var(--font-latin);font-size:27px;line-height:1.15;font-weight:750;letter-spacing:-.035em;position:relative;z-index:1;font-variant-numeric:tabular-nums;white-space:nowrap}
.stat-value.positive{color:var(--ok)}
.stat-value.negative{color:var(--danger)}
.stat-hint{font-size:11.5px;color:var(--muted);margin-top:7px;position:relative;z-index:1;line-height:1.55}
.stat-hint b{color:var(--ok);font-weight:650}
.stat-hint b.down{color:var(--ok)}
.stat-hint b.up{color:var(--danger)}
.goal-banner{display:flex;align-items:center;gap:16px;background:linear-gradient(115deg,var(--sidebar),color-mix(in srgb,var(--sidebar) 78%,var(--accent)));color:var(--sidebar-ink);border-radius:var(--radius);padding:18px 22px;margin-bottom:16px;box-shadow:var(--shadow);position:relative;overflow:hidden;animation:morphIn .45s both}
.goal-banner::after{content:"";position:absolute;right:-38px;top:-64px;width:190px;height:190px;border-radius:50%;background:color-mix(in srgb,var(--accent) 26%,transparent);pointer-events:none}
.goal-icon{width:42px;height:42px;border-radius:13px;background:rgba(255,255,255,.12);display:grid;place-items:center;color:var(--accent);flex:none}
.goal-info{flex:1;min-width:0;position:relative;z-index:1}
.goal-info strong{font-size:14px;font-weight:680;display:block;margin-bottom:3px}
.goal-info span{font-size:11.5px;color:var(--sidebar-muted);line-height:1.6}
.goal-right{display:flex;align-items:center;gap:16px;position:relative;z-index:1}
.goal-figure{text-align:right}
.goal-figure strong{font-family:var(--font-latin);font-size:23px;font-weight:750;letter-spacing:-.03em;display:block;line-height:1.15}
.goal-figure span{font-size:10.5px;color:var(--sidebar-muted)}
.goal-edit{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.1);border-radius:10px;padding:6px 9px;font-size:11px;color:var(--sidebar-muted)}
.goal-edit input{width:66px;border:none;border-bottom:1px solid rgba(255,255,255,.25);background:transparent;color:var(--sidebar-ink);font-family:var(--font-latin);font-size:13px;font-weight:650;text-align:right;padding:1px 0}
.insight-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;margin-bottom:16px;align-items:start}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:21px 22px;box-shadow:var(--shadow-soft);animation:morphIn .42s both}
.panel-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}
.panel-title{font-size:14.5px;font-weight:730;letter-spacing:-.015em}
.panel-sub{font-size:11.5px;color:var(--muted);margin-top:4px;line-height:1.55}
.panel-badge{font-family:var(--font-mono);font-size:10px;color:var(--muted);background:var(--surface2);border-radius:999px;padding:4px 9px;white-space:nowrap}
.donut-wrap{display:flex;align-items:center;gap:22px;flex-wrap:wrap}
.donut-box{position:relative;width:172px;height:172px;flex:none}
.donut-box svg{width:100%;height:100%;transform:rotate(-90deg)}
.donut-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.donut-center span{font-size:10.5px;color:var(--muted);margin-bottom:3px}
.donut-center strong{font-family:var(--font-latin);font-size:21px;font-weight:750;letter-spacing:-.03em}
.legend{display:flex;flex-direction:column;gap:9px;flex:1;min-width:150px}
.legend-row{display:flex;align-items:center;gap:8px;font-size:12px}
.legend-dot{width:8px;height:8px;border-radius:50%;flex:none}
.legend-name{color:var(--muted);flex:1;min-width:48px}
.legend-amount{font-family:var(--font-latin);font-weight:650;font-variant-numeric:tabular-nums}
.legend-pct{font-family:var(--font-mono);font-size:10.5px;color:var(--muted);width:38px;text-align:right}
.budget-list{display:flex;flex-direction:column;gap:15px}
.budget-row{display:flex;flex-direction:column;gap:6px}
.budget-top{display:flex;align-items:center;gap:8px;font-size:12px}
.budget-name{display:flex;align-items:center;gap:7px;font-weight:650;min-width:70px}
.budget-cat-icon{width:24px;height:24px;border-radius:7px;display:grid;place-items:center;flex:none}
.budget-spent{margin-left:auto;font-family:var(--font-latin);font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.budget-spent b{color:var(--ink);font-weight:680}
.budget-input-wrap{display:flex;align-items:center;gap:2px;background:var(--bg);border:1px solid var(--line);border-radius:7px;padding:2px 6px;font-size:10.5px;color:var(--muted)}
.budget-input-wrap input{width:52px;border:none;background:transparent;text-align:right;font-family:var(--font-latin);font-size:11px;font-weight:600;color:var(--ink);padding:1px 0}
.budget-track{height:7px;border-radius:99px;background:var(--surface2);overflow:hidden}
.budget-fill{height:100%;border-radius:99px;background:var(--accent);transition:width .4s}
.budget-fill.over{background:var(--danger)}
.budget-fill.near{background:var(--warn)}
.budget-foot{font-size:10.5px;color:var(--muted);display:flex;justify-content:space-between;gap:8px}
.budget-foot .over-text{color:var(--danger);font-weight:600}
.budget-foot .near-text{color:var(--warn);font-weight:600}
.trend-panel{margin-bottom:16px}
.trend-svg{width:100%;height:auto;display:block;overflow:visible}
.trend-empty{padding:28px 10px;text-align:center;color:var(--muted);font-size:12px}
.recent-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:5px}
.link-btn{font-size:12px;font-weight:650;color:var(--accent-deep);display:inline-flex;align-items:center;gap:4px;transition:.15s}
.link-btn:hover{opacity:.75}
.tx-list{display:flex;flex-direction:column}
.tx-row{display:flex;align-items:center;gap:12px;padding:12px 4px;border-bottom:1px solid var(--line);transition:.15s}
.tx-row:last-child{border-bottom:none}
.tx-row:hover{background:var(--accent-faint)}
.tx-icon{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex:none}
.tx-info{flex:1;min-width:0}
.tx-name{font-size:13px;font-weight:660;display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.tx-account{font-size:10px;color:var(--muted);background:var(--surface2);padding:1px 6px;border-radius:5px;font-weight:500}
.tx-meta{font-size:11px;color:var(--muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tx-amount{font-family:var(--font-latin);font-size:14.5px;font-weight:700;letter-spacing:-.01em;white-space:nowrap;font-variant-numeric:tabular-nums}
.tx-amount.income{color:var(--ok)}
.tx-actions{display:flex;align-items:center;gap:2px;opacity:.55;transition:.15s}
.tx-row:hover .tx-actions{opacity:1}
.tx-delete{width:28px;height:28px;border-radius:8px;display:grid;place-items:center;color:var(--muted)}
.tx-delete:hover{color:var(--danger);background:color-mix(in srgb,var(--danger) 10%,var(--surface))}
.ledger-tools{display:flex;align-items:center;gap:9px;margin-bottom:16px;flex-wrap:wrap}
.ledger-select{height:38px;padding:0 32px 0 13px;border:1px solid var(--line);border-radius:10px;background:var(--surface);font-size:12.5px;color:var(--ink);appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23777' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 10px center}
.ledger-count{font-size:12px;color:var(--muted);margin-left:auto}
.ledger-summary{display:flex;align-items:center;gap:18px;margin-bottom:15px;flex-wrap:wrap}
.ledger-summary span{font-size:12px;color:var(--muted)}
.ledger-summary b{color:var(--ink);font-family:var(--font-latin);font-size:13px;margin-left:4px}
.ledger-summary .inc b{color:var(--ok)}
.ledger-day{margin-bottom:20px;animation:morphIn .3s both}
.ledger-day-head{display:flex;align-items:baseline;gap:9px;padding:0 4px 8px}
.ledger-day-head strong{font-size:13px;font-weight:700}
.ledger-day-head span{font-size:11px;color:var(--muted)}
.ledger-day-head .day-total{margin-left:auto;font-family:var(--font-mono);font-size:10.5px}
.ledger-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:4px 15px;box-shadow:var(--shadow-soft)}
.ledger-card .tx-row{padding:14px 2px}
.ledger-card .tx-name{font-size:13.5px}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:56px 24px;background:var(--surface);border:1.5px dashed var(--line);border-radius:var(--radius);color:var(--muted)}
.empty-icon{width:56px;height:56px;border-radius:18px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center;margin-bottom:14px}
.empty h3{font-size:16px;color:var(--ink);font-weight:700;margin-bottom:6px}
.empty p{font-size:12.5px;max-width:320px;line-height:1.75;margin-bottom:16px}
.modal-layer{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(8,12,20,.46);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:.2s}
.modal-layer.open{opacity:1;pointer-events:auto}
.modal-card{width:min(520px,100%);max-height:calc(100vh - 40px);overflow-y:auto;background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 4px);padding:25px;box-shadow:0 30px 80px rgba(0,0,0,.3);transform:translateY(10px) scale(.98);transition:.22s}
.modal-layer.open .modal-card{transform:none}
.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}
.modal-title{font-size:21px;font-weight:750;letter-spacing:-.02em}
.modal-sub{font-size:12px;color:var(--muted);margin-top:4px;line-height:1.6}
.type-toggle{display:grid;grid-template-columns:1fr 1fr;gap:5px;background:var(--surface2);padding:4px;border-radius:12px;margin-bottom:17px}
.type-btn{height:37px;border-radius:9px;font-size:13px;font-weight:650;color:var(--muted);display:flex;align-items:center;justify-content:center;gap:6px;transition:.16s}
.type-btn.active{background:var(--surface);color:var(--ink);box-shadow:0 2px 8px rgba(0,0,0,.07)}
.type-btn.active.income{color:var(--ok)}
.amount-field{position:relative;margin-bottom:15px}
.amount-field span{position:absolute;left:15px;top:50%;transform:translateY(-50%);font-family:var(--font-latin);font-size:25px;font-weight:650;color:var(--muted);pointer-events:none}
.amount-field input{width:100%;height:64px;border-radius:14px;border:1.5px solid var(--line);background:var(--bg);padding:0 16px 0 47px;font-family:var(--font-latin);font-size:30px;font-weight:750;letter-spacing:-.03em;color:var(--ink);font-variant-numeric:tabular-nums}
.amount-field input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);background:var(--surface)}
.amount-field input::placeholder{color:var(--line)}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px 15px}
.field{display:flex;flex-direction:column;gap:6px}
.field.span-2{grid-column:span 2}
.field label{font-size:11.5px;font-weight:650;color:var(--ink)}
.field input,.field select,.field textarea{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-size:13px;color:var(--ink);transition:.15s}
.field select{appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23777' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center;padding-right:30px}
.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);background:var(--surface)}
.field textarea{resize:vertical;min-height:66px;line-height:1.6}
.form-error{font-size:12px;color:var(--danger);margin-top:11px;display:none;line-height:1.5}
.form-error.show{display:block}
.modal-foot{display:flex;justify-content:flex-end;gap:9px;margin-top:21px;padding-top:16px;border-top:1px solid var(--line)}
.toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);background:var(--ink);color:var(--surface);padding:11px 18px;border-radius:999px;font-size:12.5px;font-weight:600;z-index:80;opacity:0;pointer-events:none;transition:.25s;box-shadow:0 14px 36px rgba(0,0,0,.22);max-width:calc(100vw - 36px);text-align:center}
.toast.show{opacity:1;transform:translate(-50%,0)}
.toast.err{background:var(--danger);color:#fff}
@media (max-width:1180px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.side{position:sticky;top:0;bottom:auto;width:100%;height:auto;flex-direction:row;align-items:center;padding:10px 14px;gap:10px;overflow-x:auto}.brand{margin-bottom:0;padding:0;flex:none}.brand-mark{width:32px;height:32px}.brand-text span,.side-label,.side-foot{display:none}.brand-text strong{font-size:14px;white-space:nowrap}.nav{flex-direction:row;margin-left:8px;gap:4px}.nav-item{padding:8px 10px;font-size:12px;white-space:nowrap;width:auto}.main{margin-left:0;padding:0 18px 44px}.topbar{padding-top:16px}.top-actions{margin-left:0;width:100%;justify-content:space-between}.search-wrap{order:2;flex-basis:100%;max-width:none}.goal-banner{flex-wrap:wrap}.goal-right{width:100%;justify-content:space-between}.page-head{padding-top:14px}}
@media (max-width:600px){.stats{grid-template-columns:1fr 1fr}.form-grid{grid-template-columns:1fr}.field.span-2{grid-column:span 1}.panel{padding:18px}.month-label{min-width:88px}.btn.ghost span{display:none}.top-actions{gap:6px}.goal-figure strong{font-size:20px}.donut-box{width:150px;height:150px}.modal-card{padding:20px}}
`;

const FINANCE_JS = `
(function(){
'use strict';
var CFG=__CONFIG__;
var SEED=__SEED__;
var ICONS=__ICONS__;
var DATA_MODE=__DATA_MODE__;
var STORE_KEY=CFG.storageKey;
var $=function(s,root){return (root||document).querySelector(s);};
var $$=function(s,root){return Array.prototype.slice.call((root||document).querySelectorAll(s));};
function ic(name,size){return ICONS[name]||'';}
function esc(v){return String(v===undefined||v===null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function clone(v){return JSON.parse(JSON.stringify(v));}
function nowIso(){return new Date().toISOString();}
function pad(n){return String(n).padStart(2,'0');}
function loadState(){try{var raw=localStorage.getItem(STORE_KEY);if(raw){var p=JSON.parse(raw);if(p&&Array.isArray(p.transactions))return {transactions:p.transactions,budgets:p.budgets||{},goal:Number(p.goal)||10000,meta:p.meta||{}};}}catch(e){}return clone(SEED);}
var state=loadState();
if(!state.meta)state.meta={};
var now=new Date();var thisMonth=now.getFullYear()+'-'+pad(now.getMonth()+1);
var ui={view:'overview',month:thisMonth,query:'',category:'all',modalType:'expense'};
var CATS=[
 {id:'food',name:'餐饮',type:'expense',color:'#E4674A',icon:'coffee'},
 {id:'transport',name:'交通',type:'expense',color:'#4F7AC8',icon:'mapPin'},
 {id:'shopping',name:'购物',type:'expense',color:'#D99A1B',icon:'bag'},
 {id:'housing',name:'住房',type:'expense',color:'#5F8C78',icon:'building'},
 {id:'fun',name:'娱乐',type:'expense',color:'#9B5BD0',icon:'sparkles'},
 {id:'health',name:'健康',type:'expense',color:'#289C8E',icon:'heart'},
 {id:'study',name:'学习',type:'expense',color:'#D9678A',icon:'book'},
 {id:'other',name:'其他',type:'expense',color:'#8B8FA3',icon:'layers'},
 {id:'salary',name:'工资',type:'income',color:'#2E9D78',icon:'wallet'},
 {id:'side',name:'副业',type:'income',color:'#4F7AC8',icon:'briefcase'},
 {id:'investment',name:'理财',type:'income',color:'#D99A1B',icon:'trend'},
 {id:'other_in',name:'其他收入',type:'income',color:'#8B8FA3',icon:'plus'}
];
var ACCOUNTS=['微信支付','支付宝','银行卡','信用卡','现金'];
function cat(id){for(var i=0;i<CATS.length;i++){if(CATS[i].id===id)return CATS[i];}return {id:id,name:'其他',type:'expense',color:'#8B8FA3',icon:'layers'};}
function todayStr(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function saveState(){try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){showToast('保存失败：当前环境不支持本地存储','err');}}
var toastTimer=null;
function showToast(msg,type){var el=$('#toast');el.textContent=msg;el.className='toast show'+(type==='err'?' err':'');clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.className='toast'+(type==='err'?' err':'');},2400);}
function money(n){n=Math.round(Number(n)||0);return (n<0?'-¥':'¥')+Math.abs(n).toLocaleString('zh-CN');}
function moneyShort(n){n=Math.round(Number(n)||0);if(Math.abs(n)>=10000)return (n<0?'-¥':'¥')+(Math.abs(n)/10000).toFixed(1)+'万';return money(n);}
function monthLabel(ym){var p=ym.split('-');return p[0]+'年'+Number(p[1])+'月';}
function monthShort(ym){var p=ym.split('-');return Number(p[1])+'月';}
function shiftMonth(ym,delta){var p=ym.split('-');var d=new Date(Number(p[0]),Number(p[1])-1+delta,1);return d.getFullYear()+'-'+pad(d.getMonth()+1);}
function txOf(ym){return state.transactions.filter(function(t){return String(t.date).slice(0,7)===ym;});}
function sumBy(list,type){return list.filter(function(t){return t.type===type;}).reduce(function(s,t){return s+(Number(t.amount)||0);},0);}
function dateObj(ds){var p=String(ds).split('-');return new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));}
function dateTitle(ds){var d=dateObj(ds);return (d.getMonth()+1)+'月'+d.getDate()+'日';}
function weekday(ds){return ['周日','周一','周二','周三','周四','周五','周六'][dateObj(ds).getDay()];}
function relDay(ds){var t=dateObj(todayStr()).getTime();var d=dateObj(ds).getTime();var diff=Math.round((d-t)/86400000);if(diff===0)return '今天';if(diff===-1)return '昨天';if(diff===1)return '明天';return weekday(ds);}
function catIcon(c,size){return '<span class="tx-icon" style="color:'+c.color+';background:color-mix(in srgb,'+c.color+' 13%,var(--surface));width:'+size+'px;height:'+size+'px;border-radius:'+(size>32?12:7)+'px">'+ic(c.icon,size>32?18:14)+'</span>';}

function renderNav(){$$('.nav-item').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-view')===ui.view);});var sw=$('#topSearch');if(sw)sw.style.display=ui.view==='ledger'?'':'none';var ex=$('#exportBtn');if(ex)ex.style.display=ui.view==='overview'?'':'none';}
function updateMonthLabel(){var el=$('#monthLabel');if(el)el.textContent=monthLabel(ui.month);var sub=$('#pageSub');if(sub)sub.textContent=CFG.appName+' · 正在查看 '+monthLabel(ui.month)+' 的账本';}

function renderOverview(){
  var list=txOf(ui.month);var income=sumBy(list,'income');var expense=sumBy(list,'expense');var balance=income-expense;
  var prevExpense=sumBy(txOf(shiftMonth(ui.month,-1)),'expense');var delta=prevExpense?Math.round((expense-prevExpense)/prevExpense*100):null;
  var expenseCount=list.filter(function(t){return t.type==='expense';}).length;
  var goal=Number(state.goal)||10000;var goalPct=balance>0?Math.min(100,Math.round(balance/goal*100)):0;
  var stats='<div class="stats">'+
    '<div class="stat-card"><div class="stat-top"><span>本月收入</span><span class="stat-icon">'+ic('wallet')+'</span></div><div class="stat-value">'+money(income)+'</div><div class="stat-hint">共 '+list.filter(function(t){return t.type==='income';}).length+' 笔入账 · 工资、副业与理财</div></div>'+
    '<div class="stat-card" style="animation-delay:.04s"><div class="stat-top"><span>本月支出</span><span class="stat-icon">'+ic('receipt')+'</span></div><div class="stat-value">'+money(expense)+'</div><div class="stat-hint">共 '+expenseCount+' 笔支出，最大一笔来自'+(function(){var top=null;list.forEach(function(t){if(t.type==='expense'&&(!top||t.amount>top.amount))top=t;});return top?'「'+esc(cat(top.category).name)+'」':'日常';})()+'</div></div>'+
    '<div class="stat-card" style="animation-delay:.08s"><div class="stat-top"><span>本月结余</span><span class="stat-icon">'+ic('trend')+'</span></div><div class="stat-value '+(balance>=0?'positive':'negative')+'">'+money(balance)+'</div><div class="stat-hint">'+(income>0?'结余率 '+Math.round(balance/income*100)+'%，'+(balance>=goal?'<b>已达成储蓄目标</b>':'距目标还差 '+money(goal-balance)):'本月还没有收入记录')+'</div></div>'+
    '<div class="stat-card" style="animation-delay:.12s"><div class="stat-top"><span>支出环比</span><span class="stat-icon">'+ic('chart')+'</span></div><div class="stat-value">'+(delta===null?'—':(delta>0?'+':'')+delta+'%')+'</div><div class="stat-hint">'+(delta===null?'上月暂无支出数据':(prevExpense?'较上月'+(delta<=0?'减少 ':'增加 ')+Math.abs(delta)+'%':'上月没有支出'))+'</div></div>'+
  '</div>';
  var goalHtml='<div class="goal-banner" data-morph-feature="goal"><div class="goal-icon">'+ic('target')+'</div><div class="goal-info"><strong>本月储蓄目标</strong><span>收入减去支出后的结余，会先存进你的「未来基金」。目标已完成 '+goalPct+'%。</span></div><div class="goal-right"><div class="goal-figure"><strong>'+money(balance>0?balance:0)+'</strong><span>目标 '+money(goal)+'</span></div><label class="goal-edit">目标 ¥<input id="goalInput" type="number" min="0" step="500" value="'+goal+'" aria-label="月度储蓄目标"></label></div></div>';
  var html=stats+goalHtml;
  // Donut + budget
  var expByCat={};list.forEach(function(t){if(t.type==='expense')expByCat[t.category]=(expByCat[t.category]||0)+Number(t.amount||0);});
  var cats=CATS.filter(function(c){return c.type==='expense'&&expByCat[c.id]>0;}).sort(function(a,b){return expByCat[b.id]-expByCat[a.id];});
  var donut='';
  if(!cats.length){donut='<div class="trend-empty">这个月还没有支出记录。<br>点击右上角「记一笔」，开始记录第一笔。</div>';}
  else{
    var circ=2*Math.PI*54;var offset=0;var circles='';var legend='';var shown=cats.slice(0,5);var otherAmt=0;cats.slice(5).forEach(function(c){otherAmt+=expByCat[c.id];});
    if(otherAmt>0)shown=shown.concat([{id:'other',name:'其他分类',color:'#9CA3AF',amount:otherAmt}]);
    shown.forEach(function(c){var amt=c.amount!==undefined?c.amount:expByCat[c.id];var len=expense>0?amt/expense*circ:0;circles+='<circle cx="86" cy="86" r="54" fill="none" stroke="'+c.color+'" stroke-width="22" stroke-dasharray="'+len.toFixed(2)+' '+(circ-len).toFixed(2)+'" stroke-dashoffset="'+(-offset).toFixed(2)+'"></circle>';offset+=len;legend+='<div class="legend-row"><span class="legend-dot" style="background:'+c.color+'"></span><span class="legend-name">'+esc(c.name)+'</span><span class="legend-amount">'+money(amt)+'</span><span class="legend-pct">'+Math.round(amt/expense*100)+'%</span></div>';});
    donut='<div class="donut-wrap"><div class="donut-box"><svg viewBox="0 0 172 172" role="img" aria-label="支出分类占比"><circle cx="86" cy="86" r="54" fill="none" stroke="var(--surface2)" stroke-width="22"></circle>'+circles+'</svg><div class="donut-center"><span>本月支出</span><strong>'+moneyShort(expense)+'</strong></div></div><div class="legend">'+legend+'</div></div>';
  }
  var chartPanel='<section class="panel" data-morph-feature="chart"><div class="panel-head"><div><div class="panel-title">支出结构</div><div class="panel-sub">钱主要花在了哪里 · 按分类占比</div></div><span class="panel-badge">'+monthShort(ui.month)+'</span></div>'+donut+'</section>';
  var budgets=state.budgets||{};var budgetRows='';
  ['housing','food','shopping','transport','fun','health'].forEach(function(id){if(budgets[id]===undefined)return;var c=cat(id);var spent=expByCat[id]||0;var limit=Number(budgets[id])||0;var pct=limit>0?spent/limit*100:0;var cls=pct>100?'over':pct>=85?'near':'';budgetRows+='<div class="budget-row"><div class="budget-top"><span class="budget-name"><span class="budget-cat-icon" style="color:'+c.color+';background:color-mix(in srgb,'+c.color+' 13%,var(--surface))">'+ic(c.icon,14)+'</span>'+esc(c.name)+'</span><span class="budget-spent"><b>'+money(spent)+'</b> / </span><label class="budget-input-wrap">¥<input type="number" min="0" step="100" data-budget="'+id+'" value="'+limit+'" aria-label="'+esc(c.name)+'预算"></label></div><div class="budget-track"><div class="budget-fill '+cls+'" style="width:'+Math.min(100,pct)+'%"></div></div><div class="budget-foot"><span>'+(pct>=85&&pct<=100?'已接近预算上限':pct>100?'已超出预算':'量入为出，保持节奏')+'</span><span class="'+(pct>100?'over-text':pct>=85?'near-text':'')+'">'+(limit<=0?'未设置预算':pct>100?'已超支 '+money(spent-limit):'还可用 '+money(limit-spent))+'</span></div></div>';});
  var budgetPanel='<section class="panel" data-morph-feature="budget"><div class="panel-head"><div><div class="panel-title">分类预算</div><div class="panel-sub">预算可以直接修改，改动即时保存并重算进度</div></div><span class="panel-badge">预算提醒</span></div><div class="budget-list">'+(budgetRows||'<div class="trend-empty">还没有设置分类预算。</div>')+'</div></section>';
  html+='<div class="insight-grid">'+chartPanel+budgetPanel+'</div>';
  // Trend chart
  var [yy,mm]=ui.month.split('-').map(Number);var days=new Date(yy,mm,0).getDate();var daily=[];for(var d=1;d<=days;d++)daily.push(0);list.forEach(function(t){if(t.type==='expense'){var dd=Number(String(t.date).slice(8,10));if(dd>=1&&dd<=days)daily[dd-1]+=Number(t.amount||0);}});
  var maxDay=Math.max.apply(null,daily.concat([1]));var bars='';var plotW=580;var plotH=118;var left=14;var gap=plotW/days;var barW=Math.max(4,gap*0.52);
  for(var i=0;i<days;i++){var h=daily[i]>0?Math.max(4,daily[i]/maxDay*plotH):0;var x=left+i*gap+(gap-barW)/2;var y=136-h;bars+='<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="'+Math.min(4,barW/2).toFixed(1)+'" fill="'+(daily[i]===maxDay&&daily[i]>0?'var(--accent-2)':'var(--accent)')+'" opacity="'+(daily[i]>0?'0.92':'0')+'"></rect>';if(daily[i]>0){bars+='<title>'+dateTitle(ui.month+'-'+pad(i+1))+' · '+money(daily[i])+'</title>';}}
  var labels='';var labelEvery=days>28?7:6;for(var j=0;j<days;j+=labelEvery){labels+='<text x="'+(left+j*gap+gap/2).toFixed(1)+'" y="160" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="var(--font-latin)">'+(j+1)+'日</text>';}
  var trend='<section class="panel trend-panel" data-morph-feature="chart"><div class="panel-head"><div><div class="panel-title">每日支出趋势</div><div class="panel-sub">高峰出现在 '+dateTitle(ui.month+'-'+pad(daily.indexOf(maxDay)+1))+'，当天支出 '+money(maxDay)+'</div></div><span class="panel-badge">日视图</span></div>'+(expense>0?'<svg class="trend-svg" viewBox="0 0 608 170" role="img" aria-label="每日支出柱状图"><line x1="14" y1="136" x2="594" y2="136" stroke="var(--line)" stroke-width="1"></line>'+bars+labels+'</svg>':'<div class="trend-empty">这个月还没有支出记录，趋势图会在你记下第一笔后出现。</div>')+'</section>';
  html+=trend;
  // Recent list
  var recent=list.slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt));}).slice(0,5);
  html+='<section class="panel"><div class="recent-head"><div><div class="panel-title">最近流水</div><div class="panel-sub" style="font-size:11.5px;color:var(--muted);margin-top:4px">按时间倒序展示最近 5 笔</div></div><button type="button" class="link-btn" data-action="go-ledger">查看全部流水 '+ic('arrowRight',14)+'</button></div><div class="tx-list">'+(recent.length?recent.map(function(t){return txRow(t,false);}).join(''):'<div class="trend-empty">这个月还没有流水，点击「记一笔」开始记录。</div>')+'</div></section>';
  $('#content').innerHTML=html;
}

function txRow(t,showDelete){
  var c=cat(t.category);var meta=dateTitle(t.date)+' · '+weekday(t.date);if(t.note)meta+=' · '+t.note;if(DATA_MODE==='plus'&&t.account)meta+=' · '+t.account;
  return '<div class="tx-row"><span class="tx-icon" style="color:'+c.color+';background:color-mix(in srgb,'+c.color+' 13%,var(--surface))">'+ic(c.icon,18)+'</span><div class="tx-info"><div class="tx-name">'+esc(t.note||c.name)+'<span class="tx-account">'+esc(c.name)+'</span>'+(DATA_MODE==='plus'&&t.account?'<span class="tx-account">'+esc(t.account)+'</span>':'')+'</div><div class="tx-meta">'+esc(meta)+'</div></div><span class="tx-amount '+(t.type==='income'?'income':'')+'">'+(t.type==='income'?'+':'-')+money(t.amount).replace('¥','¥')+'</span>'+(showDelete?'<span class="tx-actions"><button type="button" class="tx-delete" data-action="delete-tx" data-id="'+esc(t.id)+'" aria-label="删除这笔记录" title="删除">'+ic('trash',15)+'</button></span>':'')+'</div>';
}
function renderLedger(){
  var wrap=$('#content');var list=txOf(ui.month).slice();
  var q=ui.query.toLowerCase();var cats=[];list.forEach(function(t){var c=cat(t.category);if(!cats.some(function(x){return x.id===c.id;}))cats.push(c);});
  if(q)list=list.filter(function(t){var c=cat(t.category);return String(t.note||'').toLowerCase().indexOf(q)>=0||c.name.toLowerCase().indexOf(q)>=0||String(t.amount).indexOf(q)>=0;});
  if(ui.category!=='all')list=list.filter(function(t){return t.category===ui.category;});
  list.sort(function(a,b){return String(b.date).localeCompare(String(a.date))||String(b.createdAt).localeCompare(String(a.createdAt));});
  var income=sumBy(list,'income');var expense=sumBy(list,'expense');
  var tools='<div class="ledger-tools"><select class="ledger-select" id="ledgerCat" data-morph-feature="search" aria-label="按分类筛选"><option value="all">全部分类</option>'+cats.map(function(c){return '<option value="'+esc(c.id)+'"'+(ui.category===c.id?' selected':'')+'>'+esc(c.name)+' · '+(c.type==='income'?'收入':'支出')+'</option>';}).join('')+'</select><span class="ledger-count">共 '+list.length+' 笔记录</span></div>';
  var summary='<div class="ledger-summary"><span>筛选结果</span><span class="inc">收入<b>'+money(income)+'</b></span><span>支出<b>'+money(expense)+'</b></span><span>结余<b>'+money(income-expense)+'</b></span></div>';
  if(!list.length){wrap.innerHTML=tools+summary+'<div class="empty"><div class="empty-icon">'+ic('receipt')+'</div><h3>'+(ui.query||ui.category!=='all'?'没有找到匹配的流水':'这个月还没有流水记录')+'</h3><p>'+(ui.query||ui.category!=='all'?'试试清空搜索关键词或切换分类。':'点击右上角「记一笔」，把今天的第一笔收支记下来。')+'</p><button type="button" class="btn primary sm" data-action="open-add">'+ic('plus',15)+' 记一笔</button></div>';return;}
  var groups=[];var map={};list.forEach(function(t){if(!map[t.date]){map[t.date]={date:t.date,items:[]};groups.push(map[t.date]);}map[t.date].items.push(t);});
  var body=groups.map(function(g){var dayExp=g.items.filter(function(t){return t.type==='expense';}).reduce(function(s,t){return s+Number(t.amount||0);},0);return '<div class="ledger-day"><div class="ledger-day-head"><strong>'+dateTitle(g.date)+' '+weekday(g.date)+'</strong><span>'+relDay(g.date)+'</span><span class="day-total">'+(dayExp>0?'当日支出 '+money(dayExp):'当日无支出')+'</span></div><div class="ledger-card">'+g.items.map(function(t){return txRow(t,true);}).join('')+'</div></div>';}).join('');
  wrap.innerHTML=tools+summary+body;
}

function render(){updateMonthLabel();renderNav();var ctx=$('#topContext');if(ctx){}if(ui.view==='overview')renderOverview();else renderLedger();saveState();}
function renderViewOnly(){updateMonthLabel();renderNav();if(ui.view==='overview')renderOverview();else renderLedger();}
function openAddModal(type){
  ui.modalType=type||'expense';renderModalFields();$('#modalLayer').classList.add('open');setTimeout(function(){var a=$('#txAmount');if(a)a.focus();},80);
}
function renderModalFields(){
  var type=ui.modalType;var cats=CATS.filter(function(c){return c.type===type;});
  $$('.type-btn').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-type')===type);b.classList.toggle('income',b.getAttribute('data-type')==='income');});
  var catSel=$('#txCategory');if(catSel){catSel.innerHTML=cats.map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+'</option>';}).join('');}
  var acct=$('#accountField');if(acct)acct.style.display=DATA_MODE==='plus'?'':'none';
  var note=$('#noteField');if(note)note.style.display=DATA_MODE==='minimal'?'none':'';
  var title=$('#modalTitle');if(title)title.textContent=type==='income'?'记一笔收入':'记一笔支出';
  var err=$('#modalError');if(err)err.classList.remove('show');
}
function closeModal(){$('#modalLayer').classList.remove('open');}
function saveTx(e){
  e.preventDefault();var amount=Number($('#txAmount').value);var category=$('#txCategory').value;var date=$('#txDate').value;var note=DATA_MODE==='minimal'?'':String($('#txNote').value||'').trim();var account=DATA_MODE==='plus'?$('#txAccount').value:'微信支付';var err=$('#modalError');
  function fail(m){err.textContent=m;err.classList.add('show');}
  if(!isFinite(amount)||amount<=0){fail('请输入大于 0 的金额。');return;}
  if(amount>99999999){fail('金额太大啦，请检查是否多输入了数字。');return;}
  if(!category){fail('请选择一个分类。');return;}
  if(!date){fail('请选择日期。');return;}
  var t={id:'tx_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),type:ui.modalType,amount:Math.round(amount*100)/100,category:category,date:date,note:note,account:account,createdAt:nowIso()};
  state.transactions.push(t);saveState();closeModal();if(String(date).slice(0,7)!==ui.month){ui.month=String(date).slice(0,7);}render();showToast('已记下一笔'+(t.type==='income'?'收入':'支出')+' '+money(t.amount),'success');
}
function deleteTx(id){var t=null;for(var i=0;i<state.transactions.length;i++){if(state.transactions[i].id===id)t=state.transactions[i];}if(!t)return;if(!window.confirm('确定删除这笔'+(t.type==='income'?'收入':'支出')+' '+money(t.amount)+' 吗？删除后无法恢复。'))return;state.transactions=state.transactions.filter(function(x){return x.id!==id;});saveState();renderViewOnly();showToast('已删除这笔记录','success');}
function exportData(){var payload={app:CFG.appName,exportedAt:nowIso(),transactions:state.transactions,budgets:state.budgets,goal:state.goal};var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});var url=URL.createObjectURL(blob);var a=document.createElement('a');a.href=url;a.download=String(CFG.appName).replace(/[^a-zA-Z0-9\\u4e00-\\u9fa5_-]/g,'')+'-ledger.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1200);showToast('已导出账本备份','success');}

$$('.nav-item').forEach(function(b){b.addEventListener('click',function(){ui.view=b.getAttribute('data-view');ui.query='';ui.category='all';var si=$('#searchInput');if(si)si.value='';renderViewOnly();});});
$('#prevMonth').addEventListener('click',function(){ui.month=shiftMonth(ui.month,-1);ui.category='all';renderViewOnly();});
$('#nextMonth').addEventListener('click',function(){ui.month=shiftMonth(ui.month,1);ui.category='all';renderViewOnly();});
$('#addTxBtn').addEventListener('click',function(){openAddModal('expense');});
$('#exportBtn').addEventListener('click',exportData);
var searchInput=$('#searchInput');if(searchInput)searchInput.addEventListener('input',function(){ui.query=this.value.trim();if(ui.view==='ledger')renderLedger();});
var content=$('#content');
content.addEventListener('click',function(e){var a=e.target.closest('[data-action]');if(!a)return;var act=a.getAttribute('data-action');if(act==='go-ledger'){ui.view='ledger';renderViewOnly();return;}if(act==='open-add'){openAddModal('expense');return;}if(act==='delete-tx'){deleteTx(a.getAttribute('data-id'));return;}});
content.addEventListener('change',function(e){var t=e.target;if(!t)return;if(t.id==='ledgerCat'){ui.category=t.value;renderLedger();return;}if(t.getAttribute('data-budget')){var id=t.getAttribute('data-budget');var v=Number(t.value);if(!isFinite(v)||v<0)v=0;state.budgets[id]=Math.round(v);saveState();renderOverview();showToast('「'+cat(id).name+'」预算已更新为 '+money(v),'success');return;}if(t.id==='goalInput'){var g=Number(t.value);if(!isFinite(g)||g<0)g=0;state.goal=Math.round(g);saveState();renderOverview();showToast('储蓄目标已更新为 '+money(state.goal),'success');}});
$$('.type-btn').forEach(function(b){b.addEventListener('click',function(){ui.modalType=b.getAttribute('data-type');renderModalFields();});});
$('#modalClose').addEventListener('click',closeModal);$('#cancelBtn').addEventListener('click',closeModal);$('#txForm').addEventListener('submit',saveTx);$('#modalLayer').addEventListener('mousedown',function(e){if(e.target===this)closeModal();});
$('#txDate').value=todayStr();
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&$('#modalLayer').classList.contains('open'))closeModal();});
render();
})();
`;

export function buildFinanceHtml(args: EngineArgs): string {
  const { spec, theme, enabled, dataMode, appName, tagline, projectId } = args;
  const seed = buildSeed();
  const config = { appName, tagline, storageKey: `morph.finance.${projectId}` };
  const allKeys = spec.features.map((f) => f.key);
  const icons = iconMapScript(["wallet", "plus", "search", "download", "trash", "x", "check", "chart", "chevronLeft", "chevronRight", "coffee", "bag", "cart", "heart", "book", "sun", "building", "leaf", "sparkles", "target", "trend", "alert", "calendar", "filter", "receipt", "edit", "info", "layers", "checkCircle", "arrowRight", "briefcase", "mapPin", "message"]);
  const script = FINANCE_JS
    .replace("__CONFIG__", () => scriptJson(config))
    .replace("__SEED__", () => scriptJson(seed))
    .replace("__ICONS__", () => icons)
    .replace("__DATA_MODE__", () => scriptJson(dataMode));
  const body = `<div class="app">
  <aside class="side">
    <div class="brand"><div class="brand-mark">${icon("wallet", 19)}</div><div class="brand-text"><strong>${escHtml(appName)}</strong><span>PERSONAL LEDGER</span></div></div>
    <div class="side-label">我的账本</div>
    <nav class="nav" aria-label="账本导航">
      <button class="nav-item active" data-view="overview">${icon("chart", 18)}<span>账本概览</span></button>
      <button class="nav-item" data-view="ledger">${icon("receipt", 18)}<span>流水明细</span></button>
    </nav>
    <div class="side-foot">
      <div class="side-note"><strong>慢慢来，比较快。</strong><p>记账不是为了约束每一笔消费，而是让自己清楚地知道，钱正在流向哪里。</p></div>
      <div class="saved-pill"><span class="saved-dot"></span><span>数据已自动保存</span></div>
    </div>
  </aside>
  <main class="main">
    <div class="main-inner">
      <header class="topbar">
        <div class="search-wrap" id="topSearch" data-morph-feature="search">${icon("search", 17)}<input id="searchInput" type="search" placeholder="搜索备注、分类或金额…" autocomplete="off" aria-label="搜索流水"></div>
        <div class="top-actions">
          <button id="exportBtn" class="btn ghost" data-morph-feature="export" style="display:none">${icon("download", 16)}<span>导出</span></button>
          <div class="month-switch"><button id="prevMonth" type="button" aria-label="上个月">${icon("chevronLeft", 17)}</button><span class="month-label" id="monthLabel"></span><button id="nextMonth" type="button" aria-label="下个月">${icon("chevronRight", 17)}</button></div>
          <button id="addTxBtn" class="btn primary">${icon("plus", 17)}<span>记一笔</span></button>
        </div>
      </header>
      <section class="page-head"><div class="eyebrow">FINANCE · 月度账本</div><h1>每一笔，<em>都算数。</em></h1><p id="pageSub">${escHtml(appName)} · 正在查看本月账本</p></section>
      <section id="content" aria-live="polite"></section>
    </div>
  </main>
</div>
<div class="modal-layer" id="modalLayer" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
  <div class="modal-card">
    <div class="modal-head"><div><div class="modal-title" id="modalTitle">记一笔支出</div><div class="modal-sub">几秒钟记下这一笔，月底会感谢现在的自己。</div></div><button class="icon-btn" id="modalClose" type="button" aria-label="关闭">${icon("x", 18)}</button></div>
    <form id="txForm" novalidate>
      <div class="type-toggle"><button type="button" class="type-btn active" data-type="expense">${icon("receipt", 16)} 支出</button><button type="button" class="type-btn income" data-type="income">${icon("wallet", 16)} 收入</button></div>
      <div class="amount-field"><span>¥</span><input id="txAmount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" aria-label="金额" required></div>
      <div class="form-grid">
        <div class="field"><label for="txCategory">分类</label><select id="txCategory"></select></div>
        <div class="field"><label for="txDate">日期</label><input id="txDate" type="date" required></div>
        <div class="field" id="accountField"><label for="txAccount">支付方式</label><select id="txAccount"><option>微信支付</option><option>支付宝</option><option>银行卡</option><option>信用卡</option><option>现金</option></select></div>
        <div class="field span-2" id="noteField"><label for="txNote">备注（选填）</label><textarea id="txNote" placeholder="这笔钱花在了哪里？"></textarea></div>
      </div>
      <div class="form-error" id="modalError" role="alert"></div>
      <div class="modal-foot"><button class="btn ghost" type="button" id="cancelBtn">取消</button><button class="btn primary" type="submit">${icon("check", 16)} 保存这一笔</button></div>
    </form>
  </div>
</div>
<div class="toast" id="toast" role="status"></div>`;
  return htmlDocument({
    title: `${appName} · 账本`,
    description: `${appName} — ${tagline}`,
    head: featureGates(allKeys, enabled),
    css: themeCssVars(theme) + BASE_CSS + FINANCE_CSS,
    body,
    script,
    theme,
  });
}

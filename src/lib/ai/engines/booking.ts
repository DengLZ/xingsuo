import type { Theme } from "../themes";
import { BASE_CSS, dateOffset, escHtml, featureGates, htmlDocument, icon, iconMapScript, scriptJson, themeCssVars } from "./shared";
import type { EngineArgs } from "./studio";

interface ServiceSeed {
  id: string;
  name: string;
  duration: number;
  price: number;
  blurb: string;
  icon: string;
}

function servicesForPrompt(prompt: string, theme: Theme): ServiceSeed[] {
  const p = prompt;
  if (/咖啡|咖啡馆|咖啡店|手冲/.test(p)) {
    return [
      { id: "s1", name: "单人精品手冲体验", duration: 60, price: 128, blurb: "从选豆、研磨到注水，慢慢喝懂一杯手冲的温度。", icon: "coffee" },
      { id: "s2", name: "双人咖啡品鉴", duration: 90, price: 228, blurb: "三支不同产区的豆子，和重要的人一起分享风味。", icon: "heart" },
      { id: "s3", name: "周末拉花入门小班", duration: 120, price: 268, blurb: "从奶泡打发到心形拉花，把第一杯作品端给自己。", icon: "sparkles" },
    ];
  }
  if (/美甲|美睫|手部护理/.test(p)) {
    return [
      { id: "s1", name: "日式纯色美甲", duration: 60, price: 168, blurb: "低饱和显白色系，干净耐看的日常款式。", icon: "heart" },
      { id: "s2", name: "猫眼渐变美甲", duration: 90, price: 238, blurb: "随光线流动的细闪，让指尖多一点小心思。", icon: "sparkles" },
      { id: "s3", name: "手部护理 SPA", duration: 45, price: 98, blurb: "温和去角质与深度滋润，让双手柔软下来。", icon: "leaf" },
    ];
  }
  if (/理发|发型|沙龙|剪发|美发/.test(p)) {
    return [
      { id: "s1", name: "设计师精剪", duration: 60, price: 128, blurb: "先聊清楚脸型与日常打理习惯，再动剪刀。", icon: "user" },
      { id: "s2", name: "染发造型", duration: 120, price: 398, blurb: "植物染膏与低损伤工艺，找到适合你的发色。", icon: "sparkles" },
      { id: "s3", name: "头皮深层护理", duration: 45, price: 168, blurb: "舒缓清洁与头皮按摩，给头发一次深呼吸。", icon: "leaf" },
    ];
  }
  if (/健身|私教|瑜伽|普拉提|运动|体能/.test(p)) {
    return [
      { id: "s1", name: "一对一私教体验", duration: 60, price: 299, blurb: "体测、动作评估与一节完整训练，找到适合你的强度。", icon: "fire" },
      { id: "s2", name: "体态评估与方案", duration: 90, price: 199, blurb: "从站姿、呼吸到发力模式，给出一份可执行的练习建议。", icon: "target" },
      { id: "s3", name: "双人训练课", duration: 60, price: 399, blurb: "和朋友一起练，互相监督，更容易坚持下去。", icon: "users" },
    ];
  }
  if (/咨询|心理|顾问|诊疗|医生|问诊|辅导/.test(p)) {
    return [
      { id: "s1", name: "初次一对一咨询", duration: 60, price: 399, blurb: "梳理当前困扰与期待，一起找到下一步的方向。", icon: "message" },
      { id: "s2", name: "深度方案沟通", duration: 90, price: 599, blurb: "更充裕的时间，深入梳理问题与可执行的行动方案。", icon: "sparkles" },
      { id: "s3", name: "轻量体验咨询", duration: 45, price: 199, blurb: "先聊一聊，看看彼此是否适合长期合作。", icon: "sun" },
    ];
  }
  return [
    { id: "s1", name: "一对一专属体验", duration: 60, price: 199, blurb: "为你预留完整的一小时，从容体验，不被打扰。", icon: "sparkles" },
    { id: "s2", name: "深度定制服务", duration: 90, price: 329, blurb: "在了解需求之后，为你量身安排每一个细节。", icon: "target" },
    { id: "s3", name: "轻量体验场", duration: 45, price: 129, blurb: "第一次来？用更短的时间轻松感受一次。", icon: "leaf" },
  ];
}

const BOOKING_CSS = `
body{background:var(--bg);background-image:radial-gradient(circle at 88% -8%,var(--accent-faint),transparent 36%)}
.app{min-height:100vh}
.side{position:fixed;left:0;top:0;bottom:0;width:236px;background:var(--sidebar);color:var(--sidebar-ink);padding:30px 20px 24px;display:flex;flex-direction:column;z-index:20;overflow-y:auto}
.brand{display:flex;align-items:center;gap:11px;padding:0 6px;margin-bottom:38px}
.brand-mark{width:38px;height:38px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;flex:none}
.brand-text strong{display:block;font-family:var(--font-serif);font-size:19px;font-weight:700;letter-spacing:.02em;line-height:1.25}
.brand-text span{font-size:10px;color:var(--sidebar-muted);letter-spacing:.16em;text-transform:uppercase}
.side-label{font-size:10px;letter-spacing:.18em;color:var(--sidebar-muted);padding:0 12px;margin-bottom:12px}
.nav{display:flex;flex-direction:column;gap:5px}
.nav-item{display:flex;align-items:center;gap:11px;width:100%;padding:11px 13px;border-radius:12px;font-size:13.5px;color:var(--sidebar-muted);text-align:left;transition:.18s}
.nav-item:hover{color:var(--sidebar-ink);background:rgba(255,255,255,.07)}
.nav-item.active{background:var(--sidebar-ink);color:var(--sidebar);font-weight:680}
.nav-count{margin-left:auto;font-family:var(--font-mono);font-size:10.5px;background:rgba(255,255,255,.13);padding:2px 7px;border-radius:999px;color:var(--sidebar-ink)}
.nav-item.active .nav-count{background:var(--accent);color:var(--on-accent)}
.side-foot{margin-top:auto;padding-top:24px}
.hours-card{border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:15px;margin-bottom:14px;background:rgba(255,255,255,.045)}
.hours-card .hc-title{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--sidebar-ink);font-weight:650;margin-bottom:7px}
.hours-card .hc-time{font-family:var(--font-latin);font-size:20px;letter-spacing:-.02em;font-weight:650}
.hours-card .hc-sub{font-size:11px;color:var(--sidebar-muted);margin-top:5px;line-height:1.6}
.saved-pill{display:flex;align-items:center;gap:8px;color:var(--sidebar-muted);font-size:11px;padding:0 4px}
.saved-dot{width:7px;height:7px;border-radius:50%;background:#6DE0AD;box-shadow:0 0 0 4px rgba(109,224,173,.13)}
.main{margin-left:236px;padding:0 34px 64px;min-height:100vh}
.main-inner{max-width:1180px;margin:0 auto}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:24px 0 10px;min-height:70px}
.top-context{display:inline-flex;align-items:center;gap:8px;font-size:12px;color:var(--muted);background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:8px 14px}
.top-context i{width:6px;height:6px;border-radius:50%;background:var(--ok)}
.top-actions{display:flex;align-items:center;gap:8px;margin-left:auto}
.search-wrap{display:flex;align-items:center;gap:9px;height:42px;min-width:250px;max-width:420px;flex:1;background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:0 14px;color:var(--muted);transition:.2s}
.search-wrap:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.search-wrap input{flex:1;border:none;background:transparent;font-size:13px;min-width:0;color:var(--ink)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 16px;border-radius:12px;font-size:13px;font-weight:650;white-space:nowrap;transition:.18s;border:1px solid transparent}
.btn:active{transform:translateY(1px)}
.btn.primary{background:var(--accent);color:var(--on-accent);box-shadow:0 8px 18px color-mix(in srgb,var(--accent) 24%,transparent)}
.btn.primary:hover{filter:brightness(1.05);transform:translateY(-1px)}
.btn.primary:disabled{opacity:.45;box-shadow:none;cursor:not-allowed;transform:none;filter:none}
.btn.ghost{background:var(--surface);border-color:var(--line);color:var(--ink)}
.btn.ghost:hover{border-color:var(--accent);color:var(--accent)}
.btn.soft{background:var(--accent-soft);color:var(--accent-deep);border-color:transparent}
.btn.soft:hover{background:var(--accent);color:var(--on-accent)}
.btn.sm{height:32px;padding:0 11px;border-radius:9px;font-size:12px}
.btn.wide{width:100%}
.btn.danger{background:color-mix(in srgb,var(--danger) 10%,var(--surface));color:var(--danger);border-color:color-mix(in srgb,var(--danger) 24%,transparent)}
.icon-btn{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;color:var(--muted);transition:.18s;flex:none}
.icon-btn:hover{background:var(--surface2);color:var(--ink)}
.page-head{padding:20px 0 26px}
.eyebrow{font-family:var(--font-mono);font-size:10.5px;letter-spacing:.15em;color:var(--accent-deep);font-weight:650;margin-bottom:11px}
.theme-dark .eyebrow{color:var(--accent)}
.page-head h1{font-family:var(--font-serif);font-size:clamp(32px,4.5vw,52px);line-height:1.16;letter-spacing:-.035em;font-weight:700;max-width:820px;text-wrap:balance}
.page-head h1 em{font-style:italic;color:var(--accent)}
.page-head p{font-size:14px;color:var(--muted);margin-top:13px;max-width:620px;line-height:1.75}
.booking-layout{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(300px,.82fr);gap:24px;align-items:start}
.booking-main{display:flex;flex-direction:column;gap:18px}
.step{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 2px);padding:24px;box-shadow:var(--shadow-soft);animation:morphIn .4s both}
.step-head{display:flex;align-items:flex-start;gap:13px;margin-bottom:19px}
.step-num{font-family:var(--font-mono);font-size:11px;font-weight:650;color:var(--accent-deep);background:var(--accent-soft);border-radius:8px;padding:4px 7px;line-height:1.5;flex:none;margin-top:2px}
.theme-dark .step-num{color:var(--accent)}
.step-head h2{font-size:16px;font-weight:730;letter-spacing:-.015em}
.step-head p{font-size:12px;color:var(--muted);margin-top:4px}
.service-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px}
.service-card{position:relative;text-align:left;background:var(--bg);border:1.5px solid var(--line);border-radius:16px;padding:17px 16px 15px;display:flex;flex-direction:column;gap:8px;transition:.2s;min-height:170px;overflow:hidden}
.service-card:hover{border-color:color-mix(in srgb,var(--accent) 50%,var(--line));transform:translateY(-2px)}
.service-card.selected{border-color:var(--accent);background:var(--accent-faint);box-shadow:0 0 0 3px var(--accent-soft)}
.service-icon{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent-deep);margin-bottom:3px}
.service-card:nth-child(2) .service-icon{background:color-mix(in srgb,var(--accent-2) 15%,var(--surface));color:var(--accent-2)}
.service-name{font-size:14px;font-weight:700;line-height:1.45;letter-spacing:-.01em}
.service-blurb{font-size:11.5px;color:var(--muted);line-height:1.65;flex:1}
.service-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:3px}
.service-price{font-family:var(--font-latin);font-size:17px;font-weight:750;letter-spacing:-.02em}
.service-price small{font-size:10px;color:var(--muted);font-weight:500;margin-left:3px}
.service-duration{font-size:10.5px;color:var(--muted);background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:2px 8px;white-space:nowrap}
.service-check{position:absolute;top:13px;right:13px;width:20px;height:20px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:none;place-items:center}
.service-card.selected .service-check{display:grid}
.service-manage{margin-top:13px}
.date-tabs{display:flex;gap:8px;overflow-x:auto;padding-bottom:5px;margin-bottom:15px}
.date-tab{flex:none;min-width:68px;padding:10px 9px;border-radius:13px;border:1.5px solid var(--line);background:var(--surface);text-align:center;transition:.18s}
.date-tab:hover{border-color:var(--accent)}
.date-tab.active{background:var(--ink);border-color:var(--ink);color:var(--surface)}
.date-tab .dt-week{display:block;font-size:10.5px;color:var(--muted);margin-bottom:3px}
.date-tab.active .dt-week{color:color-mix(in srgb,var(--surface) 65%,var(--ink))}
.date-tab .dt-day{display:block;font-family:var(--font-latin);font-size:15px;font-weight:700;letter-spacing:-.01em}
.slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:8px}
.slot{padding:10px 6px;border:1.5px solid var(--line);background:var(--surface);border-radius:11px;font-family:var(--font-latin);font-size:13px;font-weight:650;color:var(--ink);transition:.16s;font-variant-numeric:tabular-nums}
.slot:hover:not(:disabled){border-color:var(--accent);color:var(--accent-deep);background:var(--accent-faint)}
.slot.selected{background:var(--accent);color:var(--on-accent);border-color:var(--accent);box-shadow:0 6px 14px color-mix(in srgb,var(--accent) 24%,transparent)}
.slot:disabled{color:var(--muted);background:var(--surface2);border-color:transparent;cursor:not-allowed;text-decoration:line-through;opacity:.62}
.no-slots{grid-column:1/-1;padding:18px;border:1.5px dashed var(--line);border-radius:12px;color:var(--muted);font-size:12.5px;text-align:center;line-height:1.7}
.summary-card{position:sticky;top:20px;background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 4px);padding:24px;box-shadow:var(--shadow);overflow:hidden;animation:morphSlide .4s both}
.summary-card::before{content:"";position:absolute;left:0;top:0;right:0;height:5px;background:linear-gradient(90deg,var(--accent),var(--accent-2))}
.summary-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:19px}
.summary-top strong{font-size:15px;font-weight:730}
.summary-tag{font-family:var(--font-mono);font-size:10px;color:var(--accent-deep);background:var(--accent-soft);padding:3px 8px;border-radius:999px}
.theme-dark .summary-tag{color:var(--accent)}
.summary-service{display:flex;align-items:center;gap:12px;padding-bottom:16px;border-bottom:1px dashed var(--line);margin-bottom:14px}
.summary-service .ss-icon{width:42px;height:42px;border-radius:13px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center;flex:none}
.summary-service strong{display:block;font-size:14px;font-weight:700;line-height:1.45}
.summary-service span{font-size:11.5px;color:var(--muted)}
.summary-rows{display:flex;flex-direction:column;gap:9px;margin-bottom:19px}
.summary-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px}
.summary-row span{color:var(--muted);display:flex;align-items:center;gap:6px}
.summary-row strong{font-weight:650;text-align:right}
.summary-row.total{padding-top:12px;margin-top:4px;border-top:1px solid var(--line);font-size:14px}
.summary-row.total strong{font-family:var(--font-latin);font-size:22px;letter-spacing:-.03em}
.form-field{display:flex;flex-direction:column;gap:6px;margin-bottom:12px}
.form-field label{font-size:11.5px;font-weight:650;color:var(--ink)}
.form-field label span{color:var(--accent);margin-left:2px}
.form-field input,.form-field textarea,.form-field select{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-size:13px;color:var(--ink);transition:.15s}
.form-field textarea{resize:vertical;min-height:64px;line-height:1.6}
.form-field input:focus,.form-field textarea:focus,.form-field select:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);background:var(--surface)}
.form-hint{font-size:10.5px;color:var(--muted);text-align:center;margin-top:11px;line-height:1.6}
.form-error{font-size:12px;color:var(--danger);margin-bottom:10px;line-height:1.6;display:none}
.form-error.show{display:block}
.success-card{text-align:center;padding:10px 0 2px;animation:morphPop .45s both}
.success-icon{width:58px;height:58px;border-radius:50%;background:color-mix(in srgb,var(--ok) 15%,var(--surface));color:var(--ok);display:grid;place-items:center;margin:0 auto 14px}
.success-card h3{font-size:20px;font-weight:750;margin-bottom:6px}
.success-card p{font-size:12.5px;color:var(--muted);line-height:1.7;margin-bottom:17px}
.receipt{background:var(--bg);border:1px dashed var(--line);border-radius:14px;padding:15px;text-align:left;margin-bottom:16px;display:flex;flex-direction:column;gap:8px}
.receipt-row{display:flex;justify-content:space-between;gap:10px;font-size:12.5px}
.receipt-row span{color:var(--muted)}
.receipt-row strong{font-weight:650;text-align:right}
.receipt-row.total{padding-top:9px;border-top:1px dashed var(--line)}
.receipt-row.total strong{color:var(--accent-deep);font-size:15px}
.success-actions{display:flex;flex-direction:column;gap:8px}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:18px}
.stat-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:17px 18px 15px;position:relative;overflow:hidden;box-shadow:var(--shadow-soft);animation:morphIn .4s both}
.stat-card::after{content:"";position:absolute;right:-28px;top:-28px;width:88px;height:88px;border-radius:50%;background:var(--accent-faint)}
.stat-top{display:flex;align-items:center;justify-content:space-between;color:var(--muted);font-size:12px;margin-bottom:9px;position:relative;z-index:1}
.stat-icon{width:32px;height:32px;border-radius:10px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center}
.theme-dark .stat-icon{color:var(--accent)}
.stat-value{font-family:var(--font-latin);font-size:28px;line-height:1.15;font-weight:750;letter-spacing:-.035em;position:relative;z-index:1;font-variant-numeric:tabular-nums}
.stat-hint{font-size:11.5px;color:var(--muted);margin-top:6px}
.filters{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:17px}
.chip{padding:6px 12px;border-radius:999px;font-size:12px;font-weight:550;color:var(--muted);background:var(--surface);border:1px solid var(--line);transition:.15s;display:inline-flex;align-items:center;gap:6px}
.chip:hover{color:var(--ink)}
.chip.active{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.chip .chip-count{font-family:var(--font-mono);font-size:10.5px;opacity:.65}
.agenda-group{margin-bottom:24px;animation:morphIn .35s both}
.agenda-date{display:flex;align-items:baseline;gap:10px;margin-bottom:10px;padding-left:2px}
.agenda-date strong{font-size:14px;font-weight:730}
.agenda-date span{font-size:11.5px;color:var(--muted)}
.agenda-date .count{margin-left:auto;font-family:var(--font-mono);font-size:10.5px}
.agenda-row{display:flex;align-items:center;gap:16px;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin-bottom:9px;transition:.18s;box-shadow:var(--shadow-soft)}
.agenda-row:hover{border-color:color-mix(in srgb,var(--accent) 38%,var(--line));transform:translateY(-1px)}
.agenda-row.cancelled{opacity:.66}
.agenda-time{width:78px;flex:none}
.agenda-time strong{display:block;font-family:var(--font-latin);font-size:20px;font-weight:750;letter-spacing:-.025em;line-height:1.2}
.agenda-time span{font-size:10.5px;color:var(--muted);font-family:var(--font-mono)}
.agenda-line{width:3px;align-self:stretch;border-radius:99px;background:var(--accent);flex:none}
.agenda-row.done .agenda-line{background:var(--ok)}
.agenda-row.cancelled .agenda-line{background:var(--line)}
.agenda-info{flex:1;min-width:0}
.agenda-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:5px}
.agenda-top h3{font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cust-tag{font-size:10.5px;color:var(--muted);background:var(--surface2);padding:2px 8px;border-radius:6px;font-weight:500}
.agenda-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--muted);line-height:1.6}
.agenda-meta b{font-weight:650;color:var(--ink)}
.agenda-meta i{font-style:normal;opacity:.4;margin:0 2px}
.status-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:10.5px;font-weight:650;white-space:nowrap}
.status-badge i{width:5px;height:5px;border-radius:50%;background:currentColor}
.agenda-actions{display:flex;align-items:center;gap:6px;flex:none;flex-wrap:wrap;justify-content:flex-end}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:54px 24px;background:var(--surface);border:1.5px dashed var(--line);border-radius:var(--radius);color:var(--muted)}
.empty-icon{width:56px;height:56px;border-radius:18px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center;margin-bottom:14px}
.empty h3{font-size:16px;color:var(--ink);font-weight:700;margin-bottom:6px}
.empty p{font-size:12.5px;max-width:320px;line-height:1.75;margin-bottom:16px}
.modal-layer{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(12,10,8,.42);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:.2s}
.modal-layer.open{opacity:1;pointer-events:auto}
.modal-card{width:min(560px,100%);max-height:calc(100vh - 40px);overflow-y:auto;background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 6px);padding:25px;box-shadow:0 30px 80px rgba(0,0,0,.28);transform:translateY(10px) scale(.98);transition:.22s}
.modal-layer.open .modal-card{transform:none}
.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:19px}
.modal-title{font-size:21px;font-weight:750;letter-spacing:-.02em}
.modal-sub{font-size:12px;color:var(--muted);margin-top:4px;line-height:1.6}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px 15px}
.form-grid .form-field{margin-bottom:0}
.form-grid .span-2{grid-column:span 2}
.modal-foot{display:flex;justify-content:flex-end;gap:9px;margin-top:21px;padding-top:16px;border-top:1px solid var(--line)}
.service-manager-list{display:flex;flex-direction:column;gap:9px;max-height:310px;overflow-y:auto;margin-bottom:14px}
.service-manager-row{display:grid;grid-template-columns:1.6fr .65fr .75fr auto;gap:8px;align-items:center}
.service-manager-row input{padding:9px 10px;border-radius:9px;border:1px solid var(--line);background:var(--bg);font-size:12.5px;min-width:0;color:var(--ink)}
.service-manager-row .icon-btn:hover{color:var(--danger);background:color-mix(in srgb,var(--danger) 10%,var(--surface))}
.service-add{display:grid;grid-template-columns:1.5fr .6fr .75fr auto;gap:8px;padding-top:14px;border-top:1px dashed var(--line)}
.service-add input{padding:9px 10px;border-radius:9px;border:1px solid var(--line);background:var(--bg);font-size:12.5px;min-width:0;color:var(--ink)}
.sm-label{font-size:10.5px;color:var(--muted);margin-bottom:4px;display:block}
.toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);background:var(--ink);color:var(--surface);padding:11px 18px;border-radius:999px;font-size:12.5px;font-weight:600;z-index:80;opacity:0;pointer-events:none;transition:.25s;box-shadow:0 14px 36px rgba(0,0,0,.22);max-width:calc(100vw - 36px);text-align:center}
.toast.show{opacity:1;transform:translate(-50%,0)}
.toast.err{background:var(--danger);color:#fff}
@media (max-width:1080px){.booking-layout{grid-template-columns:1fr}.summary-card{position:static}.service-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.side{position:sticky;top:0;bottom:auto;width:100%;height:auto;flex-direction:row;align-items:center;padding:10px 14px;gap:10px;overflow-x:auto}.brand{margin-bottom:0;padding:0;flex:none}.brand-mark{width:32px;height:32px}.brand-text span,.side-label,.side-foot{display:none}.brand-text strong{font-size:16px;white-space:nowrap}.nav{flex-direction:row;margin-left:8px;gap:4px}.nav-item{padding:8px 10px;font-size:12px;white-space:nowrap;width:auto}.nav-item.active{background:var(--accent);color:var(--on-accent)}.nav-count{display:none}.main{margin-left:0;padding:0 18px 44px}.topbar{flex-wrap:wrap}.search-wrap{min-width:100%;max-width:none;flex-basis:100%;order:2}.page-head{padding-top:14px}.service-grid{grid-template-columns:1fr}.service-card{min-height:0}.step{padding:19px}.agenda-row{flex-wrap:wrap;gap:11px}.agenda-info{flex-basis:calc(100% - 100px)}.agenda-actions{flex-basis:100%;justify-content:flex-start;padding-left:95px}}
@media (max-width:600px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.form-grid{grid-template-columns:1fr}.form-grid .span-2{grid-column:span 1}.agenda-actions{padding-left:0}.modal-card{padding:20px}.summary-card{padding:20px}.service-add,.service-manager-row{grid-template-columns:1fr 1fr}.service-add .btn{grid-column:span 2}}
`;

const BOOKING_JS = `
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
function nowIso(){return new Date().toISOString();}
function loadState(){
  try{var raw=localStorage.getItem(STORE_KEY);if(raw){var p=JSON.parse(raw);if(p&&Array.isArray(p.services)&&Array.isArray(p.bookings))return {services:p.services,bookings:p.bookings};}}catch(e){}
  return clone(SEED);
}
var state=loadState();
var ui={view:'book',serviceId:state.services.length?state.services[0].id:null,date:null,slot:null,formName:'',formPhone:'',formNotes:'',justBooked:null,agendaFilter:'all',query:'',editingId:null,serviceManagerOpen:false};
function todayStr(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function dateFromDs(ds){var p=String(ds).split('-');return new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));}
function offsetDate(days){var d=new Date();d.setDate(d.getDate()+days);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function saveState(){try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){showToast('保存失败：当前环境不支持本地存储','err');}}
function findService(id){for(var i=0;i<state.services.length;i++){if(state.services[i].id===id)return state.services[i];}return null;}
function findBooking(id){for(var i=0;i<state.bookings.length;i++){if(state.bookings[i].id===id)return state.bookings[i];}return null;}
function toMin(t){var p=String(t).split(':');return Number(p[0])*60+Number(p[1]);}
function fromMin(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
function price(n){return '¥'+Number(n||0).toLocaleString('zh-CN');}
function duration(m){return m>=60?(m%60===0?m/60+' 小时':(m/60).toFixed(1)+' 小时'):m+' 分钟';}
function endTime(time,dur){return fromMin(toMin(time)+Number(dur||60));}
function weekday(ds){return ['周日','周一','周二','周三','周四','周五','周六'][dateFromDs(ds).getDay()];}
function dateLabel(ds){var d=dateFromDs(ds);return (d.getMonth()+1)+'月'+d.getDate()+'日';}
function relativeDay(ds){var diff=Math.round((dateFromDs(ds).getTime()-dateFromDs(todayStr()).getTime())/86400000);if(diff===0)return '今天';if(diff===1)return '明天';if(diff===-1)return '昨天';if(diff<0)return Math.abs(diff)+' 天前';if(diff===2)return '后天';return diff+' 天后';}
var SLOT_TIMES=['10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00'];
var OPEN_MIN=600;var CLOSE_MIN=1140;
function overlaps(startA,endA,startB,endB){return startA<endB&&startB<endA;}
function isAvailable(serviceId,date,time,excludeId){
  var svc=findService(serviceId);if(!svc)return false;var start=toMin(time);var dur=Number(svc.duration)||60;var end=start+dur;
  if(start<OPEN_MIN||end>CLOSE_MIN)return false;
  if(date===todayStr()){var now=new Date();var cur=now.getHours()*60+now.getMinutes();if(start<=cur+10)return false;}
  for(var i=0;i<state.bookings.length;i++){var b=state.bookings[i];if(b.id===excludeId||b.date!==date||b.status==='cancelled')continue;var bs=toMin(b.time);var be=bs+Number(b.duration||60);if(overlaps(start,end,bs,be))return false;}
  return true;
}
function firstAvailableDate(serviceId,excludeId){for(var i=0;i<7;i++){var ds=offsetDate(i);for(var j=0;j<SLOT_TIMES.length;j++){if(isAvailable(serviceId,ds,SLOT_TIMES[j],excludeId))return ds;}}return offsetDate(1);}
function ensureSelection(){
  if(!state.services.length){ui.serviceId=null;return;}
  if(!findService(ui.serviceId))ui.serviceId=state.services[0].id;
  if(!ui.date)ui.date=firstAvailableDate(ui.serviceId);
  if(ui.slot&&!isAvailable(ui.serviceId,ui.date,ui.slot))ui.slot=null;
}
ensureSelection();

function statusMeta(st){if(st==='done')return {label:'已完成',color:'#1E9B78'};if(st==='cancelled')return {label:'已取消',color:'#8E8B84'};return {label:'待到店',color:CFG.accent};}
function badge(st){var m=statusMeta(st);return '<span class="status-badge" style="color:'+m.color+';background:color-mix(in srgb,'+m.color+' 13%,var(--surface))"><i></i>'+m.label+'</span>';}
var toastTimer=null;
function showToast(msg,type){var el=$('#toast');el.textContent=msg;el.className='toast show'+(type==='err'?' err':'');clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.className='toast'+(type==='err'?' err':'');},2500);}

function renderNav(){
  $$('.nav-item').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-view')===ui.view);});
  var n=state.bookings.filter(function(b){return b.status==='confirmed';}).length;var badgeEl=$('#navPendingCount');if(badgeEl)badgeEl.textContent=n;
  var searchWrap=$('#topSearch');var newBtn=$('#newBookingBtn');var ctx=$('#topContext');
  if(searchWrap)searchWrap.style.display=ui.view==='agenda'?'':'none';
  if(newBtn)newBtn.style.display=ui.view==='agenda'?'':'none';
  if(ctx)ctx.innerHTML='<i></i>'+(ui.view==='agenda'?'经营者视角 · 日程管理':'顾客视角 · 在线预约');
}
function renderTopExport(){var e=$('#exportBtn');if(e)e.style.display=ui.view==='agenda'?'':'none';}

function serviceCard(s){
  var sel=s.id===ui.serviceId;
  return '<button type="button" class="service-card'+(sel?' selected':'')+'" data-service="'+esc(s.id)+'"><span class="service-check">'+ic('check')+'</span><span class="service-icon">'+ic(s.icon||'sparkles')+'</span><span class="service-name">'+esc(s.name)+'</span><span class="service-blurb">'+esc(s.blurb||'')+'</span><span class="service-foot"><span class="service-price">'+price(s.price)+'<small>/ 次</small></span><span class="service-duration">'+duration(Number(s.duration)||60)+'</span></span></button>';
}
function renderBooking(){
  var wrap=$('#content');
  if(!state.services.length){wrap.innerHTML='<div class="empty"><div class="empty-icon">'+ic('calendar')+'</div><h3>还没有可预约的服务</h3><p>在「服务项目管理」中添加第一个服务项目，顾客就可以开始预约了。</p><button class="btn primary sm" data-action="manage-services">'+ic('plus')+' 添加服务项目</button></div>';return;}
  var svc=findService(ui.serviceId)||state.services[0];
  var slots=SLOT_TIMES.map(function(t){return {time:t,available:isAvailable(svc.id,ui.date,t)};});
  if(ui.slot&&!isAvailable(svc.id,ui.date,ui.slot))ui.slot=null;
  var dateTabs='';
  for(var i=0;i<7;i++){var ds=offsetDate(i);var d=dateFromDs(ds);dateTabs+='<button type="button" class="date-tab'+(ds===ui.date?' active':'')+'" data-date="'+ds+'"><span class="dt-week">'+(i===0?'今天':weekday(ds))+'</span><span class="dt-day">'+(d.getMonth()+1)+'/'+String(d.getDate()).padStart(2,'0')+'</span></button>';}
  var anySlot=false;var slotHtml=slots.map(function(s){if(s.available)anySlot=true;return '<button type="button" class="slot'+(ui.slot===s.time?' selected':'')+'" data-slot="'+s.time+'"'+(s.available?'':' disabled')+'>'+s.time+'</button>';}).join('');
  if(!anySlot)slotHtml='<div class="no-slots">这一天的时间已经排满啦。<br>试试切换其他日期，或其他服务项目。</div>';
  var summary='';
  if(ui.justBooked){var b=findBooking(ui.justBooked);if(b){summary='<div class="success-card"><div class="success-icon">'+ic('check')+'</div><h3>预约成功</h3><p>已为你预留以下时段，期待与你见面。<br>如需调整，可提前联系我们。</p><div class="receipt"><div class="receipt-row"><span>预约项目</span><strong>'+esc(b.serviceName)+'</strong></div><div class="receipt-row"><span>到店时间</span><strong>'+dateLabel(b.date)+' '+esc(b.time)+' – '+endTime(b.time,b.duration)+'</strong></div><div class="receipt-row"><span>预约人</span><strong>'+esc(b.customerName)+'</strong></div><div class="receipt-row total"><span>到店支付</span><strong>'+price(b.price)+'</strong></div></div><div class="success-actions"><button type="button" class="btn primary wide" data-action="book-another">继续预约</button><button type="button" class="btn ghost wide" data-action="go-agenda">查看预约日程</button></div></div>';}}
  if(!summary){summary='<div class="summary-top"><strong>预约摘要</strong><span class="summary-tag">STEP 03</span></div><div class="summary-service"><span class="ss-icon">'+ic(svc.icon||'sparkles')+'</span><div><strong>'+esc(svc.name)+'</strong><span>'+duration(Number(svc.duration)||60)+' · '+esc(svc.blurb||'')+'</span></div></div><div class="summary-rows"><div class="summary-row"><span>'+ic('calendar')+' 到店日期</span><strong>'+dateLabel(ui.date)+' '+weekday(ui.date)+'</strong></div><div class="summary-row"><span>'+ic('clock')+' 预约时段</span><strong>'+(ui.slot?esc(ui.slot)+' – '+endTime(ui.slot,svc.duration):'尚未选择')+'</strong></div><div class="summary-row total"><span>到店支付</span><strong>'+price(svc.price)+'</strong></div></div><form id="bookingForm" novalidate><div class="form-error" id="bookingError"></div><div class="form-field"><label for="custName">怎么称呼你<span>*</span></label><input id="custName" name="customerName" type="text" placeholder="请输入你的称呼" value="'+esc(ui.formName)+'" autocomplete="name"></div>'+(DATA_MODE!=='minimal'?'<div class="form-field"><label for="custPhone">手机号码<span>*</span></label><input id="custPhone" name="phone" type="tel" inputmode="numeric" placeholder="用于接收预约确认" value="'+esc(ui.formPhone)+'" autocomplete="tel"></div><div class="form-field"><label for="custNotes">想提前告诉我们的事（选填）</label><textarea id="custNotes" name="notes" placeholder="例如：第一次来、需要靠窗的位置…">'+esc(ui.formNotes)+'</textarea></div>':'')+'<button type="submit" class="btn primary wide"'+(ui.slot?'':' disabled')+'>'+(ui.slot?'确认预约 · '+price(svc.price):'请先选择一个时段')+' '+ic('arrowRight')+'</button><p class="form-hint">预约免费 · 开始前 2 小时可免费取消或改期</p></form>';}
  wrap.innerHTML='<div class="booking-layout"><div class="booking-main"><section class="step"><div class="step-head"><span class="step-num">01</span><div><h2>选择服务</h2><p>挑一个此刻最想体验的项目</p></div></div><div class="service-grid">'+state.services.map(serviceCard).join('')+'</div><button type="button" class="btn ghost sm service-manage" data-action="manage-services" data-morph-feature="service_manage">'+ic('settings')+' 管理服务项目</button></section><section class="step" style="animation-delay:.06s"><div class="step-head"><span class="step-num">02</span><div><h2>选择日期与时间</h2><p>未来 7 天可预约，灰色时段已被占用</p></div></div><div class="date-tabs" role="tablist" aria-label="选择日期">'+dateTabs+'</div><div class="slots" aria-label="选择时段">'+slotHtml+'</div></section></div><aside class="summary-card">'+summary+'</aside></div>';
}
function renderStats(){
  var today=todayStr();var list=state.bookings.filter(function(b){return b.date===today&&b.status!=='cancelled';});
  var pending=list.filter(function(b){return b.status==='confirmed';}).length;var done=list.filter(function(b){return b.status==='done';}).length;var revenue=list.reduce(function(s,b){return s+Number(b.price||0);},0);
  return '<div class="stats"><div class="stat-card"><div class="stat-top"><span>今日预约</span><span class="stat-icon">'+ic('calendar')+'</span></div><div class="stat-value">'+list.length+'</div><div class="stat-hint">'+(list.length?'今天共有 '+list.length+' 位顾客到店':'今天还没有预约，享受片刻清净')+'</div></div><div class="stat-card"><div class="stat-top"><span>待到店</span><span class="stat-icon">'+ic('clock')+'</span></div><div class="stat-value">'+pending+'</div><div class="stat-hint">'+(pending?'记得提前确认到店时间':'暂无待到店的预约')+'</div></div><div class="stat-card"><div class="stat-top"><span>已完成</span><span class="stat-icon">'+ic('checkCircle')+'</span></div><div class="stat-value">'+done+'</div><div class="stat-hint">已完成的服务会沉淀在这里</div></div><div class="stat-card"><div class="stat-top"><span>今日预计营收</span><span class="stat-icon">'+ic('wallet')+'</span></div><div class="stat-value">'+price(revenue)+'</div><div class="stat-hint">按今日有效预约金额汇总</div></div></div>';
}
function renderAgenda(){
  var wrap=$('#content');var all=state.bookings.slice();var counts={all:all.length,confirmed:0,done:0,cancelled:0};all.forEach(function(b){counts[b.status]=(counts[b.status]||0)+1;});
  var recs=all.filter(function(b){return ui.agendaFilter==='all'||b.status===ui.agendaFilter;});
  if(ui.query){var q=ui.query.toLowerCase();recs=recs.filter(function(b){return String(b.customerName||'').toLowerCase().indexOf(q)>=0||String(b.serviceName||'').toLowerCase().indexOf(q)>=0||String(b.phone||'').indexOf(q)>=0;});}
  var today=todayStr();
  recs.sort(function(a,b){var af=a.date>=today?0:1;var bf=b.date>=today?0:1;if(af!==bf)return af-bf;var d=String(a.date).localeCompare(String(b.date));if(d)return af===0?d:-d;return String(a.time).localeCompare(String(b.time));});
  var groups=[];var map={};recs.forEach(function(b){if(!map[b.date]){map[b.date]={date:b.date,items:[]};groups.push(map[b.date]);}map[b.date].items.push(b);});
  var filters=[['all','全部'],['confirmed','待到店'],['done','已完成'],['cancelled','已取消']].map(function(f){return '<button type="button" class="chip'+(ui.agendaFilter===f[0]?' active':'')+'" data-filter="'+f[0]+'">'+f[1]+'<span class="chip-count">'+counts[f[0]]+'</span></button>';}).join('');
  var body='';
  if(!groups.length){body='<div class="empty"><div class="empty-icon">'+ic('calendar')+'</div><h3>'+(ui.query?'没有找到匹配的预约':'这里还没有预约记录')+'</h3><p>'+(ui.query?'换一个顾客姓名、手机号或服务项目试试。':'点击右上角「新增预约」，或切换到顾客预约页体验一次完整下单。')+'</p></div>';}
  else{body=groups.map(function(g){var rows=g.items.map(function(b){
    var info='<b>'+esc(b.serviceName)+'</b><i>·</i>'+duration(Number(b.duration)||60)+'<i>·</i>'+price(b.price);
    if(DATA_MODE!=='minimal'&&b.phone)info+='<i>·</i>'+ic('phone')+' '+esc(b.phone);
    if(b.notes)info+='<div style="margin-top:3px;flex-basis:100%;opacity:.86">备注：'+esc(b.notes)+'</div>';
    var actions='';
    if(b.status==='confirmed')actions='<button type="button" class="btn primary sm" data-action="complete-booking" data-id="'+esc(b.id)+'">'+ic('check')+' 完成</button><button type="button" class="btn ghost sm" data-action="edit-booking" data-id="'+esc(b.id)+'">'+ic('edit')+' 改期</button><button type="button" class="btn ghost sm" data-action="cancel-booking" data-id="'+esc(b.id)+'">取消</button>';
    return '<article class="agenda-row '+esc(b.status)+'" data-id="'+esc(b.id)+'"><div class="agenda-time"><strong>'+esc(b.time)+'</strong><span>至 '+endTime(b.time,b.duration)+'</span></div><div class="agenda-line"></div><div class="agenda-info"><div class="agenda-top"><h3>'+esc(b.customerName)+'<span class="cust-tag">'+esc(b.serviceName)+'</span></h3>'+badge(b.status)+'</div><div class="agenda-meta" style="flex-wrap:wrap">'+info+'</div></div><div class="agenda-actions">'+actions+'</div></article>';
  }).join('');return '<div class="agenda-group"><div class="agenda-date"><strong>'+dateLabel(g.date)+' '+weekday(g.date)+'</strong><span>'+relativeDay(g.date)+'</span><span class="count">'+g.items.length+' 条预约</span></div>'+rows+'</div>';}).join('');}
  wrap.innerHTML='<div class="filters">'+filters+'</div>'+renderStats()+body;
}
function render(){
  renderNav();renderTopExport();
  var ctx=$('#topContext');if(ctx){/* handled in renderNav */}
  if(ui.view==='book')renderBooking();else renderAgenda();
  var meta=$('#topContext');if(meta){/* noop */}
  saveState();
}
function openModal(id){
  ui.editingId=id||null;var b=id?findBooking(id):null;var svc=b?findService(b.serviceId):state.services[0];
  var serviceOpts=state.services.map(function(s){return '<option value="'+esc(s.id)+'"'+(s.id===(b?b.serviceId:(state.services[0]||{}).id)?' selected':'')+'>'+esc(s.name)+' · '+duration(Number(s.duration)||60)+' · '+price(s.price)+'</option>';}).join('');
  var timeOpts=SLOT_TIMES.map(function(t){return '<option value="'+t+'"'+(b&&b.time===t?' selected':'')+'>'+t+'</option>';}).join('');
  var fields='<div class="form-field span-2"><label>服务项目<span>*</span></label><select name="serviceId" id="mService">'+serviceOpts+'</select></div>'+
    '<div class="form-field"><label>到店日期<span>*</span></label><input type="date" name="date" id="mDate" value="'+(b?b.date:offsetDate(0))+'" min="'+todayStr()+'"></div>'+
    '<div class="form-field"><label>开始时间<span>*</span></label><select name="time" id="mTime">'+timeOpts+'</select></div>'+
    '<div class="form-field"><label>顾客称呼<span>*</span></label><input type="text" name="customerName" value="'+esc(b?b.customerName:'')+'" placeholder="例如：林小满"></div>'+
    (DATA_MODE!=='minimal'?'<div class="form-field"><label>手机号码<span>*</span></label><input type="tel" inputmode="numeric" name="phone" value="'+esc(b?b.phone:'')+'" placeholder="用于预约确认"></div>':'')+
    (DATA_MODE!=='minimal'?'<div class="form-field span-2"><label>备注（选填）</label><textarea name="notes" placeholder="顾客偏好或其他需要留意的事…">'+esc(b?b.notes:'')+'</textarea></div>':'')+
    (b?'<div class="form-field span-2"><label>预约状态</label><select name="status" id="mStatus"><option value="confirmed"'+(b.status==='confirmed'?' selected':'')+'>待到店</option><option value="done"'+(b.status==='done'?' selected':'')+'>已完成</option><option value="cancelled"'+(b.status==='cancelled'?' selected':'')+'>已取消</option></select></div>':'');
  $('#modalTitle').textContent=b?'编辑预约 / 改期':'新增预约';
  $('#modalSub').textContent=b?'调整后将重新校验时段冲突，保存后即时同步到日程。':'手动为顾客登记一条预约，系统会自动校验时段冲突。';
  $('#modalFields').innerHTML=fields;$('#modalError').classList.remove('show');$('#modalError').textContent='';
  $('#modalLayer').classList.add('open');setTimeout(function(){var f=$('#mService');if(f)f.focus();},80);
}
function closeModal(){$('#modalLayer').classList.remove('open');ui.editingId=null;}
function modalError(msg){var el=$('#modalError');el.textContent=msg;el.classList.add('show');}
function saveModal(e){
  e.preventDefault();var fd=new FormData(e.target);var serviceId=String(fd.get('serviceId')||'');var svc=findService(serviceId);var date=String(fd.get('date')||'');var time=String(fd.get('time')||'');var name=String(fd.get('customerName')||'').trim();var phone=String(fd.get('phone')||'').trim();var notes=String(fd.get('notes')||'').trim();var status=String(fd.get('status')||'confirmed');
  if(!svc){modalError('请选择一个服务项目。');return;}
  if(!date){modalError('请选择到店日期。');return;}
  if(date<todayStr()){modalError('到店日期不能早于今天。');return;}
  if(!name){modalError('请填写顾客称呼。');return;}
  if(DATA_MODE!=='minimal'&&!phone){modalError('请填写手机号码，方便发送预约确认。');return;}
  if(DATA_MODE!=='minimal'&&!DATA_MODE_SAFE_PHONE(phone)){modalError('手机号码格式看起来不太对，请检查后再试。');return;}
  var existing=ui.editingId?findBooking(ui.editingId):null;var effectiveStatus=status;
  if(existing&&existing.status==='confirmed'&&status==='confirmed'){if(!isAvailable(serviceId,date,time,existing.id)){modalError('这个时段无法预约：可能已被占用、已过当前时间，或不足以容纳所选服务时长。');return;}}
  if(!existing&&!isAvailable(serviceId,date,time,null)){modalError('这个时段无法预约：可能已被占用、已过当前时间，或不足以容纳所选服务时长。');return;}
  if(existing){existing.serviceId=serviceId;existing.serviceName=svc.name;existing.duration=Number(svc.duration)||60;existing.price=Number(svc.price)||0;existing.date=date;existing.time=time;existing.customerName=name;existing.phone=phone;existing.notes=notes;existing.status=status;existing.updatedAt=nowIso();saveState();closeModal();render();showToast('预约已更新','success');}
  else{var nb={id:'bk_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),serviceId:serviceId,serviceName:svc.name,duration:Number(svc.duration)||60,price:Number(svc.price)||0,date:date,time:time,customerName:name,phone:phone,notes:notes,status:'confirmed',createdAt:nowIso()};state.bookings.push(nb);saveState();closeModal();render();showToast('已为 '+name+' 新增预约','success');}
}
function DATA_MODE_SAFE_PHONE(p){var digits=String(p).replace(/[^0-9]/g,'');return digits.length>=6&&digits.length<=15;}
function completeBooking(id){var b=findBooking(id);if(!b)return;b.status='done';b.updatedAt=nowIso();saveState();render();showToast('已完成「'+b.customerName+'」的预约','success');}
function cancelBooking(id){var b=findBooking(id);if(!b)return;if(!window.confirm('确定取消 '+b.customerName+' 在 '+dateLabel(b.date)+' '+b.time+' 的预约吗？取消后该时段会重新开放。'))return;b.status='cancelled';b.updatedAt=nowIso();saveState();render();showToast('预约已取消，该时段已重新开放','success');}
function submitCustomerForm(form){
  var name=String(ui.formName||'').trim();var phone=String(ui.formPhone||'').trim();var notes=String(ui.formNotes||'').trim();var err=$('#bookingError');
  function fail(msg){if(err){err.textContent=msg;err.classList.add('show');}}
  if(!ui.slot){fail('请先在「选择日期与时间」中挑选一个可预约时段。');return;}
  if(!name){fail('请填写你的称呼，方便我们为你预留。');return;}
  if(DATA_MODE!=='minimal'&&!phone){fail('请填写手机号码，用于接收预约确认。');return;}
  if(DATA_MODE!=='minimal'&&!DATA_MODE_SAFE_PHONE(phone)){fail('手机号码格式看起来不太对，请检查后再试。');return;}
  var svc=findService(ui.serviceId);if(!svc){fail('所选服务已下架，请重新选择。');return;}
  if(!isAvailable(svc.id,ui.date,ui.slot)){fail('很抱歉，这个时段刚刚被约走了，请换一个时段。');ui.slot=null;render();return;}
  var b={id:'bk_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),serviceId:svc.id,serviceName:svc.name,duration:Number(svc.duration)||60,price:Number(svc.price)||0,date:ui.date,time:ui.slot,customerName:name,phone:phone,notes:notes,status:'confirmed',createdAt:nowIso()};
  state.bookings.push(b);ui.justBooked=b.id;ui.slot=null;ui.formName='';ui.formPhone='';ui.formNotes='';saveState();render();showToast('预约成功！已为你预留 '+dateLabel(b.date)+' '+b.time,'success');
}
function openServiceManager(){ui.serviceManagerOpen=true;renderServiceManager();$('#serviceLayer').classList.add('open');}
function closeServiceManager(){ui.serviceManagerOpen=false;$('#serviceLayer').classList.remove('open');if(ui.view==='book'){ensureSelection();render();}}
function renderServiceManager(){
  var list=$('#serviceList');if(!list)return;
  if(!state.services.length){list.innerHTML='<div style="padding:16px;text-align:center;color:var(--muted);font-size:12.5px;border:1px dashed var(--line);border-radius:10px;margin-bottom:14px">还没有服务项目，在下方添加第一个吧。</div>';return;}
  list.innerHTML=state.services.map(function(s){return '<div class="service-manager-row" data-sid="'+esc(s.id)+'"><input data-sfield="name" value="'+esc(s.name)+'" aria-label="服务名称"><input data-sfield="duration" type="number" min="15" step="15" value="'+Number(s.duration)+'" aria-label="时长（分钟）"><input data-sfield="price" type="number" min="0" step="1" value="'+Number(s.price)+'" aria-label="价格（元）"><button type="button" class="icon-btn" data-action="delete-service" data-id="'+esc(s.id)+'" aria-label="删除服务">'+ic('trash')+'</button></div>';}).join('');
}
function exportData(){
  var payload={app:CFG.appName,exportedAt:nowIso(),services:state.services,bookings:state.bookings};
  var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});var url=URL.createObjectURL(blob);var a=document.createElement('a');a.href=url;a.download=String(CFG.appName).replace(/[^a-zA-Z0-9\\u4e00-\\u9fa5_-]/g,'')+'-bookings.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1200);showToast('已导出预约数据备份','success');
}

$$('.nav-item').forEach(function(b){b.addEventListener('click',function(){ui.view=b.getAttribute('data-view');if(ui.view==='book'){ui.justBooked=null;ensureSelection();}render();});});
var searchInput=$('#searchInput');if(searchInput){searchInput.addEventListener('input',function(){ui.query=this.value.trim();if(ui.view==='agenda')renderAgenda();});}
$('#exportBtn').addEventListener('click',exportData);
$('#newBookingBtn').addEventListener('click',function(){if(!state.services.length){showToast('请先添加至少一个服务项目','err');return;}openModal(null);});
var content=$('#content');
content.addEventListener('click',function(e){
  var a=e.target.closest('[data-action]');if(a){var act=a.getAttribute('data-action');var id=a.getAttribute('data-id');if(act==='manage-services'){openServiceManager();return;}if(act==='book-another'){ui.justBooked=null;ensureSelection();render();return;}if(act==='go-agenda'){ui.view='agenda';ui.justBooked=null;render();return;}if(act==='complete-booking'){completeBooking(id);return;}if(act==='cancel-booking'){cancelBooking(id);return;}if(act==='edit-booking'){openModal(id);return;}}
  var serviceBtn=e.target.closest('[data-service]');if(serviceBtn){var sid=serviceBtn.getAttribute('data-service');if(sid!==ui.serviceId){ui.serviceId=sid;ui.slot=null;if(!ui.date||!SLOT_TIMES.some(function(t){return isAvailable(sid,ui.date,t);}))ui.date=firstAvailableDate(sid);render();}return;}
  var dateBtn=e.target.closest('[data-date]');if(dateBtn){ui.date=dateBtn.getAttribute('data-date');ui.slot=null;render();return;}
  var slotBtn=e.target.closest('[data-slot]');if(slotBtn&&!slotBtn.disabled){ui.slot=slotBtn.getAttribute('data-slot');ui.justBooked=null;render();return;}
  var chip=e.target.closest('[data-filter]');if(chip){ui.agendaFilter=chip.getAttribute('data-filter');renderAgenda();return;}
});
content.addEventListener('input',function(e){var t=e.target;if(!t)return;if(t.id==='custName')ui.formName=t.value;if(t.id==='custPhone')ui.formPhone=t.value;if(t.id==='custNotes')ui.formNotes=t.value;});
content.addEventListener('submit',function(e){if(e.target&&e.target.id==='bookingForm'){e.preventDefault();submitCustomerForm(e.target);}});
$('#modalClose').addEventListener('click',closeModal);$('#cancelBtn').addEventListener('click',closeModal);
$('#bookingFormModal').addEventListener('submit',saveModal);
$('#modalLayer').addEventListener('mousedown',function(e){if(e.target===this)closeModal();});
$('#serviceClose').addEventListener('click',closeServiceManager);$('#serviceDone').addEventListener('click',closeServiceManager);
$('#serviceLayer').addEventListener('mousedown',function(e){if(e.target===this)closeServiceManager();});
$('#serviceList').addEventListener('change',function(e){var input=e.target.closest('[data-sfield]');if(!input)return;var row=input.closest('[data-sid]');var s=findService(row.getAttribute('data-sid'));if(!s)return;var f=input.getAttribute('data-sfield');if(f==='name')s.name=input.value.trim()||s.name;else{var n=Number(input.value);if(f==='duration')s.duration=Math.max(15,Math.round((n||15)/15)*15);else s.price=Math.max(0,Math.round(n||0));input.value=f==='duration'?s.duration:s.price;}saveState();showToast('服务项目已更新','success');});
$('#serviceList').addEventListener('click',function(e){var b=e.target.closest('[data-action="delete-service"]');if(!b)return;var id=b.getAttribute('data-id');var s=findService(id);if(!s)return;if(!window.confirm('确定删除服务项目「'+s.name+'」吗？已有预约记录不会受影响。'))return;state.services=state.services.filter(function(x){return x.id!==id;});saveState();renderServiceManager();if(!state.services.length)ui.justBooked=null;});
$('#serviceAddForm').addEventListener('submit',function(e){e.preventDefault();var fd=new FormData(e.target);var name=String(fd.get('name')||'').trim();var dur=Number(fd.get('duration'));var pr=Number(fd.get('price'));if(!name){showToast('请填写服务名称','err');return;}if(!(dur>=15)||!(pr>=0)){showToast('请填写有效的时长和价格','err');return;}state.services.push({id:'s_'+Date.now().toString(36),name:name,duration:Math.max(15,Math.round(dur/15)*15),price:Math.round(pr),blurb:'新加入的服务项目，欢迎预约体验。',icon:'sparkles'});e.target.reset();$('#serviceAddForm [name="duration"]').value=60;$('#serviceAddForm [name="price"]').value=199;saveState();renderServiceManager();showToast('已添加服务项目「'+name+'」','success');});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if($('#serviceLayer').classList.contains('open')){closeServiceManager();return;}if($('#modalLayer').classList.contains('open'))closeModal();});
render();
})();
`;

export function buildBookingHtml(args: EngineArgs): string {
  const { spec, theme, enabled, dataMode, appName, tagline, projectId } = args;
  const today = dateOffset(0);
  const tomorrow = dateOffset(1);
  const yesterday = dateOffset(-1);
  const config = {
    appName,
    tagline,
    accent: theme.accent,
    storageKey: `morph.booking.${projectId}`,
  };
  const seededServices = servicesForPrompt(args.prompt, theme);
  const seed = {
    services: seededServices,
    bookings: [
      { id: "bk_seed1", serviceId: seededServices[0].id, serviceName: seededServices[0].name, duration: seededServices[0].duration, price: seededServices[0].price, date: today, time: "11:00", customerName: "苏晚", phone: "138 0013 8000", notes: "第一次来，想坐靠窗的位置。", status: "done", createdAt: new Date(Date.now() - 86400000 * 2).toISOString() },
      { id: "bk_seed2", serviceId: seededServices[1].id, serviceName: seededServices[1].name, duration: seededServices[1].duration, price: seededServices[1].price, date: today, time: "15:00", customerName: "陆远", phone: "139 0013 9000", notes: "", status: "confirmed", createdAt: new Date(Date.now() - 86400000).toISOString() },
      { id: "bk_seed3", serviceId: seededServices[2].id, serviceName: seededServices[2].name, duration: seededServices[2].duration, price: seededServices[2].price, date: today, time: "17:00", customerName: "何田田", phone: "136 0013 6000", notes: "朋友推荐来的，期待体验。", status: "confirmed", createdAt: new Date(Date.now() - 3600000 * 5).toISOString() },
      { id: "bk_seed4", serviceId: seededServices[0].id, serviceName: seededServices[0].name, duration: seededServices[0].duration, price: seededServices[0].price, date: tomorrow, time: "10:00", customerName: "陈念", phone: "137 0013 7000", notes: "", status: "confirmed", createdAt: new Date(Date.now() - 3600000 * 3).toISOString() },
      { id: "bk_seed5", serviceId: seededServices[1].id, serviceName: seededServices[1].name, duration: seededServices[1].duration, price: seededServices[1].price, date: tomorrow, time: "14:00", customerName: "江屿", phone: "135 0013 5000", notes: "希望安排安静一点的位置。", status: "confirmed", createdAt: new Date(Date.now() - 3600000 * 2).toISOString() },
      { id: "bk_seed6", serviceId: seededServices[0].id, serviceName: seededServices[0].name, duration: seededServices[0].duration, price: seededServices[0].price, date: yesterday, time: "16:00", customerName: "沈星", phone: "133 0013 3000", notes: "", status: "done", createdAt: new Date(Date.now() - 86400000 * 4).toISOString() },
      { id: "bk_seed7", serviceId: seededServices[2].id, serviceName: seededServices[2].name, duration: seededServices[2].duration, price: seededServices[2].price, date: dateOffset(-2), time: "11:00", customerName: "顾南", phone: "132 0013 2000", notes: "临时有事，已提前取消。", status: "cancelled", createdAt: new Date(Date.now() - 86400000 * 5).toISOString() },
    ],
  };
  const allKeys = spec.features.map((f) => f.key);
  const icons = iconMapScript(["calendar", "clock", "check", "x", "plus", "search", "download", "arrowRight", "user", "phone", "message", "checkCircle", "sparkles", "coffee", "heart", "settings", "edit", "trash", "alert", "info", "wallet", "list", "leaf", "sun", "target", "users", "fire", "book", "layers"]);
  const script = BOOKING_JS
    .replace("__CONFIG__", () => scriptJson(config))
    .replace("__SEED__", () => scriptJson(seed))
    .replace("__ICONS__", () => icons)
    .replace("__DATA_MODE__", () => scriptJson(dataMode));
  const body = `<div class="app">
  <aside class="side">
    <div class="brand"><div class="brand-mark">${icon("calendar", 19)}</div><div class="brand-text"><strong>${escHtml(appName)}</strong><span>TIME & RITUAL</span></div></div>
    <div class="side-label">工作区</div>
    <nav class="nav" aria-label="导航">
      <button class="nav-item active" data-view="book">${icon("calendar", 18)}<span>顾客预约</span></button>
      <button class="nav-item" data-view="agenda">${icon("list", 18)}<span>预约日程</span><span class="nav-count" id="navPendingCount">0</span></button>
    </nav>
    <div class="side-foot">
      <div class="hours-card"><div class="hc-title">${icon("clock", 15)} 营业时间</div><div class="hc-time">10:00 – 19:00</div><div class="hc-sub">每日开放预约，未来 7 天可约。<br>请按预约时间到店。</div></div>
      <div class="saved-pill"><span class="saved-dot"></span><span>数据已自动保存</span></div>
    </div>
  </aside>
  <main class="main">
    <div class="main-inner">
      <header class="topbar">
        <div class="top-context" id="topContext"><i></i>顾客视角 · 在线预约</div>
        <div class="search-wrap" id="topSearch" data-morph-feature="search">${icon("search", 17)}<input id="searchInput" type="search" placeholder="搜索顾客、手机号或服务项目…" autocomplete="off" aria-label="搜索预约"></div>
        <div class="top-actions">
          <button id="exportBtn" class="btn ghost" data-morph-feature="export">${icon("download", 16)} 导出</button>
          <button id="newBookingBtn" class="btn primary">${icon("plus", 16)} 新增预约</button>
        </div>
      </header>
      <section class="page-head">
        <div class="eyebrow">RESERVATION · 预约到店</div>
        <h1>${escHtml(tagline)}</h1>
        <p>${escHtml(appName)} · 选一个喜欢的项目，把一段不被打扰的时间留给自己。只需三步，即可完成预约。</p>
      </section>
      <section id="content" aria-live="polite"></section>
    </div>
  </main>
</div>
<div class="modal-layer" id="modalLayer" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
  <div class="modal-card">
    <div class="modal-head"><div><div class="modal-title" id="modalTitle">新增预约</div><div class="modal-sub" id="modalSub"></div></div><button class="icon-btn" id="modalClose" type="button" aria-label="关闭">${icon("x", 18)}</button></div>
    <form id="bookingFormModal" novalidate><div class="form-grid" id="modalFields"></div><div class="form-error" id="modalError" role="alert"></div><div class="modal-foot"><button class="btn ghost" type="button" id="cancelBtn">取消</button><button class="btn primary" type="submit">${icon("check", 16)} 保存预约</button></div></form>
  </div>
</div>
<div class="modal-layer" id="serviceLayer" role="dialog" aria-modal="true" aria-labelledby="serviceTitle">
  <div class="modal-card">
    <div class="modal-head"><div><div class="modal-title" id="serviceTitle">服务项目管理</div><div class="modal-sub">修改名称、时长或价格后会自动保存；新预约将使用最新设置。</div></div><button class="icon-btn" id="serviceClose" type="button" aria-label="关闭">${icon("x", 18)}</button></div>
    <div class="sm-label">现有服务 · 名称 / 时长（分钟）/ 价格（元）</div>
    <div class="service-manager-list" id="serviceList"></div>
    <form id="serviceAddForm" class="service-add"><div><span class="sm-label">新服务名称</span><input name="name" placeholder="例如：周末体验课" required></div><div><span class="sm-label">时长</span><input name="duration" type="number" min="15" step="15" value="60" required></div><div><span class="sm-label">价格</span><input name="price" type="number" min="0" step="1" value="199" required></div><div style="align-self:end"><button class="btn primary sm" type="submit">${icon("plus", 15)} 添加</button></div></form>
    <div class="modal-foot"><button class="btn ghost" type="button" id="serviceDone">完成</button></div>
  </div>
</div>
<div class="toast" id="toast" role="status"></div>`;
  return htmlDocument({
    title: `${appName} · 预约`,
    description: `${appName} — ${tagline}`,
    head: featureGates(allKeys, enabled),
    css: themeCssVars(theme) + BASE_CSS + BOOKING_CSS,
    body,
    script,
    theme,
  });
}

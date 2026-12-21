import type { Theme } from "../themes";
import { mixHex } from "../themes";

export type DataMode = "minimal" | "standard" | "plus";

const ICON_BODIES: Record<string, string> = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  arrowRight: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  arrowUpRight: '<path d="M7 17 17 7M8 7h9v9"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flag: '<path d="M5 21V4m0 0c4-2 7 2 12 0v9c-5 2-8-2-12 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 5a3.5 3.5 0 0 1 0 6.8M18 14.5c2.4.7 4 2.6 4 5.5"/>',
  filter: '<path d="M4 5h16l-6 7v6l-4 2v-8Z"/>',
  download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16"/>',
  upload: '<path d="M12 16V4m0 0 4 4m-4-4L8 8M4 20h16"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/><path d="M12 8v4l3 2"/>',
  pin: '<path d="M12 17v5M7 4h10l-2 6 3 3H6l3-3Z"/>',
  star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.5 6.5 20.3l1-6.2L3 9.7l6.2-.9Z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z"/><path d="M4 19a2 2 0 0 1 2-2h14M8 7h8"/>',
  note: '<path d="M5 3h14v14l-4 4H5Z"/><path d="M15 21v-4h4M8 8h8M8 12h5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5M3 17l9 5 9-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  alert: '<path d="M12 3 2.5 20h19Z"/><path d="M12 9v5M12 17.5v.2"/>',
  sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8Z"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  phone: '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z"/>',
  building: '<path d="M4 21V5l8-3v19M12 9h8v12M2 21h20M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  coffee: '<path d="M4 8h13v8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM17 10h1.5a3 3 0 0 1 0 6H17M7 3v2M11 2v3M15 3v2"/>',
  leaf: '<path d="M4 20c0-10 6-16 16-16 0 10-6 16-16 16ZM4 20c3-5 7-8 12-10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 15c-1.2.5-2.6.8-4 .8A8 8 0 0 1 8.2 8c0-1.4.3-2.8.8-4A9 9 0 1 0 20 15Z"/>',
  heart: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 8 3.5C20 15.4 12 20 12 20Z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  bag: '<path d="M5 8h14l1 13H4ZM8 8V6a4 4 0 0 1 8 0v2"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11L21 7H6"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2ZM8 8h8M8 12h8M8 16h4"/>',
  package: '<path d="m12 3 9 5v8l-9 5-9-5V8ZM3 8l9 5 9-5M12 13v8M7.5 5.5l9 5"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9ZM7.5 7.5h.01"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-1Z"/><circle cx="16.5" cy="14" r="1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.8-3M4 4v4h4M4 13a8 8 0 0 0 14.8 3M20 20v-4h-4"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  circle: '<circle cx="12" cy="12" r="9"/>',
  drag: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  fire: '<path d="M12 22c4 0 7-3 7-7 0-3-2-5-3.5-7C14 6 13 4 13 2c-3 2-5 5-5 8-1-1-1.5-2-2-3-1 2-1 4-1 6 0 5 3 9 7 9Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  mapPin: '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/>',
  message: '<path d="M21 12a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 15-4Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.2"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
};

export function icon(name: string, size = 18, extraClass = ""): string {
  const body = ICON_BODIES[name] ?? ICON_BODIES.sparkles;
  return `<svg${extraClass ? ` class="${extraClass}"` : ""} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/** A map of raw icon markup so inline scripts can render the same icons. */
export function iconMapScript(names: string[]): string {
  const out: Record<string, string> = {};
  for (const name of names) out[name] = icon(name, 18);
  return JSON.stringify(out);
}

export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export function escHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function themeCssVars(theme: Theme): string {
  const ok = theme.dark ? "#58D6A2" : "#17835E";
  const warn = theme.dark ? "#F2BA5C" : "#B77612";
  const danger = theme.dark ? "#FF8177" : "#C84438";
  const info = theme.dark ? "#82B7FF" : "#3569C9";
  const accentSoft = mixHex(theme.accent, theme.surface, 0.13);
  const accentFaint = mixHex(theme.accent, theme.surface, 0.06);
  const accentDeep = mixHex(theme.accent, theme.dark ? "#FFFFFF" : "#000000", 0.82);
  const shadow = theme.dark ? "0 18px 48px rgba(0,0,0,.38)" : theme.bold ? "6px 6px 0 #161616" : "0 16px 44px rgba(43,32,20,.09)";
  const shadowSoft = theme.dark ? "0 6px 18px rgba(0,0,0,.22)" : theme.bold ? "3px 3px 0 #161616" : "0 4px 16px rgba(43,32,20,.05)";
  return `:root{
  --bg:${theme.bg};--surface:${theme.surface};--surface2:${theme.surface2};--ink:${theme.ink};--muted:${theme.muted};--line:${theme.line};
  --accent:${theme.accent};--accent-2:${theme.accent2};--accent-soft:${accentSoft};--accent-faint:${accentFaint};--accent-deep:${accentDeep};--on-accent:${theme.onAccent};
  --sidebar:${theme.sidebar};--sidebar-ink:${theme.sidebarInk};--sidebar-muted:${theme.sidebarMuted};
  --ok:${ok};--warn:${warn};--danger:${danger};--info:${info};
  --radius:${theme.radius}px;--radius-sm:${Math.max(6, Math.round(theme.radius * 0.55))}px;--shadow:${shadow};--shadow-soft:${shadowSoft};
  --font-sans:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Segoe UI",sans-serif;
  --font-serif:"Songti SC","STSong","Noto Serif SC","Times New Roman",Georgia,serif;
  --font-latin:"Avenir Next","Helvetica Neue","Segoe UI",sans-serif;
  --font-mono:"SF Mono","JetBrains Mono",Menlo,Consolas,monospace;
  --border-w:${theme.bold ? "1.5px" : "1px"};
}`;
}

export const BASE_CSS = `*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;font-family:var(--font-sans);background:var(--bg);color:var(--ink);line-height:1.5;-webkit-font-smoothing:antialiased;min-height:100vh}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer;border:none;background:none;padding:0}
input,select,textarea{outline:none}
a{color:inherit;text-decoration:none}
h1,h2,h3,h4,p{margin:0}
ul{margin:0;padding:0;list-style:none}
::selection{background:var(--accent);color:var(--on-accent)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--muted) 28%,transparent);border-radius:99px;border:3px solid transparent;background-clip:padding-box}
::-webkit-scrollbar-track{background:transparent}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes morphIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes morphPop{0%{transform:scale(.86);opacity:0}70%{transform:scale(1.05)}100%{transform:scale(1);opacity:1}}
@keyframes morphSlide{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}
@keyframes morphFade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation-duration:.001ms!important;transition-duration:.001ms!important;scroll-behavior:auto!important}}`;

export function featureGates(allKeys: string[], enabled: Iterable<string>): string {
  const on = new Set(enabled);
  const hidden = allKeys.filter((k) => !on.has(k));
  return `<style id="morph-feature-gates">${hidden.map((k) => `[data-morph-feature="${k}"]{display:none!important}`).join("")}</style>`;
}

/** Wrap head/body into a complete document. */
export function htmlDocument(opts: { title: string; description: string; head?: string; css: string; body: string; script: string; theme: Theme }): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(opts.title)}</title>
<meta name="description" content="${escHtml(opts.description)}">
<meta name="color-scheme" content="${opts.theme.dark ? "dark" : "light"}">
<style>${opts.css}</style>
${opts.head ?? ""}
</head>
<body>
${opts.body}
<script>${opts.script}</script>
</body>
</html>`;
}

export function formatMoney(n: number): string {
  return "¥" + Math.round(n).toLocaleString("zh-CN");
}

/** Opening hours helper shared by booking/shop seeds. */
export function dateOffsetLong(days: number): string {
  return dateOffset(days);
}

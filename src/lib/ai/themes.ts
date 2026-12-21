import type { ArchetypeSpec, StyleKey } from "./archetypes";

export interface Theme {
  bg: string;
  surface: string;
  surface2: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accent2: string;
  onAccent: string;
  sidebar: string;
  sidebarInk: string;
  sidebarMuted: string;
  radius: number;
  dark: boolean;
  bold: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

export function mixHex(a: string, b: string, weightA: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightA));
  const to = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${to(ar * w + br * (1 - w))}${to(ag * w + bg * (1 - w))}${to(ab * w + bb * (1 - w))}`;
}

const BASE_THEMES: Record<string, Partial<Theme>> = {
  tasks: { bg: "#F5F1EA", surface: "#FFFDF9", surface2: "#F1ECE2", ink: "#211F1B", muted: "#777064", line: "#E7DFD3", accent: "#F25C2A", accent2: "#2F6C5E", sidebar: "#221F1B", sidebarInk: "#FAF4E9", sidebarMuted: "#A9A092" },
  crm: { bg: "#F3F4F9", surface: "#FFFFFF", surface2: "#ECEEF7", ink: "#1C2033", muted: "#6E7489", line: "#E0E3EF", accent: "#4F5BD5", accent2: "#F0A12B", sidebar: "#1B1E36", sidebarInk: "#F2F3FB", sidebarMuted: "#9A9FBE" },
  booking: { bg: "#F3F0E7", surface: "#FFFDF7", surface2: "#ECE8DB", ink: "#1E2A24", muted: "#6C756E", line: "#E1DCCE", accent: "#1E6B52", accent2: "#C99843", sidebar: "#17382C", sidebarInk: "#F4F2E7", sidebarMuted: "#9BB1A4" },
  finance: { bg: "#F4F2EC", surface: "#FFFFFF", surface2: "#F1EEE5", ink: "#17233B", muted: "#687182", line: "#E5E1D7", accent: "#D99A1B", accent2: "#E4674A", sidebar: "#141D32", sidebarInk: "#F4F1E8", sidebarMuted: "#98A2BC" },
  habit: { bg: "#FAF4E9", surface: "#FFFCF6", surface2: "#F3EADB", ink: "#2B2723", muted: "#81766B", line: "#EBDFCE", accent: "#D95D39", accent2: "#6D8B74", sidebar: "#2B2520", sidebarInk: "#FCF5E9", sidebarMuted: "#B0A495" },
  shop: { bg: "#FAF2E6", surface: "#FFFBF5", surface2: "#F3E6D5", ink: "#2A211C", muted: "#857466", line: "#EADCCB", accent: "#B84A32", accent2: "#56745A", sidebar: "#2A211C", sidebarInk: "#FDF5EA", sidebarMuted: "#BBA796" },
  inventory: { bg: "#F0F4F3", surface: "#FFFFFF", surface2: "#E8EFED", ink: "#162825", muted: "#60736E", line: "#D9E4E0", accent: "#0F766E", accent2: "#D98C2B", sidebar: "#12312D", sidebarInk: "#EEF6F3", sidebarMuted: "#90ABA4" },
  reading: { bg: "#F5EEE3", surface: "#FFFBF4", surface2: "#EEE3D2", ink: "#2C2118", muted: "#7D6B5B", line: "#E4D6C3", accent: "#8A5A36", accent2: "#3F6B57", sidebar: "#2C2118", sidebarInk: "#FBF1E1", sidebarMuted: "#B8A48E" },
  notes: { bg: "#F5F3FA", surface: "#FFFFFF", surface2: "#ECE9F6", ink: "#252032", muted: "#716B86", line: "#E2DEEE", accent: "#6D5BD0", accent2: "#F0A34A", sidebar: "#262041", sidebarInk: "#F5F2FF", sidebarMuted: "#A9A0C8" },
  generic: { bg: "#F5F2EC", surface: "#FFFFFF", surface2: "#ECE7DD", ink: "#1F1E1B", muted: "#736E66", line: "#E2DCD1", accent: "#E0562D", accent2: "#2B6F63", sidebar: "#201F1D", sidebarInk: "#FAF5ED", sidebarMuted: "#A89F93" },
};

const STYLE_THEMES: Record<StyleKey, Theme> = {
  warm: { bg: "#F8F2E8", surface: "#FFFDF8", surface2: "#F1E8DA", ink: "#2A2119", muted: "#7B6D5E", line: "#EADFD0", accent: "#E5602F", accent2: "#3F7D6A", onAccent: "#FFFFFF", sidebar: "#2B231C", sidebarInk: "#FCF5EA", sidebarMuted: "#B7A796", radius: 20, dark: false, bold: false },
  minimal: { bg: "#F4F3EF", surface: "#FFFFFF", surface2: "#EFEDE7", ink: "#171716", muted: "#77736C", line: "#E2DFD8", accent: "#1D1D1B", accent2: "#FF5A2F", onAccent: "#FFFFFF", sidebar: "#181817", sidebarInk: "#F7F5EF", sidebarMuted: "#A5A098", radius: 10, dark: false, bold: false },
  fresh: { bg: "#F0F4EC", surface: "#FCFDF9", surface2: "#E7EEE2", ink: "#223028", muted: "#6B7B71", line: "#DCE5D8", accent: "#4E7C65", accent2: "#D3A758", onAccent: "#FFFFFF", sidebar: "#203B30", sidebarInk: "#F3F7EF", sidebarMuted: "#9EB5A5", radius: 20, dark: false, bold: false },
  bold: { bg: "#FFF2D2", surface: "#FFFFFF", surface2: "#FFE7A8", ink: "#141414", muted: "#5C574C", line: "#161616", accent: "#FF4D24", accent2: "#3157FF", onAccent: "#FFFFFF", sidebar: "#151515", sidebarInk: "#FFF3D6", sidebarMuted: "#C3B99F", radius: 14, dark: false, bold: true },
  dark: { bg: "#111317", surface: "#1A1D23", surface2: "#232831", ink: "#F0F1EE", muted: "#989FAA", line: "#2D333D", accent: "#FF6B3D", accent2: "#B6F36B", onAccent: "#16110D", sidebar: "#0B0D10", sidebarInk: "#F3F4EF", sidebarMuted: "#8D96A3", radius: 18, dark: true, bold: false },
};

export function themeFrom(spec: ArchetypeSpec, style: StyleKey | null): Theme {
  if (style) return { ...STYLE_THEMES[style] };
  const base = BASE_THEMES[spec.key] ?? BASE_THEMES.generic;
  return {
    bg: base.bg!,
    surface: base.surface!,
    surface2: base.surface2!,
    ink: base.ink!,
    muted: base.muted!,
    line: base.line!,
    accent: base.accent!,
    accent2: base.accent2!,
    onAccent: "#FFFFFF",
    sidebar: base.sidebar!,
    sidebarInk: base.sidebarInk!,
    sidebarMuted: base.sidebarMuted!,
    radius: spec.engine === "studio" ? 16 : 20,
    dark: false,
    bold: false,
  };
}

export function themePalette(theme: Theme): { name: string; hex: string; role: string }[] {
  return [
    { name: "主色", hex: theme.accent, role: "按钮、选中态与关键强调" },
    { name: "辅色", hex: theme.accent2, role: "标签、图表辅助与次强调" },
    { name: "墨色", hex: theme.ink, role: "标题与正文" },
    { name: "纸面", hex: theme.bg, role: "页面背景" },
  ];
}

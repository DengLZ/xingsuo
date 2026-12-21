import type { Blueprint, Feature, Project, Question } from "../types";
import { answersMap, specForProject } from "./demo-plan";
import { styleKeyFromAnswer, type StyleKey } from "./archetypes";
import { themeFrom, type Theme } from "./themes";
import type { DataMode } from "./engines/shared";
import { buildStudioHtml, type EngineArgs } from "./engines/studio";
import { buildBookingHtml } from "./engines/booking";
import { buildFinanceHtml } from "./engines/finance";
import { buildHabitHtml } from "./engines/habit";
import { buildShopHtml } from "./engines/shop";

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const vals = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2];
}

/** Rebuild the offline theme from the confirmed blueprint palette so plan-stage colour feedback is respected. */
export function resolveDemoTheme(project: Pick<Project, "prompt">, blueprint: Blueprint | null, questions: Array<Pick<Question, "key" | "answer">>): Theme {
  const spec = specForProject(project);
  const answers = answersMap(questions);
  const styleKey = ((blueprint?.design.styleKey as StyleKey | undefined) ?? styleKeyFromAnswer(answers.style)) || null;
  const theme = themeFrom(spec, styleKey);
  const primary = blueprint?.design.palette.find((p) => p.name.startsWith("主色") || p.role.includes("按钮"));
  if (primary && /^#[0-9a-fA-F]{6}$/.test(primary.hex) && primary.hex.toLowerCase() !== theme.accent.toLowerCase()) {
    theme.accent = primary.hex;
    theme.onAccent = luminance(primary.hex) > 0.58 ? "#18130F" : "#FFFFFF";
    if (primary.hex.toLowerCase() === "#242321") theme.onAccent = "#FFFFFF";
  }
  return theme;
}

export function dataModeFromAnswer(answer: string | string[] | null | undefined, spec = specForProject({ prompt: "" })): DataMode {
  const text = Array.isArray(answer) ? answer.join(" ") : answer ?? "";
  const idx = spec.dataOptions.findIndex((o) => o === text || o.startsWith(text.slice(0, 12)));
  if (/极简|只保留|只记/.test(text)) return "minimal";
  if (/再加入|基础上|再加上/.test(text)) return "plus";
  if (idx === 1) return "plus";
  if (idx === 2) return "minimal";
  return "standard";
}

export interface DemoHtmlOptions {
  project: Pick<Project, "id" | "prompt" | "name">;
  questions: Array<Pick<Question, "key" | "answer">>;
  blueprint: Blueprint | null;
  features: Feature[];
}

export function buildDemoHtml(opts: DemoHtmlOptions): string {
  const { project, questions, blueprint, features } = opts;
  const spec = specForProject(project);
  const answers = answersMap(questions);
  const theme = resolveDemoTheme(project, blueprint, questions);
  const appName = blueprint?.appName || project.name || spec.defaultName;
  const tagline = blueprint?.tagline || spec.tagline;
  const dataMode = dataModeFromAnswer(answers.data_fields, spec);
  const enabled = new Set(features.filter((f) => f.included && f.key).map((f) => f.key as string));
  // P0 capabilities are always part of a usable build, even if a stale client sent an inconsistent flag.
  for (const f of features) if (f.priority === "P0" && f.key) enabled.add(f.key);
  const args: EngineArgs = { spec, prompt: project.prompt, theme, enabled, dataMode, appName, tagline, projectId: project.id };
  switch (spec.engine) {
    case "booking":
      return buildBookingHtml(args);
    case "finance":
      return buildFinanceHtml(args);
    case "habit":
      return buildHabitHtml(args);
    case "shop":
      return buildShopHtml(args);
    default:
      return buildStudioHtml(args);
  }
}

import * as cheerio from "cheerio";
import type { QACheck, QAReport } from "./types";
import { nowIso, truncate } from "./utils";

export interface RuntimeReport {
  bridge?: boolean;
  errors?: string[];
  metrics?: { interactive?: number; textLength?: number; title?: string };
}

function scoreChecks(checks: QACheck[]): number {
  if (!checks.length) return 0;
  let earned = 0;
  for (const c of checks) earned += c.status === "pass" ? 1 : c.status === "warn" ? 0.55 : 0;
  return Math.round((earned / checks.length) * 100);
}

function statusFrom(checks: QACheck[]): QAReport["status"] {
  if (checks.some((c) => c.status === "fail")) return "failed";
  if (checks.some((c) => c.status === "warn")) return "warning";
  return "passed";
}

/** Structural self-check run at build time (no browser required). */
export function runStaticQA(html: string, featureCount: number): QAReport {
  const checks: QACheck[] = [];
  const sizeKb = Math.max(1, Math.round(Buffer.byteLength(html, "utf8") / 1024));
  const lines = html.split("\n").length;
  let $: ReturnType<typeof cheerio.load> | null = null;
  try {
    $ = cheerio.load(html);
  } catch {
    $ = null;
  }

  const hasDoc = /<!doctype html>/i.test(html) && /<\/html>\s*$/i.test(html) && !!$ && $("head").length > 0 && $("body").length > 0;
  checks.push({ id: "document", label: "完整的 HTML 文档结构", status: hasDoc ? "pass" : "fail", detail: hasDoc ? `包含 doctype、head 与 body，共 ${lines} 行 / ${sizeKb} KB` : "缺少 doctype、head、body 或结束标签", source: "static" });

  const viewport = $?.('meta[name="viewport"]').attr("content") ?? "";
  checks.push({ id: "viewport", label: "响应式视口配置", status: /width\s*=\s*device-width/i.test(viewport) ? "pass" : "warn", detail: /width\s*=\s*device-width/i.test(viewport) ? "已声明 viewport，适配移动端宽度" : "未找到标准 viewport 声明，移动端可能缩放异常", source: "static" });

  let external: string[] = [];
  if ($) {
    $("script[src],link[href],iframe[src]").each((_, el) => {
      const src = $(el).attr("src") || $(el).attr("href") || "";
      if (/^(https?:)?\/\//i.test(src) || /^\/\//.test(src)) external.push(src);
    });
    if (/@import\s+(url\()?['"]?https?:/i.test(html)) external.push("@import");
  }
  checks.push({ id: "dependencies", label: "无外部脚本 / 样式依赖", status: external.length === 0 ? "pass" : "warn", detail: external.length === 0 ? "所有样式与脚本均内联，离线可运行" : `发现 ${external.length} 个外部资源，沙箱可能拦截：${truncate(external[0], 46)}`, source: "static" });

  const controls = $ ? $("button, a[href], input:not([type=hidden]), select, textarea, [role=button]").length : 0;
  checks.push({ id: "controls", label: "可交互控件", status: controls >= 3 ? "pass" : controls >= 1 ? "warn" : "fail", detail: controls >= 3 ? `检测到 ${controls} 个按钮、输入框或链接` : `仅检测到 ${controls} 个可交互控件，交互可能不足`, source: "static" });

  const handlerCount = (html.match(/addEventListener\s*\(/g) ?? []).length + (html.match(/\son[a-z]+\s*=\s*["']/gi) ?? []).length;
  checks.push({ id: "behavior", label: "交互逻辑已接线", status: handlerCount >= 2 ? "pass" : handlerCount === 1 ? "warn" : "fail", detail: handlerCount >= 2 ? `发现 ${handlerCount} 处事件监听 / 内联处理器` : `仅发现 ${handlerCount} 处事件绑定，核心操作可能未接线`, source: "static" });

  const persists = /localStorage|sessionStorage|window\.morph/i.test(html);
  checks.push({ id: "persistence", label: "数据持久化能力", status: persists ? "pass" : "fail", detail: persists ? "使用浏览器存储保存数据；预览运行时会把改动同步到项目空间" : "未发现 localStorage 等持久化调用，刷新后数据会丢失", source: "static" });

  const forbidden = /window\.(parent|top|opener)\b/.test(html);
  checks.push({ id: "isolation", label: "沙箱隔离约定", status: forbidden ? "warn" : "pass", detail: forbidden ? "代码访问了 window.parent / top / opener，可能破坏预览隔离，建议移除" : "未访问父窗口或顶层窗口，适配沙箱预览", source: "static" });

  let textLength = 0;
  let headingCount = 0;
  if ($) {
    const clone = cheerio.load(html);
    clone("script,style,noscript").remove();
    textLength = clone("body").text().replace(/\s+/g, "").length;
    headingCount = clone("h1,h2,h3").length;
  }
  // Many generated SPAs render their content from inline JavaScript at runtime. Do not penalise that at build time;
  // the browser runtime report is responsible for checking what is actually visible after boot.
  const runtimeRendered = html.length >= 30000 && handlerCount >= 2;
  const substanceOk = (textLength >= 150 && headingCount >= 1) || runtimeRendered;
  checks.push({
    id: "substance",
    label: "内容完整度",
    status: substanceOk ? "pass" : textLength >= 40 ? "warn" : "fail",
    detail: textLength >= 150 && headingCount >= 1
      ? `静态正文约 ${textLength} 字，包含 ${headingCount} 个标题；运行时还会校验实际渲染结果`
      : runtimeRendered
        ? `页面由 ${sizeKb} KB 内联脚本在浏览器中渲染；可见内容将由运行时自检确认`
        : "页面可见内容过少，可能未完成实现",
    source: "static",
  });

  return {
    status: statusFrom(checks),
    score: scoreChecks(checks),
    checks,
    stats: { sizeKb, lines, controls, features: featureCount },
  };
}

/** Merge a runtime QA report coming from the preview bridge into a stored report. */
export function mergeRuntimeQA(report: QAReport | null | undefined, runtime: RuntimeReport): QAReport {
  const base: QAReport = report ? { ...report, checks: report.checks.filter((c) => c.source !== "runtime") } : { status: "pending", score: 0, checks: [] };
  const errors = (runtime.errors ?? []).map((e) => String(e)).filter(Boolean).slice(-10);
  const metrics = runtime.metrics ?? {};
  const runtimeChecks: QACheck[] = [
    { id: "runtime-boot", label: "浏览器运行时加载", status: "pass", detail: `页面已在真实浏览器环境中加载${metrics.title ? `（${truncate(metrics.title, 30)}）` : ""}`, source: "runtime" },
    { id: "runtime-errors", label: "无运行时错误", status: errors.length === 0 ? "pass" : "fail", detail: errors.length === 0 ? "未捕获到脚本错误、未处理的 Promise 拒绝或 console.error" : `捕获 ${errors.length} 个运行时错误：${truncate(errors[errors.length - 1], 90)}`, source: "runtime" },
    { id: "runtime-render", label: "页面内容可见", status: (metrics.textLength ?? 0) >= 40 ? "pass" : "warn", detail: `渲染后可见文本约 ${metrics.textLength ?? 0} 字`, source: "runtime" },
    { id: "runtime-bridge", label: "预览数据桥可用", status: runtime.bridge ? "pass" : "fail", detail: runtime.bridge ? "预览运行时已注入，localStorage 写入会同步到项目空间" : "未能启用数据桥，预览中的应用数据可能无法持久化", source: "runtime" },
    { id: "runtime-controls", label: "可操作控件可被渲染", status: (metrics.interactive ?? 0) >= 1 ? "pass" : "warn", detail: `运行时检测到 ${metrics.interactive ?? 0} 个可交互元素`, source: "runtime" },
  ];
  const checks = [...base.checks, ...runtimeChecks];
  return {
    ...base,
    checks,
    status: statusFrom(checks),
    score: scoreChecks(checks),
    runtime: {
      at: nowIso(),
      errors,
      metrics: { interactive: Number(metrics.interactive) || 0, textLength: Number(metrics.textLength) || 0, title: String(metrics.title ?? "") },
    },
  };
}

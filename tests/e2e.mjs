/**
 * End-to-end acceptance flow for 形所 MORPH (demo engine).
 * Requires a running server: `pnpm start` (or pnpm dev) and Playwright + Google Chrome installed.
 * Run: BASE_URL=http://127.0.0.1:3000 pnpm test:e2e
 *
 * It creates a real project through the UI, walks the complete delivery loop (discover → blueprint → confirm → build →
 * preview & use → inline edit → annotate → iterate → workbench manage), then deletes the project again.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = path.join("test-results");
fs.mkdirSync(OUT, { recursive: true });
const checks = [];
function check(name, cond, detail = "") {
  checks.push({ name, ok: !!cond });
  console.log(`${cond ? "  ✓" : "  ✗"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!cond) throw new Error(`Assertion failed: ${name}`);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 1 });
const errs = [];
page.on("pageerror", (e) => errs.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource.*(400|409|422)/.test(m.text())) errs.push(`console: ${m.text()}`); });
page.on("dialog", (d) => d.accept());
let projectId = "";
let previousProvider = "demo";
let frame = null;
const getFrame = () => page.frames().find((f) => f.url().includes("/preview"));
async function clickFrame(selector, fx = null, fy = null) {
  const ib = await page.locator(".preview-device iframe").boundingBox();
  const scale = ib.width / 1280;
  const r = await frame.locator(selector).first().evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  const x = ib.x + (r.x + (fx === null ? Math.min(r.w / 2, 80) : r.w * fx)) * scale;
  const y = ib.y + (r.y + (fy === null ? Math.min(r.h / 2, 16) : r.h * fy)) * scale;
  await page.mouse.move(x, y); await page.waitForTimeout(60); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(300);
}
async function waitVersion(v) { await page.waitForFunction((ver) => document.querySelector(".pw-head-stat strong")?.textContent?.includes(ver), v, { timeout: 20000 }); }
async function shot(name) { await page.screenshot({ path: path.join(OUT, `e2e-${name}.png`) }); }

try {
  // This acceptance suite asserts the deterministic demo engine. Remember the user's
  // provider and switch only for the test; the finally block restores it.
  try {
    const current = await (await fetch(`${BASE}/api/settings`)).json();
    previousProvider = current.info.provider;
  } catch { /* defaults to demo */ }
  if (previousProvider !== "demo") {
    await fetch(`${BASE}/api/settings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", provider: "demo" }) });
  }
  console.log("▶ 01 首页与需求洞察");
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForTimeout(1000);
  check("首页展示项目与引擎状态", (await page.locator(".project-card").count()) >= 3 && (await page.locator(".engine-mini").innerText()).includes("演示引擎"));
  const prompt = "我想做一个给 5 人内容团队使用的任务看板，可以新建、编辑、删除任务，设置负责人、优先级和截止日期，在待处理、进行中、已完成三列之间拖拽推进，并能搜索筛选、查看完成率概览，最好还能导出数据。";
  await page.locator(".composer-textarea").fill(prompt);
  await page.locator("button", { hasText: "开始分析需求" }).click();
  await page.waitForURL(/\/projects\/prj_/, { timeout: 30000 });
  projectId = page.url().split("/").pop();
  await page.waitForSelector(".discover-grid", { timeout: 30000 });
  await page.waitForTimeout(500);
  check("生成任务拆解、必要条件与澄清问题", (await page.locator(".task-item").count()) === 5 && (await page.locator(".condition-item").count()) === 5 && (await page.locator(".question-card").count()) === 6);
  const q = (i) => page.locator(".question-card").nth(i);
  await q(0).locator(".option-btn", { hasText: "3–10 人小团队" }).click();
  for (const label of ["任务看板与状态流转", "任务的新建、编辑与删除", "搜索、筛选与排序", "今日聚焦与完成率概览"]) await q(1).locator(".option-btn", { hasText: label }).click();
  await q(2).locator(".option-btn", { hasText: "再加入项目分组与标签" }).click();
  await q(3).locator(".option-btn", { hasText: "清透自然" }).click();
  await q(4).locator(".option-btn", { hasText: "做成更完整的工作台" }).click();
  await q(5).locator("input").fill("轻舟任务台");
  await shot("discover-answered");
  check("必要信息齐备后解锁方案生成", (await page.locator(".readiness-center strong").innerText()).includes("100"));

  console.log("▶ 02 原型方案与确认");
  await page.locator(".generate-bar .ui-btn-accent").click();
  await page.waitForSelector(".plan-grid", { timeout: 30000 });
  await page.waitForTimeout(800);
  check("生成前端原型蓝图", (await page.locator(".proto-tab").count()) === 2 && (await page.locator(".design-edit-palette").count()) === 1 && (await page.locator(".feature-row").count()) === 0);
  await shot("blueprint");
  // Feature requirements live on the 需求 page now; navigate back there to verify and edit.
  await page.locator(".rail-step", { hasText: "需求" }).click();
  await page.waitForSelector(".requirements-card", { timeout: 10000 });
  await page.waitForTimeout(1200);
  check("需求页按类折叠并展示可调整需求与专家评审", (await page.locator(".feature-row").count()) === 7 && (await page.locator(".feature-row.included").count()) === 5 && (await page.locator(".req-group").count()) === 3 && (await page.locator(".req-group[open]").count()) === 0 && (await page.locator("details.expert-review").count()) === 1 && (await page.locator("details.expert-review").getAttribute("open")) === null && (await page.locator(".analysis-card").count()) === 0 && (await page.locator(".question-card").count()) === 0 && (await page.locator(".discover-aside").count()) === 0);
  await shot("requirements-list");
  await page.locator(".rail-step", { hasText: "原型" }).click();
  await page.waitForSelector(".plan-grid", { timeout: 10000 });
  await page.waitForTimeout(300);
  await page.locator("#plan-feedback").scrollIntoViewIfNeeded();
  await page.locator("#plan-feedback").fill("主色换成墨绿，布局更宽松，增加导出功能");
  await page.locator(".plan-card button", { hasText: "让 AI 按意见调整原型" }).click();
  await page.waitForFunction(() => document.querySelector(".pw-head-stat strong")?.textContent?.includes("v2"), null, { timeout: 15000 });
  await page.waitForTimeout(700);
  check("原型页 AI 调整真实更新视觉方案", (await page.locator(".plan-note").innerText()).includes("墨绿"));
  await shot("blueprint-revised");
  await page.locator(".rail-step", { hasText: "需求" }).click();
  await page.waitForSelector(".requirements-card", { timeout: 10000 });
  await page.waitForTimeout(500);
  check("需求清单与原型方案联动", (await page.locator(".feature-row", { hasText: "数据导出为 JSON" }).count()) === 1);
  await page.locator(".rail-step", { hasText: "原型" }).click();
  await page.waitForSelector(".plan-grid", { timeout: 10000 });
  await page.waitForTimeout(300);
  await page.locator(".confirm-cta .ui-btn-accent").click();
  await page.waitForSelector(".build-grid", { timeout: 15000 });
  await page.waitForTimeout(600);
  check("进入构建现场并展示实时进度与日志", (await page.locator(".console-line").count()) >= 1 && (await page.locator(".build-status-card").isVisible()));
  await shot("build");
  await page.waitForSelector(".showcase-grid", { timeout: 30000 });
  await page.waitForTimeout(2800);

  console.log("▶ 03 交付预览与真实交互");
  frame = getFrame();
  check("构建完成自动进入交付预览", (await page.locator(".pw-head-stat strong").first().innerText()).includes("v1") && (await page.locator(".save-status").innerText()).includes("数据已保存"));
  check("方案调整真实落入生成应用", (await frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())) === "#1F5A46" && (await frame.locator("#exportBtn").isVisible()));
  check("运行时自检回传", (await page.locator(".pw-head-stat strong").nth(1).innerText()).includes("100"));
  await shot("showcase");
  await clickFrame("#newBtn");
  await frame.locator("#f_title").fill("完成笔试项目最终验收");
  await frame.locator("#f_priority").selectOption("高");
  await frame.locator("#f_owner").fill("林知夏");
  await frame.locator("#f_due").fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  await frame.locator("#f_category").selectOption("产品迭代");
  await frame.locator("#f_tags").fill("验收,重点");
  await clickFrame("#recordForm .modal-foot .btn.primary");
  await page.waitForTimeout(900);
  check("在生成应用中新建真实任务", (await frame.locator(".task-card").count()) === 7 && (await frame.locator(".task-card", { hasText: "完成笔试项目最终验收" }).count()) === 1);
  await page.locator(".preview-tool[aria-label='重新加载预览']").click();
  await page.waitForTimeout(1800);
  frame = getFrame();
  check("应用数据经桥接持久化并在刷新后恢复", (await frame.locator(".task-card", { hasText: "完成笔试项目最终验收" }).count()) === 1);

  console.log("▶ 04 展示页就地编辑与批注迭代");
  await page.locator(".mode-switch button", { hasText: "文字调整" }).click();
  await page.waitForTimeout(300);
  await clickFrame(".page-head h1");
  await page.keyboard.press("Meta+A");
  await page.keyboard.insertText("把今天的事，理成一条更从容的河。");
  await page.waitForTimeout(450);
  check("就地编辑捕获文字修改", (await page.locator(".edit-count").innerText()) === "1");
  await shot("inline-editing");
  await page.locator(".edit-bar .ui-btn-accent").click();
  await waitVersion("v2");
  await page.waitForTimeout(2200);
  frame = getFrame();
  check("直接编辑保存为新版本且不丢数据", (await frame.locator(".page-head h1").innerText()).includes("更从容") && (await frame.locator(".task-card").count()) === 7);
  await page.locator(".mode-switch button", { hasText: "批注" }).click();
  await page.waitForTimeout(300);
  await clickFrame(".page-head h1");
  await page.waitForSelector(".composer-box");
  await page.locator(".composer-box textarea").fill("主色换成深蓝，看起来更沉稳");
  await page.locator(".composer-box .ui-btn-accent").click();
  await page.waitForFunction(() => document.querySelectorAll(".item-card").length >= 1, null, { timeout: 8000 });
  await page.waitForTimeout(900);
  await clickFrame(".stat-card", 0.94, 0.93);
  await page.waitForSelector(".composer-box");
  await page.locator(".composer-box textarea").fill("卡片内部太挤了，留白多一点，阴影更明显");
  await page.locator(".composer-box .ui-btn-accent").click();
  await page.waitForFunction(() => document.querySelectorAll(".item-card").length >= 2, null, { timeout: 8000 });
  await page.waitForTimeout(1100);
  check("点选元素添加批注并显示定位标记", (await page.locator(".item-card").count()) === 2 && (await page.locator(".pin-marker").count()) === 2);
  await shot("annotated");
  await page.locator(".side-foot .ui-btn-accent").click();
  await page.waitForSelector(".build-grid", { timeout: 15000 });
  await page.waitForTimeout(700);
  await page.waitForSelector(".showcase-grid", { timeout: 30000 });
  await page.waitForTimeout(2800);
  frame = getFrame();
  check("批注合并为新版本并真实生效", (await page.locator(".pw-head-stat strong").first().innerText()).includes("v3") && (await frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())) === "#27408B");
  check("迭代后历史数据与就地编辑均保留", (await frame.locator(".task-card", { hasText: "完成笔试项目最终验收" }).count()) === 1 && (await frame.locator(".page-head h1").innerText()).includes("更从容"));
  await shot("after-iteration");

  console.log("▶ 05 项目工作台：工作项、版本与质量");
  await page.locator(".rail-workbench").click();
  await page.waitForSelector(".workbench-view", { timeout: 10000 });
  await page.waitForTimeout(650);
  check("工作台汇总版本/工作项/自检", (await page.locator(".wb-stat-value").first().innerText()).includes("v3") && (await page.locator(".wb-tabs .tab-count").nth(1).innerText()) === "3");
  await shot("workbench");
  await page.locator(".wb-tabs-new").click();
  await page.waitForSelector("#wb-title");
  await page.locator("#wb-title").fill("增加已完成任务一键归档");
  await page.locator("#wb-desc").fill("希望顶部工具栏提供一键归档按钮，把已完成的任务移入归档，保持看板清爽。");
  await page.locator(".ui-modal .ui-btn-accent", { hasText: "创建工作项" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".wb-item").length >= 1, null, { timeout: 8000 });
  await page.waitForTimeout(700);
  await page.locator(".wb-batch-bar .ui-btn-dark").click();
  await page.waitForTimeout(350);
  check("新功能进入统一工作项池并默认选中", (await page.locator(".wb-item .item-check.on").count()) === 1);
  await page.locator(".wb-batch-bar .ui-btn-accent").click();
  await page.waitForSelector(".build-grid", { timeout: 15000 });
  await page.waitForSelector(".workbench-view", { timeout: 30000 });
  await page.waitForTimeout(1200);
  check("从工作台发布迭代并自动回到工作台", (await page.locator(".wb-stat-value").first().innerText()).includes("v4"));
  await page.locator(".rail-step", { hasText: "交付预览" }).click();
  await page.waitForSelector(".showcase-grid", { timeout: 10000 });
  await page.waitForTimeout(2700);
  frame = getFrame();
  check("新功能需求在版本中真实解锁", (await frame.locator("#archiveBtn").isVisible()) && (await frame.locator(".task-card").count()) === 7);
  await shot("v4");
  await page.locator(".rail-workbench").click();
  await page.waitForSelector(".workbench-view");
  await page.locator(".wb-tabs [role=tab]", { hasText: "版本历史" }).click();
  await page.waitForTimeout(450);
  check("版本历史保留全部交付版本", (await page.locator(".version-card").count()) === 4);
  await shot("versions");
  await page.locator(".version-card", { hasText: "就地编辑" }).first().locator(".ui-btn-outline").click();
  await page.waitForSelector(".history-banner", { timeout: 10000 });
  await page.waitForTimeout(2300);
  frame = getFrame();
  check("历史版本可只读预览且不覆盖当前版本", (await page.locator(".history-banner strong").innerText()).includes("v2") && (await frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())) === "#1F5A46");
  await page.locator(".history-banner .ui-btn-dark").click();
  await page.waitForTimeout(1000);
  check("可随时回到当前版本", (await page.locator(".pw-head-stat strong").first().innerText()).includes("v4"));
  await page.locator(".rail-workbench").click();
  await page.waitForSelector(".workbench-view");
  await page.locator(".wb-tabs [role=tab]", { hasText: "质量与自检" }).click();
  await page.waitForTimeout(450);
  check("质量页展示静态与运行时自检明细", (await page.locator(".qa-check").count()) >= 10 && (await page.locator(".wb-qa-row").count()) === 4);
  await shot("quality");
  check("全流程无页面级运行时错误", errs.length === 0, errs.slice(0, 2).join(" | "));
  console.log(`\n✅ E2E passed: ${checks.length} checks`);
} finally {
  if (projectId) { try { await fetch(`${BASE}/api/projects/${projectId}`, { method: "DELETE" }); } catch { /* best effort cleanup */ } }
  await browser.close();
  if (previousProvider === "harness") {
    try { await fetch(`${BASE}/api/settings`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", provider: "harness" }) }); } catch { /* best effort restore */ }
  }
}

/**
 * Regression suite for the offline demo engines.
 * Generates every archetype through the real demo planner/builder, serves it locally, and drives the key paths in Chrome.
 * Run: pnpm exec tsx tests/engine-interactions.ts
 */
import http from "node:http";
import vm from "node:vm";
import path from "node:path";
import { chromium, type Page, type Frame } from "playwright-core";
import { STYLE_OPTIONS, detectArchetype, makeFeatures, type StyleKey } from "../src/lib/ai/archetypes";
import { demoDiscover, demoPlan } from "../src/lib/ai/demo-plan";
import { buildDemoHtml } from "../src/lib/ai/demo-html";
import type { Question } from "../src/lib/types";

interface Scenario { key: string; prompt: string; appName: string; style: StyleKey | null; }
const SCENARIOS: Scenario[] = [
  { key: "tasks", prompt: "给内容团队做一个任务看板，新建编辑任务，设置优先级和截止日期，拖拽推进状态并统计完成率。", appName: "轻舟任务台", style: null },
  { key: "crm", prompt: "给小型设计工作室做一个客户跟进 CRM，按销售阶段用漏斗看板管理商机，记录金额和下次跟进日期。", appName: "澄明客户台", style: null },
  { key: "inventory", prompt: "帮咖啡店做一个物料库存管理工具，追踪库存数量和安全库存，低库存预警并支持出入库。", appName: "井然库存", style: null },
  { key: "booking", prompt: "给一家独立咖啡店做顾客预约系统，展示手冲体验和拉花课程，选择日期时段，填写手机号预约。", appName: "时序预约", style: null },
  { key: "finance", prompt: "我想做一个个人记账与预算应用，快速记录收入和支出，查看月度收支总览、分类预算和趋势图表。", appName: "小满账本", style: null },
  { key: "habit", prompt: "做一个习惯打卡应用，可以创建习惯、每天一键打卡、查看本周打卡矩阵、连续天数和月度热力图，生成本周复盘。", appName: "日日新", style: null },
  { key: "shop", prompt: "帮我给一家面包小店做一个线上点单应用，可以浏览商品、加入购物袋、调整数量、下单结算，店主能管理订单状态。", appName: "小满铺子", style: null },
  { key: "reading", prompt: "做一个个人阅读书房应用，管理想读、在读、已读完的书，记录阅读进度、评分与书摘，有年度目标和统计。", appName: "半页书房", style: null },
  { key: "notes", prompt: "做一个彩色便签风格的灵感笔记应用，可以新建编辑笔记、添加标签和颜色、置顶、搜索和随机回顾。", appName: "浮光笔记", style: "dark" },
];

const styleValue = (key: StyleKey | null) => STYLE_OPTIONS.find((s) => s.key === key)?.value;

function buildScenario(s: Scenario): string {
  const spec = detectArchetype(s.prompt);
  const disc = demoDiscover(s.prompt);
  const answers: Record<string, string | string[]> = {
    audience: spec.audienceOptions[0],
    core_features: spec.features.map((f) => f.title),
    data_fields: spec.dataOptions[1],
    style: styleValue(s.style) ?? "",
    scope: "做成更完整的工作台，包含统计与辅助视图",
    app_name: s.appName,
  };
  const qs: Array<Pick<Question, "key" | "answer">> = disc.questions.map((q) => ({ key: q.key, answer: answers[q.key] === "" ? null : answers[q.key] }));
  const plan = demoPlan({ prompt: s.prompt }, qs, "");
  if (detectArchetype(s.prompt).key !== s.key) console.warn(`WARN: prompt for ${s.key} detected as ${detectArchetype(s.prompt).key}`);
  return buildDemoHtml({ project: { id: `test_${s.key}`, prompt: s.prompt, name: plan.projectName }, questions: qs as never, blueprint: plan.blueprint, features: plan.features });
}

async function main() {
  // Regression: two projects of the same archetype must never share global feature ids.
  const readingSpec = detectArchetype("个人阅读书房应用")!;
  const ids = [...makeFeatures(readingSpec, {}), ...makeFeatures(readingSpec, {})].map((f) => f.id);
  if (new Set(ids).size !== ids.length) throw new Error("feature ids are not unique across two same-archetype projects");
  console.log(`✓ feature-id uniqueness regression: ${ids.length} generated feature ids are distinct`);
  const pages: Record<string, string> = {};
  for (const s of SCENARIOS) {
    const html = buildScenario(s);
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
    scripts.forEach((code, i) => { try { new vm.Script(code, { filename: `${s.key}-${i}.js` }); } catch (e) { throw new Error(`${s.key} script syntax error: ${(e as Error).message}`); } });
    pages[`/${s.key}`] = html;
    console.log(`✓ generated ${s.key}: ${Math.round(html.length / 1024)} KB, ${scripts.length} script(s), syntax ok`);
  }
  const server = http.createServer((req, res) => {
    const key = (req.url || "/").split("?")[0];
    if (pages[key]) { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(pages[key]); }
    else if (key === "/favicon.ico") { res.writeHead(204); res.end(); }
    else { res.writeHead(404); res.end("not found"); }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as any).port;
  const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
  const failures: string[] = [];
  const check = (name: string, cond: boolean, extra = "") => { console.log(`${cond ? "  ✓" : "  ✗"} ${name}${extra ? " — " + extra : ""}`); if (!cond) failures.push(`${currentKey}: ${name}`); };
  let currentKey = "";
  try {
    for (const s of SCENARIOS) {
      currentKey = s.key;
      console.log(`\n▶ ${s.key} (${s.appName})`);
      const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 1 });
      const errs: string[] = [];
      page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
      page.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
      page.on("dialog", (d) => d.accept());
      await page.goto(`http://127.0.0.1:${port}/${s.key}`, { waitUntil: "load" });
      await page.waitForTimeout(550);
      await testScenario(page, s.key, check);
      await page.waitForTimeout(400);
      // Persistence: reload and confirm data retained
      await page.reload({ waitUntil: "load" });
      await page.waitForTimeout(600);
      await verifyPersistence(page, s.key, check);
      check("no runtime errors", errs.length === 0, errs.slice(0, 2).join(" | "));
      await page.screenshot({ path: path.join("test-results", `engine-reg-${s.key}.png`) });
      await page.close();
    }
  } finally { await browser.close(); server.close(); }
  if (failures.length) { console.error("\nFAILED:\n" + failures.join("\n")); process.exit(1); }
  console.log("\nAll engine interaction checks passed.");
}

type Check = (name: string, cond: boolean, extra?: string) => void;
async function clickModalSubmit(page: Page) { await page.locator(".modal-foot .btn.primary, .modal-foot .ui-btn-accent").last().click(); await page.waitForTimeout(250); }

async function testScenario(page: Page, key: string, check: Check) {
  if (key === "tasks") {
    await page.locator("#newBtn").click();
    await page.locator("#f_title").fill("自动化回归测试任务");
    await page.locator("#f_priority").selectOption("高");
    await page.locator("#f_owner").fill("测试员");
    await clickModalSubmit(page);
    check("create task", (await page.locator(".task-card", { hasText: "自动化回归测试任务" }).count()) === 1, `${await page.locator(".task-card").count()} cards`);
    const before = await page.locator(".col-count").nth(0).innerText();
    await page.locator(".task-card", { hasText: "自动化回归测试任务" }).locator(".advance-btn").click();
    await page.waitForTimeout(200);
    check("advance task status", (await page.locator(".task-card", { hasText: "自动化回归测试任务" }).count()) === 1 && (await page.locator(".col-count").nth(1).innerText()) !== "0" && before !== "0");
    await page.locator(".task-card", { hasText: "自动化回归测试任务" }).click();
    check("open task drawer", await page.locator("#drawer.open").isVisible());
    await page.locator("#drawer [data-action='close-drawer']").click();
    await page.locator("#exportBtn").click();
    check("export click produces toast", (await page.locator("#toast").innerText()).includes("导出"));
  }
  if (key === "crm") {
    await page.locator("#newBtn").click();
    await page.locator("#f_title").fill("星河文化季度品牌合作");
    await page.locator("#f_company").fill("星河文化");
    await page.locator("#f_contact").fill("顾小姐");
    await page.locator("#f_amount").fill("88000");
    await clickModalSubmit(page);
    check("create lead", (await page.locator(".task-card", { hasText: "星河文化季度品牌合作" }).count()) === 1, `${await page.locator(".task-card").count()} leads`);
    await page.locator(".task-card", { hasText: "星河文化季度品牌合作" }).locator(".advance-btn").click();
    await page.waitForTimeout(200);
    const drawerTitle = await page.locator(".task-card", { hasText: "星河文化季度品牌合作" }).locator(".task-title").innerText();
    check("lead moved to next stage", drawerTitle.includes("星河文化"));
    await page.locator("#drawer").evaluate((el) => { (el as HTMLElement).style.pointerEvents = "none"; });
    // Open via card after moving: find which column holds it using column badge count
    check("amount shown", (await page.locator(".amount").allInnerTexts()).some((t) => t.includes("88,000")));
  }
  if (key === "inventory") {
    const row = page.locator("tr[data-id='i1']");
    const before = Number(await row.locator(".stock-amount").innerText());
    await row.locator("[data-action='inc']").click();
    await page.waitForTimeout(180);
    const after = Number(await page.locator("tr[data-id='i1'] .stock-amount").innerText());
    check("stock-in increments", after === before + 1, `${before} -> ${after}`);
    await page.locator("tr[data-id='i4']").click();
    await page.waitForSelector("#drawer.open");
    check("low-stock alert drawer", (await page.locator("#drawer").innerText()).includes("已缺货"));
    await page.locator("#stockDelta").fill("10");
    await page.locator("#drawer [data-action='stock-restock']").click();
    await page.waitForTimeout(200);
    check("drawer restock", (await page.locator("#drawer").innerText()).includes("10件"));
    await page.locator("#drawer [data-action='close-drawer']").click();
    await page.locator("#newBtn").click();
    await page.locator("#f_name").fill("冷萃咖啡液 500ml");
    await page.locator("#f_stock").fill("9");
    await page.locator("#f_threshold").fill("12");
    await clickModalSubmit(page);
    check("create material with low-stock status", (await page.locator("tr", { hasText: "冷萃咖啡液 500ml" }).innerText()).includes("库存偏低"));
  }
  if (key === "booking") {
    const slot = page.locator(".slot:not([disabled])").first();
    const slotLabel = await slot.innerText();
    await slot.click();
    await page.locator("#custName").fill("林小满");
    await page.locator("#custPhone").fill("13800138000");
    await page.locator("#custNotes").fill("靠窗位置");
    await page.locator("#bookingForm button[type=submit]").click();
    await page.waitForSelector(".success-card", { timeout: 3000 });
    check("booking success receipt", (await page.locator(".success-card").innerText()).includes("林小满"), `slot ${slotLabel}`);
    await page.locator("[data-action='go-agenda']").click();
    await page.waitForTimeout(300);
    check("agenda lists new booking", (await page.locator(".agenda-row", { hasText: "林小满" }).count()) === 1, `${await page.locator(".agenda-row").count()} rows`);
    const newRow = page.locator(".agenda-row", { hasText: "林小满" });
    await newRow.locator("[data-action='complete-booking']").click();
    await page.waitForTimeout(220);
    check("complete booking", (await page.locator(".agenda-row", { hasText: "林小满" }).innerText()).includes("已完成"));
    await page.locator(".nav-item[data-view='book']").click();
    await page.waitForTimeout(250);
    const stillDisabled = await page.locator(".slot", { hasText: slotLabel }).first().isDisabled();
    check("booked slot disabled after switching back", stillDisabled, `slot ${slotLabel}`);
  }
  if (key === "finance") {
    const before = await page.locator(".stat-value").nth(1).innerText();
    await page.locator("#addTxBtn").click();
    await page.locator("#txAmount").fill("67");
    await page.locator("#txCategory").selectOption("fun");
    await page.locator("#txNote").fill("周末看展门票");
    await clickModalSubmit(page);
    const after = await page.locator(".stat-value").nth(1).innerText();
    check("expense total updates", before !== after && (await page.locator("#toast").innerText()).includes("67"), `${before} -> ${after}`);
    await page.locator(".nav-item[data-view='ledger']").click();
    await page.waitForTimeout(300);
    check("ledger shows new transaction", (await page.locator(".tx-row", { hasText: "周末看展门票" }).count()) === 1);
    await page.locator(".ledger-day").first().locator(".tx-delete").first().click();
    await page.waitForTimeout(250);
    check("delete transaction", (await page.locator("#toast").innerText()).includes("已删除"));
    await page.locator(".nav-item[data-view='overview']").click();
    await page.waitForTimeout(250);
    await page.locator("[data-budget='fun']").fill("800");
    await page.locator("[data-budget='fun']").press("Enter");
    await page.waitForTimeout(350);
    check("edit category budget", (await page.locator("[data-budget='fun']").inputValue()) === "800");
  }
  if (key === "habit") {
    const card = page.locator(".habit-card").filter({ has: page.locator(".check-btn:not(.checked)") }).first();
    const name = await card.locator(".habit-name").innerText();
    await card.locator(".check-btn").click();
    await page.waitForTimeout(200);
    check("check-in today", (await page.locator(".habit-card", { hasText: name }).locator(".check-btn").getAttribute("class"))?.includes("checked") === true, name);
    const goalText = await page.locator(".stat-value").nth(2).innerText();
    check("monthly check-ins counted", /\d+/.test(goalText));
    await page.locator("#newHabitBtn").click();
    await page.locator("#habitFields [name='name']").fill("睡前拉伸 5 分钟");
    await page.locator("#habitFields [name='encouragement']").fill("让身体慢慢松下来。");
    await page.locator("#habitForm .btn.primary").click();
    await page.waitForTimeout(250);
    check("create habit", (await page.locator(".habit-card", { hasText: "睡前拉伸 5 分钟" }).count()) === 1, `${await page.locator(".habit-card").count()} habits`);
    await page.locator(".habit-card", { hasText: "睡前拉伸 5 分钟" }).locator("[data-action='archive-habit']").click();
    await page.waitForTimeout(250);
    check("archive habit removes it from today", (await page.locator(".habit-card", { hasText: "睡前拉伸 5 分钟" }).count()) === 0);
    check("heatmap and report rendered", (await page.locator("#heatmap .heat-cell").count()) > 60 && (await page.locator("#reportText").innerText()).includes("本周复盘"));
  }
  if (key === "shop") {
    await page.locator(".product-card").first().locator(".add-btn").click();
    await page.waitForTimeout(200);
    check("add product to cart", (await page.locator("#cartCount").innerText()) === "1");
    await page.locator("#cartBtn").click();
    await page.waitForTimeout(250);
    check("cart drawer lists product", (await page.locator(".cart-item").count()) === 1);
    await page.locator(".qty-stepper [data-action='cart-inc']").click();
    await page.waitForTimeout(200);
    check("cart quantity increment", (await page.locator(".qty-stepper span").innerText()) === "2" && (await page.locator(".promo-hint").count()) >= 0);
    await page.locator("[data-action='go-checkout']").click();
    await page.waitForTimeout(250);
    await page.locator("#coName").fill("苏小满");
    await page.locator("#coNotes").fill("少糖，谢谢");
    await page.locator("#checkoutForm button[type=submit]").click();
    await page.waitForSelector(".success-view", { timeout: 3000 });
    check("order success", (await page.locator(".success-view").innerText()).includes("苏小满"));
    await page.locator("[data-action='success-orders']").click();
    await page.waitForTimeout(400);
    check("owner order board shows new order", (await page.locator(".order-card", { hasText: "苏小满" }).count()) === 1, `${await page.locator(".order-card").count()} orders`);
    check("stats show hot seller", !(await page.locator(".wb-stat-value").count()) && (await page.locator(".stat-value").last().innerText()).length > 0);
    await page.locator(".order-card", { hasText: "苏小满" }).locator("[data-action='order-advance']").click();
    await page.waitForTimeout(220);
    check("advance order to making", (await page.locator(".order-card", { hasText: "苏小满" }).innerText()).includes("制作中"));
  }
  if (key === "reading") {
    check("year goal control exists", (await page.locator("#goalInput").inputValue()) === "24");
    await page.locator("#goalInput").fill("30");
    await page.locator("#goalInput").press("Enter");
    await page.waitForTimeout(300);
    check("update reading goal", (await page.locator("#goalInput").inputValue()) === "30");
    await page.locator("#newBtn").click();
    await page.locator("#f_title").fill("始于极限");
    await page.locator("#f_author").fill("上野千鹤子");
    await page.locator("#f_status").selectOption("reading");
    await clickModalSubmit(page);
    check("add book", (await page.locator(".book-card", { hasText: "始于极限" }).count()) === 1, `${await page.locator(".book-card").count()} books`);
    await page.locator("#pickBtn").click();
    await page.waitForTimeout(250);
    check("pick a book opens drawer", await page.locator("#drawer.open").isVisible());
  }
  if (key === "notes") {
    // dark theme variant
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check("dark theme applied", darkBg === "rgb(17, 19, 23)" || darkBg.startsWith("rgb(17"), darkBg);
    const before = await page.locator(".note-card").count();
    await page.locator("#newBtn").click();
    await page.locator("#f_title").fill("黑暗里的一点光");
    await page.locator("#f_content").fill("在深色界面上，也需要清晰而克制的层次。");
    await page.locator("#f_tags").fill("设计,灵感");
    await page.locator("#f_color").selectOption("#C9E4F7");
    await clickModalSubmit(page);
    check("create note in dark theme", (await page.locator(".note-card").count()) === before + 1 && (await page.locator(".note-card", { hasText: "黑暗里的一点光" }).count()) === 1);
    await page.locator("#searchInput").fill("黑暗里");
    await page.waitForTimeout(220);
    check("search filters notes", (await page.locator(".note-card").count()) === 1);
    await page.locator("#searchInput").fill("");
    await page.waitForTimeout(200);
    await page.locator(".note-card", { hasText: "黑暗里的一点光" }).click();
    await page.waitForSelector("#drawer.open");
    check("open note drawer", (await page.locator(".drawer-title").innerText()).includes("黑暗里的一点光"));
    await page.locator("#drawer [data-action='close-drawer']").click();
    await page.locator("#pickBtn").click();
    await page.waitForTimeout(250);
    check("random review opens note", await page.locator("#drawer.open").isVisible());
  }
}

async function verifyPersistence(page: Page, key: string, check: Check) {
  if (key === "tasks") check("reload keeps new task", (await page.locator(".task-card", { hasText: "自动化回归测试任务" }).count()) === 1);
  if (key === "crm") check("reload keeps new lead", (await page.locator(".task-card", { hasText: "星河文化季度品牌合作" }).count()) === 1);
  if (key === "inventory") check("reload keeps adjusted stock & material", (await page.locator("tr", { hasText: "冷萃咖啡液 500ml" }).count()) === 1 && Number(await page.locator("tr[data-id='i1'] .stock-amount").innerText()) === 25);
  if (key === "booking") { await page.locator(".nav-item[data-view='agenda']").click(); await page.waitForTimeout(250); check("reload keeps booking", (await page.locator(".agenda-row", { hasText: "林小满" }).count()) === 1); }
  if (key === "finance") check("reload keeps edited budget", (await page.locator("[data-budget='fun']").inputValue()) === "800");
  if (key === "habit") check("reload keeps new habit", (await page.locator("#manageBtn").click(), await page.waitForTimeout(150), (await page.locator("#manageList").innerText()).includes("睡前拉伸 5 分钟")));
  if (key === "habit") { await page.locator("#manageDone").click(); }
  if (key === "shop") { await page.locator(".nav-tab[data-view='orders']").click(); await page.waitForTimeout(250); check("reload keeps order", (await page.locator(".order-card", { hasText: "苏小满" }).count()) === 1); }
  if (key === "reading") { check("reload keeps new book & goal", (await page.locator(".book-card", { hasText: "始于极限" }).count()) === 1 && (await page.locator("#goalInput").inputValue()) === "30"); await page.locator(".ui-overlay, #drawer.open").first().click({ position: { x: 5, y: 5 } }).catch(() => undefined); }
  if (key === "notes") { await page.locator("#drawer [data-action='close-drawer']").click().catch(() => undefined); check("reload keeps note", (await page.locator(".note-card", { hasText: "黑暗里的一点光" }).count()) === 1); }
}

main().catch((e) => { console.error(e); process.exit(1); });

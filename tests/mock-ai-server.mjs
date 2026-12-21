/**
 * Minimal OpenAI-compatible mock used by tests/real-provider-flow.mjs to verify the BYOK integration without a paid key.
 * It intentionally returns different payloads for discovery, planning, chat and HTML generation/iteration.
 */
import http from "node:http";
const PORT = Number(process.env.MOCK_AI_PORT || 4010);
const usage = { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 };

const discover = {
  analysis: {
    appName: "拾光便签",
    tagline: "把一闪而过的灵感，收进一束光里。",
    summary: "你想做一款轻量、好看的灵感便签应用，能随手记下想法并可靠保存。首版聚焦记录、整理与回顾这条最小闭环。",
    goal: "给需要随手记录灵感的创作者一款打开就能写的便签应用，首版完成新增、编辑、删除、标签筛选与本地持久化。",
    targetUsers: "习惯记录灵感的创作者与知识工作者",
    tasks: [
      { title: "1. 收敛记录场景", description: "明确便签的核心字段与典型使用场景，避免做成复杂文档工具。", output: "字段与场景清单" },
      { title: "2. 设计便签墙与编辑交互", description: "用卡片墙承载灵感，编辑弹窗保持轻量。", output: "原型与交互稿" },
      { title: "3. 实现记录与整理能力", description: "实现新增、编辑、删除、标签筛选与搜索。", output: "可用前端应用" },
      { title: "4. 接入持久化并自检", description: "用 localStorage 保存数据，执行静态与运行时检查后交付。", output: "自检报告" },
    ],
    conditions: [
      { key: "audience", label: "目标用户与使用场景", why: "决定默认视图与示例内容。", status: "missing", questionKey: "audience" },
      { key: "features", label: "首版核心范围", why: "决定首版功能边界。", status: "missing", questionKey: "features" },
      { key: "style", label: "视觉方向", why: "决定配色和排版气质。", status: "missing", questionKey: "style" },
      { key: "boundary", label: "交付边界", why: "明确是否需要账号或协作。", status: "assumption", value: "单页应用，免登录，本地保存", questionKey: "scope" },
    ],
    assumptions: ["首版以单页 Web 应用交付，无需登录。", "数据持久保存在浏览器 localStorage 中。"],
  },
  questions: [
    { key: "audience", category: "用户与场景", question: "这款便签主要给谁使用？", why: "不同用户决定了默认视角和示例内容。", type: "single", options: ["个人创作者，随手记灵感", "产品经理，收集用户反馈", "学生，整理课堂笔记"], required: true },
    { key: "features", category: "核心范围", question: "首版最想先做好哪些能力？", why: "用来排定首版功能优先级。", type: "multi", options: ["随手新建与保存", "编辑与删除", "标签筛选", "导出全部数据"], required: true },
    { key: "style", category: "视觉与体验", question: "希望便签墙给人什么感觉？", why: "决定配色和排版方向。", type: "single", options: ["温暖纸感", "清爽极简", "柔和紫色"], required: true },
    { key: "scope", category: "交付边界", question: "有没有必须满足的额外约束？", why: "避免遗漏硬性要求。", type: "text", options: [], placeholder: "例如：不需要账号体系", required: false },
  ],
};

const palette = [
  { name: "主色", hex: "#6D56C9", role: "按钮与关键强调" },
  { name: "辅色", hex: "#F0A34A", role: "标签与辅助图表" },
  { name: "墨色", hex: "#252032", role: "标题与正文" },
  { name: "纸面", hex: "#F5F3FA", role: "页面背景" },
];
const blueprint = {
  appName: "拾光便签",
  tagline: "把一闪而过的灵感，收进一束光里。",
  concept: "为创作者打造的轻量灵感便签应用，打开就能写，写完自动保存。",
  design: { mood: "柔和灵动 · 轻盈手账感", palette, typography: "圆润无衬线标题与舒展正文", layout: "左侧导航 + 三列便签卡片墙", signature: "彩色便签卡片与柔紫主色" },
  screens: [
    { id: "wall", name: "便签墙", purpose: "一屏浏览所有灵感并快速新建", layout: "cards", blocks: [{ type: "sidebar", label: "导航", span: "third" }, { type: "topbar", label: "搜索与新建", span: "full" }, { type: "cards", label: "灵感卡片墙", hint: "彩色便签 · 标签", span: "full" }] },
    { id: "editor", name: "编辑便签", purpose: "专注地写下和整理一条灵感", layout: "form", blocks: [{ type: "form", label: "编辑面板", hint: "标题 · 正文 · 标签", span: "full" }] },
  ],
  flows: [{ title: "记下一条灵感", steps: ["点击新建", "写下内容并选择颜色", "保存到便签墙", "按标签筛选或导出"] }],
};
const baseFeatures = [
  { id: "real_f1", title: "新建与保存便签", description: "输入内容后一键保存为便签卡片，立即出现在墙上。", priority: "P0", acceptance: ["必填内容为空时给出提示", "保存后卡片即时出现且刷新仍在"], included: true },
  { id: "real_f2", title: "编辑与删除便签", description: "可以修改已有便签的内容，也可以删除不再需要的便签。", priority: "P0", acceptance: ["编辑后内容即时更新", "删除前有确认或可撤销"], included: true },
  { id: "real_f3", title: "标签筛选与搜索", description: "为便签添加标签，并按关键词或标签快速筛选。", priority: "P1", acceptance: ["搜索和标签筛选可组合生效", "可一键清空筛选条件"], included: true },
  { id: "real_f4", title: "导出全部数据", description: "把全部便签导出为 JSON 文件备份。", priority: "P2", acceptance: ["点击导出即可下载合法 JSON"], included: false },
];

function initialHtml() {
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>拾光便签</title>
<style>body{margin:0;font-family:-apple-system,"PingFang SC",sans-serif;background:#F5F3FA;color:#252032}header{display:flex;justify-content:space-between;align-items:center;padding:24px 32px;border-bottom:1px solid #E2DEEE;background:#fff}h1{margin:0;font-size:22px}.sub{font-size:12px;color:#716B86;margin-top:4px}.add{display:flex;gap:8px;padding:22px 32px}.add input{flex:1;padding:12px 14px;border:1px solid #E2DEEE;border-radius:12px;font-size:14px}.add button,.note button{border:none;border-radius:10px;padding:10px 14px;font-weight:600;cursor:pointer}.primary{background:#6D56C9;color:#fff}.note button{background:rgba(255,255,255,.6);color:#5B4B9A;padding:6px 9px;font-size:12px}.wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px;padding:0 32px 32px}.note{border-radius:18px;padding:18px;background:#DDD5FA;min-height:120px;display:flex;flex-direction:column;gap:10px;box-shadow:0 6px 16px rgba(37,32,50,.06)}.note p{margin:0;line-height:1.7;flex:1;font-size:14px}.meta{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:#716B86}.empty{padding:40px;text-align:center;color:#716B86;grid-column:1/-1}</style></head>
<body><header><div><h1>拾光便签</h1><div class="sub">把一闪而过的灵感，收进一束光里。</div></div><div class="sub" id="count"></div></header>
<div class="add"><input id="newText" placeholder="此刻在想什么？写下来吧…" maxlength="200"><button class="primary" id="addBtn">保存便签</button></div>
<div class="wall" id="wall"></div>
<script>(function(){var KEY='mock.real.notes';var colors=['#DDD5FA','#CFEBDD','#FFE8A6','#C9E4F7'];var notes=[];try{notes=JSON.parse(localStorage.getItem(KEY)||'null')||[];}catch(e){}if(!notes.length){notes=[{id:1,text:'今天也要认真记录灵感。',color:0,createdAt:Date.now()},{id:2,text:'好的产品，从把问题问对开始。',color:1,createdAt:Date.now()}];save();}function save(){try{localStorage.setItem(KEY,JSON.stringify(notes));}catch(e){}}var wall=document.getElementById('wall');function render(){document.getElementById('count').textContent='共 '+notes.length+' 条灵感';if(!notes.length){wall.innerHTML='<div class="empty">还没有便签，写下第一条灵感吧。</div>';return;}wall.innerHTML='';notes.forEach(function(n){var card=document.createElement('article');card.className='note';card.style.background=colors[n.color||0];var p=document.createElement('p');p.textContent=n.text;var meta=document.createElement('div');meta.className='meta';var time=document.createElement('span');time.textContent=new Date(n.createdAt).toLocaleDateString('zh-CN');var btns=document.createElement('span');var edit=document.createElement('button');edit.textContent='编辑';edit.addEventListener('click',function(){var v=window.prompt('修改便签内容',n.text);if(v&&v.trim()){n.text=v.trim();save();render();}});var del=document.createElement('button');del.textContent='删除';del.addEventListener('click',function(){if(window.confirm('确定删除这条便签吗？')){notes=notes.filter(function(x){return x.id!==n.id;});save();render();}});btns.appendChild(edit);btns.appendChild(del);meta.appendChild(time);meta.appendChild(btns);card.appendChild(p);card.appendChild(meta);wall.appendChild(card);});}document.getElementById('addBtn').addEventListener('click',function(){var inp=document.getElementById('newText');var v=inp.value.trim();if(!v){inp.focus();return;}notes.unshift({id:Date.now(),text:v,color:notes.length%4,createdAt:Date.now()});inp.value='';save();render();});document.getElementById('newText').addEventListener('keydown',function(e){if(e.key==='Enter')document.getElementById('addBtn').click();});render();})();</script></body></html>`;
}

function revisedHtml() {
  return initialHtml()
    .replace("<h1>拾光便签</h1>", "<h1>拾光便签 · 已按批注更新</h1>")
    .replace("background:#6D56C9;color:#fff", "background:#E5602F;color:#fff")
    .replace("</header>", '<div style="display:flex;gap:8px"><button class="primary" id="exportReal" style="background:#E5602F">导出数据</button></div></header>')
    .replace("render();})();</script>", "document.getElementById('exportReal').addEventListener('click',function(){var blob=new Blob([JSON.stringify(notes,null,2)],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='notes.json';a.click();});render();})();</script>");
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/health") { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true })); return; }
  if (req.method !== "POST" || !/\/chat\/completions$/.test(req.url || "")) { res.writeHead(404); res.end("not found"); return; }
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    try {
      const body = JSON.parse(raw);
      const msgs = body.messages || [];
      const system = msgs.filter((m) => m.role === "system").map((m) => m.content).join("\n");
      const user = msgs.filter((m) => m.role === "user").map((m) => m.content).join("\n");
      let content = "";
      if (system.includes("资深产品策略师")) content = JSON.stringify(discover);
      else if (system.includes("本轮任务：迭代修改")) content = revisedHtml();
      else if (system.includes("资深前端产品工程师")) content = initialHtml();
      else if (system.includes("首席产品设计师")) content = JSON.stringify({ blueprint, features: baseFeatures });
      else if (system.includes("用户对当前的原型/功能方案提出了调整意见")) {
        const adjusted = JSON.parse(JSON.stringify(blueprint)); adjusted.design.palette[0].hex = "#E5602F"; adjusted.design.signature = "暖橙主色与清晰卡片层次";
        const feats = baseFeatures.map((f) => f.id === "real_f4" ? { ...f, included: true } : f);
        content = JSON.stringify({ blueprint: adjusted, features: feats, notes: ["主色调整为暖橙", "加入导出全部数据"] });
      } else if (system.includes("产品合伙人")) content = "收到，我会把「优先保证本地数据可靠保存」纳入方案与功能验收。";
      else content = "OK";
      console.log(`[mock-ai] ${req.url} -> ${content.slice(0, 70).replace(/\n/g, " ")} (${content.length} chars)`);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: "chatcmpl-mock", object: "chat.completion", model: body.model, choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }], usage }));
    } catch (e) {
      console.error("[mock-ai] error", e);
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: String(e) } }));
    }
  });
});
server.listen(PORT, "127.0.0.1", () => console.log(`[mock-ai] listening on http://127.0.0.1:${PORT}/v1`));

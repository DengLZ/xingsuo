# 形所 MORPH · 把想法做成能用的应用

> 一个类似 Atoms 的 AI 应用工坊：三个真正可以修改的页面——**需求**（完整功能清单 + 专家辩证评审）、**原型**（色调/布局/前端体验）、**交付预览**（全屏实操 + 批注 + 文字调整）。生成与自检在后台自动完成，不再占用用户的操作步骤。

- **本地试玩地址**：<http://localhost:3000>（按下方步骤启动后访问）
- **设计文档**：[docs/DESIGN.md](docs/DESIGN.md)（实现思路与关键取舍、当前完成度、后续扩展优先级）
- **笔试说明**：[docs/APPLICATION-BRIEF.md](docs/APPLICATION-BRIEF.md)（可直接粘贴的实现思路与当前完成程度）
- **在线 Demo（已部署）**：<http://xingsuo.ihaveagoodidea.vip:3000>；当前该域名 HTTP 请求被阿里云 ICP 备案系统拦截，可暂时使用裸机 IP <http://39.105.171.155:3000/>（详见 [docs/DEPLOY.md](docs/DEPLOY.md)）。公开 GitHub 链接仍待你自行推送。
- **技术栈**：Next.js 16（App Router / React 19）+ TypeScript + Tailwind CSS 4 + SQLite（Node 内置 `node:sqlite`）+ 原生 HTML/CSS/JS 生成引擎；可通过一个本机 DSH 插件直接**共用 DeepSeek Harness 的 AI 账号与当前默认模型**。
- **公网在线体验（新增）**：在项目工作台点击「公网发布」可把当前项目发布为随机子域名 `<slug>-demo.ihaveagoodidea.vip`，通过阿里云 DNS API 自动幂等创建 CNAME；线上就是可操作的应用本身，迭代后自动跟随当前版本。填写阿里云 Key、部署并解析 `xingsuo.ihaveagoodidea.vip` 即可开通；本次部署已把端口设为 3000/HTTP（域名因未 ICP 备案目前被阿里云拦截，见部署文档）。

![首页](docs/screenshots/dashboard.png)

## 1. 它解决了什么

一句话让 AI 写代码并不难，难的是做出一个**真的能用、能验收、能持续改**的产品。形所把这件事拆成一条有确认、有留痕的交付链路，而不是一次性把需求甩给模型：

| 阶段 | 你看到什么 | 系统真正做了什么 |
| --- | --- | --- |
| 01 需求 | 原始需求、任务拆解、必要条件、澄清问答、沟通，以及**完整功能需求清单 + 专家评审** | 基于用户特性、项目上下文与前期沟通生成需求清单（标题/说明/优先级/验收标准）。你可以随时修改文字、增删需求、调整优先级与是否进入首版；生成后需求页只保留**按核心 / 增强 / 后续三类折叠**的调整区（[截图](docs/screenshots/requirements-compact.png)），任务拆解、条件清单、问答等无需确认的研发信息不再堆在需求调整页。保存后专家评审会重新从专业角度辩证：是否合理、是否过度设计、有没有更轻的替代方案；评审默认折叠，只展开需要确认的项 |
| 02 原型 | 界面线框、**可编辑色板 / 气质 / 字体 / 布局 / 记忆点 / 概念**、关键流程 | 只聚焦前端设计：改色或改布局会即时反映在线框；也可让 AI 按前端感觉调整。保存后可「重新生成」为新版本；**功能需求不在这一页，去需求页修改** |
| 03 交付预览 | 全屏实操、设备切换、数据保存状态、批注 / 文字调整 / 源码 / 自检、改动核对 | 全屏里能像真实用户一样操作，也可直接批注/改文字并保存新版本；演示数据是假的但覆盖全部首版功能，可新增、编辑、筛选、切换状态、删除并刷新验证持久化；选中的意见进入下一轮迭代 |
| 项目工作台 | 工作项池、版本历史、质量与自检、项目动态时间线、公网发布 | 修改/缺陷/新功能统一进池；可编辑、关闭、重新打开、删除；一次迭代 = 一个新版本；可预览历史版本、设为当前版本回退；自检随版本留痕 |

> 生成与自检由系统在确认原型后**自动完成**，不再作为独立的第四个导航页面展示；用户看到的是「确认后自动生成并进入交付预览」。

## 2. 快速开始

环境要求：**Node.js ≥ 20.9**（推荐 22 或 24 LTS）、pnpm（项目使用 pnpm 11，`corepack enable` 即可）。首次启动会自动创建 SQLite 数据库并生成 3 个可交互示例项目（阅读书房、咖啡店预约、个人记账）。

```bash
pnpm install
pnpm dev            # http://localhost:3000
# 或生产模式
pnpm build && pnpm start
```

> 如果系统里只有被硬编码签名或受限的 Node（例如某些桌面应用内置的 Node），原生 SWC 可能因 macOS 库校验而加载失败。请改用 [nodejs.org](https://nodejs.org) 的官方 LTS Node。

可选环境变量见 [.env.example](.env.example)：`DATABASE_PATH`、`APP_SECRET`、`AI_PROVIDER` / `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL`、`MORPH_SEED=0`（关闭示例项目）、`MORPH_HARNESS_URL` / `MORPH_HARNESS_TOKEN_FILE`（Harness 共享桥）。

### 2.1 共用本机 DeepSeek Harness 的 AI（零 Key、真实模型）

仓库中的 [harness-bridge](harness-bridge) 是一个本地 Host-only DSH 插件。把它装进当前 Harness 配置（在 Harness 的 **Plugins → Add plugin** 里选择本目录，或让 Agent 调用 `plugin_manager install_bundle` 指向这个绝对路径）后：

- Harness 会在本机回环 Web 端口注册 `GET /morph-ai/health` 与 `POST /morph-ai/complete`，并通过 `ctx.llm.stream` 使用**当前 Harness 默认选择**的 provider / model / 账号，不复制任何凭证。
- 首次激活自动生成 `data/.harness-bridge-token`（0600）；桥接请求需 Bearer 令牌，且拒绝带 `Origin` 的浏览器来源。插件的 `docs/DETAIL.md` 写明了接口与边界。
- 在本应用「AI 引擎设置」中选择 **Harness AI**（无需填 Key）即可。Harness 里切换默认模型之后，本应用下一次调用自动跟随，无需重启应用。
- 解析顺序：`MORPH_HARNESS_URL` → `DSH_WEB_URL` → `http://127.0.0.1:58686`；令牌路径：`MORPH_HARNESS_TOKEN_FILE` → `data/.harness-bridge-token`。默认模型当前为 `deepseek-account / deepseek-flash`。
- 若 Harness / 插件不可用，「测试连接」和保存会给出明确报错，可随时切回演示引擎或自带 Key 的模型。**在线部署的普通服务器没有本机 Harness**，届时请使用演示引擎或自己的模型 Key。

> 当前工作台已在 DSH Desktop 中安装并启用 `@local/morph-ai-bridge`，应用的 AI 引擎当前设为 Harness AI；`pnpm test:e2e` / `test:provider` 会临时切到演示 / Mock 模式，并在 finally 中恢复原引擎。

## 3. AI 引擎：Harness 共享、演示引擎与自带 Key 模型

点左下角「当前引擎」或首页右上角「切换」打开设置弹窗（实现见 [SettingsDialog.tsx](src/components/SettingsDialog.tsx)）。共有 4 个引擎选项：

### 3.1 Harness AI（共用本机 DeepSeek Harness，零 Key 的真实模型）

设置页选 **Harness AI** 后，需求洞察、需求沟通、方案生成/调整、整站 HTML 生成与迭代改版全部走 Harness 的 `ctx.llm` 接口与本机共享桥（[src/lib/ai/harness.ts](src/lib/ai/harness.ts)、[harness-bridge/index.js](harness-bridge/index.js)）。

- **实际验证**：当前环境用真实共享账号 `deepseek-account / deepseek-flash` 成功生成了一份「半页书房」方案（8 项功能、3 个界面）、一轮方案修订，以及一个 **72 KB 单文件阅读应用**（0 运行时错误）；示例截图见 [docs/screenshots/example-harness-reading.png](docs/screenshots/example-harness-reading.png)。验证不是拿演示引擎冒充的。
- **推理强度与输出长度**：Harness 的推理模型在生成大段 HTML 时会把大量 token 花在思维链上，本应用为规划类调用设置 high reasoning / 更大输出预算，为 HTML 生成、改版和短沟通设置 `reasoningEffort: off`，避免被截断；若仍截断会返回明确的长度上限错误，不把坏内容写入版本。
- **安全边界**：桥接只提供一次性文本补全，不暴露会话/工具/凭据；无令牌返回 401，带 `Origin` 的请求一律拒绝，请求体上限 2 MB，并发上限 4，客户端断开时取消上游调用。它只绑定 Harness 现有 loopback Web 端口。设置弹窗效果见 [settings-harness.png](docs/screenshots/settings-harness.png)。

### 3.2 内置演示引擎（默认零配置，离线稳定）

为了让没有 API Key / 未启动 Harness 的面试官也能完整试玩，我们内置了一个**透明标注的规则化生成引擎**（`provider: demo`）：


- **真实可用的生成应用**：按需求识别任务看板、客户 CRM、预约、记账、习惯打卡、点单、库存、阅读书房、灵感笔记等类型，生成完整、精致、响应式的单文件应用；支持新建/编辑/删除、状态流转、搜索筛选、统计图表、下单结算、预算、打卡热力图、导出等真实交互，并用 `localStorage` 持久化。
- **真实的完整工作流**：任务拆解、必要条件、澄清问题、原型方案、方案修改、功能清单、构建日志、静态/运行时自检、就地编辑、批注、迭代、版本回滚全部可用，不是静态假页面。
- **可解释的边界**：演示引擎是确定性的，不等同于大模型的开放生成。它认识常见产品类型与修改意图（改文案、改主色/整体风格、调尺寸留白、显示/隐藏功能等）；遇到无法确定性执行的开放需求会明确报错并保留意见，而不是假装完成。设置弹窗里也明确写明了这一点。

### 3.3 自带 Key 接入真实大语言模型（OpenAI 兼容 / Anthropic）

在设置中切换为 **OpenAI 兼容**（DeepSeek、OpenAI、通义千问等 `/chat/completions` 接口）或 **Anthropic Messages API**，填写 Base URL、模型名与 API Key 即可。也可用环境变量配置。

- **真实调用链**：需求洞察 → JSON 校验与修复 → 方案生成 → 方案调整 → 补充沟通 → 完整 HTML 生成 → 迭代改版，每一步都走真实模型调用（[src/lib/ai/index.ts](src/lib/ai/index.ts)、[src/lib/ai/providers.ts](src/lib/ai/providers.ts)、[src/lib/ai/prompts.ts](src/lib/ai/prompts.ts)）。
- **结构化输出容错**：容忍 Markdown 代码块、前后解释文字、尾随逗号，并使用 `jsonrepair` 修复模型偶发的字符串拼接/注释等非法 JSON；缺失/不规范字段会回退或归一化；HTML 必须完整并以 `</html>` 结束，否则给出可读错误，不写入坏版本。
- **密钥安全**：API Key 用 AES-256-GCM 加密后保存在服务端 SQLite，密钥由 `APP_SECRET` 或 `data/.secret` 派生；接口仅返回掩码。密钥不会写入生成应用或发给浏览器。
- **已用本地 Mock Provider 验证**：`tests/run-provider-test.mjs` 启动一个 OpenAI 兼容的模拟服务，完整走通真实调用链（发现→沟通→方案→调整→构建→就地编辑→模型改版），并验证三版应用数据不丢；另外当前环境已用真实的 Harness 共享账号验证了发现、方案、修订与整站生成。我们**没有**在仓库中附带任何真实厂商的密钥。

> 真实模型的质量与输出长度限制因模型而异。若生成 HTML 被截断，请换用支持更长输出（建议 8k–16k tokens 输出）的模型；生成结果可在预览与自检中验收，再通过批注迭代修正。

## 4. 关键设计决策与取舍

### 4.1 先确认再构建，生成后仍可修改（三页分工）

- 未回答完必答问题不能生成方案；确认原型后才自动生成。**生成与自检在后台执行，不再作为独立导航步骤展示**（用户不能在那个页面做修改）。
- **需求 / 原型 / 交付预览** 三个页面在生成后仍可修改：需求页直接调整功能清单并重新触发专家评审；原型页调整色板、字体气质、布局与概念；确认或已交付后，再点击「保存原型并重新生成」得到新的 Revision，旧版本保留。
- 之后的新增功能与缺陷仍统一通过**版本迭代**进入；批注/文字调整是面向当前版本的另一条修改路径。失败的首版构建会释放方案锁，允许调整或重试。
- 功能分级 P0（锁定必须有）/P1（默认首版）/P2（默认后续，可勾选纳入），每条都有可观察的验收标准；构建时真正控制模块显隐与行为。

### 4.2 为什么生成“单文件 HTML 应用”而不是 Next.js 工程

- **可移植、可立即预览、可下载带走**：每个版本是一个自包含 HTML（内联 CSS/JS、无外部资源依赖），既可隔离沙箱预览，也可下载后在任意浏览器直接打开。
- **可注入运行时**：平台只在预览时注入桥接脚本，不污染源码。桥接层提供 localStorage 兼容层、批注选点、就地编辑、数据回写与运行时自检。
- **代价**：生成的应用是纯前端单页，不具备自己的后端、数据库或登录；复杂多页路由也受限。这是为了保证 48 小时内交付一个端到端可用原型的刻意取舍。

### 4.3 数据如何真正保存

- 生成应用照常调用 `localStorage.setItem/getItem`。在沙箱预览中，运行时把 `localStorage` 替换为内存兼容层，变更去抖后通过 `postMessage` 交给父页面，再写入项目服务的 SQLite `app_states`。再次加载预览时，服务端把最新状态注入 `window.__MORPH_STATE__` 作为初始存储。
- 这样**刷新预览、切换版本、甚至重启服务后数据仍在**，且生成的应用无需了解平台 API。
- 下载的 HTML 在顶层浏览器中直接使用原生 `localStorage`，并自动带入当前数据快照（`injectPreviewRuntime` 在非嵌入模式只做初始化水合，不覆盖原生存储）。
- 局限：数据与项目绑定而非与用户绑定；没有登录和多人协作（题目未要求注册）；清空项目会一并删除数据与工作项。

### 4.4 展示页的编辑与批注

- **全屏体验**：模式切换的「浏览」已改为 **「全屏」**。点击后进入全屏（浏览器 Fullscreen API；不支持时用固定全屏层兜底），生成的应用铺满视口，顶部只保留工具条；工具条提供「退出全屏 / 批注 / 文字调整」与「修改面板」。全屏里照样可以点选元素批注、直接修改文字并保存为新版本；修改面板是右侧浮层，点选元素后自动弹出，可完成勾选、迭代等全部操作（[全屏截图](docs/screenshots/fullscreen-clean.png)、[全屏批注截图](docs/screenshots/fullscreen-annotate.png)）。`Esc` 或「退出全屏」回到工作区。
- **文字调整**（原「编辑文字」模式）：运行时让标题、段落、按钮等文字变为可编辑，记录 `selector / before / after`；保存时不调用模型，直接在服务端用 Cheerio 保守替换并生成新版本，秒级生效，同时写入一条已解决工作项（来源 `inline_edit`）。保留图标等非文字子节点，避免误删。
- **批注**（`批注` 模式）：悬停高亮，点击元素生成尽量短且唯一的选择器与元素描述，右侧输入修改/缺陷/新功能、优先级与说明。批注显示带编号的定位标记，标记位置随页面滚动/窗口变化更新。
- **合并迭代**：勾选批注或工作项 → 生成下一版本。真实模型收到当前完整 HTML + 结构化修改清单（含定位）；演示引擎用确定性补丁落地常见修改意图，并真实开关对应功能模块。

#### 引导式微调：让“不会描述”的用户也能改对

为了避免“给一个结果，用户不满意却不知道怎么提、越改越乱”，交付预览增加了四层保护：

1. **快捷微调方向**：选中元素后，批注面板会给出「更醒目 / 更克制 / 留白多一点 / 字号大一点 / 文案更简洁 / 语气更亲切」等可直接点击的模板；缺陷类型则给出「点击没反应 / 显示错位 / 刷新后数据丢失 / 操作报错」等常见方向。点击只会填入输入框，仍可继续改写（[界面截图](docs/screenshots/guided-adjust.png)）。
2. **AI 帮我整理成可执行描述**：用户只需写下「这里不好看，感觉太挤了」这类模糊感受，点击按钮会调用当前模型（Harness 或 BYOK），补齐**改哪里、期望结果、保持其他不变**，返回一条 1–3 句、范围可控的需求；该动作不改项目数据，只把文本填回输入框让用户确认。演示引擎提供确定性模板兜底（`runRefineRequest`、`refine_request` action）。
3. **勾选范围清晰**：有选择器的批注会把 CSS 选择器与元素描述带给模型；右侧始终显示“已选 N 项可处理意见 / 保留待处理”。迭代提示词新增最小改动条款：只落实清单、默认只改该元素及直接相关交互，不顺手重写未被点名的模块、配色、布局或数据结构，冲突时优先保留更多现有功能。
4. **交付后改动核对**：每次新版本交付后，右侧出现「vX 改动核对」区块，逐一列出本次已实现的需求；如果某项“没改到位”，可一键重新打开并自动勾选，补充说明后再次迭代。符合预期则继续批注下一处，不需要去工作台翻找记录。右侧还有「下一步：继续开发，交付 vN」的空状态引导，明确从批注到「开始开发迭代」的路径。

- **历史版本只读**：查看旧版本时禁用批注与编辑，避免误把旧版本当基线。

### 4.5 工作项与版本管理（体系化）

- 所有后续工作统一进**工作项池**：来源（预览批注 / 就地编辑 / 手动创建 / 自检发现）、类型（修改 / 缺陷 / 新功能）、严重级别、状态（待处理 / 应用中 / 已解决 / 已关闭）、关联目标与解决版本。
- 可编辑、关闭、重新打开（追踪回归）、删除；关闭或重新打开都会写入项目动态。
- 每次迭代生成**不可变新版本**（独立自检报告、变更清单、父版本、类型），失败版本也保留审计并自动退回工作项。
- 版本可只读预览、设为当前版本回退、下载 HTML；自检与事件日志随项目保存。
- 取舍：暂未实现看板拖拽式路线图、多人分配与评论、版本 diff 视图；以可用性和清晰度优先。

### 4.6 自检：静态 + 运行时

- **静态自检（构建时）**：文档结构、viewport、外部依赖、可交互控件数量、事件绑定、持久化调用、父窗口访问、内容完整度（对由 JS 运行时渲染的 SPA 有专门判断，不误报）。
- **运行时自检（浏览器真实加载）**：桥接是否成功、是否捕获脚本错误/未处理 Promise/`console.error`、页面可见文本量、可交互控件数量。结果回传后与服务端静态结果合并计分。
- 自检是工程化的质量门槛，不是正确性证明；最终仍建议沿核心路径验收。

### 4.7 任务与并发

- 构建任务状态、进度与日志持久化在 SQLite 的 `jobs` 表，刷新页面或重启后不会凭空消失；前端轮询进度，服务端进程内执行，包含失败恢复（回退阶段、退回工作项）。
- 同一项目同时只允许一个构建任务；迭代期间冻结工作项编辑，避免并发修改。
- 取舍：当前是**单实例长驻 Node 服务**；若部署到 Vercel 等 Serverless 平台，需要把进程内任务执行替换为队列 + Worker（如 Inngest / QStash / BullMQ），并把 SQLite 迁到持久卷或 Turso/Postgres。

### 4.8 安全边界

- 生成应用预览运行在无 `allow-same-origin` 的 `sandbox` iframe 中，并带严格 CSP：脚本/样式仅内联，禁止外部连接、嵌套框架与表单提交到外部；数据通过消息桥传递。
- 生成的应用不能访问父页面存储或 Cookie。用户输入的标签/标题等在展示时转义；API 对长度、操作类型与选择器做校验。
- Demo 无登录，适合本地/内部演示；公网部署建议加访问口令或前置 SSO（见部署说明）。

### 4.9 在线体验：随机演示子域名 + 阿里云 DNS 自动解析（新增）

公网体验入口已从预览工具栏移到 **「项目工作台 → 公网发布」**（操作弹窗不变）：未发布时打开「发布到线上」弹窗；发布后可管理凭证、检查解析、查看地址或关闭公网访问。预览工具栏腾出的空间用于全屏与修改面板。

**发布流程**

1. 在弹窗第 2 步填写阿里云 **AccessKey ID / AccessKey Secret**，点击「保存并验证」。服务端会先用只读的 `DescribeDomainRecords` 验证 Key 对该域名的权限，通过后才把 Secret 加密保存（复用与 AI Key 相同的 AES-256-GCM）；接口只返回掩码。需要 RAM 用户具备 `AliyunDNSFullAccess` 权限。
2. 点「生成随机地址并发布」。形所为项目生成 10 位随机字符串 `slug`，地址为 `http://<slug>-demo.ihaveagoodidea.vip:3000/`（由 `MORPH_PUBLIC_SCHEME` / `MORPH_PUBLIC_PORT` 控制），然后向阿里云 DNS（`alidns.aliyuncs.com`，2015-01-09 RPC，HMAC-SHA1 签名）执行 **幂等的 CNAME upsert**：
   - 精确查询 `RR=<slug>-demo` 的 CNAME 记录；
   - 不存在 → `AddDomainRecord`；目标值变了 → `UpdateDomainRecord`；一致 → 不重复添加；
   - 记录 ID、目标、状态、最后错误保存在 SQLite `publications` 表（`project_id` 唯一，删除项目会级联清理）。
3. DNS 记录写入后即显示在线地址；DNS 生效通常需几分钟，可点「检查解析」通过 Node DNS 查询确认。记录为 `CNAME <slug>-demo → xingsuo.ihaveagoodidea.vip`。
4. **发布后始终自动跟随项目当前版本**：迭代交付 v3 后，线上地址直接是 v3，无需重新发布；旧版本仍可在工作台回退。
5. 「关闭公网访问」会调用 `DeleteDomainRecord` 删除解析并移除发布记录；未发布或已关闭的地址访问会得到 404 引导页。

**访问路由与数据**

- `src/proxy.ts`（Next.js 16 的 Proxy，原 middleware）只匹配根路径：当 Host 属于 `<...>-demo.ihaveagoodidea.vip` 时，重写到 `/api/public-site`；`xingsuo.ihaveagoodidea.vip` 正常进入形所工作台，两个 Host 共用一个 Next 服务。
- 公共页面直接返回当前 revision 的完整 HTML，并用 `injectPreviewRuntime` 在顶层水合项目的最近数据快照；访客本地 `localStorage` 的修改保存在**访客自己的浏览器**，不会写回项目数据，也不会互相影响。这是“在线试玩”的取舍；需要多人共享数据的线上产品应生成真实后端（见路线）。
- 未发布 / 已关闭 / 版本不存在返回统一中文 404 页面；公共页面带 `noindex, nofollow, noarchive`、`no-store`、`nosniff`、`no-referrer` 响应头。随机 slug 有 40 位不确定性，但不是身份认证——不要把敏感数据放进要发布的生成应用。
- 平台域名（`xingsuo.ihaveagoodidea.vip`）需要你先在阿里云解析到形所部署的服务器；**本机 localhost 无法被公网访问**。本机验收可用 `curl -H "Host: <slug>-demo.ihaveagoodidea.vip" http://127.0.0.1:3000/` 或 `/api/public-site?host=...` 验证路由（均已通过）。

**配置项**

| 配置 | 默认 | 说明 |
| --- | --- | --- |
| `MORPH_PUBLIC_BASE_DOMAIN` | `ihaveagoodidea.vip` | 生成演示子域名的主域名 |
| `MORPH_PLATFORM_HOST` | `xingsuo.ihaveagoodidea.vip` | 形所自身访问域名（404 页、默认 CNAME 目标） |
| `MORPH_PUBLIC_CNAME_TARGET` | 同平台域名 | 项目 CNAME 指向的目标；可换成你的 CDN/Edge 主机 |
| `MORPH_PUBLIC_SCHEME` | `https` | 展示用协议；当前服务器按用户要求设为 `http` |
| `MORPH_PUBLIC_PORT` | 无 | 公开 URL 的端口；当前服务器为 `3000`（URL 会带 `:3000`） |
| `ALIYUN_ACCESS_KEY_ID` / `ALIYUN_ACCESS_KEY_SECRET` | 无 | 可选环境变量；设置弹窗保存的加密凭证优先。环境变量不建议提交进 Git |
| `ALIYUN_DNS_ENDPOINT` | `https://alidns.aliyuncs.com/` | 仅用于本地 Mock 测试覆盖 endpoint |

> **当前验证状态**：已用本地模拟阿里云 RPC 服务端到端验证签名、权限校验、首次 `AddDomainRecord`、幂等重复发布、目标变化 `UpdateDomainRecord`、删除记录以及 Host 重写访问；真实阿里云 AccessKey 已配置，平台与随机演示子域名的解析记录已创建，并已部署到服务器。但该域名当前的 HTTP 请求被阿里云 **ICP 备案系统** 拦截（403），域名地址需完成备案或迁境外后才可用；现阶段用 `http://39.105.171.155:3000` 访问平台，并用 `/api/public-site?host=<slug>-demo.ihaveagoodidea.vip` 验证生成应用。详见 [docs/DEPLOY.md](docs/DEPLOY.md)；截图见 [发布弹窗](docs/screenshots/publish-dialog.png)。

## 5. 界面速览

| 需求：任务拆解、必要条件、澄清与进度 | 需求清单与专家评审：逐条辩证、可改可增删 |
| --- | --- |
| ![需求](docs/screenshots/discover.png) | ![需求清单与专家评审](docs/screenshots/requirements-review.png) |
| **原型：色调、布局与前端体验** | **交付预览：全屏实操、批注与文字调整** |
| ![原型](docs/screenshots/prototype-editable.png) | ![交付预览](docs/screenshots/fullscreen-clean.png) |

| 交付预览：真实可操作、数据自动保存 | 批注：点选元素、编号定位、右侧管理 |
| --- | --- |
| ![交付预览](docs/screenshots/showcase.png) | ![批注](docs/screenshots/annotated.png) |

| 迭代后：修改真实生效、历史数据保留 | 项目工作台：工作项、版本、质量与动态 |
| --- | --- |
| ![迭代后](docs/screenshots/after-iteration.png) | ![工作台](docs/screenshots/workbench.png) |

更多截图见 [docs/screenshots](docs/screenshots)：包括 [构建现场](docs/screenshots/build.png)、[就地编辑](docs/screenshots/inline-editing.png)、[示例：习惯打卡应用](docs/screenshots/example-habit.png)、[真实 Harness AI 生成的阅读应用](docs/screenshots/example-harness-reading.png) 等。

## 6. 示例项目与 Demo 引擎覆盖

首次启动自动种入 3 个完整示例（可删除）：

1. **半页书房**（阅读管理）：温暖手作风，卡片书架、进度/评分/书摘、年度目标、随机选书、详情抽屉、新增/编辑/删除、JSON 导出、归档恢复。
2. **巷口咖啡**（预约系统）：清透自然风，咖啡店定制服务、未来 7 天日期与可约时段、时长冲突校验、顾客预约、经营者日程、完成/改期/取消、搜索、今日营收统计、服务管理、导出。
3. **小满账本**（个人记账）：极简理性风，收入/支出记账、分类、月度统计、环形占比与每日趋势图、分类预算实时可改、流水筛选/删除、储蓄目标、导出。

演示引擎回归测试还覆盖了：任务看板、客户 CRM、库存预警、习惯打卡、小店点单、灵感笔记（含暗色主题）。所有 9 类应用的脚本语法与核心交互都经过真实 Chrome 驱动验证（`pnpm test:engines`）。

## 7. 测试与验证

```bash
pnpm typecheck      # TypeScript 严格检查
pnpm test:engines   # 9 类生成应用的语法 + 真实交互 + 刷新持久化（独立本地服务，无需启动站点）
pnpm build && pnpm start   # 另开终端启动站点后：
# 在 glibc < 2.28 的老系统（如本项目的 CentOS 7 服务器）上使用：pnpm build:webpack
pnpm test:e2e       # 从首页到 v4 迭代、历史预览、质量页的 27 项端到端断言
pnpm test:provider  # 真实 Provider 调用链（本地 OpenAI 兼容 Mock），结束后恢复原 AI 引擎
pnpm test:harness   # 共用 Harness AI 桥接冒烟：切换→健康检查→让共享模型回复（需 Harness 正在运行）
pnpm test:dns       # 阿里云 DNS RPC 签名 / CNAME 创建、幂等与更新的本地 Mock 测试（无需联网或真实 Key）
```

- `tests/e2e.mjs` 通过浏览器真实鼠标坐标操作缩放后的预览 iframe，覆盖：新建需求→澄清→方案→AI 调整→确认→构建→应用内新建真实任务→刷新持久化→就地编辑→两处批注→迭代→工作台新增功能→发布 v4→验证功能真实解锁→版本历史→历史只读预览→回到当前版本→质量页；结束后自动删除测试项目。
- `pnpm test:engines` 当前最新执行结果：**9/9 应用通过，全部检查项通过**（任务、CRM、库存、预约、记账、习惯、点单、阅读、笔记）。
- `pnpm test:e2e` 最新执行结果：**27/27 断言通过**，无页面级运行时错误。
- `pnpm test:e2e` 已覆盖新的需求/原型分工：需求页 7 项功能需求与 5 项首版（含专家评审自动生成）→ 原型页 AI 视觉调整 → 需求页联动检查 → 构建 → 交付预览全流程。另用临时数据库验证了交付后修改需求/设计 → 重新生成新版本 → 新样式与归档功能真实生效，旧版本保留。
- 引导式微调已实测：快捷模板一键填入；真实 Harness 在 0.6 秒内把「这里不好看，感觉太挤了」整理为包含具体标题、选择器与保持其他不变约束的可执行需求；`refine_request` 在演示引擎下也有确定性回退。
- `pnpm test:provider` 最新执行结果：真实 Provider 流程通过（发现→沟通→方案→调整→构建→数据水合→就地编辑→模型改版），结束后自动恢复原 AI 引擎并删除测试项目。
- `pnpm test:harness` 最新执行结果：通过本机回环桥接到 `deepseek-account/deepseek-flash` 并得到真实回复；此外已手工/脚本验证真实共享模型完成发现、方案、修订与 72 KB 整站生成（见 3.1）。
- `pnpm test:dns`：Aliyun RPC 签名、首次创建、重复发布幂等、目标值变化更新均通过；Mock 集成测试已验证保存凭证、发布、Host 路由访问和关闭公网访问（真实阿里云账号和公网 DNS 待填 Key & 部署后验证）。
- 回归修复：`features.id` 是全局主键，之前同一领域的两个项目（如示例「半页书房」与自建阅读项目）会生成相同 ID 触发 `UNIQUE constraint failed`。现在 `makeFeatures` 始终分配唯一 ID，`replaceFeatures` 写入前也会检测/重建冲突 ID（`src/lib/ai/archetypes.ts`、`src/lib/store.ts`）。

> 说明：`playwright-core` 默认使用本机 Google Chrome（macOS 路径）；其他环境请设置 `CHROME_PATH`。

## 8. 项目结构

```text
src/
  app/
    page.tsx                       首页 / 项目列表 / 灵感模板
    projects/[id]/page.tsx         项目工作区
    api/
      projects/                    列表、创建（自动发现与提问）
      projects/[id]/               项目状态、重命名、删除
      projects/[id]/actions/       全部领域动作（回答、方案、确认、构建、工作项、迭代、就地编辑、版本切换、数据、自检）
      projects/[id]/preview/       预览 HTML（注入运行时 + 状态水合 + CSP）
      revisions/[id]/              版本元数据 / 下载完整 HTML
      jobs/[id]/                   构建任务进度与日志
      settings/                    AI 引擎设置（加密保存、测试连接）
      publications/                公网发布：保存/验证阿里云凭证、发布、检查解析、关闭公网访问
      public-site/                 按 Host 返回已发布项目的在线体验页面
  proxy.ts                       Next 16 Proxy：<随机字符串>-demo.<域名> 的 Host 路由到公共页面
  components/
    SettingsDialog.tsx              AI 引擎切换与透明说明
    PublishDialog.tsx              在线体验地址、阿里云 DNS 凭证配置、解析检查与下线
    project/
      ProjectWorkspace.tsx          工作区编排、任务轮询、视图切换
      ProjectRail.tsx               阶段导航与项目信息
      DiscoverView.tsx              需求页：必要条件、问答、沟通 + 嵌入功能需求编辑
      RequirementsEditor.tsx        完整功能需求清单：增删改优先级/文字/首版开关 + 专家评审
      PrototypeView.tsx             原型页：线框、色板/字体/布局编辑、AI 调整、重新生成
      BlueprintView.tsx             （旧原型页面，保留文件，不再挂载）
      PrototypeCanvas.tsx           线框原型渲染器
      BuildView.tsx                 构建进度、流水线、终端日志、失败恢复
      ShowcaseView.tsx              全屏预览、批注、文字调整、源码、自检、迭代
      WorkbenchView.tsx             工作项池、版本历史、质量、项目动态
  lib/
    db.ts / store.ts                SQLite 表结构与数据访问
    jobs.ts                         构建编排、就地编辑、版本与工作项状态机
    runtime.ts                      预览运行时桥（存储兼容/选点/编辑/引脚/自检）
    qa.ts                           静态自检与运行时报告合并
    seed.ts                         首次启动示例项目
    publication.ts                  随机子域名、publications 存储与 URL 规则
    aliyun-dns.ts                   阿里云 DNS RPC 签名、幂等 CNAME upsert、DNS 生效检查
    ai/
      config.ts / providers.ts      AI 引擎配置、BYOK 加密与模型调用
      harness.ts                    共享 Harness AI 的本机桥接客户端
      prompts.ts / index.ts         提示词、JSON/HTML 抽取校验与任务编排
      archetypes.ts / themes.ts     演示引擎的领域知识、功能目录、风格主题
      demo-plan.ts / demo-html.ts   演示引擎：拆解、方案、调整、原型→HTML
      demo-patch.ts                 演示引擎：自然语言批注→确定性 DOM/CSS 补丁
      engines/                      自包含生成应用模板（Studio/Booking/Finance/Habit/Shop）
tests/
  e2e.mjs                          完整产品端到端验收
  engine-interactions.ts           9 类生成应用交互回归
  mock-ai-server.mjs               本地 OpenAI 兼容 Mock
  real-provider-flow.mjs / run-provider-test.mjs
  harness-smoke.mjs                共用 Harness AI 连接冒烟
  aliyun-dns-mock.ts               阿里云 DNS 签名与 CNAME 更新 Mock 测试
  mock-aliyun-dns.mjs              集成测试用本地阿里云 DNS RPC Mock
harness-bridge/                    DSH Host-only 插件：本机共享桥（index.js、cordis.patch.yml、图标/元数据/说明）
docs/
  SUBMISSION.md                    笔试文档可填写内容、演示脚本与交付说明
  screenshots/                     产品截图
data/                              SQLite 数据库、密钥文件（gitignore）
```

核心数据表：`projects`、`questions`、`features`、`revisions`、`work_items`、`jobs`、`messages`、`app_states`、`events`、`settings`、`publications`。迁移在 [src/lib/db.ts](src/lib/db.ts) 启动时自动执行。

生产部署的服务器布局、systemd/Caddy、域名与安全组排查见 [docs/DEPLOY.md](docs/DEPLOY.md)。

## 9. 部署到公网（给出 Demo 链接）

推荐使用**带持久磁盘的长驻 Node 主机**：Railway、Render、Fly.io、自建 Docker/VPS 均可；不建议直接放 Vercel Serverless（原因见 4.7）。

```bash
# 示例：任意支持 Node 24 与持久卷的平台
pnpm install --frozen-lockfile
pnpm build
PORT=3000 DATABASE_PATH=/data/morph.db APP_SECRET=<随机长字符串> pnpm start
```

仓库提供了 [Dockerfile](Dockerfile) 与 [.dockerignore](.dockerignore)。要点：

1. 必须挂载 `/data` 持久卷，设置 `DATABASE_PATH=/data/morph.db` 与固定的 `APP_SECRET`（否则容器重建后项目、加密密钥与生成应用数据都会丢失/无法解密）。
2. 暴露 3000 端口并配置 HTTPS 反向代理；设置 `PORT`。
3. 公网 Demo 建议在前置网关加 HTTP Basic Auth 或访问令牌（当前应用按题目要求无注册/登录）；若需接入真实模型，建议用环境变量而非把 API Key 存在共享实例里。`harness-bridge/` 只适用于能访问你本机 DSH 的场景（在线部署容器通常不可用），公网请用 BYOK 或演示引擎。
4. 把 `xingsuo.ihaveagoodidea.vip` 的 A / AAAA 记录解析到这台服务器（或你在前面的 CDN）；确保 http:// 与 https:// 的 Host 都能到达 Next 服务，并在反向代理中保留原始 `Host`（`proxy_set_header Host $host;`）——公共演示子域名的路由依赖 Host。
5. 打开任一项目的「项目工作台 → 公网发布」→「发布到线上」，填入阿里云 AccessKey 并「保存并验证」→「生成随机地址并发布」。若使用 HTTPS，请为 `*.ihaveagoodidea.vip` 配置泛域名证书（或由 Cloudflare/Railway 等托管自动证书）。
6. 部署完成后把 URL 与仓库地址填入 [docs/SUBMISSION.md](docs/SUBMISSION.md) 的对应位置。

## 10. 已知局限与下一步

- 演示引擎仅覆盖常见产品类型与确定性修改意图；开放生成依赖真实模型，受模型能力、延迟、费用与输出长度影响。
- 单文件生成产物适合中小型工具原型；大型多人协作产品需要真实前端工程脚手架、后端与权限体系。
- 运行时自检能发现加载错误和明显渲染问题，但不能保证所有交互分支正确；需要配合测试与人工验收。
- 无用户系统/多租户、工作项无分配人与评论、版本无代码 diff、无可视化拖拽路线图；这些是后续自然演进方向（路线见 SUBMISSION 文档）。
- 当前构建任务在单实例进程内执行；横向扩展时需改为外部队列与共享存储。

---

**形所 MORPH** — 先把问题问对，再把产品做出来。v1.0

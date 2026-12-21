import type { BlueprintScreen, Feature, Priority, UserFlow } from "../types";
import { newId } from "../utils";

export type ArchetypeKey =
  | "tasks"
  | "crm"
  | "booking"
  | "finance"
  | "habit"
  | "shop"
  | "inventory"
  | "reading"
  | "notes"
  | "generic";

export type EngineKind = "studio" | "booking" | "finance" | "habit" | "shop";
export type StyleKey = "warm" | "minimal" | "fresh" | "bold" | "dark";

export interface StyleOption {
  key: StyleKey;
  value: string;
  label: string;
  short: string;
}

export const STYLE_OPTIONS: StyleOption[] = [
  { key: "warm", value: "温暖手作：米白、陶土橙与柔和圆角", label: "温暖手作", short: "米白 · 陶土橙 · 柔和圆角" },
  { key: "minimal", value: "极简理性：大量留白、墨黑与利落线条", label: "极简理性", short: "留白 · 墨黑 · 利落线条" },
  { key: "fresh", value: "清透自然：鼠尾草绿、米色与呼吸感", label: "清透自然", short: "鼠尾草绿 · 米色 · 呼吸感" },
  { key: "bold", value: "大胆鲜明：高饱和撞色与强视觉节奏", label: "大胆鲜明", short: "高饱和 · 撞色 · 强节奏" },
  { key: "dark", value: "暗色专业：深墨背景与荧光点缀", label: "暗色专业", short: "深墨 · 荧光点缀 · 专业感" },
];

export function styleKeyFromAnswer(answer: string | string[] | null | undefined): StyleKey | null {
  const text = Array.isArray(answer) ? answer.join(" ") : answer ?? "";
  const found = STYLE_OPTIONS.find((s) => text.includes(s.label));
  return found?.key ?? null;
}

export interface FeatureDef {
  key: string;
  title: string;
  description: string;
  priority: Priority;
  acceptance: string[];
  /** Alias used for matching free-form feedback. */
  terms?: string[];
}

export interface ArchetypeSpec {
  key: ArchetypeKey;
  label: string;
  domain: string;
  defaultName: string;
  tagline: string;
  engine: EngineKind;
  keywords: string[];
  accent: string;
  icon: string;
  entity: string;
  entities: string;
  defaultAudience: string;
  audienceOptions: string[];
  dataQuestion: string;
  dataOptions: string[];
  questionFeatures: string[];
  valueProp: string;
  coreFlow: string;
  tasks: { title: string; description: string; output: string }[];
  features: FeatureDef[];
  screens: BlueprintScreen[];
  flows: UserFlow[];
  design: { mood: string; typography: string; layout: string; signature: string };
  dataSummary: string;
}

const f = (key: string, priority: Priority, title: string, description: string, acceptance: string[], terms?: string[]): FeatureDef => ({
  key,
  priority,
  title,
  description,
  acceptance,
  terms,
});

const styleDimension = (s: StyleKey) =>
  ({
    warm: { mood: "温暖手作 · 松弛而有序", typography: "Manrope + 苹方，标题圆润，正文舒展", layout: "卡片式布局，圆角 18px，呼吸感留白", signature: "陶土橙主色与纸感米白背景" },
    minimal: { mood: "极简理性 · 克制而清晰", typography: "Manrope + 苹方，高对比字重层级", layout: "细线分隔、低圆角、信息密度适中", signature: "大留白与墨黑单色体系，仅保留一处强调色" },
    fresh: { mood: "清透自然 · 轻盈有呼吸", typography: "Manrope + 苹方，轻盈字重与宽松行距", layout: "柔和卡片与自然色块，圆角 20px", signature: "鼠尾草绿与燕麦米色的自然配色" },
    bold: { mood: "大胆鲜明 · 有记忆点", typography: "Manrope 特粗标题 + 苹方，强对比排版", layout: "撞色色块、粗描边与紧凑节奏", signature: "高饱和主色与黑色描边卡片" },
    dark: { mood: "暗色专业 · 沉浸而专注", typography: "Manrope + 苹方，荧光点缀标题", layout: "深墨画布、层级清晰的玻璃卡片", signature: "深色界面与高亮强调色" },
  })[s];

export const ARCHETYPES: Record<ArchetypeKey, ArchetypeSpec> = {
  tasks: {
    key: "tasks",
    label: "任务与项目协作",
    domain: "任务管理",
    defaultName: "轻舟任务台",
    tagline: "把今天的事，理成一条清楚的河。",
    engine: "studio",
    keywords: ["任务", "待办", "todo", "to-do", "看板", "kanban", "项目排期", "项目管理", "协作", "清单", "日程", "计划", "sprint", "里程碑", "进度"],
    accent: "#F25C2A",
    icon: "ListTodo",
    entity: "任务",
    entities: "任务",
    defaultAudience: "需要把事项理清楚、推进到完成的执行者",
    audienceOptions: ["个人自用，专注每一天的执行节奏", "3–10 人小团队，共同推进多个项目", "自由职业者，同时管理多个客户项目"],
    dataQuestion: "每一条任务记录，你最关心哪些信息？",
    dataOptions: ["标题、负责人、优先级与截止日期", "在上一项基础上，再加入项目分组与标签", "极简：只保留标题、优先级和截止日期"],
    questionFeatures: ["任务看板与状态流转", "任务的新建、编辑与删除", "搜索、筛选与排序", "今日聚焦与完成率概览"],
    valueProp: "让每一件事的负责人、优先级和进度都一目了然，减少反复同步",
    coreFlow: "新建任务 → 排定优先级与截止日 → 看板拖拽推进 → 完成归档",
    tasks: [
      { title: "界定首版任务模型", description: "把模糊的「想管好事情」收敛为可执行的任务对象：标题、负责人、优先级、截止日与状态。", output: "字段与状态机" },
      { title: "设计看板与推进流程", description: "围绕「待处理 → 进行中 → 已完成」设计拖拽、筛选与今日聚焦，让推进动作不超过一步。", output: "关键交互稿" },
      { title: "搭建数据与界面骨架", description: "以响应式三栏看板和概览卡片承载任务数据，保证在笔记本与移动端都能顺畅使用。", output: "可交互原型" },
      { title: "实现交互与数据持久化", description: "实现任务增删改、拖拽流转、搜索筛选与统计，并让每次改动实时保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "静态检查文档结构、控件与持久化能力，浏览器运行时回归核心路径，再交付预览。", output: "自检报告" },
    ],
    features: [
      f("board", "P0", "任务看板与状态流转", "以「待处理 / 进行中 / 已完成」三列组织任务，支持拖拽与一键流转。", ["拖拽任务到另一列后状态即时更新", "列头计数与概览统计同步变化"]),
      f("crud", "P0", "任务的新建、编辑与删除", "通过弹窗表单快速新建任务，在详情抽屉中编辑或删除。", ["必填标题为空时给出明确提示", "新增、编辑、删除后列表即时刷新"]),
      f("fields", "P0", "优先级、截止日期与负责人", "为任务补充执行上下文，让团队知道先做什么、谁来推进。", ["优先级以清晰色标呈现", "可设置负责人和截止日期"]),
      f("search", "P1", "搜索、筛选与排序", "按关键词、优先级、负责人快速定位任务，并支持筛选条件一键清空。", ["输入关键词后结果实时过滤", "多个筛选条件可叠加"], ["筛选", "查找", "分类"]),
      f("insights", "P1", "今日聚焦与完成率概览", "顶部展示总任务、进行中、已完成与完成率，并高亮临期任务。", ["统计数字由真实任务数据计算", "无数据时显示友好的空状态"], ["统计", "概览", "完成率", "仪表盘"]),
      f("export", "P2", "数据导出为 JSON", "把当前全部任务导出为 JSON 备份，方便迁移或二次处理。", ["点击导出即可下载合法 JSON 文件"], ["导出", "备份", "下载"]),
      f("archive", "P2", "已完成任务一键归档", "将已完成任务从看板移入归档，保持工作区清爽。", ["确认后已完成任务不再出现在看板"], ["归档", "清理"]),
    ],
    screens: [
      {
        id: "board",
        name: "任务看板",
        purpose: "一屏看清所有任务的分布与优先级，拖拽即可推进",
        layout: "board",
        blocks: [
          { type: "sidebar", label: "工作区导航", hint: "看板 · 概览", span: "third" },
          { type: "topbar", label: "搜索 / 筛选 / 新建任务", span: "full" },
          { type: "stats", label: "任务概览", hint: "总数 · 进行中 · 已完成 · 完成率", span: "full" },
          { type: "board", label: "三列任务看板", hint: "待处理 / 进行中 / 已完成 · 可拖拽", span: "full" },
        ],
      },
      {
        id: "detail",
        name: "任务详情",
        purpose: "在不离开看板的情况下查看上下文、调整负责人或优先级",
        layout: "form",
        blocks: [
          { type: "sidebar", label: "任务看板", span: "third" },
          { type: "cards", label: "任务详情抽屉", hint: "标题、描述、负责人、优先级、截止日", span: "full" },
          { type: "form", label: "快速编辑与状态切换", hint: "保存后即时同步看板", span: "half" },
          { type: "list", label: "临期提醒", hint: "未来 3 天内到期的任务", span: "half" },
        ],
      },
    ],
    flows: [{ title: "推进一件事", steps: ["新建任务", "设置优先级与截止日", "在看板中拖拽推进", "完成并沉淀为记录"] }],
    design: { mood: "温暖手作 · 松弛而有序", typography: "Manrope + 苹方，标题圆润，正文舒展", layout: "左侧导航 + 三栏看板，卡片圆角 18px", signature: "陶土橙主色与纸感米白背景" },
    dataSummary: "每条任务包含标题、描述、状态、优先级、负责人、截止日期与创建时间",
  },

  crm: {
    key: "crm",
    label: "客户与销售跟进",
    domain: "客户关系管理",
    defaultName: "澄明客户台",
    tagline: "让每一次跟进，都恰到好处。",
    engine: "studio",
    keywords: ["crm", "客户", "销售", "线索", "商机", "跟进", "成交", "潜客", "管道", "pipeline", "联系人", "私域"],
    accent: "#4F5BD5",
    icon: "Handshake",
    entity: "客户线索",
    entities: "客户线索",
    defaultAudience: "需要持续跟进线索、推动成交的销售或业务负责人",
    audienceOptions: ["个人销售，管理自己的线索与跟进节奏", "小型销售团队，共享客户管道", "创始人 / 业务负责人，亲自跟进重点客户"],
    dataQuestion: "每条客户线索，必须记录哪些关键信息？",
    dataOptions: ["联系人、公司、阶段与预计金额", "在上一项基础上，再加入下次跟进日期与备注", "极简：客户姓名、阶段和预计金额"],
    questionFeatures: ["销售漏斗看板", "客户线索的新建、编辑与删除", "管道金额与转化概览", "按关键词 / 负责人快速筛选"],
    valueProp: "把线索、金额与下一步跟进放在同一条管道里，让成交过程可预测",
    coreFlow: "录入线索 → 分配负责人 → 沿管道推进阶段 → 成交归档",
    tasks: [
      { title: "定义销售管道阶段", description: "把客户跟进拆成「新线索 → 初次沟通 → 方案报价 → 已成交」等清晰阶段，并约定推进标准。", output: "阶段定义" },
      { title: "梳理客户与跟进字段", description: "确定联系人、公司、预计金额、负责人和下次跟进日期等关键字段，让每次沟通有上下文。", output: "客户模型" },
      { title: "设计管道看板与详情视图", description: "用一屏展示各阶段线索分布、管道总额与临期跟进提醒，降低漏跟概率。", output: "原型与交互稿" },
      { title: "实现客户管道与数据持久化", description: "实现线索增删改、拖拽推进阶段、搜索筛选与金额统计，改动即时保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "检查核心控件、数据桥接与运行时报错，完成首版交付。", output: "自检报告" },
    ],
    features: [
      f("board", "P0", "销售漏斗看板", "以阶段列组织客户线索，支持拖拽推进成交阶段。", ["线索可在各销售阶段间拖拽移动", "阶段列头实时统计数量与金额"]),
      f("crud", "P0", "客户线索的新建、编辑与删除", "录入客户与商机信息，在详情抽屉内持续更新。", ["可创建、编辑、删除线索", "表单校验客户名称与预计金额"]),
      f("fields", "P0", "联系人、预计金额与下次跟进", "记录联系人、公司、预计金额和负责人，并高亮需要跟进的客户。", ["金额以本地化货币格式展示", "可设置下次跟进日期与备注"]),
      f("search", "P1", "按关键词 / 负责人快速筛选", "通过客户、公司或负责人定位线索，保持专注。", ["关键词与负责人筛选可叠加", "一键清空筛选条件"], ["筛选", "查找"]),
      f("insights", "P1", "管道金额与转化概览", "汇总管道总金额、预计成交与各阶段分布，辅助判断优先级。", ["统计随线索阶段变化实时更新", "显示加权成交金额"], ["统计", "概览", "仪表盘", "转化率"]),
      f("export", "P2", "客户数据导出为 JSON", "导出全部客户线索及阶段信息用于备份。", ["导出的 JSON 包含完整客户字段"], ["导出", "备份", "下载"]),
      f("archive", "P2", "已成交客户归档", "将已成交客户移出活跃管道，保留历史记录。", ["归档后不再占用看板列"], ["归档"]),
    ],
    screens: [
      {
        id: "pipeline",
        name: "销售管道",
        purpose: "按阶段总览客户线索，聚焦高价值商机与临期跟进",
        layout: "board",
        blocks: [
          { type: "sidebar", label: "客户工作台导航", span: "third" },
          { type: "topbar", label: "搜索客户 / 负责人筛选 / 新建线索", span: "full" },
          { type: "stats", label: "管道概览", hint: "线索总数 · 管道金额 · 预计成交 · 临期跟进", span: "full" },
          { type: "board", label: "销售阶段看板", hint: "新线索 / 初次沟通 / 方案报价 / 已成交", span: "full" },
        ],
      },
      {
        id: "followup",
        name: "跟进详情",
        purpose: "查看客户上下文，记录下次跟进计划",
        layout: "form",
        blocks: [
          { type: "sidebar", label: "销售管道", span: "third" },
          { type: "cards", label: "客户资料卡", hint: "联系人 · 公司 · 金额 · 阶段", span: "full" },
          { type: "form", label: "跟进记录与下次跟进日", hint: "保存后同步到管道", span: "half" },
          { type: "list", label: "待跟进提醒", hint: "今天与已逾期的客户", span: "half" },
        ],
      },
    ],
    flows: [{ title: "从线索到成交", steps: ["录入客户线索", "拖拽推进销售阶段", "记录下次跟进", "成交并归档"] }],
    design: { mood: "沉稳专业 · 清晰高效", typography: "Manrope + 苹方，数字采用等宽字重强调", layout: "深色侧栏 + 浅色管道看板，信息层级分明", signature: "靛蓝主色与醒目的金额数字排版" },
    dataSummary: "每条线索包含客户名称、联系人、公司、销售阶段、预计金额、负责人、下次跟进日期与备注",
  },

  booking: {
    key: "booking",
    label: "预约与时段管理",
    domain: "预约排期",
    defaultName: "时序预约",
    tagline: "把时间，留给真正重要的人。",
    engine: "booking",
    keywords: ["预约", "预订", "排班", "约课", "订场", "档期", "挂号", "私教", "美甲", "理发", "沙龙", "时段", "到店", "咨询室", "试听"],
    accent: "#1E6B52",
    icon: "CalendarClock",
    entity: "预约单",
    entities: "预约单",
    defaultAudience: "靠时段提供服务、需要把日程安排清楚的经营者",
    audienceOptions: ["独立工作室 / 手艺人，自己管理预约", "小型门店，2–6 位服务人员共享日程", "课程或咨询顾问，按时间段接待客户"],
    dataQuestion: "每一条预约单，需要记录哪些信息？",
    dataOptions: ["服务项目、日期时段、顾客姓名与联系方式", "在上一项基础上，再加入备注与预约来源", "极简：服务项目、时段和顾客称呼"],
    questionFeatures: ["服务项目展示与选择", "可预约时段选择与冲突校验", "预约单的新建、改期与取消", "按日期查看预约日程"],
    valueProp: "让顾客快速选到合适的服务与时段，同时帮经营者避免撞单、漏单",
    coreFlow: "选择服务 → 选择日期与可约时段 → 填写顾客信息 → 确认预约 → 到店完成",
    tasks: [
      { title: "梳理服务项目与可约规则", description: "明确每个服务的时长与价格，以及每日营业时段，作为可预约时段的计算依据。", output: "服务与时段规则" },
      { title: "设计顾客预约路径", description: "以「服务 → 日期 → 时段 → 信息确认」四步降低决策成本，并即时校验时间冲突。", output: "预约流程稿" },
      { title: "设计经营者日程视图", description: "按日期查看全部预约，支持确认、完成与取消，让店内一日安排一目了然。", output: "日程原型" },
      { title: "实现预约引擎与数据持久化", description: "实现时段生成、冲突校验、预约单增改与状态流转，全部数据持久保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "重点回归重复预约、取消后释放时段等路径，并产出运行自检报告。", output: "自检报告" },
    ],
    features: [
      f("services", "P0", "服务项目展示与选择", "以卡片呈现服务名称、时长、价格与一句说明，点击即可进入预约。", ["服务卡片完整展示价格与时长", "选择服务后自动带入预约单"]),
      f("slots", "P0", "可预约时段选择与冲突校验", "根据服务时长生成时段，已被占用的时段自动禁用，避免撞单。", ["已被预约的时段不可重复选择", "取消预约后该时段重新可约"]),
      f("crud", "P0", "预约单的新建、改期与取消", "填写顾客信息完成预约，在日程中可编辑、改期或取消。", ["必填信息缺失时阻止提交", "改期与取消后日程即时更新"]),
      f("agenda", "P0", "按日期查看预约日程", "按日期汇总预约单，显示时间、顾客、服务与状态。", ["切换日期可查看对应预约", "无预约时展示清晰空状态"]),
      f("insights", "P1", "今日预约与营收概览", "统计今日预约数、待到店、已完成与预计营收。", ["统计由真实预约数据计算", "完成后计入预计营收"], ["统计", "概览", "仪表盘", "看板"]),
      f("search", "P1", "按顾客或服务检索预约", "输入顾客称呼、手机号或服务名称快速定位预约单。", ["搜索实时筛选预约列表", "可清空关键词恢复全部"], ["筛选", "查找"]),
      f("service_manage", "P2", "服务项目快捷管理", "随时新增服务项目、调整价格与时长，预约页即时生效。", ["可新增服务项目并持久化", "新服务立即可被预约"], ["新增服务", "管理服务"]),
      f("export", "P2", "预约数据导出为 JSON", "一键导出服务与预约单数据用于备份。", ["导出内容包含服务与预约单"], ["导出", "备份", "下载"]),
    ],
    screens: [
      {
        id: "book",
        name: "顾客预约页",
        purpose: "像一张精致的预约卡：选服务、选时间、留下称呼，三步完成",
        layout: "booking",
        blocks: [
          { type: "sidebar", label: "品牌与导航", hint: "预约 · 我的预约", span: "third" },
          { type: "hero", label: "今日可约提示", hint: "营业时间 · 可约时段数", span: "full" },
          { type: "cards", label: "选择服务", hint: "服务卡片 · 时长 · 价格", span: "full" },
          { type: "calendar", label: "选择日期与时段", hint: "未来 7 天 · 已约时段禁用", span: "half" },
          { type: "form", label: "确认预约信息", hint: "称呼 · 手机 · 备注", span: "half" },
        ],
      },
      {
        id: "agenda",
        name: "预约日程",
        purpose: "经营者视角查看一天的安排，处理到店、改期与取消",
        layout: "list",
        blocks: [
          { type: "sidebar", label: "工作台导航", span: "third" },
          { type: "stats", label: "今日概览", hint: "今日预约 · 待到店 · 已完成 · 预计营收", span: "full" },
          { type: "list", label: "预约日程列表", hint: "按时间排序 · 状态操作", span: "full" },
        ],
      },
    ],
    flows: [{ title: "完成一次到店预约", steps: ["挑选服务项目", "选择日期与可约时段", "填写称呼与联系方式", "到店完成或提前取消"] }],
    design: { mood: "自然沉静 · 有秩序的美感", typography: "Manrope + 苹方，衬线点缀标题", layout: "墨绿侧栏与燕麦色画布，双栏预约卡片", signature: "墨绿主色、暖金色点缀与时间刻度" },
    dataSummary: "每个服务包含名称、时长、价格与简介；每条预约包含服务、日期、时段、顾客称呼、联系方式、备注与状态",
  },

  finance: {
    key: "finance",
    label: "个人记账与预算",
    domain: "财务管理",
    defaultName: "小满账本",
    tagline: "每一笔，都算数。",
    engine: "finance",
    keywords: ["记账", "账本", "预算", "开支", "支出", "收入", "报销", "财务", "花销", "存钱", "储蓄", "消费", "账单", "ledger"],
    accent: "#D99A1B",
    icon: "Wallet",
    entity: "账目",
    entities: "账目",
    defaultAudience: "想看清钱花在哪里、建立预算意识的个人或小家庭",
    audienceOptions: ["个人日常记账，控制每月开销", "情侣 / 家庭共同记账，了解家庭支出", "自由职业者，区分个人与工作开支"],
    dataQuestion: "每一笔收支，你希望记录到什么程度？",
    dataOptions: ["金额、分类、日期与备注", "在上一项基础上，再加入支付方式与预算归属", "极简：只记金额、分类和日期"],
    questionFeatures: ["快速记录收入与支出", "按时间倒序的流水明细", "月度收支与结余总览", "分类预算与进度提醒"],
    valueProp: "用几秒钟记下一笔，用一张清楚的月度视图看清钱去了哪里、还能花多少",
    coreFlow: "记一笔 → 选择分类 → 查看月度结构与预算进度 → 调整消费",
    tasks: [
      { title: "定义收支与分类模型", description: "确定金额、收支类型、分类、日期、备注等字段，以及常用分类集合。", output: "记账数据模型" },
      { title: "设计极速记账流程", description: "让「记一笔」在弹窗内完成，减少输入步骤，并提供自然的分类反馈。", output: "记账交互稿" },
      { title: "设计月度财务概览", description: "用结余卡片、分类占比和每日趋势图展示当月财务状况，叠加预算进度。", output: "仪表盘原型" },
      { title: "实现账本、图表与持久化", description: "实现账目增删改、月份筛选、汇总统计与 SVG 图表，数据全部落盘保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "校验金额边界、收支统计口径与删除流程，输出自检报告。", output: "自检报告" },
    ],
    features: [
      f("add_tx", "P0", "快速记录收入与支出", "在弹窗中快速录入金额、分类、日期与备注，支持支出与收入切换。", ["金额必须为大于 0 的数字", "保存后当月结余即时更新"]),
      f("tx_list", "P0", "按时间倒序的流水明细", "按日期分组展示账目，支持删除误记的账目。", ["流水按日期倒序排列", "删除后统计与图表同步更新"]),
      f("categories", "P0", "收支分类与备注", "内置餐饮、交通、购物、居家等常用分类，支持添加备注。", ["支出与收入使用不同分类集", "备注随账目保存"]),
      f("summary", "P0", "月度收支与结余总览", "展示本月收入、支出与结余，并可与上月快速对比。", ["汇总仅统计所选月份账目", "切换月份时统计同步变化"]),
      f("budget", "P1", "分类预算与进度提醒", "为餐饮、购物等分类设置月度预算，超支时高亮提示。", ["可设置并持久化分类预算", "预算使用率与剩余额度实时更新"], ["预算", "超支", "提醒"]),
      f("chart", "P1", "趋势与分类占比可视化", "用 SVG 环形图与柱状趋势图呈现支出结构。", ["无第三方图表库即可渲染", "无数据时显示占位说明"], ["图表", "可视化", "占比", "趋势"]),
      f("search", "P1", "按月份、分类与关键词筛选", "通过月份切换、分类筛选和备注搜索定位账目。", ["月份、分类与关键词可组合过滤"], ["筛选", "查找", "搜索"]),
      f("export", "P2", "账单导出为 JSON", "把全部账目导出为 JSON 备份文件。", ["导出的 JSON 包含全部账目字段"], ["导出", "备份", "下载"]),
      f("goal", "P2", "月度储蓄目标", "设置每月储蓄目标，实时展示结余与目标的差距。", ["目标金额可持久化并在概览中展示"], ["储蓄", "存钱目标"]),
    ],
    screens: [
      {
        id: "overview",
        name: "账本概览",
        purpose: "看清本月结余、支出结构与预算使用情况",
        layout: "dashboard",
        blocks: [
          { type: "sidebar", label: "账本导航", hint: "概览 · 流水 · 预算", span: "third" },
          { type: "topbar", label: "月份切换 / 记一笔", span: "full" },
          { type: "stats", label: "本月收支", hint: "收入 · 支出 · 结余 · 较上月", span: "full" },
          { type: "chart", label: "支出结构环形图", span: "half" },
          { type: "budget", label: "分类预算进度", hint: "已用 / 预算 · 超支提醒", span: "half" },
          { type: "chart", label: "每日支出趋势", hint: "柱状趋势 · 按日聚合", span: "full" },
        ],
      },
      {
        id: "ledger",
        name: "流水明细",
        purpose: "查找、核对和删除每一笔记录",
        layout: "list",
        blocks: [
          { type: "sidebar", label: "账本导航", span: "third" },
          { type: "topbar", label: "月份 / 分类筛选 / 搜索", span: "full" },
          { type: "list", label: "按日分组的账目流水", hint: "分类图标 · 金额 · 备注 · 删除", span: "full" },
        ],
      },
    ],
    flows: [{ title: "记一笔并复盘", steps: ["点击记一笔", "选择支出/收入与分类", "填写金额保存", "在概览中查看结构与预算"] }],
    design: { mood: "克制温暖 · 理性中带一点温度", typography: "Manrope 等宽数字 + 苹方，金额为视觉主角", layout: "深墨蓝侧栏 + 暖白卡片仪表盘，数据分栏清晰", signature: "琥珀金强调色与深墨蓝的高对比组合" },
    dataSummary: "每条账目包含收支类型、金额、分类、日期、备注；预算与储蓄目标单独持久化",
  },

  habit: {
    key: "habit",
    label: "习惯养成与每日打卡",
    domain: "习惯管理",
    defaultName: "日日新",
    tagline: "小小的坚持，会回声。",
    engine: "habit",
    keywords: ["习惯", "打卡", "健身", "运动", "跑步", "喝水", "早睡", "早起", "戒糖", "冥想", "背单词", "自律", "坚持", "每日"],
    accent: "#D95D39",
    icon: "Sprout",
    entity: "习惯",
    entities: "习惯",
    defaultAudience: "希望用轻量打卡建立稳定日常、看见自己坚持的人",
    audienceOptions: ["个人自用，培养 3–6 个核心习惯", "和伴侣 / 朋友一起互相监督打卡", "学生或职场人，管理学习与健康习惯"],
    dataQuestion: "每个习惯需要记录哪些信息？",
    dataOptions: ["习惯名称、频率、颜色与鼓励语", "在上一项基础上，再加入每日心得备注", "极简：习惯名称和每日打卡"],
    questionFeatures: ["习惯的创建、编辑与归档", "每日一键打卡与撤销", "本周打卡矩阵总览", "连续打卡与坚持统计"],
    valueProp: "用一键打卡与可视化坚持记录，把「想做」变成每天都在发生的小事",
    coreFlow: "创建习惯 → 每天点一下打卡 → 查看本周矩阵与连续天数 → 在微小正反馈中坚持",
    tasks: [
      { title: "确定习惯与打卡模型", description: "明确习惯名称、频率、颜色与鼓励语，以及按日期记录的打卡数据。", output: "习惯数据模型" },
      { title: "设计零阻力打卡体验", description: "让每天打卡只需一次点击，可撤销，并用即时反馈强化成就感。", output: "打卡交互稿" },
      { title: "设计坚持感可视化", description: "通过本周打卡矩阵、连续天数、完成率与热力图，让坚持被看见。", output: "成长视图原型" },
      { title: "实现打卡、统计与持久化", description: "实现习惯增删改、按日打卡、撤销、热力图与统计，全部记录实时保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "回归跨日打卡、撤销与连续天数计算，输出自检报告。", output: "自检报告" },
    ],
    features: [
      f("habits", "P0", "习惯的创建、编辑与归档", "创建最多不限数量的习惯，设置颜色与鼓励语，可随时编辑或归档。", ["可新增、编辑、归档习惯", "归档后不再出现在今日打卡区"]),
      f("checkin", "P0", "每日一键打卡与撤销", "点击今日圆圈即可打卡，再次点击可撤销，状态即时保存。", ["点击后显示已完成动效与文案", "撤销后统计同步更新"]),
      f("week", "P0", "本周打卡矩阵总览", "用矩阵展示每个习惯周一到周日的完成情况，支持切换周。", ["按习惯与日期呈现打卡状态", "可查看上一周 / 下一周"]),
      f("streak", "P1", "连续打卡与坚持统计", "计算当前连续天数、历史最佳与总体完成率，给予正反馈。", ["连续天数根据真实打卡记录计算", "总览卡显示整体完成率"], ["统计", "概览", "仪表盘", "完成率"]),
      f("heatmap", "P1", "月度打卡热力图", "以日历热力图展示最近月份的坚持密度，让进步看得见。", ["热力深浅对应当日完成习惯数"], ["热力图", "日历", "月度"]),
      f("report", "P1", "本周复盘卡片", "自动生成一段本周复盘文案，可一键复制分享。", ["周报内容来自真实打卡数据", "点击复制给出成功反馈"], ["复盘", "总结", "分享", "周报"]),
      f("export", "P2", "打卡记录导出为 JSON", "导出习惯与全部打卡记录，便于长期备份。", ["导出 JSON 包含习惯与打卡历史"], ["导出", "备份", "下载"]),
      f("quote", "P2", "每日一句鼓励", "首页展示每日鼓励语，为打卡增添一点仪式感。", ["鼓励语按日期稳定展示"], ["鼓励", "文案", "提醒"]),
    ],
    screens: [
      {
        id: "today",
        name: "今日打卡",
        purpose: "打开就能看到今天要做什么，一键完成打卡",
        layout: "cards",
        blocks: [
          { type: "sidebar", label: "日日新导航", hint: "今天 · 热力 · 复盘", span: "third" },
          { type: "hero", label: "今日问候与鼓励", hint: "日期 · 今日进度 · 一句鼓励", span: "full" },
          { type: "cards", label: "今日习惯清单", hint: "习惯卡片 · 打卡圆环 · 连续天数", span: "full" },
          { type: "matrix", label: "本周打卡矩阵", hint: "习惯 × 周一至周日", span: "full" },
        ],
      },
      {
        id: "growth",
        name: "坚持记录",
        purpose: "从热力图与统计中看见长期变化",
        layout: "dashboard",
        blocks: [
          { type: "stats", label: "坚持概览", hint: "当前最佳 · 本月打卡 · 完成率", span: "full" },
          { type: "matrix", label: "月度打卡热力图", hint: "最近 12 周 · 颜色越深完成越多", span: "full" },
          { type: "chart", label: "每周完成率趋势", span: "full" },
        ],
      },
    ],
    flows: [{ title: "建立并坚持一个习惯", steps: ["新建习惯并选一个颜色", "每天打开点一下打卡", "查看连续天数与周矩阵", "每周复盘调整目标"] }],
    design: { mood: "温柔活力 · 像一本手账", typography: "Manrope + 苹方，大号手写感标题与圆润数字", layout: "奶油底色 + 柔和彩色习惯卡，热力图点阵", signature: "陶土橙与鼠尾草绿的手账配色" },
    dataSummary: "每个习惯包含名称、颜色、鼓励语、归档状态；每次打卡记录习惯、日期与可选备注",
  },

  shop: {
    key: "shop",
    label: "小店点单与商品售卖",
    domain: "零售与点单",
    defaultName: "小满铺子",
    tagline: "把喜欢的东西，递给喜欢的人。",
    engine: "shop",
    keywords: ["点单", "下单", "商城", "电商", "商品", "售卖", "小店", "咖啡店", "烘焙", "奶茶", "外卖", "订购", "菜单", "花店", "面包店", "摊位", "买手店", "网店"],
    accent: "#B84A32",
    icon: "ShoppingBag",
    entity: "商品",
    entities: "商品与订单",
    defaultAudience: "想把自己的产品放到线上、让顾客直接下单的小店主或品牌主理人",
    audienceOptions: ["独立咖啡店 / 烘焙店，提供到店自取点单", "手作 / 花艺工作室，售卖限量商品", "小品牌主理人，需要轻量线上展示与下单"],
    dataQuestion: "商品与订单，需要管理哪些信息？",
    dataOptions: ["商品名称、分类、价格与一句描述", "在上一项基础上，再加入规格选项与库存数量", "极简：商品名、价格和分类"],
    questionFeatures: ["商品浏览与分类", "购物车与数量调整", "下单结算与订单记录", "搜索与分类筛选"],
    valueProp: "用一个有品牌感的线上铺子展示商品、接住订单，并让店主清楚看到每一笔待处理订单",
    coreFlow: "浏览商品 → 加入购物车 → 填写取餐信息并下单 → 店主更新订单状态",
    tasks: [
      { title: "梳理商品与订单模型", description: "确定商品名称、分类、价格、描述、可选规格与订单状态流转。", output: "商品与订单模型" },
      { title: "设计有品牌感的逛店体验", description: "用主理人叙事、分类筛选和精致商品卡建立信任与购买欲。", output: "店面原型" },
      { title: "设计购物车与下单流程", description: "在侧边购物车中调整数量、填写称呼与取餐方式，生成可追踪的订单。", output: "下单交互稿" },
      { title: "实现点单、订单与持久化", description: "实现商品浏览搜索、购物车、下单、订单状态管理与数据导出，改动实时保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "回归加购、数量调整、空购物车拦截与下单后订单生成，输出自检报告。", output: "自检报告" },
    ],
    features: [
      f("catalog", "P0", "商品浏览与分类", "以富有品牌感的商品卡片展示图片色块、名称、描述与价格。", ["商品按分类展示", "售罄商品有明确状态"]),
      f("cart", "P0", "购物车与数量调整", "侧边购物车汇总已选商品，可增减数量、移除商品并自动计算合计。", ["数量增减即时更新小计", "购物车为空时给出提示"]),
      f("checkout", "P0", "下单结算与订单记录", "填写取餐称呼与方式完成下单，生成订单号并保存到订单列表。", ["提交后清空购物车并生成订单", "称呼为空时阻止提交"]),
      f("orders", "P0", "订单列表与状态流转", "店主可查看全部订单，按「新订单 → 制作中 → 已完成」推进状态。", ["订单状态可切换并持久化", "新订单立即出现在订单列表"]),
      f("search", "P1", "搜索与分类筛选", "按关键词搜索商品，结合分类标签快速找到想买的东西。", ["搜索与分类可组合筛选"], ["筛选", "查找"]),
      f("insights", "P1", "今日营收与热销商品概览", "展示今日订单数、营收、待处理订单与热销商品。", ["统计由真实订单数据计算", "订单状态变化后营收口径稳定"], ["统计", "概览", "仪表盘", "营收"]),
      f("order_notes", "P1", "取餐方式与订单备注", "支持下单时选择自取 / 堂食 / 外带，并留下口味备注。", ["取餐方式与备注随订单保存"], ["备注", "口味", "外带", "取餐"]),
      f("export", "P2", "商品与订单数据导出为 JSON", "一键导出当前商品与订单用于备份。", ["导出 JSON 包含商品与订单"], ["导出", "备份", "下载"]),
      f("promo", "P2", "满减优惠提示", "在购物车展示满减活动与还差多少金额，提升客单价。", ["购物车实时提示满减差额", "满足条件时展示优惠说明"], ["优惠", "满减", "折扣", "促销"]),
    ],
    screens: [
      {
        id: "storefront",
        name: "品牌店面",
        purpose: "用主理人故事与商品卡建立好感，轻松加入购物车",
        layout: "catalog",
        blocks: [
          { type: "hero", label: "品牌主视觉", hint: "品牌名 · 一句话主张 · 营业状态", span: "full" },
          { type: "cards", label: "分类与商品陈列", hint: "分类标签 · 商品卡 · 加入购物车", span: "full" },
          { type: "checkout", label: "购物车抽屉", hint: "数量调整 · 小计 · 去结算", span: "half" },
        ],
      },
      {
        id: "orders",
        name: "订单看板",
        purpose: "店主视角处理新订单、跟踪制作与营收",
        layout: "dashboard",
        blocks: [
          { type: "sidebar", label: "店主工作台导航", span: "third" },
          { type: "stats", label: "今日经营概览", hint: "订单数 · 营收 · 待处理 · 热销", span: "full" },
          { type: "list", label: "订单队列", hint: "按状态筛选 · 推进制作进度", span: "full" },
        ],
      },
    ],
    flows: [{ title: "完成一次点单", steps: ["浏览或搜索商品", "加入购物车并调整数量", "填写称呼与取餐方式", "下单后店主推进订单状态"] }],
    design: { mood: "编辑式温暖 · 有手作温度的品牌感", typography: "Instrument Serif 点缀英文 + Manrope/苹方正文", layout: "奶油纸张底色、杂志式大标题与商品网格", signature: "砖红主色、衬线大标题与手作感标签" },
    dataSummary: "每个商品包含名称、分类、价格、描述与库存；每笔订单包含订单号、商品明细、合计、顾客称呼、取餐方式、备注、状态与时间",
  },

  inventory: {
    key: "inventory",
    label: "库存与物料管理",
    domain: "库存管理",
    defaultName: "井然库存",
    tagline: "每一件物料，都心中有数。",
    engine: "studio",
    keywords: ["库存", "进销存", "仓库", "资产", "设备", "借还", "物料", "采购", "耗材", "商品库存", "盘点", "出入库"],
    accent: "#0F766E",
    icon: "Boxes",
    entity: "物料",
    entities: "物料",
    defaultAudience: "需要清楚掌握物料数量、位置与补货时机的仓库或门店管理者",
    audienceOptions: ["小型工作室 / 门店，管理日常物料与耗材", "电商仓库，跟踪 SKU 与安全库存", "行政 / 设备管理员，登记资产与借还状态"],
    dataQuestion: "每一条物料记录，需要包含哪些信息？",
    dataOptions: ["物料名称、分类、库位、库存数量与安全库存", "在上一项基础上，再加入供应商与采购备注", "极简：物料名称、库存数量和单位"],
    questionFeatures: ["库存清单与状态标识", "物料的新建、编辑与删除", "入库 / 出库数量调整与库存预警", "低库存预警与一键筛选"],
    valueProp: "用一张实时更新的库存清单替代散乱表格，及时看到缺货风险并快速调整数量",
    coreFlow: "登记物料 → 入库 / 出库调整 → 查看低库存预警 → 根据清单补货",
    tasks: [
      { title: "定义物料与库存规则", description: "明确物料名称、分类、库位、单位、库存数量、安全库存与供应商等字段，约定低库存判定。", output: "物料数据模型" },
      { title: "设计库存清单与调整交互", description: "用表格式清单呈现关键字段，入库 / 出库一步完成并即时反映库存状态。", output: "清单原型" },
      { title: "设计低库存预警机制", description: "以清晰色标和筛选突出低于安全库存的物料，让补货决策更及时。", output: "预警视图" },
      { title: "实现库存调整与持久化", description: "实现物料增删改、库存增减、搜索、低库存筛选与统计，全部数据实时保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "回归入库、出库、阈值边界和删除流程，输出自检报告。", output: "自检报告" },
    ],
    features: [
      f("table", "P0", "库存清单与状态标识", "以清晰表格列出物料、分类、库位、库存与状态色标。", ["库存状态按安全库存准确计算", "移动端可横向滚动或在卡片中展示"]),
      f("crud", "P0", "物料的新建、编辑与删除", "通过表单登记物料信息，在详情抽屉中编辑或删除。", ["可新增、修改和删除物料", "表单校验物料名称与库存数量"]),
      f("stock", "P0", "入库 / 出库数量调整与库存预警", "在清单中直接加减库存，低于安全库存时高亮预警。", ["出库不能使库存小于 0", "库存变化即时更新状态与统计"]),
      f("search", "P1", "按名称 / 分类 / 库位检索", "输入关键词或选择分类，快速找到目标物料。", ["关键词与分类可组合筛选"], ["筛选", "查找"]),
      f("insights", "P1", "库存概览与低库存统计", "展示物料种类、库存总量、库存不足项与库存充足率。", ["统计随库存调整实时更新", "低库存项数准确"], ["统计", "概览", "仪表盘"]),
      f("export", "P2", "库存数据导出为 JSON", "导出全部物料与库存数据用于备份或盘点。", ["导出 JSON 包含完整库存字段"], ["导出", "备份", "下载"]),
      f("archive", "P2", "已下架物料归档", "将已下架物料标记归档，移出活跃库存清单。", ["归档后不再占用低库存统计"], ["归档"]),
    ],
    screens: [
      {
        id: "stocklist",
        name: "库存清单",
        purpose: "像一张会自己更新的库存表：数量、状态与调整都在一处",
        layout: "dashboard",
        blocks: [
          { type: "sidebar", label: "库存工作台导航", span: "third" },
          { type: "topbar", label: "搜索 / 分类筛选 / 新增物料", span: "full" },
          { type: "stats", label: "库存概览", hint: "物料种类 · 库存总量 · 低库存 · 充足率", span: "full" },
          { type: "table", label: "物料库存清单", hint: "名称 · 分类 · 库位 · 库存增減 · 状态", span: "full" },
        ],
      },
      {
        id: "item",
        name: "物料详情",
        purpose: "查看单个物料全部字段，进行编辑或盘点调整",
        layout: "form",
        blocks: [
          { type: "table", label: "库存清单", span: "half" },
          { type: "form", label: "物料详情抽屉", hint: "供应商 · 备注 · 安全库存 · 入库/出库", span: "half" },
        ],
      },
    ],
    flows: [{ title: "补货与出入库", steps: ["登记新物料与安全库存", "到货时入库增加数量", "领用时出库扣减", "低库存清单一键查看"] }],
    design: { mood: "冷静精确 · 清晰可扫读", typography: "Manrope 表格数字 + 苹方，信息密度适中", layout: "深青侧栏 + 浅灰绿画布，数据表格与状态徽标", signature: "墨绿主色与清晰的红 / 琥珀 / 绿库存状态" },
    dataSummary: "每件物料包含名称、分类、库位、单位、库存数量、安全库存、供应商与备注",
  },

  reading: {
    key: "reading",
    label: "个人阅读与藏书管理",
    domain: "阅读管理",
    defaultName: "半页书房",
    tagline: "读过的每一页，都算数。",
    engine: "studio",
    keywords: ["读书", "阅读", "书单", "书摘", "书籍", "藏书", "书房", "读后感", "想读", "已读", "书评"],
    accent: "#8A5A36",
    icon: "BookOpen",
    entity: "书籍",
    entities: "书籍",
    defaultAudience: "喜欢阅读、想认真记录读过的书与阅读进度的人",
    audienceOptions: ["个人阅读记录，想养成稳定阅读习惯", "书虫 / 藏书爱好者，管理想读、在读与已读书单", "读书会主理人，整理共读书目与书摘"],
    dataQuestion: "每本书你希望记录哪些信息？",
    dataOptions: ["书名、作者、阅读状态、评分与阅读进度", "在上一项基础上，再加入阅读笔记与书摘", "极简：书名、作者和阅读状态"],
    questionFeatures: ["书架卡片与阅读状态", "添加、编辑与移除书籍", "阅读进度与评分记录", "阅读统计与年度目标"],
    valueProp: "把想读、在读、读完的书整理成一面有温度的书架，用进度、评分和书摘留下阅读痕迹",
    coreFlow: "添加想读的书 → 开始阅读并更新进度 → 读完评分与记录书摘 → 在统计中回看阅读足迹",
    tasks: [
      { title: "确定书籍与阅读记录模型", description: "明确书名、作者、封面配色、阅读状态、进度、评分、书摘与年度目标等字段。", output: "书籍数据模型" },
      { title: "设计书房卡片与阅读流程", description: "以书架卡片和详情抽屉承载书籍信息，让更新进度和写书摘都很顺手。", output: "书房原型" },
      { title: "设计阅读统计与回顾", description: "展示已读数量、阅读中、读完率与年度目标进度，形成正向反馈。", output: "阅读统计视图" },
      { title: "实现书籍管理、进度与持久化", description: "实现书籍增删改、状态流转、进度更新、评分与搜索筛选，数据实时保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "回归进度边界、状态切换、搜索与删除路径，输出自检报告。", output: "自检报告" },
    ],
    features: [
      f("shelf", "P0", "书架卡片与阅读状态", "以书封配色卡片呈现书籍，用「想读 / 在读 / 已读」清晰区分。", ["书籍按状态显示对应标签", "卡片展示作者、进度与评分"]),
      f("crud", "P0", "添加、编辑与移除书籍", "通过表单添加书籍，在详情中编辑或移除。", ["可新增、修改、删除书籍", "必填书名与作者"]),
      f("progress", "P0", "阅读进度与评分记录", "更新已读页数或百分比，读完后给出评分与读后感。", ["进度限制在 0–100 之间", "评分与书摘随书籍保存"]),
      f("search", "P1", "按书名 / 作者搜索与状态筛选", "快速定位书籍，按阅读状态筛选。", ["搜索与状态可叠加过滤"], ["筛选", "查找"]),
      f("insights", "P1", "阅读统计与年度目标", "展示藏书总数、已读数量、读完率与年度阅读目标进度。", ["统计由真实书籍数据计算", "年度目标可设置并持久化"], ["统计", "概览", "仪表盘", "目标"]),
      f("pick", "P1", "帮我选一本", "从想读清单中随机抽取一本，治愈选择困难。", ["点击后从想读书籍中随机推荐", "无想读书籍时给出提示"], ["随机", "推荐"]),
      f("export", "P2", "书架数据导出为 JSON", "导出全部书籍、评分与笔记备份。", ["导出 JSON 包含书籍与笔记"], ["导出", "备份", "下载"]),
      f("archive", "P2", "已读书籍归档", "把已读完的书移入归档，保持当前书架清爽。", ["归档后不再占用在读视图"], ["归档"]),
    ],
    screens: [
      {
        id: "shelf",
        name: "我的书架",
        purpose: "一面有温度的书架，想看哪本、读到哪了一目了然",
        layout: "cards",
        blocks: [
          { type: "sidebar", label: "书房导航", hint: "书架 · 统计", span: "third" },
          { type: "topbar", label: "搜索 / 状态筛选 / 添加书籍", span: "full" },
          { type: "stats", label: "阅读概览", hint: "藏书 · 在读 · 已读 · 年度目标", span: "full" },
          { type: "cards", label: "书籍卡片墙", hint: "书封色块 · 作者 · 进度条 · 评分", span: "full" },
        ],
      },
      {
        id: "book",
        name: "书籍详情",
        purpose: "更新阅读进度，写下书摘与读后感",
        layout: "form",
        blocks: [
          { type: "cards", label: "当前书籍卡", hint: "书名 · 作者 · 阅读状态", span: "half" },
          { type: "form", label: "进度 / 评分 / 书摘", hint: "拖动进度条 · 保存笔记", span: "half" },
        ],
      },
    ],
    flows: [{ title: "读完一本书", steps: ["添加想读的书", "开始阅读并更新进度", "写下书摘与评分", "标记已读并回顾年度目标"] }],
    design: { mood: "纸页温度 · 安静而丰盈", typography: "Instrument Serif 标题点缀 + Manrope/苹方正文", layout: "胡桃木色侧栏 + 暖纸色书架，书封色块卡片", signature: "书脊色块、衬线标题与暖纸质感" },
    dataSummary: "每本书包含书名、作者、封面配色、阅读状态、阅读进度、评分、书摘/读后感与是否归档",
  },

  notes: {
    key: "notes",
    label: "灵感与知识笔记",
    domain: "笔记管理",
    defaultName: "浮光笔记",
    tagline: "接住每一个一闪而过的念头。",
    engine: "studio",
    keywords: ["笔记", "灵感", "知识库", "备忘录", "写作", "收藏", "资料", "便签", "想法", "note", "闪念", "卡片盒"],
    accent: "#6D5BD0",
    icon: "NotebookPen",
    entity: "笔记",
    entities: "笔记",
    defaultAudience: "有很多零散想法、需要随手记下并随时找回来的创作者或思考者",
    audienceOptions: ["个人灵感收集，随手记下想法与待办", "写作者 / 创作者，积累素材与片段", "研究者 / 学习者，整理资料与读书笔记"],
    dataQuestion: "每一条笔记，你希望如何组织？",
    dataOptions: ["标题、正文、标签与颜色标记", "在上一项基础上，再加入置顶与来源链接", "极简：标题、正文和标签"],
    questionFeatures: ["灵感卡片墙", "笔记的新建、编辑与删除", "标签分类与置顶", "全文搜索与标签筛选"],
    valueProp: "用彩色便签卡片承接灵感，以标签整理，再通过全文搜索和随机回顾让旧想法重新发光",
    coreFlow: "记下一条灵感 → 打上标签与颜色 → 在卡片墙浏览 → 搜索或随机回顾",
    tasks: [
      { title: "确定笔记与标签模型", description: "明确标题、正文、标签、颜色、置顶与创建时间等字段，让记录轻量但不失结构。", output: "笔记数据模型" },
      { title: "设计卡片墙与快速记录", description: "用瀑布流便签卡片承载灵感，新建与编辑都在顺手的弹窗中完成。", output: "卡片墙原型" },
      { title: "设计检索与回顾体验", description: "通过标签筛选、全文搜索和随机回顾，让被收藏的灵感真正被再次使用。", output: "检索交互稿" },
      { title: "实现笔记、标签与持久化", description: "实现笔记增删改、标签筛选、置顶、搜索与随机回顾，数据实时保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "回归搜索、标签、编辑与删除流程，输出自检报告。", output: "自检报告" },
    ],
    features: [
      f("cards", "P0", "灵感卡片墙", "以错落有致的彩色便签卡片展示笔记，标签与摘录清晰可见。", ["笔记以卡片形式展示正文摘要与标签", "空状态引导记录第一条灵感"]),
      f("crud", "P0", "笔记的新建、编辑与删除", "在弹窗中新建或编辑笔记，可设置标题、正文、标签与颜色。", ["可新增、编辑、删除笔记", "标题与正文至少填写一项"]),
      f("tags", "P0", "标签分类与颜色标记", "为笔记添加多个标签，并从预设色板中选择卡片颜色，自动汇总全部标签。", ["标签可多选且自动去重", "颜色标记随笔记保存"]),
      f("pin", "P1", "灵感置顶", "把重要的笔记置顶，始终排在卡片墙最前面。", ["置顶状态可切换并持久化", "置顶笔记优先展示"], ["置顶", "重要"]),
      f("search", "P1", "全文搜索与标签筛选", "按标题、正文或标签搜索，配合标签云快速缩小范围。", ["输入关键词后卡片实时过滤", "标签筛选可一键清除"], ["筛选", "查找"]),
      f("insights", "P1", "灵感统计与随机回顾", "展示笔记数量、标签分布，并可随机抽取一条旧灵感回顾。", ["统计由真实笔记计算", "随机回顾可反复抽取"], ["统计", "概览", "仪表盘", "随机", "回顾"]),
      f("export", "P2", "笔记导出为 JSON", "导出全部笔记、标签与颜色，便于迁移与备份。", ["导出 JSON 包含全部笔记"], ["导出", "备份", "下载"]),
      f("archive", "P2", "已实现灵感归档", "把已经落地的灵感标记为归档，移出主卡片墙。", ["归档后不再显示在默认卡片墙"], ["归档"]),
    ],
    screens: [
      {
        id: "wall",
        name: "灵感卡片墙",
        purpose: "像一面彩色便签墙，把零散想法摊开来看",
        layout: "cards",
        blocks: [
          { type: "sidebar", label: "笔记导航", hint: "全部 · 标签 · 回顾", span: "third" },
          { type: "topbar", label: "搜索 / 新建灵感", span: "full" },
          { type: "stats", label: "灵感概览", hint: "全部笔记 · 本周新增 · 标签数", span: "full" },
          { type: "cards", label: "瀑布流灵感卡片", hint: "彩色便签 · 标签 · 置顶", span: "full" },
        ],
      },
      {
        id: "editor",
        name: "灵感编辑",
        purpose: "专注于当下这条想法，不被复杂格式打断",
        layout: "form",
        blocks: [
          { type: "form", label: "灵感编辑面板", hint: "标题 · 正文 · 标签 · 颜色", span: "half" },
          { type: "cards", label: "实时卡片预览", span: "half" },
        ],
      },
    ],
    flows: [{ title: "接住并回顾一条灵感", steps: ["点击新建灵感", "写下想法并选择颜色与标签", "在卡片墙浏览", "通过搜索或随机回顾重新发现"] }],
    design: { mood: "轻盈灵动 · 像一盒彩色便签", typography: "Manrope + 苹方，标题稍有手写般的不规则感", layout: "淡紫纸底 + 错落便签卡片，柔和阴影", signature: "柔紫主色与珊瑚、薄荷、明黄便签色板" },
    dataSummary: "每条笔记包含标题、正文、便签颜色、标签、置顶状态、归档状态与时间",
  },

  generic: {
    key: "generic",
    label: "轻量信息管理工具",
    domain: "自定义管理",
    defaultName: "微光工作台",
    tagline: "把零散的事，收进一个有序的地方。",
    engine: "studio",
    keywords: [],
    accent: "#E0562D",
    icon: "LayoutGrid",
    entity: "事项",
    entities: "事项",
    defaultAudience: "想把一类信息或流程系统管理起来的个人或小团队",
    audienceOptions: ["个人自用，整理自己的节奏", "小团队共享，协同处理同一类事项", "面向客户或成员，提供轻量自助工具"],
    dataQuestion: "每条记录最重要的是哪些信息？",
    dataOptions: ["名称、负责人、状态与截止日期", "在上一项基础上，再加入分类标签与备注", "极简：名称、状态和日期"],
    questionFeatures: ["看板与状态流转", "事项的新建、编辑与删除", "搜索、筛选与排序", "今日聚焦与进度概览"],
    valueProp: "把原本散落在表格和聊天里的信息收进一个清晰、可推进状态的工作台",
    coreFlow: "新建事项 → 设置负责人和优先级 → 拖拽推进状态 → 跟踪概览",
    tasks: [
      { title: "收敛需求与核心对象", description: "把开放式想法收敛为一个明确的信息对象与三到四个状态，先跑通最小闭环。", output: "范围与对象定义" },
      { title: "设计核心工作流", description: "围绕创建、查看、推进与完成设计最短操作路径，减少学习成本。", output: "主流程原型" },
      { title: "搭建信息架构", description: "以导航、概览和看板/清单组织信息，确保首屏即价值。", output: "界面骨架" },
      { title: "实现功能与持久化", description: "实现新增、编辑、删除、状态流转、搜索筛选与概览，所有数据实时保存。", output: "可用应用 v1" },
      { title: "自检与交付", description: "执行静态与运行时自检，确认核心路径可用后交付。", output: "自检报告" },
    ],
    features: [
      f("board", "P0", "看板与状态流转", "以三列看板组织事项，支持拖拽与一键推进状态。", ["可拖拽改变事项状态", "列头计数实时更新"]),
      f("crud", "P0", "事项的新建、编辑与删除", "通过表单新建事项，在详情中编辑或删除。", ["可完整增删改记录", "必填字段校验清晰"]),
      f("fields", "P0", "负责人、优先级与日期", "为每条记录设置负责人、优先级与截止日期，提供执行上下文。", ["优先级清晰可见", "负责人和日期随记录保存"]),
      f("search", "P1", "搜索、筛选与排序", "按关键词、优先级或负责人快速筛选。", ["筛选条件可叠加"], ["筛选", "查找"]),
      f("insights", "P1", "进度概览与完成率", "顶部概览卡展示总数、进行中、已完成与完成率。", ["统计由真实记录计算", "数据变化后实时刷新"], ["统计", "概览", "仪表盘", "完成率"]),
      f("export", "P2", "数据导出为 JSON", "导出全部记录作为备份。", ["导出的 JSON 包含完整字段"], ["导出", "备份", "下载"]),
      f("archive", "P2", "已完成事项归档", "将已完成事项从看板中归档。", ["归档后不再占用看板列"], ["归档"]),
    ],
    screens: [
      {
        id: "board",
        name: "工作台主视图",
        purpose: "一屏掌握所有事项的分布与进度，拖拽即可推进",
        layout: "board",
        blocks: [
          { type: "sidebar", label: "工作台导航", span: "third" },
          { type: "topbar", label: "搜索 / 新建事项", span: "full" },
          { type: "stats", label: "进度概览", hint: "总数 · 进行中 · 已完成 · 完成率", span: "full" },
          { type: "board", label: "三列看板", hint: "待处理 / 进行中 / 已完成", span: "full" },
        ],
      },
      {
        id: "detail",
        name: "事项详情",
        purpose: "查看与编辑单条记录的完整信息",
        layout: "form",
        blocks: [
          { type: "list", label: "记录列表", span: "half" },
          { type: "form", label: "详情与编辑", hint: "标题 · 描述 · 负责人 · 优先级 · 日期", span: "half" },
        ],
      },
    ],
    flows: [{ title: "完成一件事项", steps: ["新建事项", "设置负责人和优先级", "推进状态", "在概览中回顾进度"] }],
    design: { mood: "清爽可靠 · 简单直接", typography: "Manrope + 苹方，层级清晰", layout: "浅色侧栏 + 三栏看板，重点突出", signature: "橙红强调色与干净的卡片布局" },
    dataSummary: "每条记录包含标题、描述、负责人、优先级、状态、截止日期与创建时间",
  },
};

export const ARCHETYPE_LIST: ArchetypeSpec[] = [
  ARCHETYPES.booking,
  ARCHETYPES.finance,
  ARCHETYPES.habit,
  ARCHETYPES.shop,
  ARCHETYPES.crm,
  ARCHETYPES.inventory,
  ARCHETYPES.reading,
  ARCHETYPES.notes,
  ARCHETYPES.tasks,
  ARCHETYPES.generic,
];

/** Score keyword hits; longer/more specific keywords win. */
export function detectArchetype(prompt: string): ArchetypeSpec {
  const text = prompt.toLowerCase();
  let best: ArchetypeSpec = ARCHETYPES.tasks;
  let bestScore = 0;
  for (const spec of ARCHETYPE_LIST) {
    let score = 0;
    for (const kw of spec.keywords) {
      if (!kw) continue;
      const lower = kw.toLowerCase();
      if (text.includes(lower)) score += Math.min(4, Math.max(1, [...lower].length / 2));
    }
    if (score > bestScore) {
      bestScore = score;
      best = spec;
    }
  }
  return bestScore > 0 ? best : ARCHETYPES.generic;
}

/** Build a fresh Feature[] for a plan, honouring the user's chosen scope. */
export function makeFeatures(spec: ArchetypeSpec, opts: { selected?: string[]; feedbackAdd?: string[]; lightweight?: boolean } = {}): Feature[] {
  const selected = new Set((opts.selected ?? []).map((s) => s.split(/[：:]/)[0].trim()));
  const feedbackAdd = opts.feedbackAdd ?? [];
  const lightweight = opts.lightweight ?? false;
  return spec.features.map((d, index) => {
    let included = false;
    if (d.priority === "P0") included = true;
    else if (d.priority === "P1") included = lightweight ? selected.has(d.title) : true;
    else included = selected.has(d.title) || feedbackAdd.includes(d.key);
    if (feedbackAdd.includes(d.key)) included = true;
    return {
      id: newId("feat"),
      key: d.key,
      title: d.title,
      description: d.description,
      priority: d.priority,
      acceptance: [...d.acceptance],
      included,
      status: "planned" as const,
    };
  });
}

export function styleDesign(spec: ArchetypeSpec, style: StyleKey | null): ArchetypeSpec["design"] {
  if (style) return styleDimension(style);
  return spec.design;
}

export function buildFlows(spec: ArchetypeSpec, values: string[]): UserFlow[] {
  const [a, b, c, d] = values;
  return [...spec.flows, { title: "体验与数据闭环", steps: [a, b, c, d].filter(Boolean) }];
}

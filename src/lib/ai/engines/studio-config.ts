import type { ArchetypeSpec, StyleKey } from "../archetypes";
import type { Theme } from "../themes";
import { dateOffset, type DataMode } from "./shared";

export interface StudioField {
  key: string;
  label: string;
  type: "text" | "textarea" | "select" | "number" | "date";
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
  placeholder?: string;
  default?: string | number;
  modes?: DataMode[];
  min?: number;
  max?: number;
  step?: number;
  span?: 1 | 2;
  rows?: number;
}

export interface StudioStatus {
  id: string;
  label: string;
  color: string;
  probability?: number;
}

export interface StudioNav {
  id: string;
  label: string;
  icon: string;
  feature?: string;
}

export interface StudioConfig {
  kind: "tasks" | "crm" | "inventory" | "reading" | "notes" | "generic";
  mode: "board" | "table" | "cards";
  appName: string;
  tagline: string;
  storageKey: string;
  workspaceLabel: string;
  pageEyebrow: string;
  pageTitle: string;
  pageSub: string;
  searchPlaceholder: string;
  newLabel: string;
  editLabel: string;
  entity: string;
  nav: StudioNav[];
  statuses: StudioStatus[];
  fields: StudioField[];
  searchKeys: string[];
  pickFeature?: string;
  pickLabel?: string;
  bulkArchiveLabel?: string;
  hasCategoryFilter?: boolean;
  hasTagFilter?: boolean;
}

const ALL: DataMode[] = ["minimal", "standard", "plus"];
const STD: DataMode[] = ["standard", "plus"];
const PLUS: DataMode[] = ["plus"];

type SelectOption = { value: string; label: string };

const opts = (...items: Array<string | [string, string]>): SelectOption[] =>
  items.map((it) => (Array.isArray(it) ? { value: it[0], label: it[1] } : { value: it, label: it }));

function personColor(name: string): string {
  const palette = ["#F25C2A", "#3461C9", "#1E8A6E", "#9B5BD0", "#C48A1A", "#C4506C"];
  let n = 0;
  for (const c of name) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return palette[n % palette.length];
}

function isoOffset(days: number, hour = 9): string {
  return `${dateOffset(days)}T${String(hour).padStart(2, "0")}:20:00.000Z`;
}

export interface StudioSeed {
  records: Array<Record<string, unknown>>;
  meta: Record<string, unknown>;
}

export function buildStudioConfig(spec: ArchetypeSpec, theme: Theme, dataMode: DataMode, appName: string, tagline: string, projectId: string): { config: StudioConfig; seed: StudioSeed } {
  const kind = (["tasks", "crm", "inventory", "reading", "notes", "generic"].includes(spec.key) ? spec.key : "generic") as StudioConfig["kind"];
  const base = {
    kind,
    appName,
    tagline,
    storageKey: `morph.${kind}.${projectId}`,
    searchPlaceholder: "搜索…",
  };

  if (kind === "tasks" || kind === "generic") {
    const isGeneric = kind === "generic";
    const taskLabel = isGeneric ? "事项" : "任务";
    const statuses: StudioStatus[] = [
      { id: "todo", label: "待处理", color: "#D8972F", probability: 0 },
      { id: "doing", label: "进行中", color: theme.accent, probability: 50 },
      { id: "done", label: "已完成", color: "#1E9B78", probability: 100 },
    ];
    const fields: StudioField[] = [
      { key: "title", label: `${taskLabel}标题`, type: "text", required: true, placeholder: isGeneric ? "例如：整理本周收集的反馈并逐条回复" : "例如：整理本周客户反馈并排定优先级", modes: ALL, span: 2 },
      { key: "description", label: "描述", type: "textarea", placeholder: "补充背景、完成标准或相关链接…", modes: STD, rows: 3, span: 2 },
      { key: "status", label: "状态", type: "select", options: statuses.map((s) => ({ value: s.id, label: s.label })), default: "todo", modes: ALL },
      { key: "priority", label: "优先级", type: "select", options: opts("高", "中", "低"), default: "中", modes: ALL },
      { key: "owner", label: "负责人", type: "text", placeholder: "负责人姓名", default: "我", modes: STD },
      { key: "due", label: "截止日期", type: "date", modes: ALL },
      { key: "category", label: "项目分组", type: "select", options: opts("产品迭代", "市场增长", "日常运营", "个人成长"), default: "日常运营", modes: PLUS },
      { key: "tags", label: "标签", type: "text", placeholder: "多个标签用逗号分隔，如：设计,紧急", modes: PLUS, span: 2 },
    ];
    const records = isGeneric
      ? [
          { id: "g1", title: "整理本周收集的产品反馈", description: "把散落在聊天和邮件里的意见汇总到同一张表，标注出现频次最高的三项。", status: "doing", priority: "高", owner: "林知夏", due: dateOffset(1), category: "产品迭代", tags: "用户研究,本周", createdAt: isoOffset(-3), updatedAt: isoOffset(-1), archived: false },
          { id: "g2", title: "确认下月活动场地与物料清单", description: "与场地方确认时间，并列出需要提前一周下单的物料。", status: "todo", priority: "高", owner: "周予安", due: dateOffset(0), category: "市场增长", tags: "线下,物料", createdAt: isoOffset(-2), updatedAt: isoOffset(-2), archived: false },
          { id: "g3", title: "更新常见问题文档", description: "补充最近新增的五个高频问题，统一语气与示例。", status: "doing", priority: "中", owner: "林知夏", due: dateOffset(3), category: "日常运营", tags: "文档", createdAt: isoOffset(-4), updatedAt: isoOffset(-1), archived: false },
          { id: "g4", title: "给新成员整理上手路径", description: "把账号开通、必备资料和第一周目标整理成一页清单。", status: "todo", priority: "中", owner: "陈默", due: dateOffset(6), category: "个人成长", tags: "协作", createdAt: isoOffset(-1), updatedAt: isoOffset(-1), archived: false },
          { id: "g5", title: "复盘上月转化数据", description: "对比各渠道转化率，记录两条可执行的改进结论。", status: "done", priority: "高", owner: "周予安", due: dateOffset(-2), category: "市场增长", tags: "数据,复盘", createdAt: isoOffset(-7), updatedAt: isoOffset(-2), archived: false },
          { id: "g6", title: "归档旧版素材库", description: "将不再使用的素材移入归档，并更新共享链接。", status: "done", priority: "低", owner: "陈默", due: dateOffset(-4), category: "日常运营", tags: "整理", createdAt: isoOffset(-9), updatedAt: isoOffset(-4), archived: false },
        ]
      : [
          { id: "t1", title: "梳理官网改版后的核心用户路径", description: "从首页到预约表单走一遍完整流程，标出三个最可能流失的节点并给出调整建议。", status: "doing", priority: "高", owner: "林知夏", due: dateOffset(1), category: "产品迭代", tags: "体验,本周", createdAt: isoOffset(-3), updatedAt: isoOffset(-1), archived: false },
          { id: "t2", title: "确认秋季新品发布物料的最终文案", description: "核对产品卖点、价格与上线时间，同步给设计与渠道同事。", status: "todo", priority: "高", owner: "周予安", due: dateOffset(0), category: "市场增长", tags: "文案,发布", createdAt: isoOffset(-2), updatedAt: isoOffset(-2), archived: false },
          { id: "t3", title: "整理本周客户访谈纪要", description: "把 6 场访谈的原话归类为「预约效率」「通知触达」「复购」三组，并提炼高频诉求。", status: "doing", priority: "中", owner: "陈默", due: dateOffset(3), category: "产品迭代", tags: "用户研究", createdAt: isoOffset(-4), updatedAt: isoOffset(-1), archived: false },
          { id: "t4", title: "准备下周团队例会的复盘材料", description: "用三页说明本周目标完成度、阻塞项和下周最重要的三件事。", status: "todo", priority: "中", owner: "林知夏", due: dateOffset(6), category: "日常运营", tags: "协作,复盘", createdAt: isoOffset(-1), updatedAt: isoOffset(-1), archived: false },
          { id: "t5", title: "上线新用户引导邮件", description: "完成欢迎邮件的排版与发送测试，确认首日打开率数据可追踪。", status: "done", priority: "高", owner: "周予安", due: dateOffset(-2), category: "市场增长", tags: "增长,邮件", createdAt: isoOffset(-7), updatedAt: isoOffset(-2), archived: false },
          { id: "t6", title: "归档旧版品牌素材", description: "整理过期图片和旧版 Logo，按年份归档到共享资料库。", status: "done", priority: "低", owner: "陈默", due: dateOffset(-4), category: "日常运营", tags: "整理", createdAt: isoOffset(-9), updatedAt: isoOffset(-4), archived: false },
        ];
    return {
      config: {
        ...base,
        mode: "board",
        workspaceLabel: isGeneric ? "事项工作台" : "任务工作台",
        pageEyebrow: isGeneric ? "OVERVIEW · 今日进度" : "OVERVIEW · 今日专注",
        pageTitle: tagline,
        pageSub: `${appName} · 把注意力放在真正重要的事情上`,
        searchPlaceholder: `搜索${taskLabel}、负责人或标签…`,
        newLabel: `新建${taskLabel}`,
        editLabel: `编辑${taskLabel}`,
        entity: taskLabel,
        nav: [
          { id: "all", label: isGeneric ? "全部事项" : "全部任务", icon: "layers" },
          { id: "today", label: "今日聚焦", icon: "sun", feature: "insights" },
          { id: "high", label: "高优先级", icon: "flag" },
          { id: "done", label: "已完成", icon: "checkCircle" },
          { id: "archived", label: "已归档", icon: "archive", feature: "archive" },
        ],
        statuses,
        fields,
        searchKeys: ["title", "description", "owner", "category", "tags"],
        bulkArchiveLabel: "归档已完成",
        hasCategoryFilter: true,
      },
      seed: { records, meta: {} },
    };
  }

  if (kind === "crm") {
    const statuses: StudioStatus[] = [
      { id: "lead", label: "新线索", color: "#8B8FA3", probability: 10 },
      { id: "contact", label: "初次沟通", color: "#3E82D9", probability: 25 },
      { id: "proposal", label: "方案报价", color: "#D8972F", probability: 55 },
      { id: "won", label: "已成交", color: "#1E9B78", probability: 100 },
    ];
    const fields: StudioField[] = [
      { key: "title", label: "客户 / 商机名称", type: "text", required: true, placeholder: "例如：云杉设计工作室官网改版", modes: ALL, span: 2 },
      { key: "company", label: "公司 / 品牌", type: "text", placeholder: "客户所在公司或品牌名", modes: STD },
      { key: "contact", label: "联系人", type: "text", placeholder: "姓名", modes: STD },
      { key: "amount", label: "预计金额（元）", type: "number", required: true, min: 0, step: 100, placeholder: "0", default: 10000, modes: ALL },
      { key: "status", label: "销售阶段", type: "select", options: statuses.map((s) => ({ value: s.id, label: s.label })), default: "lead", modes: ALL },
      { key: "owner", label: "负责人", type: "text", placeholder: "负责人姓名", default: "我", modes: STD },
      { key: "nextFollow", label: "下次跟进", type: "date", modes: STD },
      { key: "source", label: "线索来源", type: "select", options: opts("转介绍", "官网咨询", "社交媒体", "线下活动", "其他"), default: "转介绍", modes: PLUS },
      { key: "notes", label: "备注 / 跟进记录", type: "textarea", placeholder: "记录客户关注点、预算范围或下一步动作…", modes: PLUS, rows: 3, span: 2 },
    ];
    const records = [
      { id: "c1", title: "云杉设计工作室官网改版", company: "云杉设计", contact: "苏女士", amount: 68000, status: "proposal", owner: "沈明", nextFollow: dateOffset(-1), source: "转介绍", notes: "已发送两版报价，对方更关注移动端体验与上线周期。", createdAt: isoOffset(-12), updatedAt: isoOffset(-2), archived: false },
      { id: "c2", title: "栖岸咖啡三店会员小程序", company: "栖岸咖啡", contact: "陆先生", amount: 46000, status: "contact", owner: "沈明", nextFollow: dateOffset(0), source: "官网咨询", notes: "计划年底前上线，需要先看预约与储值之外的轻量方案。", createdAt: isoOffset(-8), updatedAt: isoOffset(-1), archived: false },
      { id: "c3", title: "拾光影像年度品牌内容合作", company: "拾光影像", contact: "何女士", amount: 120000, status: "proposal", owner: "许澄", nextFollow: dateOffset(2), source: "线下活动", notes: "决策人已认可创意方向，等待确认季度排期。", createdAt: isoOffset(-15), updatedAt: isoOffset(-1), archived: false },
      { id: "c4", title: "木白家居新品发布视觉", company: "木白家居", contact: "邹先生", amount: 32000, status: "lead", owner: "许澄", nextFollow: dateOffset(1), source: "社交媒体", notes: "通过小红书咨询，初步预算三万元左右。", createdAt: isoOffset(-3), updatedAt: isoOffset(-3), archived: false },
      { id: "c5", title: "原野农场包装升级", company: "原野农场", contact: "程女士", amount: 86000, status: "won", owner: "沈明", nextFollow: dateOffset(-6), source: "转介绍", notes: "合同已签，首付款到账，下月启动。", createdAt: isoOffset(-25), updatedAt: isoOffset(-5), archived: false },
      { id: "c6", title: "山海书局空间导视系统", company: "山海书局", contact: "孟先生", amount: 54000, status: "contact", owner: "许澄", nextFollow: dateOffset(4), source: "官网咨询", notes: "需要补充两个同类空间案例后再约二次沟通。", createdAt: isoOffset(-6), updatedAt: isoOffset(-2), archived: false },
    ];
    return {
      config: {
        ...base,
        mode: "board",
        workspaceLabel: "客户工作台",
        pageEyebrow: "PIPELINE · 销售管道",
        pageTitle: tagline,
        pageSub: `${appName} · 让每一次跟进都有下一步`,
        searchPlaceholder: "搜索客户、公司或负责人…",
        newLabel: "新建线索",
        editLabel: "编辑客户线索",
        entity: "客户线索",
        nav: [
          { id: "all", label: "销售管道", icon: "layers" },
          { id: "followup", label: "待跟进", icon: "clock" },
          { id: "highvalue", label: "重点商机", icon: "fire" },
          { id: "won", label: "已成交", icon: "checkCircle" },
          { id: "archived", label: "已归档", icon: "archive", feature: "archive" },
        ],
        statuses,
        fields,
        searchKeys: ["title", "company", "contact", "owner", "notes"],
        bulkArchiveLabel: "归档已成交",
      },
      seed: { records, meta: {} },
    };
  }

  if (kind === "inventory") {
    const statuses: StudioStatus[] = [
      { id: "healthy", label: "库存充足", color: "#1E9B78" },
      { id: "low", label: "库存偏低", color: "#D8972F" },
      { id: "out", label: "已缺货", color: "#D24A3E" },
    ];
    const fields: StudioField[] = [
      { key: "name", label: "物料名称", type: "text", required: true, placeholder: "例如：燕麦奶 1L", modes: ALL, span: 2 },
      { key: "category", label: "分类", type: "select", options: opts("原料", "包装", "耗材", "设备", "成品"), default: "原料", modes: ALL },
      { key: "stock", label: "当前库存", type: "number", required: true, min: 0, step: 1, default: 0, modes: ALL },
      { key: "unit", label: "单位", type: "select", options: opts("件", "瓶", "盒", "包", "卷", "kg"), default: "件", modes: ALL },
      { key: "threshold", label: "安全库存", type: "number", required: true, min: 0, step: 1, default: 5, modes: STD },
      { key: "location", label: "库位", type: "text", placeholder: "例如：A-03 货架", modes: STD },
      { key: "supplier", label: "供应商 / 采购渠道", type: "text", placeholder: "例如：青禾食品供应链", modes: PLUS, span: 2 },
      { key: "notes", label: "备注", type: "textarea", placeholder: "采购周期、保质期或盘点说明…", modes: PLUS, rows: 3, span: 2 },
    ];
    const records = [
      { id: "i1", name: "燕麦奶 1L", category: "原料", stock: 24, threshold: 12, unit: "瓶", location: "A-01 冷藏架", supplier: "青禾食品供应链", notes: "保质期 9 个月，每周二、五补货。", createdAt: isoOffset(-20), updatedAt: isoOffset(-1), archived: false },
      { id: "i2", name: "单一产地咖啡豆 250g", category: "原料", stock: 6, threshold: 8, unit: "包", location: "A-02 干货架", supplier: "山丘烘焙所", notes: "埃塞俄比亚水洗，本月新产季。", createdAt: isoOffset(-18), updatedAt: isoOffset(-1), archived: false },
      { id: "i3", name: "热饮纸杯 12oz", category: "包装", stock: 180, threshold: 100, unit: "件", location: "B-01 货架", supplier: "森屿包材", notes: "双层隔热款，整箱 500 只。", createdAt: isoOffset(-22), updatedAt: isoOffset(-2), archived: false },
      { id: "i4", name: "杯盖 12oz", category: "包装", stock: 0, threshold: 100, unit: "件", location: "B-02 货架", supplier: "森屿包材", notes: "已向供应商下单，预计三天后到货。", createdAt: isoOffset(-22), updatedAt: isoOffset(-1), archived: false },
      { id: "i5", name: "牛皮纸手提袋", category: "包装", stock: 42, threshold: 30, unit: "件", location: "B-04 货架", supplier: "森屿包材", notes: "", createdAt: isoOffset(-16), updatedAt: isoOffset(-3), archived: false },
      { id: "i6", name: "香草糖浆 750ml", category: "原料", stock: 3, threshold: 4, unit: "瓶", location: "C-01 吧台柜", supplier: "青禾食品供应链", notes: "开封后冷藏，21 天内用完。", createdAt: isoOffset(-14), updatedAt: isoOffset(-1), archived: false },
      { id: "i7", name: "冷萃玻璃瓶 300ml", category: "耗材", stock: 36, threshold: 20, unit: "个", location: "B-05 货架", supplier: "澄明玻璃制品", notes: "可回收重复使用，每周盘点一次。", createdAt: isoOffset(-11), updatedAt: isoOffset(-4), archived: false },
      { id: "i8", name: "燕麦曲奇礼盒", category: "成品", stock: 15, threshold: 10, unit: "盒", location: "D-01 展示柜", supplier: "店内自制", notes: "节日限定款，保质期 15 天。", createdAt: isoOffset(-9), updatedAt: isoOffset(-1), archived: false },
    ];
    return {
      config: {
        ...base,
        mode: "table",
        workspaceLabel: "库存工作台",
        pageEyebrow: "INVENTORY · 实时库存",
        pageTitle: tagline,
        pageSub: `${appName} · 清楚地知道每一件物料在哪里、还剩多少`,
        searchPlaceholder: "搜索物料、库位或供应商…",
        newLabel: "新增物料",
        editLabel: "编辑物料",
        entity: "物料",
        nav: [
          { id: "all", label: "全部库存", icon: "layers" },
          { id: "low", label: "库存预警", icon: "alert" },
          { id: "healthy", label: "库存充足", icon: "checkCircle" },
          { id: "archived", label: "已归档", icon: "archive", feature: "archive" },
        ],
        statuses,
        fields,
        searchKeys: ["name", "category", "location", "supplier", "notes"],
        bulkArchiveLabel: "归档零库存",
        hasCategoryFilter: true,
      },
      seed: { records, meta: {} },
    };
  }

  if (kind === "reading") {
    const statuses: StudioStatus[] = [
      { id: "wish", label: "想读", color: "#8B8FA3" },
      { id: "reading", label: "在读", color: theme.accent },
      { id: "read", label: "已读", color: "#1E9B78" },
    ];
    const coverColors = opts(["#8A5A36", "胡桃棕"], ["#3F6B57", "松石绿"], ["#4F5BD5", "靛蓝"], ["#B8503E", "砖红"], ["#C89527", "琥珀黄"], ["#6D5BD0", "暮紫"], ["#2D6A7A", "湖蓝"], ["#4B5563", "石墨灰"]);
    const fields: StudioField[] = [
      { key: "title", label: "书名", type: "text", required: true, placeholder: "例如：置身事内", modes: ALL },
      { key: "author", label: "作者 / 译者", type: "text", required: true, placeholder: "作者姓名", modes: ALL },
      { key: "color", label: "书封颜色", type: "select", options: coverColors, default: "#8A5A36", modes: ALL },
      { key: "status", label: "阅读状态", type: "select", options: statuses.map((s) => ({ value: s.id, label: s.label })), default: "wish", modes: ALL },
      { key: "progress", label: "阅读进度（%）", type: "number", min: 0, max: 100, step: 1, default: 0, modes: STD },
      { key: "rating", label: "评分", type: "select", options: opts(["0", "暂不评分"], ["5", "★★★★★ 强烈推荐"], ["4", "★★★★☆ 值得一读"], ["3", "★★★☆☆ 还不错"], ["2", "★★☆☆☆ 一般"], ["1", "★☆☆☆☆ 不太合拍"]), default: "0", modes: STD, span: 2 },
      { key: "notes", label: "书摘 / 读后感", type: "textarea", placeholder: "记下一句打动你的话，或读完后的想法…", rows: 4, modes: PLUS, span: 2 },
    ];
    const records = [
      { id: "b1", title: "置身事内", author: "兰小欢", color: "#8A5A36", status: "reading", progress: 62, rating: 0, notes: "读到现在最深的感受：理解地方政府的行为，才能理解很多经济现象背后的逻辑。", createdAt: isoOffset(-9), updatedAt: isoOffset(-1), archived: false },
      { id: "b2", title: "也许你该找个人聊聊", author: "洛莉·戈特利布", color: "#B8503E", status: "reading", progress: 38, rating: 0, notes: "", createdAt: isoOffset(-5), updatedAt: isoOffset(-2), archived: false },
      { id: "b3", title: "设计中的设计", author: "原研哉", color: "#3F6B57", status: "read", progress: 100, rating: 5, notes: "设计不是制造新奇，而是把已知的事物重新看见。", createdAt: isoOffset(-40), updatedAt: isoOffset(-12), archived: false },
      { id: "b4", title: "小王子", author: "安托万·德·圣埃克苏佩里", color: "#C89527", status: "read", progress: 100, rating: 5, notes: "「真正重要的东西，用眼睛是看不见的。」值得每年重读一次。", createdAt: isoOffset(-60), updatedAt: isoOffset(-30), archived: false },
      { id: "b5", title: "人类简史", author: "尤瓦尔·赫拉利", color: "#4F5BD5", status: "wish", progress: 0, rating: 0, notes: "", createdAt: isoOffset(-3), updatedAt: isoOffset(-3), archived: false },
      { id: "b6", title: "献给阿尔吉侬的花束", author: "丹尼尔·凯斯", color: "#6D5BD0", status: "wish", progress: 0, rating: 0, notes: "", createdAt: isoOffset(-1), updatedAt: isoOffset(-1), archived: false },
    ];
    return {
      config: {
        ...base,
        mode: "cards",
        workspaceLabel: "我的书房",
        pageEyebrow: "MY LIBRARY · 阅读足迹",
        pageTitle: tagline,
        pageSub: `${appName} · 把读过的每一页，留在自己的书架里`,
        searchPlaceholder: "搜索书名、作者或笔记…",
        newLabel: "添加书籍",
        editLabel: "编辑书籍",
        entity: "书籍",
        nav: [
          { id: "all", label: "我的书架", icon: "book" },
          { id: "wish", label: "想读", icon: "star" },
          { id: "reading", label: "在读", icon: "eye" },
          { id: "read", label: "已读", icon: "checkCircle" },
          { id: "archived", label: "已归档", icon: "archive", feature: "archive" },
        ],
        statuses,
        fields,
        searchKeys: ["title", "author", "notes"],
        pickFeature: "pick",
        pickLabel: "帮我选一本",
        bulkArchiveLabel: "归档已读完",
      },
      seed: { records, meta: { goal: 24 } },
    };
  }

  // notes
  const noteColors = opts(["#FFD7CB", "珊瑚"], ["#CFEBDD", "薄荷"], ["#FFE8A6", "明黄"], ["#DDD5FA", "雾紫"], ["#C9E4F7", "天蓝"], ["#FFD9E6", "蜜桃"]);
  const fields: StudioField[] = [
    { key: "title", label: "标题", type: "text", placeholder: "给这个念头一个名字（选填）", modes: ALL, span: 2 },
    { key: "content", label: "正文", type: "textarea", placeholder: "此刻在想什么？一句话也可以。", rows: 6, modes: ALL, span: 2 },
    { key: "tags", label: "标签", type: "text", placeholder: "多个标签用逗号分隔，如：产品,灵感", modes: ALL, span: 2 },
    { key: "color", label: "便签颜色", type: "select", options: noteColors, default: "#FFE8A6", modes: ALL },
  ];
  const records = [
    { id: "n1", title: "让 AI 先提问，再动手", content: "好的生成不是把一句话直接扔给模型，而是先拆解任务、识别缺失的必要条件，再用提问把模糊的意图变清楚。", tags: ["产品", "AI"], color: "#DDD5FA", pinned: true, createdAt: isoOffset(-1, 10), updatedAt: isoOffset(-1, 10), archived: false },
    { id: "n2", title: "周末去逛一趟菜市场", content: "买一束洋桔梗，顺便看看新出的那家豆腐摊。生活感来自很小的事情。", tags: ["生活"], color: "#CFEBDD", pinned: false, createdAt: isoOffset(-1, 8), updatedAt: isoOffset(-1, 8), archived: false },
    { id: "n3", title: "关于「完成」的一个定义", content: "完成不是把所有功能都做完，而是用户能独立走通最重要的那条路径，并且在第二次打开时还愿意继续用。", tags: ["产品", "思考"], color: "#FFE8A6", pinned: true, createdAt: isoOffset(-2, 21), updatedAt: isoOffset(-2, 21), archived: false },
    { id: "n4", title: "《置身事内》读书笔记", content: "理解一件事，往往要同时看它的激励结构和约束条件。做产品也一样：不要只问用户想要什么，还要看他真正处在什么场景里。", tags: ["读书", "思考"], color: "#C9E4F7", pinned: false, createdAt: isoOffset(-4, 14), updatedAt: isoOffset(-4, 14), archived: false },
    { id: "n5", title: "一个温柔的空状态", content: "空状态不该只是「暂无数据」。它可以告诉用户：这里将会出现什么，以及现在可以做的第一件小事是什么。", tags: ["设计", "灵感"], color: "#FFD7CB", pinned: false, createdAt: isoOffset(-6, 16), updatedAt: isoOffset(-6, 16), archived: false },
    { id: "n6", title: "下次旅行想去的地方", content: "泉州。想慢慢走一遍老城，吃一碗面线糊，在开元寺附近住两晚，不带明确的行程表。", tags: ["生活", "灵感"], color: "#FFD9E6", pinned: false, createdAt: isoOffset(-11, 19), updatedAt: isoOffset(-11, 19), archived: false },
  ];
  return {
    config: {
      ...base,
      mode: "cards",
      workspaceLabel: "灵感空间",
      pageEyebrow: "NOTES · 灵感卡片墙",
      pageTitle: tagline,
      pageSub: `${appName} · 先接住，再慢慢整理`,
      searchPlaceholder: "搜索标题、正文或标签…",
      newLabel: "记下灵感",
      editLabel: "编辑灵感",
      entity: "笔记",
      nav: [
        { id: "all", label: "全部灵感", icon: "layers" },
        { id: "pinned", label: "置顶灵感", icon: "pin", feature: "pin" },
        { id: "archived", label: "已归档", icon: "archive", feature: "archive" },
      ],
      statuses: [],
      fields,
      searchKeys: ["title", "content", "tags"],
      pickFeature: "insights",
      pickLabel: "随机回顾",
      hasTagFilter: true,
    },
    seed: { records, meta: {} },
  };
}

/** Deterministic cover gradient for reading cards. */
export function coverStyle(color: string, theme: Theme): string {
  return `background:linear-gradient(145deg, ${color}, color-mix(in srgb, ${color} 68%, #111));`;
}

export { personColor };
export type { StyleKey };

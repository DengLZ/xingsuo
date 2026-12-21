import * as cheerio from "cheerio";
import type { ArchetypeSpec, FeatureDef } from "./archetypes";
import type { WorkItem } from "../types";
import { truncate } from "../utils";

export class DemoPatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DemoPatchError";
  }
}

export interface DemoPatchResult {
  html: string;
  applied: string[];
  unhandled: string[];
  enabledFeatures: string[];
  disabledFeatures: string[];
}

type CheerioDoc = ReturnType<typeof cheerio.load>;
type AnyEl = any;

const COLOR_WORDS: Array<[RegExp, string, string, boolean]> = [
  [/深蓝|藏蓝|海军蓝|靛蓝|navy|dark blue/i, "#27408B", "深蓝", true],
  [/天蓝|浅蓝|雾蓝|sky blue|light blue/i, "#4E8FD8", "天蓝", false],
  [/蓝|blue/i, "#3461D9", "蓝色", true],
  [/墨绿|深绿|松绿|forest/i, "#1F5A46", "墨绿", true],
  [/薄荷|青绿|青色|teal|mint/i, "#1D9A8A", "青绿", false],
  [/绿|green/i, "#3F7D5A", "绿色", true],
  [/紫|薰衣草|purple|violet/i, "#7256C8", "紫色", true],
  [/粉|玫瑰|樱|pink/i, "#D9678A", "粉色", true],
  [/红|朱红|正红|red/i, "#D6453A", "红色", true],
  [/橘|橙|陶土|orange/i, "#E5602F", "橙色", true],
  [/金|黄|琥珀|gold|yellow/i, "#D09A24", "金色", true],
  [/棕|咖啡|焦糖|brown/i, "#8A5A36", "棕色", true],
  [/黑|石墨|black/i, "#242321", "黑色", true],
  [/白|white/i, "#FFFFFF", "白色", false],
];

const FEATURE_HINT: Record<string, string[]> = {
  export: ["导出", "备份", "下载数据", "下载文件"],
  archive: ["归档", "清理已完成", "清理完成", "清理缺货"],
  insights: ["统计", "概览", "仪表盘", "数据看板", "完成率", "看板概览", "数据总览", "总结", "数据卡片", "数据统计"],
  budget: ["预算", "超支", "提醒"],
  chart: ["图表", "可视化", "环形图", "柱状图", "趋势图", "占比图", "支出占比", "支出结构"],
  goal: ["储蓄目标", "存钱目标", "存钱", "攒钱", "储蓄"],
  pick: ["帮我选", "随机推荐", "抽一本", "随机一首"],
  report: ["周报", "复盘", "周报卡", "复盘卡片"],
  quote: ["每日一句", "鼓励语", "鸡汤", "每日提醒", "今日一句"],
  service_manage: ["服务管理", "新增服务", "管理服务", "添加服务", "服务项目"],
  order_notes: ["取餐方式", "订单备注", "备注", "堂食", "外带", "口味", "忌口"],
  promo: ["满减", "优惠", "折扣", "促销", "优惠券"],
  pin: ["置顶"],
  search: ["搜索", "筛选", "过滤", "排序", "查找"],
  heatmap: ["热力图", "日历", "月度"],
};

function featureTokens(d: FeatureDef): string[] {
  const tokens = new Set<string>([d.title, ...(d.terms ?? []), ...(FEATURE_HINT[d.key] ?? [])]);
  d.title.split(/[与和、，,/／及]|的/).forEach((p) => {
    if (p.trim().length >= 2) tokens.add(p.trim());
  });
  return [...tokens].filter((t) => t.length >= 2 && t !== "状态流转" && t !== "新建" && t !== "编辑" && t !== "删除");
}

function parseColor(text: string): { hex: string; name: string } | null {
  for (const [re, hex, name] of COLOR_WORDS) if (re.test(text)) return { hex, name };
  return null;
}

function isLightColor(hex: string): boolean {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.64;
}

function validSelector(sel: string | null): sel is string {
  return !!sel && sel.length > 1 && sel.length < 400 && !/[{};<>@]/.test(sel) && !/<\/?script/i.test(sel);
}

function ensureOverrides($: CheerioDoc): AnyEl {
  let style = $("#morph-overrides");
  if (!style.length) {
    $("head").append('<style id="morph-overrides"></style>');
    style = $("#morph-overrides");
  }
  return style;
}

function addCss($: CheerioDoc, css: string): void {
  const style = ensureOverrides($);
  const prev = style.text();
  if (prev.includes(css)) return;
  style.text(`${prev}${prev.trim() ? "\n" : ""}${css}`);
}

function removeGate($: CheerioDoc, key: string): boolean {
  const gates = $("#morph-feature-gates");
  if (!gates.length) return false;
  const selector = `[data-morph-feature="${key}"]{display:none!important}`;
  const prev = gates.text();
  if (!prev.includes(selector)) return false;
  gates.text(prev.replace(selector, ""));
  return true;
}

function lockGate($: CheerioDoc, key: string): void {
  addCss($, `[data-morph-feature="${key}"]{display:none!important}`);
}

function replaceTextPreservingIcons($: CheerioDoc, el: AnyEl, newText: string): boolean {
  const contents = $(el).contents();
  const textNodes = contents.filter((_: number, node: AnyEl) => node.type === "text" && String(node.data ?? "").trim().length > 0);
  if (textNodes.length) {
    $(textNodes[0]).replaceWith(newText);
    if (textNodes.length > 1) textNodes.slice(1).remove();
    return true;
  }
  const child = $(el)
    .children("span,strong,em,small,b")
    .filter((_: number, node: AnyEl) => $(node).children().length === 0 && $(node).text().trim().length > 0)
    .first();
  if (child.length) {
    child.text(newText);
    return true;
  }
  if ($(el).children("svg").length === 0) {
    $(el).text(newText);
    return true;
  }
  return false;
}

function replaceTargetText($: CheerioDoc, selector: string, newText: string): boolean {
  const el = $(selector).first();
  if (!el.length) return false;
  const tag = String((el[0] as unknown as { tagName?: string }).tagName || "").toLowerCase();
  const directTags = ["h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "strong", "em", "b", "a", "button", "label", "li", "small", "div", "td", "th"];
  if (directTags.includes(tag) && (el.children().length === 0 || ["h1", "h2", "h3", "h4", "h5", "h6", "p", "button", "a", "label", "span", "strong"].includes(tag))) {
    if (replaceTextPreservingIcons($, el[0], newText)) return true;
  }
  const inner = el.find("h1,h2,h3,h4,h5,.task-title,.service-name,.book-title,.note-title,.drawer-title,.brand-text strong,.brand strong,.brand-btn span").first();
  if (inner.length && replaceTextPreservingIcons($, inner[0], newText)) return true;
  if (el.children().length === 0) return replaceTextPreservingIcons($, el[0], newText);
  return false;
}

function replaceGlobalText($: CheerioDoc, oldText: string, newText: string): boolean {
  let changed = false;
  $("body").find("*").each((_: number, el: AnyEl) => {
    if (["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName)) return;
    $(el)
      .contents()
      .filter((__: number, node: AnyEl) => node.type === "text" && String(node.data ?? "").includes(oldText))
      .each((__: number, node: AnyEl) => {
        node.data = String(node.data).split(oldText).join(newText);
        changed = true;
      });
  });
  return changed;
}

function buildOverrideRule(selector: string, property: string, hex: string, name: string): string {
  const light = isLightColor(hex);
  if (property === "background") {
    const extra = /button|btn|服务|标签/i.test(selector) ? `color:${light ? "#1f1a16" : "#ffffff"}!important;` : "";
    return `${selector}{background:${hex}!important;background-image:none!important;${extra}border-color:${hex}!important;}`;
  }
  if (property === "color") return `${selector}{color:${hex}!important;}`;
  if (property === "border") return `${selector}{border-color:${hex}!important;}`;
  return `${selector}{accent-color:${hex}!important;}`;
}

function applyGlobalColor($: CheerioDoc, hex: string): void {
  const deep = `color-mix(in srgb, ${hex} 80%, #000)`;
  addCss(
    $,
    `:root{--accent:${hex}!important;--accent-deep:${deep}!important;--accent-soft:color-mix(in srgb, ${hex} 14%, var(--surface))!important;--accent-faint:color-mix(in srgb, ${hex} 6%, var(--surface))!important;--on-accent:${isLightColor(hex) ? "#1b1612" : "#ffffff"}!important;}`,
  );
}

function applySizeStyle($: CheerioDoc, selector: string, text: string, label: string): boolean {
  const rules: string[] = [];
  const targetLabel = `${label} ${selector}`;
  const bigger = /大一点|更大|放大|太小|太小了|醒目|显眼|突出|不够明显|重点/.test(text);
  const smaller = /小一点|更小|缩小|太大/.test(text);
  if (bigger && !smaller) {
    if (/按钮|button|btn|add-btn|check-btn/i.test(targetLabel)) rules.push("font-size:1.05em!important", "padding:0.72em 1.3em!important", "font-weight:700!important", "box-shadow:0 8px 20px rgba(0,0,0,.16)!important", "transform:translateY(-1px)");
    else if (/标题|heading|h1|h2|h3|title/i.test(targetLabel)) rules.push("font-size:1.18em!important", "font-weight:800!important", "letter-spacing:-.02em!important");
    else rules.push("font-size:1.08em!important", "font-weight:650!important");
  }
  if (smaller) rules.push("font-size:.9em!important", "max-width:100%!important");
  if (/加粗|粗一点|加粗一点|更粗|bold/i.test(text)) rules.push("font-weight:800!important");
  if (/(更圆|圆角大|圆润一点|圆角一点)/.test(text)) rules.push("border-radius:18px!important");
  if (/不要圆角|直角|去掉圆角/.test(text)) rules.push("border-radius:0!important");
  if (/太挤|太紧|拥挤|有点挤|很挤|太窄/.test(text)) rules.push("padding:1.25em!important", "line-height:1.75!important", "gap:1em!important");
  else if (/留白|宽松|间距大|间距再|更舒展|更松/.test(text)) rules.push("padding:1.45em!important", "line-height:1.85!important", "gap:1.2em!important");
  if (/阴影|立体|浮起来/.test(text)) rules.push("box-shadow:0 14px 34px rgba(0,0,0,.18)!important", "transform:translateY(-2px)");
  if (/边框|描边|轮廓/.test(text)) rules.push("border:2px solid var(--accent)!important");
  if (/居中/.test(text)) rules.push("text-align:center!important", "margin-left:auto!important", "margin-right:auto!important");
  if (!rules.length) return false;
  addCss($, `${selector}{${rules.join(";")}}`);
  return true;
}

/** Deterministically apply common on-canvas feedback for the offline demo engine. */
export function applyDemoPatches(html: string, items: WorkItem[], spec: ArchetypeSpec): DemoPatchResult {
  const $ = cheerio.load(html);
  const applied: string[] = [];
  const unhandled: string[] = [];
  const enabledFeatures = new Set<string>();
  const disabledFeatures = new Set<string>();
  const defs = new Map(spec.features.map((f) => [f.key, f]));

  for (const item of items) {
    const text = `${item.title} ${item.description}`.trim();
    const target = validSelector(item.targetSelector) ? item.targetSelector : null;
    let changed = false;
    const done = (note: string) => {
      if (!changed || !applied.includes(note)) applied.push(note);
      changed = true;
    };

    // 1. Remove / hide requested things.
    const removeIntent = /去掉|删掉|删除掉|删除|移除|隐藏|不要显示|不想要|拿掉|关掉|去除/.test(text);
    if (removeIntent) {
      if (target) {
        addCss($, `${target}{display:none!important}`);
        done(`隐藏了选中的元素（${item.targetLabel ?? "页面元素"}）`);
      } else {
        for (const d of spec.features) {
          if (featureTokens(d).some((t) => text.includes(t))) {
            lockGate($, d.key);
            disabledFeatures.add(d.key);
            done(`隐藏了「${d.title}」入口`);
          }
        }
      }
    }

    // 2. Enable feature intents.
    const addIntent = /增加|添加|加上|加入|新增|想要|要有|支持|补充|需要|多一个|加一个|加个|来一个|再加|还要|希望有|提供|开启|打开|恢复/.test(text);
    if (addIntent) {
      for (const d of spec.features) {
        if (!featureTokens(d).some((t) => text.includes(t))) continue;
        if (enabledFeatures.has(d.key) || disabledFeatures.has(d.key)) continue;
        const gates = $("#morph-feature-gates");
        const isGatedNow = gates.length > 0 && gates.text().includes(`[data-morph-feature="${d.key}"]{display:none!important}`);
        if (isGatedNow) {
          removeGate($, d.key);
          enabledFeatures.add(d.key);
          done(`启用并展示了「${d.title}」`);
        } else {
          // Already visible: make sure it is not accidentally counted as an add.
          continue;
        }
      }
      if (!target && /导出|备份|下载数据/.test(text) && !spec.features.some((d) => d.key === "export")) {
        // All demo templates already ship an export hook; this is a safety net.
        done("已记录导出诉求");
      }
    }

    // 3. Colour adjustments.
    const colorPick = parseColor(text);
    if (colorPick && /颜色|配色|色调|主色|主题|背景|底色|按钮|文字|字体|强调|换成|改成|改为|变成|色/.test(text)) {
      const globalIntent = !target || /主色|主题色|整体|全局|全站|配色|色调|风格/.test(text);
      if (globalIntent) {
        applyGlobalColor($, colorPick.hex);
        done(`将整体强调色调整为${colorPick.name}`);
      } else if (target) {
        let prop: "background" | "color" | "border" = "background";
        const label = `${item.targetLabel ?? ""} ${target}`;
        if (/背景|底色/.test(text)) prop = "background";
        else if (/文字|字体颜色|字色|标题颜色|文字颜色/.test(text)) prop = "color";
        else if (/边框|描边/.test(text)) prop = "border";
        else if (/标题|heading|h1|h2|h3|paragraph|文本|文字|span|strong|标题|段落|说明/.test(label)) prop = "color";
        else prop = "background";
        addCss($, buildOverrideRule(target, prop, colorPick.hex, colorPick.name));
        done(`把选中元素的${prop === "background" ? "背景" : prop === "color" ? "文字" : "边框"}调整为${colorPick.name}`);
      }
    }

    // 4. Sizing, spacing and emphasis on a selected element.
    if (target && applySizeStyle($, target, text, item.targetLabel ?? "")) {
      done("优化了选中元素的尺寸、留白或强调层级");
    }

    // 5. Text replacement.
    const explicitChange = text.match(/(?:改成|改为|换成|替换为|变成|改叫|写成)\s*[「“"'『《]([^」”"'』》]+)[」”"'』》]/);
    const plainChange = text.match(/(?:改成|改为|换成|替换为|变成|改叫|写成)\s*([^，。,.；;！!？?\n]+)/);
    const replacePattern = explicitChange || plainChange;
    const quotedOld = text.match(/[「“"'『]([^」”"'』]+)[」”"'』]\s*(?:改成|改为|换成|替换为|变成)/);
    const colorLike = colorPick && /颜色|配色|色调|主色|主题|背景|底色|文字颜色|字色|强调色/.test(text);
    if (replacePattern?.[1] && !colorLike) {
      let newText = replacePattern[1].trim();
      // Phrases like "把标题改成更温暖的语气" are open-ended copywriting, handled with a light fallback below.
      if (!/(更|语气|风格|感觉|一点|一些)/.test(newText) || explicitChange) {
        if (quotedOld?.[1]) {
          if (replaceGlobalText($, quotedOld[1], newText)) done(`将文案「${truncate(quotedOld[1], 12)}」改为「${truncate(newText, 16)}」`);
          else if (target && replaceTargetText($, target, newText)) done(`更新了选中元素的文案为「${truncate(newText, 16)}」`);
        } else if (target) {
          if (replaceTargetText($, target, newText)) done(`将选中元素文案改为「${truncate(newText, 16)}」`);
        } else {
          // No selector: if old text before "改成" is identifiable and short, replace that literal.
          const before = text.split(/(?:改成|改为|换成|替换为|变成|改叫|写成)/)[0].replace(/^.*?(?:把|将)/, "").replace(/[「“"'『》」”]/g, "").replace(/(?:标题|文案|文字|按钮文字|内容|名称)\s*$/, "").trim();
          if (before.length >= 2 && before.length <= 24 && replaceGlobalText($, before, newText)) done(`将页面文案「${truncate(before, 12)}」改为「${truncate(newText, 16)}」`);
        }
      }
    } else if (!replacePattern && target && !colorPick && !addIntent && !removeIntent && text.length <= 32 && !/大一点|小一点|太挤|太紧|加粗|圆角|阴影|边框|换个|优化|不好看|太丑|不满意|不对|奇怪|按钮|颜色|布局|样式|文案|标题|字体|间距|留白/.test(text)) {
      // A short bare suggestion while pointing at an element is treated as replacement copy.
      if (replaceTargetText($, target, text.trim())) done(`将选中元素文案改为「${truncate(text.trim(), 16)}」`);
    }

    // 6. App rename.
    const rename = text.match(/(?:改名为|更名为|名字(?:改成|改为|换成)|应用名(?:改成|改为)|命名为)\s*[「“"'《]?([^，。,.；;！!？?\n」”"'》]{2,16})/);
    if (rename?.[1]) {
      const newName = rename[1].trim();
      $("title").text(`${newName} · ${spec.label}`);
      let any = false;
      $(".brand-text strong,.brand strong,.brand-btn span:not(.brand-mark),.nav-brand strong,.brand-mini").each((_: number, el: AnyEl) => {
        if ($(el).attr("class")?.includes("brand-mark")) return;
        if ($(el).children("svg").length === 0 && $(el).text().trim()) {
          $(el).text(newName);
          any = true;
        }
      });
      if (!any) {
        $(".brand-text strong,.brand strong,.brand-btn span,.brand-mini").first().text(newName);
      }
      done(`应用更名为「${newName}」`);
    }

    // 7. Target-specific generic feedback fallback: give the selected element a refined emphasis.
    if (!changed && target) {
      const polish: string[] = [];
      if (/不好看|太丑|不满意|生硬|老气|奇怪|不协调|不够精致|粗糙|再优化|美化/.test(text)) {
        polish.push("border-radius:16px!important", "box-shadow:0 12px 30px color-mix(in srgb,var(--accent) 18%,transparent)!important", "border-color:color-mix(in srgb,var(--accent) 36%,var(--line))!important", "transition:transform .2s ease,box-shadow .2s ease!important");
      } else if (/不够明显|没看到|找不到|不显眼|容易被忽略/.test(text)) {
        polish.push("outline:2px solid var(--accent)!important", "outline-offset:3px!important", "box-shadow:0 0 0 6px var(--accent-soft)!important");
      }
      if (polish.length) {
        addCss($, `${target}{${polish.join(";")}}`);
        done(`优化了选中元素（${item.targetLabel ?? "页面元素"}）的视觉表现`);
      }
    }

    if (!changed) unhandled.push(item.description || item.title);
  }

  if (applied.length === 0 && unhandled.length > 0) {
    throw new DemoPatchError(
      `演示引擎暂时无法把这条意见转成确定性修改：「${truncate(unhandled[0], 42)}」。你的意见已保留；请尝试更具体的批注（例如「改成…」「主色改成深蓝」「按钮大一点」「增加导出功能」），或在 AI 引擎设置中接入真实模型进行开放式改版。`,
    );
  }

  let out = $.html();
  // Normalise doctype.
  out = out.replace(/^\s*<!DOCTYPE html>\s*/i, "");
  out = `<!DOCTYPE html>\n${out}`;
  return { html: out, applied, unhandled, enabledFeatures: [...enabledFeatures], disabledFeatures: [...disabledFeatures] };
}

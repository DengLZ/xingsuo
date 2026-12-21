import type { Theme } from "../themes";
import { BASE_CSS, dateOffset, escHtml, featureGates, htmlDocument, icon, iconMapScript, scriptJson, themeCssVars } from "./shared";
import type { EngineArgs } from "./studio";

interface ProductSeed {
  id: string;
  name: string;
  category: string;
  price: number;
  blurb: string;
  stock: number;
  tag: string;
  color1: string;
  color2: string;
  icon: string;
}

function productsForPrompt(prompt: string): ProductSeed[] {
  const p = prompt;
  if (/花|花艺|花束|花店|绿植|植物/.test(p)) {
    return [
      { id: "s1", name: "春日郁金香花束", category: "春日花束", price: 128, blurb: "当季郁金香与尤加利叶，把春天包进牛皮纸里。", stock: 12, tag: "主理人推荐", color1: "#E8A0A6", color2: "#A95363", icon: "heart" },
      { id: "s2", name: "奶油色洋桔梗", category: "日常瓶花", price: 88, blurb: "温柔奶油色系，适合放在餐桌或床头的一小束。", stock: 9, tag: "人气", color1: "#E9D8BB", color2: "#B79268", icon: "sun" },
      { id: "s3", name: "白色马蹄莲", category: "日常瓶花", price: 168, blurb: "线条干净利落，安静又有力量的一束白。", stock: 6, tag: "气质款", color1: "#D9DDD6", color2: "#809180", icon: "leaf" },
      { id: "s4", name: "迷你多肉盆栽", category: "绿植盆栽", price: 38, blurb: "好打理的桌面小伙伴，附赠养护小卡片。", stock: 20, tag: "新手友好", color1: "#B8CBA6", color2: "#5E7C62", icon: "leaf" },
      { id: "s5", name: "尤加利叶花环", category: "春日花束", price: 58, blurb: "灰绿色尤加利叶手工编织，可以自然风干长久保存。", stock: 7, tag: "手作", color1: "#A8BBAE", color2: "#5F786C", icon: "sparkles" },
      { id: "s6", name: "周末花艺体验课", category: "手作体验", price: 198, blurb: "两小时花艺入门，把亲手做的花束带回家。", stock: 5, tag: "限定", color1: "#E4B2A0", color2: "#A25F4F", icon: "sparkles" },
    ];
  }
  if (/奶茶|饮品|果茶|咖啡|咖啡馆|咖啡店|手冲|拿铁|烘焙|面包|可颂|甜点|蛋糕|贝果/.test(p) && !/烘焙|面包|可颂|贝果/.test(p)) {
    if (/奶茶|饮品|果茶/.test(p) && !/咖啡|拿铁/.test(p)) {
      return [
        { id: "s1", name: "黑糖珍珠鲜奶", category: "鲜奶茶", price: 22, blurb: "现熬黑糖挂壁，搭配 Q 弹珍珠与冰博克鲜奶。", stock: 40, tag: "招牌", color1: "#C99970", color2: "#6B4533", icon: "coffee" },
        { id: "s2", name: "茉莉奶绿", category: "鲜奶茶", price: 18, blurb: "七窨茉莉茶底，入口是清清爽爽的花香。", stock: 35, tag: "清爽", color1: "#A8C4A0", color2: "#52745B", icon: "leaf" },
        { id: "s3", name: "杨枝甘露", category: "鲜果茶", price: 24, blurb: "当季芒果、西柚粒与椰浆，满满一杯热带阳光。", stock: 22, tag: "人气", color1: "#F3C86B", color2: "#D77A3E", icon: "sun" },
        { id: "s4", name: "芝士葡萄冰沙", category: "鲜果茶", price: 26, blurb: "整颗巨峰葡萄打成的绵密冰沙，顶上一层咸芝士。", stock: 14, tag: "新品", color1: "#B8A2D9", color2: "#69558F", icon: "sparkles" },
        { id: "s5", name: "桂花酒酿奶茶", category: "限定特调", price: 20, blurb: "米酒的微醺香气遇上桂花，暖暖的一杯。", stock: 9, tag: "季节限定", color1: "#E7CA8C", color2: "#AB7B46", icon: "heart" },
        { id: "s6", name: "手打柠檬茶", category: "鲜果茶", price: 16, blurb: "香水柠檬手工捶打，茶香与酸爽平衡得刚刚好。", stock: 30, tag: "解渴", color1: "#D8E28D", color2: "#7A9149", icon: "leaf" },
      ];
    }
    if (/烘焙|面包|可颂|贝果/.test(p) && !/咖啡|拿铁|手冲/.test(p)) {
      return [
        { id: "s1", name: "海盐黄油卷", category: "现烤面包", price: 12, blurb: "外脆内软的法式小面包，黄油香气很足。", stock: 32, tag: "招牌", color1: "#E7C48C", color2: "#A56B3C", icon: "sun" },
        { id: "s2", name: "开心果可颂", category: "现烤面包", price: 22, blurb: "层层酥皮夹入开心果奶油，每天限量两炉。", stock: 16, tag: "人气", color1: "#B9C98E", color2: "#6E855B", icon: "sparkles" },
        { id: "s3", name: "无花果乡村欧包", category: "现烤面包", price: 28, blurb: "天然酵母慢发酵，麦香里有无花果的微甜。", stock: 10, tag: "手作", color1: "#C89D82", color2: "#7C5545", icon: "leaf" },
        { id: "s4", name: "伯爵红茶巴斯克", category: "手作甜点", price: 36, blurb: "茶香浓郁的半熟芝士，冷藏后风味更佳。", stock: 8, tag: "每日限量", color1: "#E0B58C", color2: "#9A674F", icon: "heart" },
        { id: "s5", name: "肉桂苹果派", category: "手作甜点", price: 26, blurb: "焦糖苹果粒与肉桂，是秋天该有的味道。", stock: 12, tag: "现烤", color1: "#DDA477", color2: "#9A573B", icon: "sun" },
        { id: "s6", name: "冷萃燕麦拿铁", category: "咖啡饮品", price: 30, blurb: "十二小时冷萃咖啡，搭配燕麦奶的顺滑。", stock: 18, tag: "搭配推荐", color1: "#B8957D", color2: "#5F4334", icon: "coffee" },
      ];
    }
    return [
      { id: "s1", name: "海盐焦糖拿铁", category: "咖啡饮品", price: 32, blurb: "深烘浓缩与海盐奶盖，甜咸在杯口刚好平衡。", stock: 28, tag: "店长推荐", color1: "#C88B5D", color2: "#6E4634", icon: "coffee" },
      { id: "s2", name: "桂花燕麦拿铁", category: "季节限定", price: 34, blurb: "燕麦奶的谷物香，接住一缕秋天的桂花。", stock: 19, tag: "新品", color1: "#D9B65B", color2: "#9C7A43", icon: "leaf" },
      { id: "s3", name: "手冲耶加雪菲", category: "咖啡饮品", price: 38, blurb: "柑橘与白花的明亮酸质，适合慢慢喝。", stock: 12, tag: "人气", color1: "#E5B27A", color2: "#8A5B3B", icon: "sun" },
      { id: "s4", name: "伯爵红茶巴斯克", category: "手作甜点", price: 36, blurb: "茶香浓郁的半熟芝士，冷藏后风味更佳。", stock: 8, tag: "每日限量", color1: "#E0B58C", color2: "#9A674F", icon: "sparkles" },
      { id: "s5", name: "开心果可颂", category: "手作甜点", price: 26, blurb: "层层酥皮裹着开心果奶油，每天限量出炉。", stock: 15, tag: "每日现烤", color1: "#B8C88B", color2: "#6E8558", icon: "heart" },
      { id: "s6", name: "冷萃气泡美式", category: "咖啡饮品", price: 30, blurb: "十二小时冷萃，加入气泡水，清爽不苦涩。", stock: 22, tag: "清爽", color1: "#A7836B", color2: "#51372C", icon: "coffee" },
    ];
  }
  return [
    { id: "s1", name: "主理人精选礼盒", category: "招牌推荐", price: 128, blurb: "把店里最受欢迎的几样装进一份体面的心意里。", stock: 18, tag: "招牌", color1: "#D9A477", color2: "#8E5B42", icon: "bag" },
    { id: "s2", name: "招牌手作单品", category: "招牌推荐", price: 39, blurb: "每天小批量制作，用料简单却经得起细尝。", stock: 26, tag: "人气", color1: "#E4C28D", color2: "#A2724C", icon: "sparkles" },
    { id: "s3", name: "季节限定礼盒", category: "季节限定", price: 168, blurb: "只在当季出现的一次相遇，售完就要等明年。", stock: 7, tag: "限定", color1: "#C8AE9B", color2: "#7D6053", icon: "heart" },
    { id: "s4", name: "日常小物", category: "招牌推荐", price: 29, blurb: "不贵重，却能让平常的一天多一点被照顾的感觉。", stock: 40, tag: "轻巧", color1: "#B9CAA5", color2: "#688263", icon: "leaf" },
    { id: "s5", name: "手作体验套装", category: "季节限定", price: 88, blurb: "把制作的过程也带回家，适合一个慢下来的周末。", stock: 10, tag: "可带走", color1: "#D8B1A4", color2: "#975F58", icon: "sun" },
    { id: "s6", name: "店长推荐套餐", category: "招牌推荐", price: 99, blurb: "第一次来不知道选什么？把选择交给店长吧。", stock: 14, tag: "搭配推荐", color1: "#D2A56F", color2: "#825B3C", icon: "bag" },
  ];
}

const rid = () => Math.random().toString(36).slice(2, 8);

function buildShopSeed(products: ProductSeed[], appName: string, promoOn: boolean) {
  const today = dateOffset(0);
  const yesterday = dateOffset(-1);
  const p = (id: string) => products.find((x) => x.id === id) ?? products[0];
  const snapshot = (id: string, qty: number) => {
    const x = p(id);
    return { productId: x.id, name: x.name, price: x.price, qty, icon: x.icon, color1: x.color1 };
  };
  const mk = (seq: number, date: string, time: string, customerName: string, items: Array<{ productId: string; qty: number }>, status: string, pickup: string, notes: string) => {
    const rows = items.map((it) => snapshot(it.productId, it.qty));
    const subtotal = rows.reduce((s, r) => s + r.price * r.qty, 0);
    const discount = promoOn && subtotal >= 88 ? 10 : 0;
    const d = new Date(`${date}T${time}:00`);
    return { id: `seed_order_${seq}`, orderNo: `${appName.replace(/\s+/g, "").slice(0, 2)}-${date.slice(5, 7)}${date.slice(8, 10)}-${String(seq).padStart(3, "0")}`, items: rows, subtotal, discount, total: subtotal - discount, customerName, pickup, notes, status, createdAt: d.toISOString() };
  };
  const orders = [
    mk(1, yesterday, "16:20", "陈可", [{ productId: "s1", qty: 1 }, { productId: "s5", qty: 1 }], "done", "到店自取", "奶油少一点，谢谢。"),
    mk(2, today, "09:42", "苏木", [{ productId: "s1", qty: 1 }, { productId: "s5", qty: 1 }], "done", "堂食", "燕麦奶换常规奶。"),
    mk(3, today, "10:18", "林溪", [{ productId: "s2", qty: 2 }, { productId: "s4", qty: 1 }], "done", "到店自取", ""),
    mk(4, today, "11:05", "周予", [{ productId: "s1", qty: 1 }, { productId: "s2", qty: 1 }, { productId: "s4", qty: 1 }], "making", "到店自取", "其中一杯做热饮，谢谢。"),
    mk(5, today, "11:26", "许澄", [{ productId: "s3", qty: 1 }, { productId: "s5", qty: 2 }], "new", "堂食", "可颂帮忙加热一下～"),
  ];
  return { products: products.map((x) => ({ ...x })), orders, cart: {}, promo: { threshold: 88, discount: 10 }, meta: { sequence: 6 } };
}

const SHOP_CSS = `
body{background:var(--bg);background-image:radial-gradient(circle at 90% -6%,var(--accent-faint),transparent 36%),radial-gradient(circle at 4% 46%,color-mix(in srgb,var(--accent-2) 9%,transparent),transparent 26%)}
.topnav{position:sticky;top:0;z-index:30;height:74px;display:flex;align-items:center;gap:18px;padding:0 32px;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border-bottom:1px solid var(--line)}
.brand-btn{display:flex;align-items:center;gap:10px;font-family:var(--font-serif);font-size:22px;font-weight:700;letter-spacing:-.01em;white-space:nowrap}
.brand-mark{width:36px;height:36px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;flex:none;box-shadow:0 6px 14px color-mix(in srgb,var(--accent) 25%,transparent)}
.nav-tabs{display:flex;align-items:center;gap:3px;margin:0 auto;background:var(--surface2);padding:4px;border-radius:999px}
.nav-tab{padding:7px 15px;border-radius:999px;font-size:12.5px;font-weight:650;color:var(--muted);display:inline-flex;align-items:center;gap:6px;transition:.18s;white-space:nowrap}
.nav-tab:hover{color:var(--ink)}
.nav-tab.active{background:var(--surface);color:var(--ink);box-shadow:0 2px 8px rgba(0,0,0,.07)}
.nav-tab .dot{min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:var(--accent);color:var(--on-accent);font-family:var(--font-mono);font-size:9px;display:inline-grid;place-items:center;font-weight:600}
.nav-right{display:flex;align-items:center;gap:8px;margin-left:auto}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 16px;border-radius:12px;font-size:13px;font-weight:650;white-space:nowrap;transition:.18s;border:1px solid transparent}
.btn:active{transform:translateY(1px)}
.btn.primary{background:var(--accent);color:var(--on-accent);box-shadow:0 8px 18px color-mix(in srgb,var(--accent) 24%,transparent)}
.btn.primary:hover{filter:brightness(1.05);transform:translateY(-1px)}
.btn.ghost{background:var(--surface);border-color:var(--line);color:var(--ink);box-shadow:var(--shadow-soft)}
.btn.ghost:hover{border-color:var(--accent);color:var(--accent-deep)}
.btn.soft{background:var(--accent-soft);color:var(--accent-deep);border-color:transparent}
.btn.soft:hover{background:var(--accent);color:var(--on-accent)}
.btn.sm{height:32px;padding:0 11px;border-radius:9px;font-size:12px}
.btn:disabled{opacity:.45;cursor:not-allowed;box-shadow:none;transform:none;filter:none}
.cart-btn{display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 13px 0 15px;border-radius:999px;background:var(--ink);color:var(--surface);font-size:12.5px;font-weight:650;transition:.18s}
.cart-btn:hover{transform:translateY(-1px);box-shadow:0 8px 18px rgba(0,0,0,.16)}
.cart-btn .cart-count{min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--accent);color:var(--on-accent);font-family:var(--font-mono);font-size:10px;display:inline-grid;place-items:center;font-weight:600}
.icon-btn{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;color:var(--muted);transition:.18s;flex:none}
.icon-btn:hover{background:var(--surface2);color:var(--ink)}
.main{max-width:1220px;margin:0 auto;padding:0 32px 72px;min-height:calc(100vh - 74px)}
.store-hero{position:relative;overflow:hidden;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:26px;align-items:center;background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 10px);padding:44px 46px;margin:24px 0 32px;box-shadow:var(--shadow);min-height:348px;animation:morphIn .5s both}
.store-hero::before{content:"";position:absolute;left:-80px;bottom:-130px;width:280px;height:280px;border-radius:50%;background:var(--accent-faint);pointer-events:none}
.kicker{display:inline-flex;align-items:center;gap:7px;font-family:var(--font-mono);font-size:10.5px;letter-spacing:.15em;color:var(--accent-deep);font-weight:650;margin-bottom:15px}
.theme-dark .kicker{color:var(--accent)}
.store-hero h1{font-family:var(--font-serif);font-size:clamp(36px,4.7vw,57px);line-height:1.15;letter-spacing:-.045em;font-weight:700;position:relative;z-index:1;text-wrap:balance}
.store-hero h1 em{font-style:italic;color:var(--accent-deep)}
.theme-dark .store-hero h1 em{color:var(--accent)}
.store-hero .lead{font-size:14px;line-height:1.85;color:var(--muted);margin-top:16px;max-width:440px;position:relative;z-index:1}
.store-pills{display:flex;gap:8px;flex-wrap:wrap;margin-top:22px;position:relative;z-index:1}
.store-pill{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:var(--bg);border:1px solid var(--line);font-size:11.5px;color:var(--muted);font-weight:550}
.store-pill svg{color:var(--accent-deep)}
.store-art{position:relative;height:280px;min-width:240px}
.art-arch{position:absolute;right:8px;top:0;width:250px;height:292px;border-radius:150px 150px 28px 28px;background:linear-gradient(160deg,var(--accent),color-mix(in srgb,var(--accent) 55%,#2d160c));overflow:hidden;box-shadow:0 28px 52px color-mix(in srgb,var(--accent) 28%,transparent)}
.art-arch::before{content:"";position:absolute;left:-38px;top:50px;width:190px;height:190px;border-radius:50%;background:rgba(255,255,255,.1)}
.art-arch::after{content:"";position:absolute;right:-28px;bottom:-32px;width:150px;height:150px;border-radius:50%;border:22px solid rgba(255,255,255,.12)}
.art-sun{position:absolute;right:52px;top:35px;width:42px;height:42px;border-radius:50%;background:color-mix(in srgb,var(--accent-2) 75%,#fff);box-shadow:0 0 0 9px rgba(255,255,255,.1);z-index:1}
.art-steam{position:absolute;left:105px;top:58px;display:flex;gap:9px;z-index:2}
.art-steam i{display:block;width:4px;height:34px;border-radius:99px;background:rgba(255,255,255,.45);animation:steam 2.8s ease-in-out infinite}
.art-steam i:nth-child(2){height:44px;margin-top:-8px;animation-delay:.5s}
.art-steam i:nth-child(3){height:28px;animation-delay:1s}
@keyframes steam{0%,100%{transform:translateY(0) scaleY(1);opacity:.42}50%{transform:translateY(-7px) scaleY(1.12);opacity:.8}}
.art-cup{position:absolute;left:73px;top:112px;width:106px;height:90px;background:var(--surface);border-radius:10px 10px 38px 38px;z-index:2;box-shadow:inset 0 -12px 0 rgba(0,0,0,.06),0 14px 22px rgba(0,0,0,.16)}
.art-cup::before{content:"";position:absolute;left:-9px;top:-11px;width:112px;height:23px;border-radius:9px;background:color-mix(in srgb,var(--surface) 78%,var(--accent-2));box-shadow:0 3px 0 rgba(0,0,0,.06)}
.art-cup::after{content:"";position:absolute;right:-26px;top:16px;width:34px;height:42px;border-radius:0 22px 22px 0;border:10px solid var(--surface);border-left:none;z-index:-1}
.art-band{position:absolute;left:73px;top:152px;width:106px;height:26px;background:color-mix(in srgb,var(--accent-2) 78%,#fff);z-index:3;display:grid;place-items:center;font-family:var(--font-serif);font-size:11px;letter-spacing:.12em;color:#2a1c12}
.art-saucer{position:absolute;left:52px;top:212px;width:148px;height:19px;border-radius:50%;background:color-mix(in srgb,var(--surface) 86%,var(--accent));opacity:.9;z-index:1;box-shadow:0 10px 16px rgba(0,0,0,.16)}
.note-card{position:absolute;left:0;bottom:5px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 15px;box-shadow:var(--shadow);transform:rotate(-5deg);z-index:4;max-width:170px;animation:noteFloat 5s ease-in-out infinite}
@keyframes noteFloat{0%,100%{transform:rotate(-5deg) translateY(0)}50%{transform:rotate(-3.5deg) translateY(-5px)}}
.note-card .n-kicker{font-family:var(--font-mono);font-size:9px;letter-spacing:.14em;color:var(--accent-deep);margin-bottom:4px}
.note-card strong{display:block;font-family:var(--font-serif);font-size:16px;font-weight:700;line-height:1.35}
.note-card span{display:block;font-size:10.5px;color:var(--muted);margin-top:4px;line-height:1.5}
.menu-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:17px;flex-wrap:wrap}
.menu-title{font-family:var(--font-serif);font-size:30px;font-weight:700;letter-spacing:-.03em;line-height:1.2}
.menu-sub{font-size:12.5px;color:var(--muted);margin-top:6px;line-height:1.65}
.menu-tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.search-box{display:flex;align-items:center;gap:8px;height:38px;width:220px;background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:0 13px;color:var(--muted);transition:.16s}
.search-box:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.search-box input{flex:1;min-width:0;border:none;background:transparent;font-size:12.5px;color:var(--ink)}
.cat-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px}
.chip{padding:7px 14px;border-radius:999px;font-size:12px;font-weight:550;color:var(--muted);background:var(--surface);border:1px solid var(--line);transition:.16s;display:inline-flex;align-items:center;gap:6px}
.chip:hover{color:var(--ink);border-color:var(--muted)}
.chip.active{background:var(--ink);border-color:var(--ink);color:var(--surface)}
.chip .chip-count{font-family:var(--font-mono);font-size:10px;opacity:.6}
.product-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:19px;margin-bottom:34px}
.product-card{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 2px);overflow:hidden;display:flex;flex-direction:column;box-shadow:var(--shadow-soft);transition:.24s;animation:morphIn .4s both}
.product-card:hover{transform:translateY(-4px);box-shadow:var(--shadow);border-color:color-mix(in srgb,var(--accent) 30%,var(--line))}
.product-visual{height:174px;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.9)}
.product-visual::before{content:"";position:absolute;left:-36px;bottom:-56px;width:170px;height:170px;border-radius:50%;background:rgba(255,255,255,.11)}
.product-visual::after{content:"";position:absolute;right:-30px;top:-38px;width:140px;height:140px;border-radius:50%;border:24px solid rgba(255,255,255,.1)}
.product-visual svg{width:62px;height:62px;stroke-width:1.3;position:relative;z-index:1;filter:drop-shadow(0 8px 14px rgba(0,0,0,.15));transition:.3s}
.product-card:hover .product-visual svg{transform:scale(1.08) rotate(-4deg)}
.product-tag{position:absolute;left:13px;top:13px;z-index:2;padding:4px 9px;border-radius:999px;background:rgba(255,255,255,.22);border:1px solid rgba(255,255,255,.3);color:#fff;font-size:10.5px;font-weight:600;backdrop-filter:blur(6px);letter-spacing:.02em}
.product-cat{position:absolute;right:13px;bottom:11px;z-index:2;font-family:var(--font-mono);font-size:9.5px;letter-spacing:.08em;color:rgba(255,255,255,.8)}
.soldout-veil{position:absolute;inset:0;background:rgba(20,15,12,.46);display:grid;place-items:center;z-index:3;color:#fff;font-family:var(--font-serif);font-size:20px;letter-spacing:.12em;backdrop-filter:blur(2px)}
.product-body{padding:17px 17px 16px;display:flex;flex-direction:column;flex:1}
.product-name{font-size:16px;font-weight:730;letter-spacing:-.015em;line-height:1.4}
.product-blurb{font-size:12px;color:var(--muted);line-height:1.7;margin-top:6px;flex:1}
.product-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding-top:13px;border-top:1px dashed var(--line)}
.product-price{font-family:var(--font-latin);font-size:20px;font-weight:750;letter-spacing:-.03em}
.product-price small{font-family:var(--font-sans);font-size:10px;font-weight:500;color:var(--muted);margin-left:3px;letter-spacing:0}
.add-btn{display:inline-flex;align-items:center;gap:5px;height:36px;padding:0 13px;border-radius:999px;background:var(--accent-soft);color:var(--accent-deep);font-size:12px;font-weight:680;transition:.18s}
.add-btn:hover{background:var(--accent);color:var(--on-accent);transform:translateY(-1px)}
.add-btn:disabled{background:var(--surface2);color:var(--muted);cursor:not-allowed;transform:none}
.incart-note{font-size:10.5px;color:var(--ok);font-weight:600;margin-top:8px;display:flex;align-items:center;gap:4px}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:54px 24px;background:var(--surface);border:1.5px dashed var(--line);border-radius:var(--radius);color:var(--muted);grid-column:1/-1}
.empty-icon{width:56px;height:56px;border-radius:18px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center;margin-bottom:14px}
.empty h3{font-size:16px;color:var(--ink);font-weight:700;margin-bottom:6px}
.empty p{font-size:12.5px;max-width:320px;line-height:1.75;margin-bottom:16px}
.store-foot{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-top:22px;border-top:1px solid var(--line);flex-wrap:wrap;font-size:11.5px;color:var(--muted)}
.store-foot .brand-mini{display:flex;align-items:center;gap:8px;font-family:var(--font-serif);font-size:15px;color:var(--ink)}
.owner-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;padding:33px 0 21px;flex-wrap:wrap}
.owner-head .kicker{margin-bottom:9px}
.owner-head h1{font-family:var(--font-serif);font-size:clamp(30px,4vw,44px);font-weight:700;letter-spacing:-.035em;line-height:1.2}
.owner-head p{font-size:13px;color:var(--muted);margin-top:9px;line-height:1.7}
.owner-actions{display:flex;align-items:center;gap:8px}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:19px}
.stat-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:17px 18px 15px;position:relative;overflow:hidden;box-shadow:var(--shadow-soft);animation:morphIn .4s both}
.stat-card::after{content:"";position:absolute;right:-28px;top:-28px;width:88px;height:88px;border-radius:50%;background:var(--accent-faint)}
.stat-top{display:flex;align-items:center;justify-content:space-between;color:var(--muted);font-size:12px;margin-bottom:9px;position:relative;z-index:1}
.stat-icon{width:32px;height:32px;border-radius:10px;background:var(--accent-soft);color:var(--accent-deep);display:grid;place-items:center}
.stat-value{font-family:var(--font-latin);font-size:27px;line-height:1.15;font-weight:750;letter-spacing:-.035em;position:relative;z-index:1;font-variant-numeric:tabular-nums;white-space:nowrap}
.stat-value.small{font-family:var(--font-sans);font-size:19px;letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis}
.stat-hint{font-size:11.5px;color:var(--muted);margin-top:6px;line-height:1.55}
.order-filters{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:17px}
.order-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:15px;align-items:start}
.order-card{background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 2px);padding:18px 19px 16px;box-shadow:var(--shadow-soft);animation:morphIn .36s both;position:relative;overflow:hidden}
.order-card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--status-color,var(--line))}
.order-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:13px}
.order-no{font-family:var(--font-mono);font-size:11px;font-weight:650;color:var(--ink);letter-spacing:.02em}
.order-time{font-size:11px;color:var(--muted);margin-left:8px}
.status-badge{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;font-size:10.5px;font-weight:650;white-space:nowrap}
.status-badge i{width:5px;height:5px;border-radius:50%;background:currentColor}
.order-customer{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.cust-avatar{width:35px;height:35px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff;flex:none}
.cust-info{flex:1;min-width:0}
.cust-info strong{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:700;flex-wrap:wrap}
.cust-info span{display:block;font-size:11px;color:var(--muted);margin-top:2px;line-height:1.55}
.pickup-tag{font-size:10px;font-weight:550;color:var(--muted);background:var(--surface2);padding:2px 7px;border-radius:6px}
.order-total{font-family:var(--font-latin);font-size:21px;font-weight:750;letter-spacing:-.03em;white-space:nowrap}
.order-items{border-top:1px dashed var(--line);border-bottom:1px dashed var(--line);padding:11px 0;display:flex;flex-direction:column;gap:8px;margin-bottom:12px}
.order-item{display:flex;align-items:center;gap:8px;font-size:12.5px}
.oi-qty{font-family:var(--font-mono);font-size:10.5px;color:var(--muted);min-width:24px}
.oi-name{flex:1;font-weight:550;color:var(--ink)}
.oi-price{font-family:var(--font-latin);color:var(--muted);font-variant-numeric:tabular-nums}
.order-note{font-size:11.5px;color:var(--muted);background:var(--bg);border-radius:9px;padding:8px 10px;line-height:1.65;margin-bottom:12px;display:flex;gap:6px;align-items:flex-start}
.order-note svg{flex:none;margin-top:1px}
.order-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.order-discount{font-size:10.5px;color:var(--accent-deep)}
.order-actions{display:flex;align-items:center;gap:6px;margin-left:auto}
.order-done{font-size:11px;color:var(--muted)}
.overlay{position:fixed;inset:0;background:rgba(20,13,8,.4);backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:.25s;z-index:45}
.overlay.open{opacity:1;pointer-events:auto}
.cart-drawer{position:fixed;top:10px;right:10px;bottom:10px;width:min(430px,calc(100vw - 20px));background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 4px);box-shadow:0 24px 70px rgba(0,0,0,.26);z-index:50;transform:translateX(calc(100% + 24px));transition:transform .32s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column;overflow:hidden}
.cart-drawer.open{transform:none}
.cart-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:22px 23px 17px;border-bottom:1px solid var(--line)}
.cart-title{font-family:var(--font-serif);font-size:24px;font-weight:700;letter-spacing:-.02em;display:flex;align-items:baseline;gap:8px}
.cart-title span{font-family:var(--font-mono);font-size:10px;color:var(--muted);letter-spacing:.08em;font-weight:500}
.cart-body{flex:1;overflow-y:auto;padding:8px 23px}
.cart-item{display:flex;align-items:center;gap:12px;padding:15px 0;border-bottom:1px dashed var(--line)}
.cart-thumb{width:56px;height:56px;border-radius:14px;display:grid;place-items:center;color:rgba(255,255,255,.92);flex:none;overflow:hidden}
.cart-thumb svg{width:26px;height:26px;stroke-width:1.5}
.cart-info{flex:1;min-width:0}
.cart-name{font-size:13.5px;font-weight:680;line-height:1.45}
.cart-unit{font-size:11px;color:var(--muted);margin-top:2px}
.cart-line{font-family:var(--font-latin);font-size:13px;font-weight:700;margin-top:5px;letter-spacing:-.01em}
.qty-stepper{display:inline-flex;align-items:center;gap:0;border:1px solid var(--line);border-radius:999px;padding:2px;background:var(--bg);flex:none}
.qty-stepper button{width:27px;height:27px;border-radius:50%;display:grid;place-items:center;color:var(--muted);transition:.15s}
.qty-stepper button:hover:not(:disabled){background:var(--surface);color:var(--ink)}
.qty-stepper button:disabled{opacity:.3;cursor:not-allowed}
.qty-stepper span{min-width:24px;text-align:center;font-family:var(--font-latin);font-size:12px;font-weight:650}
.cart-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:360px;padding:26px;color:var(--muted)}
.cart-empty .empty-icon{margin-bottom:15px}
.cart-empty h3{font-size:16px;color:var(--ink);font-weight:700;margin-bottom:6px}
.cart-empty p{font-size:12.5px;line-height:1.75;margin-bottom:16px}
.cart-foot{border-top:1px solid var(--line);padding:17px 23px 21px;background:var(--surface)}
.cart-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;margin-bottom:8px}
.cart-row span{color:var(--muted)}
.cart-row strong{font-family:var(--font-latin);font-weight:650;font-variant-numeric:tabular-nums}
.cart-row.discount strong{color:var(--accent-deep)}
.cart-row.total{margin-top:11px;padding-top:12px;border-top:1px dashed var(--line);font-size:14px;margin-bottom:14px}
.cart-row.total strong{font-size:23px;font-weight:750;letter-spacing:-.03em;color:var(--ink)}
.promo-hint{display:flex;align-items:center;gap:7px;background:var(--accent-soft);color:var(--accent-deep);border-radius:10px;padding:8px 11px;font-size:11.5px;line-height:1.5;margin-bottom:12px}
.promo-hint.ok{background:color-mix(in srgb,var(--ok) 12%,var(--surface));color:var(--ok)}
.modal-layer{position:fixed;inset:0;z-index:65;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(18,12,8,.45);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:.2s}
.modal-layer.open{opacity:1;pointer-events:auto}
.modal-card{width:min(520px,100%);max-height:calc(100vh - 36px);overflow-y:auto;background:var(--surface);border:1px solid var(--line);border-radius:calc(var(--radius) + 6px);padding:25px;box-shadow:0 30px 80px rgba(0,0,0,.3);transform:translateY(10px) scale(.98);transition:.22s}
.modal-layer.open .modal-card{transform:none}
.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:16px}
.modal-title{font-family:var(--font-serif);font-size:25px;font-weight:700;letter-spacing:-.02em}
.modal-sub{font-size:12px;color:var(--muted);margin-top:5px;line-height:1.6}
.checkout-summary{background:var(--bg);border:1px dashed var(--line);border-radius:14px;padding:13px 15px;margin-bottom:16px;display:flex;flex-direction:column;gap:8px}
.co-line{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px}
.co-line span{color:var(--muted);line-height:1.6}
.co-line strong{font-family:var(--font-latin);font-weight:600;white-space:nowrap}
.co-line.total{padding-top:9px;border-top:1px dashed var(--line);font-size:14px}
.co-line.total strong{font-size:20px;font-weight:750;letter-spacing:-.025em}
.field{display:flex;flex-direction:column;gap:6px;margin-bottom:13px}
.field label{font-size:11.5px;font-weight:650;color:var(--ink)}
.field label span{color:var(--accent);margin-left:2px}
.field input,.field select,.field textarea{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-size:13px;color:var(--ink);transition:.15s}
.field select{appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23777' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center;padding-right:30px}
.field textarea{resize:vertical;min-height:66px;line-height:1.6}
.field input:focus,.field select:focus,.field textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);background:var(--surface)}
.field-row{display:grid;grid-template-columns:1fr 1fr;gap:13px}
.form-error{font-size:12px;color:var(--danger);margin-top:4px;margin-bottom:9px;line-height:1.5;display:none}
.form-error.show{display:block}
.modal-foot{display:flex;justify-content:flex-end;gap:9px;margin-top:19px;padding-top:15px;border-top:1px solid var(--line)}
.success-view{text-align:center;padding:12px 4px 4px;animation:morphPop .4s both}
.success-icon{width:64px;height:64px;border-radius:50%;background:color-mix(in srgb,var(--ok) 14%,var(--surface));color:var(--ok);display:grid;place-items:center;margin:0 auto 15px}
.modal-title.serif{font-family:var(--font-serif);font-size:27px;font-weight:700;margin-bottom:7px}
.success-view p{font-size:12.5px;color:var(--muted);line-height:1.8;margin-bottom:16px}
.success-receipt{background:var(--bg);border:1px dashed var(--line);border-radius:14px;padding:15px;text-align:left;margin-bottom:16px;display:flex;flex-direction:column;gap:8px}
.toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,16px);background:var(--ink);color:var(--surface);padding:11px 18px;border-radius:999px;font-size:12.5px;font-weight:600;z-index:80;opacity:0;pointer-events:none;transition:.25s;box-shadow:0 14px 36px rgba(0,0,0,.22);max-width:calc(100vw - 36px);text-align:center}
.toast.show{opacity:1;transform:translate(-50%,0)}
.toast.err{background:var(--danger);color:#fff}
@media (max-width:1080px){.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.store-art{transform:scale(.9);transform-origin:right center}}
@media (max-width:900px){.topnav{padding:0 18px;gap:10px;height:66px}.brand-btn{font-size:18px}.nav-tab{padding:7px 11px;font-size:11.5px}.main{padding:0 18px 50px}.store-hero{grid-template-columns:1fr;padding:30px 26px}.store-art{display:none}.order-grid{grid-template-columns:1fr}}
@media (max-width:600px){.topnav{flex-wrap:wrap;height:auto;padding:11px 15px;gap:8px}.nav-tabs{order:3;flex-basis:100%;margin:0;justify-content:center}.nav-right{margin-left:auto}.brand-btn{font-size:17px}.main{padding:0 14px 42px}.store-hero{margin-top:15px;padding:25px 21px;min-height:0}.store-hero h1{font-size:35px}.menu-tools{width:100%}.search-box{width:100%}.stats{grid-template-columns:1fr 1fr}.order-grid{grid-template-columns:1fr}.product-grid{grid-template-columns:1fr}.modal-card{padding:20px}.field-row{grid-template-columns:1fr}.order-card{padding:16px}.nav-tab .en{display:none}.cart-drawer{top:auto;bottom:0;left:0;right:0;width:100%;height:86vh;border-radius:24px 24px 0 0}.cart-btn span.label{display:none}}
`;

const SHOP_JS = `
(function(){
'use strict';
var CFG=__CONFIG__;
var SEED=__SEED__;
var ICONS=__ICONS__;
var DATA_MODE=__DATA_MODE__;
var STORE_KEY=CFG.storageKey;
var $=function(s,root){return (root||document).querySelector(s);};
var $$=function(s,root){return Array.prototype.slice.call((root||document).querySelectorAll(s));};
function ic(name){return ICONS[name]||'';}
function esc(v){return String(v===undefined||v===null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function clone(v){return JSON.parse(JSON.stringify(v));}
function nowIso(){return new Date().toISOString();}
function pad(n){return String(n).padStart(2,'0');}
function loadState(){try{var raw=localStorage.getItem(STORE_KEY);if(raw){var p=JSON.parse(raw);if(p&&Array.isArray(p.products)&&Array.isArray(p.orders))return {products:p.products,orders:p.orders,cart:p.cart||{},promo:p.promo||{threshold:88,discount:10},meta:p.meta||{sequence:1}};}}catch(e){}return clone(SEED);}
var state=loadState();
if(!state.meta)state.meta={sequence:state.orders.length+1};
if(!state.cart)state.cart={};
var ui={view:'menu',query:'',category:'全部',cartOpen:false,checkoutOpen:false,orderFilter:'all',lastOrderId:null,formName:'',formPickup:'到店自取',formNotes:''};
var STATUSES={new:{label:'新订单',color:CFG.accent},making:{label:'制作中',color:'#D08A22'},done:{label:'已完成',color:'#1E9B78'},cancelled:{label:'已取消',color:'#8E8B84'}};
var COLORS=['#D95D39','#3F8A6B','#4F6FCB','#9B5BD0','#C48A1A','#C4506C'];
var toastTimer=null;
function showToast(msg,type){var el=$('#toast');el.textContent=msg;el.className='toast show'+(type==='err'?' err':'');clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.className='toast'+(type==='err'?' err':'');},2300);}
function saveState(){try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){showToast('保存失败：当前环境不支持本地存储','err');}}
function money(n){n=Math.round(Number(n)||0);return '¥'+n.toLocaleString('zh-CN');}
function findProduct(id){for(var i=0;i<state.products.length;i++){if(state.products[i].id===id)return state.products[i];}return null;}
function findOrder(id){for(var i=0;i<state.orders.length;i++){if(state.orders[i].id===id)return state.orders[i];}return null;}
function promoActive(){var el=$('#promoFlag');if(!el)return true;return window.getComputedStyle(el).display!=='none';}
function discountFor(subtotal){return promoActive()&&subtotal>=(state.promo.threshold||88)?(state.promo.discount||10):0;}
function cartEntries(){var out=[];Object.keys(state.cart).forEach(function(pid){var q=Number(state.cart[pid])||0;var p=findProduct(pid);if(p&&q>0)out.push({product:p,qty:q});});return out;}
function cartCount(){return cartEntries().reduce(function(s,e){return s+e.qty;},0);}
function cartSubtotal(){return cartEntries().reduce(function(s,e){return s+e.product.price*e.qty;},0);}
function todayStr(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function initials(name){return String(name||'客').trim().slice(0,1);}
function colorFor(name){var n=0;var s=String(name||'客');for(var i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))%9973;return COLORS[n%COLORS.length];}
function fmtDateTime(iso){var d=new Date(iso);if(isNaN(d.getTime()))return '';var t=pad(d.getHours())+':'+pad(d.getMinutes());var ds=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());if(ds===todayStr())return '今天 '+t;var yd=new Date();yd.setDate(yd.getDate()-1);var yds=yd.getFullYear()+'-'+pad(yd.getMonth()+1)+'-'+pad(yd.getDate());return (ds===yds?'昨天 ':(d.getMonth()+1)+'月'+d.getDate()+'日 ')+t;}

function renderNav(){
  $$('.nav-tab').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-view')===ui.view);});
  var pending=state.orders.filter(function(o){return o.status==='new'||o.status==='making';}).length;
  var nd=$('#pendingNavCount');if(nd)nd.textContent=pending;
  var cc=$('#cartCount');if(cc)cc.textContent=cartCount();
  var cb=$('#cartBtn');if(cb)cb.style.display=ui.view==='menu'?'':'none';
  var eb=$('#exportBtn');if(eb)eb.style.display=ui.view==='orders'?'':'none';
}
function productVisual(p){return 'background:linear-gradient(140deg,'+esc(p.color1)+','+esc(p.color2)+')';}
function productCardHtml(p,i){
  var inCart=Number(state.cart[p.id])||0;var sold=p.stock<=0;
  var canAdd=!sold&&inCart<p.stock;
  return '<article class="product-card" style="animation-delay:'+Math.min(i*40,240)+'ms"><div class="product-visual" style="'+productVisual(p)+'"><span class="product-tag">'+esc(p.tag||'今日供应')+'</span><span class="product-cat">'+esc(String(p.category||'')).toUpperCase()+'</span>'+ic(p.icon||'sparkles')+(sold?'<div class="soldout-veil">今日售罄</div>':'')+'</div><div class="product-body"><h3 class="product-name">'+esc(p.name)+'</h3>'+(DATA_MODE!=='minimal'&&p.blurb?'<p class="product-blurb">'+esc(p.blurb)+'</p>':'<div style="flex:1"></div>')+(inCart>0?'<div class="incart-note">'+ic('check')+' 购物袋中已有 '+inCart+' 份</div>':'')+'<div class="product-foot"><span class="product-price">'+money(p.price)+'<small>/ 份</small></span><button type="button" class="add-btn" data-action="add-to-cart" data-id="'+esc(p.id)+'"'+(canAdd?'':' disabled')+'>'+ic(canAdd?'plus':'check')+(sold?'已售罄':(inCart>=p.stock?'已达库存上限':'加入购物袋'))+'</button></div></div></article>';
}
function fillProductGrid(){
  var grid=$('#productGrid');if(!grid)return;var q=ui.query.toLowerCase();
  var list=state.products.filter(function(p){if(ui.category!=='全部'&&p.category!==ui.category)return false;if(!q)return true;return String(p.name).toLowerCase().indexOf(q)>=0||String(p.blurb||'').toLowerCase().indexOf(q)>=0||String(p.category||'').toLowerCase().indexOf(q)>=0;});
  if(!list.length){grid.innerHTML='<div class="empty"><div class="empty-icon">'+ic('search')+'</div><h3>没有找到匹配的商品</h3><p>换一个关键词，或者看看其他分类吧。</p><button type="button" class="btn soft sm" data-action="clear-product-filter">查看全部商品</button></div>';return;}
  grid.innerHTML=list.map(productCardHtml).join('');
}
function renderMenu(){
  var cats=[];state.products.forEach(function(p){if(p.category&&cats.indexOf(p.category)<0)cats.push(p.category);});
  if(ui.category!=='全部'&&cats.indexOf(ui.category)<0)ui.category='全部';
  var top=state.products[0];
  var hero='<section class="store-hero"><div class="store-hero-copy"><div class="kicker">'+ic('sparkles')+' FRESHLY MADE · 每日新鲜手作</div><h1>'+esc(CFG.tagline)+'</h1><p class="lead">'+esc(CFG.appName)+' · 一间认真对待每一份出品的小店。今天也准备了新鲜出炉的好东西，慢慢挑，不着急。</p><div class="store-pills"><span class="store-pill">'+ic('sun')+' 今日营业 · 欢迎光临</span><span class="store-pill">'+ic('heart')+' 现点现做</span><span class="store-pill">'+ic('bag')+' 到店自取</span></div></div><div class="store-art" aria-hidden="true"><div class="art-arch"><div class="art-sun"></div><div class="art-steam"><i></i><i></i><i></i></div><div class="art-cup"></div><div class="art-band">'+esc(String(CFG.appName).slice(0,6))+'</div><div class="art-saucer"></div></div><div class="note-card"><div class="n-kicker">TODAY’S PICK</div><strong>'+esc(top?top.name:'今日推荐')+'</strong><span>'+(top?'今日店长推荐 · '+money(top.price):'新鲜出炉，等你来尝')+'</span></div></div></section>';
  var tools='<div class="menu-head"><div><div class="menu-title">今日菜单</div><div class="menu-sub">共 '+state.products.length+' 款在售 · 标注为店内示例数据，可自由加购下单</div></div><div class="menu-tools"><label class="search-box" data-morph-feature="search">'+ic('search')+'<input id="menuSearch" type="search" placeholder="搜索商品名称或分类…" value="'+esc(ui.query)+'" autocomplete="off" aria-label="搜索商品"></label></div></div><div class="cat-row">'+[['全部','全部']].concat(cats.map(function(c){return [c,c];})).map(function(pair){var c=pair[0];var count=c==='全部'?state.products.length:state.products.filter(function(p){return p.category===c;}).length;return '<button type="button" class="chip'+(ui.category===c?' active':'')+'" data-action="set-category" data-value="'+esc(c)+'">'+(c==='全部'?'全部商品':esc(c))+'<span class="chip-count">'+count+'</span></button>';}).join('')+'</div>';
  var foot='<footer class="store-foot"><span class="brand-mini">'+ic('coffee')+' '+esc(CFG.appName)+'</span><span>每日新鲜制作 · 用心对待每一份订单 · 图片为风格示意</span></footer>';
  $('#content').innerHTML=hero+'<div id="menuSection">'+tools+'<div class="product-grid" id="productGrid"></div>'+foot+'</div>';
  fillProductGrid();
}
function renderCart(){
  var entries=cartEntries();var subtotal=cartSubtotal();var discount=discountFor(subtotal);var total=subtotal-discount;var threshold=state.promo.threshold||88;var pct=Math.min(100,Math.round(subtotal/threshold*100));var promoOn=promoActive();
  var items=entries.length?entries.map(function(e){var p=e.product;return '<div class="cart-item"><div class="cart-thumb" style="'+productVisual(p)+'">'+ic(p.icon||'sparkles')+'</div><div class="cart-info"><div class="cart-name">'+esc(p.name)+'</div><div class="cart-unit">'+money(p.price)+' / 份</div><div class="cart-line">'+money(p.price*e.qty)+'</div></div><div class="qty-stepper"><button type="button" data-action="cart-dec" data-id="'+esc(p.id)+'" aria-label="减少一份">'+ic('minus')+'</button><span>'+e.qty+'</span><button type="button" data-action="cart-inc" data-id="'+esc(p.id)+'" aria-label="增加一份"'+(e.qty>=p.stock?' disabled':'')+'>'+ic('plus')+'</button></div></div>';}).join(''):'<div class="cart-empty"><div class="empty-icon">'+ic('bag')+'</div><h3>购物袋还是空的</h3><p>去挑一点今天喜欢的吧，<br>现做的美好值得等一等。</p><button type="button" class="btn soft sm" data-action="cart-continue">去逛逛</button></div>';
  var promoHint='';if(promoOn&&entries.length){promoHint=discount>0?'<div class="promo-hint ok">'+ic('checkCircle')+' 已享满 '+money(threshold)+' 减 '+money(state.promo.discount||10)+' 优惠</div>':'<div class="promo-hint">'+ic('sparkles')+' 再买 '+money(threshold-subtotal)+' 即可满 '+money(threshold)+' 减 '+money(state.promo.discount||10)+'</div>';}
  var foot=entries.length?'<div class="cart-foot">'+promoHint+(promoOn&&discount<=0?'<div style="height:7px;border-radius:99px;background:var(--surface2);overflow:hidden;margin-bottom:12px"><div style="height:100%;width:'+pct+'%;background:var(--accent);border-radius:99px;transition:width .3s"></div></div>':'')+'<div class="cart-row"><span>商品小计</span><strong>'+money(subtotal)+'</strong></div>'+(promoOn&&discount>0?'<div class="cart-row discount"><span>满减优惠</span><strong>-'+money(discount)+'</strong></div>':'')+'<div class="cart-row total"><span>合计</span><strong>'+money(total)+'</strong></div><button type="button" class="btn primary" style="width:100%;height:46px;border-radius:14px" data-action="go-checkout">去结算 · '+money(total)+' '+ic('arrowRight')+'</button></div>':'';
  $('#cartDrawer').innerHTML='<div class="cart-head"><div class="cart-title">你的购物袋<span>'+cartCount()+' ITEMS</span></div><button type="button" class="icon-btn" data-action="cart-close" aria-label="关闭购物袋">'+ic('x')+'</button></div><div class="cart-body">'+items+'</div>'+foot;
}
function openCart(){ui.cartOpen=true;renderCart();$('#cartDrawer').classList.add('open');$('#cartDrawer').setAttribute('aria-hidden','false');$('#cartOverlay').classList.add('open');}
function closeCart(){ui.cartOpen=false;$('#cartDrawer').classList.remove('open');$('#cartDrawer').setAttribute('aria-hidden','true');$('#cartOverlay').classList.remove('open');}
function addToCart(id){var p=findProduct(id);if(!p)return;if(p.stock<=0){showToast('这份已经售罄啦，看看其他喜欢的吧','info');return;}var cur=Number(state.cart[id])||0;if(cur>=p.stock){showToast('已达到当前库存上限','info');return;}state.cart[id]=cur+1;saveState();renderNav();fillProductGrid();renderCart();showToast('已加入购物袋 · '+p.name,'success');}
function changeQty(id,delta){var p=findProduct(id);if(!p)return;var cur=Number(state.cart[id])||0;var next=cur+delta;if(next<=0){delete state.cart[id];}else{if(next>p.stock){showToast('当前库存只剩 '+p.stock+' 份','info');return;}state.cart[id]=next;}saveState();renderNav();if(ui.view==='menu')fillProductGrid();renderCart();}
function openCheckout(){
  if(!cartEntries().length){showToast('先挑几样喜欢的放进购物袋吧','info');return;}
  closeCart();ui.checkoutOpen=true;ui.lastOrderId=null;renderCheckout();$('#checkoutLayer').classList.add('open');
}
function renderCheckout(){
  var entries=cartEntries();var subtotal=cartSubtotal();var discount=discountFor(subtotal);var total=subtotal-discount;var modal=$('#checkoutCard');
  if(ui.lastOrderId){var o=findOrder(ui.lastOrderId);if(o){modal.innerHTML='<div class="success-view"><div class="success-icon">'+ic('check')+'</div><div class="modal-title serif">下单成功</div><p>我们已经收到你的订单，正在为你新鲜制作。<br>请保存订单号，到店时报上称呼即可。</p><div class="success-receipt"><div class="co-line"><span>订单号</span><strong>'+esc(o.orderNo)+'</strong></div><div class="co-line"><span>取餐信息</span><strong>'+esc(o.customerName)+' · '+esc(o.pickup||'到店自取')+'</strong></div><div class="co-line"><span>商品</span><strong>'+o.items.reduce(function(s,x){return s+x.qty;},0)+' 件</strong></div><div class="co-line total"><span>实付合计</span><strong>'+money(o.total)+'</strong></div></div><div style="display:flex;flex-direction:column;gap:8px"><button type="button" class="btn primary" style="width:100%" data-action="success-orders">查看订单进度 '+ic('arrowRight')+'</button><button type="button" class="btn ghost" style="width:100%" data-action="success-menu">继续逛逛</button></div></div>';return;}}
  var lines=entries.map(function(e){return '<div class="co-line"><span>'+esc(e.product.name)+' × '+e.qty+'</span><strong>'+money(e.product.price*e.qty)+'</strong></div>';}).join('');
  modal.innerHTML='<div class="modal-head"><div><div class="modal-title">确认订单</div><div class="modal-sub">填写取餐信息，提交后我们会立刻开始准备。</div></div><button type="button" class="icon-btn" data-action="checkout-close" aria-label="关闭">'+ic('x')+'</button></div><div class="checkout-summary">'+lines+(discount>0?'<div class="co-line"><span>满减优惠</span><strong style="color:var(--accent-deep)">-'+money(discount)+'</strong></div>':'')+'<div class="co-line total"><span>合计</span><strong>'+money(total)+'</strong></div></div><form id="checkoutForm" novalidate><div class="form-error" id="checkoutError" role="alert"></div><div class="field"><label for="coName">怎么称呼你<span>*</span></label><input id="coName" name="customerName" type="text" placeholder="取餐时报上你的称呼" value="'+esc(ui.formName)+'" autocomplete="name"></div><div data-morph-feature="order_notes"><div class="field-row"><div class="field"><label for="coPickup">取餐方式</label><select id="coPickup" name="pickup"><option'+(ui.formPickup==='到店自取'?' selected':'')+'>到店自取</option><option'+(ui.formPickup==='堂食'?' selected':'')+'>堂食</option><option'+(ui.formPickup==='外带'?' selected':'')+'>外带</option></select></div><div class="field"><label>预计取餐</label><input type="text" value="约 10–15 分钟后" disabled style="opacity:.75"></div></div><div class="field"><label for="coNotes">备注（选填）</label><textarea id="coNotes" name="notes" maxlength="80" placeholder="口味偏好、忌口或其他想告诉我们的事…">'+esc(ui.formNotes)+'</textarea></div></div><div class="modal-foot"><button type="button" class="btn ghost" data-action="checkout-close">再想想</button><button type="submit" class="btn primary">'+ic('check')+' 提交订单 · '+money(total)+'</button></div></form>';
}
function closeCheckout(){ui.checkoutOpen=false;$('#checkoutLayer').classList.remove('open');ui.lastOrderId=null;if(ui.formName||ui.formPickup||ui.formNotes){ui.formName='';ui.formPickup='到店自取';ui.formNotes='';}}
function submitOrder(e){
  e.preventDefault();var err=$('#checkoutError');function fail(m){err.textContent=m;err.classList.add('show');}
  var entries=cartEntries();if(!entries.length){fail('购物袋是空的，请先选择商品。');return;}
  var name=String(ui.formName||'').trim();if(!name){fail('请填写取餐称呼，方便我们叫到你。');return;}
  for(var i=0;i<entries.length;i++){if(entries[i].qty>entries[i].product.stock){fail('「'+entries[i].product.name+'」库存不足，请返回购物袋调整数量。');return;}}
  var subtotal=cartSubtotal();var discount=discountFor(subtotal);var d=new Date();var seq=Number(state.meta.sequence)||1;var dateStr=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());var prefix=String(CFG.appName).replace(/\\s+/g,'').slice(0,2);
  var order={id:'o_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),orderNo:prefix+'-'+pad(d.getMonth()+1)+pad(d.getDate())+'-'+String(seq).padStart(3,'0'),items:entries.map(function(x){return {productId:x.product.id,name:x.product.name,price:x.product.price,qty:x.qty,icon:x.product.icon,color1:x.product.color1};}),subtotal:subtotal,discount:discount,total:subtotal-discount,customerName:name,pickup:ui.formPickup||'到店自取',notes:String(ui.formNotes||'').trim(),status:'new',createdAt:nowIso()};
  entries.forEach(function(x){x.product.stock=Math.max(0,x.product.stock-x.qty);});
  state.orders.push(order);state.meta.sequence=seq+1;state.cart={};ui.lastOrderId=order.id;ui.formName='';ui.formPickup='到店自取';ui.formNotes='';ui.view='orders';saveState();renderNav();renderCheckout();if(ui.view==='orders')renderOrders();showToast('下单成功！订单 '+order.orderNo,'success');
}
function renderStats(){
  var today=todayStr();var list=state.orders.filter(function(o){var d=new Date(o.createdAt);var ds=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());return ds===today&&o.status!=='cancelled';});
  var revenue=list.reduce(function(s,o){return s+Number(o.total||0);},0);var pending=state.orders.filter(function(o){return o.status==='new'||o.status==='making';}).length;
  var counts={};list.forEach(function(o){o.items.forEach(function(it){counts[it.name]=(counts[it.name]||0)+it.qty;});});var top='';var max=0;Object.keys(counts).forEach(function(k){if(counts[k]>max){max=counts[k];top=k;}});
  return '<div class="stats" data-morph-feature="insights"><div class="stat-card"><div class="stat-top"><span>今日订单</span><span class="stat-icon">'+ic('receipt')+'</span></div><div class="stat-value">'+list.length+'<span style="font-size:12px;color:var(--muted);font-weight:500;margin-left:3px">单</span></div><div class="stat-hint">不含已取消订单，今日真实下单数据</div></div><div class="stat-card" style="animation-delay:.04s"><div class="stat-top"><span>今日营收</span><span class="stat-icon">'+ic('wallet')+'</span></div><div class="stat-value">'+money(revenue)+'</div><div class="stat-hint">按订单实付金额汇总（已扣除满减）</div></div><div class="stat-card" style="animation-delay:.08s"><div class="stat-top"><span>待处理订单</span><span class="stat-icon">'+ic('clock')+'</span></div><div class="stat-value">'+pending+'</div><div class="stat-hint">'+(pending?'新订单与制作中的订单需要关注':'目前没有待处理的订单，稍微歇一会儿')+'</div></div><div class="stat-card" style="animation-delay:.12s"><div class="stat-top"><span>今日热销</span><span class="stat-icon">'+ic('fire')+'</span></div><div class="stat-value small">'+(top?esc(top):'—')+'</div><div class="stat-hint">'+(top?'今日共售出 '+max+' 份，备货可以多留意':'今日还没有售出记录')+'</div></div></div>';
}
function renderOrders(){
  var counts={all:state.orders.length,new:0,making:0,done:0,cancelled:0};state.orders.forEach(function(o){counts[o.status]=(counts[o.status]||0)+1;});
  var list=state.orders.filter(function(o){return ui.orderFilter==='all'||o.status===ui.orderFilter;}).sort(function(a,b){return String(b.createdAt).localeCompare(String(a.createdAt));});
  var filters=[['all','全部订单'],['new','新订单'],['making','制作中'],['done','已完成'],['cancelled','已取消']].map(function(f){return '<button type="button" class="chip'+(ui.orderFilter===f[0]?' active':'')+'" data-action="order-filter" data-value="'+f[0]+'">'+f[1]+'<span class="chip-count">'+counts[f[0]]+'</span></button>';}).join('');
  var cards=list.map(function(o,i){var st=STATUSES[o.status]||STATUSES.new;var items=o.items.map(function(it){return '<div class="order-item"><span class="oi-qty">×'+it.qty+'</span><span class="oi-name">'+esc(it.name)+'</span><span class="oi-price">'+money(it.price*it.qty)+'</span></div>';}).join('');
    var actions='';if(o.status==='new')actions='<button type="button" class="btn ghost sm" data-action="order-cancel" data-id="'+esc(o.id)+'">取消</button><button type="button" class="btn primary sm" data-action="order-advance" data-id="'+esc(o.id)+'">'+ic('sparkles')+' 开始制作</button>';else if(o.status==='making')actions='<button type="button" class="btn primary sm" data-action="order-advance" data-id="'+esc(o.id)+'">'+ic('check')+' 完成出餐</button>';else actions='<span class="order-done">'+(o.status==='done'?'此订单已完成交付':'此订单已取消，不会计入营收')+'</span>';
    var notesHtml=o.notes?'<div class="order-note" data-morph-feature="order_notes">'+ic('message',14)+'<span>'+esc(o.notes)+'</span></div>':'';
    return '<article class="order-card" style="--status-color:'+st.color+';animation-delay:'+Math.min(i*35,210)+'ms"><div class="order-top"><div><span class="order-no">#'+esc(o.orderNo)+'</span><span class="order-time">'+fmtDateTime(o.createdAt)+'</span></div><span class="status-badge" style="color:'+st.color+';background:color-mix(in srgb,'+st.color+' 13%,var(--surface))"><i></i>'+st.label+'</span></div><div class="order-customer"><span class="cust-avatar" style="background:'+colorFor(o.customerName)+'">'+esc(initials(o.customerName))+'</span><div class="cust-info"><strong>'+esc(o.customerName)+' <span class="pickup-tag" data-morph-feature="order_notes">'+esc(o.pickup||'到店自取')+'</span></strong><span>'+o.items.reduce(function(s,x){return s+x.qty;},0)+' 件商品 · 订单实付</span></div><span class="order-total">'+money(o.total)+'</span></div><div class="order-items">'+items+'</div>'+notesHtml+'<div class="order-foot">'+(o.discount>0?'<span class="order-discount" data-morph-feature="promo">已优惠 '+money(o.discount)+'</span>':'<span></span>')+'<div class="order-actions">'+actions+'</div></div></article>';}).join('');
  $('#content').innerHTML='<div class="owner-head"><div><div class="kicker">'+ic('receipt')+' OWNER’S DESK · 店主工作台</div><h1>订单看板</h1><p>每一笔新订单都会出现在这里。点单后状态从「新订单 → 制作中 → 已完成」流转。</p></div><div class="owner-actions"><button type="button" class="btn ghost" data-action="go-menu">'+ic('arrowRight')+' 继续接单</button></div></div>'+renderStats()+'<div class="order-filters">'+filters+'</div>'+(list.length?'<div class="order-grid">'+cards+'</div>':'<div class="empty"><div class="empty-icon">'+ic('receipt')+'</div><h3>'+(ui.orderFilter==='all'?'还没有订单':'这个状态下暂时没有订单')+'</h3><p>切换到「点单」模拟顾客选购并下单，新订单会立刻出现在这里。</p><button type="button" class="btn primary sm" data-action="go-menu">去点单</button></div>');
}
function renderView(){renderNav();if(ui.view==='menu')renderMenu();else renderOrders();}
function advanceOrder(id){var o=findOrder(id);if(!o)return;if(o.status==='new'){o.status='making';showToast('订单 '+o.orderNo+' 已开始制作','success');}else if(o.status==='making'){o.status='done';showToast('订单 '+o.orderNo+' 已完成出餐','success');}else return;saveState();renderOrders();}
function cancelOrder(id){var o=findOrder(id);if(!o||o.status==='cancelled')return;if(!window.confirm('确定取消订单 '+o.orderNo+' 吗？取消后不计入营收，库存也不会自动退回。'))return;o.status='cancelled';saveState();renderOrders();showToast('订单 '+o.orderNo+' 已取消','info');}
function exportData(){var payload={app:CFG.appName,exportedAt:nowIso(),products:state.products,orders:state.orders};var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});var url=URL.createObjectURL(blob);var a=document.createElement('a');a.href=url;a.download=String(CFG.appName).replace(/[^a-zA-Z0-9\\u4e00-\\u9fa5_-]/g,'')+'-shop.json';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1200);showToast('已导出商品与订单数据','success');}

$$('.nav-tab').forEach(function(b){b.addEventListener('click',function(){ui.view=b.getAttribute('data-view');closeCart();renderView();});});
$('#cartBtn').addEventListener('click',openCart);
$('#exportBtn').addEventListener('click',exportData);
$('#cartOverlay').addEventListener('click',closeCart);
var content=$('#content');
content.addEventListener('click',function(e){var a=e.target.closest('[data-action]');if(!a)return;var act=a.getAttribute('data-action');var id=a.getAttribute('data-id');if(act==='add-to-cart'){addToCart(id);return;}if(act==='set-category'){ui.category=a.getAttribute('data-value');renderMenu();return;}if(act==='clear-product-filter'){ui.query='';ui.category='全部';renderMenu();return;}if(act==='go-menu'){ui.view='menu';renderView();return;}if(act==='order-filter'){ui.orderFilter=a.getAttribute('data-value');renderOrders();return;}if(act==='order-advance'){advanceOrder(id);return;}if(act==='order-cancel'){cancelOrder(id);return;}});
content.addEventListener('input',function(e){if(e.target&&e.target.id==='menuSearch'){ui.query=e.target.value.trim();fillProductGrid();}});
var cart=$('#cartDrawer');
cart.addEventListener('click',function(e){var a=e.target.closest('[data-action]');if(!a)return;var act=a.getAttribute('data-action');var id=a.getAttribute('data-id');if(act==='cart-close'){closeCart();return;}if(act==='cart-continue'){closeCart();return;}if(act==='cart-inc'){changeQty(id,1);return;}if(act==='cart-dec'){changeQty(id,-1);return;}if(act==='go-checkout'){openCheckout();return;}});
var layer=$('#checkoutLayer');
layer.addEventListener('click',function(e){var a=e.target.closest('[data-action]');if(a){var act=a.getAttribute('data-action');if(act==='checkout-close'){closeCheckout();return;}if(act==='success-orders'){closeCheckout();ui.view='orders';renderView();return;}if(act==='success-menu'){closeCheckout();ui.view='menu';renderView();return;}return;}if(e.target===layer){closeCheckout();}});
layer.addEventListener('submit',function(e){if(e.target&&e.target.id==='checkoutForm'){e.preventDefault();submitOrder(e);}});
layer.addEventListener('input',function(e){var t=e.target;if(!t||!t.id)return;if(t.id==='coName')ui.formName=t.value;if(t.id==='coNotes')ui.formNotes=t.value;});
layer.addEventListener('change',function(e){if(e.target&&e.target.id==='coPickup')ui.formPickup=e.target.value;});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if($('#checkoutLayer').classList.contains('open')){closeCheckout();return;}if(ui.cartOpen)closeCart();});
renderView();
})();
`;

export function buildShopHtml(args: EngineArgs): string {
  const { spec, theme, enabled, dataMode, appName, tagline, projectId } = args;
  const products = productsForPrompt(args.prompt);
  const seed = buildShopSeed(products, appName, enabled.has("promo"));
  const config = { appName, tagline, accent: theme.accent, storageKey: `morph.shop.${projectId}` };
  const allKeys = spec.features.map((f) => f.key);
  const icons = iconMapScript(["bag", "sparkles", "coffee", "leaf", "sun", "heart", "cart", "plus", "minus", "x", "check", "arrowRight", "search", "download", "receipt", "wallet", "clock", "fire", "message", "info", "alert", "edit", "checkCircle", "trash", "settings", "layers", "star", "calendar", "mapPin", "users", "target", "trend"]);
  const script = SHOP_JS
    .replace("__CONFIG__", () => scriptJson(config))
    .replace("__SEED__", () => scriptJson(seed))
    .replace("__ICONS__", () => icons)
    .replace("__DATA_MODE__", () => scriptJson(dataMode));
  const topProduct = products[0];
  const body = `<header class="topnav">
  <button type="button" class="brand-btn" data-nav-brand aria-label="返回点单"><span class="brand-mark">${icon("coffee", 19)}</span><span>${escHtml(appName)}</span></button>
  <nav class="nav-tabs" aria-label="店铺导航">
    <button type="button" class="nav-tab active" data-view="menu"><span class="en">MENU</span> 点单</button>
    <button type="button" class="nav-tab" data-view="orders"><span class="en">ORDERS</span> 订单 <span class="dot" id="pendingNavCount">0</span></button>
  </nav>
  <div class="nav-right">
    <button type="button" id="exportBtn" class="btn ghost sm" data-morph-feature="export" style="display:none">${icon("download", 15)} 导出</button>
    <button type="button" id="cartBtn" class="cart-btn">${icon("bag", 17)}<span class="label">购物袋</span><span class="cart-count" id="cartCount">0</span></button>
  </div>
</header>
<main class="main"><section id="content" aria-live="polite"></section></main>
<span id="promoFlag" data-morph-feature="promo" style="position:absolute;width:0;height:0;overflow:hidden"></span>
<div class="overlay" id="cartOverlay"></div>
<aside class="cart-drawer" id="cartDrawer" aria-hidden="true" aria-label="购物袋"></aside>
<div class="modal-layer" id="checkoutLayer" role="dialog" aria-modal="true" aria-label="确认订单"><div class="modal-card" id="checkoutCard"></div></div>
<div class="toast" id="toast" role="status"></div>
<script>var __brandBtn=document.querySelector('[data-nav-brand]');if(__brandBtn){__brandBtn.addEventListener('click',function(){var t=document.querySelector('.nav-tab[data-view="menu"]');if(t)t.click();});}</script>
<!-- signature: ${escHtml(topProduct.name)} · ${escHtml(tagline)} -->`;
  return htmlDocument({
    title: `${appName} · ${tagline}`,
    description: `${appName} — ${tagline}`,
    head: featureGates(allKeys, enabled),
    css: themeCssVars(theme) + BASE_CSS + SHOP_CSS,
    body,
    script,
    theme,
  });
}

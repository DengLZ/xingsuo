/**
 * Preview Runtime (MORPH bridge) — injected into generated apps only at serve/preview time.
 * It is never stored inside revision.html, so every revision stays clean and portable.
 */
const RUNTIME_JS = String.raw`
(function(){
'use strict';
if(window.__MORPH_BRIDGE__) return;
window.__MORPH_BRIDGE__=true;
var embedded=!!(window.parent&&window.parent!==window);
var boot=window.__MORPH_STATE__||{};
function post(msg){msg.source='morph-runtime';try{(embedded?window.parent:window).postMessage(msg,'*');}catch(e){}}
if(!embedded){
  try{Object.keys(boot).forEach(function(k){if(window.localStorage.getItem(k)===null)window.localStorage.setItem(k,String(boot[k]));});}catch(e){}
  return;
}
var bridgeOk=false,mem={};
Object.keys(boot).forEach(function(k){mem[k]=String(boot[k]);});
var saveTimer=null;
function flush(){post({type:'state:save',state:Object.assign({},mem)});}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(flush,120);}
var storage={
  getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(mem,k)?mem[k]:null;},
  setItem:function(k,v){mem[String(k)]=String(v);scheduleSave();},
  removeItem:function(k){delete mem[String(k)];scheduleSave();},
  clear:function(){mem={};scheduleSave();},
  key:function(i){var ks=Object.keys(mem);return i>=0&&i<ks.length?ks[i]:null;}
};
try{Object.defineProperty(storage,'length',{get:function(){return Object.keys(mem).length;}});}catch(e){}
try{Object.defineProperty(window,'localStorage',{configurable:true,enumerable:true,get:function(){return storage;}});bridgeOk=(window.localStorage===storage);}catch(e){bridgeOk=false;}
if(!bridgeOk){try{Object.defineProperty(window,'localStorage',{configurable:true,writable:true,value:storage});bridgeOk=(window.localStorage===storage);}catch(e){}}
try{Object.defineProperty(window,'sessionStorage',{configurable:true,enumerable:true,get:function(){return storage;}});}catch(e){}
try{window.morph=Object.freeze({storage:storage,version:'1.0',bridge:bridgeOk});}catch(e){}
window.addEventListener('pagehide',flush);

/* ---------- error + QA capture ---------- */
var errors=[],reportTimer=null,origError=console.error;
function collectMetrics(){
  var interactive=0;
  try{interactive=document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[role=button],[onclick]').length;}catch(e){}
  var text=0;try{text=((document.body&&document.body.innerText)||'').trim().length;}catch(e){}
  return {interactive:interactive,textLength:text,title:String(document.title||'')};
}
function scheduleReport(delay){clearTimeout(reportTimer);reportTimer=setTimeout(function(){post({type:'qa:report',report:{bridge:bridgeOk,errors:errors.slice(-10),metrics:collectMetrics()}});},delay);}
window.addEventListener('error',function(e){try{var m=String((e&&e.message)||(e&&e.error&&e.error.message)||'脚本错误');if(errors.indexOf(m)<0)errors.push(m);scheduleReport(220);}catch(err){}});
window.addEventListener('unhandledrejection',function(e){try{var r=e&&e.reason;var m='Promise: '+String((r&&r.message)||r||'未处理的异步错误');if(errors.indexOf(m)<0)errors.push(m);scheduleReport(220);}catch(err){}});
try{console.error=function(){try{var joined=Array.prototype.slice.call(arguments).map(function(a){return a instanceof Error?a.message:String(a);}).join(' ').slice(0,240);if(joined&&errors.indexOf(joined)<0)errors.push(joined);scheduleReport(220);}catch(e){}return origError.apply(console,arguments);};}catch(e){}
setTimeout(function(){scheduleReport(0);},900);

/* ---------- overlay + modes ---------- */
var mode='browse',highlight=null,activeEl=null,activeBefore='',activeLabel='',editMap={},editInputTimer=null,currentAnnotations=[],pinScheduled=false;
var style=document.createElement('style');style.id='__morph_runtime_style';
style.textContent='#__morph_highlight{position:fixed;z-index:2147483640;pointer-events:none;display:none;border:2px solid #ff5b2b;background:rgba(255,91,43,.09);border-radius:6px;box-sizing:border-box;transition:left .06s ease,top .06s ease,width .06s ease,height .06s ease;box-shadow:0 0 0 3px rgba(255,91,43,.15)}#__morph_highlight.inspect{border-style:dashed}[data-morph-editing]{outline:2px solid #ff5b2b!important;outline-offset:3px!important;border-radius:4px;cursor:text!important;background-color:rgba(255,91,43,.05)!important;min-width:8px}';
(document.head||document.documentElement).appendChild(style);
try{highlight=document.createElement('div');highlight.id='__morph_highlight';highlight.setAttribute('aria-hidden','true');document.documentElement.appendChild(highlight);}catch(e){highlight=null;}
function showHighlight(el,kind){if(!highlight||!el)return;var r=el.getBoundingClientRect();if(r.width===0&&r.height===0){highlight.style.display='none';return;}highlight.className=kind==='inspect'?'inspect':'';highlight.style.left=r.left+'px';highlight.style.top=r.top+'px';highlight.style.width=r.width+'px';highlight.style.height=r.height+'px';highlight.style.display='block';}
function hideHighlight(){if(highlight)highlight.style.display='none';}
function normalizeText(s){return String(s||'').replace(/\s+/g,' ').trim();}
var escSel=(window.CSS&&CSS.escape)?CSS.escape.bind(CSS):function(s){return String(s).replace(/[^a-zA-Z0-9_-]/g,'\\$&');};
function selectorFor(el){
  if(!el||el.nodeType!==1)return '';
  if(el.id&&el.id.indexOf('__morph')!==0&&document.querySelectorAll('#'+escSel(el.id)).length===1)return '#'+escSel(el.id);
  var parts=[],cur=el;
  while(cur&&cur.nodeType===1&&cur!==document.documentElement){
    if(cur.id&&cur.id.indexOf('__morph')!==0&&cur!==el){parts.unshift('#'+escSel(cur.id));if(document.querySelectorAll(parts.join(' > ')).length===1)break;}
    else{
      var tag=cur.tagName.toLowerCase();var idx=1,sib=cur;
      while((sib=sib.previousElementSibling)){if(sib.tagName===cur.tagName)idx++;}
      parts.unshift(tag+':nth-of-type('+idx+')');
      try{if(document.querySelectorAll(parts.join(' > ')).length===1)break;}catch(e){}
    }
    cur=cur.parentElement;
  }
  return parts.join(' > ');
}
var TAG_CN={button:'按钮',a:'链接',input:'输入框',textarea:'文本框',select:'下拉选择',img:'图片',h1:'标题',h2:'标题',h3:'标题',h4:'标题',h5:'标题',h6:'标题',p:'段落',li:'列表项',span:'文本',label:'标签',svg:'图标',section:'区块',div:'容器',nav:'导航',header:'头部',footer:'页脚',table:'表格',tr:'表格行',td:'单元格',th:'表头',article:'卡片',strong:'强调文本',em:'强调文本',small:'辅助文本',ul:'列表',ol:'列表',form:'表单',aside:'侧栏',main:'主区域',figure:'插图',blockquote:'引用'};
function tagCN(tag){return TAG_CN[tag]||'元素';}
function describe(el,withRect){
  var tag=String(el.tagName||'').toLowerCase();
  var raw=el.getAttribute('aria-label')||el.getAttribute('placeholder')||el.innerText||el.value||el.textContent||'';
  var labelText=normalizeText(raw);if(labelText.length>36)labelText=labelText.slice(0,35)+'…';
  var label=tagCN(tag)+(labelText?' · '+labelText:'');
  var out={selector:selectorFor(el),label:label,tag:tagCN(tag),text:normalizeText(el.innerText||el.textContent||'').slice(0,180)};
  if(withRect){var r=el.getBoundingClientRect();out.rect={x:r.left,y:r.top,width:r.width,height:r.height};}
  return out;
}
function eventTargetEl(e){
  var t=e.target;
  if(!t||t.nodeType!==1)return null;
  if(t===document.documentElement||t===highlight)return null;
  if(t.closest&&t.closest('#__morph_highlight'))return null;
  if(t===document.body)return null;
  if(t.ownerSVGElement&&t.tagName.toLowerCase()!=='svg')return t.ownerSVGElement;
  return t;
}
function isNativeField(t){return !!(t&&t.tagName&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.tagName==='OPTION'));}
function describeEditable(el){return {selector:selectorFor(el),label:tagCN(String(el.tagName).toLowerCase())+(normalizeText(el.textContent).length?' · '+normalizeText(el.textContent).slice(0,20):'')};}

/* ---------- inspect / annotations ---------- */
document.addEventListener('mousemove',function(e){
  if(mode==='browse')return;
  if(activeEl){showHighlight(activeEl,'edit');return;}
  var el=eventTargetEl(e);if(!el){hideHighlight();return;}
  showHighlight(el,mode==='inspect'?'inspect':'edit');
},true);
window.addEventListener('blur',hideHighlight);
window.addEventListener('scroll',function(){if(mode==='inspect')hideHighlight();},true);

/* ---------- inline edit ---------- */
function emitEditMap(){post({type:'edit:map',edits:Object.keys(editMap).map(function(k){return editMap[k];})});}
function recordEdit(){
  if(!activeEl)return;
  var after=normalizeText(activeEl.textContent);var selector=selectorFor(activeEl);
  if(after===activeBefore||!after){delete editMap[selector];}
  else{editMap[selector]={selector:selector,label:activeLabel||'文本',before:activeBefore,after:after};}
  emitEditMap();
}
function detachActive(){
  if(!activeEl)return null;var el=activeEl;
  el.removeEventListener('blur',onActiveBlur);el.removeEventListener('input',onActiveInput);
  el.removeAttribute('contenteditable');el.removeAttribute('data-morph-editing');el.removeAttribute('spellcheck');
  activeEl=null;return el;
}
function commitActive(){if(!activeEl)return;clearTimeout(editInputTimer);recordEdit();detachActive();hideHighlight();}
function onActiveInput(){clearTimeout(editInputTimer);editInputTimer=setTimeout(recordEdit,140);}
function onActiveBlur(){if(activeEl){clearTimeout(editInputTimer);recordEdit();detachActive();hideHighlight();}}
function pickEditable(t){
  if(!t||t.nodeType!==1)return null;
  if(t.closest('[contenteditable="true"]'))return t.closest('[contenteditable="true"]');
  var skip={HTML:1,BODY:1,SCRIPT:1,STYLE:1,NOSCRIPT:1,IFRAME:1,CANVAS:1,VIDEO:1,AUDIO:1,IMG:1,INPUT:1,TEXTAREA:1,SELECT:1,OPTION:1,BR:1,HR:1};
  var el=t;
  if(el.ownerSVGElement||el.tagName.toLowerCase()==='svg'){el=el.closest('button,a,label,li,p,h1,h2,h3,h4,h5,h6,span,div')||null;}
  while(el&&el!==document.body){
    if(!skip[el.tagName]&&normalizeText(el.textContent).length>0){
      if(el.children.length===0)return el;
      var allowed={BUTTON:1,A:1,SPAN:1,P:1,H1:1,H2:1,H3:1,H4:1,H5:1,H6:1,LABEL:1,LI:1,STRONG:1,EM:1,SMALL:1,TD:1,TH:1,DT:1,DD:1,DIV:1,BLOCKQUOTE:1,FIGCAPTION:1};
      if(allowed[el.tagName]&&!el.querySelector('input,textarea,select,button button'))return el;
    }
    el=el.parentElement;
  }
  return null;
}
function activateEdit(el){
  if(!el||el===activeEl)return;
  if(activeEl)commitActive();
  var txt=normalizeText(el.textContent);if(!txt)return;
  activeEl=el;activeBefore=txt;activeLabel=tagCN(String(el.tagName).toLowerCase())+' · '+txt.slice(0,20);
  el.setAttribute('data-morph-editing','');el.setAttribute('contenteditable','true');el.setAttribute('spellcheck','false');
  el.addEventListener('blur',onActiveBlur);el.addEventListener('input',onActiveInput);
  try{el.focus({preventScroll:true});var range=document.createRange();range.selectNodeContents(el);range.collapse(false);var sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);}catch(e){}
  showHighlight(el,'edit');post({type:'edit:activate',target:{selector:selectorFor(el),label:activeLabel}});
}
document.addEventListener('click',function(e){
  if(mode==='browse')return;
  if(mode==='inspect'){
    var el=eventTargetEl(e);if(!el)return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    post({type:'pick',target:describe(el,true)});
    return;
  }
  if(mode==='edit'){
    var t=e.target;if(!t||t.nodeType!==1)return;
    if(activeEl&&activeEl.contains(t)){return;}
    if(isNativeField(t)||(t.closest&&t.closest('input,textarea,select'))){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return;}
    if(t.closest('#__morph_highlight'))return;
    var candidate=pickEditable(t);
    if(!candidate){return;}
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    activateEdit(candidate);
    return;
  }
},true);
document.addEventListener('submit',function(e){if(mode!=='browse'){e.preventDefault();e.stopPropagation();}},true);
document.addEventListener('keydown',function(e){
  if(mode==='browse')return;
  if(e.key==='Escape'){if(activeEl)commitActive();setMode('browse');post({type:'mode:escape'});e.preventDefault();e.stopPropagation();}
},true);

function setMode(next){
  if(next!=='inspect'&&next!=='edit')next='browse';
  if(next===mode){if(next==='browse'&&activeEl)commitActive();return;}
  if(activeEl)commitActive();
  mode=next;hideHighlight();
  try{document.documentElement.style.cursor=mode==='inspect'?'crosshair':mode==='edit'?'text':'';}catch(e){}
  post({type:'mode:ack',mode:mode});
}

/* ---------- annotation pins ---------- */
function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
function computePins(){
  if(!currentAnnotations.length)return;
  var out=[];
  for(var i=0;i<currentAnnotations.length;i++){
    var a=currentAnnotations[i];if(!a||!a.id||!a.selector){continue;}
    try{
      var el=document.querySelector(a.selector);
      if(!el){out.push({id:a.id,visible:false});continue;}
      var r=el.getBoundingClientRect();var cs=window.getComputedStyle(el);
      var visible=r.width>0&&r.height>0&&r.bottom>0&&r.top<window.innerHeight&&r.right>0&&r.left<window.innerWidth&&cs.display!=='none'&&cs.visibility!=='hidden';
      out.push({id:a.id,visible:visible,x:clamp(r.right-2,14,window.innerWidth-14),y:clamp(r.top+2,14,window.innerHeight-14)});
    }catch(e){out.push({id:a.id,visible:false});}
  }
  post({type:'pins:update',pins:out});
}
function schedulePins(){if(pinScheduled)return;pinScheduled=true;requestAnimationFrame(function(){pinScheduled=false;computePins();});}
window.addEventListener('resize',schedulePins);window.addEventListener('scroll',schedulePins,true);
try{var mo=new MutationObserver(function(){schedulePins();});mo.observe(document.body,{childList:true,subtree:true});}catch(e){}
setInterval(schedulePins,1600);

/* ---------- parent bridge ---------- */
window.addEventListener('message',function(ev){
  var d=ev.data;if(!d||d.source!=='morph-parent')return;
  if(d.type==='init'){if(typeof d.mode==='string')setMode(d.mode);if(Array.isArray(d.annotations)){currentAnnotations=d.annotations;schedulePins();}}
  else if(d.type==='mode'){setMode(d.mode);}
  else if(d.type==='annotations'){currentAnnotations=Array.isArray(d.annotations)?d.annotations:[];schedulePins();}
  else if(d.type==='edit:commit'){if(activeEl)commitActive();emitEditMap();}
  else if(d.type==='edit:discard'){if(activeEl){clearTimeout(editInputTimer);detachActive();hideHighlight();}editMap={};emitEditMap();}
  else if(d.type==='request:qa'){scheduleReport(0);}
});
function announce(){post({type:'ready',title:document.title||'',url:location.href});}
announce();setTimeout(announce,250);setTimeout(function(){post({type:'ready',title:document.title||'',url:location.href});schedulePins();},900);
})();
`;

function jsonForScript(value: unknown): string {
  return JSON.stringify(value ?? {})
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Inject the preview bridge into an HTML document, seeding local storage with the saved app state.
 * Used both for live previews and for standalone downloads (top-level mode hydrates native localStorage).
 */
export function injectPreviewRuntime(html: string, state: Record<string, string> | null | undefined): string {
  const stateJson = jsonForScript(state ?? {});
  const snippet = `<script data-morph-runtime="1">window.__MORPH_STATE__=${stateJson};\n${RUNTIME_JS}</script>`;
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (m) => `${m}\n${snippet}`);
  if (/<html\b[^>]*>/i.test(html)) return html.replace(/<html\b[^>]*>/i, (m) => `${m}\n<head>${snippet}</head>`);
  return `${snippet}\n${html}`;
}

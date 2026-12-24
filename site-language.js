/* Shared, local-only UI localization; never changes user inputs or canonical IDs.
   The source language is retained per DOM node; the dictionary keys are canonical English UI strings. */
(function(){
 'use strict';
 const L=window.PurveyorLocale, C=window.PurveyorCopy;
 if(!L||!C)return;
 const valid=x=>['en','es','fr'].includes(x);
 let current=L.detect(window), mode='auto';
 try{const s=localStorage.getItem(L.key);if(valid(s))mode=s}catch{}
 const tags={en:'en',es:'es-MX',fr:'fr-CA'};
 const skip='script,style,textarea,input,code,pre,svg text,[data-user-text],#mandate001,[data-original-copy],a[href*="substack.com/p/"]:not(.btn)';
 const nodeState=new WeakMap(),attrState=new WeakMap();
 const text=(s,code=current)=>{
  if(code==='en'||typeof s!=='string')return s;
  const n=code==='es'?0:1;
  if(Object.hasOwn(C,s))return C[s][n];
  let m;
  if((m=s.match(/^(\d+) videos$/)))return m[1]+(code==='es'?' videos':' vidéos');
  if((m=s.match(/^(\d+) posts, newest first\. ♪ marks audio posts\.$/)))return code==='es'?m[1]+' publicaciones, de más reciente a más antigua. ♪ indica audio.':m[1]+' publications, les plus récentes d’abord. ♪ indique l’audio.';
  if((m=s.match(/^Contents · (\d+) installments$/)))return code==='es'?'Contenido · '+m[1]+' entregas':'Sommaire · '+m[1]+' volets';
  if((m=s.match(/^(English|Français|Español) · (\d+) (installments|posts)$/)))return m[1]+' · '+m[2]+' '+(code==='es'?(m[3]==='posts'?'publicaciones':'entregas'):(m[3]==='posts'?'publications':'volets'));
  // Numeric displays remain numerically identical; translate only known surrounding labels.
  if(s.startsWith('Planned cumulative target · '))return text('Planned cumulative target',code)+s.slice('Planned cumulative target'.length).replace('USD in compute credits',text('USD in compute credits',code));
  if(/^\d+% of requirements covered$/.test(s))return s.replace('of requirements covered',text('of requirements covered',code));
  if(/^(Reviewed|Current stage|Locked|Proposed) · \+/.test(s)){let chunks=s.split(' · ');return text(chunks[0],code)+' · '+chunks[1].replace('USD in compute credits',text('USD in compute credits',code))}
  if(/^\d[\d,.]* \/ \d/.test(s)&&s.includes(' · ')){let chunks=s.split(' · ');return chunks[0].replace('USD in compute credits',text('USD in compute credits',code))+' · '+text(chunks.slice(1).join(' · '),code)}
  if(/^\d+\.\d{8} BTC · \d+ /.test(s)){
   let out=s;for(const k of ['confirmations. Transfer verified; campaign allocation and contributor identity are not yet verified.','of 6 confirmations. Waiting for confirmation. Nothing credited.','This transaction also spends from the receiving address; it may be wallet change.'])out=out.replace(k,text(k,code));return out;
  }
  return s;
 };
 const safe=e=>e&&!e.closest(skip);
 function localizeText(node){
  const p=node.parentElement;if(!safe(p))return;
  const v=node.nodeValue;let rec=nodeState.get(node);
  if(!rec||v!==rec.last){rec={source:v,last:v};nodeState.set(node,rec)}
  const source=rec.source,clean=source.trim();if(!clean)return;
  const target=text(clean);
  if(p.tagName==='OPTION'&&!p.hasAttribute('value'))p.setAttribute('value',clean);
  const next=source.replace(clean,target);rec.last=next;if(v!==next)node.nodeValue=next;
 }
 function localizeAttr(e,k){
  const v=e.getAttribute(k);if(v==null)return;
  let a=attrState.get(e);if(!a){a={};attrState.set(e,a)}
  let r=a[k];if(!r||v!==r.last){r={source:v,last:v};a[k]=r}
  r.last=text(r.source);if(v!==r.last)e.setAttribute(k,r.last);
 }
 const attrs=['aria-label','placeholder','alt','title'];
 function localizeRoot(root){
  if(root.nodeType===3){localizeText(root);return;}
  if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1&&!safe(root))return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(walker.nextNode())localizeText(walker.currentNode);
  const elems=root.querySelectorAll?.('[aria-label],[placeholder],[alt],[title],meta[name=description],meta[property="og:description"],meta[property="og:title"],template')??[];
  for(const e of [...(root.nodeType===1?[root]:[]),...elems]){
   if(!safe(e))continue;
   for(const k of attrs)localizeAttr(e,k);
   if(e.matches('meta[name=description],meta[property="og:description"],meta[property="og:title"]'))localizeAttr(e,'content');
   // Do not translate template markup ahead of cloning; the live copy is localized after render.
  }
 }
 function control(){
  const wrap=document.createElement('div');wrap.className='site-languages';wrap.setAttribute('role','group');
  wrap.innerHTML='<span class="locale-label"></span><div class="locale-choices"><button type="button" data-locale="en" lang="en" aria-label="English">EN</button><button type="button" data-locale="es" lang="es-MX" aria-label="Español (México)">ES</button><button type="button" data-locale="fr" lang="fr-CA" aria-label="Français (Canada)">FR</button><button type="button" data-locale="auto"></button></div>';
  wrap.dataset.originalCopy='';
  let retained=null;wrap.addEventListener('pointerdown',()=>{const x=document.activeElement;retained=x?.matches('input:not([type=radio]):not([type=checkbox]),textarea')?{x,start:x.selectionStart,end:x.selectionEnd,direction:x.selectionDirection}:null});
  wrap.addEventListener('click',e=>{const b=e.target.closest('button[data-locale]');if(b){set(b.dataset.locale);if(retained?.x.isConnected&&!retained.x.disabled){retained.x.focus({preventScroll:true});if(retained.start!==null)try{retained.x.setSelectionRange(retained.start,retained.end,retained.direction)}catch{}}retained=null}});
  return wrap;
 }
 function syncControls(){
  for(const wrap of document.querySelectorAll('.site-languages')){
   const language=text('Language'),automatic=text('Automatic');
   wrap.setAttribute('aria-label',language);
   wrap.querySelector('.locale-label').textContent=language+' · '+({en:'English',es:'Español',fr:'Français'})[current]+(mode==='auto'?' · '+automatic:'');
   for(const b of wrap.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.locale===mode));
   const auto=wrap.querySelector('[data-locale=auto]');auto.textContent=automatic;auto.setAttribute('aria-label',text('Use browser language'));
  }
 }
 function set(code){
  if(!valid(code)&&code!=='auto')return;
  const r=L.choose(window,code);current=r.code;mode=code;
  document.documentElement.lang=tags[current];
  localizeRoot(document);syncControls();
  window.dispatchEvent(new CustomEvent('purveyor-language',{detail:{code:current,mode}}));
 }
 window.PurveyorSiteLanguage=Object.freeze({get code(){return current},get mode(){return mode},set,text,tag:()=>tags[current]});
 document.documentElement.lang=tags[current];
 const start=()=>{
  const top=document.querySelector('header nav')||document.querySelector('header')||document.body;
  if(top===document.body)top.prepend(control());else top.append(control());
  const dlg=document.querySelector('dialog');if(dlg)dlg.insertBefore(control(),dlg.querySelector('#body'));
  const style=document.createElement('style');style.textContent='.site-languages{display:flex;align-items:center;flex-wrap:wrap;gap:3px 10px;flex-basis:100%;padding:8px 0;color:inherit}.locale-label{font:600 12px/1.2 Arial,sans-serif;color:inherit}.locale-choices{display:flex;gap:4px;flex-wrap:wrap}.site-languages button{min-height:40px;padding:6px 11px;font:700 12px/1.4 Arial,sans-serif;color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;cursor:pointer}.site-languages button[aria-pressed=true]{background:#ffcd56;color:#061329;border-color:#ffcd56;text-decoration:underline;text-underline-offset:3px}.site-languages button:focus-visible{outline:3px solid #448aff;outline-offset:2px}header nav:has(.site-languages){height:auto;min-height:78px;flex-wrap:wrap;padding-bottom:5px}.site-languages{order:10}header nav:after{display:none}header .site-languages{color:#fff}dialog .site-languages{color:#0b1933}@media(max-width:760px){header nav:has(.site-languages){min-height:65px;gap:4px 12px}header nav .brand{font-size:14px;flex:1 1 110px;min-width:0;max-width:none}header nav .line{font-size:12px;padding:8px;max-width:55%;white-space:normal;text-align:center;flex:0 1 auto;margin-left:auto}header nav .navdemo{padding:6px 0}.site-languages{padding:5px 0;gap:4px}.locale-choices button{min-height:44px}header h1{overflow-wrap:anywhere}}.tabs{flex-wrap:wrap;gap:10px}';document.head.append(style);
  localizeRoot(document);syncControls();

 };
  // Every new app-rendered label is localized in place. No rerender of drafts, controls or dialogs.
  const observer=new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')localizeText(r.target);else if(r.type==='childList')for(const n of r.addedNodes)localizeRoot(n);else if(r.type==='attributes'&&safe(r.target))localizeAttr(r.target,r.attributeName)}});
  observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:[...attrs,'content']});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

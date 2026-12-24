import {fixtures,roles,initialState,apply,publicFeed,available,impact,funding,campaign,exportDemo} from './model.mjs';
import {t,languages} from './i18n.mjs';

const app=document.querySelector('#app'), notice=document.querySelector('#notice');
const storeKey='owp-beta-0.1-merged', prefKey='owp-prefs-0.1';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const loaded=read(storeKey,null);
let state=loaded?.version===1&&loaded.people&&loaded.orders&&loaded.animals&&loaded.contributions?loaded:initialState();
let prefs={lang:'en',theme:'dark',low:false,role:'contributor',...read(prefKey,{})};
const sharedLocale=window.PurveyorLocale;
if(sharedLocale)prefs.lang=sharedLocale.detect(window);
if(!Object.hasOwn(languages,prefs.lang)) prefs.lang='en';
let languageMode='auto';try{const choice=localStorage.getItem(sharedLocale?.key);if(Object.hasOwn(languages,choice))languageMode=choice}catch{}
if(!roles.includes(prefs.role)) prefs.role='contributor';
if(!['dark','light'].includes(prefs.theme)) prefs.theme='dark';
let badgeCampaign='inner',badgePatron='harbor',personId='river', helpId='river', region='all', category='all', offerCategory='all', recordType='observation', timer, installPrompt;
const routes=['discover','recovery','contribute','health','profile','shop','impact'];
const pledged=new Map();
const newPledgeKey=()=>crypto.randomUUID?.();
const route=()=>routes.includes(location.hash.slice(1))?location.hash.slice(1):'discover';
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tx=k=>html(t(prefs.lang,k));
const is=(...r)=>r.includes(prefs.role);
const people=()=>Object.keys(state.people);
const img=(src,cls='cover')=>prefs.low?'':`<img class="${cls}" src="./assets/${html(src)}" alt="" ${cls==='cover'?'loading="lazy" width="480" height="270"':''}>`;
const link=(label,r,cls='secondary')=>`<a class="button ${cls}" href="#${r}">${tx(label)}</a>`;
const act=(label,action,data={},cls='secondary')=>`<button type="button" class="${cls}" data-action="${action}" data-payload="${html(JSON.stringify(data))}">${tx(label)}</button>`;
const submit=(label,cls='primary')=>`<button class="${cls} full" type="submit">${tx(label)}</button>`;
const chip=(k)=>`<span class="chip">${tx(k)}</span>`;
const date=(str)=>new Intl.DateTimeFormat(sharedLocale?.tag(prefs.lang)??prefs.lang,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(str+'T00:00:00Z'));
const price=(c)=>new Intl.NumberFormat(sharedLocale?.tag(prefs.lang)??prefs.lang,{style:'currency',currency:'USD',currencyDisplay:'code'}).format(c/100);
const select=(label,name,choices,value,controlled=false)=>`<label>${tx(label)}<select name="${name}" ${controlled?'data-field="'+name+'"':''}>${choices.map(x=>`<option value="${html(x[0])}" ${x[0]===value?'selected':''}>${html(x[1])}</option>`).join('')}</select></label>`;
const choices=(keys)=>keys.map(k=>[k,t(prefs.lang,k)]);
const heading=(line,title,desc)=>`<header class="heading"><p class="eyebrow">${tx(line)}</p><h1 id="pagetitle" tabindex="-1">${tx(title)}</h1><p class="muted">${tx(desc)}</p></header>`;
const box=(title,inner)=>`<section class="box"><h2>${tx(title)}</h2>${inner}</section>`;
const card=(asset,inner)=>`<article class="card">${asset?img(asset):''}<div class="card-body">${inner}</div></article>`;
const form=(action,inner)=>`<form class="formgrid" data-form="${action}">${inner}</form>`;
const item=(key,value,min,max,step=1)=>`<label>${tx(key)}<input name="${key}" type="number" value="${value}" min="${min}" max="${max}" step="${step}" required></label>`;
const empty=(key='none')=>`<p class="muted">${tx(key)}</p>`;
const icons={
 discover:'<circle cx="12" cy="12" r="8"/><path d="m15.4 8.6-2 5-5 2 2-5z"/>',
 recovery:'<path d="M3 9a4 4 0 0 1 8-1l1 2 1-2a4 4 0 0 1 8 1c0 5-9 11-9 11S3 14 3 9z"/>',
 contribute:'<path d="M3 11h18v9H3zM2 7h20v4H2m10-4v13m0-13C7 8 6 3 9 3c2 0 3 4 3 4s1-4 3-4c3 0 2 5-3 4z"/>',
 health:'<path d="M20 4C7 3 4 9 5 15c4 6 16 0 15-11zM4 21c4-5 8-8 12-11"/>',
 profile:'<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2"/>',
 theme:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>'
};
const icon=(key)=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`;
function rolePicker(){return select('asRole','role',choices(roles),prefs.role,true);}
function rolesBox(){return `<div class="role-panel"><div><p class="eyebrow gold">${tx('access')}</p><p class="muted">${tx('roleNote')}</p></div>${rolePicker()}</div>`;}
function discover(){
 const feed=publicFeed(state).filter(p=>(region==='all'||p.region===region)&&(category==='all'||p.needs.includes(category)));
 return `<section class="hero">${prefs.low?'':'<picture class="hero-picture"><source media="(max-width: 690px)" srcset="./assets/recovery-dawn-small.webp"><img class="hero-art" src="./assets/recovery-dawn.webp" alt="" fetchpriority="high"></picture>'}<p class="eyebrow">MXTM TECHNOLOGIES · REGENESIS</p><h1 id="pagetitle" tabindex="-1">${tx('welcome')}</h1><p>${tx('welcomeDesc')}</p><div class="actions"><a class="button primary" href="#journeys" data-jump>${tx('explore')}</a>${link('shop','shop')}</div></section>
 ${rolesBox()}
 <section class="heading" id="journeys" tabindex="-1"><p class="eyebrow">${tx('discover')}</p><h2>${tx('journeys')}</h2><p class="muted">${tx('journeysDesc')}</p>
 <div class="formgrid">${select('region','region',choices(['all','coast','forest']),region,true)}${select('category','category',choices(['all',...fixtures.contributions]),category,true)}</div></section>
 <section class="grid two">${feed.length?feed.map(p=>card(p.asset,`<div class="chiprow">${chip('badge')}${chip(p.region)}</div><h3>${html(p.alias)}</h3><p class="muted">${tx('intro'+p.alias)}</p><strong>${tx(p.milestone.code)}</strong><small class="mono">${date(p.milestone.day)}</small><div class="chiprow">${p.needs.map(chip).join('')}</div><div class="actions"><a class="button secondary" data-help="${p.personId}" href="#contribute">${tx('support')}</a></div>`)).join(''):empty()}</section>
 <section class="box feature"><div><p class="eyebrow gold">${tx('impact')}</p><h2>${tx('storeTitle')}</h2><p class="muted">${tx('marketDesc')}</p></div><div class="actions">${link('shop','shop','primary')}${link('impact','impact')}</div></section>`;
}
function consent(p){
 const milestones=p.events.filter(e=>e.kind==='milestone').slice().reverse();
 const options=['story','photo'].map((kind,i)=>`<div class="opt"><b>${tx(i?'illustrationPermission':'story')}</b><p>${tx(i?'photoExplain':'storyExplain')}</p><div class="actions">${chip(p.consent[kind]?'on':'off')}${is('beneficiary')?act(p.consent[kind]?'disable':'enable','consent',{personId:p.id,kind,allow:!p.consent[kind]}):''}</div></div>`).join('');
 return options+(is('beneficiary')?p.consent.story&&milestones.length?form('publish',select('milestone','eventId',milestones.map(e=>[e.id,t(prefs.lang,e.code)+' · '+date(e.day)]),p.published)+submit('publish')):'':empty('sharing'))+(p.published?`<p class="eyebrow green">${tx('published')}</p>`:'');
}
function timeline(events,p){
 const shown=events.slice().reverse().filter(e=>e.kind!=='photo'||p?.consent?.photo);
 return shown.length?`<ol class="timeline">${shown.map(e=>`<li class="${e.kind==='milestone'?'milestone':''}"><span class="mono">${date(e.day)} · ${tx(e.kind==='intake'?'animalCare':e.kind==='support'?'vet':e.kind)}</span><p><strong>${tx(e.code)}</strong></p>${e.kind==='measurement'?`<span class="mono">${html(e.lengthMm)} × ${html(e.widthMm)} mm</span>`:''}${e.kind==='photo'?img('care.svg','inlineimg'):''}</li>`).join('')}</ol>`:empty('noRecords');
}
function recovery(){
 const canRegister=is('beneficiary','caregiver'), canAccess=is('beneficiary','caregiver','organization');
 const remaining=Object.keys(fixtures.people).filter(k=>!Object.hasOwn(state.people,k));
 if(!people().includes(personId)) personId=people()[0];
 const p=state.people[personId];
 const formRegister=canRegister&&remaining.length?box('register',form('register',select('participant','personId',remaining.map(k=>[k,fixtures.people[k].name]))+submit('registerAction'))):'';
 const head=heading('private','passport','passportDesc')+rolesBox();
 if(!canAccess) return head+box('private',empty('roleNote'));
 if(!p) return head+empty('noProfiles')+formRegister;
 const profile=fixtures.people[p.id];
 if(!profile) return head+empty('noProfiles');
 const options=people().map(k=>[k,fixtures.people[k].name]);
 if(recordType==='photo'&&!p.consent.photo) recordType='observation';
 const recordOptions=Object.keys(fixtures.records).filter(k=>k!=='photo'||p.consent.photo);
 const recordForm=is('caregiver')&&p.caregiver?box('addRecord',form('record',select('kind','recordType',choices(recordOptions),recordType,true)+select('entry','code',choices(fixtures.records[recordType]))+
 `<label>${tx('date')}<input type="date" name="day" value="2026-12-21" min="2026-01-01" max="2027-12-31" required></label>`+
 (recordType==='measurement'?item('length',24,1,200)+item('width',12,1,200):'')+submit('save'))):'';
 const assignForm=is('caregiver','organization')?form('assign',select('caregiver','caregiverId',Object.entries(fixtures.caregivers).map(([id,c])=>[id,c.name]),p.caregiver)+submit('assign','secondary')):'';
 return head+`<div class="shell"><div class="stack">${box('participant',select('selectParticipant','person',options,personId,true)+`<div class="participant">${img(profile.asset,'avatar')}<div><h3>${html(profile.name)}</h3><p class="muted">${tx('caregiver')}: ${p.caregiver?html(fixtures.caregivers[p.caregiver].name):tx('unassigned')}</p></div></div>`+assignForm)}${box('timeline',timeline(p.events,p))}${recordForm}</div><div class="stack">${box('consent',consent(p))}${formRegister}</div></div>`;
}
const participantPicker=(feed)=>select('selectParticipant','helpPerson',feed.map(p=>[p.personId,p.alias]),helpId,true);
function contribute(){
 const publicStories=publicFeed(state);
 const feed=is('organization')?people().map(id=>({personId:id,alias:fixtures.people[id].alias,needs:fixtures.people[id].needs})):publicStories;
 const can=is('contributor','organization');
 if(!feed.some(p=>p.personId===helpId)) helpId=feed[0]?.personId;
 const selection=feed.find(p=>p.personId===helpId);
 const entries=state.contributions.slice().reverse();
 return heading('contribute','market','marketDesc')+`<div class="actions">${link('shop','shop','primary')}${link('impact','impact')}</div>`+rolesBox()+
 (selection?box('direct',(is('organization')?empty('orgPrivate'):'')+participantPicker(feed)+`<div class="grid">${selection.needs.map(c=>card('care.svg',`<h3>${tx(c)}</h3><p class="muted">${tx('financial')}</p><div class="actions">${can?act('offer','contribute',{personId:helpId,code:c},'primary'):empty('noSupport')}</div>`)).join('')}</div>`):box('direct',empty()))+
 box('sanctuary',`<p class="muted">${tx('stayDesc')}</p><div class="grid two">${Object.entries(fixtures.slots).map(([id,s])=>{
 const count=available(state,id), booked=entries.some(c=>c.kind==='stay'&&c.personId===helpId&&c.slot===id);
 return card(s.asset,`<h3>${tx(id==='canopy'?'canopy':'lodge')}</h3><p class="muted">${tx(id==='canopy'?'accessible':'coastalAccess')}</p><p class="mono">${s.nights} ${tx('nights')} · ${count} ${tx('capacity')}</p>${can&&count&&selection&&!booked?act('reserve','reserve',{personId:helpId,slot:id},'primary'):booked?chip('delivered'):''}`);
 }).join('')}</div>`)+box('history',entries.length?`<ul class="plainlist">${entries.map(c=>`<li><strong>${tx(c.kind==='stay'?'stay':c.kind==='vet'?'vet':c.code)}</strong> · ${tx('delivered')}</li>`).join('')}</ul>`:empty());
}
function health(){
 const remaining=Object.keys(fixtures.animals).filter(k=>!Object.hasOwn(state.animals,k));
 return heading('health','animalTitle','animalDesc')+rolesBox()+box('animalCare',`<div class="grid two">${Object.values(state.animals).map(a=>{
 const info=fixtures.animals[a.id];
 return card(info.asset,`<div class="chiprow">${chip('badge')}${chip(info.region)}</div><h3>${html(info.name)}</h3>${timeline(a.events)}${a.supported?chip('delivered'):is('veterinary','contributor','organization')?act('vetOffer','supportAnimal',{animalId:a.id},'primary'):empty('vetRole')}`);
 }).join('')||empty()}</div>`)+
 (remaining.length&&is('veterinary','organization')?box('animalRegister',form('registerAnimal',select('animalCare','animalId',remaining.map(id=>[id,fixtures.animals[id].name]))+submit('animalRegister'))):'')+
 box('environment',`<p>${tx('alert')}</p><p class="muted">${tx('lab')}</p>`);
}
function impactPage(){
 const totals=impact(state);
 return heading('contribute','impact','impactDesc')+`<div class="grid metrics">${Object.entries(totals).map(([k,v])=>`<div class="box metric"><strong>${v}</strong><span>${tx(k)}</span></div>`).join('')}</div>`+box('ledger',`<p>${tx('fundingSeparation')}</p>`+link('shop','shop'));
}
const offerAssets={inner:'love-pirates-feature.webp', headliner:'purveyor-stage.svg', cenote:'purveyor-cenote.svg', coterie:'purveyor-stage.svg', remote:'purveyor-stage.svg', placement:'purveyor-coast.svg'};
function shop(){
 const f=funding(state);
 const categories=[...new Set(Object.values(fixtures.products).map(p=>p.category))];
 const cohort=campaign(state,badgeCampaign);
 const badge=cohort.standings.find(o=>o.patronId===badgePatron);
 const badgePanel=box('cohort',`<div class="formgrid">${select('offerCategory','badgeCampaign',choices(Object.keys(fixtures.products)),badgeCampaign,true)}${select('patron','badgePatron',Object.entries(fixtures.patrons).map(([id,p])=>[id,p.name]),badgePatron,true)}</div>
 <p class="muted">${tx('cohortTarget')} · ${cohort.standings.length}/5 · ${tx(cohort.status)}</p><p class="muted">${tx('reviewNeeded')}</p>
 <div class="badge-preview"><div class="row"><span class="eyebrow gold">PURVEYOR · NFP</span>${chip('badge')}</div><h3>${tx('credential')}</h3><p>${html(fixtures.patrons[badgePatron].name)} · ${tx(badgeCampaign)}</p>${badge?`<p class="mono">${tx('rank')} ${badge.rank} · ${price(badge.amountCents)}</p>${badge.rank<=2?chip(badge.rank===1?'firstPerk':'secondPerk'):''}`:''}<p class="muted">${tx('credentialNote')}</p></div>`);
 const about=box('about',`<p>${tx('steps')}</p><div class="actions"><a class="button secondary" href="https://mxtm.substack.com/p/purveyorsite-reassessment-20-public" target="_blank" rel="noopener noreferrer">${tx('article')}</a></div>
 ${prefs.low?'':`<details><summary>${tx('storyComic')}</summary><img class="original-comic" src="./assets/purveyor-comic.webp" alt="${tx('comicAlt')}" loading="lazy"></details>`}`);
 return `<section class="store-hero prestige">${img('love-pirates-feature.webp','store-backdrop')}${heading('shop','storeTitle','storeDesc')}<div class="actions"><a class="button primary" href="#offers" data-jump>${tx('offerCategory')}</a><a class="button secondary" href="#ledger" data-jump>${tx('ledger')}</a></div></section>`+rolesBox()+
 `<div id="offers" class="shop-filter" tabindex="-1">${select('offerCategory','offers',choices(['all',...categories]),offerCategory,true)}<span class="muted">${tx('stillOpen')}</span></div>
 <div class="grid shop-cards">${Object.entries(fixtures.products).filter(([,p])=>offerCategory==='all'||p.category===offerCategory).map(([id,p])=>{
 const c=campaign(state,id), pct=Math.floor(c.totalCents*100/c.thresholdCents);
 return card(offerAssets[id]??p.asset,`<div class="chiprow">${chip(p.category)}${chip(c.status)}</div><h3>${tx(id)}</h3><p class="muted">${tx(id+'Desc')}</p>
 <div class="campaign-progress"><div class="row"><strong class="gold">${price(c.totalCents)}</strong><span class="mono">${pct}%</span></div><progress aria-label="${tx('threshold')}" value="${Math.min(c.totalCents,c.thresholdCents)}" max="${c.thresholdCents}"></progress><small>${tx('threshold')} · ${price(c.thresholdCents)}</small></div>
 <details data-campaign="${id}"><summary>${tx('standings')}</summary><ol class="ranklist">${c.standings.map(o=>`<li><span><b>${o.rank}</b> · ${html(o.name)}</span><span class="mono">${price(o.amountCents)}</span></li>`).join('')}</ol><p class="muted">${tx('stillOpen')}</p></details>
 <p class="mono gold">${price(p.priceCents)} · ${tx('pledgeUnit')}</p>${is('organization','contributor')?form('checkout',`<input type="hidden" name="productId" value="${id}">`+select('patron','patronId',Object.entries(fixtures.patrons).map(([id,p])=>[id,p.name]))+item('quantity',1,1,5)+submit('checkout')):empty('noSupport')}
 ${is('organization')&&c.crossed?`<div class="actions">${c.approved?act('reviewNo','campaignReview',{productId:id,approve:false}):act('reviewYes','campaignReview',{productId:id,approve:true})}</div>`:''}`);
 }).join('')}</div>`+
 `<section class="box" id="ledger" tabindex="-1"><h2>${tx('ledger')}</h2><div class="chiprow">${chip('undecided')}</div><p class="muted">${tx('fundingSeparation')}</p>
 <div class="grid metrics">${[[price(f.grossCents),'gross'],[price(f.allocatedCents),'earmarked'],[f.pendingOrders,'pendingOrders']].map(([v,k])=>`<div class="box metric"><strong>${v}</strong><span>${tx(k)}</span></div>`).join('')}</div>`+
 (f.orders.length?f.orders.slice().reverse().map(o=>`<div class="opt"><div class="row"><b>${tx(o.productId)} × ${o.quantity}</b><small class="mono">${price(o.grossCents)} · ${o.allocationCents===null?tx('pending'):price(o.allocationCents)}</small></div>${o.allocationCents===null&&is('organization')?(campaign(state,o.productId).approved?form('allocate',`<input type="hidden" name="orderId" value="${html(o.id)}">`+item('amount','',0.01,o.grossCents/100,0.01)+submit('allocate')):empty('fundingWait')):''}</div>`).join(''):empty())+
 `</section>`+badgePanel+about+`<div class="actions">${link('contribute','contribute')}${link('impact','impact')}</div>`;
}
function profile(){
 return heading('profile','privacy','localNote')+rolesBox()+
 box('consent',`<p>${tx('storyExplain')}</p><p class="muted">${tx('photoExplain')}</p><div class="actions">${link('passport','recovery')}</div>`)+
 box('prefs',`<p>${tx('bandwidthDesc')}</p><div class="actions">${act('theme','theme')}${act('bandwidth','low',{},prefs.low?'primary':'secondary')}</div>`)+
 box('install',`<p>${tx('installDesc')}</p>${installPrompt?act('installAction','install',{},'primary'):''}`)+
 box('device',`<p>${tx('localNote')}</p><div class="actions">${act('export','export')}${act('reset','reset',{},'warning')}${state.people[personId]&&is('beneficiary')?act('delet','delete',{personId},'warning'):''}</div>`);
}
const pages={discover,recovery,contribute,health,profile,shop,impact:impactPage};
let restoreLanguageDrafts=false;
function render(focus=false){
 const r=route();
 document.documentElement.lang=sharedLocale?.tag(prefs.lang)??prefs.lang;
 document.documentElement.dataset.theme=prefs.theme;
 document.documentElement.dataset.low=String(prefs.low);
 document.querySelector('meta[name=theme-color]').content=prefs.theme==='dark'?'#080f19':'#eff5f6';
 const active=document.activeElement;
 const draftForms=[...app.querySelectorAll('form[data-form]')].map(f=>({id:f.dataset.form,product:f.querySelector('[name=productId]')?.value,fields:[...f.elements].filter(x=>x.name&&!['submit','button'].includes(x.type)).map(x=>[x.name,x.value,x.checked])}));
 const field=active?.dataset?.field;
 const action=active?.dataset?.action;
 const payload=active?.dataset?.payload;
 const activeForm=active?.form?.dataset?.form;
 const formProduct=active?.form?.querySelector('[name=productId]')?.value;
 const openPanels=new Set([...app.querySelectorAll('[data-campaign][open]')].map(x=>x.dataset.campaign));
 app.innerHTML=`<a class="skip" href="#main" data-jump>${tx('skip')}</a><div class="suite"><div class="wrap"><a href="../">${({en:"Buy Me Some Compute",es:"Regálame capacidad de cómputo",fr:"Offrez-moi de la puissance de calcul"})[prefs.lang]}</a><a href="#shop" ${r==='shop'?'aria-current="page"':''}>Purveyor</a><a href="#discover" ${r==='discover'?'aria-current="page"':''}>${({en:'Open Wound',fr:'Open Wound',es:'Open Wound'})[prefs.lang]}</a></div></div><header class="top"><div class="wrap"><a class="brand" href="#discover"><img src="./assets/regenesis-mark.svg" alt="" width="43" height="43"><span>THE OPEN WOUND PROJECT<span>MXTM TECHNOLOGIES · 0.1 BETA</span></span></a><div class="controls"><select data-field="lang" aria-label="${tx('language')}"><option value="auto" ${languageMode==="auto"?"selected":""}>${({en:"Automatic",es:"Automático",fr:"Automatique"})[prefs.lang]} · ${languages[prefs.lang]}</option>${Object.entries(languages).map(([v,n])=>`<option value="${v}" ${v===languageMode?'selected':''}>${n}</option>`).join('')}</select><button type="button" data-action="theme" aria-label="${tx('theme')}">${icon('theme')}</button></div></div></header>
 <div class="ribbon"><div class="wrap"><span><b>${tx('badge')}</b> · ${tx('simulated')}</span><span class="connection">${tx(navigator.onLine?'online':'offline')}</span></div></div>
 <main id="main" class="wrap" tabindex="-1"><div class="page">${pages[r]()}</div></main>
 <nav class="bottom" aria-label="${tx('discover')} · ${tx('profile')}"><div class="wrap">${routes.slice(0,5).map(k=>`<a href="#${k}" ${r===k||((r==='impact'||r==='shop')&&k==='contribute')?'aria-current="page"':''}>${icon(k)}<span>${tx(k)}</span></a>`).join('')}</div></nav>`;
 if(restoreLanguageDrafts){for(const saved of draftForms){const f=[...app.querySelectorAll('form[data-form]')].find(x=>x.dataset.form===saved.id&&x.querySelector('[name=productId]')?.value===saved.product);if(!f)continue;for(const [name,value,checked] of saved.fields){const x=f.elements.namedItem(name);if(!x||x.type==='hidden')continue;if(x.tagName==='SELECT'&&![...x.options].some(o=>o.value===value))continue;x.value=value;if(x.type==='checkbox'||x.type==='radio')x.checked=checked;}}}
 restoreLanguageDrafts=false;
 for(const panel of app.querySelectorAll('[data-campaign]'))panel.open=openPanels.has(panel.dataset.campaign);
 if(focus){window.scrollTo(0,0);document.querySelector('#pagetitle')?.focus({preventScroll:true});}
 else if(field) [...app.querySelectorAll('[data-field]')].find(x=>x.dataset.field===field)?.focus({preventScroll:true});
 else if(action){const same=[...app.querySelectorAll('[data-action]')].find(x=>x.dataset.action===action&&x.dataset.payload===payload);(same??(action==='consent'?app.querySelector('.opt button'):null))?.focus({preventScroll:true});}
 else if(activeForm) [...app.querySelectorAll('[data-form]')].find(x=>x.dataset.form===activeForm&&(!formProduct||x.querySelector('[name=productId]')?.value===formProduct))?.querySelector('button')?.focus({preventScroll:true});
}
function flash(key,error=false){
 clearTimeout(timer);
 notice.classList.toggle('error',error);
 notice.textContent=t(prefs.lang,key);
 timer=setTimeout(()=>notice.textContent='',4400);
}
function persist(){
 try{localStorage.setItem(storeKey,JSON.stringify(state));return true;}catch{return false;}
}
function persistPrefs(){try{localStorage.setItem(prefKey,JSON.stringify(prefs));}catch{flash('memoryOnly',true);}}
function mutate(action,data){
 try{
   state=apply(state,prefs.role,action,data);
   if(action==='register') personId=data.personId;
   if(action==='reset'){personId='river';helpId='river';recordType='observation';region='all';category='all';}
   render();
   flash(persist()?'saved':'memoryOnly');
   if(action==='publish'&&!prefs.low){
     const emblem=document.createElement('img');
     emblem.className='symbol';emblem.src='./assets/regenesis-motion.svg';emblem.alt='';
     document.querySelector('.opt')?.parentElement?.prepend(emblem);
   }
   return true;
 }catch(e){
   flash(e.message==='photo_consent_required'?'needPhoto':'invalid',true);
 }
}
app.addEventListener('click',async e=>{
 const jump=e.target.closest('[data-jump]');
 if(jump){
   e.preventDefault();
   const target=document.getElementById(jump.hash.slice(1));
   target?.focus({preventScroll:true});target?.scrollIntoView();return;
 }
 const start=e.target.closest('[data-help]');if(start) helpId=start.dataset.help;
 const b=e.target.closest('[data-action]');if(!b)return;
 const {action,payload}=b.dataset;
 if(action==='theme'){prefs.theme=prefs.theme==='dark'?'light':'dark';persistPrefs();render();return;}
 if(action==='low'){prefs.low=!prefs.low;persistPrefs();render();return;}
 if(action==='install'&&installPrompt){try{await installPrompt.prompt();await installPrompt.userChoice;}catch{flash('invalid',true);}installPrompt=null;render();return;}
 if(action==='export'){
   const a=document.createElement('a');const u=URL.createObjectURL(new Blob([exportDemo(state)],{type:'application/json'}));a.href=u;a.download='open-wound-fictional-demo.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);return;
 }
 if(action==='reset'&&!window.confirm(t(prefs.lang,'resetConfirm')))return;
 if(action==='delete'&&!window.confirm(t(prefs.lang,'deleteConfirm')))return;
 mutate(action,JSON.parse(payload??'{}'));
});
app.addEventListener('change',e=>{
 const f=e.target.dataset.field,v=e.target.value;if(!f)return;
 switch(f){
 case 'lang':if(v==='auto'||Object.hasOwn(languages,v)){restoreLanguageDrafts=true;languageMode=v;prefs.lang=sharedLocale?.choose(window,v).code??(v==='auto'?'en':v);}break;
 case 'role':if(roles.includes(v)){prefs.role=v;persistPrefs();}break;
 case 'person':if(people().includes(v))personId=v;break;
 case 'helpPerson':if((is('organization')&&people().includes(v))||publicFeed(state).some(p=>p.personId===v))helpId=v;break;
 case 'region':if(['all','coast','forest'].includes(v))region=v;break;
 case 'category':if(['all',...fixtures.contributions].includes(v))category=v;break;
 case 'badgeCampaign':if(Object.hasOwn(fixtures.products,v))badgeCampaign=v;break;
 case 'badgePatron':if(Object.hasOwn(fixtures.patrons,v))badgePatron=v;break;
 case 'offers':if(['all',...Object.values(fixtures.products).map(p=>p.category)].includes(v))offerCategory=v;break;
 case 'recordType':if(Object.hasOwn(fixtures.records,v)) recordType=v;break;
 default:return;
 }render();
});
app.addEventListener('submit',e=>{
 const action=e.target.dataset.form;if(!action)return;
 e.preventDefault();
 const d=Object.fromEntries(new FormData(e.target));
 if(action==='assign'||action==='publish'||action==='record') d.personId=personId;
 if(action==='record'){
   d.kind=recordType;delete d.recordType;
   if(recordType==='measurement'){d.lengthMm=Number(d.length);d.widthMm=Number(d.width);delete d.length;delete d.width;}
 }
 if(action==='checkout'){
   d.quantity=Number(d.quantity);
   const signature=[d.productId,d.patronId,d.quantity].join(':');
   if(!pledged.has(signature))pledged.set(signature,newPledgeKey());
   if(pledged.get(signature))d.requestId=pledged.get(signature);
   if(mutate(action,d))pledged.delete(signature);
   return;
 }
 if(action==='allocate'){d.amountCents=Math.round(Number(d.amount)*100);delete d.amount;}
 mutate(action,d);
});
addEventListener('hashchange',()=>render(true));
for(const name of ['online','offline'])addEventListener(name,()=>render());
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(route()==='profile')render();});
addEventListener('appinstalled',()=>{installPrompt=null;if(route()==='profile')render();});
render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

// Run with Playwright and a local Chromium executable; no live site writes.
// npm install --no-save playwright (dev only), CHROMIUM_EXECUTABLE=/path/to/chrome node tests/mandate001.browser.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const old=cp.execFileSync('git',['show',(process.env.BASELINE||'fcb05b2542211e7f9275cbc16aaa3425c5ae07de')+':index.html'],{cwd:root,encoding:'utf8'});
const offlineCard=html.replace(/<script id="mandate001-script">[\s\S]*?<\/script>/,'');
const initial={projects:[],offers:[{i:0,what:'Previously saved fictional offer',when:'Before this review',credit:'Anonymous',extra:'Keep this',notes:'Preserved notes'}]};
const preview=process.env.PREVIEW_DIR;
const localeAssets=['/locale.js','/site-copy.js','/site-language.js'];
const analyticsAssets=['https://cloud.umami.is/script.js'];
// Only the exact approved versioned graph URI; no arbitrary query or origin/path suffix.
const graphAssets=['https://piratefirst.github.io/mxtm-substack-mirror/graph.html?v=orbit3'];
// The Oracle uses three local images and nine optional local studio narration files.
const oracleAssets=[...Array.from({length:3},(_,i)=>'/oracle-'+i+'.webp'),...['en','es','fr'].flatMap(lang=>Array.from({length:3},(_,i)=>'/oracle-'+lang+'-'+i+'.mp3'))];
const requestKey=(u,base)=>u.origin===base?u.pathname+u.search:u.origin+u.pathname+u.search;
const approved=(r,baseline,src,base)=>baseline.includes(r)||localeAssets.includes(r)||analyticsAssets.includes(r)||graphAssets.includes(r)||oracleAssets.includes(r)||src.some(s=>r===requestKey(new URL(s,base+'/'),base));
assert(!approved(graphAssets[0]+'&other=1',[],[],'http://localhost'));
assert(!approved('https://evil.example/locale.js',[],['./locale.js'],'http://localhost'));
assert(!approved('/oracle-en-9.mp3',[],[],'http://localhost'));
assert(!approved('/oracle-0.webp?unexpected=1',[],[],'http://localhost'));
assert(approved(graphAssets[0],[],[],'http://localhost'));
assert(approved('/oracle-fr-2.mp3',[],[],'http://localhost'));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff':'font/woff'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/before'||u.pathname==='/failed-card'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(u.pathname==='/before'?old:offlineCard);}
 const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(!file.startsWith(root+path.sep)){res.writeHead(404);return res.end();}
 try{const actual=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;res.setHeader('Content-Type',(mime[path.extname(actual)]||'application/octet-stream')+(actual.endsWith('.html')?'; charset=utf-8':''));res.end(fs.readFileSync(actual));}catch{res.writeHead(404);res.end();}
});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); const base='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 const labels={
  en:['You could test the offer form.','No matching need yet','You could review Spanish copy.'],
  fr:['Vous pourriez tester le formulaire d’offre.','Aucun besoin correspondant pour le moment','Vous pourriez réviser les textes en espagnol.'],
  es:['Podrías probar el formulario de ofertas.','Por ahora, ninguna necesidad coincide','Podrías revisar los textos en español.']
 };
 try{
  for(const width of [360,390,430,1280]){
   const context=await b.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});
   // Never contact third parties in local QA; capture and compare request sets.
   const requests=new Set();await context.route('**/*',r=>{let u=new URL(r.request().url());requests.add(requestKey(u,base));return u.origin===base?r.continue():r.abort()});
   await context.addInitScript(seed=>{if(window!==window.top)return;if(!localStorage.bmscRelease)localStorage.bmscRelease=JSON.stringify(seed);Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('denied')}}});},initial);
   const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'/before'); await page.waitForLoadState('load');const baselineRequests=[...requests].filter(x=>x!='/before').sort();const baselineSrc=await page.locator('[src]').evaluateAll(es=>es.map(e=>e.getAttribute('src')).sort());requests.clear();
   await page.goto(base+'/');await page.waitForLoadState('load');const newRequests=[...requests].filter(x=>x!='/').sort();
   assert.deepEqual((await page.locator('[src]').evaluateAll(es=>es.map(e=>e.getAttribute('src')).sort())).filter(s=>!localeAssets.includes(s.replace(/^\./,''))&&!analyticsAssets.includes(s)&&!graphAssets.includes(s)&&!oracleAssets.includes(s.replace(/^\./,''))),baselineSrc,'Only approved localization asset sources');
   assert(newRequests.every(r=>approved(r,baselineRequests,baselineSrc,base)),'No added request destinations');
   const storage=await page.evaluate(()=>localStorage.bmscRelease);
   assert.equal(await page.locator('#mandate001').evaluate(e=>e.open),false);
   await page.locator('#mandate001 summary').focus();await page.keyboard.press('Enter');
   assert.equal(await page.locator('#mandate001').evaluate(e=>e.open),true);
   assert.equal(await page.locator('#m001-result').getAttribute('aria-live'),'polite');
   for(const lang of Object.keys(labels)){
    await page.selectOption('#m001-lang',lang);
    assert.equal(await page.locator('#mandate001').getAttribute('lang'),lang==='fr'?'fr-CA':lang==='es'?'es-MX':'en');
    for(const [i,id] of ['A','C','B'].entries()){
     if(width<500)await page.locator('input[name="m001-offer"][value="'+id+'"]').tap();else await page.locator('input[name="m001-offer"][value="'+id+'"]').check();
     assert.equal(await page.locator('#m001-outcome').innerText(),labels[lang][i]);
     assert.equal(await page.locator('#m001-remaining li').count(),id==='C'?4:3);
     assert.equal(await page.locator('#m001-draft-panel').isVisible(),id!=='C');
     const draft=await page.locator('#m001-draft').inputValue();
     if(id==='C')assert.equal(draft,'');
     else{assert(draft.length>80);if(id==='B')assert(!draft.match(/Android/i),'no stale phone draft');}
     assert.equal(await page.evaluate(()=>localStorage.bmscRelease),storage);
    }
   }
   await page.selectOption('#m001-lang','en');await page.locator('input[name="m001-offer"][value="A"]').check();
   // Language switch with selection preserved and draft re-rendered.
   await page.selectOption('#m001-lang','fr');assert.equal(await page.locator('#m001-outcome').innerText(),labels.fr[0]);
   await page.selectOption('#m001-lang','en');
   await page.locator('#m001-copy').click();await page.waitForFunction(()=>document.querySelector('#m001-copy-status').textContent.includes('selected'));
   assert(await page.locator('#m001-draft').evaluate(e=>e.selectionEnd>e.selectionStart));
   assert.equal(await page.evaluate(()=>localStorage.bmscRelease),storage);
   assert(await page.locator('#mandate001').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'card width');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page width');
   if(preview&&width===390){
    fs.mkdirSync(preview,{recursive:true});
    await page.locator('input[name="m001-offer"][value="B"]').check();
    await page.locator('input[name="m001-offer"][value="A"]').check();
    await page.locator('#mandate001').screenshot({path:path.join(preview,'Mandate-001-mobile.png')});
    await page.locator('input[name="m001-offer"][value="C"]').check();
    await page.locator('#mandate001').screenshot({path:path.join(preview,'Mandate-001-mismatch.png')});
    await page.locator('#mandate001 summary').click();await page.locator('#atelier').screenshot({path:path.join(preview,'Mandate-001-collapsed.png')});
    await page.locator('#mandate001 summary').click();
   }
   await page.locator('#m001-real').click();
   assert.equal(await page.locator('dialog').isVisible(),true);
   for(const name of ['what','when','extra']) assert.equal(await page.locator('dialog [name="'+name+'"], dialog #'+name).first().inputValue(),'');
   assert.equal(await page.evaluate(()=>localStorage.bmscRelease),storage);
   await page.locator('#close').click();
   await page.getByRole('button',{name:'My proposals',exact:true}).click();assert.match(await page.locator('dialog').innerText(),/Previously saved fictional offer/);
   await page.locator('#close').click();
   await page.getByRole('button',{name:'Offer in kind',exact:true}).first().click();assert.equal(await page.locator('dialog').isVisible(),true);await page.locator('#close').click();
   await page.locator('#support').click();assert(await page.locator('dialog a[href^="https://paypal.me/"]').isVisible());assert(await page.locator('dialog a[href^="bitcoin:"]').isVisible());await page.locator('#close').click();
   assert.equal(await page.evaluate(()=>localStorage.bmscRelease),storage);
   assert([...requests].filter(r=>r!=='/').every(r=>approved(r,baselineRequests,baselineSrc,base)),'No new request destinations during specimen interactions');
   await page.goto(base+'/failed-card');assert.equal(await page.locator('#m001-controls').isVisible(),false);await page.getByRole('button',{name:'Offer in kind',exact:true}).first().click();assert.equal(await page.locator('dialog').isVisible(),true);
   assert.deepEqual(errors,[]);
   await page.goto(base+'/');await page.locator('#mandate001 summary').click();await page.locator('#m001-real').click();
   await page.locator('dialog [name=what]').fill('New fictional local QA offer');
   await page.locator('dialog [name=when]').fill('Local test only');
   await page.locator('dialog #extra').fill('Not submitted');
   await page.getByRole('button',{name:'Save & prepare brief',exact:true}).click();
   assert.equal(await page.getByRole('heading',{name:'AI mediation brief'}).count(),1);
   const saved=await page.evaluate(()=>JSON.parse(localStorage.bmscRelease));
   assert.deepEqual(saved.offers[0],initial.offers[0]);assert.equal(saved.offers.length,2);assert.equal(saved.offers[1].what,'New fictional local QA offer');
   await page.reload();await page.getByRole('button',{name:'My proposals',exact:true}).click();assert.match(await page.locator('dialog').innerText(),/Previously saved fictional offer/);assert.match(await page.locator('dialog').innerText(),/New fictional local QA offer/);
   console.log('PASS',width,'px: no overflow, only approved locale requests, keyboard, all EN/FR/ES A→C→B, language switch, clipboard denial, preserved drafts plus append/reload, blank handoff, direct offers, payment and card-script failure');
   await context.close();
  }
   const slow=await b.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
  await slow.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const sp=await slow.newPage();const cdp=await slow.newCDPSession(sp);
  await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:400,downloadThroughput:50000,uploadThroughput:20000});
  await sp.goto(base+'/',{waitUntil:'domcontentloaded'});await sp.locator('#mandate001 summary').click();await sp.locator('input[name=m001-offer][value=A]').check();
  assert.equal(await sp.locator('#m001-outcome').innerText(),labels.en[0]);
  await cdp.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await sp.locator('input[name=m001-offer][value=C]').check();assert.equal(await sp.locator('#m001-outcome').innerText(),labels.en[1]);await slow.close();console.log('PASS throttled initial load and offline-after-load interaction (not offline reload)');
 }finally{await b.close();server.close()}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1});

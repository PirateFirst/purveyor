const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff':'font/woff'};
const seed={projects:[{name:'Contact',category:'Software',goal:'Offer support',needs:'Project details',terms:'My proposals',test:'View milestones',pct:0}],offers:[{i:1,what:'Offer support',when:'Before launch',credit:'Anonymous',extra:'Keep this',notes:'<b>inert</b>'}]};
const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;const abs=path.resolve(root,'.'+pathname);if(!abs.startsWith(root+path.sep)&&abs!==root){res.writeHead(404);return res.end()}try{const p=fs.statSync(abs).isDirectory()?path.join(abs,'index.html'):abs;res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p))}catch{res.writeHead(404);res.end()}});
const titles={en:'Our First Client Is Ourselves',es:'Nuestro primer cliente somos nosotros',fr:'Notre premier client, c’est nous'};
const expected={en:'Project board',es:'Tablero de proyectos',fr:'Tableau des projets'};
async function run(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 const preview=process.env.PREVIEW_DIR;
 try{
  for(const [locale,langs,want] of [['es-MX',null,'es'],['es-ES',null,'es'],['es-AR',null,'es'],['fr-CA',null,'fr'],['fr-FR',null,'fr'],['en-US',null,'en'],['de-DE',['de-DE','fr-FR','en'],'fr'],['ja-JP',null,'en']]){
   const c=await browser.newContext({locale,viewport:{width:360,height:800},isMobile:true,hasTouch:true});if(langs)await c.addInitScript(v=>Object.defineProperty(navigator,'languages',{get:()=>v}),langs);
   await c.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   const p=await c.newPage();await p.goto(base);await p.waitForFunction(w=>document.documentElement.lang===w,want==='es'?'es-MX':want==='fr'?'fr-CA':'en');
   assert.equal(await p.locator('main>.row h2').innerText(),expected[want]);assert.equal(await p.locator('#m001-lang').inputValue(),want);assert.equal(await p.evaluate(()=>localStorage.getItem('purveyor.locale.v1')),null);
   console.log('PASS auto',locale,langs||'',want);await c.close();
  }
  for(const blocked of [true,false]){const c=await browser.newContext({locale:'es-MX'});await c.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addInitScript(b=>{if(window!==window.top)return;if(b)Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}});else localStorage.setItem('purveyor.locale.v1','unsupported')},blocked);const p=await c.newPage();await p.goto(base);assert.equal(await p.locator('main>.row h2').innerText(),expected.es);await p.locator('header [data-locale=fr]').click();assert.equal(await p.locator('main>.row h2').innerText(),expected.fr);await p.locator('header [data-locale=auto]').click();assert.equal(await p.locator('main>.row h2').innerText(),expected.es);await c.close();console.log('PASS',blocked?'blocked storage':'invalid stored locale');}
  for(const width of [320,360,390,1280]){
   const c=await browser.newContext({locale:'es-MX',viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
   const requests=new Set();await c.route('**/*',r=>{const u=new URL(r.request().url());requests.add(u.origin===base?u.pathname:u.origin+u.pathname);return u.origin===base?r.continue():r.abort()});
   await c.addInitScript(v=>{if(window!==window.top)return;if(!localStorage.bmscRelease)localStorage.bmscRelease=JSON.stringify(v);Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied')}}})},seed);
   const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/#atelier');await p.waitForFunction(()=>window.PurveyorSiteLanguage?.code==='es');
   const prior=await p.evaluate(()=>localStorage.bmscRelease);
   const select=async(code,inside=false)=>{await p.locator((inside?'dialog':'header')+' [data-locale="'+code+'"]').click();await p.waitForFunction(x=>window.PurveyorSiteLanguage?.mode===x,code)};
   for(const lang of ['en','fr','es']){
    await select(lang);assert.equal(await p.locator('main>.row h2').innerText(),expected[lang]);assert.equal(await p.locator('#m001-lang').inputValue(),lang);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'homepage overflow '+lang+' '+width);
    if(preview&&width===360){fs.mkdirSync(preview,{recursive:true});await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:path.join(preview,'home-'+lang+'.png')});}
    if(!await p.locator('#mandate001').evaluate(e=>e.open))await p.locator('#mandate001 summary').click();
    await p.locator('[name=m001-offer][value=A]').check();assert((await p.locator('#m001-draft').inputValue()).length>80);
    if(preview&&width===360)await p.locator('#mandate001').screenshot({path:path.join(preview,'mandate-'+lang+'.png')});
   }
   await p.locator('#m001-real').click();
   assert.equal(await p.locator('dialog h2').innerText(),'Ofrecer apoyo');
   const what=p.locator('dialog [name=what]'),when=p.locator('dialog [name=when]'),extra=p.locator('dialog #extra');
   await what.fill('Contact <img src=x> é 🌿');await when.fill('Mañana');await extra.fill('Test only');
   await p.locator('[name=credit]').selectOption('Linked mention');
   await what.focus();await what.evaluate(e=>e.setSelectionRange(3,8));await select('fr',true);
   assert.equal(await what.evaluate(e=>e.selectionStart),3);assert.equal(await what.evaluate(e=>e.selectionEnd),8);assert(await what.evaluate(e=>document.activeElement===e));
   assert.equal(await what.inputValue(),'Contact <img src=x> é 🌿');assert.equal(await when.inputValue(),'Mañana');assert.equal(await extra.inputValue(),'Test only');assert.equal(await p.locator('[name=credit]').inputValue(),'Linked mention');assert.equal(await p.locator('dialog h2').innerText(),'Offrir du soutien');
   await select('en',true);assert.equal(await p.locator('dialog h2').innerText(),'Offer support');assert.equal(await p.evaluate(()=>localStorage.bmscRelease),prior);
   await p.locator('#close').click();await p.getByRole('button',{name:'My proposals',exact:true}).click();await select('es',true);assert.equal(await p.locator('dialog h4').innerText(),'Contact');assert.equal(await p.locator('dialog p').innerText(),'Offer support');await p.locator('#close').click();
   await p.locator('#support').click();assert.equal(await p.locator('dialog a[href^="https://paypal.me/"]').getAttribute('href'),'https://paypal.me/MartinChartrand');assert.equal(await p.locator('dialog a[href^="bitcoin:"]').getAttribute('href'),'bitcoin:1NpHxmPfZjvMXSBPQvRWAALuC5BaKnFu6');await p.locator('#btcVerify').click();assert.match(await p.locator('#btcResult').innerText(),/64 caracteres/);await select('fr',true);assert.match(await p.locator('#btcResult').innerText(),/64 caractères/);
   if(width===360){
    let mode='verified';const txid='a'.repeat(64),block='b'.repeat(64),receiver='1NpHxmPfZjvMXSBPQvRWAALuC5BaKnFu6';
    await p.route('https://blockstream.info/api/**',r=>{const u=new URL(r.request().url());if(mode==='error')return r.fulfill({status:503,body:'offline'});
     if(u.pathname.endsWith('/blocks/tip/height'))return r.fulfill({status:200,body:'110'});
     if(u.pathname.includes('/block/'))return r.fulfill({json:{height:100,in_best_chain:true}});
     return r.fulfill({json:{txid,vout:[{scriptpubkey_address:mode==='unrelated'?'unrelated':receiver,value:1000}],status:mode==='pending'?{confirmed:false}:{confirmed:true,block_hash:block,block_height:100},vin:[]}})});
    for(const [m,pattern,visible] of [['verified',/Transfert vérifié/,true],['pending',/En attente de confirmation/,true],['unrelated',/Aucune sortie positive/,false],['error',/temporairement indisponible/,false]]){
     mode=m;await p.locator('#btcTx').fill(txid);await p.locator('#btcVerify').click();await p.waitForFunction(re=>new RegExp(re).test(document.getElementById('btcResult').textContent),pattern.source);assert.equal(await p.locator('#btcReceipt').isVisible(),visible);
    }
    await p.unroute('https://blockstream.info/api/**');
    console.log('PASS simulated Bitcoin verified, pending, unrelated and service error in French; no transfers');
   }
   await p.locator('#close').click();
   if(width===360){
    const cases=[['how','Comment ça fonctionne'],['policy','Conformité du financement'],['suggest','Suggérer des économies'],['agents','Bots et propositions'],['road','De v0.2 à v0.3'],['details','Créer Buy Me Some Compute v0.2'],['submitProject','Ébauche de projet'],['offer','Offrir du soutien'],['offers','Mes propositions'],['mediate','Fiche de médiation IA'],['historyView','RSI · Journal des versions']];
    for(const [fn,title] of cases){await p.evaluate(fn=>window[fn](0),fn);await p.waitForFunction(t=>document.querySelector('dialog #body h2')?.textContent===t,title);assert(await p.locator('dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),fn+' dialog overflow');await p.locator('#close').click();}
    console.log('PASS all eleven major dialog headings and mobile dialog width in French');
   }
   await p.reload();assert.equal(await p.locator('main>.row h2').innerText(),expected.fr);await select('auto');assert.equal(await p.locator('main>.row h2').innerText(),expected.es);assert.equal(await p.evaluate(()=>localStorage.getItem('purveyor.locale.v1')),null);
   await p.goto(base+'/contact/');assert.equal(await p.locator('#contact-title').innerText(),'Correspondencia escrita');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'contact overflow');
   await p.goto(base+'/?source=qa#shop');await p.waitForURL('**/open-wound-project/?source=qa#shop');await p.waitForFunction(()=>document.querySelector('[data-field=lang]'));assert.equal(await p.locator('html').getAttribute('lang'),'es-MX');await p.locator('[data-field=lang]').selectOption('fr');assert.equal(await p.locator('html').getAttribute('lang'),'fr-CA');await p.goto(base+'/mxtm-library/#start');assert.equal(await p.locator('a[href="#start"]').first().innerText(),'Commencez ici');
   if(width===360){await p.goto(base+'/mxtm-library/pages/01-start-here.html');assert.equal(await p.locator('h2').first().innerText(),'Commencez ici');assert(await p.locator('.site-languages').isVisible());}
   await p.goto(base+'/');assert.equal(await p.locator('main>.row h2').innerText(),expected.fr);assert.equal(await p.evaluate(()=>localStorage.bmscRelease),prior);await c.setOffline(true);const n=requests.size;await select('es');assert.equal(await p.locator('main>.row h2').innerText(),expected.es);assert.equal(requests.size,n);await c.setOffline(false);assert.deepEqual(errors,[]);
   console.log('PASS',width,'px: all locales, mobile layout, draft/history isolation, payment destinations, verifier error, cross-page preference, offline switching');await c.close();
  }
 }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1});

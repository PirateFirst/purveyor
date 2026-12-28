// Landing-page 3D Knowledge Graph band: placement, scroll guard, locales, overflow.
// NODE_PATH=/tmp/pw/node_modules CHROMIUM_EXECUTABLE=/usr/bin/google-chrome node tests/kgraph-embed.browser.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff':'font/woff','.txt':'text/plain; charset=utf-8'};
const preview=process.env.PREVIEW_DIR;
const graph='https://piratefirst.github.io/mxtm-substack-mirror/graph.html?v=orbit3';
const graphOrigin='https://piratefirst.github.io';
// Graph heading/orbit labels currently fall back to English; trilingual full-screen and funding labels still have assertions.
const labels={
 en:{kicker:'MXTM · The Music of Thought',title:'Live interactive 3D Knowledge Graph · Book of Books + Open Corpus',unlock:'Orbit 3D',lock:'✓ Done',full:'Full screen',aria:'Open the live 3D Knowledge Graph in full screen',round:'First round open · No prior report due'},
 es:{kicker:'MXTM · The Music of Thought',title:'Live interactive 3D Knowledge Graph · Book of Books + Open Corpus',unlock:'Orbit 3D',lock:'✓ Done',full:'Pantalla completa',aria:'Abrir el grafo de conocimiento 3D en vivo en pantalla completa',round:'Primera ronda abierta · Sin informe previo pendiente'},
 fr:{kicker:'MXTM · The Music of Thought',title:'Live interactive 3D Knowledge Graph · Book of Books + Open Corpus',unlock:'Orbit 3D',lock:'✓ Done',full:'Plein écran',aria:'Ouvrir le graphe de connaissances 3D en direct en plein écran',round:'Premier cycle ouvert · Aucun rapport antérieur exigible'}
};
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const abs=path.resolve(root,'.'+pathname);
 if(!abs.startsWith(root+path.sep)&&abs!==root){res.writeHead(404);return res.end()}
 try{
  const file=fs.statSync(abs).isDirectory()?path.join(abs,'index.html'):abs;
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  res.end(fs.readFileSync(file));
 }catch{res.writeHead(404);res.end()}
});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--ignore-gpu-blocklist']});
 try{
  for(const width of [360,390,430,1280]){
   for(const lang of ['en','es','fr']){
    const locale=lang==='es'?'es-MX':lang==='fr'?'fr-CA':'en-US';
    const context=await browser.newContext({viewport:{width,height:width<500?800:900},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1,locale});
    await context.route('**/*',r=>{
     const u=new URL(r.request().url());
     return (u.origin===base||u.origin===graphOrigin)?r.continue():r.abort();
    });
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/');
    await page.waitForFunction(()=>window.PurveyorSiteLanguage);
    if(lang!=='en'||await page.evaluate(()=>window.PurveyorSiteLanguage.code)!=='en'){
     await page.locator('header [data-locale='+lang+']').click();
     await page.waitForFunction(code=>window.PurveyorSiteLanguage?.code===code,lang);
    }
    const want=labels[lang];
    assert.equal(await page.locator('#kgraph-embed').count(),1);
    assert.equal(await page.locator('header + #kgraph-embed').count(),1);
    // The Oracle strip is now intentionally between the graph and the funding card.
    assert.equal(await page.locator('#oracle-strip').count(),1);
    assert.equal(await page.locator('main #access').count(),1);
    const place=await page.evaluate(()=>{
     const header=document.querySelector('header');
     const band=document.getElementById('kgraph-embed');
     const oracle=document.getElementById('oracle-strip');
     const access=document.getElementById('access');
     const round=[...document.querySelectorAll('#access strong')].map(e=>e.textContent).join(' ');
     return {
      headerBottom:header.getBoundingClientRect().bottom,
      bandTop:band.getBoundingClientRect().top,
      bandBottom:band.getBoundingClientRect().bottom,
      oracleTop:oracle.getBoundingClientRect().top,
      oracleBottom:oracle.getBoundingClientRect().bottom,
      accessTop:access.getBoundingClientRect().top,
      round
     };
    });
    assert(Math.abs(place.bandTop-place.headerBottom)<=2,'graph band sits on hero '+width+' '+lang+' '+JSON.stringify(place));
    assert(place.oracleTop>=place.bandBottom-1,'Oracle follows graph '+width+' '+lang);
    assert(place.accessTop>=place.oracleBottom-1,'funding card follows Oracle '+width+' '+lang);
    assert.equal(place.round,want.round);
    assert.equal(await page.locator('#kgraph-embed .tag').textContent(),want.kicker);
    assert.equal(await page.locator('#kgraph-title').innerText(),want.title);
    const frame=page.locator('#kgraph-frame');
    assert.equal(await frame.getAttribute('src'),graph);
    assert.equal(await frame.getAttribute('title'),'Live interactive 3D Knowledge Graph');
    assert.equal(await frame.getAttribute('referrerpolicy'),'no-referrer');
    assert.equal(await frame.getAttribute('loading'),'eager');
    const full=page.locator('#kgraph-embed a.kgraph-full[href="'+graph+'"]');
    assert.equal(await page.locator('#kgraph-embed .kgraph-actions a[href="./corpus/"]').count(),1);
    assert.equal(await full.getAttribute('href'),graph);
    assert.equal(await full.getAttribute('target'),'_blank');
    assert.equal(await full.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await full.innerText(),want.full);
    assert.equal(await full.getAttribute('aria-label'),want.aria);
    assert.equal(await page.locator('#kgraph-embed').getAttribute('data-kgraph-locked'),'true');
    assert.equal(await page.locator('#kgraph-unlock').innerText(),want.unlock);
    assert.equal(await page.locator('#kgraph-unlock').isVisible(),true);
    assert.equal(await page.locator('#kgraph-unlock').getAttribute('aria-pressed'),'false');
    assert.equal(await page.locator('#kgraph-lock').count(),0);
    assert.equal(await page.locator('#kgraph-guard').evaluate(e=>getComputedStyle(e).pointerEvents),'auto');
    assert.equal(await frame.evaluate(e=>getComputedStyle(e).pointerEvents),'none');
    const unlockTap=await page.locator('#kgraph-unlock').evaluate(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});
    assert(unlockTap>=44,'unlock tap target '+unlockTap);
    const fullTap=await full.evaluate(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});
    assert(fullTap>=44,'full screen tap target '+fullTap);
    await page.locator('#kgraph-unlock').scrollIntoViewIfNeeded();
    if(width<500)await page.locator('#kgraph-unlock').tap();else await page.locator('#kgraph-unlock').click();
    assert.equal(await page.locator('#kgraph-embed').getAttribute('data-kgraph-locked'),'false');
    assert.equal(await page.locator('#kgraph-guard').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
    assert.equal(await page.locator('#kgraph-unlock').isVisible(),true);
    assert.equal(await page.locator('#kgraph-unlock').innerText(),want.lock);
    assert.equal(await page.locator('#kgraph-unlock').getAttribute('aria-pressed'),'true');
    assert.equal(await frame.evaluate(e=>getComputedStyle(e).pointerEvents),'auto');
    const lockTap=await page.locator('#kgraph-unlock').evaluate(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});
    assert(lockTap>=44,'toggle tap target '+lockTap);
    if(width<500)await page.locator('#kgraph-unlock').tap();else await page.locator('#kgraph-unlock').click();
    assert.equal(await page.locator('#kgraph-embed').getAttribute('data-kgraph-locked'),'true');
    assert.equal(await page.locator('#kgraph-unlock').isVisible(),true);
    assert.equal(await page.locator('#kgraph-unlock').getAttribute('aria-pressed'),'false');
    assert.equal(await page.locator('#kgraph-unlock').innerText(),want.unlock);
    assert.equal(await frame.evaluate(e=>getComputedStyle(e).pointerEvents),'none');
    assert.equal(await page.locator('#kgraph-guard').evaluate(e=>getComputedStyle(e).pointerEvents),'auto');
    assert.equal(await page.locator('#atelier-map').count(),1);
    assert.equal(await page.locator('#atelier-map .map-actions a[href="'+graph+'"]').count(),1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+width+' '+lang);
    assert(await page.locator('#kgraph-embed').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'band overflow '+width+' '+lang);
    const html=await page.content();
    assert(!html.includes('Continua'+'nce'));
    assert(!/[=-]{4,}|\.{6,}/.test(await page.locator('#kgraph-embed').innerText()));
    if(preview&&(width===360||width===1280)&&lang==='en'){
     fs.mkdirSync(preview,{recursive:true});
     await page.setViewportSize({width,height:width<500?1800:1500});
     try{
      const live=page.frameLocator('#kgraph-frame');
      await live.locator('#gl-canvas').waitFor({timeout:45000});
      await page.waitForTimeout(3000);
     }catch(err){
      console.warn('graph canvas wait',width,err.message);
     }
     await page.evaluate(()=>window.scrollTo(0,0));
     const header=await page.locator('header').boundingBox();
     const access=await page.locator('#access').boundingBox();
     const top=Math.max(0,Math.floor(header.y+header.height-140));
     const bottom=Math.ceil(access.y+access.height+16);
     await page.screenshot({
      path:path.join(preview,'kgraph-embed-'+width+'.png'),
      clip:{x:0,y:top,width,height:bottom-top}
     });
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'px',lang+': band and Oracle before first round, guard toggle, translated full-screen/funding labels, no overflow');
    await context.close();
   }
  }
 }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1});

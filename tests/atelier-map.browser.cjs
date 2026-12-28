// Atelier Map interaction, locale inspector copy, and zero horizontal overflow.
// NODE_PATH=/tmp/pw/node_modules CHROMIUM_EXECUTABLE=/usr/bin/google-chrome node tests/atelier-map.browser.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff':'font/woff','.txt':'text/plain; charset=utf-8'};
const preview=process.env.PREVIEW_DIR;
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
const nodes=[
 ['hub','Chief / Sovereign Hub'],
 ['canon','Canonical Corpus & Book of Books'],
 ['continuity','Continuity Architecture (Mandate 002)'],
 ['media','Media & Sonic Production (#VjTsuZik)'],
 ['channels','Staggered Public Channels'],
 ['agents','Agent & Client Surface (purveyor.site)']
];
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [360,390,430,1280]){
   const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1,locale:'en-US'});
   await context.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   const page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'/#atelier-map');
   await page.waitForFunction(()=>window.PurveyorSiteLanguage);
   assert.equal(await page.locator('#atelier-map').count(),1);
   assert.equal(await page.locator('#atelier-map-title').innerText(),'Atelier Map');
   assert.equal(await page.locator('#atelier-map .map-node').count(),6);
   assert.equal(await page.locator('#atelier-map [data-node=hub]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#map-panel-hub').isVisible(),true);
   assert.match(await page.locator('#map-panel-hub').innerText(),/Martin Chartrand/);
   // The new graph/corpus note is currently untranslated (known coverage gap, not a locale pass claim).
   const graph='https://piratefirst.github.io/mxtm-substack-mirror/graph.html?v=orbit3';
   const header3d=page.locator('#atelier-map .map-actions a[href="'+graph+'"]');
   assert.equal(await header3d.count(),1);
   assert.equal(await header3d.innerText(),'Explore in 3D');
   assert.equal(await header3d.getAttribute('target'),'_blank');
   assert.equal(await header3d.getAttribute('rel'),'noopener noreferrer');
   assert.equal(await header3d.getAttribute('aria-label'),'Open the live 164-node interactive 3D Knowledge Graph');
   assert.equal(await page.locator('#atelier-map .map-3d-note').innerText(),'Live interactive 3D Knowledge Graph + 33,538-record MXTM Open Corpus');
   assert.equal(await page.locator('#map-panel-hub a[href="'+graph+'"]').count(),1);
   assert.equal(await page.locator('#map-panel-hub a[href="'+graph+'"]').getAttribute('target'),'_blank');
   assert.equal(await page.locator('#map-panel-hub a[href="'+graph+'"]').getAttribute('rel'),'noopener noreferrer');
   assert.equal(await page.locator('#atelier-map .map-3d-note a').getAttribute('href'),'https://github.com/PirateFirst/mxtm-open-corpus');
   const actionTap=await header3d.evaluate(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)});
   assert(actionTap>=44,'3D action tap target '+actionTap);
   if(width>=981){
    assert.equal(await page.locator('#atelier-map .map-lines').evaluate(e=>getComputedStyle(e).display),'block');
    const lengths=await page.locator('#atelier-map .map-lines line').evaluateAll(ls=>ls.map(l=>{
     const x1=+l.getAttribute('x1'),y1=+l.getAttribute('y1'),x2=+l.getAttribute('x2'),y2=+l.getAttribute('y2');
     return Math.hypot(x2-x1,y2-y1);
    }));
    assert.equal(lengths.length,5);
    assert(lengths.every(n=>n>40),'desktop spokes '+lengths.join(','));
   }
   for(const [id,heading] of nodes){
    const node=page.locator('#atelier-map [data-node="'+id+'"]');
    if(width<500)await node.tap();else await node.click();
    assert.equal(await node.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#atelier-map .map-node[aria-pressed=true]').count(),1);
    assert.equal(await page.locator('#map-panel-'+id+' h3').innerText(),heading);
    assert.equal(await page.locator('#atelier-map [data-panel]:not([hidden])').count(),1);
    if(width>=981){
     const active=await page.locator('#atelier-map .map-lines line.is-active').count();
     assert.equal(active,id==='hub'?5:1);
    }
   }
   await page.locator('#atelier-map [data-node=hub]').click();
   assert.equal(await page.locator('#map-panel-canon a[href="https://piratefirst.github.io/mxtm-substack-mirror/"]').count(),1);
   assert.equal(await page.locator('#map-panel-canon a[href="https://github.com/PirateFirst/mxtm-substack-mirror/releases/download/v1.0-book-of-books/Book-of-Books-Full-Mirror-2026-12-25.zip"]').count(),1);
   assert.equal(await page.locator('#map-panel-continuity a[href="https://github.com/PirateFirst"]').count(),1);
   await page.locator('header [data-locale=es]').click();
   await page.waitForFunction(()=>window.PurveyorSiteLanguage?.code==='es');
   assert.equal(await page.locator('#atelier-map-title').innerText(),'Mapa del atelier');
   assert.equal(await page.locator('#map-panel-hub h3').innerText(),'Jefe / núcleo soberano');
   assert.equal(await page.locator('#atelier-map .map-actions a[href="'+graph+'"]').innerText(),'Explorar en 3D');
   assert.equal(await page.locator('#atelier-map .map-3d-note').innerText(),'Live interactive 3D Knowledge Graph + 33,538-record MXTM Open Corpus');
   await page.locator('#atelier-map [data-node=canon]').click();
   assert.equal(await page.locator('#map-panel-canon h3').innerText(),'Corpus canónico y Book of Books');
   await page.locator('header [data-locale=fr]').click();
   await page.waitForFunction(()=>window.PurveyorSiteLanguage?.code==='fr');
   assert.equal(await page.locator('#atelier-map-title').innerText(),'Carte de l’atelier');
   assert.equal(await page.locator('#map-panel-canon h3').innerText(),'Corpus canonique et Book of Books');
   assert.equal(await page.locator('#atelier-map .map-actions a[href="'+graph+'"]').innerText(),'Explorer en 3D');
   assert.equal(await page.locator('#atelier-map .map-3d-note').innerText(),'Live interactive 3D Knowledge Graph + 33,538-record MXTM Open Corpus');
   await page.locator('header [data-locale=en]').click();
   await page.waitForFunction(()=>window.PurveyorSiteLanguage?.code==='en');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+width);
   assert(await page.locator('#atelier-map').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'map overflow '+width);
   const tap=await page.locator('#atelier-map .map-node').evaluateAll(ns=>ns.map(n=>{const r=n.getBoundingClientRect();return Math.min(r.width,r.height)}));
   assert(tap.every(n=>n>=44),'tap targets '+tap.join(','));
   const html=await page.content();
   assert(!html.includes('Continua'+'nce'));
   assert(!/[=-]{4,}|\.{6,}/.test(await page.locator('#atelier-map').innerText()));
   if(preview&&(width===360||width===1280)){
    fs.mkdirSync(preview,{recursive:true});
    await page.locator('#atelier-map [data-node=canon]').click();
    await page.locator('#atelier-map').screenshot({path:path.join(preview,'atelier-map-'+width+'.png')});
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'px: default hub, six nodes, inspector, locale switch, tap targets, no overflow');
   await context.close();
  }
 }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1});

/* Local routed Chrome probe. Both production origins are intercepted; no remote
   requests, posting, copyrighted audio, or external assets. Uses actual pages and Web Audio. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const parentRoot=path.resolve(process.argv[2]||'.');
const graphPath=path.resolve(process.argv[3]||'graph.html');
const O='https://purveyor.site', G='https://piratefirst.github.io';
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain;charset=utf-8'};
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--autoplay-policy=no-user-gesture-required']});
 const context=await browser.newContext({viewport:{width:1280,height:900}});
 const report={scope:'actual Chrome; exact origins via local fixture; narration uses silent WAV test only, no voice.',tests:{},errors:[]};
 let page;
 try{
  await context.addInitScript(({G})=>{
   if(top!==window)return;
   const q=window.__musicProbe={cues:[],states:[],masterTargets:[],oscStarts:0};
   window.addEventListener('message',e=>{
    const frame=document.querySelector('#kgraph-frame');
    if(e.origin!==G||e.source!==frame?.contentWindow)return;
    if(e.data?.kind==='mxtm-chime')q.cues.push({id:e.data.id,t:performance.now()});
    if(e.data?.kind==='mxtm-chime-state')q.states.push({blocked:e.data.blocked,t:performance.now()});
   });
   const Native=window.AudioContext||window.webkitAudioContext;
   if(Native){
    const old=Native.prototype.createGain;
    Native.prototype.createGain=function(...a){
     const g=old.apply(this,a),target=g.gain.setTargetAtTime;
     g.gain.setTargetAtTime=function(v,...rest){q.masterTargets.push({v,t:performance.now()});return target.call(this,v,...rest)};
     return g;
    };
    const osc=Native.prototype.createOscillator;
    Native.prototype.createOscillator=function(...a){const o=osc.apply(this,a),start=o.start;o.start=function(...args){q.oscStarts++;return start.apply(this,args)};return o;};
   }
  },{G});
  await context.route('**/*',async r=>{
   const url=new URL(r.request().url());
   if(url.origin===G&&url.pathname==='/mxtm-substack-mirror/graph.html')return r.fulfill({status:200,contentType:mime['.html'],body:fs.readFileSync(graphPath)});
   if(url.origin!==O||r.request().method()!=='GET')return r.abort();
   const rel=url.pathname==='/'?'index.html':url.pathname.slice(1);
   const f=path.resolve(parentRoot,rel);
   if(!f.startsWith(parentRoot+path.sep)||!mime[path.extname(f)]||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});
   return r.fulfill({status:200,contentType:mime[path.extname(f)],body:fs.readFileSync(f)});
  });
  page=await context.newPage();page.on('pageerror',e=>report.errors.push(String(e)));
  await page.goto(O+'/',{waitUntil:'domcontentloaded'});
  await page.locator('#kgraph-frame').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>window.__musicProbe.cues.length>=2,null,{timeout:25000});
  if((await page.locator('#thought').getAttribute('aria-pressed'))!=='true')await page.locator('#thought').click();
  await page.waitForFunction(()=>window.__musicProbe.oscStarts>0,null,{timeout:12000});
  const graph=page.frameLocator('#kgraph-frame');
  // Play an actual media element containing silence; avoid unrelated Oracle voice availability.
  await page.evaluate(async()=>{
   const a=document.querySelector('#or-audio'),rate=8000,seconds=30,b=new ArrayBuffer(44+rate*seconds*2),v=new DataView(b);
   const str=(offset,s)=>[...s].forEach((c,i)=>v.setUint8(offset+i,c.charCodeAt(0)));
   str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,b.byteLength-44,true);
   a.src=URL.createObjectURL(new Blob([b],{type:'audio/wav'}));await a.play();
  });
  const snap=()=>page.evaluate(()=>structuredClone(window.__musicProbe));
  const off=async()=>{await page.evaluate(()=>{document.querySelector('#oracle-strip').scrollIntoView({block:'center'});const r=document.querySelector('#kgraph-frame').getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)window.scrollBy(0,r.bottom+24);});await page.waitForFunction(()=>{let r=document.querySelector('#kgraph-frame').getBoundingClientRect();return r.bottom<=0||r.top>=innerHeight;});};
  await off();let before=await snap();
  await page.waitForTimeout(9000);let after=await snap();
  const fresh=after.cues.slice(before.cues.length);
  assert(fresh.length>=3,'three new cues while iframe offscreen: '+JSON.stringify(fresh));
  assert(fresh.at(-1).t-fresh[0].t>=3500,'chimes spread over offscreen interval');assert(fresh.at(-1).t-before.cues.at(-1).t>=6000,'continuity confirmed beyond six seconds');
  assert(new Set(fresh.map(x=>x.id)).size>1,'original cue IDs vary');
  assert(after.oscStarts>before.oscStarts);
  assert.equal(after.masterTargets.at(-1).v,.78,'master full while narration plays');
  assert.equal(await page.locator('#or-audio').evaluate(a=>a.paused),false);
  report.tests.offscreen={pass:true,cues:fresh,elapsedMs:9000,oscStarts:after.oscStarts-before.oscStarts,masterGain:after.masterTargets.at(-1).v};
  // Mute button click via actual DOM handler while scroll remains offscreen (no auto scroll).
  await page.locator('#thought').evaluate(el=>el.click());await page.waitForTimeout(450);before=await snap();
  await page.waitForTimeout(5500);after=await snap();
  assert.equal(after.oscStarts,before.oscStarts);assert.equal(after.masterTargets.at(-1).v,0);report.tests.mute=true;
  await page.locator('#thought').evaluate(el=>el.click());
  await page.locator('#kgraph-frame').scrollIntoViewIfNeeded();
  await page.locator('#kgraph-unlock').click();
  assert.equal(await page.locator('#kgraph-embed').getAttribute('data-kgraph-locked'),'false');
  await graph.locator('#search-input').fill('Tulum');await graph.locator('#search-results .search-item').first().click();
  await page.waitForFunction(()=>window.__musicProbe.states.at(-1)?.blocked===true,null,{timeout:10000});
  await off();await page.waitForTimeout(400);before=await snap();
  await page.waitForTimeout(5500);after=await snap();
  assert.equal(after.oscStarts,before.oscStarts,'selected node pauses even offscreen');report.tests.selection=true;
  await page.locator('#kgraph-frame').scrollIntoViewIfNeeded();
  const canvas=graph.locator('#gl-canvas');
  // Click blank margins until actual graph reports selection cleared; never inject graph state.
  for(const p of [{x:8,y:110},{x:8,y:190},{x:14,y:260},{x:25,y:100}]){
   if(!(await snap()).states.at(-1)?.blocked)break;
   await canvas.click({position:p,force:true});await page.waitForTimeout(250);
  }
  await page.waitForFunction(()=>window.__musicProbe.states.at(-1)?.blocked===false,null,{timeout:10000});
  await page.locator('#kgraph-unlock').click();
  assert.equal(await page.locator('#kgraph-embed').getAttribute('data-kgraph-locked'),'true');report.tests.orbit_lock=true;
  before=await snap();await page.waitForTimeout(6500);after=await snap();assert(after.oscStarts>before.oscStarts);report.tests.reentry=true;
  // Real visibility if browser exposes it; headless may keep every page visible.
  const other=await context.newPage();await other.bringToFront();await page.waitForTimeout(350);
  if(await page.evaluate(()=>document.hidden)){
   before=await snap();await page.waitForTimeout(5500);after=await snap();assert.equal(after.oscStarts,before.oscStarts);assert.equal(after.masterTargets.at(-1).v,0);report.tests.hidden=true;
  }else report.tests.hidden='UNVERIFIED: headless browser did not expose document.hidden; repeat manually by switching tabs.';
  await page.bringToFront();await other.close();
  console.log(JSON.stringify(report,null,2));
 }catch(e){console.error(JSON.stringify(report,null,2));throw e}
 finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

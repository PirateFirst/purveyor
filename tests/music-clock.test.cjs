const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const parentSource=fs.readFileSync(process.argv[3]||'index.html','utf8').match(/<script>\s*\(\(\)=>\{\s*const frame=document\.querySelector\('#kgraph-frame'\)[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,'');
const graph=fs.readFileSync(process.argv[2]||'graph.html','utf8');
function timerEnvironment(){
 let now=0,id=0,timers=new Map();
 return {performance:{now:()=>now},setTimeout(fn,delay){timers.set(++id,{fn,at:now+Number(delay)});return id},clearTimeout(i){timers.delete(i)},advance(ms){const end=now+ms;for(let k=0;k<10000;k++){const next=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end){now=end;return}now=next[1].at;timers.delete(next[0]);next[1].fn()}throw Error('timer runaway')},timers};
}
function evt(){const map=new Map();return {addEventListener(n,f){const a=map.get(n)||[];a.push(f);map.set(n,a)},fire(n,v={}){for(const f of map.get(n)||[])f(v)}}}
const t=timerEnvironment(),doc=evt(),events=evt(),frame=evt(),voice=Object.assign(evt(),{paused:true,parentElement:{dataset:{}}}),btn={setAttribute(){}};
let observer,tones=0,gains=[],notices=[],context;
frame.contentWindow={postMessage:(message,origin)=>notices.push({message,origin})};
doc.querySelector=(x)=>({'#kgraph-frame':frame,'#thought':btn,'#or-audio':voice}[x]);doc.hidden=false;
class AudioMock{constructor(){this.state='running';this.currentTime=0;this.destination={};context=this;}createGain(){return {gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(v){gains.push(v)}},connect(x){return x}}}createStereoPanner(){return {pan:{value:0},connect(x){return x}}}createOscillator(){return {frequency:{value:0},connect(x){return x},start(){tones++},stop(){}}}resume(){this.state='running';return Promise.resolve()}}
const box={document:doc,window:Object.assign(events,{AudioContext:AudioMock}),IntersectionObserver:class{constructor(f){observer=f}observe(){}},performance:t.performance,setTimeout:t.setTimeout,clearTimeout:t.clearTimeout};
vm.runInNewContext(parentSource,box);
const inbound=(data,source=frame.contentWindow,origin='https://piratefirst.github.io')=>events.fire('message',{data,source,origin});
const cue=(id)=>inbound({kind:'mxtm-chime',id,title:'Protocol',pan:0});
const state=(blocked)=>inbound({kind:'mxtm-chime-state',blocked});
const count=(kind)=>notices.filter(n=>n.message.kind===kind).length;
const clock=(enabled)=>notices.some(n=>n.message.kind==='mxtm-chime-clock'&&n.message.enabled===enabled);
observer([{isIntersecting:true}]);state(false);cue(1);
assert(tones>0);assert.equal(gains.at(-1),.78);
const before=tones;voice.paused=false;voice.fire('play');assert.equal(gains.at(-1),.78);
observer([{isIntersecting:false}]);assert(clock(true));
t.advance(3200);assert(count('mxtm-chime-pulse')>0);assert.equal(tones,before,'parent never synthesizes without fresh graph cue');
cue(2);assert(tones>before);assert.equal(gains.at(-1),.78);
state(true);assert(clock(false));const paused=count('mxtm-chime-pulse');t.advance(4000);assert.equal(count('mxtm-chime-pulse'),paused);
const tonePause=tones;cue(3);assert.equal(tones,tonePause,'selected-node pause');
state(false);t.advance(3200);assert(count('mxtm-chime-pulse')>paused);
btn.onclick();assert.equal(gains.at(-1),0);const muted=count('mxtm-chime-pulse');t.advance(4000);cue(4);assert.equal(count('mxtm-chime-pulse'),muted);assert.equal(tones,tonePause);
btn.onclick();doc.hidden=true;doc.fire('visibilitychange');const hidden=count('mxtm-chime-pulse');t.advance(10000);assert.equal(count('mxtm-chime-pulse'),hidden);assert.equal(gains.at(-1),0);
doc.hidden=false;doc.fire('visibilitychange');observer([{isIntersecting:true}]);const visible=count('mxtm-chime-pulse');t.advance(4000);assert.equal(count('mxtm-chime-pulse'),visible);
assert.equal(gains.at(-1),.78);voice.paused=true;voice.fire('pause');assert.equal(gains.at(-1),.78);
inbound({kind:'mxtm-chime-state',blocked:true},{},'https://evil.example');cue(5);assert(tones>tonePause);
console.log('PASS: parent offscreen clock, no duplicate fabricated notes, full gain with/without narration, mute, hidden document, selected pause, return visible, invalid origin rejection');

const g=timerEnvironment(),posts=[],parent={postMessage:(x,o)=>posts.push({x,o})};
const nodes=Array.from({length:6},(_,idx)=>({idx,id:String(idx),label:'article '+idx,visible:true,sx:100+idx*20,sy:160,sz:100+idx}));
const stateText=graph.slice(graph.indexOf('    let lastChimeBlocked='),graph.indexOf('    function updateVisibilityAndSpotlight()'));
const cueText=graph.slice(graph.indexOf('    const quietMotion ='),graph.indexOf('    function constellation('));
const ctx={...g,parent,window:{},document:{hidden:false},state:{selectedNode:null,mode3D:true,camDist:920},viewHeight:500,viewWidth:500,visibleEdges:[],matchMedia:()=>({matches:false}),nodes,Math:{...Math,min:Math.min,max:Math.max,random:()=>0}};
vm.createContext(ctx);vm.runInContext(stateText+cueText+'\nlastChimeNodes=nodes; postChimeState(); chimeClockEnabled=true; chimeClockTick();',ctx);
assert(posts.some(p=>p.x.kind==='mxtm-chime-state'&&!p.x.blocked));
const ids=()=>posts.filter(p=>p.x.kind==='mxtm-chime').map(p=>p.x.id);
g.advance(7000);assert(ids().length>=3);assert(new Set(ids()).size>=3,'original recent-node choice varies');
const n=ids().length;vm.runInContext('state.selectedNode=nodes[0]; postChimeState();',ctx);g.advance(4000);assert.equal(ids().length,n);
assert(posts.some(p=>p.x.kind==='mxtm-chime-state'&&p.x.blocked));
vm.runInContext('state.selectedNode=null; postChimeState(); chimeClockTick();',ctx);g.advance(2400);assert(ids().length>n);
vm.runInContext('chimeClockEnabled=false; chimeClockTick()',ctx);const stop=ids().length;g.advance(8000);assert.equal(ids().length,stop);
console.log('PASS: independent graph timer preserves original cue variation without canvas/requestAnimationFrame, selected-node pause/resume, timer disable');
vm.runInContext('lastChimeNodes=[]; chimeClockEnabled=true; chimeClockTick()',ctx);
const empty=ids().length;let emptyTimers=0;const originalAdvance=g.advance;
for(let i=0;i<8;i++){g.advance(1000);assert(g.timers.size<=1);emptyTimers+=g.timers.size;}
assert.equal(ids().length,empty,'cold start cannot emit until actual projected nodes');
vm.runInContext('lastChimeNodes=nodes; chimeClockTick()',ctx);assert(ids().length>empty);
console.log('PASS: empty initial snapshot schedules one bounded retry, no invented note, recovers after actual projection');

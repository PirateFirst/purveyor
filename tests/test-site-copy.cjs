const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),rows=fs.readFileSync(path.join(root,'site-copy.tsv'),'utf8').trimEnd().split('\n').map(l=>l.split('\t'));
assert(rows.length>=300);assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);for(const r of rows){assert.equal(r.length,3);assert(r.every(v=>v.length>0))}
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'site-copy.js'),'utf8'),sandbox);
assert.equal(JSON.stringify(sandbox.window.PurveyorCopy),JSON.stringify(Object.fromEntries(rows.map(([en,es,fr])=>[en,[es,fr]]))));
console.log('PASS',rows.length,'complete source keys, generated catalog parity and no duplicate keys');

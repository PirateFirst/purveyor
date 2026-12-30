// Run from Purveyor root with Node 24. No model or network required.
import {pathToFileURL} from 'node:url';
const {verifyGroundedAnswer:check,makeCitations,createDefaultRetriever,retrieve}=await import(pathToFileURL('oracle/oracle-retrieval.js'));
const sources=['A garden grows beside the library.','The studio opens every Tuesday morning.'].map((excerpt,i)=>({index:i+1,id:'fixture-'+i,excerpt,sourceText:excerpt,url:'https://purveyor.site/',urlValid:true,grounded:true}));
const [a,b]=makeCitations(sources.map(c=>({doc:{id:c.id,u:c.url,x:c.sourceText}})), 'garden studio');
const tests=[
 ['exact','[1] '+a.excerpt,[a],true],
 ['unrelated','[1] The moon is made of cheese.',[a],false],
 ['uncited','The moon is made of cheese.',[a],false],
 ['wrong source','[1] "'+b.excerpt+'"',[a,b],false],
 ['missing source','[1] '+a.excerpt,[{...a,sourceText:''}],false],
 ['no evidence','This claim has no source.',[],false],
 ['appended claim','[1] '+a.excerpt+' The moon is made of cheese.',[a],false],
 ['invalid index','[99] '+a.excerpt,[a],false]
];
for(const [name,text,refs,expected] of tests){
 const actual=check(text,refs).ok;
 console.log(name,actual===expected?'PASS':'FAIL',actual);
 if(actual!==expected)process.exitCode=1;
}

// Directive 003-D. Verify both aliases against the real public pack.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const docs=JSON.parse(gunzipSync(readFileSync('oracle/data/oracle-passages.json.gz')));
const retriever=createDefaultRetriever(docs);
for(const name of ['GROUPTHINK','GROUPTHINKTANK']){
  const hit=retrieve(retriever,name,'fr').citations[0];
  assert.equal(hit.title,'GROUPTHINKTANK');
  assert.equal(hit.url,'https://mxtm.substack.com/p/groupthink');
}
const c=retrieve(retriever,'GROUPTHINK','fr').citations[0];
function test(name,ref,expected){
  const actual=check('[1] '+ref.excerpt,[ref]).ok;
  console.log(name,actual===expected?'PASS':'FAIL',actual);
  if(actual!==expected)process.exitCode=1;
}
test('original',c,true);
test('same domain wrong work',{...c,url:'https://mxtm.substack.com/p/tailor-yourself'},false);
for(const [name,sourceText,excerpt] of [
  ['accent changes meaning','El público sí aprobó el plan.','El público si aprobó el plan.'],
  ['condition removed','The report says the project is approved only if funding arrives.','The report says the project is approved']
]){
  const [fixture]=makeCitations([{doc:{id:'fixture',u:c.url,x:sourceText}}],'plan');
  test(name+' control',fixture,true);
  test(name,{...fixture,excerpt},false);
}
test('detached record',JSON.parse(JSON.stringify(c)),false);
test('edited source and excerpt',{...c,sourceText:a.excerpt,excerpt:a.excerpt},false);

// Run from Purveyor root with Node 24. No model or network required.
import {pathToFileURL} from 'node:url';
const {verifyGroundedAnswer:check}=await import(pathToFileURL('oracle/oracle-retrieval.js'));
const sources=['A garden grows beside the library.','The studio opens every Tuesday morning.'].map((excerpt,i)=>({index:i+1,id:'fixture-'+i,excerpt,sourceText:excerpt,url:'https://purveyor.site/',urlValid:true,grounded:true}));
const [a,b]=sources;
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

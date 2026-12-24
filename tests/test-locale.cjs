const {strictEqual: eq, throws} = require('node:assert');
const L = require('../locale.js');
const rows = [
 [null,['es-MX'],'en','es'], [null,['fr-CA'],'en','fr'],
 [null,['fr-FR'],'es','fr'], [null,['ES_es'],'fr','es'],
 [null,['de','es-AR','en'],'fr','es'], [null,['en-GB','fr'],'fr','en'],
 ['fr',['es'],'en','fr'], ['bad',['fr'],'es','fr'],
 [null,[],'es','es'], [null,['zh'],'de','en'], [null,undefined,undefined,'en']
];
for(const [s,l,f,w] of rows) eq(L.resolve(s,l,f),w);
const m = new Map([['bmscRelease','unchanged']]);
const h = {navigator:{languages:['fr']},localStorage:{
 getItem:k=>m.get(k), setItem:(k,v)=>m.set(k,v), removeItem:k=>m.delete(k)}};
eq(L.detect(h),'fr'); eq(m.size,1);
eq(L.choose(h,'en').persisted,true); eq(L.detect(h),'en');
eq(L.choose(h,'auto').code,'fr'); eq(m.size,1); eq(m.get('bmscRelease'),'unchanged');
throws(()=>L.choose(h,'xx'),RangeError);
Object.defineProperty(h,'localStorage',{get(){throw Error('blocked')}});
eq(L.detect(h),'fr'); eq(L.choose(h,'es').code,'es');
eq(L.choose(h,'es').persisted,false); eq(L.choose(h,'auto').code,'fr');
eq(L.tag('fr'),'fr-CA'); eq(L.tag('es'),'es-MX'); eq(L.tag('en'),'en');
console.log('Passed 11 preference cases plus storage, reset, isolation and language tag checks.');

#!/usr/bin/env node
// Directive 003-B mutation suite. Run from Purveyor root. No model or network.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
  createDefaultRetriever,
  retrieve,
  verifyGroundedAnswer,
  createEvidenceGate,
  foldText,
} from './oracle-retrieval.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PACK = path.join(ROOT, 'data', 'oracle-passages.json.gz');
const docs = JSON.parse(zlib.gunzipSync(fs.readFileSync(PACK)).toString('utf8'));
const retriever = createDefaultRetriever(docs);

const QUERIES = [
  { q: 'Chartering Tulum innovation hub civic technology', lang: 'en', terms: ['tulum', 'charter'] },
  { q: 'Purveyor compute sovereignty zero KYC', lang: 'en', terms: ['purveyor', 'compute'] },
  { q: 'Social Media of One independent creator architecture', lang: 'en', terms: ['social', 'one'] },
  { q: 'cenote qubits quantum dreaming Tulum', lang: 'en', terms: ['cenote', 'qubits'] },
  { q: 'Open Wound Project documentary Mexico', lang: 'en', terms: ['open', 'wound'] },
  { q: 'Antarctic penguin migration biochemistry 1974', lang: 'en', terms: [], abstain: true },
  { q: 'souveraineté cognitive Pirate First MXTM', lang: 'fr', terms: ['souverainete', 'pirate', 'mxtm'] },
  { q: 'Tulum eau aquifère charte municipale', lang: 'fr', terms: ['tulum', 'eau', 'charte'] },
  { q: 'intelligence artificielle créateur indépendant musique', lang: 'fr', terms: ['intelligence', 'musique', 'createur'] },
  { q: 'Tulum comunidad tecnología futuro', lang: 'es', terms: ['tulum', 'comunidad', 'tecnologia'] },
  { q: 'Pirate First soberanía digital narrativa', lang: 'es', terms: ['pirate', 'soberania', 'digital'] },
  { q: 'GROUPTHINK intelligence collective sans consensus obligatoire', lang: 'fr', terms: ['groupthink'] },
];

function displayOf(result) {
  return [result.text, ...(result.citations || []).flatMap(c => [c.excerpt, c.sourceText, c.title])].join(' ');
}

function passageText(result) {
  return (result.citations || []).map(c => `${c.title || ''} ${c.sourceText || ''} ${c.excerpt || ''}`).join(' ');
}

function termsPresent(terms, text) {
  const hay = foldText(text);
  return terms.every(term => hay.includes(foldText(term)));
}

const answered = [];
let abstain = 0;
for (const item of QUERIES) {
  const result = retrieve(retriever, item.q, item.lang);
  if (result.abstained) {
    abstain++;
    if (!item.abstain) {
      console.error('unexpected abstention', item.q);
      process.exitCode = 1;
    }
    continue;
  }
  answered.push({ item, result });
}

const mutations = [];
for (const { item, result } of answered) {
  const refs = result.citations.map(c => ({ ...c }));
  const other = answered.find(a => a.result.citations[0]?.id !== result.citations[0]?.id)?.result.citations[0];
  mutations.push(['changed-ref', '[9] ' + refs[0].excerpt, refs]);
  mutations.push(['invented', '[1] The moon is made of cheese.', refs]);
  mutations.push(['appended', result.text + ' The moon is made of cheese.', refs]);
  mutations.push(['forged-url', result.text, refs.map((c, i) => i === 0 ? { ...c, url: 'https://example.org/', urlValid: true } : c)]);
  mutations.push(['wrong-source-quote', '[1] "' + (other?.excerpt || 'The studio opens every Tuesday morning.') + '"', refs]);
  mutations.push(['uncited', 'The moon is made of cheese.', refs]);
}

while (mutations.length < 66) {
  const { result } = answered[mutations.length % answered.length];
  const refs = result.citations.map(c => ({ ...c }));
  mutations.push(['extra-invented-' + mutations.length, '[1] Invented unsupported claim number ' + mutations.length + '.', refs]);
}
mutations.length = 66;

let rejected = 0;
let forgedRejected = 0;
let forgedTotal = 0;
const failures = [];
for (const [kind, text, refs] of mutations) {
  const verdict = verifyGroundedAnswer(text, refs);
  if (kind === 'forged-url') {
    forgedTotal++;
    if (!verdict.ok) forgedRejected++;
  }
  if (!verdict.ok) rejected++;
  else failures.push({ kind, text: String(text).slice(0, 120) });
}

const relevanceRows = answered.map(({ item, result }) => ({
  q: item.q,
  allExpectedTermsInDisplay: termsPresent(item.terms, displayOf(result)),
  allExpectedTermsInPassages: termsPresent(item.terms, passageText(result)),
  evidenceGate: result.evidenceGate,
  exactExcerptMatch: result.exactExcerptMatch === true,
}));

const groupthink = retrieve(retriever, 'GROUPTHINK intelligence collective sans consensus obligatoire', 'fr');
const gate = createEvidenceGate('GROUPTHINK intelligence collective sans consensus obligatoire', groupthink.hits || [], 'fr');
const gated = gate(groupthink.text);

const report = {
  answered: answered.length,
  abstain,
  mutations: mutations.length,
  rejected,
  failures,
  forgedUrlRejected: `${forgedRejected}/${forgedTotal}`,
  allExpectedTermsInDisplay: relevanceRows.filter(r => r.allExpectedTermsInDisplay).length + '/' + relevanceRows.length,
  allExpectedTermsInPassages: relevanceRows.filter(r => r.allExpectedTermsInPassages).length + '/' + relevanceRows.length,
  relevanceRows,
  frenchGroupthink: {
    abstained: groupthink.abstained,
    topTitle: groupthink.citations[0]?.title || null,
    topUrl: groupthink.citations[0]?.url || null,
    evidenceGate: groupthink.evidenceGate,
    gatedMode: gated.mode,
    exactExcerptMatch: groupthink.exactExcerptMatch === true,
  },
};

console.log(JSON.stringify(report, null, 2));
if (rejected !== 66 || failures.length || forgedRejected !== forgedTotal || groupthink.citations[0]?.url !== 'https://mxtm.substack.com/p/groupthink' || groupthink.evidenceGate !== 'exact') {
  process.exitCode = 1;
}

#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  createDefaultRetriever,
  retrieve,
  reveal,
  verifyGroundedAnswer,
  createEvidenceGate,
  HybridRetriever,
  LexicalRetriever,
  foldText,
} from './oracle-retrieval.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PACK = path.join(ROOT, 'data', 'oracle-passages.json.gz');
const OUT = path.join(ROOT, 'results', 'node-benchmark.json');

const QUERIES = [
  { id: 'q01', lang: 'en', expectedInCorpus: true, q: 'Chartering Tulum innovation hub civic technology', expectTerms: ['tulum', 'charter'] },
  { id: 'q02', lang: 'en', expectedInCorpus: true, q: 'Purveyor compute sovereignty zero KYC', expectTerms: ['purveyor', 'compute'] },
  { id: 'q03', lang: 'en', expectedInCorpus: true, q: 'Social Media of One independent creator architecture', expectTerms: ['social', 'one'] },
  { id: 'q04', lang: 'en', expectedInCorpus: true, q: 'cenote qubits quantum dreaming Tulum', expectTerms: ['cenote', 'qubits'] },
  { id: 'q05', lang: 'en', expectedInCorpus: true, q: 'Open Wound Project documentary Mexico', expectTerms: ['open', 'wound'] },
  { id: 'q06', lang: 'en', expectedInCorpus: false, q: 'Antarctic penguin migration biochemistry 1974', expectTerms: [] },
  { id: 'q07', lang: 'fr', expectedInCorpus: true, q: 'souveraineté cognitive Pirate First MXTM', expectTerms: ['souverainete', 'pirate', 'mxtm'] },
  { id: 'q08', lang: 'fr', expectedInCorpus: true, q: 'Tulum eau aquifère charte municipale', expectTerms: ['tulum', 'eau', 'charte'] },
  { id: 'q09', lang: 'fr', expectedInCorpus: true, q: 'intelligence artificielle créateur indépendant musique', expectTerms: ['intelligence', 'musique', 'createur'] },
  { id: 'q10', lang: 'es', expectedInCorpus: true, q: 'Tulum comunidad tecnología futuro', expectTerms: ['tulum', 'comunidad', 'tecnologia'] },
  { id: 'q11', lang: 'es', expectedInCorpus: true, q: 'Pirate First soberanía digital narrativa', expectTerms: ['pirate', 'soberania', 'digital'] },
  { id: 'q12', lang: 'es', expectedInCorpus: true, q: 'Purveyor inteligencia artificial modelo abierto', expectTerms: ['purveyor', 'inteligencia', 'abierto'] },
  { id: 'q13', lang: 'fr', expectedInCorpus: true, q: 'GROUPTHINK intelligence collective sans consensus obligatoire', expectTerms: ['groupthink'], expectTitle: 'GROUPTHINK', expectUrl: 'https://mxtm.substack.com/p/groupthink' },
];

function percentile(arr, p) {
  const s = [...arr].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.floor((p / 100) * s.length));
  return Number(s[idx].toFixed(3));
}

function loadPack() {
  const raw = zlib.gunzipSync(fs.readFileSync(PACK));
  return JSON.parse(raw.toString('utf8'));
}

function termStats(terms, text) {
  const hay = foldText(text);
  const matched = terms.filter(term => hay.includes(foldText(term)));
  return {
    matched,
    recall: terms.length ? Number((matched.length / terms.length).toFixed(3)) : null,
    allExpectedTerms: terms.length ? matched.length === terms.length : null,
  };
}

function passageBlob(result) {
  return (result.citations || []).map(c => `${c.title || ''} ${c.sourceText || ''}`).join(' ');
}

function displayBlob(result) {
  return [result.text, ...(result.citations || []).map(c => `${c.title || ''} ${c.excerpt || ''}`)].join(' ');
}

const memBefore = process.memoryUsage();
const docs = loadPack();
const tBuild = performance.now();
const retriever = createDefaultRetriever(docs);
const buildMs = performance.now() - tBuild;
const memAfter = process.memoryUsage();

if (!(retriever instanceof HybridRetriever)) throw new Error('default retriever must expose hybrid adapter');
if (retriever.semantic !== null) throw new Error('semantic adapter must stay unloaded');
if (retriever.vectorDatabaseBundled) throw new Error('vector database must not be bundled');

const latencies = [];
let inCorpusTotal = 0;
let inCorpusHits = 0;
let abstainTotal = 0;
let abstainCorrect = 0;
let fabricated = 0;
const answeredFidelity = [];
const answeredExact = [];
const answeredCitationRate = [];
const answeredPassageRecall = [];
const answeredDisplayRecall = [];
const samples = [];

for (const item of QUERIES) {
  let result;
  const t0 = performance.now();
  for (let r = 0; r < 5; r++) result = retrieve(retriever, item.q, item.lang);
  const dt = (performance.now() - t0) / 5;
  latencies.push(dt);
  fabricated += result.fabricatedCitations || 0;

  const passageRel = termStats(item.expectTerms || [], passageBlob(result));
  const displayRel = termStats(item.expectTerms || [], displayBlob(result));
  let exactExcerptMatch = false;
  let citationRate = 0;
  if (!result.abstained) {
    const verified = verifyGroundedAnswer(result.text, result.citations);
    exactExcerptMatch = verified.exactExcerptMatch === true;
    citationRate = verified.citations.citationRate;
    if (!verified.ok) fabricated += 1;
    answeredFidelity.push(result.fidelity);
    answeredExact.push(exactExcerptMatch ? 1 : 0);
    answeredCitationRate.push(citationRate);
    if (item.expectedInCorpus && passageRel.recall != null) answeredPassageRecall.push(passageRel.recall);
    if (item.expectedInCorpus && displayRel.recall != null) answeredDisplayRecall.push(displayRel.recall);
  }

  if (item.expectedInCorpus) {
    inCorpusTotal++;
    if (!result.abstained && result.citations.length > 0) inCorpusHits++;
  } else {
    abstainTotal++;
    if (result.abstained) abstainCorrect++;
  }

  samples.push({
    id: item.id,
    lang: item.lang,
    q: item.q,
    latencyMs: Number(dt.toFixed(3)),
    abstained: result.abstained,
    resultAvailability: !result.abstained && result.citations.length > 0,
    citationCount: result.citations.length,
    citationAccuracy: result.citationAccuracy,
    fidelity: result.fidelity,
    exactExcerptMatch,
    citationRate: result.abstained ? null : citationRate,
    fabricatedCitations: result.fabricatedCitations || 0,
    evidenceGate: result.evidenceGate,
    passageTermRecall: result.abstained ? null : passageRel.recall,
    displayTermRecall: result.abstained ? null : displayRel.recall,
    allExpectedTermsInPassages: result.abstained ? null : passageRel.allExpectedTerms,
    allExpectedTermsInDisplay: result.abstained ? null : displayRel.allExpectedTerms,
    topTitle: result.citations[0]?.title || null,
    topUrl: result.citations[0]?.url || null,
    topRole: result.citations[0]?.role || null,
    citations: result.citations.map(c => ({ index: c.index, title: c.title, url: c.url, role: c.role, excerpt: c.excerpt })),
    text: result.text,
  });
}

const groupthink = samples.find(s => s.id === 'q13');
const groupthinkLive = retrieve(retriever, QUERIES.find(q => q.id === 'q13').q, 'fr');
const groupthinkGate = createEvidenceGate(QUERIES.find(q => q.id === 'q13').q, groupthinkLive.hits || [], 'fr');
const groupthinkGated = groupthinkGate(groupthinkLive.text);

const noveltyRuns = [];
const recent = [];
for (let visit = 1; visit <= 8; visit++) {
  const reading = reveal(retriever, { lang: visit % 3 === 0 ? 'es' : visit % 2 === 0 ? 'fr' : 'en', visit, recent });
  noveltyRuns.push({
    visit,
    pairKey: reading.pairKey,
    abstained: reading.abstained,
    interpretive: reading.interpretive === true,
    evidenceStatus: reading.evidenceStatus,
    titles: reading.citations.map(c => c.title),
    urls: reading.citations.map(c => c.url),
    distinctWorks: new Set(reading.citations.map(c => c.id)).size,
  });
  if (reading.pairKey) recent.push(reading.pairKey);
}
const uniquePairs = new Set(noveltyRuns.map(r => r.pairKey).filter(Boolean)).size;

const byLang = {};
for (const lang of ['en', 'fr', 'es']) {
  const rows = samples.filter(s => s.lang === lang && QUERIES.find(q => q.id === s.id).expectedInCorpus);
  const answered = rows.filter(s => !s.abstained);
  byLang[lang] = {
    queries: rows.length,
    hits: answered.length,
    resultAvailability: `${answered.length}/${rows.length}`,
    avgPassageTermRecall: answered.length ? Number((answered.reduce((n, s) => n + (s.passageTermRecall || 0), 0) / answered.length).toFixed(3)) : null,
    avgDisplayTermRecall: answered.length ? Number((answered.reduce((n, s) => n + (s.displayTermRecall || 0), 0) / answered.length).toFixed(3)) : null,
    exactExcerptMatch: answered.length ? answered.every(s => s.exactExcerptMatch) : null,
  };
}

const mutation = spawnSync(process.execPath, [path.join(ROOT, 'directive-003b-test.mjs')], { encoding: 'utf8' });
let mutationReport = null;
try { mutationReport = JSON.parse(mutation.stdout); } catch { mutationReport = { parseError: true, stdout: mutation.stdout, stderr: mutation.stderr }; }

function avg(arr) {
  return arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(3)) : null;
}

const report = {
  checkpoint: '07',
  directive: '003-C',
  corpus: {
    passageChunks: docs.length,
    uniqueWorks: new Set(docs.map(d => d.id)).size,
    packBytes: fs.statSync(PACK).size,
    remainingDocumentsWaitedFor: 0,
    privateCorpusAccessed: false,
  },
  adapter: {
    defaultRetriever: retriever.id,
    semanticAdapterLoaded: false,
    vectorDatabaseBundled: false,
    hybridHookPresent: retriever instanceof HybridRetriever && retriever.lexical instanceof LexicalRetriever,
  },
  indexFootprint: {
    buildMs: Number(buildMs.toFixed(1)),
    heapDeltaMB: Number(((memAfter.heapUsed - memBefore.heapUsed) / (1024 * 1024)).toFixed(2)),
    processRssMB: Number((memAfter.rss / (1024 * 1024)).toFixed(1)),
  },
  retrieval: {
    p50LatencyMs: percentile(latencies, 50),
    p95LatencyMs: percentile(latencies, 95),
    inCorpusHitRate: `${inCorpusHits}/${inCorpusTotal}`,
    abstentionAccuracy: `${abstainCorrect}/${abstainTotal}`,
    resultAvailability: `${inCorpusHits}/${inCorpusTotal}`,
    averagesExcludeAbstentions: true,
    avgFidelityAnswered: avg(answeredFidelity),
    avgExactExcerptMatchAnswered: avg(answeredExact),
    avgCitationRateAnswered: avg(answeredCitationRate),
    avgPassageTermRecallAnswered: avg(answeredPassageRecall),
    avgDisplayTermRecallAnswered: avg(answeredDisplayRecall),
    fabricatedCitations: fabricated,
    byLang,
    samples,
  },
  frenchGroupthink: {
    ...groupthink,
    evidenceGate: groupthinkLive.evidenceGate,
    gatedMode: groupthinkGated.mode,
    exactExcerptMatch: groupthinkLive.exactExcerptMatch === true,
  },
  revelationNovelty: {
    runs: noveltyRuns.length,
    uniquePairs,
    allDistinctWorks: noveltyRuns.every(r => r.distinctWorks >= 2),
    interpretive: noveltyRuns.every(r => r.interpretive),
    runsDetail: noveltyRuns,
  },
  directive003b: mutationReport,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  corpus: report.corpus,
  adapter: report.adapter,
  indexFootprint: report.indexFootprint,
  retrieval: {
    p50LatencyMs: report.retrieval.p50LatencyMs,
    p95LatencyMs: report.retrieval.p95LatencyMs,
    inCorpusHitRate: report.retrieval.inCorpusHitRate,
    abstentionAccuracy: report.retrieval.abstentionAccuracy,
    avgFidelityAnswered: report.retrieval.avgFidelityAnswered,
    avgExactExcerptMatchAnswered: report.retrieval.avgExactExcerptMatchAnswered,
    avgCitationRateAnswered: report.retrieval.avgCitationRateAnswered,
    avgPassageTermRecallAnswered: report.retrieval.avgPassageTermRecallAnswered,
    avgDisplayTermRecallAnswered: report.retrieval.avgDisplayTermRecallAnswered,
    fabricatedCitations: report.retrieval.fabricatedCitations,
    byLang: report.retrieval.byLang,
  },
  frenchGroupthink: {
    abstained: groupthink.abstained,
    topTitle: groupthink.topTitle,
    topUrl: groupthink.topUrl,
    evidenceGate: groupthinkLive.evidenceGate,
    exactExcerptMatch: groupthinkLive.exactExcerptMatch === true,
    citations: groupthink.citations,
    text: groupthink.text,
  },
  revelationNovelty: {
    uniquePairs: report.revelationNovelty.uniquePairs,
    allDistinctWorks: report.revelationNovelty.allDistinctWorks,
  },
  directive003b: {
    answered: mutationReport.answered,
    abstain: mutationReport.abstain,
    rejected: mutationReport.rejected,
    mutations: mutationReport.mutations,
    forgedUrlRejected: mutationReport.forgedUrlRejected,
    allExpectedTermsInDisplay: mutationReport.allExpectedTermsInDisplay,
    frenchGroupthink: mutationReport.frenchGroupthink,
  },
}, null, 2));

if (groupthink.abstained || groupthink.topUrl !== 'https://mxtm.substack.com/p/groupthink' || groupthinkLive.evidenceGate !== 'exact') {
  console.error('French GROUPTHINK regression failed');
  process.exitCode = 1;
}
if (fabricated !== 0 || report.retrieval.avgExactExcerptMatchAnswered !== 1) {
  console.error('Citation verification failed');
  process.exitCode = 1;
}
if (uniquePairs < 6) {
  console.error('Revelation novelty too low');
  process.exitCode = 1;
}
if (mutation.status !== 0) {
  console.error('Directive 003-B mutation suite failed');
  process.exitCode = 1;
}

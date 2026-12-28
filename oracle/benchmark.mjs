#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import {
  createDefaultRetriever,
  retrieve,
  reveal,
  verifyGroundedAnswer,
  HybridRetriever,
  LexicalRetriever,
} from './oracle-retrieval.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PACK = path.join(ROOT, 'data', 'oracle-passages.json.gz');
const OUT = path.join(ROOT, 'results', 'node-benchmark.json');

const QUERIES = [
  { id: 'q01', lang: 'en', expectedInCorpus: true, q: 'Chartering Tulum innovation hub civic technology' },
  { id: 'q02', lang: 'en', expectedInCorpus: true, q: 'Purveyor compute sovereignty zero KYC' },
  { id: 'q03', lang: 'en', expectedInCorpus: true, q: 'Social Media of One independent creator architecture' },
  { id: 'q04', lang: 'en', expectedInCorpus: true, q: 'cenote qubits quantum dreaming Tulum' },
  { id: 'q05', lang: 'en', expectedInCorpus: true, q: 'Open Wound Project documentary Mexico' },
  { id: 'q06', lang: 'en', expectedInCorpus: false, q: 'Antarctic penguin migration biochemistry 1974' },
  { id: 'q07', lang: 'fr', expectedInCorpus: true, q: 'souveraineté cognitive Pirate First MXTM' },
  { id: 'q08', lang: 'fr', expectedInCorpus: true, q: 'Tulum eau aquifère charte municipale' },
  { id: 'q09', lang: 'fr', expectedInCorpus: true, q: 'intelligence artificielle créateur indépendant musique' },
  { id: 'q10', lang: 'es', expectedInCorpus: true, q: 'Tulum comunidad tecnología futuro' },
  { id: 'q11', lang: 'es', expectedInCorpus: true, q: 'Pirate First soberanía digital narrativa' },
  { id: 'q12', lang: 'es', expectedInCorpus: true, q: 'Purveyor inteligencia artificial modelo abierto' },
  { id: 'q13', lang: 'fr', expectedInCorpus: true, q: 'GROUPTHINK intelligence collective sans consensus obligatoire', expectTitle: 'GROUPTHINK', expectUrl: 'https://mxtm.substack.com/p/groupthink' },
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
let citationAccuracySum = 0;
let fabricated = 0;
const samples = [];

for (const item of QUERIES) {
  let result;
  const t0 = performance.now();
  for (let r = 0; r < 5; r++) result = retrieve(retriever, item.q, item.lang);
  const dt = (performance.now() - t0) / 5;
  latencies.push(dt);
  citationAccuracySum += result.citationAccuracy;
  fabricated += result.fabricatedCitations || 0;
  if (!result.abstained) {
    const verified = verifyGroundedAnswer(result.text, result.citations);
    if (!verified.ok) fabricated += 1;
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
    citationCount: result.citations.length,
    citationAccuracy: result.citationAccuracy,
    fabricatedCitations: result.fabricatedCitations || 0,
    topTitle: result.citations[0]?.title || null,
    topUrl: result.citations[0]?.url || null,
    topRole: result.citations[0]?.role || null,
    citations: result.citations.map(c => ({ index: c.index, title: c.title, url: c.url, role: c.role, excerpt: c.excerpt })),
    text: result.text,
  });
}

const groupthink = samples.find(s => s.id === 'q13');
const noveltyRuns = [];
const recent = [];
for (let visit = 1; visit <= 8; visit++) {
  const reading = reveal(retriever, { lang: visit % 3 === 0 ? 'es' : visit % 2 === 0 ? 'fr' : 'en', visit, recent });
  noveltyRuns.push({
    visit,
    pairKey: reading.pairKey,
    abstained: reading.abstained,
    citationAccuracy: reading.citationAccuracy,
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
  byLang[lang] = {
    queries: rows.length,
    hits: rows.filter(s => !s.abstained && s.citationCount > 0).length,
    citationAccuracy: rows.every(s => s.citationAccuracy === 1) ? 1 : 0,
  };
}

const report = {
  checkpoint: '07',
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
    avgCitationAccuracy: Number((citationAccuracySum / QUERIES.length).toFixed(3)),
    fabricatedCitations: fabricated,
    byLang,
    samples,
  },
  frenchGroupthink: groupthink,
  revelationNovelty: {
    runs: noveltyRuns.length,
    uniquePairs,
    allDistinctWorks: noveltyRuns.every(r => r.distinctWorks >= 2),
    citationAccuracy: noveltyRuns.every(r => r.citationAccuracy === 1) ? 1 : 0,
    runsDetail: noveltyRuns,
  },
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
    avgCitationAccuracy: report.retrieval.avgCitationAccuracy,
    fabricatedCitations: report.retrieval.fabricatedCitations,
    byLang: report.retrieval.byLang,
  },
  frenchGroupthink: {
    abstained: groupthink.abstained,
    topTitle: groupthink.topTitle,
    topUrl: groupthink.topUrl,
    citationAccuracy: groupthink.citationAccuracy,
    citations: groupthink.citations,
    text: groupthink.text,
  },
  revelationNovelty: {
    uniquePairs: report.revelationNovelty.uniquePairs,
    allDistinctWorks: report.revelationNovelty.allDistinctWorks,
    citationAccuracy: report.revelationNovelty.citationAccuracy,
  },
}, null, 2));

if (groupthink.abstained || groupthink.topUrl !== 'https://mxtm.substack.com/p/groupthink') {
  console.error('French GROUPTHINK regression failed');
  process.exitCode = 1;
}
if (fabricated !== 0 || report.retrieval.avgCitationAccuracy !== 1) {
  console.error('Citation verification failed');
  process.exitCode = 1;
}
if (uniquePairs < 6) {
  console.error('Revelation novelty too low');
  process.exitCode = 1;
}

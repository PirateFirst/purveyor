#!/usr/bin/env node
// Rebuild the compact public passage pack used by Living Oracle Tier 0.
// Uses only public MXTM sources. Never reads mxtm-continuity-vault.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT = path.join(ROOT, 'data', 'oracle-passages.json.gz');

function arg(name, fallback = null) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

function chunkMarkdown(raw, meta) {
  const lines = raw.split('\n').filter(l =>
    !l.startsWith('Date:') &&
    !l.startsWith('Canonical Substack URL:') &&
    !l.startsWith('Type:') &&
    !l.startsWith('Word count:') &&
    !l.startsWith('Matched YouTube') &&
    !l.startsWith('Cover image') &&
    !l.startsWith('![') &&
    !l.startsWith('## Images in this post')
  );
  const text = lines.join(' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[#*_>`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const chunks = [];
  const CHUNK_SIZE = 480;
  const STEP = 400;
  for (let start = 0, idx = 0; start < text.length && idx < 8; start += STEP, idx++) {
    const slice = text.slice(start, start + CHUNK_SIZE).trim();
    if (slice.length < 80) continue;
    chunks.push({
      id: meta.id,
      s: meta.s,
      v: meta.v,
      t: meta.t,
      sub: meta.sub,
      u: meta.u,
      x: slice,
    });
  }
  return chunks;
}

async function loadBrowse(browsePath) {
  if (browsePath && fs.existsSync(browsePath)) {
    return JSON.parse(fs.readFileSync(browsePath, 'utf8'));
  }
  const url = 'https://piratefirst.github.io/mxtm-open-corpus/browse_index.json';
  const res = await fetch(url);
  if (!res.ok) throw new Error('public browse_index.json unavailable');
  return res.json();
}

const browsePath = arg('--browse');
const postsDir = arg('--posts');
const outPath = arg('--out', DEFAULT_OUT);
const browse = await loadBrowse(browsePath);
const items = browse.items || [];
const slugMap = new Map();
for (const item of items.filter(r => r.v === 'martin' && r.s === 'substack')) {
  const m = (item.u || '').match(/\/p\/([^/?#]+)/);
  if (m) slugMap.set(m[1], item);
}

const passageDocs = [];
let matchedArticles = 0;
if (postsDir && fs.existsSync(postsDir)) {
  for (const f of fs.readdirSync(postsDir).filter(name => name.endsWith('.md'))) {
    const meta = slugMap.get(f.replace(/\.md$/, ''));
    if (!meta) continue;
    matchedArticles++;
    const raw = fs.readFileSync(path.join(postsDir, f), 'utf8');
    passageDocs.push(...chunkMarkdown(raw, meta));
  }
} else {
  for (const item of items.filter(r => r.s === 'substack')) {
    passageDocs.push({
      id: item.id,
      s: item.s,
      v: item.v,
      t: item.t,
      sub: item.sub,
      u: item.u,
      x: item.x,
    });
  }
}

for (const item of items) {
  if (item.s !== 'substack') {
    passageDocs.push({
      id: item.id,
      s: item.s,
      v: item.v,
      t: item.t,
      sub: item.sub,
      u: item.u,
      x: item.x,
    });
  }
}

const json = JSON.stringify(passageDocs);
const gz = zlib.gzipSync(Buffer.from(json, 'utf8'), { level: 9 });
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, gz);

const report = {
  browseRecords: items.length,
  matchedSubstackFullArticles: matchedArticles,
  passageChunks: passageDocs.length,
  rawKB: Number((Buffer.byteLength(json) / 1024).toFixed(1)),
  gzipKB: Number((gz.length / 1024).toFixed(1)),
  outPath,
  usedFullMarkdown: Boolean(postsDir && fs.existsSync(postsDir)),
  privateCorpusAccessed: false,
};
console.log(JSON.stringify(report, null, 2));

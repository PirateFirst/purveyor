const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const ROOT = path.resolve(__dirname, '..');
const ORACLE = path.join(ROOT, 'oracle');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gz': 'application/gzip',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0]);
      let rel = clean === '/' ? '/oracle/index.html' : clean;
      let filePath = path.join(ROOT, rel);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/oracle/` });
    });
  });
}

function isUnexpected(url, base) {
  if (url.startsWith(base) || url.startsWith('http://127.0.0.1')) return false;
  return true;
}

function isModelOrApi(url) {
  return /huggingface|hf\.co|cdn\.jsdelivr|unpkg|webllm|mlc-ai|onnx|transformers|openrouter|groq\.com|openai|anthropic|googleapis|cloudflare/i.test(url);
}

async function runProfile(browser, url, name, viewport, cpuThrottle) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (cpuThrottle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuThrottle });

  const requests = [];
  await page.route('**/*', route => {
    const u = route.request().url();
    requests.push(u);
    if (u.startsWith('http://127.0.0.1')) route.continue();
    else route.abort();
  });

  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__LIVING_ORACLE__ && window.__LIVING_ORACLE__.ready === true, null, { timeout: 45000 });

  const afterLoad = [...requests];
  const metrics = await page.evaluate(async () => {
    const api = window.__LIVING_ORACLE__;
    const qs = [
      ['Chartering Tulum innovation hub civic technology', 'en'],
      ['Purveyor compute sovereignty zero KYC', 'en'],
      ['souveraineté cognitive Pirate First MXTM', 'fr'],
      ['GROUPTHINK intelligence collective sans consensus obligatoire', 'fr'],
      ['Tulum comunidad tecnología futuro', 'es'],
      ['Antarctic penguin migration biochemistry 1974', 'en'],
    ];
    const runs = [];
    for (const [q, lang] of qs) runs.push({ q, lang, ...(await api.ask(q, lang)) });
    const revelations = [];
    for (let i = 1; i <= 4; i++) revelations.push(await api.revealNext());
    const mem = performance.memory ? {
      usedJSHeapMB: Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)),
      totalJSHeapMB: Number((performance.memory.totalJSHeapSize / (1024 * 1024)).toFixed(2)),
    } : null;
    return {
      webgpuAvailable: Boolean(navigator.gpu),
      recordCount: api.recordCount,
      retriever: api.retrieverId,
      semanticLoaded: api.semanticLoaded,
      vectorDatabaseBundled: api.vectorDatabaseBundled,
      tier1Enabled: api.tier1Enabled,
      fetchMs: api.fetchMs,
      gunzipMs: api.gunzipMs,
      parseMs: api.parseMs,
      fetchParseMs: api.fetchParseMs,
      indexBuildMs: api.indexBuildMs,
      coldReadyMs: api.coldReadyMs,
      memory: mem,
      overflowPx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      runs: runs.map(r => ({
        q: r.q, lang: r.lang, latencyMs: r.latencyMs, abstained: r.abstained,
        citations: r.citations.length, citationAccuracy: r.citationAccuracy,
        fabricatedCitations: r.fabricatedCitations, evidenceGate: r.evidenceGate,
        exactExcerptMatch: r.exactExcerptMatch, topTitle: r.citations[0]?.title || null,
        topUrl: r.citations[0]?.url || null, text: r.text,
      })),
      revelations: revelations.map(r => ({ pairKey: r.pairKey, titles: (r.citations || []).map(c => c.title), citationAccuracy: r.citationAccuracy })),
    };
  });

  const afterQueries = [...requests];
  const unexpected = afterQueries.filter(u => isUnexpected(u, new URL(url).origin));
  const modelOrApi = afterQueries.filter(isModelOrApi);
  await context.close();
  return {
    profile: name,
    viewport,
    cpuThrottle,
    pageErrors: errors.length,
    errors,
    requestCount: afterQueries.length,
    requestsAfterLoad: afterLoad,
    unexpectedNetwork: unexpected,
    modelOrApiRequests: modelOrApi,
    zeroUnexpectedNetwork: unexpected.length === 0 && modelOrApi.length === 0,
    ...metrics,
  };
}

async function runDegradation(browser, url) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', { get: () => undefined });
  });
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith('http://127.0.0.1')) route.continue();
    else route.abort();
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__LIVING_ORACLE__ && window.__LIVING_ORACLE__.ready === true, null, { timeout: 45000 });
  const result = await page.evaluate(async () => {
    const api = window.__LIVING_ORACLE__;
    const hit = await api.ask('GROUPTHINK intelligence collective sans consensus obligatoire', 'fr');
    const miss = await api.ask('Antarctic penguin migration biochemistry 1974', 'en');
    return {
      webgpuAvailable: Boolean(navigator.gpu),
      wasmTried: api.tier1Enabled,
      hitTitle: hit.citations[0]?.title || null,
      hitUrl: hit.citations[0]?.url || null,
      hitAccuracy: hit.citationAccuracy,
      abstained: miss.abstained,
    };
  });
  await context.close();
  return result;
}

(async () => {
  const { server, url } = await startServer();
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--enable-precise-memory-info', '--disable-dev-shm-usage'],
  });
  try {
    const desktop = await runProfile(browser, url, 'desktop_1280px_1x', { width: 1280, height: 800 }, 1);
    const mobile = await runProfile(browser, url, 'mobile_390px_4x_moto_g20_sim', { width: 390, height: 844 }, 4);
    const degradation = await runDegradation(browser, url);
    const out = { desktop, mobile, degradation };
    fs.mkdirSync(path.join(ORACLE, 'results'), { recursive: true });
    fs.writeFileSync(path.join(ORACLE, 'results', 'browser-benchmark.json'), JSON.stringify(out, null, 2));
    console.log(JSON.stringify(out, null, 2));
    const groupthink = desktop.runs.find(r => /GROUPTHINK/.test(r.q));
    if (!desktop.zeroUnexpectedNetwork || !mobile.zeroUnexpectedNetwork) {
      console.error('Unexpected network requests before Tier 1 opt-in');
      process.exitCode = 1;
    }
    if (!groupthink || groupthink.topUrl !== 'https://mxtm.substack.com/p/groupthink' || groupthink.exactExcerptMatch !== true) {
      console.error('Browser French GROUPTHINK regression failed');
      process.exitCode = 1;
    }
    if (desktop.pageErrors || mobile.pageErrors) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
})();

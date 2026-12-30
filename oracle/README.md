# Living Oracle v0.3 draft integration

MXTM Nightwatch Directive 003, addendum 003-A, and pre-merge correction 003-C.
Draft branch only. No merge and no production deployment.

This package extends `/oracle/index.html` in place. The homepage `#oracle-strip`, 3D Knowledge Graph, Orbit 3D control, Music of Thought Web Audio, Pirate First narration, autoplay, and original Substack source links stay on the current `gh-pages` implementation.

Checkpoint 07 is the governing offline semantic memory checkpoint and supersedes Checkpoint 06. Tier 0 retrieval is BM25+ over the public passage pack. A hybrid adapter hook is present for later BM25+ and semantic fusion. No vector database is bundled or downloaded in the browser.

## What visitors get

Tier 0 is the default on every device, including a 4 GB Android moto g(20) and an older Windows 10 Surface Pro.

1. Retrieval answers a question from verified public passages, with numbered citations and clickable allowlisted URLs.
2. Revelation offers a fresh cross-document association across distinct MXTM works. Successive visits rotate the pair and avoid recent repeats.
3. If the public corpus does not support the question, the Oracle abstains.
4. Martin primary material is labeled `martin_primary`. Generated interpretation is labeled `ai_interpretation`.

Tier 1 is optional and independently switchable.

1. CPU/WASM: Transformers.js with `HuggingFaceTB/SmolLM2-135M-Instruct`, about 140 MB, downloaded only after the visitor checks the opt-in box.
2. WebGPU: the existing `Qwen2.5-0.5B-Instruct` path, downloaded only after the visitor presses the WebGPU button.
3. Any unverified citation, fabricated quotation, or unsupported device falls back to Tier 0.

Tier 2 free external APIs stay experimental and disabled. No credentials, no expenditure, no credit card, no KYC. The private corpus `mxtm-continuity-vault` is out of scope and is never read.

## Public corpus used now

The shipped pack is `oracle/data/oracle-passages.json.gz`. It contains 9,506 public passage chunks from the currently available MXTM open corpus, including all 974 public Substack works. This draft proceeds with that pack and does not wait for the remaining 685 documents.

Citation URLs must match:

`https://(mxtm.substack.com|purveyor.site|github.com|www.youtube.com|x.com)/`

## Reproduce

From the repository root:

```
node oracle/PR19-evidence-test.mjs
node oracle/directive-003b-test.mjs
node oracle/benchmark.mjs
PLAYWRIGHT_MODULE=/tmp/pw/node_modules/playwright node oracle/browser-bench.cjs
```

Rebuild the passage pack from public sources:

```
node oracle/tools/build-passage-pack.mjs --browse /path/to/browse_index.json --posts /path/to/public-substack-markdown
```

If the Markdown mirror is absent, the builder writes a compact pack from the public `browse_index.json` snippets. The shipped gzip pack remains the full 9,506-chunk build from the verified POC.

Generated artifacts:

1. `oracle/results/node-benchmark.json`
2. `oracle/results/browser-benchmark.json`
3. `oracle/checkpoint.json`

## Files

1. `oracle/index.html` Living Oracle page
2. `oracle/oracle-retrieval.js` BM25+ engine, revelation, citation verifier, hybrid adapter hook
3. `oracle/data/oracle-passages.json.gz` public passage pack
4. `oracle/tools/build-passage-pack.mjs` passage-pack builder
5. `oracle/PR19-evidence-test.mjs` eight evidence-gate regression tests
6. `oracle/directive-003b-test.mjs` 66 mutation rejection suite
7. `oracle/benchmark.mjs` Node EN/FR/ES, GROUPTHINK, novelty, relevance, and citation suite
8. `oracle/browser-bench.cjs` desktop, mobile throttle, memory, degradation, and network monitor
9. `oracle/checkpoint.json` Deliberation Ledger checkpoint

## Rollback

If this draft must be withdrawn before merge:

```
git checkout gh-pages
git branch -D cursor/living-oracle-draft-integration-959e
```

If the draft was merged later and must be undone on `gh-pages`:

```
git checkout gh-pages
git revert -m 1 <merge-commit-sha>
```

Until merge, production `gh-pages` at `fbfe896` is unchanged. Closing the draft pull request leaves the live site as it is.

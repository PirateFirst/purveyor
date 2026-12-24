# Purveyor.site trilingual review candidate
**Base:** gh-pages `b8f27277d0f8ac11c04f5d7385ce3ca932e5d26e` (Mandate 001 R2).
**Review branch:** `dotty/site-languages`. No automatic merge or deployment.

## Behavior
- First visit uses ordered browser language preferences, mapped to en, es-MX or fr-CA. English fallback for unsupported preferences; explicit choices override detection. Automatic removes only `purveyor.locale.v1`. No automatic choice is written to storage. Blocked storage allows an in-memory choice.
- Shared locale resolver, locally bundled EN/ES/FR copy and a native language control on the founding page, contact page, literary archive (including legacy HTML exports), and in the existing demo's language selection. The Mandate 001 card follows the shared preference and its own control updates the global selection. The homepage and contact dialogs update text in place; input, selection, saved record data and stable option values are not rewritten. The Recovery demo reuses its own existing i18n and preserves form values during language changes.
- All homepage and contact static text apart from proper names, contact addresses, document names, language autonyms and numeric content is localized, and principal dynamic project/offer/savings/mediation, roadmap, compliance and payment workflows use the shared copy. Untouched original literary titles/series names, original language editions, article content, linked media, and agent-facing machine-readable JSON and Markdown remain in their source languages. Public compute guide and ledger links explicitly mark English. User-authored prose and edited drafts remain unchanged; the unedited generated mediation brief follows the chosen language. The existing Recovery app uses its pre-existing translated catalog, not a new translation of every fixture. Native browser validation and unexpected browser/network error messages can still follow browser language. The interface translations are draft editorial copy, not independently reviewed by a native-language reviewer.
- No new storage of personal information, no translation API, tracking, paid service, backend, payment submission, or auto-acceptance. BTC/PayPal links and QR payload unchanged. Original evaluation fixtures and computer manifest remain unchanged.
- Client-side rendering minimizes initial English flash through early language detection and DOM localization; extreme slow-loading and browsers disabling JS may briefly show or retain English. No hidden or blank fallback page.

## Source layout
`locale.js` is the shared pure resolver. `site-copy.tsv` is the source catalog with one English key and paired Mexican Spanish / Canadian French translation per row. `site-copy.js` is the generated local browser catalog; `site-language.js` updates UI text and accessible attributes in place. User-authored strings are explicitly marked out of localization. Catalog parity test verifies uniqueness, complete rows, and exact generated artifact match. Regenerate with `python3 tools/build_site_copy.py` after editing the TSV. The repository does not need a deployed build process.

## Local QA
- `python3 -m unittest discover -s tests -v` (existing validation and mediator corpus).
- `node tests/test-locale.cjs` (11 resolver cases, blocked storage, reset and state isolation).
- `node tests/test-site-copy.cjs` (372 keys; source/runtime parity).
- `CHROMIUM_EXECUTABLE=/path/to/chromium node tests/mandate001.browser.cjs`.
- `CHROMIUM_EXECUTABLE=/path/to/chromium PREVIEW_DIR=/tmp/previews node tests/site-languages.browser.cjs`. Browser automation uses a local HTTP server and synthetic records; third-party requests are blocked or mocked. No real transfers. See attached review test results and previews.
- An actual Android device, independent linguistic audit, full screen-reader review and browser-level 200% zoom were not tested. Original linked literary work is preserved, not translated; this is the site interface, not a full editorial translation of the archive or agent documents.

## Transfer and cost
Measured identical gzip compression (Python gzip with mtime=0), sum of initial HTML and application JS/CSS, excluding unchanged images/fonts and external resources. Homepage baseline 68,421 raw / 23,825 gzip bytes; candidate 145,120 raw / 52,074 gzip bytes (+76,699 raw / +28,249 gzip) across the three new first-party scripts. Contact +27,857 gzip; literary library +27,863 gzip on a cold load; these three files are shared across the pages and cacheable. Recovery +1,180 gzip bytes with one additional resolver request; it reuses the existing catalog. No added recurring infrastructure costs.

## Review / rollback
Review the localization commit on a separate branch. Do not deploy before Pirate First approves. If released and rollback is needed, revert the single localization commit in a separate reviewed PR; preserve Mandate 001 R2's two original commits and evaluation corpus. Do not reset the production branch or delete local proposal data. Re-test direct offer routes, language fallback and saved proposal history. The unused locale key can remain harmlessly in browser storage.

# Site-wide upstream adoption — 2026-12-04

Baseline: Astro 5, Tailwind 4, static GitHub Pages, legacy HTML modules, Appwrite CRM, existing triage Worker. Source: astro.config.mjs, package.json, src/components/Home.astro, README.md, crm/README.md, assets/vl-tokens.css. Do not migrate the entire site to React, introduce a second CRM, send private inventory/OPSEC data to a remote service, or depend on /api/ai. Use the existing bilingual routes, theme and data contracts.

## Adopted in this branch

Tabler Icons (MIT): four outline SVGs at https://github.com/tabler/tabler-icons/tree/61253b1946364dd4bb187b423eb43ff5b52ed8fd/icons/outline (chart-dots-3, briefcase, photo, cpu). Adapted path geometry in src/components/Home.astro; license alongside this document. Existing viewBox, accessible labels and native disclosure controls remain. No external runtime. Directory now links directly to additional existing modules and uses a two-column desktop layout. Build and browser verification pending.

## Research and integration queue

These are candidates, not installed packages. Confirm pinned source, exact license, transitive dependencies and compatibility before copying or installing. Prefer a small upstream component over a full application. No public write or deployment from this branch before checks.

| Surface | Source | Reuse | Decision and test |
| --- | --- | --- | --- |
| Global design, Astro layouts | https://github.com/bejamas/ui | Astro-native Card, Button, navigation primitives; Tailwind 4 | ADAPT first. MIT confirmed, Card.astro at 24688046cb3af74ba2fe655259375d768ec0ff98 depends on cva and cn; adapt to Vértice tokens rather than pulling the stack. Compare at 320/375/768/1440px. |
| Homepage, landing pages | https://github.com/fulldotdev/ui | Section, typography, pricing, content blocks | ADAPT; README declares MIT, locate exact license before reuse. No fake proof or pricing changes. |
| Visual hierarchy | https://github.com/onwidget/astrowind | Hero, navigation and marketing layout patterns | STUDY; do not replace current atlas or install full template. |
| Design alternatives | https://github.com/shadcn-ui/ui | Component composition patterns | STUDY; React runtime not a default for this Astro site. |
| Icons | https://github.com/tabler/tabler-icons | Local SVG paths | ADOPT first four now; expand by need, no CDN. |
| Global navigation and Observatory | https://github.com/Pagefind/pagefind | Static full-text index built after bilingual/legacy assembly | ADOPT candidate; language filters, accent-insensitive queries, exclude private/noindex content, preserve command shortcuts. |
| Small local search | https://github.com/lucaong/minisearch | Local fuzzy title/route search | ALTERNATIVE to Pagefind, not a second search stack. |
| Engineering documentation and SENAI | https://github.com/withastro/starlight | Documentation navigation, TOC and search UX | ADAPT patterns without creating another site or requiring another build. |
| CRM and inventory | https://github.com/tabulator-tables/tabulator | Filterable/sortable data grid and CSV export | ADAPT; synthetic data, preserve Appwrite session/team controls, mobile usability. |
| CRM design | https://github.com/espocrm/espocrm | Pipeline stages, contact timeline patterns | STUDY only; AGPL-3.0, no copying into existing code without compatibility review. |
| CRM/N1 CSV | https://github.com/mholt/PapaParse | CSV streaming and escaped fields | ADOPT candidate; preserve canonical IDs, BOM, semicolon delimiter, nested JSON, reject spreadsheet formula injection in exports. |
| N1 offline | https://github.com/jakearchibald/idb | IndexedDB transaction helper | VERIFY candidate; versioned migration/backup/restore, no server dependency. |
| QR and labels | https://github.com/zxing-js/browser | Local QR/barcode reader | VERIFY candidate; Android camera, offline scan, fallback manual entry. Do not replace functioning scanner blindly. |
| N1 vision | https://github.com/tensorflow/tfjs-models | MobileNet and COCO-SSD browser inference | ADAPT existing model setup only if measured improvement; offline/privacy and latency tests on low-end Android. No generic object model as proof of inventory identity. |
| Industrial mechatronics | https://github.com/CircuitVerse/CircuitVerse | Digital logic simulation and learning concepts | STUDY MIT repository; prefer independently reusable simulator components or links to full app. Validate truth tables. |
| Circuit education | https://github.com/phetsims/circuit-construction-kit-dc | Interactive DC circuits | STUDY; review source, simulation and brand/asset terms separately before reuse. Validate resistor fixtures. |
| Tuning / engineering lab | https://github.com/ClassicMiniDIY/UltraLog | ECU log parsing and aligned pull comparison | STUDY; verify exact license and formats. Read-only data, no ECU changes. |
| Telemetry and signal lab | https://github.com/leeoniya/uPlot | Local time-series chart | ADOPT candidate (MIT); benchmark 10k points on mobile, preserve units, no fake readings. |
| Markets, bot vs hold, perps | https://github.com/tradingview/lightweight-charts | Financial chart and crosshair | ADOPT candidate (Apache-2.0 plus attribution requirement); preserve real timestamps, source labels, missing-data behavior and simulation disclaimers. No trading execution. |
| Research and backtesting | https://github.com/polakowo/vectorbt | Batch offline strategy simulation | STUDY only; inspect current license restrictions before any integration. Keep private/offline; prevent look-ahead bias. |
| OPSEC Lab | https://github.com/privacytests/privacytests | Local privacy-test methodology | STUDY; do not transmit browser fingerprints, add identifiers or turn self-assessment into guarantees. |
| Observatory | https://github.com/adbar/trafilatura | Text and metadata extraction | ADAPT optional helper in PR #72; verify extraction against saved primary-source HTML and editorial rights gate. |
| Observatory alternative | https://github.com/mozilla/readability | Main-content extraction | VERIFY candidate only if Trafilatura fails coverage; no duplicate default pipeline. |
| Prospector (private repo) | https://github.com/apify/crawlee | Queue, retry and deduplication patterns | STUDY/ADAPT only where current pipeline lacks them; public business data, rate limits, no contact scraping bypass, no new CRM. |
| Website accessibility | https://github.com/dequelabs/axe-core | Automated accessibility checks | ADOPT candidate as dev-only test, complement manual keyboard and mobile checks. |
| Site performance | https://github.com/GoogleChrome/lighthouse-ci | Regression budgets | VERIFY candidate, dev-only; measure against main before setting budgets. |
| Link integrity | https://github.com/lycheeverse/lychee | Broken-link check | VERIFY candidate; evaluate existing tools/build_links.py first to avoid duplicate infrastructure. |
| Diagrams / technical flows | https://github.com/bpmn-io/diagram-js | SVG diagram editor primitives | STUDY; verify license and only add to a real user-facing diagram workflow. |
| Astro Lab | https://github.com/cosinekitty/astronomy | Astronomy Engine position calculations | VERIFY candidate; distinguish astronomical calculations from interpretive astrology, compare known fixtures and timezone behavior. |
| Creative portfolio and Reels | existing PR #72 + https://github.com/neutral-Stage/remotion-captioneer | Captions and motion | Continue separately; no second renderer. |

## Order and acceptance

1. Establish the triage-only production baseline (PR #73); check failing engineering source job independently. Never silence failures just to merge.
2. Site visual/navigation: shared tokens, four disciplines, direct destinations, responsive directory, keyboard/focus, screenshots on mobile and desktop; compare actual site to current main.
3. Search: one static index; no private records. Validate public paths and bilingual results.
4. CRM/N1: synthetic rows, CSV round trips, offline storage and Android performance. Keep Appwrite authoritative.
5. Engineering/telemetry/markets: test against known circuits, synthetic telemetry and historical fixtures; no control or transaction execution.
6. Editorial/privacy: primary-source verification, no remote privacy data, preserve rights/consent.
7. Merge independent passing changes only. Record actual imported file paths, upstream commit, license, test logs and measured result. No claims of completion from this research list alone.

References and decisions are provisional except explicitly verified and adopted items above.

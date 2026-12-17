# Draft, public routes and discovery

Started from clean `main` at `64c1f36267dbffa38e40f997fccd96a9558ed017` on `feat/bench-discovery`. The open editorial draft #93 touched one unrelated record. PR checks build locally on runners. Only the main Pages workflow overlays Astro `dist/` onto Jekyll output and publishes.

## Route checks

Served baseline → branch on loopback. Titles and canonical paths below are from the branch. “Self” uses the listed path at https://verticelabs.me. Eligible means allowed in these sitemaps, without implying actual indexing.

| Path | Purpose | Lang | HTTP | Title | Canonical | Eligible | Action |
|---|---|---|---|---|---|---|---|
| `/` | Workbench | en | 200 | Browser CAD, practical tools and research \| Vértice Labs | self | yes | Open Draft |
| `/pt/` | Bancada | pt-BR | 200 | CAD no navegador, ferramentas e pesquisa \| Vértice Labs | self | yes | Abrir Draft |
| `/en/` | Engineering tracks | en | 200 | Technical tracks \| Vértice Labs | self | yes | Pick a track |
| `/en/catalog/` | Duplicate home | en | 200 | Browser CAD, practical tools and research \| Vértice Labs | / | alias | Open Draft |
| `/pt/catalogo/` | Tool catalog | pt-BR | 200 | Vértice Labs // Ferramentas de laboratório | self | yes | Select tool |
| `/tools/cad/` | Editor | en | 200 | Vértice Draft \| 2D CAD editor for A4 drawings | self | yes | Add plate |
| `/pt/tools/cad/` | Editor | pt-BR | 200 | Vértice Draft \| Editor CAD 2D para desenhos em A4 | self | yes | Criar placa |
| `/tools/cad/guide/` | Exercise | en | 404 → 200 | How to draw a four-hole plate \| Vértice Draft | self | yes | Download JSON |
| `/pt/tools/cad/guide/` | Exercício | pt-BR | 404 → 200 | Como desenhar uma placa com quatro furos \| Vértice Draft | self | yes | Baixar JSON |
| `/tools/cad/plate/` | Legacy exercise | en | 200 | Single-hole plate exercise \| Vértice Draft | self | noindex | Resize |
| `/raio-x-vendas/` | Simulation | pt-BR | 200 | Raio-X de Vendas \| Vértice Labs | self | yes | Edit ticket |
| `/solucoes/` | Scope and contact | pt-BR | 200 | Implantação comercial \| Vértice Labs | self | yes | Review terms |
| `/observatorio/` | Research | pt-BR | 200 | Vértice Intelligence \| Observatório Vértice Labs | self | yes | Read report |
| `/en/observatory/` | Research | en | 200 | Vértice Intelligence \| Vértice Labs Observatory | self | yes | Read report |
| `/games/` | Arcade | pt-BR | 200 | Vértice Arcade | self | yes | Choose game |
| `/games/market-mayhem/` | Game | en | 200 | Market Mayhem • Vértice Arcade | self | yes | Play |
| `/games/rug-pull/` | Unlisted game | en | 200 | Rug Pull • Coin Catapult | — | noindex | Play |
| `/crm/` | Operations | pt-BR | 200 | CRM · Vértice Labs | self | noindex | Sign in |
| `/control/` | Internal | pt-BR | 200 | Controle / Vértice Labs | self | noindex | Local controls |
| `/en/teardown/` | Brief | en | 200 | Executive engineering teardown \| Vértice Labs | self | noindex | Review |

On the public check, the homepage titles were already distinct (“Independent research and tools” and “Pesquisa independente e ferramentas”). The editor lacked a canonical. Both global sitemap candidates returned 404. Robots advertised only the two Observatory feeds. The new build adds `/sitemap.xml` (38 entries) beside those feeds (6 each), without changing their dates or URLs. Both editors and both how-to guides have independent purposes and self-canonicals.

Existing HTML refresh aliases stay outside the maps. `/tunning/` leads to `/tuning/`, `/analise-cripto/` to `/radar-ia-cripto/#painel-tecnico` and `/signal-lab/` to `/drops/`. The crawler directives for internal and unlisted paths provide no access control. Authentication and crawler permissions are unchanged. Public responses showed no X-Robots-Tag. CDN account rules and actual bot access were unavailable. Leave GPTBot training decisions separate from OAI-SearchBot discovery.

## Reproduce

Use Node 22 and Python 3.12. Run from the repository root.

```sh
npm ci && npm run build && python3 tools/build_links.py && npx playwright install chromium
npm run preview -- --port 4321 &
server=$!
trap 'kill "$server"' EXIT
curl --retry 12 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:4321/ -o /dev/null
node tests/workspace-mobile.mjs
```

The gauntlet checks initial HTML, sitemap eligibility, locale reciprocity, schemas, social images, focus and the 100 → 120 mm plate. It exercises save, reimport, PDF, a cited article and a ticket change from R$ 1,200 to R$ 600. The simulated contribution falls from R$ 2,880 to R$ 1,440. No lead is submitted.

## Mobile lab sample

One cold Lighthouse 13.8.0 simulated mobile run per locale and revision, Chromium on the same uncompressed loopback server. TBT was 0 ms throughout. The drawing adds inline markup. Localized consent code is minified and the PT home skips the unused script.

| Locale | Performance | LCP ms | CLS | Transfer bytes | Script bytes |
|---|---|---|---|---|---|
| EN | 99 → 98 | 1654 → 1803 | .02965 → .00013 | 214808 → 230126 | 29602 → 26233 |
| PT | 99 → 98 | 1653 → 1804 | .01601 → .00028 | 215171 → 217874 | 29602 → 18271 |

After release, check the three feeds and inspect representative canonicals in Search Console. Compare indexed URLs, impressions, clicks and actual queries by language over equal windows. Track cited URLs and citation counts separately where Bing AI Performance is available. For field p75 use LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1. No field or webmaster account data was available for this branch.

[Google Search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [Locales](https://developers.google.com/search/docs/specialty/international/localized-versions) · [Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals) · [OpenAI crawlers](https://developers.openai.com/api/docs/bots) · [Bing](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/)

# Current handoff

See the [bilingual homepage and discovery handoff](bench.md) for the December 12 branch. The notes below describe earlier work.

Updated: 2026-12-07

## Current state

- Repository: `sabinkleo/sabinkleo.github.io`; PR #87 remains open and draft.
- Implementation commit tested: `cf548098b1e039fb948575d7de3163e740d3def4`.
- Shared CSS removes the legacy 5px header pseudo-element and constrains shared layout containers. Inspection marks now use SVG stroke opacity instead of conflicting display toggles.
- Local checks passed: Astro build, 51-page internal links, 31-page static smoke, bilingual editorial, industrial demo, catalog demo, V2 build smoke, and catalog-route checks.
- GitHub Site QA run: [47795546604](https://github.com/sabinkleo/sabinkleo.github.io/actions/runs/47795546604), on the exact implementation SHA. The overflow audit passed its document-width assertion. Browser smoke had one failure: `tests/site-smoke.spec.mjs:912` expected callout 0 to be flagged, but received stroke opacity `0`. Fixture order is `read, moved, absent`; callouts 1 and 2 are the two flagged rows. The test expectation is misaligned with the fixture.
- V2 build QA passed. The Observatory editorial workflow failed; its pipeline was left untouched and is outside this design-only scope.
- No private ledger, CRM, credential, DNS, or Observatory pipeline files were changed.

## Overflow audit output

Command: `node tests/overflow-audit.mjs` from the Site QA workflow. Viewport: 360×800. Themes: light and dark. It enumerated all 51 built routes. The 416 reported descendants are within horizontal scroll regions on `/n1/`, `/en/lab/`, `/estudos/mecatronica/circuitos/`, and `/klein/`; the document scroll width stayed within 360px on every route.

```text
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg width=555.00px right=566.00px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(1) width=257.05px right=515.61px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(1) > path.wire width=257.05px right=515.61px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(1) > rect width=78.87px right=425.79px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(1) > text width=30.00px right=401.35px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(2) width=257.05px right=515.61px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(2) > path.wire width=257.05px right=515.61px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(2) > rect width=78.87px right=425.79px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(2) > text width=50.00px right=411.35px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(3) width=257.05px right=515.61px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(3) > path.wire width=257.05px right=515.61px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(3) > rect width=78.87px right=425.79px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(3) > text width=50.00px right=411.35px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(4) width=257.05px right=515.61px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(4) > path.wire width=257.05px right=515.61px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(4) > rect width=78.87px right=425.79px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(4) > text width=50.00px right=411.35px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(8) width=89.09px right=560.15px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(8) > rect width=89.09px right=560.15px
/en/lab/ [en, light] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(8) > text width=60.00px right=545.61px
/estudos/mecatronica/circuitos/ [pt-BR, light] main#conteudo > section:nth-of-type(1) > div.table-scroll:nth-of-type(2) > table width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] main#conteudo > section:nth-of-type(1) > div.table-scroll:nth-of-type(2) > table > thead width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] main#conteudo > section:nth-of-type(1) > div.table-scroll:nth-of-type(2) > table > thead > tr width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] main#conteudo > section:nth-of-type(1) > div.table-scroll:nth-of-type(2) > table > thead > tr > th:nth-of-type(4) width=91.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] tbody#branches width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] tbody#branches > tr:nth-of-type(1) width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] tbody#branches > tr:nth-of-type(1) > td:nth-of-type(4) width=91.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] tbody#branches > tr:nth-of-type(2) width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] tbody#branches > tr:nth-of-type(2) > td:nth-of-type(4) width=91.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] tbody#branches > tr:nth-of-type(3) width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, light] tbody#branches > tr:nth-of-type(3) > td:nth-of-type(4) width=91.00px right=373.00px
/klein/ [pt-BR, light] main#conteudo > section.kl-section.kl-demo-section:nth-of-type(4) > div.kl-terminal > div.kl-terminal-screen:nth-of-type(2) > pre width=385.00px right=418.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table width=1109.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > thead width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > thead > tr width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > thead > tr > th:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > thead > tr > th.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > thead > tr > th.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > thead > tr > th.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > thead > tr > th:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > thead > tr > th:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(8) > button.g:nth-of-type(1) width=92.00px right=936.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(8) > button.g:nth-of-type(2) width=176.00px right=1116.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(8) > button.g:nth-of-type(1) width=92.00px right=936.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(8) > button.g:nth-of-type(2) width=176.00px right=1116.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(8) > button.g:nth-of-type(1) width=92.00px right=936.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(8) > button.g:nth-of-type(2) width=176.00px right=1116.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) width=1107.00px right=1126.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, light] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td:nth-of-type(8) width=292.00px right=1126.00px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg width=555.00px right=566.00px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(1) width=257.05px right=515.61px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(1) > path.wire width=257.05px right=515.61px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(1) > rect width=78.87px right=425.79px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(1) > text width=30.00px right=401.35px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(2) width=257.05px right=515.61px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(2) > path.wire width=257.05px right=515.61px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(2) > rect width=78.87px right=425.79px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(2) > text width=50.00px right=411.35px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(3) width=257.05px right=515.61px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(3) > path.wire width=257.05px right=515.61px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(3) > rect width=78.87px right=425.79px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(3) > text width=50.00px right=411.35px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(4) width=257.05px right=515.61px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(4) > path.wire width=257.05px right=515.61px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(4) > rect width=78.87px right=425.79px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(4) > text width=50.00px right=411.35px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(8) width=89.09px right=560.15px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(8) > rect width=89.09px right=560.15px
/en/lab/ [en, dark] main#conteudo > section:nth-of-type(2) > astro-island > div > astro-slot > div.scope.scroll-scope:nth-of-type(1) > svg > g:nth-of-type(8) > text width=60.00px right=545.61px
/estudos/mecatronica/circuitos/ [pt-BR, dark] main#conteudo > section:nth-of-type(1) > div.table-scroll:nth-of-type(2) > table width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] main#conteudo > section:nth-of-type(1) > div.table-scroll:nth-of-type(2) > table > thead width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] main#conteudo > section:nth-of-type(1) > div.table-scroll:nth-of-type(2) > table > thead > tr width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] main#conteudo > section:nth-of-type(1) > div.table-scroll:nth-of-type(2) > table > thead > tr > th:nth-of-type(4) width=91.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] tbody#branches width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] tbody#branches > tr:nth-of-type(1) width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] tbody#branches > tr:nth-of-type(1) > td:nth-of-type(4) width=91.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] tbody#branches > tr:nth-of-type(2) width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] tbody#branches > tr:nth-of-type(2) > td:nth-of-type(4) width=91.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] tbody#branches > tr:nth-of-type(3) width=344.00px right=373.00px
/estudos/mecatronica/circuitos/ [pt-BR, dark] tbody#branches > tr:nth-of-type(3) > td:nth-of-type(4) width=91.00px right=373.00px
/klein/ [pt-BR, dark] main#conteudo > section.kl-section.kl-demo-section:nth-of-type(4) > div.kl-terminal > div.kl-terminal-screen:nth-of-type(2) > pre width=385.00px right=418.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table width=1109.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > thead width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > thead > tr width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > thead > tr > th:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > thead > tr > th.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > thead > tr > th.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > thead > tr > th.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > thead > tr > th:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > thead > tr > th:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(8) > button.g:nth-of-type(1) width=92.00px right=936.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(1) > td:nth-of-type(8) > button.g:nth-of-type(2) width=176.00px right=1116.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(8) > button.g:nth-of-type(1) width=92.00px right=936.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(2) > td:nth-of-type(8) > button.g:nth-of-type(2) width=176.00px right=1116.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(8) > button.g:nth-of-type(1) width=92.00px right=936.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.divergente:nth-of-type(3) > td:nth-of-type(8) > button.g:nth-of-type(2) width=176.00px right=1116.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(4) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(5) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(6) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(7) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(8) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(9) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(10) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(11) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(12) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(13) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(14) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(15) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(16) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(17) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(18) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(19) > td:nth-of-type(8) width=292.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) width=1107.00px right=1126.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td:nth-of-type(3) width=82.00px right=429.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td.n:nth-of-type(4) width=86.00px right=515.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td.n:nth-of-type(5) width=110.00px right=625.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td.n:nth-of-type(5) > input.ct width=90.00px right=615.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td.n:nth-of-type(6) width=99.00px right=724.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td:nth-of-type(7) width=110.00px right=834.00px
/n1/ [pt-BR, dark] main#v > div.tw:nth-of-type(3) > table > tbody > tr.ok:nth-of-type(20) > td:nth-of-type(8) width=292.00px right=1126.00px
Overflow audit: 51 built routes × 2 themes at 360×800; 416 elements exceed the viewport right edge; 0 documents have scrollWidth over 360px.
```

## Next command

`gh run view 47795546604 --log-failed`


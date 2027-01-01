# Vértice Labs visual system

## Workbench

The bilingual homepage starts with a single Draft action and an editable width example. The plate diagram uses the editor's geometry and native radio controls. Its isometric thickness is illustrative. Width, height, diameter and edge distances come from the 2D model. Keep both measurement states usable without JavaScript.

Tools, commercial scope, research, engineering and games have separate rows. Below them, the inspection sheet keeps inventory, maintenance and catalog demos available by deep link.

## Typography

- Display: self-hosted Instrument Serif, regular with tight leading.
- Body: self-hosted Space Grotesk, 17px.
- Field labels: self-hosted IBM Plex Mono, 11px, uppercase, `.08em` tracking.
- Font assets and OFL licenses live in `assets/fonts/`; no Google Fonts request is used.

## Color tokens

| Role | Token | White (default) | Lavender (optional) |
| --- | --- | --- | --- |
| Home paper | `--vl-color-paper` | `#FFFCF8` | Lavender ground |
| Ground | `--vl-color-ground` | `#FFFFFF` | `#F5EEFF` |
| Surface | `--vl-color-surface` | `#F5EEFF` | `#FFFFFF` |
| Line | `--vl-color-line` | `#8C78A0` | Same |
| Text | `--vl-color-text` | `#241637` | Same |
| Muted | `--vl-color-muted` | `#5B496F` | Same |
| Accent and active fill | `--vl-color-accent`, `--vl-color-accent-fill` | `#622EB0` | Same |
| Text on accent | `--vl-color-on-accent` | `#FFFFFF` | Same |

White is the default under either OS preference. The bilingual menu can switch to a lavender ground, and that choice is stored locally. Legacy dark selections fall back to white. Accents never replace written status labels.

## Shape and layout

- Maximum radius: 4px. Rules and window frames use 1px lines.
- Use a faint grid only on the technical drawing.
- Desktop pairs the headline with the drawing. On phones the action precedes the plate and both width choices remain in the first view at 360 × 800.
- Use labeled editorial rows with a single primary action in the hero.
- Keep the direct language switch visible on the homepage. The full menu contains the appearance control.

## Inspection sheet behavior

The sheet uses a hand-drawn bracket, title block and three callouts. Its data is fictional and its calculations run in the browser:

- Inventory uses the deterministic stock reconciliation service and flags two of three records with red cross marks.
- Maintenance uses the service schedule; selecting 30 days queues three records and fills three timeline ticks.
- Catalog audit uses the existing three-SKU audit service; scanning flags two records and applying the sample correction resolves all three.

Each state has text in an `aria-live` status and a result list. Native buttons and the select work by keyboard. Reduced motion keeps all information and state changes while disabling animation.

## Shared shell and implementation

- Design tokens: `assets/vl-tokens.css`.
- Font faces: `assets/fonts.css` and `assets/fonts/`.
- Shared header, menu and footer: `assets/vl-nav.css`, `assets/vl-nav.js`, `src/layouts/BaseLayout.astro`.
- Static-page shell injection: `astro.config.mjs`.
- Homepage: `src/components/Home.astro` and `src/components/InspectionSheet.astro`.
- Existing service functions remain in `src/services/industrial-bench.mjs` and `src/services/catalog-audit.mjs`.

## Accessibility and motion

Keep visible focus rings, keyboard operation, the white/lavender theme control, status text beside visual marks, and reduced-motion support. The full-screen menu uses a native modal dialog with Escape close and a keyboard focus loop.

## Change log

- 2026-12-07: Replaced the burgundy field-register and nested workbench composition with the ink-and-lime inspection-sheet direction. Added self-hosted display/body/label fonts, a one-row shared masthead, full-screen menu, bilingual home, and deterministic three-mode inspection behavior.

- 2026-12-08: Switched the shared shell, controls and inspection sheet to white and purple on both locales. Retained an optional light lavender background.

- 2026-12-12 — Introduced the dimensioned plate and localized tool guides.

## Public storefront • 2027-01-01

The Pages release starts at `releases/home/index.html`, separately from the Astro workbench. Local service owners need to see how one unanswered request becomes a follow-up. Keep the voice precise, approachable and practical. The visual reference is a working intake sheet with an editable count beside the headline. The primary action opens a voluntary conversation. A compact service directory and plain-language questions connect to the full terms.

| Role | Implementation in the public release |
| --- | --- |
| Display / body / figures | Instrument Serif, Space Grotesk, IBM Plex Mono, self-hosted |
| Reading scale | 14 / 17 / 21 / 26 / 33 / 41 px, approximately 1.25, with a fluid display heading |
| Color | Existing white ground, lavender surface and violet accent tokens. Label each segment in words. |
| Geometry | 4 px spacing unit, 2 px controls, 4 px sheet, flat rules without shadows |
| Behavior | Static worked example until enhancement loads. Local whole numbers only, immediate text feedback, keyboard reset and no motion. |

The count and text carry the result independently of the ring. Keep the contact link and example visible without JavaScript. Check the CTA at 320 × 568 and the full layout through desktop sizes. Preserve existing consent boundaries and keep customer data out of the page.

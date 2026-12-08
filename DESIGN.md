# Vértice Labs visual system

## Direction and comparison

The site is an editorial publication joined to a working inspection bench. The chosen direction is plum ink, white paper and a saturated purple signal, with a large Instrument Serif headline, mono field labels and an inline technical drawing that changes when a tool runs.

Two browser directions were rendered at 360×800 and 1440×900. Direction A used the ink and lime system with a single inspection sheet. Direction B used paper, rust and a registration sidebar. A kept the headline and sheet legible at 360px, makes the state change easier to follow, and gives the same visual system a more recognizable silhouette. The sidebar in B compressed the main reading column on mobile. B's rust/sidebar styling was removed after comparison.

The homepage is composed around one inspection sheet, three numbered sections and an asymmetric 12-column desktop grid. The phone layout is one column with a left rule and section numbers. The navigation stays one row: wordmark and Menu. The full-screen menu contains the main destinations, language switch, theme control and secondary workshop links.

## Typography

- Display: self-hosted Instrument Serif, regular, `clamp(2.6rem, 9vw, 6.5rem)` with tight leading.
- Body: self-hosted Space Grotesk, 17px.
- Field labels: self-hosted IBM Plex Mono, 11px, uppercase, `.08em` tracking.
- Font assets and OFL licenses live in `assets/fonts/`; no Google Fonts request is used.

## Color tokens

| Role | Token | White (default) | Lavender (optional) |
| --- | --- | --- | --- |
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
- No shadows or blur. No gradients; the hero drawing uses one faint technical grid.
- Desktop headline spans eight columns; the inspection sheet starts in column five and overlaps the method section by 48px.
- Mobile has a single content column, a left rule and section indexes 01, 02 and 03. The sheet does not overlap the next section on a phone.
- Accent is reserved for active controls, the result drawing and the maintenance timeline.
- Use list rows and editorial sections instead of repeated rounded cards.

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

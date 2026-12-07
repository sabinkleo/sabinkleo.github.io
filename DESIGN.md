# Vértice Labs visual system

## Direction and comparison

The site is an editorial publication joined to a working inspection bench. The chosen direction is ink, warm paper and a controlled lime signal, with a large Instrument Serif headline, mono field labels and an inline technical drawing that changes when a tool runs.

Two browser directions were rendered at 360×800 and 1440×900. Direction A used the ink and lime system with a single inspection sheet. Direction B used paper, rust and a registration sidebar. A keeps the headline and sheet legible at 360px, makes the state change easier to follow, and gives the same visual system a more recognizable silhouette. The sidebar in B compressed the main reading column on mobile. B's rust/sidebar styling was removed after comparison.

The homepage is composed around one inspection sheet, three numbered sections and an asymmetric 12-column desktop grid. The phone layout is one column with a left rule and section numbers. The navigation stays one row: wordmark and Menu. The full-screen menu contains the main destinations, language switch, theme control and secondary workshop links.

## Typography

- Display: self-hosted Instrument Serif, regular, `clamp(2.6rem, 9vw, 6.5rem)` with tight leading.
- Body: self-hosted Space Grotesk, 17px.
- Field labels: self-hosted IBM Plex Mono, 11px, uppercase, `.08em` tracking.
- Font assets and OFL licenses live in `assets/fonts/`; no Google Fonts request is used.

## Color tokens

| Role | Token | Light | Dark |
| --- | --- | --- | --- |
| Ground | `--vl-color-ground` | `#F2EEE4` | `#0B0C0A` |
| Surface | `--vl-color-surface` | `#E9E4D6` | `#12140F` |
| Line | `--vl-color-line` | `#CFC8B4` | `#262A20` |
| Text | `--vl-color-text` | `#12130F` | `#ECEBE4` |
| Muted | `--vl-color-muted` | `#6B6A5C` | `#8B8F80` |
| Accent text | `--vl-color-accent` | `#3E5A00` | `#C6FF3D` |
| Accent fill | `--vl-color-accent-fill` | `#C6FF3D` | `#C6FF3D` |

In light mode, lime is only a fill behind dark text; text and outlines use the darker green. Lime and error marks always have a written state beside them. The page follows the system theme until a visitor chooses light or dark in the menu; that choice is stored locally.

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

Keep visible focus rings, keyboard operation, system light/dark support, explicit theme control, status text beside visual marks, and reduced-motion support. The full-screen menu uses a native modal dialog with Escape close and a keyboard focus loop.

## Change log

- 2026-12-07: Replaced the burgundy field-register and nested workbench composition with the ink-and-lime inspection-sheet direction. Added self-hosted display/body/label fonts, a one-row shared masthead, full-screen menu, bilingual home, and deterministic three-mode inspection behavior.

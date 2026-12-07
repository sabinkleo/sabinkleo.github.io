# Vértice Labs Design System

## Direction

The interface is an editorial instrument room: a field notebook and measurement console for independent research. The user references contribute a strong first read, compact technical labels, and disciplined modular structure. The site expresses those traits through a custom contour-line atlas cover, crisp borders, and quiet typography.

Three directions were considered: a typographic research index with an archive rail; a structural dark console with grid-led data; and an image-led field journal. The first is selected because it makes Vértice’s research and tool index recognizable while still carrying technical density; its dark mode borrows the reference console’s measured contrast without reverting to a generic neon green skin.

Targets: precise, authored, legible. Avoid: generic SaaS card walls, fluorescent green as the brand, decorative glass, and gradients without a data meaning.

## Typography

- Display and interface: Space Grotesk, 400–700, with system sans fallbacks.
- Technical labels and data: IBM Plex Mono, 400–600, with system monospace fallbacks.
- Display headings use compact line-height and negative tracking. Body copy stays at 1.55–1.7 line-height. Numeric comparisons use tabular figures.
- Fonts load from Google Fonts in the public Astro shell; functional content uses fallbacks when external fonts are unavailable.

## Color tokens

Light theme is the default; dark theme follows `prefers-color-scheme`. Explicit semantic state colors remain distinct from the brand accent.

| Role | CSS token | Light | Dark |
| --- | --- | --- | --- |
| Canvas | `--vl-color-ground` | `#f7f2ef` | `#171216` |
| Surface | `--vl-color-surface` | `#fffdfb` | `#241a20` |
| Raised surface | `--vl-color-raised` | `#f0e6e3` | `#30232b` |
| Main text | `--vl-color-text` | `#2a2025` | `#f4ebef` |
| Muted text | `--vl-color-muted` | `#675a60` | `#c4b5bd` |
| Border | `--vl-color-line` | `#d7c7cd` | `#493640` |
| Action | `--vl-color-accent` | `#76243f` | `#e398ae` |
| Action text | `--vl-color-on-accent` | `#fffaf9` | `#24131a` |
| Focus | `--vl-color-focus` | `#9a3455` | `#f0a5bc` |
| Selection | `--vl-color-selection` | `#ead2da` | `#533141` |
| Success | `--vl-color-success` | `#28664e` | `#8fd6b4` |
| Warning | `--vl-color-warning` | `#80521d` | `#edc27d` |
| Error | `--vl-color-error` | `#a53242` | `#f19aa3` |

## Layout and components

- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64px. Keep related controls close and major editorial sections spacious.
- Maximum reading width: 75rem. Common breakpoints: 520px, 760px, 1024px. Mobile page gutters: at least 16px.
- Radius: 2px for controls and compact data panels; 8px for overlays; pills only for tags that need a capsule shape. No oversized rounded card grids.
- Primary actions use the action token with its paired text token. Secondary actions use a surface and border. Focus rings are visible and use the focus token.
- Keep chart series and status colors separate from brand colors; pair state colors with a label or icon.
- Signature detail: the primary entry is a two-column work order with a testable instrument, not an ornamental cover. The left registration rail and indexed links align with the drawn bench on the right; on phones they become one column. State change exposes a labeled result; there is no autoplay.

## Motion and accessibility

- Use short ease-out transitions (120–220ms) for hover and state changes; do not animate layout. Respect `prefers-reduced-motion`.
- Preserve visible keyboard focus, text contrast, labels, and keyboard operation in both themes. Do not convey status by color alone.
- Print output uses a white background and dark text.

## Implementation map

- Canonical primitives: `assets/vl-tokens.css`.
- Legacy page variable bridge and system theme: `assets/vl-theme.css`.
- Astro shell: `src/styles/lab.css` and `src/layouts/BaseLayout.astro`.
- Legacy HTML receives `assets/vl-theme.css` during `astro.config.mjs` build finalization. The standalone downloadable game gets the same CSS inlined to retain offline behavior.

## Distinctiveness review

- Reference principles: image 1's prominent two-tone hierarchy; images 3–4's dense modules, precise labels, and strong dark/light contrast. No artwork, text, metrics, or assets are copied.
- Direction selected: a typographic and structural editorial instrument room, with a burgundy archive rail and warm paper canvas.
- Swap check: the rail, section indices, and restrained wine/paper pairing are tied to Vértice's research identity and do not read as a generic dashboard template.
- Squint check: section indices and headline scale remain the primary hierarchy while borders and muted fills recede.
- Motion check: only short control feedback is used; no new choreography.
- Slop audit: replaced the fixed dark-green and fluorescent-lime identity, avoided repeated feature-card templates, and kept charts/status colors semantically independent. Full route screenshot review is recorded with release QA.

## Change log

- 2026-12-07: Introduced shared burgundy/ivory identity, automatic dark theme, legacy aliases, and shared site-level design guidance.

- 2026-12-07: Replaced the decorative atlas cover with a split industrial workbench, keeping both locales and the complete resource directory. The scan sweep only confirms a user-triggered action and is absent under reduced motion.

## Field register and catalog audit

- Reference direction chosen from the supplied visual board: editorial serif against a near-black plate, serial labels, and sparse line illustrations that preview working tools. The Vértice audit reference contributes the three-row SKU inspection with explicit status, not its screenshot or decorative floating panels. Adopted principles, not third-party art, logos, or claimed metrics.
- The masthead acts as a compact tool index. Each miniature is a real link to a tool, not a decorative widget. The previously delivered stockroom and maintenance demo follows directly below it, with a separate evidence-led section.
- The register and scanner use a bounded near-black surface with warm text and chartreuse only for a highlighted state or technical drawing. Shared page light/dark modes, labels, URLs and global navigation stay intact. The register uses system Georgia and existing body fallbacks; it adds no remote assets.
- The scanner is deterministic and synthetic. Running reports 2 of 3 records flagged, applying sample corrections reports 0 of 3, and reset returns to an unscanned state. It never sends a product catalog to a server. Use the existing design skills for hierarchy, functional motion and before/after browser captures.

# Vértice Draft

## Ownership
Keep worksheet changes inside this directory, its route wrappers and CAD tests.
Avoid edits to site-wide build hooks or shared UI.
Keep one branch and draft PR. No merge or deploy without authorization.

## Read by task
- EN route src/pages/tools/cad/index.astro imports Sheet.astro.
- PT route src/pages/pt/tools/cad.astro uses the same component.
- Worksheet controls, staged values and history live in worksheet.mjs.
- Validation lives in sheet.mjs. See geometry.mjs for snap points and hit tests.
- document.mjs owns immutable edits and history. menus.mjs owns dialogs.
- io.mjs handles JSON, local recovery and SVG. public/tools/cad/sw.js caches the app shell.
- scene.mjs builds shared paths in mm. Update both outputs together.
- viewport.mjs maps mm to CSS pixels and owns gestures.
- pdf.mjs converts mm to PDF points once.
- plate.astro, editor.mjs and model.mjs retain the original plate exercise.

## Contracts
- Coordinates are absolute mm from lower left, Y up.
- Version 3 items carry kind, ordered values v and style.
- specs gives field order. a,b are the second point for segments.
- Rectangles and slots use lower left, width, height.
- Circles use center and diameter. Notes use Latin-1 text.
- A polyline adds one connected line segment per confirmation.
- Attached measurements derive from each item. Independent witness points
  detach conservatively after edits. The origin offset changes only sheet placement.
- Never persist camera coordinates or compute measurements from SVG.
- Validate imports before changing history. Never execute imported text.
- Taps stage inputs. Add commits. Pinch suppresses taps until all lift.
- Snap radius is 16 CSS pixels. Keep it independent of zoom.
- No uploads, remote dependencies or analytics for drawings.

## Checks from repo root
- npm ci && npm run build && npm run preview
- In another terminal run node --test tests/{draft,sheet,edit}.test.mjs
- npx playwright test tests/{draft,sheet,workflow}.spec.mjs --workers=1
- Optionally set CHROMIUM to a local Chromium executable.
- python tests/check-sheet.py test-results/*/*.pdf requires PyMuPDF.
- Check A4 dimensions and the 100 mm bar within 0.01 pt.
- Verify physical paper separately with Actual size at 100%.
- Report emulation separately from Galaxy A11 hardware evidence.

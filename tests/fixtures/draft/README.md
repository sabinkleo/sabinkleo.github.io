# Synthetic stepped bracket

Open Suporte.json in Vértice Draft. The three first-angle views are drawn independently. The front bore moved from (49,169) to (52,171) mm and its linked diameter changed from 20 to 19.95 mm. Horizontal and vertical two-point measurements are independent. Recheck detached witness points after an edit. Keep a downloaded JSON copy outside browser storage.

Print Suporte.pdf on A4 at Actual size / 100%. Disable Fit. The measured bar must be 100 mm on paper. The software test checks 283.465 ± 0.01 PDF points. Physical printer scaling requires a separate measurement.

## Geometry exchange

Files → DXF exports ASCII AC1015, $INSUNITS=4 (mm). Coordinates are in model space before sheet translation. LINE for segments, open LWPOLYLINE per chain segment, closed LWPOLYLINE for rectangles, CIRCLE for circles and full sweeps, ARC for counterclockwise partial arcs. Layers have numbered ASCII names and preserve lock and visibility. All layers are written. No title block, dimensions, notes or special line patterns. The export dialog reports omissions. Use PDF/SVG for annotation and JSON for editing. Slots export as tangent lines and semicircles. Four-hole plates export as a closed outline and four circles.

Open accepts ASCII DXF model-space LINE, CIRCLE, ARC and straight zero-width LWPOLYLINE. Import converts in, ft, mm, cm or m to mm and asks for missing units. Check the bounds, entity counts and omissions before replacing the drawing. Imported segments share one layer and do not carry driving values.

## Precision worksheet

Continue feat/draft-trim-offset because its 14af756 commit already stages line trims and signed offsets on top of main d949b9d. Both languages use the same worksheet. Select an edge, then Actions. Trim marks the portion to remove. An unbounded deletion has its own confirmation. Join offsets consecutive connected polyline segments with mitered corners. For hole patterns, choose the source holes before Repeat Δ (copies after the original) or Hole grid (counts include the original).

The 4-hole plate is one v3 item with ordered values X, Y, width, height, diameter, horizontal margin and vertical margin in mm. Margins locate centers from the nearest edges. Highlighted fields drive the model. Drawing dimensions are references. JSON retains the relationships. PDF placement is independent of DXF coordinates. Check larger parts with Fit before printing, as A4 remains 1:1.

## Reproduction

Run from the site root with Node, Chromium, PyMuPDF and ezdxf available. Set CHROMIUM to a local Chromium executable if necessary.

    export ASTRO_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1
    npm ci --no-audit --no-fund
    npm run build
    npm run preview

In another terminal with the preview running on 127.0.0.1 port 4321:

    node --test tests/{draft,sheet,edit,precision}.test.mjs
    npx playwright test tests/{draft,sheet,workflow,senai,cad-cache,precision}.spec.mjs --workers=1
    python tests/check-sheet.py test-results/*/*.pdf
    python tests/check-plate.py test-results/*/Plate-120x75.dxf
    node tests/draft-journey.mjs
    python tests/check-bracket.py test-results/*/Suporte.dxf

The cache test uses a loopback proxy to simulate successive versioned assets and a failed refresh. The two browser restart tests use the actual Astro preview. The keypad test reduces viewport height to 340 CSS pixels and checks that both buttons remain reachable during focus. It does not operate an Android keyboard.

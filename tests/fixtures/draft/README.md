# Synthetic stepped bracket

Open Suporte.json in Vértice Draft. The three first-angle views are drawn independently. The front bore moved from (49,169) to (52,171) mm and its linked diameter changed from 20 to 19.95 mm. Horizontal and vertical two-point measurements are independent. Recheck detached witness points after an edit. Keep a downloaded JSON copy outside browser storage.

Print Suporte.pdf on A4 at Actual size / 100%. Disable Fit. The measured bar must be 100 mm on paper. The software test checks 283.465 ± 0.01 PDF points. Physical printer scaling requires a separate measurement.

## Geometry exchange

Files → DXF exports ASCII AC1015, $INSUNITS=4 (mm). Coordinates are in model space before sheet translation. LINE for segments, open LWPOLYLINE per chain segment, closed LWPOLYLINE for rectangles, CIRCLE for circles and full sweeps, ARC for counterclockwise partial arcs. Layers have numbered ASCII names and preserve lock and visibility. All layers are written. No title block, dimensions, notes, slots or special line patterns. The export dialog reports omissions. Use PDF/SVG for annotation and JSON for editing. No DXF import.

## Reproduction

Run from the site root with Node, Chromium, PyMuPDF and ezdxf available. Set CHROMIUM to a local Chromium executable if necessary.

    export ASTRO_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1
    npm ci --no-audit --no-fund
    npm run build
    npm run preview

In another terminal with the preview running on 127.0.0.1 port 4321:

    node --test tests/{draft,sheet,edit}.test.mjs
    npx playwright test tests/{draft,sheet,workflow,senai,cad-cache}.spec.mjs --workers=1
    python tests/check-sheet.py test-results/*/*.pdf
    python tests/check-bracket.py test-results/*/Suporte.dxf

The cache test uses a loopback proxy to simulate successive versioned assets and a failed refresh. The two browser restart tests use the actual Astro preview. The keypad test reduces viewport height to 340 CSS pixels and checks that both buttons remain reachable during focus. It does not operate an Android keyboard.

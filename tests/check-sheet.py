"""Verify the exported MediaBox and calibration segment in default PDF points."""
import sys
import fitz

# A cada volta, name recebe o próximo item de sys.argv[1:]. O bloco recuado usa esse valor.
for name in sys.argv[1:]:
    document = fitz.open(name)
    assert len(document) == 1
    page = document[0]
    width, height = (297, 210) if 'Landscape' in name else (210, 297)
    scale = 72 / 25.4
    assert abs(page.rect.width - width * scale) < 0.01
    assert abs(page.rect.height - height * scale) < 0.01
    start = fitz.Point(13 * scale, (height - 14) * scale)
    end = fitz.Point(113 * scale, start.y)
    bars = [b.x - a.x for path in page.get_drawings()
            for op, *coords in path['items'] if op == 'l'
            for a, b in [coords] if abs(a - start) < .01 and abs(b - end) < .01]
    assert len(bars) == 1 and abs(bars[0] - 283.465) < .01
    print(name, page.rect, 'bar pt', bars[0])

"""Check downloads from the offline mobile workflow, independently of Draft."""
import sys
from pathlib import Path
import fitz
import ezdxf
from ezdxf import bbox

path = Path(sys.argv[1])
drawing = ezdxf.readfile(path)
assert drawing.header["$INSUNITS"] == 4 and drawing.header["$MEASUREMENT"] == 1
audit = drawing.audit()
# O teste exige que not audit.errors and (not audit.fixes) seja verdadeiro. Que valor faria essa verificação falhar?
assert not audit.errors and not audit.fixes
model = drawing.modelspace()
assert len(model) == 5
outline = model.query("LWPOLYLINE").first
assert outline.closed
assert list(outline.get_points("xy")) == [(0, 0), (120, 0), (120, 75), (0, 75)]
bounds = bbox.extents(model)
assert tuple(bounds.extmin) == (0, 0, 0) and tuple(bounds.extmax) == (120, 75, 0)
holes = [(tuple(c.dxf.center), c.dxf.radius) for c in model.query("CIRCLE")]
assert holes == [((x, y, 0), 6) for y in (15, 60) for x in (15, 105)]
print("DXF mm", bounds, holes)
pdf = fitz.open(path.with_suffix(".pdf"))
assert len(pdf) == 1
page = pdf[0]
scale = 72 / 25.4
assert abs(page.rect.width-210*scale)<.01 and abs(page.rect.height-297*scale)<.01
assert not page.get_images()
box = page.rect + (10*scale, 10*scale, -10*scale, -10*scale)
spans = [s for b in page.get_text("dict")["blocks"] for l in b["lines"] for s in l["spans"]]
# Para montar labels, siga o for até s e só então leia a expressão à esquerda.
labels = [s["text"] for s in spans]
assert all(t in labels for t in ("120","75","4 × Ø12")) and labels.count("15")==2
for i, s in enumerate(spans):
    r = fitz.Rect(s["bbox"])
    assert box.contains(r) and s["size"] >= 8
    assert not any(r.intersects(fitz.Rect(t["bbox"])) for t in spans[:i])
bars = [b.x-a.x for p in page.get_drawings() for op,*coords in p["items"] if op=="l"
        for a,b in [coords] if abs(a.x-13*scale)<.01 and abs(a.y-283*scale)<.01 and abs(b.y-a.y)<.01]
assert len(bars)==1 and abs(bars[0]-283.465)<.01
print("A4",page.rect,"bar pt",bars[0],labels)

"""Verify the independent DXF round-trip read and physical PDF dimensions."""
import math
import sys
from pathlib import Path
import ezdxf
from ezdxf import bbox
import fitz

folder = Path(sys.argv[1]).parent
drawing = ezdxf.readfile(folder / "Suporte.dxf")
# O teste exige que drawing.units == 4 seja verdadeiro. Que valor faria essa verificação falhar?
assert drawing.units == 4
audit = drawing.audit()
assert not audit.errors and not audit.fixes
model = drawing.modelspace()
assert len(model.query("CIRCLE")) == len(model.query("ARC")) == 1
hole = model.query("CIRCLE").first.dxf
assert tuple(hole.center) == (52, 171, 0)
assert math.isclose(2 * hole.radius, 19.95, abs_tol=1e-9)
arc = model.query("ARC").first.dxf
assert tuple(arc.center) == (60, 197, 0)
assert (arc.radius, arc.start_angle, arc.end_angle) == (20, 0, 180)
assert len(model.query("LINE")) == 18
assert len(model.query("LWPOLYLINE")) == 2
assert all(p.closed for p in model.query("LWPOLYLINE"))
assert drawing.layers.has_entry("L2_Vistas")
bounds = bbox.extents(model)
assert tuple(bounds.extmin) == (32, 82, 0) and tuple(bounds.extmax) == (176, 217, 0)
print("DXF mm, hole (52,171) Ø19.95, arc (60,197) R20 0–180, bounds", bounds)
pdf = fitz.open(folder / "Suporte.pdf")
page = pdf[0]
text = page.get_text()
assert "Ø19,95" in text and "REV B" in text and "DETACHED" not in text
front, left, top = [page.search_for(t)[0] for t in ("FRONTAL","ESQUERDA","SUPERIOR")]
assert left.x0 > front.x0 and abs(front.y0-left.y0)<.1 and top.y0 > front.y0
assert len({p['dashes'] for p in page.get_drawings()}) >= 3
scale=72/25.4
center=fitz.Point(52*scale,126*scale)
assert any(abs((p['rect'].tl+p['rect'].br)/2-center)<.01 and
           abs(p['rect'].width-19.95*scale)<.01 and abs(p['rect'].height-19.95*scale)<.01
           for p in page.get_drawings())
print("PDF title, three views, stroke patterns and physical bore passed")

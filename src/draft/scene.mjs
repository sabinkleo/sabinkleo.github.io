// Constructs shared drafting primitives for sheet and print.
// Each path is a list of move, line and cubic coordinates in mm.
// Consumed by the SVG viewport and PDF writer.
import { plateParts } from "./plate.mjs";
import { turn, arcPath } from "./geometry.mjs";
import { page } from "./sheet.mjs";
export function scene(doc, pt, geometryOnly = false) {
  // out começa sem itens. Procure um push para descobrir como a lista cresce.
  const out = [];
  let style = "solid";
  let id = -1,
    transform = (point) => point;
  const path = (...points) =>
    out.push({
      id,
      points: points.map((p) => {
        const q = [];
        for (let i = 0; i < p.length; i += 2)
          q.push(...transform([p[i], p[i + 1]]));
        return q;
      }),
      style,
    });
  const line = (x, y, a, b) => path([x, y], [a, b]);
  // Ao chamar rect, o primeiro argumento chega como x. Siga esse nome até a próxima operação.
  function rect(x, y, w, h) {
    path([x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]);
  }
  function label(x, y, t, size = 3) {
    [x, y] = transform([x, y]);
    out.push({ id, x, y, t, size });
  }
  function slot(x, y, w, h) {
    const r = Math.min(w, h) / 2,
      k = 0.55228474983 * r,
      X = x + w,
      Y = y + h;
    path(
      [x + r, y],
      [X - r, y],
      [X - r + k, y, X, y + r - k, X, y + r],
      [X, Y - r],
      [X, Y - r + k, X - r + k, Y, X - r, Y],
      [x + r, Y],
      [x + r - k, Y, x, Y - r + k, x, Y - r],
      [x, y + r],
      [x, y + r - k, x + r - k, y, x + r, y],
    );
  }
  const [W, H] = page(doc),
    m = doc.margin;
  if (!geometryOnly) {
    rect(m, m, W - 2 * m, H - 2 * m);
    line(m, m + 17, W - m, m + 17);
    label(m + 3, m + 10, doc.title || "Vértice Draft", 3.6);
    label(W - m - 33, m + 4, "A4   1:1   mm");
    style = "bar";
    line(m + 3, m + 4, m + 103, m + 4);
    style = "solid";
    for (const a of [m + 3, m + 103]) line(a, m + 2, a, m + 6);
    label(m + 105, m + 3, "100 mm");
  }
  const fmt = (n) =>
    String(+Math.abs(n).toFixed(6)).replace(".", pt ? "," : ".");
  const diameters = new Map();
  for (const [index, item] of doc.items.entries()) {
    const {
      kind,
      style: s,
      layer,
      angle = 0,
      v: [x, y, a, b],
      measure,
      detached,
    } = item;
    if (!doc.layers[layer].visible) continue;
    id = index;
    transform = (p) => {
      const q = angle ? turn(p, [x, y], angle) : p;
      return [q[0] + doc.origin[0], q[1] + doc.origin[1]];
    };
    if (detached) {
      label(x, y, pt ? "SEM VÍNCULO" : "DETACHED");
      continue;
    }
    style = s;
    switch (kind) {
      case "plate": {
        const [, , w, h, d, mx, my] = item.v;
        rect(x, y, w, h);
        const r = d / 2;
        for (const {
          v: [cx, cy],
        } of plateParts(item).slice(1)) {
          style = s;
          slot(cx - r, cy - r, d, d);
          style = "center";
          line(cx - r - 2, cy, cx + r + 2, cy);
          line(cx, cy - r - 2, cx, cy + r + 2);
        }
        style = "dim";
        function dimension(vertical, base, span, start, offset) {
          const at = (u, v) => (vertical ? [v, u] : [u, v]);
          const l = start + offset;
          line(...at(base, l), ...at(base + span, l));
          for (const k of [base, base + span]) {
            line(...at(k, start), ...at(k, l + Math.sign(offset) * 2));
            line(...at(k - 1, l - 1), ...at(k + 1, l + 1));
          }
          const text = fmt(span);
          label(
            ...at(
              base + span / 2 - (vertical ? 1 : text.length * 0.95),
              l + (vertical ? 1.5 : 1.7),
            ),
            text,
            3.6,
          );
        }
        dimension(false, x, w, y, -10);
        dimension(true, y, h, x, -11);
        dimension(false, x, mx, y + h, 9);
        dimension(true, y, my, x + w, 9);
        const cx = x + mx,
          cy = y + h - my;
        line(cx, cy, cx, y + h);
        line(x + w - mx, y + my, x + w, y + my);
        const tx = x + w / 2,
          ty = y + h / 2;
        const len = Math.hypot(tx - cx, ty - cy);
        line(cx + ((tx - cx) * r) / len, cy + ((ty - cy) * r) / len, tx, ty);
        line(tx, ty, tx + 17, ty);
        label(tx + 1, ty + 1.8, "4 × Ø" + fmt(d), 3.6);
        break;
      }
      case "arc":
        path(...arcPath(item.v));
        if (measure) label(x, y, "R" + fmt(a));
        break;
      case "rect":
        rect(x, y, a, b);
        break;
      case "circle":
      case "diameter":
        slot(x - a / 2, y - a / 2, a, a);
        if (kind === "diameter" || measure) {
          style = "dim";
          const key = x + "," + y;
          const outer = diameters.get(key) || 0;
          const side = outer ? -1 : 1;
          diameters.set(key, Math.max(outer, a));
          const u = x + Math.max(a, outer) * 0.58,
            v = y + side * Math.max(a, outer) * 0.46;
          line(x, y, u, v);
          line(u, v, u + 12, v);
          label(u + 1, v + 1, "Ø" + fmt(a));
        }
        break;
      case "slot":
        slot(x, y, a, b);
        break;
      case "note":
        label(x, y, a, 3.5);
        break;
      case "horizontal":
      case "vertical": {
        style = "dim";
        const vert = kind === "vertical";
        const d = vert ? x - 8 : y - 8,
          lo = vert ? y : x,
          hi = vert ? b : a;
        const xy = (u, v) => (vert ? [v, u] : [u, v]);
        for (const [u, v] of [
          [lo, vert ? x : y],
          [hi, vert ? a : b],
        ]) {
          line(...xy(u, v), ...xy(u, d - 2));
          line(...xy(u - 1, d - 1), ...xy(u + 1, d + 1));
        }
        line(...xy(lo, d), ...xy(hi, d));
        label(...xy((lo + hi) / 2 - 2, d + 1), fmt(hi - lo));
        break;
      }
      default:
        line(x, y, a, b);
    }
    if (measure && ["rect", "slot", "line", "chain"].includes(kind)) {
      style = "dim";
      const box = kind === "rect" || kind === "slot";
      const span = box ? a : Math.hypot(a - x, b - y);
      const dx = box ? 1 : (a - x) / span,
        dy = box ? 0 : (b - y) / span;
      function distance(ux, uy, length, side) {
        const at = (u, v) => [
          x + ux * u - uy * v * side,
          y + uy * u + ux * v * side,
        ];
        line(...at(0, 7), ...at(length, 7));
        for (const end of [0, length]) {
          line(...at(end, 1), ...at(end, 9));
          line(...at(end - 1, 6), ...at(end + 1, 8));
        }
        label(...at(length / 2 - 2, side === 1 ? 8.5 : 5.5), fmt(length));
      }
      distance(dx, dy, span, -1);
      if (box) distance(0, 1, b, 1);
    }
  }
  return out;
}
export const dash = { hidden: "3 1.5", center: "7 1 1 1" };

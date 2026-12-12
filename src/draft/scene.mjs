// Constructs shared drafting primitives for sheet and print.
// Each path is a list of move, line and cubic coordinates in mm.
// Consumed by the SVG viewport and PDF writer.
import { page } from "./sheet.mjs";
export function scene(doc, pt) {
  const out = [];
  let style = "solid";
  const path = (...points) => out.push({ points, style });
  const line = (x, y, a, b) => path([x, y], [a, b]);
  function rect(x, y, w, h) {
    path([x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]);
  }
  function label(x, y, t, size = 3) {
    out.push({ x, y, t, size });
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
  rect(m, m, W - 2 * m, H - 2 * m);
  line(m, m + 17, W - m, m + 17);
  label(m + 3, m + 10, doc.title || "Vértice Draft", 3.6);
  label(W - m - 33, m + 4, "A4   1:1   mm");
  style = "bar";
  line(m + 3, m + 4, m + 103, m + 4);
  style = "solid";
  for (const a of [m + 3, m + 103]) line(a, m + 2, a, m + 6);
  label(m + 105, m + 3, "100 mm");
  const fmt = (n) =>
    String(+Math.abs(n).toFixed(6)).replace(".", pt ? "," : ".");
  const diameters = new Map();
  for (const {
    kind,
    style: s,
    v: [x, y, a, b],
  } of doc.items) {
    style = s;
    switch (kind) {
      case "rect":
        rect(x, y, a, b);
        break;
      case "circle":
      case "diameter":
        slot(x - a / 2, y - a / 2, a, a);
        if (kind === "diameter") {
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
  }
  return out;
}
export const dash = { hidden: "3 1.5", center: "7 1 1 1" };

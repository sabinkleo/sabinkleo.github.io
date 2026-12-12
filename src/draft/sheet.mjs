// Owns worksheet schema, numeric boundary and snap candidates.
// Coordinates in millimeters, origin at bottom left.
// Used by worksheet controls and both output renderers.
import { valid } from "./model.mjs";
export const specs = {
  rect: "xywh",
  circle: "xyd",
  line: "xyab",
  chain: "xyab",
  slot: "xywh",
  note: "xyt",
  horizontal: "xyab",
  vertical: "xyab",
  diameter: "xyd",
};
export const blank = () => ({
  version: 2,
  landscape: false,
  margin: 10,
  title: "",
  items: [],
});
export const page = (d) => (d.landscape ? [297, 210] : [210, 297]);
function check(ok) {
  if (!ok) throw Error("Invalid drawing");
}
export function numberMm(s) {
  check(/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s.trim()));
  const n = Number(s.replace(",", "."));
  check(Math.abs(n) <= 100000);
  return n;
}
const text = (t) =>
  typeof t === "string" && /^[ -~\u00a0-\u00ff]{0,60}$/.test(t);
export function parseDraft(d) {
  if (d.version === 1 && valid(d)) {
    const { x, y, w, h } = d.plate;
    const items = [{ kind: "rect", v: [x, y, w, h], style: "solid" }];
    if (d.hole)
      items.push({
        kind: "circle",
        style: "solid",
        v: [d.hole.x, d.hole.y, d.hole.d],
      });
    d = { ...blank(), items };
  }
  check(
    d.version === 2 &&
      typeof d.landscape === "boolean" &&
      text(d.title) &&
      Number.isFinite(d.margin) &&
      d.margin >= 0 &&
      d.margin <= 30 &&
      Array.isArray(d.items) &&
      d.items.length <= 10000,
  );
  for (const { kind, v, style } of d.items) {
    check(
      typeof kind === "string" &&
        Object.hasOwn(specs, kind) &&
        Array.isArray(v) &&
        v.length === specs[kind].length &&
        ["solid", "hidden", "center"].includes(style),
    );
    v.forEach((n, i) => {
      const key = specs[kind][i];
      check(
        key === "t"
          ? text(n) && n.trim()
          : Number.isFinite(n) &&
              Math.abs(n) <= 100000 &&
              (!"whd".includes(key) || n > 0),
      );
    });
    if (specs[kind] === "xyab") check(v[0] !== v[2] || v[1] !== v[3]);
  }
  return d;
}
export function nearest(items, p, z) {
  let best = 16,
    result;
  for (const {
    kind,
    v: [x, y, a, b],
  } of items) {
    let pts = [[x, y]];
    if (kind === "rect" || kind === "slot")
      pts.push([x + a / 2, y + b / 2], [x + a, y + b], [x + a, y], [x, y + b]);
    if (kind === "line" || kind === "chain")
      pts.push([a, b], [(x + a) / 2, (y + b) / 2]);
    if (kind === "circle" || kind === "diameter")
      pts.push([x + a / 2, y], [x - a / 2, y], [x, y + a / 2], [x, y - a / 2]);
    for (const q of pts) {
      const distance = z * Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (distance < best) {
        best = distance;
        result = q;
      }
    }
  }
  return result;
}

// Owns worksheet schema, numeric boundary and snap candidates.
// Coordinates in millimeters, origin at bottom left.
// Used by worksheet controls and both output renderers.
import { anchors } from "./geometry.mjs";
import { validatePlate } from "./plate.mjs";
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
  arc: "xyrsu",
  plate: "xywhdij",
};
export const blank = () => ({
  version: 3,
  layers: [{ name: "01", visible: true, locked: false }],
  origin: [0, 0],
  landscape: false,
  margin: 10,
  title: "",
  items: [],
});
export const page = (d) => (d.landscape ? [297, 210] : [210, 297]);
// Ao chamar check, o primeiro argumento chega como ok. Siga esse nome até a próxima operação.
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
    d = { ...blank(), items, origin: [35 - x, 55 - y] };
  }
  if (d.version === 2) d = { ...blank(), ...d, version: 3 };
  check(
    Array.isArray(d.layers) &&
      d.layers.length > 0 &&
      d.layers.length <= 48 &&
      d.layers.every(
        (l) =>
          text(l.name) &&
          l.name.trim() &&
          typeof l.visible === "boolean" &&
          typeof l.locked === "boolean",
      ),
  );
  check(
    Array.isArray(d.origin) &&
      d.origin.length === 2 &&
      d.origin.every((n) => Number.isFinite(n) && Math.abs(n) <= 100000),
  );
  check(
    d.version === 3 &&
      typeof d.landscape === "boolean" &&
      text(d.title) &&
      Number.isFinite(d.margin) &&
      d.margin >= 0 &&
      d.margin <= 30 &&
      Array.isArray(d.items) &&
      d.items.length <= 10000,
  );
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma items.
  const items = d.items.map(
    ({
      kind,
      v,
      style,
      layer = 0,
      angle = 0,
      measure = false,
      detached = false,
    }) => {
      check(
        Number.isInteger(layer) &&
          !!d.layers[layer] &&
          Number.isFinite(angle) &&
          Math.abs(angle) <= 360 &&
          (!angle || kind === "rect" || kind === "slot") &&
          typeof measure === "boolean" &&
          typeof detached === "boolean",
      );
      check(
        typeof kind === "string" &&
          Object.hasOwn(specs, kind) &&
          Array.isArray(v) &&
          v.length === specs[kind].length &&
          ["solid", "hidden", "center"].includes(style),
      );
      if (kind === "plate") validatePlate(v);
      v.forEach((n, i) => {
        const key = specs[kind][i];
        check(
          key === "t"
            ? text(n) && n.trim()
            : Number.isFinite(n) &&
                Math.abs(n) <= 100000 &&
                (!"whdr".includes(key) || n > 0),
        );
      });
      if (specs[kind] === "xyab") check(v[0] !== v[2] || v[1] !== v[3]);

      if (kind === "arc") check(v[4] > 0 && v[4] <= 360);
      return { kind, v, style, layer, angle, measure, detached };
    },
  );
  return {
    version: 3,
    origin: d.origin,
    title: d.title,
    margin: d.margin,
    landscape: d.landscape,
    items,
    layers: d.layers.map(({ name, locked, visible }) => ({
      name,
      locked,
      visible,
    })),
  };
}
export function nearest(items, p, z) {
  let best = 16,
    result;
  for (const item of items)
    for (const q of anchors(item)) {
      const distance = z * Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (distance < best) {
        best = distance;
        result = q;
      }
    }
  return result;
}

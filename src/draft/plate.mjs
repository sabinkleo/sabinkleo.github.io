// export torna a função disponível a outros módulos. A chamada é que executa o corpo entre chaves.
// A plate is one editable v3 item. Derived geometry never enters history.
// v = [lower left X, Y, width, height, hole diameter, margin X, margin Y].
export function validatePlate([x, y, w, h, d, mx, my]) {
  if (!(w > 0 && h > 0 && d > 0)) throw Error("size");
  if (mx <= d / 2 || my <= d / 2) throw Error("edge");
  if (2 * mx >= w || 2 * my >= h) throw Error("invert");
  if (w - 2 * mx <= d || h - 2 * my <= d) throw Error("adjacent");
}
export function plateParts(item) {
  const [x, y, w, h, d, mx, my] = item.v;
  const parts = [{ ...item, kind: "rect", measure: false, v: [x, y, w, h] }];
  for (const cy of [y + my, y + h - my])
    for (const cx of [x + mx, x + w - mx]) {
      parts.push({ ...item, kind: "circle", measure: false, v: [cx, cy, d] });
    }
  return parts;
}
export function expand(item) {
  return item.kind === "plate" ? plateParts(item) : [item];
}
export function plateError(code, tr) {
  return {
    size: tr(
      "Width, height and Ø must be positive",
      "Largura, altura e Ø devem ser positivos",
    ),
    edge: tr(
      "Each margin must exceed the hole radius",
      "Cada margem deve superar o raio",
    ),
    invert: tr(
      "Margins cross · use less than half the side",
      "Margens cruzadas · use menos da metade do lado",
    ),
    adjacent: tr(
      "Holes touch or overlap · reduce Ø or margins",
      "Furos em contato · reduza Ø ou margens",
    ),
  }[code];
}

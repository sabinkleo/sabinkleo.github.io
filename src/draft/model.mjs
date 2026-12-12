export function center({ x, y, w, h }) {
  return { x: x + w / 2, y: y + h / 2 };
}
export function snap(p, plate, zoom) {
  const c = center(plate);
  return Math.hypot(p.x - c.x, p.y - c.y) * zoom <= 20 ? c : p;
}
export function valid({ plate: p, hole: h, version }) {
  const coord = (n) => Number.isFinite(n) && Math.abs(n) <= 100000;
  const size = (n) => coord(n) && n >= 0.01;
  return (
    version === 1 &&
    !!p &&
    coord(p.x) &&
    coord(p.y) &&
    size(p.w) &&
    size(p.h) &&
    (h === null || (!!h && coord(h.x) && coord(h.y) && size(h.d)))
  );
}

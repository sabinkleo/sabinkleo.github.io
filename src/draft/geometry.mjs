// Geometry in model space, independent of the camera.
// Angles run counterclockwise from +X, distances are millimeters.
// Shared by snaps, editing, hit testing and vector output.
export function turn([x, y], [a, b], degrees) {
  const angle = (degrees * Math.PI) / 180;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return [a + (x - a) * c - (y - b) * s, b + (y - b) * c + (x - a) * s].map(
    (n) => +n.toFixed(12),
  );
}
export function arcPath([x, y, r, start, sweep]) {
  const center = [x, y],
    n = Math.ceil(sweep / 90),
    delta = sweep / n;
  const k = ((4 * r) / 3) * Math.tan((delta * Math.PI) / 720);
  const at = (a, t = 0) => turn([x + r, y + t], center, a);
  const path = [at(start)];
  for (let i = 0; i < n; i++) {
    const a = start + i * delta,
      b = a + delta;
    path.push([...at(a, k), ...at(b, -k), ...at(b)]);
  }
  return path;
}
export function anchors({ kind, v: [x, y, a, b, c], angle = 0 }) {
  const p = [x, y];
  switch (kind) {
    case "rect":
    case "slot":
      return [
        [x + a / 2, y + b / 2],
        [x + a / 2, y],
        [x + a, y + b / 2],
        [x + a / 2, y + b],
        [x, y + b / 2],
        ...(kind === "rect" ? [p, [x + a, y], [x + a, y + b], [x, y + b]] : []),
      ].map((q) => turn(q, p, angle));
    case "arc":
      return [p, ...[b, b + c / 2, b + c].map((t) => turn([x + a, y], p, t))];
    case "line":
    case "chain":
      return [p, [a, b], [(x + a) / 2, (y + b) / 2]];
    case "circle":
    case "diameter":
      return [
        p,
        [x + a / 2, y],
        [x - a / 2, y],
        [x, y + a / 2],
        [x, y - a / 2],
      ];
    default:
      return [p];
  }
}
export function hit(items, point, z) {
  let best = 15 / z,
    chosen = -1;
  items.forEach((item, i) => {
    if (!item) return;
    const {
      kind,
      v: [x, y, a, b, c],
      angle = 0,
    } = item;
    const [u, v] = turn(point, [x, y], -angle);
    let distance;
    if (kind === "circle" || kind === "diameter")
      distance = Math.abs(Math.hypot(u - x, v - y) - a / 2);
    else if (kind === "rect" || kind === "slot") {
      const r = kind === "slot" ? Math.min(a, b) / 2 : 0;
      const dx = Math.abs(u - x - a / 2) - a / 2 + r,
        dy = Math.abs(v - y - b / 2) - b / 2 + r;
      distance = Math.abs(
        Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
          Math.min(0, Math.max(dx, dy)) -
          r,
      );
    } else if (kind === "arc") {
      const deg =
        ((((Math.atan2(v - y, u - x) * 180) / Math.PI - b) % 360) + 360) % 360;
      distance = deg <= c ? Math.abs(Math.hypot(u - x, v - y) - a) : Infinity;
    } else if (kind === "note")
      distance = Math.hypot(
        u - Math.max(x, Math.min(x + a.length * 2, u)),
        v - y,
      );
    else {
      const t = Math.max(
        0,
        Math.min(
          1,
          ((u - x) * (a - x) + (v - y) * (b - y)) /
            ((a - x) ** 2 + (b - y) ** 2),
        ),
      );
      distance = Math.hypot(u - x - t * (a - x), v - y - t * (b - y));
    }
    if (distance <= best) {
      best = distance;
      chosen = i;
    }
  });
  return chosen;
}

// Finite boundaries only. Parameters below are distances along the target in mm.
const eps = 1e-9;
function edges(item) {
  if (["line", "chain"].includes(item.kind)) return [item.v];
  if (item.kind !== "rect") return [];
  const corners = anchors(item).slice(5);
  return corners.map((p, i) => [...p, ...corners[(i + 1) % 4]]);
}
export function trimSegment(target, boundaries, point, tolerance = 0) {
  if (target.kind !== "line") throw Error("target");
  const [x, y, a, b] = target.v,
    length = Math.hypot(a - x, b - y);
  const dx = (a - x) / length,
    dy = (b - y) / length;
  const along = (u, v) => (u - x) * dx + (v - y) * dy;
  const side = (u, v) => (v - y) * dx - (u - x) * dy;
  const where = along(...point);
  if (where < 0 || where > length) throw Error("target");
  const cuts = [];
  for (const item of boundaries) {
    if (item === target) continue;
    for (const [u, v, r, s] of edges(item)) {
      const h = side(u, v),
        k = side(r, s),
        first = along(u, v),
        last = along(r, s);
      if (Math.abs(h) <= eps && Math.abs(k) <= eps) {
        if (
          Math.min(length, Math.max(first, last)) -
            Math.max(0, Math.min(first, last)) >
          eps
        )
          throw Error("overlap");
        continue;
      }
      if ((h > eps && k > eps) || (h < -eps && k < -eps)) continue;
      const t = first + (last - first) * Math.max(0, Math.min(1, h / (h - k)));
      if (t > eps && t < length - eps) cuts.push(t);
    }
  }
  if (!cuts.length) throw Error("crossing");
  let left = 0,
    right = length;
  for (const cut of cuts) {
    if (Math.abs(cut - where) <= Math.max(tolerance, eps)) throw Error("near");
    if (cut < where) left = Math.max(left, cut);
    else right = Math.min(right, cut);
  }
  const at = (t) =>
    t === 0 ? [x, y] : t === length ? [a, b] : [x + t * dx, y + t * dy];
  const kept = [];
  if (left > 0) kept.push([x, y, ...at(left)]);
  if (right < length) kept.push([...at(right), a, b]);
  return { kept, removed: [...at(left), ...at(right)] };
}
export function offsetItem(item, d, [u, v]) {
  if (!Number.isFinite(d) || d <= 0) throw Error("distance");
  const [x, y, a, b] = item.v;
  const copy = { ...item, measure: false };
  if (item.kind === "rect" && !(item.angle % 90)) {
    const [px, py] = turn([u, v], [x, y], -(item.angle || 0));
    const gap = Math.min(px - x, py - y, x + a - px, y + b - py);
    if (Math.abs(gap) <= eps) throw Error("side");
    const delta = gap > 0 ? d : -d;
    if (2 * delta >= Math.min(a, b)) throw Error("collapse");
    return {
      ...copy,
      v: [
        ...turn([x + delta, y + delta], [x, y], item.angle || 0),
        a - 2 * delta,
        b - 2 * delta,
      ],
    };
  }
  if (!["line", "chain"].includes(item.kind)) throw Error("target");
  const length = Math.hypot(a - x, b - y),
    nx = (y - b) / length,
    ny = (a - x) / length;
  const side = (u - x) * nx + (v - y) * ny;
  if (Math.abs(side) <= eps) throw Error("side");
  const shift = Math.sign(side) * d;
  return {
    ...copy,
    v: [x + nx * shift, y + ny * shift, a + nx * shift, b + ny * shift],
  };
}

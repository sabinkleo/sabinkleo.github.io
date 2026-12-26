// Finite analytic intersections. Parameters measure distance along a curve in mm.
// The same primitives drive trimming and object snaps, independent of zoom.
import { expand } from "./plate.mjs";
import { anchors, turn } from "./geometry.mjs";
const eps = 1e-8,
  rad = Math.PI / 180;
const sub = ([x, y], [a, b]) => [x - a, y - b];
const dot = ([x, y], [a, b]) => x * a + y * b;
const add = ([x, y], [a, b], t) => [x + a * t, y + b * t];
const norm = (p) => Math.hypot(...p);
const mod = (a, n) => ((a % n) + n) % n;
const normal = ([x, y]) => [-y, x];
const clean = (p) => p.map((n) => +n.toFixed(11));

// Ao chamar segment, o primeiro argumento chega como p. Siga esse nome até a próxima operação.
function segment(p, q) {
  const length = norm(sub(q, p)),
    dir = sub(q, p).map((n) => n / length);
  return {
    p,
    dir,
    length,
    at: (t) => (t === 0 ? p : t === length ? q : clean(add(p, dir, t))),
    param: (v) => dot(sub(v, p), dir),
    inside: (t) => t >= -eps && t <= length + eps,
    near: (v, d) =>
      Math.abs(dot(sub(v, p), normal(dir))) <= d &&
      dot(sub(v, p), dir) >= -d &&
      dot(sub(v, p), dir) <= length + d,
  };
}
function curve({ kind, v: [x, y, a, start = 0, sweep = 360] }) {
  const p = [x, y],
    r = kind === "arc" ? a : a / 2,
    length = sweep * rad * r;
  return {
    p,
    r,
    length,
    start,
    closed: sweep === 360,
    at: (t) => turn([x + r, y], p, start + t / r / rad),
    param: ([u, v]) => {
      const t = mod(Math.atan2(v - y, u - x) - start * rad, 2 * Math.PI) * r;
      return 2 * Math.PI * r - t < eps ? 0 : t;
    },
    inside: (t) => t <= length + eps,
    near: (q, d) => Math.abs(norm(sub(q, p)) - r) <= d,
  };
}
export function primitives(item) {
  if (item.kind === "plate") return expand(item).flatMap(primitives);
  if (["circle", "diameter", "arc"].includes(item.kind)) return [curve(item)];
  if (["line", "chain"].includes(item.kind))
    return [segment(item.v.slice(0, 2), item.v.slice(2))];
  if (item.kind !== "rect") return [];
  const pts = anchors(item).slice(5);
  return pts.map((p, i) => segment(p, pts[(i + 1) % 4]));
}
function roots(a, b, strict) {
  const d = sub(b.p, a.p);
  if (!a.r && !b.r) {
    const h = dot(d, normal(a.dir)),
      k = dot(b.dir, normal(a.dir));
    if (Math.abs(k) < 1e-12) {
      if (strict && Math.abs(h) < eps) {
        const s = a.param(b.p),
          t = a.param(b.at(b.length));
        if (
          Math.min(a.length, Math.max(s, t)) - Math.max(0, Math.min(s, t)) >
          eps
        )
          throw Error("overlap");
      }
      return [];
    }
    return [b.at(-h / k)];
  }
  if (a.r && !b.r) return roots(b, a, strict);
  let base, dir, h2;
  if (!a.r) {
    base = a.at(a.param(b.p));
    dir = a.dir;
    h2 = b.r ** 2 - norm(sub(base, b.p)) ** 2;
  } else {
    const l = norm(d);
    if (l < eps) {
      if (
        strict &&
        Math.abs(a.r - b.r) < eps &&
        [a, b].some((c, i) => {
          const other = i ? a : b;
          return [0, c.length / 2, c.length].some((t) => {
            const u = other.param(c.at(t));
            return u > eps && u < other.length - eps;
          });
        })
      )
        throw Error("overlap");
      return [];
    }
    if (l > a.r + b.r + eps || l < Math.abs(a.r - b.r) - eps) return [];
    const along = (a.r ** 2 - b.r ** 2 + l * l) / (2 * l);
    base = add(a.p, d, along / l);
    dir = normal(d).map((n) => n / l);
    h2 = a.r ** 2 - along ** 2;
  }
  return h2 < -eps
    ? []
    : h2 <= eps
      ? [base]
      : [1, -1].map((s) => add(base, dir, s * Math.sqrt(h2)));
}
export function intersections(a, b, strict = false) {
  return roots(a, b, strict).filter(
    (p) => a.inside(a.param(p)) && b.inside(b.param(p)),
  );
}
export function trimEntity(target, items, point, tolerance = 0) {
  const [a] = primitives(target);
  if (!a || target.kind === "rect") throw Error("target");
  const { length, closed } = a;
  let where = a.param(point);
  if (!a.inside(where)) throw Error("target");
  const cuts = [];
  // O for…of percorre os valores de items. Em cada volta, item representa um deles.
  for (const item of items) {
    if (item === target) continue;
    for (const b of primitives(item))
      for (const p of intersections(a, b, true)) {
        const t = a.param(p);
        if (closed || (t > eps && t < length - eps)) cuts.push(t);
      }
  }
  cuts.sort((x, y) => x - y);
  const unique = cuts.filter((n, i) => !i || n - cuts[i - 1] > eps);
  if (unique.length < (closed ? 2 : 1)) return { kept: [], removed: target };
  let left = closed ? unique.at(-1) - length : 0,
    right = closed ? unique[0] + length : length;
  for (const t of unique) {
    const gap = Math.abs(t - where);
    if (
      Math.min(gap, closed ? length - gap : Infinity) <=
      Math.max(eps, tolerance)
    )
      throw Error("near");
    if (t < where) left = t;
    else right = Math.min(right, t);
  }
  const part = (s, t) =>
    a.r
      ? {
          ...target,
          kind: "arc",
          v: [
            ...a.p,
            a.r,
            mod(a.start + s / a.r / rad, 360),
            (t - s) / a.r / rad,
          ],
        }
      : { ...target, v: [...a.at(s), ...a.at(t)] };
  const kept = closed
    ? [part(right, left + length)]
    : [
        left > eps && part(0, left),
        right < length - eps && part(right, length),
      ].filter(Boolean);
  return { kept, removed: part(left, right) };
}
export function snapPoint(items, p, z, modes) {
  let best = 16 / z,
    result;
  // candidates começa sem itens. Procure um push para descobrir como a lista cresce.
  const candidates = [];
  function offer(point, type) {
    if (!modes[type]) return;
    const d = norm(sub(point, p));
    if (
      d < best ||
      (d <= best + 1e-10 &&
        type === "intersection" &&
        result?.type === "midpoint")
    ) {
      best = d;
      result = { point: clean(point), type };
    }
  }
  for (const item of items.flatMap(expand)) {
    const { kind } = item;
    const tags = {
      line: ["endpoint", "endpoint", "midpoint"],
      chain: ["endpoint", "endpoint", "midpoint"],
      arc: ["center", "endpoint", "midpoint", "endpoint"],
      circle: ["center"],
      diameter: ["center"],
      rect: [
        "center",
        ...Array(4).fill("midpoint"),
        ...Array(4).fill("endpoint"),
      ],
      slot: ["center", ...Array(4).fill("midpoint")],
    }[kind];
    if (!tags) continue;
    const pts = anchors(item);
    tags.forEach((type, i) => offer(pts[i], type));
    if (modes.intersection)
      for (const a of primitives(item)) if (a.near(p, best)) candidates.push(a);
  }
  for (const [i, a] of candidates.entries()) {
    if (best < eps) break;
    if (!a.near(p, best)) continue;
    for (let j = 0; j < i; j++) {
      const b = candidates[j];
      if (b.near(p, best))
        for (const q of intersections(a, b)) offer(q, "intersection");
    }
  }
  return result;
}
// Delta count excludes the seed, grid counts include it.
export function pattern(seeds, [dx, dy, n, m], limit) {
  const grid = m !== undefined;
  if (
    !Number.isInteger(n) ||
    n < 1 ||
    (grid && (!Number.isInteger(m) || m < 1 || n * m <= 1)) ||
    (grid ? (n > 1 && !dx) || (m > 1 && !dy) : !dx && !dy) ||
    !seeds.length ||
    (grid ? n * m - 1 : n) * seeds.length > limit
  )
    throw Error("pattern");
  const copies = [];
  for (let i = 1; i < (grid ? n * m : n + 1); i++) {
    const u = grid ? i % n : i,
      v = grid ? Math.floor(i / n) : i;
    for (const seed of seeds) {
      const [x, y, d] = seed.v;
      copies.push({ ...seed, v: [x + dx * u, y + dy * v, d] });
    }
  }
  return copies;
}
// Compatibility API for callers that require a bounded line cut.
export function trimSegment(target, items, p, tolerance = 0) {
  if (target.kind !== "line") throw Error("target");
  const { kept, removed } = trimEntity(target, items, p, tolerance);
  if (!kept.length) throw Error("crossing");
  return { kept: kept.map((e) => e.v), removed: removed.v };
}

// Native polyline segments are consecutive items. Join only a continuous,
// consistently directed run on the same layer with matching stroke.
export function connected(items, index) {
  const joins = (a, b) =>
    a?.kind === "chain" &&
    b?.kind === "chain" &&
    a.layer === b.layer &&
    a.style === b.style &&
    norm(sub(a.v.slice(2), b.v)) < eps;
  let lo = index,
    hi = index;
  while (joins(items[lo - 1], items[lo])) lo--;
  while (joins(items[hi], items[hi + 1])) hi++;
  return items.slice(lo, hi + 1);
}
export function offsetRun(items, target, d, point) {
  if (!(d > 0) || !Number.isFinite(d)) throw Error("distance");
  const lines = items.map((e) => primitives(e)[0]);
  const ref = lines[items.indexOf(target)];
  const side = dot(normal(ref.dir), sub(point, ref.p));
  if (Math.abs(side) < eps) throw Error("side");
  const gap = d * Math.sign(side);
  const end = lines.at(-1).at(lines.at(-1).length);
  const closed = norm(sub(end, lines[0].p)) < eps;
  const vertices = lines
    .map(({ dir, p }, i) => {
      const n = normal(dir);
      if (!closed && !i) return add(p, n, gap);
      const prev = normal(lines.at(i - 1).dir);
      const denom = 1 + dot(prev, n);
      if (denom < eps) throw Error("collapse");
      return add(p, add(n, prev, 1), gap / denom);
    })
    .map(clean);
  vertices.push(
    closed ? vertices[0] : clean(add(end, normal(lines.at(-1).dir), gap)),
  );
  return items.map((e, i) => {
    const a = vertices[i],
      b = vertices[i + 1];
    if (dot(sub(b, a), lines[i].dir) <= eps) throw Error("collapse");
    return { ...e, measure: false, v: [...a, ...b] };
  });
}

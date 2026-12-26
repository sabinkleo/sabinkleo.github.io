import test from "node:test";
import assert from "node:assert/strict";
import { trimEntity, pattern, snapPoint } from "../src/draft/precision.mjs";
import { offsetItem } from "../src/draft/geometry.mjs";
import { blank, parseDraft } from "../src/draft/sheet.mjs";
import { change, journal } from "../src/draft/document.mjs";
const item = (kind, ...v) => ({ kind, v, style: "solid", layer: 0 });
const circle = item("circle", 0, 0, 20);
const chain = item("chain", -20, 0, 20, 0);
const arc = item("arc", 0, 0, 10, 270, 180);
const axis = item("line", 0, -20, 0, 20);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " != " + b);

test("finite chain cuts, partial arc window and unbounded delete", () => {
  assert.deepEqual(
    trimEntity(chain, [circle], [0, 0]).kept.map((e) => e.v),
    [
      [-20, 0, -10, 0],
      [10, 0, 20, 0],
    ],
  );
  assert.deepEqual(
    trimEntity(chain, [arc], [-15, 0]).removed.v,
    [-20, 0, 10, 0],
  );
  assert.deepEqual(
    trimEntity(chain, [item("line", 0, 5, 0, 8)], [0, 0]).kept,
    [],
  );
  assert.deepEqual(
    trimEntity(arc, [chain], [8, 6]).kept[0].v,
    [0, 0, 10, 270, 90],
  );
});
test("cyclic cuts across zero, two circular boundaries and tangency", () => {
  const other = item("circle", 10, 0, 20);
  const cut = trimEntity(circle, [other], [10, 0]);
  assert.equal(cut.kept[0].kind, "arc");
  near(cut.kept[0].v[3], 60);
  near(cut.kept[0].v[4], 240);
  near(cut.removed.v[3], 300);
  near(cut.removed.v[4], 120);
  near(
    trimEntity(circle, [item("arc", 10, 0, 10, 90, 180)], [10, 0]).kept[0].v[4],
    240,
  );
  assert.equal(
    trimEntity(circle, [item("circle", 20, 0, 20)], [-10, 0]).kept.length,
    0,
  );
  const doc = parseDraft({ ...blank(), items: [circle, other] });
  const history = journal(doc);
  const edited = history.write(change(doc, 0, "trim", cut.kept));
  assert.equal(edited.items[0].kind, "arc");
  assert.deepEqual(history.step(false), doc);
  assert.deepEqual(history.step(true), edited);
});
test("radial offset retains sweep, diameter and side semantics", () => {
  for (const e of [circle, arc, item("diameter", 0, 0, 20)]) {
    assert.throws(() => offsetItem(e, 10, [0, 0]), /collapse/);
    assert.throws(() => offsetItem(e, 11, [2, 0]), /collapse/);
    assert.equal(offsetItem(e, 2.5, [11, 0]).v[2], e === arc ? 12.5 : 25);
    assert.equal(offsetItem(e, 2.5, [1, 0]).v[2], e === arc ? 7.5 : 15);
  }
  assert.deepEqual(offsetItem(arc, 1, [20, 0]).v, [0, 0, 11, 270, 180]);
});
test("typed snaps within 16 CSS px at two zooms", () => {
  for (const z of [2, 15]) {
    const snap = (type, p, items) => snapPoint(items, p, z, { [type]: true });
    assert.deepEqual(snap("intersection", [10, 0], [chain, arc]), {
      type: "intersection",
      point: [10, 0],
    });
    assert.equal(snap("intersection", [-10, 0], [chain, arc]), undefined);
    assert.deepEqual(snap("intersection", [0, 0], [chain, axis]).point, [0, 0]);
    assert.deepEqual(snap("endpoint", [20, 0], [chain]).point, [20, 0]);
    assert.deepEqual(snap("midpoint", [10, 0], [arc]).point, [10, 0]);
    assert.ok(snap("center", [15.9 / z, 0], [circle]));
    assert.equal(snap("center", [16.1 / z, 0], [circle]), undefined);
  }
});
test("multi-seed repeats, signed grid spacing and count limits", () => {
  const pair = [circle, item("circle", 40, 0, 5)];
  assert.deepEqual(
    pattern(pair, [1.5, -2, 2], 4).map((e) => e.v),
    [
      [1.5, -2, 20],
      [41.5, -2, 5],
      [3, -4, 20],
      [43, -4, 5],
    ],
  );
  assert.deepEqual(
    pattern([circle], [30, 25, 2, 2], 3).map((e) => e.v),
    [
      [30, 0, 20],
      [0, 25, 20],
      [30, 25, 20],
    ],
  );
  for (const args of [
    [1, 1, 1.5],
    [0, 0, 3],
    [0, 2, 2, 2],
    [2, 1, 100, 100],
    [2, 2, 1, 1],
  ])
    assert.throws(() => pattern(pair, args, 30));
});

import { plateParts } from "../src/draft/plate.mjs";
import { scene } from "../src/draft/scene.mjs";
import { hit } from "../src/draft/geometry.mjs";
test("one driving edit, four derived holes, geometry and JSON preserve model origin", () => {
  const plate = item("plate", 0, 0, 100, 75, 10, 15, 15);
  const doc = parseDraft({ ...blank(), items: [plate], origin: [35, 55] });
  const history = journal(doc);
  const next = history.write(
    change(doc, 0, "replace", item("plate", 0, 0, 120, 75, 12, 15, 15)),
  );
  assert.deepEqual(
    plateParts(next.items[0])
      .slice(1)
      .map((e) => e.v),
    [
      [15, 15, 12],
      [105, 15, 12],
      [15, 60, 12],
      [105, 60, 12],
    ],
  );
  assert.deepEqual(parseDraft(JSON.parse(JSON.stringify(next))), next);
  assert.equal(hit(next.items, [111, 60], 10), 0);
  assert.deepEqual(
    snapPoint(next.items, [105, 60], 5, { center: true }).point,
    [105, 60],
  );
  assert.ok(scene(next, false).some((e) => e.t === "4 × Ø12"));
  for (const [w, h, d, mx, my] of [
    [0, 75, 12, 15, 15],
    [120, -1, 12, 15, 15],
    [120, 75, 0, 15, 15],
    [120, 75, 12, 65, 15],
    [120, 75, 12, 4, 15],
    [120, 75, 12, 15, 6],
    [120, 75, 12, 15, 38],
    [120, 75, 12, 54, 15],
    [120, 75, 12, 15, 31.5],
  ]) {
    assert.throws(() =>
      history.write(
        change(next, 0, "replace", item("plate", 0, 0, w, h, d, mx, my)),
      ),
    );
  }
  assert.deepEqual(history.step(false), doc);
  assert.deepEqual(history.step(true), next);
});
import { dxf } from "../src/draft/dxf.mjs";
test("model exchange flattens only the DXF with explicit mm and metric tags", () => {
  const doc = parseDraft({
    ...blank(),
    origin: [35, 55],
    items: [
      item("plate", 0, 0, 120, 75, 12, 15, 15),
      item("slot", 0, 100, 40, 10),
    ],
  });
  const { bytes, warning } = dxf(doc, false);
  assert.match(bytes, /\$INSUNITS\r\n70\r\n4\r\n9\r\n\$MEASUREMENT\r\n70\r\n1/);
  assert.equal(bytes.match(/\r\nCIRCLE\r\n/g).length, 4);
  assert.equal(bytes.match(/\r\nARC\r\n/g).length, 2);
  assert.equal(bytes.match(/\r\nLINE\r\n/g).length, 2);
  assert.match(warning, /driving/);
  assert.equal(doc.items[0].kind, "plate");
});

import { previewDXF } from "../src/draft/import-dxf.mjs";
// Ao chamar fixture, o primeiro argumento chega como code. Siga esse nome até a próxima operação.
function fixture(code) {
  return [
    0,
    "SECTION",
    2,
    "HEADER",
    ...(code === null ? [] : [9, "$INSUNITS", 70, code]),
    0,
    "ENDSEC",
    0,
    "SECTION",
    2,
    "ENTITIES",
    0,
    "LINE",
    10,
    0,
    20,
    0,
    11,
    1,
    21,
    1,
    0,
    "CIRCLE",
    10,
    0,
    20,
    0,
    40,
    1,
    0,
    "ARC",
    10,
    2,
    20,
    2,
    40,
    1,
    50,
    270,
    51,
    90,
    0,
    "LWPOLYLINE",
    90,
    3,
    70,
    1,
    10,
    0,
    20,
    0,
    10,
    1,
    20,
    0,
    10,
    1,
    20,
    1,
    0,
    "LWPOLYLINE",
    90,
    2,
    10,
    3,
    20,
    3,
    42,
    0.1,
    10,
    2,
    20,
    2,
    0,
    "LINE",
    10,
    0,
    20,
    0,
    11,
    1,
    21,
    1,
    31,
    4,
    0,
    "INSERT",
    0,
    "TEXT",
    0,
    "SPLINE",
    0,
    "ENDSEC",
    0,
    "EOF",
  ].join("\n");
}
test("model-space ASCII import converts known units, bounds arcs and reports skipped data", () => {
  for (const [code, factor] of [
    [1, 25.4],
    [2, 304.8],
    [4, 1],
    [5, 10],
    [6, 1000],
  ]) {
    const { doc, skipped, box } = previewDXF(fixture(code));
    assert.equal(doc.items.length, 6);
    assert.deepEqual(doc.items[1].v, [0, 0, 2 * factor]);
    assert.deepEqual(doc.items[2].v, [
      2 * factor,
      2 * factor,
      factor,
      270,
      180,
    ]);
    assert.deepEqual(
      [...skipped.keys()],
      ["LWPOLYLINE (bulge)", "LINE (3D)", "INSERT", "TEXT", "SPLINE"],
    );
    box.forEach((n, i) => near(n, [-1, -1, 3, 3][i] * factor));
  }
  for (const code of [0, null]) {
    assert.ok(previewDXF(fixture(code)).needsUnits);
    assert.equal(previewDXF(fixture(code), 5).scale, 10);
  }
  assert.throws(() => previewDXF(fixture(7)), /units/);
  assert.throws(() => previewDXF(fixture(4).slice(0, -4)));
  assert.throws(() => previewDXF("Binary\0DXF"));
});
import { connected, offsetRun } from "../src/draft/precision.mjs";
test("mitered open and closed polyline offsets preserve vertex continuity", () => {
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma edges.
  const edges = [
    [0, 0, 10, 0],
    [10, 0, 10, 20],
    [10, 20, 0, 20],
    [0, 20, 0, 0],
  ].map((v) => item("chain", ...v));
  const run = connected([...edges, chain], 1);
  assert.equal(run.length, 4);
  const inset = offsetRun(run, run[1], 1, [5, 10]);
  assert.deepEqual(
    inset.map((e) => e.v),
    [
      [1, 1, 9, 1],
      [9, 1, 9, 19],
      [9, 19, 1, 19],
      [1, 19, 1, 1],
    ],
  );
  assert.throws(() => offsetRun(run, run[0], 5, [5, 10]), /collapse/);
  assert.deepEqual(
    offsetRun(run.slice(0, 2), run[0], 1, [5, -1]).map((e) => e.v),
    [
      [0, -1, 11, -1],
      [11, -1, 11, 20],
    ],
  );
});

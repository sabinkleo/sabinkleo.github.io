// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import test from "node:test";
import assert from "node:assert/strict";
import { parseDraft, blank, nearest } from "../src/draft/sheet.mjs";
import { change } from "../src/draft/document.mjs";
import { scene } from "../src/draft/scene.mjs";
const plate = {
  kind: "rect",
  style: "solid",
  v: [0, 0, 100, 50],
  measure: true,
};
test("rotated center and derived dimensions", () => {
  const d = parseDraft({ ...blank(), items: [plate] });
  const next = change(d, 0, "rotate", [90]);
  assert.deepEqual(nearest(next.items, [-25, 50], 5), [-25, 50]);
  assert.ok(scene(next, false).some((p) => p.t === "100"));
  assert.deepEqual(d.items[0].v, plate.v);
});
test("locked layer rejects deletion, arc rejects zero radius", () => {
  const d = parseDraft({ ...blank(), items: [plate] });
  d.layers[0].locked = true;
  assert.throws(() => change(d, 0, "delete"));
  assert.throws(() =>
    parseDraft({
      ...blank(),
      items: [{ kind: "arc", style: "solid", v: [2, 3, 0, 0, 90] }],
    }),
  );
});
test("independent measurements detach when a supporting object changes", () => {
  const d = parseDraft({
    ...blank(),
    items: [plate, { kind: "horizontal", v: [0, 0, 100, 0], style: "solid" }],
  });
  const next = change(d, 0, "move", [10, 20]);
  assert.ok(scene(next, false).some((p) => p.t === "DETACHED"));
  assert.equal(scene(next, false).filter((p) => p.t === "100").length, 1);
});

import { trimSegment, offsetItem } from "../src/draft/geometry.mjs";
const line = {
  kind: "line",
  layer: 0,
  measure: true,
  style: "hidden",
  v: [0, 10, 100, 10],
};
test("trim uses finite rectangle and chain edges, rejects ambiguity", () => {
  const box = { ...plate, v: [25, 0, 50, 20] };
  const chain = { kind: "chain", v: [25, 0, 25, 10] };
  const split = trimSegment(line, [box], [50, 10]);
  assert.deepEqual(split.kept, [
    [0, 10, 25, 10],
    [75, 10, 100, 10],
  ]);
  assert.deepEqual(trimSegment(line, [chain], [10, 10]).kept, [
    [25, 10, 100, 10],
  ]);
  assert.throws(() => trimSegment(line, [box], [25.1, 10], 1), /near/);
  assert.throws(
    () => trimSegment(line, [{ ...chain, v: [25, 11, 25, 30] }], [50, 10]),
    /crossing/,
  );
  assert.throws(
    () => trimSegment(line, [box, { ...line, v: [50, 10, 105, 10] }], [40, 10]),
    /overlap/,
  );
  assert.throws(() => trimSegment(chain, [line], [25, 5]), /target/);
});
test("split clears attached dimensions, shortening keeps them, offset preserves witnesses", () => {
  const doc = parseDraft({
    ...blank(),
    items: [line, { kind: "horizontal", v: [0, 10, 100, 10], style: "solid" }],
  });
  const parts = [
    [0, 10, 25, 10],
    [75, 10, 100, 10],
  ];
  const next = change(doc, 0, "trim", parts);
  assert.deepEqual(
    next.items.map((e) => e.measure),
    [false, false, false],
  );
  assert.ok(next.items[2].detached);
  assert.ok(change(doc, 0, "trim", [parts[0]]).items[0].measure);
  const copy = offsetItem(line, 5, [3, 18]);
  assert.deepEqual(copy, { ...line, measure: false, v: [0, 15, 100, 15] });
  assert.deepEqual(change(doc, 0, "offset", copy).items.slice(0, 2), doc.items);
});
test("offset rejects bad distances and unsupported targets, handles both sides", () => {
  for (const d of [0, -1, NaN, Infinity, 25])
    assert.throws(() => offsetItem(plate, d, [30, 20]));
  assert.throws(() => offsetItem({ ...plate, angle: 45 }, 2, [0, 0]));
  assert.throws(() => offsetItem({ ...plate, kind: "arc" }, 2, [0, 0]));
  assert.deepEqual(offsetItem(plate, 2, [-1, 0]).v, [-2, -2, 104, 54]);
  assert.deepEqual(
    offsetItem({ ...line, v: [0, 0, 3, 4] }, 5, [5, 0]).v,
    [4, -3, 7, 1],
  );
});

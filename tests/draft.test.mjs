// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import test from "node:test";
import assert from "node:assert/strict";
import { center, snap, valid } from "../src/draft/model.mjs";
test("millimeters survive zoom, capture radius stays in CSS pixels", () => {
  const plate = { x: -10, y: 5, w: 100, h: 50 },
    c = { x: 40, y: 30 },
    point = { x: 48, y: 30 };
  assert.deepEqual(center(plate), c);
  assert.deepEqual(snap(point, plate, 2), c);
  assert.deepEqual(snap(point, plate, 3), point);
  const drawing = { version: 1, plate, hole: { ...c, d: 20 } };
  assert.ok(valid(JSON.parse(JSON.stringify(drawing))));
  assert.ok(!valid({ ...drawing, hole: { ...c, d: -1 } }));
});

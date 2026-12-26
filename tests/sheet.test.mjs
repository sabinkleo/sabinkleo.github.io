// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import test from "node:test";
import assert from "node:assert/strict";
import { numberMm, parseDraft, nearest } from "../src/draft/sheet.mjs";
test("strict decimal boundary and malformed document", () => {
  assert.equal(numberMm("19,95"), 19.95);
  for (const x of ["1,2.5", "1..2", "0x20", "", "1e2"])
    assert.throws(() => numberMm(x));
  assert.throws(() =>
    parseDraft({
      version: 2,
      items: [{ kind: "circle", v: [0, 0, -1] }],
      margin: 10,
      title: "",
      landscape: false,
    }),
  );
});
test("center snap uses a CSS radius, old plate opens in mm", () => {
  const d = parseDraft({
    version: 1,
    plate: { x: 0, y: 0, w: 100, h: 50 },
    hole: { x: 50, y: 25, d: 20 },
  });
  assert.equal(d.items[1].v[2], 20);
  assert.deepEqual(nearest(d.items.slice(0, 1), [53, 25], 3), [50, 25]);
  assert.equal(nearest(d.items.slice(0, 1), [53, 25], 6), undefined);
});

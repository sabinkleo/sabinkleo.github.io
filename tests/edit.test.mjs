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

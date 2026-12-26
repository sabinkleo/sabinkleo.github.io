// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { fresh, award, pull } = Function(
  'document',
  'localStorage',
  readFileSync('src/rug/save.js', 'utf8') + ';return {fresh,award,pull}',
)({ documentElement: {} }, { getItem: () => null });
let seed = 73;
const rng = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
let counts = [0, 0, 0];
for (let i = 0; i < 30000; i++) {
  let s = fresh();
  assert.equal(award(s, 0, 2, true), 1);
  let t = pull(s, rng);
  assert(!t.duplicate);
  counts[t.id - 3]++;
  assert.equal(pull(s, rng), undefined);
}
assert(counts.every((n) => Math.abs(n - 10000) < 300));
let s = fresh();
for (let i = 0; i < 3; i++) {
  assert.equal(award(s, i, 1, false), 3);
  s = JSON.parse(JSON.stringify(s));
  assert.equal(award(s, i, 1, false), 0);
}
assert.equal(pull(s, () => 0).id, 3);
for (let id of [5, 4]) {
  for (let i = 0; i < 3; i++) assert(pull(s, () => 0).duplicate);
  s = JSON.parse(JSON.stringify(s));
  assert.equal(s.dupes, 3);
  assert(!pull(s, rng));
  assert(!pull(s, rng, 3));
  assert.equal(pull(s, rng, id).id, id);
}
assert.equal(s.stock, 0);
assert.deepEqual(s.owned, [3, 5, 4]);
assert(!pull(s, rng));
console.log(
  'PASS odds, first unlock, retry, persisted claims, forced choices, completion',
  counts,
);

// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconstructMovements } from '../tools/senai/location-movements.mjs';

const m = (eventId, assetId, sequence, fromSlot, toSlot) =>
  ({ eventId, assetId, sequence, fromSlot, toSlot });
const first = m('EV1', 'C1', 1, 'A', 'B');
const second = m('EV2', 'C1', 2, 'B', 'D');
const pos = (events) => reconstructMovements(['C1', 'C2'], events);

test('confirmed move A to B; exact replay ignored; no event means unknown', () => {
  const result = pos([first, { ...first }]);
  assert.deepEqual(result, [
    { assetId: 'C1', state: 'CONFIRMED_LAST_MOVE', slot: 'B', sequence: 1 },
    { assetId: 'C2', state: 'UNOBSERVED', slot: null, sequence: null },
  ]);
});

test('uses explicit sequence instead of arrival order and preserves input', () => {
  const batch = Object.freeze([Object.freeze(second), Object.freeze(first)]);
  assert.deepEqual(pos(batch), pos([first, second]));
  assert.equal(pos(batch)[0].slot, 'D');
  assert.equal(batch[0].eventId, 'EV2');
});

test('changed payload under same ID removes confirmation for both involved assets', () => {
  const c2 = m('EV1', 'C2', 1, 'E', 'F');
  const expected = [
    { assetId: 'C1', state: 'CONFLICT', slot: null, sequence: null, reason: 'EVENT_ID_REUSED' },
    { assetId: 'C2', state: 'CONFLICT', slot: null, sequence: null, reason: 'EVENT_ID_REUSED' },
  ];
  assert.deepEqual(pos([c2, first]), expected);
  assert.deepEqual(pos([first, c2]), expected);
  assert.deepEqual(pos([first, {...first, toSlot:'Q'}])[0], expected[0]);
});

test('duplicate sequence with different IDs is ambiguous', () => {
  const output = pos([m('OTHER', 'C1', 1, 'A', 'B'), first])[0];
  assert.equal(output.reason, 'SEQUENCE_COLLISION');
  assert.equal(output.slot, null);
});

test('missing predecessor does not publish a later endpoint', () => {
  const output = pos([first, m('EV3', 'C1', 3, 'D', 'E')])[0];
  assert.equal(output.reason, 'SEQUENCE_GAP');
  assert.equal(output.slot, null);
  assert.equal(pos([second])[0].reason, 'SEQUENCE_GAP');
});

test('break in chain affects only the relevant registered asset', () => {
  const output = pos([first, m('EV2', 'C1', 2, 'X', 'Y'), m('EV3', 'C2', 1, 'E', 'F')]);
  assert.equal(output[0].reason, 'ORIGIN_MISMATCH');
  assert.equal(output[0].slot, null);
  assert.equal(output[1].slot, 'F');
});

test('rejects invalid sequence, undisclosed asset, no-op and duplicate registration', () => {
  assert.throws(() => pos([m('EV', 'C1', 0, 'A', 'B')]), /sequence/);
  assert.throws(() => pos([m('EV', 'C9', 1, 'A', 'B')]), /registered/);
  assert.throws(() => pos([m('EV', 'C1', 1, 'A', 'A')]), /different/);
  assert.throws(() => reconstructMovements(['C1', 'C1'], []), /duplicate/);
  assert.throws(() => pos([{ ...first, additional: true }]), /closed/);
});

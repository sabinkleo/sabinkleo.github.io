// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyStorageCapacity } from '../tools/senai/storage-capacity.mjs';

const s = (slotId, extra = {}) => ({
  slotId, eligible: true, blocked: false, occupant: false, reservation: false, ...extra,
});

test('partitions every physical position and separately reconciles known eligibility', () => {
  const rows = [
    s('A', { eligible: false, occupant: 'ITEM-A' }),
    s('B', { blocked: true, reservation: 'HOLD-B' }),
    s('C', { occupant: 'ITEM-C' }),
    s('D', { reservation: 'HOLD-D' }),
    s('E'),
    s('F', { blocked: null }),
    s('G', { occupant: null }),
    s('H', { eligible: null }),
  ];
  const out = classifyStorageCapacity(rows);
  assert.deepEqual(out.buckets, { ineligible: 1, blocked: 1, occupied: 1, reserved: 1, allocatable: 1, unknown: 3 });
  assert.equal(out.physical, Object.values(out.buckets).reduce((a,b) => a+b));
  assert.equal(out.physical, out.eligible + out.buckets.ineligible + out.eligibilityUnknown);
  const { blocked, occupied, reserved, allocatable } = out.buckets;
  assert.equal(out.eligible, blocked + occupied + reserved + allocatable + out.eligibleUnknown);
  assert.equal(out.buckets.unknown, out.eligibilityUnknown + out.eligibleUnknown);
  assert.equal(out.restrictedUseCount, 2);
  assert.deepEqual(out.positions.filter(x => x.restrictedUse).map(x => x.slotId), ['A', 'B']);
});

test('does not promote reserved or incompletely observed positions to allocatable', () => {
  const out = classifyStorageCapacity([
    s('A', { reservation: 'HOLD-A' }),
    s('B', { reservation: null }),
    s('C', { occupant: null, reservation: 'HOLD-C' }),
    s('D', { eligible: null, blocked: true }),
  ]);
  assert.equal(out.buckets.allocatable, 0);
  assert.equal(out.buckets.reserved, 1);
  assert.equal(out.buckets.unknown, 3);
  assert.deepEqual(out.positions.map(x => x.missingEvidence), [[], ['reservation'], ['occupant'], ['eligible']]);
});

test('known hard restrictions remain visible even with missing use evidence', () => {
  const out = classifyStorageCapacity([
    s('A', { eligible: false, blocked: null, occupant: null, reservation: null }),
    s('B', { blocked: true, occupant: null, reservation: null }),
  ]);
  assert.equal(out.buckets.ineligible, 1);
  assert.equal(out.buckets.blocked, 1);
  assert.equal(out.restrictedUseCount, 0);
  assert.deepEqual(out.positions[0].missingEvidence, ['blocked', 'occupant', 'reservation']);
});

test('rejects duplicate physical slots, even identical copies', () => {
  assert.throws(() => classifyStorageCapacity([s('A'), s('A')]), /Duplicate physical slot/);
});

test('rejects one item or individual reservation claiming multiple slots', () => {
  for (const claim of [{ occupant: 'ONE' }, { reservation: 'ONE' }]) {
    assert.throws(() => classifyStorageCapacity([s('A', claim), s('B', claim)]), /claim recorded in multiple/);
  }
  assert.throws(() => classifyStorageCapacity([
    s('A', { occupant: 'ONE' }), s('B', { eligible: false, occupant: 'ONE' }),
  ]), /claim recorded in multiple/);
});

test('rejects simultaneous occupied and reserved claims in the same slot, regardless of restriction', () => {
  assert.throws(() => classifyStorageCapacity([
    s('A', { eligible: false, occupant: 'ITEM', reservation: 'HOLD' }),
  ]), /claims conflict/);
});

test('validates the closed evidence schema rather than treating absent fields as known empty', () => {
  const { blocked, ...missing } = s('A');
  for (const bad of [missing, s('A', { suggested: true }), s('A', { occupied: false })]) {
    assert.throws(() => classifyStorageCapacity([bad]), /closed slot|slot field/);
  }
  assert.throws(() => classifyStorageCapacity([s('A', { blocked: 0 })]), /boolean or unknown/);
  assert.throws(() => classifyStorageCapacity([s('A', { occupant: true })]), /claim ID/);
  assert.throws(() => classifyStorageCapacity([s('A', { reservation: '' })]), /claim ID/);
});

test('snapshot is deterministic for any input order, does not mutate, and permits an empty manifest', () => {
  const positions = Object.freeze([s('Z'), s('A', { reservation: 'HOLD' })].map(Object.freeze));
  const out = classifyStorageCapacity(positions);
  assert.deepEqual(out, classifyStorageCapacity([...positions].reverse()));
  assert.deepEqual(out.positions.map(row => row.slotId), ['A', 'Z']);
  assert.deepEqual(out.positions.map(row => row.bucket), ['reserved', 'allocatable']);
  assert.equal(classifyStorageCapacity([]).physical, 0);
});

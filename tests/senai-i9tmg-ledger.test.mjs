// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountMaterial } from '../tools/senai/i9tmg-ledger.mjs';

const measure = (fields = {}) => ({
  eventId: 'E-01', lotId: 'SYN-LOT', type: 'measure',
  input: 100, useful: 55, reusable: 30, loss: 15, ...fields,
});
const reserve = (fields = {}) => ({
  eventId: 'E-02', lotId: 'SYN-LOT', type: 'reserve', ...fields,
});
const first = events => accountMaterial(events)[0];

test('conserves 100 units as 55 useful, 30 reusable, 15 loss', () => {
  assert.deepEqual(first([measure()]), {
    lotId: 'SYN-LOT', input: 100, useful: 55, reusable: 30, loss: 15,
    unmeasured: 0, classified: 100, reserved: 0, available: 30,
  });
});

test('keeps unmeasured units separate from known loss', () => {
  const row = first([measure({ loss: 5 })]);
  assert.equal(row.loss, 5);
  assert.equal(row.unmeasured, 10);
  assert.equal(row.classified + row.unmeasured, row.input);
});

test('rejects over-classification and invalid integer amounts', () => {
  assert.throws(() => first([measure({ input: 99 })]), /exceeds input/);
  for (const loss of [-1, 0.5, NaN, '15', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => first([measure({ loss })]), /non-negative safe integer/);
  }
  assert.throws(() => first([measure({ input: Number.MAX_SAFE_INTEGER, useful: Number.MAX_SAFE_INTEGER, reusable: 1, loss: 0 })]), /exceeds input/);
});

test('replays events idempotently without changing the classifications', () => {
  const m = measure();
  const r = reserve();
  const { eventId, ...rem } = m;
  const row = first([m, r, { ...rem, eventId }, { ...r }]);
  assert.equal(row.reusable, 30);
  assert.equal(row.reserved, 30);
  assert.equal(row.available, 0);
  assert.equal(row.classified, 100);
});

test('rejects any second reservation of the same pool under a new event ID', () => {
  assert.throws(() => first([measure(), reserve(), reserve({ eventId: 'E-03' })]), /already reserved/);
});

test('rejects reuse of an event ID with altered data', () => {
  assert.throws(() => first([measure(), measure({ loss: 14 })]), /event ID collision/);
  assert.throws(() => first([measure(), reserve(), reserve({ lotId: 'SYN-OTHER' })]), /event ID collision/);
});

test('rejects nonexistent pools, zero reusable area, and a repeated measure under a new ID', () => {
  assert.throws(() => first([reserve()]), /measure before reserving/);
  assert.throws(() => first([measure({ reusable: 0 }), reserve()]), /no reusable area/);
  assert.throws(() => first([measure(), measure({ eventId: 'E-03' })]), /already measured/);
});

test('tracks independent lots and rejects ambiguous payloads', () => {
  const rows = accountMaterial([measure(), measure({ eventId: 'E-09', lotId: 'SYN-SECOND' }), reserve()]);
  assert.deepEqual(rows.map(x => [x.lotId, x.reserved]), [['SYN-LOT', 30], ['SYN-SECOND', 0]]);
  assert.throws(() => accountMaterial(null), /expected an event array/);
  assert.throws(() => first([measure({ lotId: '' })]), /invalid lotId/);
  assert.throws(() => first([measure({ unknown: 1 })]), /unexpected field/);
});
test('requires exact own data fields on measure and reserve records', () => {
  const inherited = Object.create({ extra: true });
  Object.assign(inherited, measure());
  assert.throws(() => accountMaterial([measure(), inherited]), error => error instanceof TypeError && /events\[1\]/.test(error.message));
  const inheritedReserve = Object.create(reserve());
  assert.deepEqual(Reflect.ownKeys(inheritedReserve), []);
  assert.throws(() => accountMaterial([measure(), inheritedReserve]), error => error instanceof TypeError && /events\[1\]/.test(error.message));

  let reads = 0;
  for (const key of ['lotId', 'reusable', 'type']) {
    const record = key === 'type' ? reserve() : measure();
    Object.defineProperty(record, key, { get() { reads += 1; return key === 'type' ? 'reserve' : 'SYN-LOT'; }, enumerable: true });
    assert.throws(() => accountMaterial([record]), TypeError);
  }
  assert.equal(reads, 0);

  const symbolExtra = measure();
  symbolExtra[Symbol('extra')] = true;
  assert.throws(() => accountMaterial([symbolExtra]), /unexpected field/);
  const hiddenExtra = measure();
  Object.defineProperty(hiddenExtra, 'extra', { value: true });
  assert.throws(() => accountMaterial([hiddenExtra]), /unexpected field/);
  const missing = measure();
  delete missing.reusable;
  assert.throws(() => accountMaterial([missing]), /events\[0\]: reusable must be a non-negative safe integer/);
  for (const missingId of ['eventId', 'lotId']) {
    const record = reserve();
    delete record[missingId];
    assert.throws(() => accountMaterial([measure(), record]), new RegExp('events\\[1\\]: invalid ' + missingId));
  }
});

test('accepts frozen ordinary and null prototype measure and reserve records', () => {
  const ordinaryMeasure = Object.freeze(measure());
  const nullMeasure = Object.freeze(Object.assign(Object.create(null), measure({ eventId: 'E-11', lotId: 'SYN-NULL' })));
  const ordinaryReserve = Object.freeze(reserve());
  const nullReserve = Object.freeze(Object.assign(Object.create(null), reserve({ eventId: 'E-12', lotId: 'SYN-NULL' })));
  const rows = accountMaterial([ordinaryMeasure, nullMeasure, ordinaryReserve, nullReserve]);
  assert.deepEqual(rows.map(row => [row.lotId, row.reserved, row.available]), [['SYN-LOT', 30, 0], ['SYN-NULL', 30, 0]]);
});

test('keeps a valid reserve after invalid input and preserves replay and reservation rules', () => {
  assert.throws(() => accountMaterial([measure(), Object.create(null)]), /events\[1\]/);
  const replayed = first([measure(), reserve(), { ...reserve() }]);
  assert.deepEqual([replayed.reserved, replayed.available], [30, 0]);
  assert.throws(() => first([measure(), reserve(), reserve({ eventId: 'E-03' })]), /already reserved/);
});

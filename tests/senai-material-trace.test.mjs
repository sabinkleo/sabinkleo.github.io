// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { reconcileMaterialTrace as trace } from '../tools/senai/material-trace.mjs';

const row = (movementId, observationId, changes = {}) => ({
  movementId, observationId, materialId: 'SYN-KIT', unit: 'piece', quantity: 3,
  fromCustodian: 'SYN-STOCK', toCustodian: 'SYN-DESK', ...changes,
});

test('separates trace match, conflict and each missing side', () => {
  const r = trace({
    physical: [row('M4', 'P4'), row('M1', 'P1'), row('M2', 'P2')],
    system: [row('M2', 'S2', { quantity: 1 }), row('M3', 'S3'), row('M1', 'S1')],
  });
  assert.deepEqual(r.counts, { matched: 1, mismatch: 1, physicalOnly: 1, systemOnly: 1 });
  assert.deepEqual(r.movements.map(({ movementId, status }) => [movementId, status]), [
    ['M1', 'MATCHED'], ['M2', 'MISMATCH'], ['M3', 'SYSTEM_ONLY'], ['M4', 'PHYSICAL_ONLY'],
  ]);
  assert.deepEqual(r.movements[1].differences, ['quantity']);
  assert.equal(r.movements[2].physical, null);
  assert.equal(r.movements[3].system, null);
  assert.deepEqual(r.matchedMovementsByUnit, [{ unit: 'piece', quantity: 3 }]);
});

test('retains evidence provenance but neither repeated records nor repeated attestations multiply a movement', () => {
  const p = row('M', 'RECORD');
  const r = trace({
    physical: [p, { ...p }, row('M', 'ALT-RECORD')],
    system: [row('M', 'RECORD')],
  });
  assert.equal(r.counts.matched, 1);
  assert.deepEqual(r.sources, { physical: { observations: 2, replays: 1 }, system: { observations: 1, replays: 0 } });
  assert.deepEqual(r.movements[0].physical.observationIds, ['ALT-RECORD', 'RECORD']);
  assert.deepEqual(r.movements[0].system.observationIds, ['RECORD']);
  assert.deepEqual(r.matchedMovementsByUnit, [{ unit: 'piece', quantity: 3 }]);
});

test('rejects observation ID reuse on different payload or a different movement', () => {
  const first = row('M1', 'P');
  for (const changed of [row('M2', 'P'), row('M1', 'P', { quantity: 2 })]) {
    assert.throws(() => trace({ physical: [first, changed], system: [] }), /ID reused/);
  }
});

test('never conceals contradictory observations of one movement within the same source', () => {
  assert.throws(() => trace({
    physical: [row('M', 'P1'), row('M', 'P2', { toCustodian: 'OTHER' })],
    system: [row('M', 'S1')],
  }), /one source/);
});

test('a matching quantity does not hide conflicting material, unit or custody', () => {
  const r = trace({ physical: [row('M', 'P')], system: [
    row('M', 'S', { materialId: 'OTHER-KIT', unit: 'g', fromCustodian: 'OTHER-FROM', toCustodian: 'OTHER-TO' }),
  ] });
  assert.deepEqual(r.movements[0].differences, ['materialId', 'unit', 'fromCustodian', 'toCustodian']);
  assert.equal(r.movements[0].status, 'MISMATCH');
  assert.deepEqual(r.matchedMovementsByUnit, []);
});

test('matched quantities are summed by unit without conversion or net balance', () => {
  const entries = [row('A', 'A'), row('B', 'B', { unit: 'g', quantity: 20 }), row('C', 'C', { quantity: 2 })];
  const r = trace({ physical: entries, system: entries });
  assert.deepEqual(r.matchedMovementsByUnit, [{ unit: 'g', quantity: 20 }, { unit: 'piece', quantity: 5 }]);
  assert.throws(() => {
    const huge = [row('A', 'A', { quantity: Number.MAX_SAFE_INTEGER }), row('B', 'B')];
    trace({ physical: huge, system: huge });
  }, /quantity overflow/);
});

test('rejects ambiguous fields, endpoints, units and quantities rather than guessing', () => {
  for (const invalid of [
    row('M', 'P', { unit: '' }), row('M', 'P', { quantity: 0 }), row('M', 'P', { quantity: 1.5 }),
    row('M', 'P', { toCustodian: 'SYN-STOCK' }), row('M', 'P', { note: 'unsupported' }),
  ]) {
    assert.throws(() => trace({ physical: [invalid], system: [] }));
  }
  assert.throws(() => trace({ physical: [], system: undefined }), /observation array/);
});

test('returns stable ordered records on input permutation and preserves the empty batch', () => {
  const samples = Object.freeze([row('M2', 'B'), row('M1', 'A')].map(Object.freeze));
  assert.deepEqual(trace({ physical: samples, system: samples }), trace({
    physical: [...samples].reverse(), system: [...samples].reverse(),
  }));
  assert.deepEqual(trace({ physical: [], system: [] }).movements, []);
});

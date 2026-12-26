// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { reconcileDispatch } from '../tools/senai/dispatch-reconcile.mjs';

const orderId = 'ORDER-1';
const p = (componentId, quantity) => ({ componentId, quantity });
const r = (receiptId, componentId, quantity) => ({ receiptId, orderId, componentId, quantity });
const compare = (plan, receipts) => reconcileDispatch(orderId, plan, receipts);

test('same grand totals do not hide shortage, excess or unknown identities', () => {
  const report = compare([p('A', 3), p('B', 2), p('C', 1)],
    [r('R1', 'A', 2), r('R2', 'B', 3), r('R3', 'X', 1)]);
  assert.deepEqual(report, {
    orderId,
    status: 'DISCREPANCY',
    plannedUnits: 6,
    checkedUnits: 6,
    receiptCount: 3,
    shortages: [{ componentId: 'A', quantity: 1 }, { componentId: 'C', quantity: 1 }],
    surpluses: [{ componentId: 'B', quantity: 1 }],
    unknown: [{ componentId: 'X', quantity: 1 }],
  });
});

test('partial counts aggregate across distinct receipts and replay is idempotent', () => {
  const first = Object.freeze(r('R1', 'A', 2));
  const second = Object.freeze(r('R2', 'A', 3));
  const report = compare([p('A', 5)], Object.freeze([first, second, { ...first }]));
  assert.deepEqual(report, compare([p('A', 5)], [second, first]));
  assert.equal(report.status, 'COUNTS_MATCH');
  assert.equal(report.checkedUnits, 5);
  assert.equal(report.receiptCount, 2);
  assert.ok(!Object.hasOwn(report, 'dispatched'));
});

test('empty receipts report zero documentary coverage and preserve discrepancy', () => {
  const report = compare([p('A', 1)], []);
  assert.equal(report.receiptCount, 0);
  assert.equal(report.status, 'DISCREPANCY');
});

test('a conflict under the same receipt ID fails closed rather than selecting newest', () => {
  for (const records of [
    [r('R1', 'A', 1), r('R1', 'B', 1)],
    [r('R1', 'A', 2), r('R1', 'A', 1)],
  ]) {
    assert.throws(() => compare([p('A', 2)], records), /Conflicting receipt ID/);
    assert.throws(() => compare([p('A', 2)], [...records].reverse()), /Conflicting receipt ID/);
  }
});

test('all categories and totals are deterministic under reordering', () => {
  const plan = [p('Z', 1), p('A', 2)];
  const records = [r('R1', 'X', 1), r('R2', 'A', 1), r('R3', 'C', 2)];
  const result = compare(plan, records);
  assert.deepEqual(result, compare([...plan].reverse(), [...records].reverse()));
  assert.equal(result.receiptCount, 3);
  assert.deepEqual(result.unknown.map((x) => x.componentId), ['C', 'X']);
  assert.deepEqual(result.shortages.map((x) => x.componentId), ['A', 'Z']);
});

test('rejects duplicate planned identities and an empty manifest', () => {
  assert.throws(() => compare([p('A', 1), p('A', 1)], []), /Duplicate planned/);
  assert.throws(() => compare([], []), /nonempty/);
  assert.equal(compare([p('A', 1)], []).status, 'DISCREPANCY');
});

test('rejects nonpositive, fractional, nonnumeric and unsafe quantities', () => {
  for (const q of [0, -1, 0.5, '3', Infinity, NaN, 2 ** 53]) {
    assert.throws(() => compare([p('A', q)], []), /positive safe integer/);
    assert.throws(() => compare([p('A', 1)], [r('R1', 'A', q)]), /positive safe integer/);
  }
});

test('rejects overflow before reporting totals', () => {
  const max = Number.MAX_SAFE_INTEGER;
  assert.throws(() => compare([p('A', max), p('B', 1)], []), /overflow/);
  assert.throws(() => compare([p('A', 1)], [r('R1', 'A', max), r('R2', 'A', 1)]), /overflow/);
  assert.throws(() => compare([p('A', 1)], [r('R1', 'A', max), r('R2', 'X', 1)]), /overflow/);
});

test('rejects receipts from a different order and malformed fields', () => {
  assert.throws(() => compare([p('A', 1)], [{...r('R1', 'A', 1), orderId: 'OTHER'}]), /another order/);
  assert.throws(() => compare([p('A', 1)], [{...r('R1', 'A', 1), extra: true}]), /closed record/);
  assert.throws(() => compare([p(' A ', 1)], []), /componentId/);
});

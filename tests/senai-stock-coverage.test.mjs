import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyStorageCapacity } from '../tools/senai/storage-capacity.mjs';
import { comparePeps } from '../tools/senai/peps-compare.mjs';

// Synthetic proof for a storage/FIFO subcase. All positions are contemporaneous;
// restrictions are held fixed for the simulated window. This is not a plan to
// stack inventory vertically, a proof of rack safety, or 30 days of real sales.
const slot = (slotId, fields = {}) => ({
  slotId, eligible: true, blocked: false, occupant: false, reservation: false, ...fields,
});
const slots = [
  slot('P-LOCKED', { blocked: true, occupant: 'L-LOCKED' }),
  slot('P-UNKNOWN', { eligible: null, occupant: 'L-UNKNOWN' }),
  slot('P-OLD', { occupant: 'L-OLD' }),
  slot('P-NEW', { occupant: 'L-NEW' }),
  slot('P-FREE'),
  slot('P-RESERVED', { reservation: 'HOLD' }),
  slot('P-NONSTOCK', { eligible: false }),
];
const lots = [
  { id: 'L-LOCKED', sku: 'SYNTH', qty: 50, arrivedAt: 0 },
  { id: 'L-UNKNOWN', sku: 'SYNTH', qty: 100, arrivedAt: 0 },
  { id: 'L-OLD', sku: 'SYNTH', qty: 3, arrivedAt: 1 },
  { id: 'L-NEW', sku: 'SYNTH', qty: 5, arrivedAt: 2 },
];
const demands = [
  { id: 'D-01', sku: 'SYNTH', qty: 4, requestedAt: 3 },
  { id: 'D-02', sku: 'SYNTH', qty: 6, requestedAt: 6 },
];
const currentLotOrder = ['L-UNKNOWN', 'L-LOCKED', 'L-NEW', 'L-OLD'];

function syntheticScenario(manifest = slots) {
  const capacity = classifyStorageCapacity(manifest);
  const knownAccessibleLotIds = new Set(capacity.positions
    .filter(row => row.bucket === 'occupied')
    .map(row => manifest.find(s => s.slotId === row.slotId).occupant));
  return { capacity, scenario: {
    lots: lots.map(lot => ({ ...lot, blocked: !knownAccessibleLotIds.has(lot.id) })),
    demands, until: 6, currentLotOrder,
  } };
}

test('separates physical positions, known free positions and order units under one restriction snapshot', () => {
  const { capacity, scenario } = syntheticScenario();
  assert.equal(capacity.physical, 7);
  assert.deepEqual(capacity.buckets, {
    ineligible: 1, blocked: 1, occupied: 2, reserved: 1, allocatable: 1, unknown: 1,
  });
  assert.equal(capacity.physical, Object.values(capacity.buckets).reduce((a, b) => a + b));
  assert.equal(capacity.restrictedUseCount, 1);
  const out = comparePeps(scenario);
  assert.deepEqual(out.cohort, { lots: 4, demands: 2, stockUnits: 158, demandedUnits: 10 });
  for (const run of [out.current, out.peps]) {
    assert.equal(run.allocated, 8);
    assert.equal(run.unfilled, 2);
    assert.equal(run.allocated + run.remainingStock, 158);
    assert.equal(run.allocated + run.unfilled, 10);
    for (const lot of run.lotBalances) assert.equal(lot.initial, lot.used + lot.remaining);
    assert.ok(run.lotBalances.filter(x => ['L-LOCKED', 'L-UNKNOWN'].includes(x.lotId)).every(x => x.used === 0));
  }
});

test('FIFO selects the oldest accessible lot even when an older blocked or unknown lot exists', () => {
  const { scenario } = syntheticScenario([...slots].reverse());
  const out = comparePeps(scenario);
  assert.deepEqual(out.peps.demandBalances[0].allocations, [
    { lotId: 'L-OLD', at: 3, units: 3 },
    { lotId: 'L-NEW', at: 3, units: 1 },
  ]);
  assert.deepEqual(out.current.demandBalances[0].allocations, [{ lotId: 'L-NEW', at: 3, units: 4 }]);
  assert.equal(out.evidence, 'synthetic-simulation');
  assert.equal(out.timeUnit, 'minute');
  assert.equal(out.until, 6);
  assert.equal(out.comparison.matchedUnits, 8);
  assert.equal(out.comparison.matchedMeanWaitDeltaMinutes, 0);
  assert.deepEqual(out, comparePeps(syntheticScenario().scenario));
});

test('the shared policy comparison rejects a missing lot or demand beyond the declared period', () => {
  const { scenario } = syntheticScenario();
  assert.throws(() => comparePeps({ ...scenario, currentLotOrder: currentLotOrder.slice(1) }), /mesma coorte/);
  assert.throws(() => comparePeps({ ...scenario, until: 5 }), /horizonte/);
});

test('unobserved accessible stock leaves coverage unconfirmed rather than borrowing free rack slots', () => {
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma manifest.
  const manifest = slots.map(row => ['P-OLD', 'P-NEW'].includes(row.slotId) ? { ...row, eligible: null } : row);
  const { capacity, scenario } = syntheticScenario(manifest);
  const out = comparePeps(scenario);
  assert.equal(capacity.buckets.allocatable, 1);
  assert.equal(capacity.buckets.unknown, 3);
  assert.equal(out.peps.allocated, 0);
  assert.equal(out.peps.unfilled, 10);
  assert.equal(out.comparison.matchedUnits, 0);
  assert.equal(out.comparison.matchedMeanWaitDeltaMinutes, null);
});

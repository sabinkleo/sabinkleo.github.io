import assert from 'node:assert/strict';
import test from 'node:test';
import { compareFefo, comparePeps } from '../tools/senai/peps-compare.mjs';

const item = (id, qty, arrivedAt, extras = {}) => ({ id, sku: 'P', qty, arrivedAt, ...extras });
const demand = (id, qty, requestedAt, extras = {}) => ({ id, sku: 'P', qty, requestedAt, ...extras });
function scenario() {
  return {
    until: 7,
    lots: [
      item('blocked', 50, 0, { blocked: true }),
      item('old', 2, 0, { expiresAt: 4 }),
      item('new', 2, 2),
      item('replenish', 2, 7),
      item('other', 100, 0, { sku: 'R' }),
    ],
    demands: [demand('request-2', 2, 4), demand('request-1', 2, 3)],
    currentLotOrder: ['blocked', 'new', 'old', 'other', 'replenish'],
  };
}
// Ao chamar balances, o primeiro argumento chega como result. Siga esse nome até a próxima operação.
function balances(result) {
  for (const run of [result.current, result.peps]) {
    assert.equal(run.allocated + run.remainingStock, result.cohort.stockUnits);
    assert.equal(run.allocated + run.unfilled, result.cohort.demandedUnits);
    assert.equal(run.lotBalances.reduce((total, lot) => total + lot.used, 0), run.allocated);
    assert.equal(run.demandBalances.reduce((total, order) => total + order.served, 0), run.allocated);
    for (const lot of run.lotBalances) assert.equal(lot.initial, lot.used + lot.remaining);
    for (const order of run.demandBalances) {
      assert.equal(order.requested, order.served + order.unfilled);
      assert.equal(order.served, order.allocations.reduce((total, a) => total + a.units, 0));
    }
  }
}
test('same cohort: PEPS serves oldest eligible first and measures a paired waiting delta', () => {
  const input = scenario();
  const original = structuredClone(input);
  const out = comparePeps(input);
  assert.deepEqual(input, original);
  assert.equal(out.evidence, 'synthetic-simulation');
  assert.equal(out.timeUnit, 'minute');
  assert.deepEqual(out.cohort, { lots: 5, demands: 2, stockUnits: 156, demandedUnits: 4 });
  assert.deepEqual(out.peps.demandBalances.map(order => order.allocations[0].lotId), ['old', 'new']);
  assert.deepEqual(out.current.demandBalances.map(order => order.allocations[0].lotId), ['new', 'replenish']);
  assert.equal(out.current.demandWaitUnitMinutes, 6);
  assert.equal(out.peps.demandWaitUnitMinutes, 0);
  assert.equal(out.current.meanStockAgeMinutes, 0.5);
  assert.equal(out.peps.meanStockAgeMinutes, 2.5);
  assert.deepEqual(out.comparison, {
    allocatedDelta: 0, matchedUnits: 4, currentMatchedMeanWaitMinutes: 1.5,
    pepsMatchedMeanWaitMinutes: 0, matchedMeanWaitDeltaMinutes: -1.5,
  });
  assert.equal(out.current.lotBalances.find(lot => lot.lotId === 'old').remainingType, 'expired');
  for (const run of [out.current, out.peps]) {
    assert.equal(run.lotBalances.find(lot => lot.lotId === 'blocked').used, 0);
    assert.equal(run.lotBalances.find(lot => lot.lotId === 'other').used, 0);
  }
  balances(out);
});

test('PEPS is not FEFO; expiry gates eligibility but does not reorder available lots', () => {
  const result = comparePeps({
    until: 4,
    lots: [item('older-later-expiry', 1, 0, { expiresAt: 20 }), item('newer-sooner-expiry', 1, 1, { expiresAt: 4 })],
    currentLotOrder: ['newer-sooner-expiry', 'older-later-expiry'],
    demands: [demand('a', 1, 2), demand('b', 1, 4)],
  });
  assert.equal(result.peps.demandBalances[0].allocations[0].lotId, 'older-later-expiry');
  assert.equal(result.peps.demandBalances[1].unfilled, 1); // At expiry it is no longer eligible.
  assert.equal(result.current.allocated, 2);
  assert.equal(result.comparison.matchedUnits, 1); // No false simple-mean comparison across cohorts.
  balances(result);
});

test('arrival and demand ties are deterministic even if input arrays are reversed', () => {
  const input = {
    until: 0, lots: [item('Z', 1, 0), item('A', 1, 0)],
    demands: [demand('02', 1, 0), demand('01', 1, 0)],
    currentLotOrder: ['Z', 'A'],
  };
  const out = comparePeps(input);
  assert.equal(out.peps.demandBalances[0].demandId, '01');
  assert.equal(out.peps.demandBalances[0].allocations[0].lotId, 'A');
  assert.equal(out.current.demandBalances[0].allocations[0].lotId, 'Z');
  assert.deepEqual(comparePeps({ ...input, lots: [...input.lots].reverse(), demands: [...input.demands].reverse() }), out);
  balances(out);
});

test('partial backlog waits for future arrivals: FIFO demand service and per-lot balance', () => {
  const out = comparePeps({
    until: 5, lots: [item('L1', 1, 0), item('L2', 2, 5), item('L3', 90, 6)],
    demands: [demand('Q1', 2, 1), demand('Q2', 2, 2)], currentLotOrder: ['L1', 'L2', 'L3'],
  });
  assert.deepEqual(out.peps.demandBalances[0].allocations, [
    { lotId: 'L1', at: 1, units: 1 }, { lotId: 'L2', at: 5, units: 1 },
  ]);
  assert.deepEqual(out.peps.demandBalances[1].allocations, [{ lotId: 'L2', at: 5, units: 1 }]);
  assert.equal(out.peps.demandBalances[1].unfilled, 1);
  assert.equal(out.peps.lotBalances.find(lot => lot.lotId === 'L3').remainingType, 'future');
  assert.equal(out.peps.demandWaitUnitMinutes, 7);
  balances(out);
});

test('blocked, different SKU and future lots cannot satisfy an order; no fake wait for unfilled stock', () => {
  const out = comparePeps({
    until: 5, lots: [item('L1', 1, 0, { blocked: true }), item('L2', 2, 0, { sku: 'Q' }), item('L3', 3, 6)],
    demands: [demand('D', 3, 1)], currentLotOrder: ['L1', 'L2', 'L3'],
  });
  assert.equal(out.peps.allocated, 0);
  assert.equal(out.peps.unfilled, 3);
  assert.equal(out.peps.meanDemandWaitMinutes, null);
  assert.equal(out.comparison.matchedMeanWaitDeltaMinutes, null);
  balances(out);
});

test('rejects altered cohort, duplicate IDs, floating or out-of-horizon inputs and overflow', () => {
  const fixture = scenario();
  assert.throws(() => comparePeps({ ...fixture, currentLotOrder: fixture.currentLotOrder.slice(1) }), /mesma coorte/);
  assert.throws(() => comparePeps({ ...fixture, currentLotOrder: [...fixture.currentLotOrder.slice(1), 'wrong'] }), /mesma coorte/);
  assert.throws(() => comparePeps({ ...fixture, demands: [fixture.demands[0], fixture.demands[0]] }), /ID duplicado/);
  assert.throws(() => comparePeps({ ...fixture, demands: [demand('d', 1.5, 0)] }), /inválida/);
  assert.throws(() => comparePeps({ ...fixture, demands: [demand('d', 1, 8)] }), /horizonte/);
  assert.throws(() => comparePeps({
    ...fixture, demands: [demand('d', Number.MAX_SAFE_INTEGER, 0), demand('e', 1, 0)],
  }), /inteiro seguro/);
});

test('PEPS invariants hold for varied synthetic timelines and lot tie-breaks', () => {
  for (let seed = 0; seed < 30; seed += 1) {
    const lots = Array.from({ length: 9 }, (_, i) => item('L' + i, 1 + (i + 2 * seed) % 6, (i * seed + 3 * i) % 7, {
      blocked: (i + seed) % 8 === 0, sku: i % 2 ? 'P' : 'Q',
      expiresAt: (i + seed) % 3 === 0 ? 4 + i % 3 : null,
    }));
    const demands = Array.from({ length: 8 }, (_, i) => demand('D' + i, 1 + (i * 2 + seed) % 7, (i * seed + i) % 10, {
      sku: i % 3 ? 'P' : 'Q',
    }));
    const out = comparePeps({ until: 10, lots, demands, currentLotOrder: lots.map(x => x.id).reverse() });
    balances(out);
    const replay = lots.map(lot => ({ ...lot, left: lot.qty })).sort((a, b) =>
      a.arrivedAt - b.arrivedAt || (a.id < b.id ? -1 : 1));
    const allocations = out.peps.demandBalances.flatMap(order => order.allocations.map(a => ({ ...order, ...a })))
      .sort((a, b) => a.at - b.at);
    // O for…of percorre os valores de allocations. Em cada volta, a representa um deles.
    for (const a of allocations) {
      assert.ok(a.at >= a.requestedAt);
      const oldest = replay.find(lot => lot.sku === a.sku && !lot.blocked && lot.arrivedAt <= a.at &&
        (lot.expiresAt === null || a.at < lot.expiresAt) && lot.left > 0);
      assert.equal(a.lotId, oldest?.id);
      oldest.left -= a.units;
      assert.ok(oldest.left >= 0);
    }
  }
});

test('FEFO saves the expiring lot without changing the current or PEPS policy', () => {
  const input = {
    until: 4,
    lots: [item('older-later-expiry', 1, 0, { expiresAt: 20 }), item('newer-sooner-expiry', 1, 1, { expiresAt: 4 })],
    currentLotOrder: ['older-later-expiry', 'newer-sooner-expiry'],
    demands: [demand('a', 1, 2), demand('b', 1, 4)],
  };
  const original = structuredClone(input);
  const out = compareFefo(input);
  assert.deepEqual(input, original);
  assert.equal(out.evidence, 'synthetic-simulation');
  assert.equal(out.timeUnit, 'minute');
  const peps = comparePeps(input);
  assert.deepEqual(out.current, peps.current);
  assert.deepEqual(out.cohort, peps.cohort);
  assert.equal(peps.peps.allocated, 1);
  assert.equal(out.current.allocated, 1);
  assert.equal(out.current.unfilled, 1);
  assert.equal(out.fefo.allocated, 2);
  assert.equal(out.fefo.unfilled, 0);
  assert.deepEqual(out.fefo.demandBalances.map(order => order.allocations), [
    [{ lotId: 'newer-sooner-expiry', at: 2, units: 1 }],
    [{ lotId: 'older-later-expiry', at: 4, units: 1 }],
  ]);
  assert.deepEqual(out.comparison, {
    allocatedDelta: 1, matchedUnits: 1, currentMatchedMeanWaitMinutes: 0,
    fefoMatchedMeanWaitMinutes: 0, matchedMeanWaitDeltaMinutes: 0,
  });
  balances({ ...out, peps: out.fefo });
});

test('FEFO ranks dated lots first, ties by arrival and ID, and excludes ineligible stock', () => {
  const input = {
    until: 5,
    lots: [
      item('null', 1, 0), item('later', 1, 0, { expiresAt: 12 }),
      item('Z', 1, 1, { expiresAt: 8 }), item('A', 1, 1, { expiresAt: 8 }),
      item('earlier', 1, 0, { expiresAt: 8 }), item('expired', 1, 0, { expiresAt: 5 }),
      item('blocked', 1, 0, { expiresAt: 6, blocked: true }), item('future', 1, 6, { expiresAt: 7 }),
      item('other-sku', 1, 0, { sku: 'Q', expiresAt: 6 }),
    ],
    currentLotOrder: ['null', 'later', 'Z', 'A', 'earlier', 'expired', 'blocked', 'future', 'other-sku'],
    demands: [demand('order-2', 3, 5), demand('order-1', 2, 5)],
  };
  const out = compareFefo(input);
  assert.deepEqual(out.fefo.demandBalances.map(order => order.demandId), ['order-1', 'order-2']);
  assert.deepEqual(out.fefo.demandBalances.flatMap(order => order.allocations.map(a => a.lotId)),
    ['earlier', 'A', 'Z', 'later', 'null']);
  assert.equal(out.fefo.allocated, 5);
  for (const id of ['expired', 'blocked', 'future', 'other-sku']) {
    assert.equal(out.fefo.lotBalances.find(lot => lot.lotId === id).used, 0);
  }
  assert.deepEqual(compareFefo({ ...input, lots: [...input.lots].reverse(), demands: [...input.demands].reverse() }), out);
  balances({ ...out, peps: out.fefo });
});

test('FEFO uses the same paired waiting rules, including no served pairs', () => {
  const input = {
    until: 5,
    lots: [item('older', 1, 0, { expiresAt: 10 }), item('newer', 1, 1, { expiresAt: 4 }), item('fallback', 1, 5)],
    currentLotOrder: ['older', 'newer', 'fallback'],
    demands: [demand('a', 1, 2), demand('b', 1, 4)],
  };
  const out = compareFefo(input);
  assert.deepEqual(out.comparison, {
    allocatedDelta: 0, matchedUnits: 2, currentMatchedMeanWaitMinutes: 0.5,
    fefoMatchedMeanWaitMinutes: 0, matchedMeanWaitDeltaMinutes: -0.5,
  });
  balances({ ...out, peps: out.fefo });
  const empty = compareFefo({ until: 5, lots: [], currentLotOrder: [], demands: [demand('a', 1, 2)] });
  assert.deepEqual(empty.comparison, {
    allocatedDelta: 0, matchedUnits: 0, currentMatchedMeanWaitMinutes: null,
    fefoMatchedMeanWaitMinutes: null, matchedMeanWaitDeltaMinutes: null,
  });
  balances({ ...empty, peps: empty.fefo });
});

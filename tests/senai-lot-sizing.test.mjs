// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateLots } from '../tools/senai/lot-sizing.mjs';

test('separates complete lots, surplus and shortage on either side of a batch boundary', () => {
  assert.deepEqual(calculateLots(59, 20), { fullLots: 2, remainder: 19, shortfall: 1 });
  assert.deepEqual(calculateLots(60, 20), { fullLots: 3, remainder: 0, shortfall: 0 });
  assert.deepEqual(calculateLots(61, 20), { fullLots: 3, remainder: 1, shortfall: 19 });
});

test('zero units leave no partial lot; unit-sized lots consume all units', () => {
  assert.deepEqual(calculateLots(0, 20), { fullLots: 0, remainder: 0, shortfall: 0 });
  assert.deepEqual(calculateLots(21, 1), { fullLots: 21, remainder: 0, shortfall: 0 });
});

test('partial first lot retains units and computes how many are missing', () => {
  assert.deepEqual(calculateLots(1, 20), { fullLots: 0, remainder: 1, shortfall: 19 });
});

test('rejects negative, fractional, nonnumeric and unsafe values; lot size cannot be zero', () => {
  for (const bad of [-1, 1.2, '20', NaN, Infinity, undefined, 2 ** 53, 20n]) {
    assert.throws(() => calculateLots(bad, 20), RangeError);
    assert.throws(() => calculateLots(20, bad), RangeError);
  }
  assert.throws(() => calculateLots(20, 0), RangeError);
});

test('conserves units and does not overflow near the safe-integer bound', () => {
  const max = Number.MAX_SAFE_INTEGER;
  assert.deepEqual(calculateLots(max, 20), { fullLots: 450359962737049, remainder: 11, shortfall: 9 });
  assert.deepEqual(calculateLots(max, max), { fullLots: 1, remainder: 0, shortfall: 0 });
  assert.deepEqual(calculateLots(max, max - 1), { fullLots: 1, remainder: 1, shortfall: max - 2 });
  for (let units = 0; units <= 128; units += 1) {
    for (let size = 1; size <= 32; size += 1) {
      const { fullLots, remainder, shortfall } = calculateLots(units, size);
      assert.equal(fullLots * size + remainder, units);
      assert.ok(remainder >= 0 && remainder < size);
      assert.equal(remainder + shortfall, remainder ? size : 0);
    }
  }
});

test('maximum safe integer units with lot size one are fully consumed', () => {
  assert.deepEqual(calculateLots(Number.MAX_SAFE_INTEGER, 1), {
    fullLots: Number.MAX_SAFE_INTEGER,
    remainder: 0,
    shortfall: 0,
  });
});

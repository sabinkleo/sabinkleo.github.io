// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reconcileLocation } from '../tools/senai/bosch-observations.mjs';

const policy = { asOfMs: 2000, maxAgeMs: 100 };
const event = (slot, observedAtMs) => ({ slot, observedAtMs });
const result = (events) => reconcileLocation(events, policy);
const latest = (slot, observedAtMs) => ({ slot, observedAtMs, ageMs: 2000 - observedAtMs });

test('no observations never confirms a location', () => {
  assert.deepEqual(result([]), { state: 'UNOBSERVED', confirmedSlot: null, latestKnown: null });
});

test('newest observation wins even if records arrive out of order', () => {
  assert.deepEqual(result([event('B03', 1990), event('B02', 1950)]),
    { state: 'CURRENT', confirmedSlot: 'B03', latestKnown: latest('B03', 1990) });
});

test('exact expiration boundary is stale; one millisecond before remains current', () => {
  assert.equal(result([event('B01', 1901)]).state, 'CURRENT');
  assert.deepEqual(result([event('B01', 1900)]),
    { state: 'STALE', confirmedSlot: null, latestKnown: latest('B01', 1900) });
});

test('duplicated identical reports do not create a conflict', () => {
  assert.equal(result([event('B03', 1990), event('B03', 1990)]).confirmedSlot, 'B03');
});

test('simultaneous incompatible newest slots have no confirmed or last-known slot', () => {
  const input = [event('B02', 1990), event('B01', 1970), event('B03', 1990)];
  const expected = { state: 'CONFLICT', confirmedSlot: null, latestKnown: null,
    conflict: { slots: ['B02', 'B03'], observedAtMs: 1990, ageMs: 10 } };
  assert.deepEqual(result(input), expected);
  assert.deepEqual(result([...input].reverse()), expected);
});

test('an older conflict does not override a fresh single observation', () => {
  assert.equal(result([event('B01', 1950), event('B02', 1950), event('B03', 1980)]).confirmedSlot, 'B03');
});

test('an expired conflict does not become a stale single location', () => {
  const outcome = result([event('B01', 1700), event('B02', 1700)]);
  assert.equal(outcome.state, 'CONFLICT');
  assert.equal(outcome.latestKnown, null);
  assert.equal(outcome.confirmedSlot, null);
});

test('future, invalid timestamps and empty slots fail closed', () => {
  for (const input of [event('B01', 2001), event('B01', NaN), event('  ', 1999)]) {
    assert.throws(() => result([event('B02', 1998), input]), TypeError);
  }
  assert.throws(() => reconcileLocation([], { ...policy, maxAgeMs: 0 }), TypeError);
});

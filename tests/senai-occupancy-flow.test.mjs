// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeOccupancyFlow } from '../tools/senai/occupancy-flow.mjs';

const e = (eventId, direction, second, scopeId = 'SINTETICO') => ({
  scopeId, eventId: String(eventId), direction,
  timestamp: '2026-12-21T12:00:' + String(second).padStart(2, '0') + '.000Z',
});
const inAt = (id, second) => e(id, 'ARRIVAL', second);
const outAt = (id, second) => e(id, 'DEPARTURE', second);
const roll = (events, options) => summarizeOccupancyFlow(events, {
  scopeId: 'SINTETICO', gapThresholdMs: 3000, ...options,
});

test('five arrivals minus three departures is two, across shuffled input', () => {
  const events = [
    inAt(1, 1), inAt(2, 2), outAt(3, 3), inAt(4, 4),
    inAt(5, 5), outAt(6, 6), inAt(7, 7), outAt(8, 8),
  ];
  const actual = roll(Object.freeze([...events].reverse().map(Object.freeze)));
  assert.deepEqual(actual, roll(events));
  assert.equal(actual.arrivals, 5);
  assert.equal(actual.departures, 3);
  assert.equal(actual.observedBalance, 2);
  assert.equal(actual.appliedCount, 8);
  assert.equal(actual.coverage, 'NO_DETECTED_GAPS');
});

test('counts exact replay once, but never merges IDs with conflicting content', () => {
  const first = inAt('same', 1);
  const out = roll([first, { ...first }, outAt('other', 2)]);
  assert.equal(out.arrivals, 1);
  assert.equal(out.replayedCount, 1);
  assert.equal(out.observedBalance, 0);
  assert.throws(() => roll([first, outAt('same', 1)]), /ID reused/);
  assert.throws(() => roll([first, inAt('same', 2)]), /ID reused/);
});

test('strict gap threshold flags silence without imputing a movement or loss', () => {
  const a = inAt('a', 1), b = inAt('b', 4), c = outAt('c', 10);
  const out = roll([c, b, a, { ...b }]);
  assert.equal(out.coverage, 'OBSERVATION_GAPS');
  assert.deepEqual(out.gaps, [{ from: b.timestamp, to: c.timestamp, elapsedMs: 6000 }]);
  assert.equal(out.observedBalance, 1);
  assert.equal(out.arrivals, 2);
  assert.equal(out.departures, 1);
  assert.equal(out.replayedCount, 1);
  assert.equal(roll([c, b, a], { gapThresholdMs: 6000 }).gaps.length, 0);
});

test('an impossible prefix fails even if a later arrival would repair the final total', () => {
  assert.throws(() => roll([inAt('later', 5), outAt('earlier', 1)]), /become negative/);
  assert.equal(roll([inAt('later', 5), outAt('earlier', 1)], { openingBalance: 1 }).observedBalance, 1);
});

test('simultaneous same-direction observations count; simultaneous opposites fail closed', () => {
  const a = inAt('a', 1), b = inAt('b', 1);
  assert.deepEqual(roll([a, b]), roll([b, a]));
  assert.equal(roll([a, b]).observedBalance, 2);
  const c = outAt('c', 1);
  for (const events of [[a, c], [c, a]]) {
    assert.throws(() => roll(events, { openingBalance: 1 }), /opposite.*ambiguous/);
  }
});

test('requires explicit coverage threshold and treats empty batch as unobserved', () => {
  assert.throws(() => summarizeOccupancyFlow([], { scopeId: 'SINTETICO' }), /gap threshold/);
  assert.throws(() => roll([], { gapThresholdMs: 0 }), /gap threshold/);
  assert.equal(roll([], { openingBalance: 3 }).coverage, 'NO_OBSERVATIONS');
  assert.equal(roll([], { openingBalance: 3 }).observedBalance, 3);
});

test('rejects malformed observation, normalized dates and scope contamination', () => {
  assert.throws(() => roll([{ ...inAt(1, 1), quantity: 10 }]), /closed observation/);
  assert.throws(() => roll([e('cross', 'ARRIVAL', 1, 'OTHER')]), /another scope/);
  assert.throws(() => roll([{ ...inAt(1, 1), timestamp: '2026-02-30T12:00:00.000Z' }]), /Invalid UTC/);
  assert.throws(() => roll([{ ...inAt(1, 1), timestamp: '2026-12-21T12:00:00' }]), /canonical UTC/);
});

test('checks a safe nonnegative opening balance and fails on observed overflow', () => {
  for (const openingBalance of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => roll([], { openingBalance }), /opening balance/);
  }
  assert.throws(() => roll([inAt(1, 1)], { openingBalance: Number.MAX_SAFE_INTEGER }), /overflow/);
});

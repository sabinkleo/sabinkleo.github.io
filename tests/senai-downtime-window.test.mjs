// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeDowntime } from '../tools/senai/downtime-window.mjs';

const stop = (kind, startMinute, endMinute) => ({ kind, startMinute, endMinute });
const summarize = (stops, extra = {}) => summarizeDowntime({
  startMinute: 0, endMinute: 100, coverage: 'complete', stops, ...extra,
});

test('synthetic 1335 - 180 = 1155; hypothesis stays explicit', () => {
  const r = summarize([stop('planned', 0, 45), stop('unplanned', 100, 280)],
    { endMinute: 1380, coverage: 'hypothesis' });
  assert.equal(r.coverage, 'hypothesis');
  assert.equal(r.eligibleMinutes, 1335);
  assert.equal(r.lostMinutes, 180);
  assert.equal(r.availableMinutes, 1155);
  assert.equal((r.availability * 100).toFixed(2), '86.52');
});

test('half-open bounds exclude neighbors and clip crossing stops', () => {
  const r = summarize([stop('unplanned', -10, 0), stop('unplanned', 100, 120),
    stop('unplanned', -2, 5), stop('unplanned', 90, 101)]);
  assert.equal(r.lostMinutes, 15);
});

test('duplicate and intersecting stops are unioned; planned time takes precedence', () => {
  const a = stop('unplanned', 15, 45);
  const r = summarize([a, a, stop('unplanned', 30, 70),
    stop('planned', 10, 20), stop('planned', 15, 25), stop('planned', 40, 50)]);
  assert.equal(r.plannedMinutes, 25);
  assert.equal(r.eligibleMinutes, 75);
  assert.equal(r.lostMinutes, 35);
  assert.equal(r.availableMinutes, 40);
});

test('default incomplete coverage reports known loss but no final KPI', () => {
  const r = summarizeDowntime({ startMinute: 0, endMinute: 100,
    stops: [stop('unplanned', 80, 100)] });
  assert.equal(r.status, 'incomplete');
  assert.equal(r.observedUnplannedMinutes, 20);
  assert.equal(r.lostMinutes, null);
  assert.equal(r.availability, null);
});

test('complete window entirely planned has no eligible minutes or percentage', () => {
  const r = summarize([stop('planned', -1, 101), stop('unplanned', 0, 100)]);
  assert.equal(r.status, 'zero-eligible');
  assert.equal(r.eligibleMinutes, 0);
  assert.equal(r.lostMinutes, 0);
  assert.equal(r.availability, null);
});

test('complete without downtime has full availability', () => {
  assert.equal(summarize([]).availability, 1);
});

test('rejects invalid intervals, coverage and unknown stop types', () => {
  assert.throws(() => summarize([], { endMinute: 0 }), RangeError);
  assert.throws(() => summarize([], { coverage: 'unknown' }), TypeError);
  assert.throws(() => summarize([stop('unplanned', 2, 1)]), RangeError);
  assert.throws(() => summarize([stop('unknown', 1, 2)]), TypeError);
});

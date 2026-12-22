import assert from 'node:assert/strict';
import test from 'node:test';
import { compareResourceIntervals, summarizeResourceIntervals } from '../tools/senai/resource-intervals.mjs';

const at = seconds => new Date(Date.UTC(2026, 0, 1, 0, 0, seconds)).toISOString();
const r = (seconds, value, extra = {}) => ({ at: at(seconds), value, ...extra });
const input = (readings, options = {}) => ({
  scope: 'synthetic-line-a',
  unit: 'kWh',
  window: { start: at(0), end: at(30) },
  maxGapMs: 10_000,
  readings,
  ...options,
});
const full = [r(0, 24), r(10, 25), r(20, 27), r(30, 30)];

test('report has explicit window, unit, scope and correct total for complete coverage', () => {
  const source = input(full);
  const report = summarizeResourceIntervals(source);
  assert.deepEqual(report.window, source.window);
  assert.equal(report.scope, source.scope);
  assert.equal(report.unit, source.unit);
  assert.equal(report.observedDelta, 6);
  assert.equal(report.durationMs, 30_000);
  assert.equal(report.observedMs, 30_000);
  assert.equal(report.unknownMs, 0);
});

test('zero measured change and missing observations differ', () => {
  const measured = summarizeResourceIntervals(input(full.map(point => ({ ...point, value: 24 }))));
  const missing = summarizeResourceIntervals(input([]));
  assert.equal(measured.observedDelta, 0);
  assert.equal(missing.observedDelta, null);
  assert.equal(missing.unknownMs, 30_000);
  assert.equal(missing.unknownMsByReason.missing_boundary, 30_000);
});

test('input order and duplicate replay do not affect the report or mutate the readings', () => {
  const data = Object.freeze([...full, { ...full[1], reset: false }].reverse().map(Object.freeze));
  assert.deepEqual(summarizeResourceIntervals(input(data)), summarizeResourceIntervals(input(full)));
});

test('conflicts at the same canonical timestamp reject a differing value or reset marker', () => {
  for (const duplicate of [r(10, 26), r(10, 25, { reset: true })]) {
    assert.throws(() => summarizeResourceIntervals(input([...full, duplicate])), /conflicting readings/);
  }
});

test('does not interpolate across boundaries, including with readings outside the window', () => {
  const result = summarizeResourceIntervals(input([r(-5, 0), r(5, 1), r(15, 3), r(25, 4), r(35, 5)]));
  assert.equal(result.observedDelta, 3);
  assert.equal(result.observedMs, 20_000);
  assert.equal(result.unknownMsByReason.missing_boundary, 10_000);
});

test('null interior reading prevents bridging the missing sample', () => {
  const result = summarizeResourceIntervals(input([r(0, 0), r(10, null), r(20, 100), r(30, 103)]));
  assert.equal(result.observedDelta, 3);
  assert.equal(result.observedMs, 10_000);
  assert.equal(result.unknownMsByReason.missing_reading, 20_000);
});

test('gap exceeding the declared tolerance is unknown; exact threshold is allowed', () => {
  const result = summarizeResourceIntervals(input([r(0, 0), r(20, 100), r(30, 102)]));
  assert.equal(result.observedDelta, 2);
  assert.equal(result.unknownMsByReason.gap, 20_000);
});

test('declared reset excludes its incoming interval even when the reading rises', () => {
  const result = summarizeResourceIntervals(input([r(0, 19), r(10, 25, { reset: true }), r(20, 27), r(30, 30)]));
  assert.equal(result.observedDelta, 5);
  assert.equal(result.unknownMsByReason.reset, 10_000);
  assert.equal(result.unknownMs, 10_000);
});

test('decrease implies an unobserved reset and the fresh value anchors the next interval', () => {
  const result = summarizeResourceIntervals(input([r(0, 19), r(10, 3), r(20, 7), r(30, 9)]));
  assert.equal(result.observedDelta, 6);
  assert.equal(result.unknownMsByReason.decrease, 10_000);
});

test('unknown reasons partition unobserved duration without double-counting', () => {
  const result = summarizeResourceIntervals(input([r(2, null), r(15, 12, { reset: true }), r(25, 16)]));
  assert.equal(result.unknownMs, 20_000);
  assert.equal(Object.values(result.unknownMsByReason).reduce((a, b) => a + b, 0), 20_000);
  assert.equal(result.unknownMsByReason.reset, 13_000);
});

test('invalid timestamps, readings, units and windows fail closed', () => {
  for (const bad of ['2026-01-01T00:00:00Z', '2026-01-01T00:00:00.000+00:00', '2026-02-30T00:00:00.000Z']) {
    assert.throws(() => summarizeResourceIntervals(input([{ at: bad, value: 1 }])), /canonical UTC/);
  }
  for (const bad of [-1, NaN, Infinity, '24', undefined]) {
    assert.throws(() => summarizeResourceIntervals(input([r(0, bad)])), /nonnegative/);
  }
  assert.throws(() => summarizeResourceIntervals(input([r(0, null, { reset: true })])), /observed value/);
  assert.throws(() => summarizeResourceIntervals(input([r(0, 1, { unit: 'L' })])), /must match report/);
  assert.throws(() => summarizeResourceIntervals(input([r(0, 1, { scope: 'other' })])), /must match report/);
  assert.throws(() => summarizeResourceIntervals(input(full, { unit: '' })), /unit/);
  assert.throws(() => summarizeResourceIntervals(input(full, { window: { start: at(0), end: at(0) } })), /must be after/);
  assert.throws(() => summarizeResourceIntervals(input(full, { maxGapMs: 0 })), /maxGapMs/);
});

test('comparison returns signed observed difference only on the same complete window', () => {
  const candidate = [r(0, 2), r(10, 3), r(20, 4), r(30, 5)];
  const result = compareResourceIntervals(input(full), input(candidate));
  assert.equal(result.comparable, true);
  assert.equal(result.observedDifference, -3);
  assert.equal(Object.hasOwn(result, 'savings'), false);
});

test('comparison refuses mismatched units, scopes, windows and coverage policies', () => {
  for (const [diff, reason] of [
    [{ unit: 'L' }, 'unit_mismatch'],
    [{ scope: 'synthetic-line-b' }, 'scope_mismatch'],
    [{ window: { start: at(0), end: at(20) } }, 'window_mismatch'],
    [{ maxGapMs: 20_000 }, 'coverage_policy_mismatch'],
  ]) {
    const result = compareResourceIntervals(input(full), input(full, diff));
    assert.equal(result.comparable, false);
    assert.equal(result.reason, reason);
    assert.equal(result.observedDifference, null);
  }
});

test('comparison refuses incomplete coverage even when both duration totals match', () => {
  const a = [r(0, 1), r(10, 3)];
  const b = [r(20, 11), r(30, 14)];
  const result = compareResourceIntervals(input(a), input(b));
  assert.equal(result.baseline.observedMs, result.candidate.observedMs);
  assert.equal(result.comparable, false);
  assert.equal(result.reason, 'unknown_coverage');
  assert.equal(result.observedDifference, null);
});

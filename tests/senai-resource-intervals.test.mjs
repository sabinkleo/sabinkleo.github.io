// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { compareResourceIntensity, compareResourceIntervals, summarizeResourceIntervals } from '../tools/senai/resource-intervals.mjs';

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

const output = (meter, quantity, options = {}) => ({
  scope: meter.scope, unit: 'piece', window: { ...meter.window }, quantity, ...options,
});

test('resource intensity can rise despite a lower absolute observed total', () => {
  const baseline = input([r(0, 100), r(600, 103), r(1200, 106), r(1800, 109), r(2400, 112)],
    { window: { start: at(0), end: at(2400) }, maxGapMs: 600_000 });
  const candidate = input([r(0, 40), r(600, 42), r(1200, 45), r(1800, 47), r(2400, 50)],
    { window: baseline.window, maxGapMs: 600_000 });
  const baseOutput = output(baseline, 12);
  const nextOutput = output(candidate, 5);
  const original = structuredClone([baseline, candidate, baseOutput, nextOutput]);
  const result = compareResourceIntensity(baseline, candidate, baseOutput, nextOutput);
  assert.deepEqual([baseline, candidate, baseOutput, nextOutput], original);
  assert.deepEqual(result, {
    comparable: true,
    reason: null,
    resourceComparison: compareResourceIntervals(baseline, candidate),
    outputUnit: 'piece',
    baselineQuantity: 12,
    candidateQuantity: 5,
    baselineIntensity: 1,
    candidateIntensity: 2,
    observedIntensityDifference: 1,
  });
  assert.equal(result.resourceComparison.observedDifference, -2);
  assert.equal(Object.hasOwn(result, 'savings'), false);
  const equalOutput = compareResourceIntensity(baseline, candidate, baseOutput, output(candidate, 12));
  assert.equal(equalOutput.observedIntensityDifference, 10 / 12 - 1);
});

test('resource intensity separates measured zero consumption from zero or unknown output', () => {
  const baseline = input(full);
  const zeroUse = input(full.map(point => ({ ...point, value: 24 })));
  const result = compareResourceIntensity(baseline, zeroUse, output(baseline, 3), output(zeroUse, 3));
  assert.equal(result.comparable, true);
  assert.equal(result.baselineIntensity, 2);
  assert.equal(result.candidateIntensity, 0);
  assert.equal(result.observedIntensityDifference, -2);
  for (const [a, b, reason] of [
    [null, 3, 'unknown_output'], [3, null, 'unknown_output'], [null, null, 'unknown_output'],
    [0, 3, 'zero_output'], [3, 0, 'zero_output'], [0, 0, 'zero_output'], [0, null, 'unknown_output'],
  ]) {
    const blocked = compareResourceIntensity(baseline, zeroUse, output(baseline, a), output(zeroUse, b));
    assert.equal(blocked.comparable, false);
    assert.equal(blocked.reason, reason);
    assert.equal(blocked.resourceComparison.comparable, true);
    assert.deepEqual([blocked.baselineIntensity, blocked.candidateIntensity, blocked.observedIntensityDifference], [null, null, null]);
  }
});

test('resource intensity requires compatible output scope, window and unit and keeps meter reason precedence', () => {
  const baseline = input(full);
  for (const [options, reason] of [
    [{ scope: 'other' }, 'output_scope_mismatch'],
    [{ window: { start: at(0), end: at(20) } }, 'output_window_mismatch'],
    [{ unit: 'kg' }, 'output_unit_mismatch'],
  ]) {
    for (const side of ['baseline', 'candidate']) {
      const a = output(baseline, 3, side === 'baseline' ? options : {});
      const b = output(baseline, 3, side === 'candidate' ? options : {});
      const result = compareResourceIntensity(baseline, baseline, a, b);
      assert.equal(result.comparable, false);
      assert.equal(result.reason, reason);
      assert.equal(result.outputUnit, reason === 'output_unit_mismatch' ? null : 'piece');
      assert.deepEqual([result.baselineIntensity, result.candidateIntensity, result.observedIntensityDifference], [null, null, null]);
    }
  }
  const mismatches = [
    [input(full, { scope: 'other' }), 'scope_mismatch'],
    [input(full, { unit: 'L' }), 'unit_mismatch'],
    [input(full, { window: { start: at(0), end: at(20) } }), 'window_mismatch'],
    [input(full, { maxGapMs: 20_000 }), 'coverage_policy_mismatch'],
    [input([r(0, 24), r(10, null), r(30, 30)]), 'unknown_coverage'],
    [input([r(0, 24), r(10, 25, { reset: true }), r(20, 27), r(30, 30)]), 'unknown_coverage'],
    [input([]), 'unknown_coverage'],
  ];
  for (const [candidate, reason] of mismatches) {
    const result = compareResourceIntensity(baseline, candidate, output(baseline, null), output(candidate, 0, { unit: 'kg' }));
    assert.equal(result.comparable, false);
    assert.equal(result.reason, reason);
    assert.deepEqual(result.resourceComparison, compareResourceIntervals(baseline, candidate));
    assert.deepEqual([result.baselineIntensity, result.candidateIntensity, result.observedIntensityDifference], [null, null, null]);
  }
});

test('resource intensity rejects malformed counts and output evidence explicitly', () => {
  const baseline = input(full);
  const valid = output(baseline, 3);
  const compare = invalid => compareResourceIntensity(baseline, baseline, valid, invalid);
  for (const q of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, Infinity, NaN, '3', undefined]) {
    assert.throws(() => compare(output(baseline, q)), /output.quantity/);
  }
  for (const invalid of [
    null, [], { ...valid, scope: '' }, { ...valid, unit: ' piece ' },
    { ...valid, window: undefined }, { ...valid, window: { start: 'bad', end: at(30) } },
    { ...valid, window: { start: at(30), end: at(0) } },
  ]) assert.throws(() => compare(invalid), /output/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeInspection, summarizeInspectionByCheck } from '../tools/senai/inspection-evidence.mjs';

const plan = [{ itemId: 'ITEM-A', requiredChecks: ['MARK', 'SURFACE'] }, {
  itemId: 'ITEM-B', requiredChecks: ['MARK'],
}];
const event = (eventId, itemId, checkId, result, evidenceRef = null) =>
  ({ eventId, itemId, checkId, result, evidenceRef });

test('requires a plan and rejects events for checks outside it', () => {
  assert.throws(() => summarizeInspection([], []), /plan.*empty/i);
  assert.throws(() => summarizeInspection(plan, [event('e1', 'ITEM-A', 'EXTRA', 'PASS', 'PHOTO-A')]),
    /outside.*plan/i);
  assert.throws(() => summarizeInspection([{ itemId: 'ITEM-A', requiredChecks: [] }], []), /required.*empty/i);
  assert.throws(() => summarizeInspection([plan[0], plan[0]], []), /duplicate.*item/i);
  assert.throws(() => summarizeInspection([{ itemId: 'A', requiredChecks: ['X', 'X'] }], []), /duplicate.*check/i);
});

test('rejects getters on plan and observation records without executing them', () => {
  let calls = 0;
  const getter = () => { calls += 1; return 'ITEM-A'; };
  const planWithGetter = { requiredChecks: ['MARK'] };
  Object.defineProperty(planWithGetter, 'itemId', { get: getter, enumerable: true });
  assert.throws(() => summarizeInspection([planWithGetter], []), /data properties/i);
  const observationWithGetter = { itemId: 'ITEM-A', checkId: 'MARK', result: 'PASS' };
  Object.defineProperty(observationWithGetter, 'eventId', { get: getter, enumerable: true });
  assert.throws(() => summarizeInspection([plan[0]], [observationWithGetter]), /data properties/i);
  const optionalGetter = { eventId: 'e1', itemId: 'ITEM-A', checkId: 'MARK', result: 'PASS' };
  Object.defineProperty(optionalGetter, 'evidenceRef', { get: getter, enumerable: true });
  assert.throws(() => summarizeInspection([plan[0]], [optionalGetter]), /data properties/i);
  assert.equal(calls, 0);
});

test('accepts valid data records with null prototypes and preserves inspection output', () => {
  const nullPlanRow = Object.assign(Object.create(null), { itemId: 'ITEM-A', requiredChecks: ['MARK'] });
  const nullObservation = Object.assign(Object.create(null), {
    eventId: 'e1', itemId: 'ITEM-A', checkId: 'MARK', result: 'PASS', evidenceRef: 'PHOTO-A',
  });
  const out = summarizeInspection([nullPlanRow], [nullObservation]);
  assert.equal(out.items[0].status, 'PASS');
  assert.equal(out.items[0].disposition, 'NOT_RECORDED');
});

test('missing check or missing evidence is UNKNOWN and does not pass the item', () => {
  const r = summarizeInspection(plan, [event('e1', 'ITEM-A', 'MARK', 'PASS')]);
  assert.deepEqual(r.itemTotals, { total: 2, pass: 0, fail: 0, unknown: 2 });
  assert.deepEqual(r.checkTotals, { total: 3, pass: 0, fail: 0, unknown: 3 });
  assert.deepEqual(r.items[0].checks.map(c => c.reason), ['INCOMPLETE_EVIDENCE', 'NO_OBSERVATION']);
});

test('pass requires evidence for every check; fail is an observation, not disposition', () => {
  const r = summarizeInspection(plan, [
    event('e1', 'ITEM-A', 'MARK', 'PASS', 'PHOTO-A'),
    event('e2', 'ITEM-A', 'SURFACE', 'PASS', 'PHOTO-B'),
    event('e3', 'ITEM-B', 'MARK', 'FAIL', 'PHOTO-C'),
  ]);
  assert.deepEqual(r.itemTotals, { total: 2, pass: 1, fail: 1, unknown: 0 });
  assert.deepEqual(r.checkTotals, { total: 3, pass: 2, fail: 1, unknown: 0 });
  assert.deepEqual(r.items.map(i => i.status), ['PASS', 'FAIL']);
  assert.deepEqual(r.items.map(i => i.disposition), ['NOT_RECORDED', 'NOT_RECORDED']);
});

test('exact normalized replay is idempotent; reused ID with changed payload fails', () => {
  const e = event('e1', 'ITEM-A', 'MARK', 'PASS', 'PHOTO-A');
  const distinct = summarizeInspection(plan, [e]);
  const replayed = summarizeInspection(plan, [e, { ...e }]);
  assert.deepEqual(replayed.items, distinct.items);
  assert.deepEqual(replayed.checkTotals, distinct.checkTotals);
  assert.deepEqual(replayed.eventTotals, { unique: 1, replays: 1 });
  assert.throws(() => summarizeInspection(plan, [e, { ...e, evidenceRef: 'PHOTO-B' }]), /event ID conflict/i);
  const { evidenceRef: _, ...omitted } = event('e2', 'ITEM-A', 'SURFACE', 'UNKNOWN');
  assert.deepEqual(summarizeInspection(plan, [omitted, { ...omitted, evidenceRef: null }]).eventTotals,
    { unique: 1, replays: 1 });
});

test('contradictory supported evidence is UNKNOWN, independent of order', () => {
  const es = [
    event('e1', 'ITEM-A', 'MARK', 'PASS', 'PHOTO-A'),
    event('e2', 'ITEM-A', 'MARK', 'FAIL', 'PHOTO-B'),
    event('e3', 'ITEM-A', 'SURFACE', 'PASS', 'PHOTO-C'),
  ];
  const out = summarizeInspection(plan, es);
  assert.equal(out.items[0].status, 'UNKNOWN');
  assert.equal(out.items[0].checks[0].reason, 'CONFLICTING_OBSERVATIONS');
  assert.deepEqual(out, summarizeInspection([...plan].reverse(), [...es].reverse()));
});

test('does not infer a failure from an evidence-free report or a pass from ambiguous reports', () => {
  const r = summarizeInspection(plan, [
    event('e1', 'ITEM-A', 'MARK', 'FAIL'),
    event('e2', 'ITEM-A', 'MARK', 'PASS', 'PHOTO-A'),
    event('e3', 'ITEM-A', 'SURFACE', 'UNKNOWN', 'PHOTO-B'),
    event('e4', 'ITEM-B', 'MARK', 'FAIL', 'PHOTO-C'),
    event('e5', 'ITEM-B', 'MARK', 'UNKNOWN'),
  ]);
  assert.deepEqual(r.items.flatMap(i => i.checks.map(c => c.status)), ['UNKNOWN', 'UNKNOWN', 'FAIL']);
  assert.equal(r.items[0].status, 'UNKNOWN');
});

test('rejects invalid tokens, result/disposition fields, and ambiguous sparse input', () => {
  const valid = event('e1', 'ITEM-A', 'MARK', 'PASS', 'PHOTO-A');
  for (const replacement of [
    { result: 'APPROVED' }, { disposition: 'RELEASED' }, { evidenceRef: '' },
    { evidenceRef: 'https://host.example/material' }, { itemId: ' ITEM-A' }, { evidenceRef: 42 },
  ]) assert.throws(() => summarizeInspection(plan, [{ ...valid, ...replacement }]));
  assert.throws(() => summarizeInspection(plan, Array(1)));
  assert.throws(() => summarizeInspection([{ itemId: 'ITEM-A', requiredChecks: Array(1) }], []));
});

test('multiple reports neither multiply planned checks nor hide a supported failure', () => {
  const r = summarizeInspection(plan, [
    event('e1', 'ITEM-A', 'MARK', 'FAIL', 'PHOTO-A'),
    event('e2', 'ITEM-A', 'MARK', 'FAIL', 'PHOTO-B'),
  ]);
  assert.deepEqual(r.itemTotals, { total: 2, pass: 0, fail: 1, unknown: 1 });
  assert.deepEqual(r.checkTotals, { total: 3, pass: 0, fail: 1, unknown: 2 });
  assert.equal(r.items[0].checks[0].observationCount, 2);
  assert.equal(r.items[0].disposition, 'NOT_RECORDED');
});

test('per-check triage distinguishes concentrated failures despite identical global totals', () => {
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma input.
  const input = ['I1', 'I2', 'I3'].map(itemId => ({ itemId, requiredChecks: ['MARK', 'SURFACE'] }));
  const before = structuredClone(input);
  function fixture(failed) {
    const observed = input.slice(0, 2).flatMap((row, i) => row.requiredChecks.map((checkId, j) =>
      event('E' + i + j, row.itemId, checkId, checkId === failed ? 'FAIL' : 'PASS', 'P' + i + j)));
    const observations = [...observed, { ...observed[0] }];
    const untouched = structuredClone(observations);
    const report = summarizeInspectionByCheck(input, observations);
    assert.deepEqual(observations, untouched);
    assert.deepEqual(input, before);
    assert.deepEqual(report, summarizeInspectionByCheck([...input].reverse(), [...observations].reverse()));
    assert.deepEqual(report.byCheck, summarizeInspectionByCheck(input, observed).byCheck);
    assert.equal(report.evidence, 'synthetic-inspection');
    assert.deepEqual(report.itemTotals, { total: 3, pass: 0, fail: 2, unknown: 1 });
    assert.deepEqual(report.checkTotals, { total: 6, pass: 2, fail: 2, unknown: 2 });
    assert.deepEqual(report.eventTotals, { unique: 4, replays: 1 });
    const original = summarizeInspection(input, observations);
    for (const name of ['itemTotals', 'checkTotals', 'eventTotals']) assert.deepEqual(report[name], original[name]);
    assert.equal(Object.hasOwn(report, 'items'), false);
    assert.doesNotMatch(JSON.stringify(report), /"eventId"|"evidenceRef"|"disposition"/);
    return report.byCheck;
  }
  const row = (checkId, fail) => ({
    checkId, total: 3, pass: 2 - fail, fail, unknown: 1, determinate: 2,
    determinateFailureRate: fail / 2,
    unknownReasons: { NO_OBSERVATION: 1, INCOMPLETE_EVIDENCE: 0, CONFLICTING_OBSERVATIONS: 0 },
  });
  assert.deepEqual(fixture('MARK'), [row('MARK', 2), row('SURFACE', 0)]);
  assert.deepEqual(fixture('SURFACE'), [row('SURFACE', 2), row('MARK', 0)]);
});

test('per-check unknown reasons are separate; no determinate checks means null rate', () => {
  const input = ['I1', 'I2', 'I3'].map(itemId => ({ itemId, requiredChecks: ['MARK'] }));
  const report = summarizeInspectionByCheck(input, [
    event('e1', 'I1', 'MARK', 'PASS', 'P1'),
    event('e2', 'I1', 'MARK', 'FAIL', 'P2'),
    event('e3', 'I2', 'MARK', 'PASS'),
  ]);
  assert.deepEqual(report.byCheck, [{
    checkId: 'MARK', total: 3, pass: 0, fail: 0, unknown: 3, determinate: 0,
    determinateFailureRate: null,
    unknownReasons: { NO_OBSERVATION: 1, INCOMPLETE_EVIDENCE: 1, CONFLICTING_OBSERVATIONS: 1 },
  }]);
  assert.equal(report.checkTotals.unknown, 3);
  assert.equal(report.checkTotals.fail, 0);
});

test('per-check rankings tie by ID and count only planned checks across heterogeneous items', () => {
  const input = [
    { itemId: 'I1', requiredChecks: ['Z', 'A'] },
    { itemId: 'I2', requiredChecks: ['Z'] },
    { itemId: 'I3', requiredChecks: ['A', 'X'] },
  ];
  const observations = [
    event('e1', 'I1', 'Z', 'FAIL', 'P1'),
    event('e2', 'I1', 'A', 'FAIL', 'P2'),
    event('e3', 'I2', 'Z', 'PASS', 'P3'),
    event('e4', 'I3', 'A', 'UNKNOWN', 'P4'),
  ];
  const report = summarizeInspectionByCheck(input, observations);
  assert.deepEqual(report.byCheck.map(row => row.checkId), ['A', 'Z', 'X']);
  assert.deepEqual(report.byCheck.map(row => [row.total, row.pass, row.fail, row.unknown, row.determinate,
    row.determinateFailureRate]), [[2, 0, 1, 1, 1, 1], [2, 1, 1, 0, 2, 0.5], [1, 0, 0, 1, 0, null]]);
  for (const key of ['total', 'pass', 'fail', 'unknown']) {
    assert.equal(report.byCheck.reduce((n, row) => n + row[key], 0), report.checkTotals[key]);
  }
  for (const row of report.byCheck) {
    assert.equal(row.determinate + row.unknown, row.total);
    assert.equal(Object.values(row.unknownReasons).reduce((n, count) => n + count, 0), row.unknown);
  }
  assert.throws(() => summarizeInspectionByCheck(input, [event('e9', 'I3', 'Z', 'FAIL', 'P5')]), /outside.*plan/i);
  assert.throws(() => summarizeInspectionByCheck([], []), /plan.*empty/i);
});

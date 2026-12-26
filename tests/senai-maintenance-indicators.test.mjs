// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeMaintenanceIndicators as summarize } from '../tools/senai/maintenance-indicators.mjs';
import { summarizeDowntime } from '../tools/senai/downtime-window.mjs';

const span = (startMinute, endMinute) => ({ startMinute, endMinute });
const failed = (failureId, code, startMinute, endMinute, flags = {}) => ({
  failureId, code, startMinute, endMinute, onsetObserved: true, repairObserved: true, ...flags,
});
const scenario = (options = {}) => ({
  ...span(0, 120), observation: [span(0, 120)], planned: [], failures: [], ...options,
});

test('matches existing availability on complete coverage and excludes planned time', () => {
  const options = scenario({ planned: [span(0, 30)], failures: [failed('A', 'CODE-A', 30, 90)] });
  const report = summarize(options);
  const current = summarizeDowntime({ ...span(0, 120), coverage: 'complete',
    stops: [{ ...span(0, 30), kind: 'planned' }, { ...span(30, 90), kind: 'unplanned' }] });
  assert.equal(report.observedAvailability, current.availability);
  assert.equal(report.observedAvailability, 1 / 3);
  assert.equal(report.observedPlannedMinutes, 30);
  assert.equal(report.observedLostMinutes, 60);
  assert.equal(report.repair.observedOnsets, 1);
  assert.equal(report.repair.mttrMinutes, 60);
  assert.equal(report.repair.mtbfMinutes, null);
});

test('sensor gaps do not become loss or runtime and incomplete repairs leave the MTTR sample', () => {
  const report = summarize(scenario({
    endMinute: 100, observation: [span(40, 80), span(0, 20)],
    failures: [failed('A', 'CODE-B', 10, 30), failed('B', 'CODE-A', 42, 50), failed('C', null, 75, 120),
      failed('D', 'CODE-B', 31, 35)],
  }));
  assert.equal(report.coverage, 'PARTIAL');
  assert.equal(report.observedMinutes, 60);
  assert.equal(report.unobservedMinutes, 40);
  assert.equal(report.observedLostMinutes, 23);
  assert.equal(report.observedAvailableMinutes, 37);
  assert.equal(report.observedAvailability, 37 / 60);
  assert.deepEqual(report.repair, { observedOnsets: 3, completeCount: 1, censoredCount: 2,
    withoutEligibleEvidenceCount: 1, mttrMinutes: 8, mtbfMinutes: null, mtbfStatus: 'NOT_ESTIMATED_FROM_WINDOW' });
  assert.deepEqual(report.recordedCodes.map(x => x.code), ['CODE-A', 'CODE-B', null]);
  assert.equal(report.recordedCodes.reduce((sum, x) => sum + x.observedLostMinutes, 0), report.observedLostMinutes);
});

test('clamps both sides and excludes a repair at the half-open right boundary', () => {
  const report = summarize(scenario({ observation: [span(-45, 160)], failures: [
    failed('A', 'CODE', -10, 5), failed('B', 'CODE', 110, 120), failed('C', 'CODE', 120, 140),
  ] }));
  assert.equal(report.observedMinutes, 120);
  assert.equal(report.observedLostMinutes, 15);
  assert.equal(report.repair.observedOnsets, 1);
  assert.equal(report.repair.censoredCount, 2);
  assert.equal(report.repair.completeCount, 0);
  assert.equal(report.repair.mttrMinutes, null);
});

test('unmeasured and all-planned windows do not imply perfect availability', () => {
  const unmeasured = summarize(scenario({ observation: [], failures: [failed('A', 'CODE', 5, 15)] }));
  assert.equal(unmeasured.coverage, 'UNOBSERVED');
  assert.equal(unmeasured.observedAvailableMinutes, 0);
  assert.equal(unmeasured.observedLostMinutes, 0);
  assert.equal(unmeasured.observedAvailability, null);
  assert.equal(unmeasured.repair.mttrMinutes, null);
  assert.equal(unmeasured.repair.withoutEligibleEvidenceCount, 1);
  const planned = summarize(scenario({ planned: [span(-1, 130)], failures: [failed('A', 'CODE', 5, 15)] }));
  assert.equal(planned.observedEligibleMinutes, 0);
  assert.equal(planned.observedAvailability, null);
  assert.equal(planned.repair.observedOnsets, 0);
});

test('partial repair evidence is censored while adjacent and overlapping observation merge', () => {
  const report = summarize(scenario({
    observation: [span(15, 35), span(0, 15), span(30, 45)],
    failures: [failed('A', 'CODE-A', 8, 18), failed('B', 'CODE-A', 30, 37, { repairObserved: false })],
  }));
  assert.equal(report.observedMinutes, 45);
  assert.equal(report.repair.completeCount, 1);
  assert.equal(report.repair.censoredCount, 1);
  assert.equal(report.repair.mttrMinutes, 10);
});

test('counts one exact replay, rejects conflicting or overlapping episodes, and preserves input', () => {
  const first = Object.freeze(failed('A', 'CODE', 10, 20));
  const data = Object.freeze([first, Object.freeze({ ...first })]);
  assert.equal(summarize(scenario({ failures: data })).repair.observedOnsets, 1);
  assert.throws(() => summarize(scenario({ failures: [first, failed('A', 'OTHER', 10, 20)] })), /Conflicting failure ID/);
  assert.throws(() => summarize(scenario({ failures: [first, failed('B', 'CODE', 15, 30)] })), /Overlapping failures/);
});

test('planned overlap is removed from lost minutes, not silently cut out of measured repair elapsed time', () => {
  const report = summarize(scenario({ planned: [span(15, 20)], failures: [failed('A', 'RECORDED', 10, 25)] }));
  assert.equal(report.observedLostMinutes, 10);
  assert.equal(report.repair.mttrMinutes, 15);
  assert.equal(report.recordedCodes[0].code, 'RECORDED');
});

test('rejects malformed window, coverage interval and missing observation flags', () => {
  assert.throws(() => summarize(scenario({ endMinute: 0 })), /report interval/);
  assert.throws(() => summarize(scenario({ observation: [span(9, 9)] })), /observation interval/);
  assert.throws(() => summarize(scenario({ failures: [failed('A', null, 1, 8, { repairObserved: undefined })] })), /failure evidence/);
});

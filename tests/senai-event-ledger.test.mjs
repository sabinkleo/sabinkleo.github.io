import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeEventLedger as summarize } from '../tools/senai/event-ledger.mjs';

const e = (eventId, entityId, type, second, scopeId = 'LAB') => ({
  scopeId, eventId, entityId, type,
  timestamp: '2026-12-21T12:00:' + String(second).padStart(2, '0') + '.000Z',
});
const q = e('q', 'JOB-1', 'QUEUED', 1);
const s = e('s', 'JOB-1', 'STARTED', 5);
const f = e('f', 'JOB-1', 'FINISHED', 12);
const report = (...events) => summarize('LAB', events);

test('rebuilds shuffled histories with wait and execution kept separate', () => {
  const events = Object.freeze([f, s, q].map(Object.freeze));
  const out = summarize('LAB', events);
  assert.deepEqual(out, report(q, s, f));
  assert.deepEqual(out.counts, { queued: 0, started: 0, finished: 1 });
  assert.deepEqual(out.jobs, [{
    entityId: 'JOB-1', state: 'FINISHED', queuedAt: q.timestamp,
    startedAt: s.timestamp, finishedAt: f.timestamp, waitMs: 4000, executionMs: 7000,
  }]);
});

test('idempotent replay is per event, not per job', () => {
  const out = report(s, q, { ...s }, f, { ...s });
  assert.equal(out.acceptedCount, 3);
  assert.equal(out.replayedCount, 2);
  assert.deepEqual(out.jobs, report(q, s, f).jobs);
});

test('same ID plus changed payload is rejected regardless of order', () => {
  for (const changed of [
    { ...q, entityId: 'JOB-2' },
    { ...q, timestamp: s.timestamp },
    { ...q, type: 'STARTED' },
  ]) {
    assert.throws(() => report(q, changed), /Event ID reused/);
    assert.throws(() => report(changed, q), /Event ID reused/);
  }
});

test('rejects mixed scopes, even coincident IDs; distinct runs remain independent', () => {
  const other = e('q', 'JOB-1', 'QUEUED', 1, 'OTHER');
  assert.throws(() => report(q, other), /Mixed event scopes/);
  assert.equal(summarize('OTHER', [other]).replayedCount, 0);
});

test('missing predecessors and repeated transitions fail closed', () => {
  for (const events of [[s], [q, f], [q, s, e('s2', 'JOB-1', 'STARTED', 7)], [q, s, f, e('f2', 'JOB-1', 'FINISHED', 15)]]) {
    assert.throws(() => summarize('LAB', events), /Invalid or missing transition/);
  }
});

test('out-of-order arrival is accepted but impossible chronology is not', () => {
  assert.throws(() => report(q, e('early', 'JOB-1', 'STARTED', 0)), /Invalid or missing transition/);
});

test('same timestamp is ambiguous within a job but not across jobs', () => {
  assert.throws(() => report(q, { ...s, timestamp: q.timestamp }), /Ambiguous timestamp tie/);
  assert.equal(report(q, e('q2', 'JOB-2', 'QUEUED', 1)).jobs.length, 2);
});

test('remaining stages stay open with null durations and stable ID ordering', () => {
  const out = report(e('q2', 'JOB-2', 'QUEUED', 1), s, q);
  assert.deepEqual(out.counts, { queued: 1, started: 1, finished: 0 });
  assert.deepEqual(out.jobs.map(({ entityId, waitMs, executionMs }) => [entityId, waitMs, executionMs]), [
    ['JOB-1', 4000, null], ['JOB-2', null, null],
  ]);
  assert.deepEqual(report().jobs, []);
});

test('rejects unzoned, uncanonical, and calendar-normalized timestamps', () => {
  for (const timestamp of ['2026-12-21T12:00:00', '2026-12-21T12:00:00Z', '2026-02-30T12:00:00.000Z', '2026-12-21T24:00:00.000Z']) {
    assert.throws(() => report({ ...q, timestamp }), /timestamp/);
  }
  assert.equal(report({ ...q, timestamp: '2024-02-29T12:00:00.000Z' }).jobs.length, 1);
});

test('rejects unexpected fields, unrecognized types and non-data accessors', () => {
  assert.throws(() => report({ ...q, metadata: {} }), /closed event record/);
  assert.throws(() => report({ ...q, type: 'ABANDONED' }), /Invalid event type/);
  assert.throws(() => report({ ...q, eventId: '' }), /Invalid eventId/);
  const accessor = { ...q, get eventId() { throw new Error('should not run'); } };
  assert.throws(() => report(accessor), /Invalid event field/);
});

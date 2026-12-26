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

test('rejects accessor and missing own slots without invoking getters and reports each index', () => {
  let reads = 0;
  // atZero começa sem itens. Procure um push para descobrir como a lista cresce.
  const atZero = [];
  Object.defineProperty(atZero, '0', { get() { reads += 1; return q; } });
  atZero.length = 1;
  assert.throws(() => summarize('LAB', atZero), (error) => error instanceof TypeError && error.eventIndex === 0);
  const atOne = [q];
  Object.defineProperty(atOne, '1', { get() { reads += 1; return s; } });
  atOne.length = 2;
  assert.throws(() => summarize('LAB', atOne), (error) => error instanceof TypeError && error.eventIndex === 1);
  assert.equal(reads, 0);
});

test('rejects holes and inherited getter slots without invoking getters', () => {
  let reads = 0;
  const sparse = [q, , s];
  assert.throws(() => summarize('LAB', sparse), (error) => error instanceof TypeError && error.eventIndex === 1);
  const prototype = Object.create(Array.prototype);
  Object.defineProperty(prototype, '1', { get() { reads += 1; return s; } });
  const inherited = [q, undefined];
  delete inherited[1];
  Object.setPrototypeOf(inherited, prototype);
  inherited.length = 2;
  assert.throws(() => summarize('LAB', inherited), (error) => error instanceof TypeError && error.eventIndex === 1);
  assert.equal(reads, 0);
});

test('ignores overridden entries and iterator on empty and nonempty arrays', () => {
  let calls = 0;
  const empty = [];
  Object.defineProperty(empty, 'entries', { value() { calls += 1; throw new Error('entries'); } });
  Object.defineProperty(empty, Symbol.iterator, { value() { calls += 1; throw new Error('iterator'); } });
  assert.deepEqual(summarize('LAB', empty), report());
  const nonempty = [q];
  Object.defineProperty(nonempty, 'entries', { value() { calls += 1; throw new Error('entries'); } });
  Object.defineProperty(nonempty, Symbol.iterator, { value() { calls += 1; throw new Error('iterator'); } });
  assert.deepEqual(summarize('LAB', nonempty), report(q));
  assert.equal(calls, 0);
});

test('accepts frozen arrays and replay through own index descriptors', () => {
  const batch = Object.freeze([q, { ...q }]);
  const out = summarize('LAB', batch);
  assert.equal(out.acceptedCount, 1);
  assert.equal(out.replayedCount, 1);
  assert.deepEqual(out, report(q, { ...q }));
});

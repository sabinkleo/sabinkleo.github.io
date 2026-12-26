// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { EVENT_CSV_LIMITS } from '../tools/senai/event-ledger-csv.mjs';

const script = fileURLToPath(new URL('../tools/senai/event-ledger-cli.mjs', import.meta.url));
const fixture = fileURLToPath(new URL('../tools/senai/event-ledger-synthetic.csv', import.meta.url));
const header = 'scopeId,eventId,entityId,type,timestamp';
const row = 'FIXED-SCOPE,PRIVATE-EVENT,PRIVATE-JOB,QUEUED,2026-12-21T12:00:00.000Z';
const run = (args, input) => spawnSync(process.execPath, [script, ...args], {
  input, encoding: 'utf8', timeout: 15_000,
});
const report = {
  acceptedCount: 6, replayedCount: 1, counts: { queued: 1, started: 1, finished: 1 },
  waitMs: { count: 2, minMs: 5000, maxMs: 8000 },
  executionMs: { count: 1, minMs: 11000, maxMs: 11000 },
};

test('opens the actual bundled demo and the same local file explicitly', () => {
  for (const args of [['--demo'], ['--scope', 'LAB', fixture]]) {
    const result = run(args);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
    assert.deepEqual(JSON.parse(result.stdout), report);
    assert.doesNotMatch(result.stdout, /LAB|ENTREGA|ESTOQUE|SERVICO/);
  }
});

test('stdin explicit and default return a summary without scope, event, job or timestamp', () => {
  for (const args of [['--scope', 'FIXED-SCOPE', '-'], ['--scope', 'FIXED-SCOPE']]) {
    const result = run(args, '\ufeff' + header + '\r\n' + row + '\r\n');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
    const output = JSON.parse(result.stdout);
    assert.deepEqual(output.counts, { queued: 1, started: 0, finished: 0 });
    assert.deepEqual(output.waitMs, { count: 0, minMs: null, maxMs: null });
    assert.deepEqual(output.executionMs, { count: 0, minMs: null, maxMs: null });
    assert.doesNotMatch(result.stdout, /FIXED-SCOPE|PRIVATE-|2026-12-21/);
  }
});

test('validation errors are line-addressed and do not echo cells', () => {
  const result = run(['--scope', 'FIXED-SCOPE'], header + '\n' + row + '\n' + row.replace('QUEUED', 'STARTED'));
  assert.equal(result.status, 3);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^EVENT: Linha 3:/);
  assert.doesNotMatch(result.stderr, /FIXED-SCOPE|PRIVATE-|2026-12-21/);
});

test('invalid UTF-8 is rejected instead of silently inserting replacement characters', () => {
  const result = run(['--scope', 'LAB'], Buffer.from([0xc3, 0x28]));
  assert.equal(result.status, 3);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^ENCODING: Linha 1:/);
});

test('oversized stdin is rejected during the bounded read', () => {
  const result = run(['--scope', 'LAB'], Buffer.alloc(EVENT_CSV_LIMITS.bytes + 1, 65));
  assert.equal(result.status, 3);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^SIZE_LIMIT: Linha 1:/);
  assert.ok(result.stderr.length < 100);
});

test('unreadable files and directories give a generic I/O code without path', () => {
  for (const path of [fixture + '.PRIVATE-MISSING', new URL('..', import.meta.url).pathname]) {
    const result = run(['--scope', 'LAB', path]);
    assert.equal(result.status, 4);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^INPUT_IO:/);
    assert.doesNotMatch(result.stderr, /PRIVATE-MISSING|\/workspace|\/tmp/);
  }
});

test('usage invalid and help successful, without leaking arguments', () => {
  const invalid = run(['--scope', 'INVALID PRIVATE']);
  assert.equal(invalid.status, 2);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /^ARGUMENTS:/);
  assert.doesNotMatch(invalid.stderr, /PRIVATE/);
  const help = run(['--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--demo/);
  assert.match(help.stdout, /stdin/);
});

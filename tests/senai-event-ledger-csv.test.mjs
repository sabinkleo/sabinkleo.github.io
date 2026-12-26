import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeEventLedger } from '../tools/senai/event-ledger.mjs';
import { EVENT_CSV_LIMITS, EventCsvError, summarizeEventCsv } from '../tools/senai/event-ledger-csv.mjs';

const header = 'scopeId,eventId,entityId,type,timestamp';
const t1 = '2026-12-21T12:00:02.000Z';
const t2 = '2026-12-21T12:00:07.000Z';
const t3 = '2026-12-21T12:00:18.000Z';
const q = 'LAB,e1,JOB,QUEUED,' + t1;
const s = 'LAB,e2,JOB,STARTED,' + t2;
const f = 'LAB,e3,JOB,FINISHED,' + t3;
const analyze = (content) => summarizeEventCsv('LAB', content);
const input = (...lines) => [header, ...lines].join('\n');
// Ao chamar rejects, o primeiro argumento chega como text. Siga esse nome até a próxima operação.
function rejects(text, code, line, message) {
  assert.throws(() => analyze(text), (error) => {
    assert.ok(error instanceof EventCsvError);
    assert.equal(error.code, code);
    assert.equal(error.line, line);
    assert.match(error.message, new RegExp('^Linha ' + line + ': '));
    if (message) assert.match(error.message, message);
    assert.doesNotMatch(error.message, /PRIVATE-DATA|2026-12-21/);
    return true;
  });
}

test('accepts BOM, CRLF, quoted columns and final terminator', () => {
  const quoted = '"LAB","e2","JOB","STARTED","' + t2 + '"';
  const text = '\ufeff' + [header, f, quoted, q, s, ''].join('\r\n');
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma docs.
  const docs = [f, s, q, s].map((row) =>
    Object.fromEntries(header.split(',').map((key, i) => [key, row.split(',')[i]])));
  assert.deepEqual(analyze(text), summarizeEventLedger('LAB', docs));
  const out = analyze(text);
  assert.equal(out.replayedCount, 1);
  assert.equal(out.jobs[0].waitMs, 5_000);
  assert.equal(out.jobs[0].executionMs, 11_000);
});

test('requires the exact header/order and five columns per data row', () => {
  rejects('', 'HEADER', 1);
  rejects(header.replace('scopeId,eventId', 'eventId,scopeId'), 'HEADER', 1);
  rejects(input(q, q + ',PRIVATE-DATA'), 'FIELD_COUNT', 3);
  rejects(input(q, 'LAB,x,JOB,QUEUED'), 'FIELD_COUNT', 3);
  rejects(input(q, '', s), 'FIELD_COUNT', 3);
  assert.deepEqual(analyze(header + '\n').jobs, []);
});

test('decodes escaped quotes before closed event validation; no cell echoed', () => {
  rejects(input('LAB,"PRIVATE-DATA""QUOTED",JOB,QUEUED,' + t1), 'EVENT', 2, /identificador do evento/);
  rejects(input('LAB,"PRIVATE-DATA,COMMA",JOB,QUEUED,' + t1), 'EVENT', 2, /identificador do evento/);
});

test('fails closed on malformed quotes, trailing characters, or lone CR', () => {
  rejects(input('LAB,x"PRIVATE-DATA",JOB,QUEUED,' + t1), 'QUOTE', 2);
  rejects(input('LAB,"PRIVATE-DATA"x,JOB,QUEUED,' + t1), 'QUOTE', 2);
  rejects(input('LAB,"PRIVATE-DATA'), 'QUOTE', 2);
  rejects(header + '\r' + q, 'NEWLINE', 1);
});

test('tracks the physical start line of a quoted multi-line record', () => {
  const text = header + '\r\n' + q + '\r\n' + 'LAB,e4,"PRIVATE-DATA\r\nJOB",QUEUED,' + t1;
  rejects(text, 'EVENT', 3, /identificador do item/);
});

test('reports physical line for scope, canonical timestamp and conflicting replay', () => {
  rejects(input(q, s, f.replace('LAB', 'PRIVATE-DATA')), 'EVENT', 4, /outro escopo/);
  rejects(input(q, s.replace(t2, 'PRIVATE-DATA')), 'EVENT', 3, /formato UTC/);
  rejects(input(q, s, q.replace('JOB', 'PRIVATE-DATA')), 'EVENT', 4, /reutilizado/);
});

test('reports the source row when sorted history has invalid transition or tie', () => {
  rejects(input(f, q), 'EVENT', 2, /transição/);
  rejects(input(s.replace(t2, t1), q), 'EVENT', 2, /empate/);
});

test('enforces byte, row and field caps before applying any batch', () => {
  rejects('é'.repeat(EVENT_CSV_LIMITS.bytes / 2 + 1), 'SIZE_LIMIT', 1);
  rejects(input('LAB,' + 'x'.repeat(EVENT_CSV_LIMITS.fieldCodeUnits + 1) + ',JOB,QUEUED,' + t1), 'FIELD_LIMIT', 2);
  const accepted = input(...Array(EVENT_CSV_LIMITS.events).fill(q));
  assert.equal(analyze(accepted).replayedCount, EVENT_CSV_LIMITS.events - 1);
  rejects(accepted + '\n' + q, 'ROW_LIMIT', EVENT_CSV_LIMITS.events + 2);
});

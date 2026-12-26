// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { comparePlans } from '../tools/senai/jtekt-cohort.mjs';

const incoming = ['P06', 'P07', 'P08', 'P09', 'P10'];
const before = { assigned: ['P06', 'P07', 'P08'], overflow: ['P09', 'P10'] };
const after = { assigned: ['P10', 'P09', 'P08', 'P07', 'P06'], overflow: [] };

test('conserves the same cohort and identifies recovered IDs', () => {
  assert.deepEqual(comparePlans(incoming, before, after), {
    total: 5, before: { assigned: 3, overflow: 2 },
    after: { assigned: 5, overflow: 0 },
    recovered: ['P09', 'P10'], regressed: [], netAssigned: 2,
  });
});

test('detects cohort substitutions even if counts match', () => {
  assert.throws(() => comparePlans(incoming, before, {
    assigned: ['P06', 'P07', 'P08', 'P09', 'P11'], overflow: [],
  }), /after.*fora da coorte.*P11/);
});

test('rejects duplicate within one bucket or across buckets', () => {
  assert.throws(() => comparePlans(incoming, before, {
    assigned: ['P06', 'P06', 'P07', 'P08', 'P09', 'P10'], overflow: [],
  }), /after.*duplicado.*P06/);
  assert.throws(() => comparePlans(incoming, {
    assigned: ['P06', 'P07', 'P08'], overflow: ['P08', 'P09', 'P10'],
  }, after), /before.*duplicado.*P08/);
});

test('rejects lost arrivals and repeated demand', () => {
  assert.throws(() => comparePlans(incoming, before, {
    assigned: incoming.slice(0, 4), overflow: [],
  }), /after.*faltando.*P10/);
  assert.throws(() => comparePlans([...incoming, 'P10'], before, after), /incoming.*duplicado.*P10/);
});

test('counts improvements and regressions separately, in stable order', () => {
  const mixed = { assigned: ['P10', 'P08', 'P06'], overflow: ['P09', 'P07'] };
  const a = comparePlans(incoming.slice().reverse(), before, mixed);
  assert.deepEqual(a.recovered, ['P10']);
  assert.deepEqual(a.regressed, ['P07']);
  assert.equal(a.netAssigned, 0);
});

test('rejects malformed manifests and requires both buckets', () => {
  assert.throws(() => comparePlans([], before, after), /incoming/);
  assert.throws(() => comparePlans([null], before, after), /incoming/);
  assert.throws(() => comparePlans(incoming, before, { assigned: incoming }), /after\.overflow/);
});

test('runs the checked synthetic example as a CLI', () => {
  const report = JSON.parse(execFileSync(process.execPath, [
    new URL('../tools/senai/jtekt-cohort.mjs', import.meta.url).pathname, '--demo',
  ], { encoding: 'utf8' }));
  assert.equal(report.total, 5);
  assert.equal(report.after.overflow, 0);
  assert.deepEqual(report.recovered, ['P09', 'P10']);
});

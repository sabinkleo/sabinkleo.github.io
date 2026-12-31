import test from 'node:test';
import assert from 'node:assert/strict';
import { checks, checklist, calculate } from '../assets/tools.mjs';

test('checklist rejects holes, unknown values and incorrect lengths', () => {
  assert.equal(checks.length, 6);
  for (const answers of [Array(6), ['yes'], ['yes', 'yes', 'yes', 'yes', 'yes', 'bad']]) {
    assert.throws(() => checklist(answers), /Respostas inválidas/);
  }
  assert.deepEqual(checklist(['yes', 'no', 'unknown', 'na', 'yes', 'na']), {
    confirmed: 2, applicable: 4, failed: [1], unknown: [2]
  });
  assert.deepEqual(checklist(Array(6).fill('na')), {
    confirmed: 0, applicable: 0, failed: [], unknown: []
  });
});

test('all three inconsistent funnel comparisons identify affected fields', () => {
  for (const [data, fields] of [
    [{ contacts: 2, qualified: 3 }, ['contacts', 'qualified']],
    [{ qualified: 2, customers: 3 }, ['qualified', 'customers']],
    [{ contacts: 2, customers: 3 }, ['contacts', 'customers']]
  ]) {
    assert.throws(() => calculate(data), error => {
      assert.match(error.message, /mesma coorte/);
      assert.deepEqual(error.fields, fields);
      return true;
    });
  }
});

test('invalid amounts and counts identify their field', () => {
  for (const [field, value] of [
    ['spend', '-1'], ['spend', '1e3'], ['contacts', '1.5'],
    ['qualified', Infinity], ['customers', Number.MAX_SAFE_INTEGER + 1], ['revenue', ' ']
  ]) {
    assert.throws(() => calculate({ [field]: value }), error => {
      assert.deepEqual(error.fields, [field]);
      return true;
    });
  }
});

test('partial and zero data remain distinct from valid zero ratios', () => {
  const partial = calculate({ spend: '0', contacts: '5', qualified: '0', customers: '0', revenue: '' });
  assert.equal(partial.cpl.value, 0);
  assert.equal(partial.qualification.value, 0);
  assert.equal(partial.cpql.reason, 'sem oportunidades');
  assert.equal(partial.conversion.reason, 'sem oportunidades');
  assert.equal(partial.roas.reason, 'dado não preenchido');
  assert.equal(calculate({ spend: 0, revenue: 0 }).roas.reason, 'gasto zero');
});

test('example metrics preserve full precision until presentation', () => {
  const r = calculate({ spend: '300', contacts: '12', qualified: '6', customers: '2', revenue: '900' });
  assert.deepEqual([r.cpl.value, r.cpql.value, r.customerCost.value, r.qualification.value, r.conversion.value, r.roas.value],
    [25, 50, 150, 0.5, 1 / 3, 3]);
});

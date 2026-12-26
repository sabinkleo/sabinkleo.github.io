// Aqui test vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assessPolicyOpportunity } from '../tools/senai/policy-opportunity.mjs';

const lot = (id, arrivedAt, expiresAt = null, sku = 'A') => ({ id, sku, qty: 2, arrivedAt, expiresAt });
const order = (id, requestedAt, sku = 'A') => ({ id, sku, qty: 2, requestedAt });

function example({ until = 8, oldExpires = 10, newExpires = 4 } = {}) {
  return {
    until,
    lots: [lot('old', 0, oldExpires), lot('new', 1, newExpires), lot('fallback', 8)],
    demands: [order('one', 2), order('two', 4)],
    currentLotOrder: ['new', 'old', 'fallback'],
  };
}

test('policy already configured as PEPS is a true tie, not a justification to buy instrumentation', () => {
  const input = example();
  input.currentLotOrder = ['old', 'new', 'fallback'];
  const before = structuredClone(input);
  const out = assessPolicyOpportunity(input);
  assert.deepEqual(input, before);
  assert.equal(out.evidence, 'synthetic-simulation');
  assert.deepEqual(out.cohort, { lots: 3, demands: 2, stockUnits: 6, demandedUnits: 4 });
  assert.equal(out.metrics.signal, 'tie');
  assert.equal(out.metrics.netFulfilledUnits, 0);
  assert.equal(out.metrics.pairedUnits, 4);
  assert.equal(out.metrics.pepsMinusCurrentPairedMeanWaitMinutes, 0);
  assert.equal(out.next, 'do-not-switch-from-this-fixture');
  assert.ok(out.options.every(option => option.assumedCost === null));
  assert.equal(out.economics.realizedGainsCents, null);
});

test('adversarial: newer lot expires sooner, so PEPS increases paired wait with equal fulfillment', () => {
  const out = assessPolicyOpportunity(example());
  assert.equal(out.metrics.netFulfilledUnits, 0);
  assert.equal(out.metrics.pairedUnits, 4);
  assert.equal(out.metrics.currentPairedMeanWaitMinutes, 0);
  assert.equal(out.metrics.pepsPairedMeanWaitMinutes, 2);
  assert.equal(out.metrics.pepsMinusCurrentPairedMeanWaitMinutes, 2);
  assert.equal(out.metrics.signal, 'regression');
  assert.equal(out.next, 'do-not-switch-from-this-fixture');
});

test('adversarial at earlier horizon: equal paired wait does not hide a loss of fulfillment', () => {
  const out = assessPolicyOpportunity(example({ until: 4 }));
  assert.equal(out.metrics.netFulfilledUnits, -2);
  assert.equal(out.metrics.lostUnitsByOrder, 2);
  assert.equal(out.metrics.pairedUnits, 2);
  assert.equal(out.metrics.pepsMinusCurrentPairedMeanWaitMinutes, 0);
  assert.equal(out.metrics.signal, 'regression');
});

test('two SKUs: equal net fulfillment can still swap two units of service across orders', () => {
  const input = example({ until: 4 });
  input.lots.push(lot('b-old', 0, 4, 'B'), lot('b-new', 1, 10, 'B'));
  input.demands.push(order('b-one', 2, 'B'), order('b-two', 4, 'B'));
  input.currentLotOrder.push('b-new', 'b-old');
  const out = assessPolicyOpportunity(input);
  assert.equal(out.metrics.netFulfilledUnits, 0);
  assert.equal(out.metrics.gainedUnitsByOrder, 2);
  assert.equal(out.metrics.lostUnitsByOrder, 2);
  assert.equal(out.metrics.signal, 'trade-off');
  assert.equal(out.next, 'do-not-switch-from-this-fixture');
});

test('favorable fixture leads to shadow then a process pilot only if confirmed, not to digital by default', () => {
  const out = assessPolicyOpportunity(example({ oldExpires: 4, newExpires: 10 }));
  assert.equal(out.metrics.pairedUnits, 4);
  assert.equal(out.metrics.pepsMinusCurrentPairedMeanWaitMinutes, -2);
  assert.equal(out.metrics.signal, 'favorable');
  assert.equal(out.next, 'shadow-then-physical-pilot-if-confirmed');
  assert.equal(out.economics.realizedGainsCents, null);
});

test('three option costs are independent inputs; no direct benefit or payback invented for shadow', () => {
  const assumptions = {
    periods: 3, valueCentsPerUnitMinute: 2,
    costs: {
      processOrderTags: { setupCents: 1000, perPeriodCents: 51 },
      digitalValidation: { setupCents: 9000, perPeriodCents: 250 },
      shadowReplay: { setupCents: 240, perPeriodCents: 20 },
    },
  };
  const out = assessPolicyOpportunity(example(), assumptions);
  const [tags, digital, shadow] = out.options;
  assert.equal(tags.assumedCost.totalCents, 1153);
  assert.equal(tags.assumedCost.breakEvenSavedUnitMinutesPerPeriod, 193);
  assert.equal(digital.assumedCost.totalCents, 9750);
  assert.equal(digital.assumedCost.breakEvenSavedUnitMinutesPerPeriod, 1625);
  assert.equal(shadow.assumedCost.totalCents, 300);
  assert.equal(shadow.assumedCost.breakEvenSavedUnitMinutesPerPeriod, null);
  assert.equal(out.metrics.signal, 'regression');
  assert.equal(out.economics.source, 'hypothetical-inputs-only');
  assert.equal(out.economics.realizedGainsCents, null);
});

test('no served pair means unmeasurable wait, not zero minutes or savings', () => {
  const input = { until: 4, lots: [], demands: [order('one', 2)], currentLotOrder: [] };
  const out = assessPolicyOpportunity(input);
  assert.equal(out.metrics.pairedUnits, 0);
  assert.equal(out.metrics.pepsMinusCurrentPairedMeanWaitMinutes, null);
  assert.equal(out.next, 'do-not-switch-from-this-fixture');
});

test('invalid economic assumptions fail explicitly; value omission leaves break-even unknown', () => {
  const costs = { processOrderTags: { setupCents: 6, perPeriodCents: 1 } };
  assert.throws(() => assessPolicyOpportunity(example(), { periods: 0, costs }), /períodos/);
  assert.throws(() => assessPolicyOpportunity(example(), { periods: 1, valueCentsPerUnitMinute: 0, costs }), /valor hipotético/);
  assert.throws(() => assessPolicyOpportunity(example(), { periods: 1, costs: { unexpected: {} } }), /opção desconhecida/);
  assert.throws(() => assessPolicyOpportunity(example(), { periods: Number.MAX_SAFE_INTEGER, costs }), /intervalo seguro/);
  const out = assessPolicyOpportunity(example(), { periods: 1, costs });
  assert.equal(out.options[0].assumedCost.totalCents, 7);
  assert.equal(out.options[0].assumedCost.breakEvenSavedUnitMinutesPerPeriod, null);
});

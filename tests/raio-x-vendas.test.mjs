import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../raio-x-vendas/index.html', import.meta.url), 'utf8');
function script(id) {
  const match = html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'));
  assert.ok(match, 'script ' + id + ' must exist');
  return match[1];
}
const calculation = script('raio-x-calculo');
const interfaceScript = script('raio-x-interface');
const defaults = {
  leads: 120, missed: 25, recovery: 100, close: 20, ticket: 1200,
  margin: 40, ads: 1500, source: 'no', stage: 'no', follow: 'no'
};
function getCalculator() {
  const context = { window: {} };
  vm.runInNewContext(calculation, context);
  return context.window.RaioXCalculo.calculate;
}
function createPage({ clipboard = true, secure = true, search = '' } = {}) {
  const fields = {};
  const events = {};
  const opened = [];
  const copied = [];
  const ids = [...Object.keys(defaults), 'validation', 'potential', 'potential-mobile',
    'unanswered', 'recovered', 'sales', 'score', 'breakeven', 'setup-breakdown',
    'media-per-lead', 'advice', 'fit', 'feedback', 'whats', 'copy'];
  for (const id of ids) {
    const handlers = {};
    fields[id] = {
      value: id in defaults ? String(defaults[id]) : '',
      textContent: '', hidden: false, disabled: true, validity: { valid: true },
      attributes: {},
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(name, handler) { handlers[name] = handler; },
      trigger(name) { handlers[name]?.(); }
    };
  }
  const window = {
    isSecureContext: secure,
    addEventListener(name, handler) { events[name] = handler; },
    open(...args) { opened.push(args); }
  };
  const navigator = clipboard ? { clipboard: { writeText: async value => { copied.push(value); } } } : {};
  const context = { window, navigator, document: { getElementById: id => fields[id] },
    location: { search }, Intl };
  vm.runInNewContext(calculation, context);
  vm.runInNewContext(interfaceScript, context);
  return { fields, events, opened, copied };
}

test('sample scenario and optional support break-even', () => {
  const result = getCalculator()(defaults);
  assert.equal(result.lost, 30);
  assert.equal(result.recovered, 30);
  assert.equal(result.sales, 6);
  assert.equal(result.contribution, 2880);
  assert.equal(result.setupBreakEven, 4);
  assert.equal(result.supportBreakEven, 4);
  assert.equal(result.mediaPerLead, 12.5);
  assert.equal(result.coversFirstMonth, true);
});

test('recovery and conversion apply in sequence and media is not attributed', () => {
  const calculate = getCalculator();
  const result = calculate({ ...defaults, recovery: 50, ads: 9000 });
  assert.equal(result.recovered, 15);
  assert.equal(result.sales, 3);
  assert.equal(result.contribution, 1440);
  assert.equal(result.mediaPerLead, 75);
  assert.equal(result.coversFirstMonth, false);
});

test('zero leads, zero margin and zero recovery have defined results', () => {
  const calculate = getCalculator();
  const noLeads = calculate({ ...defaults, leads: 0 });
  assert.equal(noLeads.contribution, 0);
  assert.equal(noLeads.mediaPerLead, null);
  const noMargin = calculate({ ...defaults, margin: 0 });
  assert.equal(noMargin.contribution, 0);
  assert.equal(noMargin.setupBreakEven, null);
  assert.equal(noMargin.supportBreakEven, null);
  assert.equal(calculate({ ...defaults, recovery: 0 }).sales, 0);
});

test('break-even rounds exact cents and basis points without an extra sale', () => {
  const calculate = getCalculator();
  assert.equal(calculate({ ...defaults, ticket: 0.35, margin: 38.72 }).supportBreakEven, 12500);
  assert.equal(calculate({ ...defaults, ticket: 2000, margin: 80 }).setupBreakEven, 1);
  const boundary = { ...defaults, leads: 10, missed: 100, recovery: 100, close: 100, ticket: 169.4, margin: 100 };
  assert.equal(calculate(boundary).coversFirstMonth, true);
  assert.equal(calculate({ ...boundary, ticket: 169.39 }).coversFirstMonth, false);
});

test('rejects absent, out-of-range, fractional-count and excess-precision values', () => {
  const calculate = getCalculator();
  for (const change of [
    { leads: -1 }, { leads: 1.1 }, { leads: 1000001 }, { missed: 101 },
    { recovery: -1 }, { close: NaN }, { margin: Infinity }, { ticket: 0.001 },
    { ads: undefined }, { ads: 10000001 }
  ]) assert.equal(calculate({ ...defaults, ...change }), null);
});

test('process score never suppresses mathematical coverage', () => {
  const result = getCalculator()({ ...defaults, leads: 1, ticket: 10000000,
    source: 'yes', stage: 'yes', follow: 'yes' });
  assert.equal(result.score, 100);
  assert.equal(result.coversFirstMonth, true);
});

test('interface clears invalid results and blocks sharing, then recovers', () => {
  const { fields, opened } = createPage();
  assert.match(fields.potential.textContent, /2\.880/);
  assert.equal(fields.whats.disabled, false);
  fields.missed.value = '';
  fields.missed.trigger('input');
  assert.equal(fields.missed.attributes['aria-invalid'], 'true');
  assert.equal(fields.validation.hidden, false);
  assert.equal(fields.potential.textContent, '—');
  assert.equal(fields.whats.disabled, true);
  fields.whats.trigger('click');
  assert.equal(opened.length, 0);
  fields.missed.value = '25';
  fields.recovery.value = '50';
  fields.recovery.trigger('change');
  assert.match(fields.potential.textContent, /1\.440/);
  assert.equal(fields.validation.hidden, true);
  assert.equal(fields.copy.disabled, false);
});

test('share and clipboard use current inputs and include process answers', async () => {
  const { fields, opened, copied } = createPage();
  fields.recovery.value = '50';
  fields.source.value = 'yes';
  // Refresh immediately before action even if no input event fired.
  fields.whats.trigger('click');
  const message = new URL(opened[0][0]).searchParams.get('text');
  assert.match(message, /Recuperação assumida: 50%/);
  assert.match(message, /Origem registrada: sim/);
  assert.match(message, /1\.440/);
  fields.copy.trigger('click');
  await Promise.resolve();
  assert.equal(copied[0], message);
  assert.equal(fields.feedback.textContent, 'Diagnóstico copiado.');
});

test('restored pages recalculate and clipboard fallback is explicit', () => {
  const { fields, events } = createPage({ clipboard: false });
  fields.leads.value = '0';
  events.pageshow();
  assert.equal(fields['media-per-lead'].textContent, '—');
  fields.copy.trigger('click');
  assert.match(fields.feedback.textContent, /indisponível/);
});

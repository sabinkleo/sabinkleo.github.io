// Totals stay in memory. Enable editing only after the calculation can run.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const total = byId('recebidos');
  const answered = byId('respondidos');
  const example = byId('exemplo');
  const result = byId('resultado');
  const missing = byId('pendentes');
  const chart = byId('arco');
  const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
  const count = value => /^\d{1,6}$/.test(value.trim()) ? Number(value) : NaN;

  const summarize = (recebidos, respondidos) => ({
    pendentes: recebidos - respondidos,
    fracaoPendente: recebidos === 0 ? null : (recebidos - respondidos) / recebidos
  });

  function calculate() {
    const all = count(total.value);
    const done = count(answered.value);
    const badTotal = !Number.isFinite(all);
    const badAnswered = !Number.isFinite(done) || done > all;
    total.setAttribute('aria-invalid', String(badTotal));
    answered.setAttribute('aria-invalid', String(badAnswered));
    result.classList.toggle('error', badTotal || badAnswered);
    if (badTotal || badAnswered) {
      missing.textContent = '—';
      chart.setAttribute('stroke-dasharray', '0 100');
      result.textContent = done > all
        ? 'O total de respondidos não pode superar o de recebidos.'
        : 'Preencha os dois campos com números inteiros de 0 a 999999.';
      return;
    }
    const { pendentes: pending, fracaoPendente } = summarize(all, done);
    const fraction = fracaoPendente ?? 0;
    missing.textContent = String(pending);
    missing.style.setProperty('--digits', String(missing.textContent.length));
    chart.setAttribute('stroke-dasharray', (100 * fraction) + ' 100');
    const ratio = fraction > 0 && fraction < .001 ? 'menos de 0,1%'
      : fraction < 1 && fraction > .999 ? 'mais de 99,9%' : percent.format(fraction);
    result.textContent = !all ? 'Nenhum pedido recebido no período.'
      : !pending ? 'Todos os pedidos receberam resposta.'
      : pending === 1 ? '1 pedido aguarda resposta (' + ratio + ').'
      : pending + ' de ' + all + ' pedidos aguardam resposta (' + ratio + ').';
  }
  function edit() {
    byId('periodo').textContent = 'Use apenas pedidos do mesmo período. Conte cada um uma vez.';
    calculate();
  }
  example.addEventListener('click', () => {
    for (const field of [total, answered]) field.value = field.defaultValue;
    byId('periodo').textContent = 'Exemplo fictício. Altere os totais para testar outro período.';
    calculate();
    total.focus();
  });
  for (const field of [total, answered]) {
    field.addEventListener('input', edit);
    field.readOnly = false;
  }
  example.hidden = false;
  byId('periodo').textContent = 'Exemplo fictício. Altere os totais para testar outro período.';
  calculate();

  // Optional native WebMCP. Only use explicit arguments, never fields or session data.
  async function registerCalculator() {
    const context = document.modelContext ?? globalThis.navigator?.modelContext;
    if (typeof context?.registerTool !== 'function') return;
    const integer = { type: 'integer', minimum: 0, maximum: 999999 };
    await context.registerTool({
      name: 'calcular_pedidos_sem_resposta',
      description: 'Calcule quantos pedidos de orçamento aguardam resposta no mesmo período e a fração pendente de 0 a 1. Sem pedidos, a fração é nula. Use somente totais.',
      inputSchema: {
        type: 'object', additionalProperties: false, required: ['recebidos', 'respondidos'],
        properties: {
          recebidos: { ...integer, description: 'Quantidade de pedidos únicos recebidos.' },
          respondidos: { ...integer, description: 'Quantos desses pedidos receberam resposta.' }
        }
      },
      annotations: { readOnlyHint: true },
      async execute(input) {
        const valid = n => Number.isInteger(n) && n >= 0 && n <= integer.maximum;
        if (!input || Object.keys(input).length !== 2 || !Object.hasOwn(input, 'recebidos')
          || !Object.hasOwn(input, 'respondidos') || !valid(input.recebidos) || !valid(input.respondidos)
          || input.respondidos > input.recebidos) throw new TypeError('Verifique os totais recebidos e respondidos.');
        return summarize(input.recebidos, input.respondidos);
      }
    });
  }
  registerCalculator().catch(() => {
    // A disabled or incompatible preview API must not block the human interface.
  });
})();

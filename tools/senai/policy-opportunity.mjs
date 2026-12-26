import { comparePeps } from './peps-compare.mjs';

const OPTIONS = [
  {
    id: 'processOrderTags',
    label: 'Etiqueta e ordem de retirada',
    role: 'small-reversible-process-pilot',
    gate: 'Medir adesão à sequência e motivos de exceção antes de implantar.',
  },
  {
    id: 'digitalValidation',
    label: 'Validação digital no momento da retirada',
    role: 'additional-control',
    gate: 'Só testar após evidência de violação recorrente e controlável mesmo com a regra simples.',
  },
  {
    id: 'shadowReplay',
    label: 'Reprocessamento em sombra',
    role: 'measurement-only',
    gate: 'Não altera a retirada; mede a diferença sobre a mesma entrada, sem contar margem.',
  },
];
const integer = x => Number.isSafeInteger(x) && x >= 0;
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const optionIds = new Set(OPTIONS.map(option => option.id));

/**
 * Custos hipotéticos em centavos de real, no mesmo período (dia/semana etc.)
 * escolhido por quem fornece as premissas. Sem cotação, desconto, receita
 * projetada ou extrapolação dos resultados do cenário sintético.
 *
 * Total em N períodos = implantação + N × recorrente.
 * Se V for o valor hipotético (centavos por unidade-minuto de espera evitada),
 * a economia mínima periódica é teto[total / (N × V)] unidade-minuto.
 * Ignora outras fontes de valor e não soma atendimento + espera em dinheiro.
 * Para o replay em sombra o ponto de equilíbrio direto não se aplica.
 */
// Ao chamar budget, o primeiro argumento chega como inputs. Siga esse nome até a próxima operação.
function budget(inputs) {
  if (inputs === undefined) return { periods: null, hypotheticalValueCentsPerUnitMinute: null, costs: new Map() };
  if (!obj(inputs) || !integer(inputs.periods) || inputs.periods === 0 ||
      Object.keys(inputs).some(k => !['periods', 'valueCentsPerUnitMinute', 'costs'].includes(k))) {
    throw new TypeError('premissas: informe períodos inteiros positivos e apenas campos reconhecidos');
  }
  const { periods, valueCentsPerUnitMinute = null, costs = {} } = inputs;
  if (valueCentsPerUnitMinute !== null && (!integer(valueCentsPerUnitMinute) || valueCentsPerUnitMinute === 0)) {
    throw new TypeError('valor hipotético: centavos inteiros positivos por unidade-minuto');
  }
  if (!obj(costs) || Object.keys(costs).some(key => !optionIds.has(key))) throw new TypeError('custos: opção desconhecida');
  const entries = new Map();
  for (const [key, value] of Object.entries(costs)) {
    if (!obj(value) || Object.keys(value).length !== 2 || !integer(value.setupCents) || !integer(value.perPeriodCents)) {
      throw new TypeError('custos: informe implantação e recorrência em centavos inteiros não negativos');
    }
    // Do not pass a rounded total into the break-even computation.
    const total = BigInt(value.setupCents) + BigInt(periods) * BigInt(value.perPeriodCents);
    if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('custos: total fora do intervalo seguro');
    let breakEven = null;
    if (key !== 'shadowReplay' && valueCentsPerUnitMinute !== null) {
      const divisor = BigInt(periods) * BigInt(valueCentsPerUnitMinute);
      breakEven = Number((total + divisor - 1n) / divisor);
    }
    entries.set(key, {
      setupCents: value.setupCents, perPeriodCents: value.perPeriodCents, totalCents: Number(total),
      breakEvenSavedUnitMinutesPerPeriod: breakEven,
    });
  }
  return { periods, hypotheticalValueCentsPerUnitMinute: valueCentsPerUnitMinute, costs: entries };
}

function signedDelta(netFulfilled, gains, losses, deltaWait) {
  const improves = netFulfilled > 0 || gains > 0 || (deltaWait !== null && deltaWait < 0);
  const worsens = netFulfilled < 0 || losses > 0 || (deltaWait !== null && deltaWait > 0);
  return worsens ? (improves ? 'trade-off' : 'regression') : improves ? 'favorable' : 'tie';
}

/**
 * Não avalia a política observada em campo: currentLotOrder é a hipótese
 * explícita de comparação (mesmas demandas, lotes, horizonte e restrições).
 * A espera usa somente unidades pareadas; a perda por pedido é mostrada
 * à parte para evitar esconder troca de atendimento atrás de totais iguais.
 */
export function assessPolicyOpportunity(scenario, assumptions) {
  const { periods, hypotheticalValueCentsPerUnitMinute, costs } = budget(assumptions);
  const sim = comparePeps(scenario);
  let gains = 0;
  let losses = 0;
  for (let i = 0; i < sim.peps.demandBalances.length; i += 1) {
    const delta = sim.peps.demandBalances[i].served - sim.current.demandBalances[i].served;
    if (delta > 0) gains += delta;
    else losses -= delta;
  }
  const { comparison } = sim;
  const verdict = signedDelta(comparison.allocatedDelta, gains, losses, comparison.matchedMeanWaitDeltaMinutes);
  const next = verdict === 'favorable' ? 'shadow-then-physical-pilot-if-confirmed' : 'do-not-switch-from-this-fixture';

  return {
    evidence: sim.evidence,
    cohort: sim.cohort,
    metrics: {
      netFulfilledUnits: comparison.allocatedDelta,
      gainedUnitsByOrder: gains,
      lostUnitsByOrder: losses,
      pairedUnits: comparison.matchedUnits,
      currentPairedMeanWaitMinutes: comparison.currentMatchedMeanWaitMinutes,
      pepsPairedMeanWaitMinutes: comparison.pepsMatchedMeanWaitMinutes,
      pepsMinusCurrentPairedMeanWaitMinutes: comparison.matchedMeanWaitDeltaMinutes,
      signal: verdict,
    },
    next,
    options: OPTIONS.map(option => ({ ...option, assumedCost: costs.get(option.id) ?? null })),
    economics: {
      source: 'hypothetical-inputs-only',
      currency: 'BRL',
      periods,
      hypotheticalValueCentsPerUnitMinute,
      realizedGainsCents: null,
    },
  };
}

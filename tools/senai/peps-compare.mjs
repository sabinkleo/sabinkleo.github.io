/**
 * SENAI #13140 — comparação contrafactual de PEPS e uma ordem atual fornecida.
 * Cenário sintético: os tempos são minutos inteiros desde o mesmo marco.
 * Validade é um filtro de elegibilidade (exclusiva no vencimento), não a
 * chave de ordenação do PEPS. Não presume regras do armazém real.
 */
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const id = val => typeof val === 'string' && val.length > 0 && val.trim() === val;
const int = (val, min = 0) => Number.isSafeInteger(val) && val >= min;
const record = val => val !== null && typeof val === 'object' && !Array.isArray(val);

// Ao chamar add, o primeiro argumento chega como a. Siga esse nome até a próxima operação.
function add(a, b) {
  const result = a + b;
  if (!Number.isSafeInteger(result)) throw new RangeError('total excede inteiro seguro');
  return result;
}

function unique(rows, label) {
  const ids = new Set(rows.map(row => row.id));
  if (ids.size !== rows.length) throw new TypeError(label + ': ID duplicado');
  return ids;
}

function prepare(input) {
  if (!record(input) || !Array.isArray(input.lots) || !Array.isArray(input.demands) ||
      !Array.isArray(input.currentLotOrder) || !int(input.until)) throw new TypeError('cenário inválido');

  const { until, currentLotOrder } = input;
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma lots.
  const lots = input.lots.map(row => {
    if (!record(row)) throw new TypeError('lote inválido');
    const { id: lotId, sku, qty, arrivedAt, expiresAt = null, blocked = false } = row;
    if (!id(lotId) || !id(sku) || !int(qty, 1) || !int(arrivedAt) ||
        (expiresAt !== null && !int(expiresAt)) || typeof blocked !== 'boolean') throw new TypeError('lote inválido');
    return { id: lotId, sku, qty, arrivedAt, expiresAt, blocked };
  });
  const lotIds = unique(lots, 'lote');

  if (currentLotOrder.length !== lotIds.size || new Set(currentLotOrder).size !== lotIds.size ||
      currentLotOrder.some(lotId => !lotIds.has(lotId))) {
    throw new TypeError('ordem atual deve conter cada lote da mesma coorte uma vez');
  }
  const ranks = new Map(currentLotOrder.map((lotId, index) => [lotId, index]));

  const demands = input.demands.map(row => {
    if (!record(row)) throw new TypeError('demanda inválida');
    const { id: demandId, sku, qty, requestedAt } = row;
    if (!id(demandId) || !id(sku) || !int(qty, 1) || !int(requestedAt) || requestedAt > until) {
      throw new TypeError('demanda inválida ou fora do horizonte');
    }
    return { id: demandId, sku, qty, requestedAt };
  }).sort((a, b) => cmp(a.requestedAt, b.requestedAt) || cmp(a.id, b.id));
  unique(demands, 'demanda');

  return { until, lots, demands, ranks };
}

function eligible(lot, at) {
  return !lot.blocked && lot.left > 0 && lot.arrivedAt <= at &&
    (lot.expiresAt === null || at < lot.expiresAt);
}

function simulate({ until, lots, demands }, orderLots) {
  const stock = lots.map(row => ({ ...row, left: row.qty }));
  const orders = demands.map(row => ({ ...row, left: row.qty, allocations: [] }));
  const groups = new Map();
  const timeline = new Map();
  const groupFor = sku => {
    if (!groups.has(sku)) groups.set(sku, { lots: [], demands: [], first: 0 });
    return groups.get(sku);
  };
  const mark = (at, sku) => {
    if (!timeline.has(at)) timeline.set(at, new Set());
    timeline.get(at).add(sku);
  };

  for (const lot of stock) {
    groupFor(lot.sku).lots.push(lot);
    if (!lot.blocked && lot.arrivedAt <= until) mark(lot.arrivedAt, lot.sku);
  }
  for (const order of orders) {
    groupFor(order.sku).demands.push(order);
    mark(order.requestedAt, order.sku);
  }
  for (const group of groups.values()) group.lots.sort(orderLots);

  let allocated = 0;
  let demandWaitUnitMinutes = 0;
  let stockAgeUnitMinutes = 0;
  for (const at of [...timeline.keys()].sort(cmp)) {
    for (const sku of timeline.get(at)) {
      const group = groups.get(sku);
      // Whichever stock policy is used, order service stays FIFO by request.
      while (group.first < group.demands.length) {
        const order = group.demands[group.first];
        if (order.requestedAt > at) break;
        const lot = group.lots.find(candidate => eligible(candidate, at));
        if (!lot) break;
        const units = Math.min(lot.left, order.left);
        lot.left -= units;
        order.left -= units;
        order.allocations.push({ lotId: lot.id, at, units });
        allocated = add(allocated, units);
        demandWaitUnitMinutes = add(demandWaitUnitMinutes, units * (at - order.requestedAt));
        stockAgeUnitMinutes = add(stockAgeUnitMinutes, units * (at - lot.arrivedAt));
        if (order.left === 0) group.first += 1;
      }
    }
  }

  const lotBalances = stock.sort((a, b) => cmp(a.id, b.id)).map(lot => ({
    lotId: lot.id, sku: lot.sku, initial: lot.qty, used: lot.qty - lot.left, remaining: lot.left,
    remainingType: lot.left === 0 ? 'none' : lot.blocked ? 'blocked' :
      lot.arrivedAt > until ? 'future' : lot.expiresAt !== null && lot.expiresAt <= until ? 'expired' : 'available',
  }));
  const demandBalances = orders.map(order => ({
    demandId: order.id, sku: order.sku, requested: order.qty, requestedAt: order.requestedAt,
    served: order.qty - order.left, unfilled: order.left, allocations: order.allocations,
  }));
  return {
    lotBalances, demandBalances, allocated,
    unfilled: orders.reduce((total, order) => add(total, order.left), 0),
    remainingStock: stock.reduce((total, lot) => add(total, lot.left), 0),
    demandWaitUnitMinutes, stockAgeUnitMinutes,
    meanDemandWaitMinutes: allocated ? demandWaitUnitMinutes / allocated : null,
    meanStockAgeMinutes: allocated ? stockAgeUnitMinutes / allocated : null,
  };
}

function waitForPrefix(order, units) {
  let wait = 0;
  for (const allocation of order.allocations) {
    const matched = Math.min(units, allocation.units);
    wait = add(wait, matched * (allocation.at - order.requestedAt));
    units -= matched;
    if (units === 0) break;
  }
  return wait;
}

/**
 * Lots: {id, sku, qty, arrivedAt, expiresAt?, blocked?}.
 * Demands: {id, sku, qty, requestedAt}.
 * currentLotOrder: permutação explícita dos IDs, inclusive os inelegíveis.
 * Até until (inclusivo), unidades sem saldo esperam pela próxima chegada.
 * Os deltas são a política candidata menos atual; a espera pareada usa o prefixo de unidades
 * atendidas em ambas as políticas, por demanda, e não compara coortes distintas.
 */
function comparePolicy(input, policy, orderLots) {
  const scenario = prepare(input);
  const demandedUnits = scenario.demands.reduce((n, row) => add(n, row.qty), 0);
  const stockUnits = scenario.lots.reduce((n, row) => add(n, row.qty), 0);
  const current = simulate(scenario, (a, b) => cmp(scenario.ranks.get(a.id), scenario.ranks.get(b.id)));
  const candidate = simulate(scenario, orderLots);

  let matched = 0;
  let previousWait = 0;
  let candidateWait = 0;
  for (let i = 0; i < current.demandBalances.length; i += 1) {
    const before = current.demandBalances[i];
    const after = candidate.demandBalances[i];
    const units = Math.min(before.served, after.served);
    if (!units) continue;
    matched = add(matched, units);
    previousWait = add(previousWait, waitForPrefix(before, units));
    candidateWait = add(candidateWait, waitForPrefix(after, units));
  }

  return {
    evidence: 'synthetic-simulation', timeUnit: 'minute', until: scenario.until,
    cohort: { lots: scenario.lots.length, demands: scenario.demands.length, stockUnits, demandedUnits },
    current, [policy]: candidate,
    comparison: {
      allocatedDelta: candidate.allocated - current.allocated,
      matchedUnits: matched,
      currentMatchedMeanWaitMinutes: matched ? previousWait / matched : null,
      [`${policy}MatchedMeanWaitMinutes`]: matched ? candidateWait / matched : null,
      matchedMeanWaitDeltaMinutes: matched ? (candidateWait - previousWait) / matched : null,
    },
  };
}

const arrivalOrder = (a, b) => cmp(a.arrivedAt, b.arrivedAt) || cmp(a.id, b.id);

export function comparePeps(input) {
  return comparePolicy(input, 'peps', arrivalOrder);
}

/**
 * FEFO selects the earliest expiry among eligible lots; no-expiry lots rank
 * after dated lots, with arrival then ID as deterministic tie-breaks.
 * Like comparePeps, this is a synthetic counterfactual against currentLotOrder.
 * Comparison deltas are FEFO minus current, with wait measured on paired units.
 */
export function compareFefo(input) {
  return comparePolicy(input, 'fefo', (a, b) =>
    cmp(a.expiresAt ?? Infinity, b.expiresAt ?? Infinity) || arrivalOrder(a, b));
}

// Aqui pathToFileURL vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import { pathToFileURL } from 'node:url';

import { reconcileDispatch } from './dispatch-reconcile.mjs';
import { labFixtures } from './lab-fixtures.mjs';
import { calculateLots } from './lot-sizing.mjs';
import { summarizeOccupancyFlow } from './occupancy-flow.mjs';
import { comparePeps } from './peps-compare.mjs';
import { classifyStorageCapacity } from './storage-capacity.mjs';

const demandUnitsBySku = (demands, balances) => {
  const skuById = new Map(demands.map(({ id, sku }) => [id, sku]));
  const totals = new Map();
  for (const { demandId, served } of balances) {
    if (served === 0) continue;
    const sku = skuById.get(demandId);
    if (sku === undefined) throw new Error('Missing pick link');
    totals.set(sku, (totals.get(sku) ?? 0) + served);
  }
  return [...totals].map(([componentId, quantity]) => ({ componentId, quantity }));
};

/** A closed programmatic fixture API: no file reads, network, or user data. */
export function runLab(variant = 'divergent') {
  const input = labFixtures(variant);
  const queue = summarizeOccupancyFlow(input.reception.events, input.reception);
  const cap = classifyStorageCapacity(input.capacity);
  const pick = comparePeps(input.picking);
  const picked = pick.peps.allocated;
  const plan = demandUnitsBySku(input.picking.demands, pick.peps.demandBalances);
  const check = reconcileDispatch(input.dispatch.orderId, plan, input.dispatch.receipts);
  const lots = calculateLots(picked, input.groupingPieces);

  const queueConserved = queue.openingBalance + queue.arrivals - queue.departures === queue.observedBalance;
  const capacityConserved = Object.values(cap.buckets).reduce((sum, value) => sum + value, 0) === cap.physical;
  const pickConserved = pick.cohort.stockUnits === picked + pick.peps.remainingStock &&
    pick.cohort.demandedUnits === picked + pick.peps.unfilled;
  const groupingConserved = picked === lots.fullLots * input.groupingPieces + lots.remainder;
  const pickToDispatchConserved = check.plannedUnits === picked;
  if (![queueConserved, capacityConserved, pickConserved, groupingConserved, pickToDispatchConserved].every(Boolean)) {
    throw new Error('Synthetic lab conservation invariant failed');
  }
  const dispatchDecision = check.status === 'DISCREPANCY' ? 'BLOCKED_DIVERGENCE' :
    pick.peps.unfilled > 0 ? 'INCOMPLETE_PICK' : 'COUNTS_MATCH_ONLY';
  const sumDiscrepancies = (rows) => rows.reduce((sum, row) => sum + row.quantity, 0);

  return {
    schema: 'SENAI-LAB/1',
    evidence: 'SYNTHETIC_FIXTURE',
    fixtureDay: input.date,
    physicalDispatchConfirmed: false,
    links: {
      receptionToStorage: 'INDEPENDENT_MEASUREMENTS',
      storagePositionsToPickingPieces: 'NO_POSITION_TO_PIECE_CONVERSION',
      pickingToDispatchCheck: 'PICKED_PIECES_BY_SKU',
    },
    stages: {
      reception: {
        unit: 'queue_entries', arrivals: queue.arrivals, departures: queue.departures,
        opening: queue.openingBalance, observedBalance: queue.observedBalance,
        replayedEvents: queue.replayedCount, coverage: queue.coverage, gaps: queue.gaps.length,
        acceptance: { conserved: queueConserved, gapIsNotImputed: true },
      },
      storageCapacity: {
        unit: 'positions', physical: cap.physical, eligible: cap.eligible, buckets: cap.buckets,
        restrictedUse: cap.restrictedUseCount,
        acceptance: { conserved: capacityConserved, unknownIsNotFree: true },
      },
      picking: {
        unit: 'pieces', policy: 'PEPS', stock: pick.cohort.stockUnits, asked: pick.cohort.demandedUnits,
        picked, remaining: pick.peps.remainingStock, unfilled: pick.peps.unfilled,
        illustrativeGrouping: { piecesPerLot: input.groupingPieces, ...lots },
        acceptance: { conserved: pickConserved, groupingConserved },
      },
      dispatchCheck: {
        unit: 'pieces', status: dispatchDecision, planned: check.plannedUnits, counted: check.checkedUnits,
        shortage: sumDiscrepancies(check.shortages), surplus: sumDiscrepancies(check.surpluses),
        unknown: sumDiscrepancies(check.unknown),
        receiptCount: check.receiptCount,
        replayedReceipts: input.dispatch.receipts.length - new Set(input.dispatch.receipts.map(row => row.receiptId)).size,
        acceptance: { plannedEqualsPicked: pickToDispatchConserved, countsMatchBySku: check.status === 'COUNTS_MATCH' },
        releasePerformed: false,
      },
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log('Uso: node tools/senai/lab-runner.mjs [--scenario divergent|matched]');
  } else if (args.length && (args.length !== 2 || args[0] !== '--scenario' || !['divergent', 'matched'].includes(args[1]))) {
    console.error('Uso inválido: use --help');
    process.exitCode = 2;
  } else {
    try {
      console.log(JSON.stringify(runLab(args[1]), null, 2));
    } catch {
      console.error('Falha na verificação da bancada sintética');
      process.exitCode = 1;
    }
  }
}

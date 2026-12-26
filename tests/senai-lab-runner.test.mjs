// Aqui assert vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { runLab } from '../tools/senai/lab-runner.mjs';

const cli = fileURLToPath(new URL('../tools/senai/lab-runner.mjs', import.meta.url));

test('exports a determinate and synthetic aggregate with no fixture identifiers', () => {
  const result = spawnSync(process.execPath, [cli], { encoding: 'utf8', timeout: 10_000 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout.includes('DEMO-'), false);
  const lab = JSON.parse(result.stdout);
  assert.equal(lab.schema, 'SENAI-LAB/1');
  assert.equal(lab.evidence, 'SYNTHETIC_FIXTURE');
  assert.deepEqual(lab, runLab());
});

test('keeps queue entries, physical positions and stock pieces separate', () => {
  const lab = runLab();
  const { reception, storageCapacity, picking } = lab.stages;
  assert.deepEqual(
    [reception.unit, storageCapacity.unit, picking.unit],
    ['queue_entries', 'positions', 'pieces'],
  );
  assert.equal(lab.links.storagePositionsToPickingPieces, 'NO_POSITION_TO_PIECE_CONVERSION');
  assert.equal(lab.links.receptionToStorage, 'INDEPENDENT_MEASUREMENTS');
  assert.equal(storageCapacity.physical, 7);
  assert.equal(picking.stock, 16);
  assert.equal(picking.picked, 10);
});

test('observed reception conserves balance without replay or imputing a gap', () => {
  const { reception } = runLab().stages;
  assert.equal(reception.arrivals, 5);
  assert.equal(reception.departures, 3);
  assert.equal(reception.observedBalance, 2);
  assert.equal(reception.replayedEvents, 1);
  assert.equal(reception.gaps, 1);
  assert.equal(reception.coverage, 'OBSERVATION_GAPS');
  assert.equal(reception.acceptance.conserved, true);
});

test('conserves classified capacity and leaves unknown separate from available', () => {
  const { storageCapacity } = runLab().stages;
  assert.deepEqual(storageCapacity.buckets, {
    ineligible: 1, blocked: 1, occupied: 1, reserved: 1, allocatable: 1, unknown: 2,
  });
  assert.equal(storageCapacity.acceptance.conserved, true);
});

test('reconciles picking stock, grouping and dispatch manifest in pieces', () => {
  const lab = runLab();
  const { picking, dispatchCheck } = lab.stages;
  assert.equal(picking.stock, picking.picked + picking.remaining);
  assert.equal(picking.asked, picking.picked + picking.unfilled);
  assert.deepEqual(picking.illustrativeGrouping, { piecesPerLot: 4, fullLots: 2, remainder: 2, shortfall: 2 });
  assert.equal(dispatchCheck.planned, picking.picked);
  assert.equal(lab.links.pickingToDispatchCheck, 'PICKED_PIECES_BY_SKU');
  assert.equal(dispatchCheck.replayedReceipts, 1);
});

test('equal quantity with SKU divergence blocks dispatch assertion', () => {
  const lab = runLab('divergent');
  const { dispatchCheck } = lab.stages;
  assert.equal(dispatchCheck.planned, dispatchCheck.counted);
  assert.deepEqual([dispatchCheck.shortage, dispatchCheck.surplus], [1, 1]);
  assert.equal(dispatchCheck.status, 'BLOCKED_DIVERGENCE');
  assert.equal(dispatchCheck.acceptance.countsMatchBySku, false);
  assert.equal(dispatchCheck.releasePerformed, false);
  assert.equal(lab.physicalDispatchConfirmed, false);
});

test('matched counts likewise do not prove departure, and CLI permits only built-in synthetic variants', () => {
  const result = spawnSync(process.execPath, [cli, '--scenario', 'matched'], { encoding: 'utf8', timeout: 10_000 });
  assert.equal(result.status, 0, result.stderr);
  const lab = JSON.parse(result.stdout);
  assert.equal(lab.stages.dispatchCheck.status, 'COUNTS_MATCH_ONLY');
  assert.equal(lab.stages.dispatchCheck.releasePerformed, false);
  assert.equal(lab.physicalDispatchConfirmed, false);
  const rejected = spawnSync(process.execPath, [cli, '--scenario', 'OTHER-INPUT'], {
    encoding: 'utf8', timeout: 10_000,
  });
  assert.equal(rejected.status, 2);
  assert.equal(rejected.stdout, '');
  assert.doesNotMatch(rejected.stderr, /OTHER-INPUT/);
});

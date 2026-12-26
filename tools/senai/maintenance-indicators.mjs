import { summarizeDowntime } from './downtime-window.mjs';

const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const stats = () => ({
  observedOnsets: 0, completeRepairs: 0, censoredRepairs: 0,
  withoutEligibleEvidence: 0, observedLostMinutes: 0, completeRepairMinutes: 0,
});
const intersects = (a, b) => a.startMinute < b.endMinute && b.startMinute < a.endMinute;
const hasMinute = (interval, minute) => interval.startMinute <= minute && minute < interval.endMinute;
const clip = (a, b) => ({
  startMinute: Math.max(a.startMinute, b.startMinute),
  endMinute: Math.min(a.endMinute, b.endMinute),
});

// Ao chamar interval, o primeiro argumento chega como record. Siga esse nome até a próxima operação.
function interval(record, label) {
  const { startMinute, endMinute } = record ?? {};
  if (![startMinute, endMinute, endMinute - startMinute].every(Number.isSafeInteger) ||
      endMinute <= startMinute) throw new RangeError('Invalid ' + label + ' interval');
  return { startMinute, endMinute };
}

function coveredSpans(observation, window) {
  const sorted = observation.map(row => interval(row, 'observation'))
    .filter(row => intersects(row, window)).map(row => clip(row, window))
    .sort((a, b) => a.startMinute - b.startMinute);
  const merged = [];
  // O for…of percorre os valores de sorted. Em cada volta, span representa um deles.
  for (const span of sorted) {
    const last = merged.at(-1);
    if (last && last.endMinute >= span.startMinute) last.endMinute = Math.max(last.endMinute, span.endMinute);
    else merged.push(span);
  }
  return merged;
}

function uniqueEpisodes(failures) {
  const events = new Map();
  for (const raw of failures) {
    const times = interval(raw, 'failure');
    const { failureId, code, onsetObserved, repairObserved } = raw;
    if (typeof failureId !== 'string' || !ID.test(failureId) ||
        (code !== null && (typeof code !== 'string' || !ID.test(code))) ||
        typeof onsetObserved !== 'boolean' || typeof repairObserved !== 'boolean') {
      throw new TypeError('Invalid recorded failure evidence');
    }
    const episode = { ...times, failureId, code, onsetObserved, repairObserved };
    const previous = events.get(failureId);
    if (!previous) events.set(failureId, episode);
    else if (Object.keys(episode).some(key => episode[key] !== previous[key])) {
      throw new RangeError('Conflicting failure ID');
    }
  }
  const sorted = [...events.values()].sort((a, b) => a.startMinute - b.startMinute || cmp(a.failureId, b.failureId));
  for (let i = 1; i < sorted.length; i += 1) {
    if (intersects(sorted[i - 1], sorted[i])) throw new RangeError('Overlapping failures for one asset');
  }
  return sorted;
}

function calculateExposure(spans, stops) {
  const total = { observedMinutes: 0, observedPlannedMinutes: 0, observedEligibleMinutes: 0, observedLostMinutes: 0, observedAvailableMinutes: 0 };
  for (const span of spans) {
    const tally = summarizeDowntime({ ...span, stops, coverage: 'complete' });
    total.observedMinutes += tally.windowMinutes;
    total.observedPlannedMinutes += tally.plannedMinutes;
    total.observedEligibleMinutes += tally.eligibleMinutes;
    total.observedLostMinutes += tally.lostMinutes;
    total.observedAvailableMinutes += tally.availableMinutes;
  }
  return total;
}

/**
 * One asset, half-open report/observation windows, UTC epoch minutes.
 * observation: measured intervals, not a declaration that all window time was seen.
 * planned: known planned exclusion intervals.
 * failures: explicit recorded down intervals with failureId, code (or null),
 * and independently witnessed onsetObserved/repairObserved flags. An open episode
 * must end at its last explicitly documented down sample, never a guessed repair.
 * Exposure excludes gaps and planned time. Complete repair duration is elapsed
 * time with both endpoints inside one continuously observed span. Durations
 * touching the right boundary are censored. A code is a recorded label, not cause.
 */
export function summarizeMaintenanceIndicators(input) {
  const window = interval(input, 'report');
  const { observation, planned, failures } = input;
  if (![observation, planned, failures].every(Array.isArray)) {
    throw new TypeError('Expected observation, planned and failures arrays');
  }
  const spans = coveredSpans(observation, window);
  const plannedStops = planned.map(row => ({ ...interval(row, 'planned'), kind: 'planned' }));
  const episodes = uniqueEpisodes(failures).filter(row => intersects(row, window));
  const unplannedStops = episodes.map(({ startMinute, endMinute }) => ({ startMinute, endMinute, kind: 'unplanned' }));
  const exposure = calculateExposure(spans, [...plannedStops, ...unplannedStops]);
  const windowMinutes = window.endMinute - window.startMinute;
  const counts = stats();
  const byCode = new Map();
  for (const episode of episodes) {
    const group = byCode.get(episode.code) ?? stats();
    byCode.set(episode.code, group);
    const clipped = spans.filter(span => intersects(span, episode)).map(span => clip(span, episode));
    const observedLost = calculateExposure(clipped, plannedStops).observedEligibleMinutes;
    const onsetSpan = spans.find(span => hasMinute(span, episode.startMinute));
    const knownOnset = episode.onsetObserved && !!onsetSpan;
    const countOnset = knownOnset && !plannedStops.some(stop => hasMinute(stop, episode.startMinute));
    const complete = knownOnset && episode.repairObserved && hasMinute(onsetSpan, episode.endMinute);
    for (const rank of [counts, group]) {
      rank.observedLostMinutes += observedLost;
      if (countOnset) rank.observedOnsets += 1;
      if (observedLost === 0) rank.withoutEligibleEvidence += 1;
      else if (complete) {
        rank.completeRepairs += 1;
        rank.completeRepairMinutes += episode.endMinute - episode.startMinute;
      } else rank.censoredRepairs += 1;
    }
  }
  const observedAvailability = exposure.observedEligibleMinutes === 0 ? null :
    exposure.observedAvailableMinutes / exposure.observedEligibleMinutes;
  return {
    windowMinutes,
    coverage: exposure.observedMinutes === 0 ? 'UNOBSERVED' :
      exposure.observedMinutes < windowMinutes ? 'PARTIAL' : 'COMPLETE',
    ...exposure,
    unobservedMinutes: windowMinutes - exposure.observedMinutes,
    observedAvailability,
    repair: {
      observedOnsets: counts.observedOnsets,
      completeCount: counts.completeRepairs,
      censoredCount: counts.censoredRepairs,
      withoutEligibleEvidenceCount: counts.withoutEligibleEvidence,
      mttrMinutes: counts.completeRepairs ? counts.completeRepairMinutes / counts.completeRepairs : null,
      mtbfMinutes: null,
      mtbfStatus: 'NOT_ESTIMATED_FROM_WINDOW',
    },
    recordedCodes: [...byCode].sort(([a], [b]) => a === b ? 0 : a === null ? 1 : b === null ? -1 : cmp(a, b))
      .map(([code, { completeRepairMinutes, ...row }]) => ({
        code, ...row, mttrMinutes: row.completeRepairs ? completeRepairMinutes / row.completeRepairs : null,
      })),
  };
}

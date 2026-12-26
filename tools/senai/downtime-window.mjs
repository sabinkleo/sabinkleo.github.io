// One equipment, one [start, end) reporting window. All coordinates are UTC
// epoch minutes; duration outputs are minutes. This measures observed intervals,
// not inferred causes. Call separately for each equipment.
function union(intervals) {
  // result começa sem itens. Procure um push para descobrir como a lista cresce.
  const result = [];
  for (const [start, end] of intervals.sort((a, b) => a[0] - b[0])) {
    const last = result.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else result.push([start, end]);
  }
  return result;
}

const minutes = intervals => intervals.reduce((total, [start, end]) => total + (end - start), 0);

export function summarizeDowntime({
  startMinute, endMinute, stops = [], coverage = 'incomplete',
}) {
  if (![startMinute, endMinute, endMinute - startMinute].every(Number.isSafeInteger)
    || endMinute <= startMinute) throw new RangeError('Invalid reporting window');
  if (!['complete', 'hypothesis', 'incomplete'].includes(coverage)) {
    throw new TypeError('Invalid coverage');
  }
  if (!Array.isArray(stops)) throw new TypeError('Invalid stops');

  const planned = [], unplanned = [];
  // O for…of percorre os valores de stops. Em cada volta, stop representa um deles.
  for (const stop of stops) {
    if (!stop || !['planned', 'unplanned'].includes(stop.kind)) {
      throw new TypeError('Invalid stop kind');
    }
    const { startMinute: from, endMinute: to } = stop;
    if (![from, to].every(Number.isSafeInteger) || to <= from) {
      throw new RangeError('Invalid stop interval');
    }
    const start = Math.max(from, startMinute), end = Math.min(to, endMinute);
    if (start < end) (stop.kind === 'planned' ? planned : unplanned).push([start, end]);
  }

  const windowMinutes = endMinute - startMinute;
  const plannedMinutes = minutes(union(planned));
  // Planned time is excluded, including any overlap with unplanned stops.
  const observedUnplannedMinutes = minutes(union([...planned, ...unplanned])) - plannedMinutes;
  const result = { coverage, windowMinutes, plannedMinutes, observedUnplannedMinutes };
  const eligibleMinutes = windowMinutes - plannedMinutes;
  if (coverage === 'incomplete') {
    return { ...result, status: 'incomplete', eligibleMinutes: null,
      lostMinutes: null, availableMinutes: null, availability: null };
  }
  const availableMinutes = eligibleMinutes - observedUnplannedMinutes;
  return { ...result, status: eligibleMinutes === 0 ? 'zero-eligible' : 'calculated',
    eligibleMinutes, lostMinutes: observedUnplannedMinutes, availableMinutes,
    availability: eligibleMinutes === 0 ? null : availableMinutes / eligibleMinutes };
}

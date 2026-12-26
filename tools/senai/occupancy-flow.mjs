const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const FIELDS = ['scopeId', 'eventId', 'direction', 'timestamp'];

function requireId(value, label) {
  if (typeof value !== 'string' || !ID.test(value)) throw new TypeError('Invalid ' + label);
}

function normalize(raw, scopeId) {
  if (!raw || typeof raw !== 'object' ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
      Reflect.ownKeys(raw).length !== FIELDS.length) {
    throw new TypeError('Expected a closed observation');
  }
  const e = {};
  // O for…of percorre os valores de FIELDS. Em cada volta, key representa um deles.
  for (const key of FIELDS) {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    if (!field || !Object.hasOwn(field, 'value')) throw new TypeError('Invalid observation field');
    e[key] = field.value;
  }
  requireId(e.eventId, 'eventId');
  if (e.scopeId !== scopeId) throw new RangeError('Observation belongs to another scope');
  if (!['ARRIVAL', 'DEPARTURE'].includes(e.direction)) throw new TypeError('Invalid direction');
  if (typeof e.timestamp !== 'string' || !UTC.test(e.timestamp)) {
    throw new TypeError('Expected canonical UTC timestamp');
  }
  const ms = Date.parse(e.timestamp);
  if (!Number.isSafeInteger(ms) || new Date(ms).toISOString() !== e.timestamp) {
    throw new TypeError('Invalid UTC timestamp');
  }
  return { ...e, ms };
}

/** Reconstruct only the observed flow of one queue; never infer missing movements. */
export function summarizeOccupancyFlow(events, { scopeId, gapThresholdMs, openingBalance = 0 } = {}) {
  requireId(scopeId, 'scopeId');
  if (!Array.isArray(events)) throw new TypeError('Expected an observation array');
  if (!Number.isSafeInteger(gapThresholdMs) || gapThresholdMs <= 0) {
    throw new TypeError('Expected a positive gap threshold in milliseconds');
  }
  if (!Number.isSafeInteger(openingBalance) || openingBalance < 0) {
    throw new TypeError('Expected a nonnegative opening balance');
  }
  const unique = new Map();
  let replayedCount = 0;
  for (const raw of events) {
    const e = normalize(raw, scopeId);
    const previous = unique.get(e.eventId);
    if (previous) {
      if (previous.timestamp !== e.timestamp || previous.direction !== e.direction) {
        throw new RangeError('Observation ID reused with different content');
      }
      replayedCount += 1;
    } else {
      unique.set(e.eventId, e);
    }
  }

  const sorted = [...unique.values()].sort((a, b) => a.ms - b.ms);
  // gaps começa sem itens. Procure um push para descobrir como a lista cresce.
  const gaps = [];
  let arrivals = 0;
  let departures = 0;
  let observedBalance = openingBalance;
  let previous;
  for (let i = 0; i < sorted.length;) {
    const first = sorted[i];
    let end = i + 1;
    while (end < sorted.length && sorted[end].ms === first.ms) {
      if (sorted[end].direction !== first.direction) {
        throw new RangeError('Same-time opposite movements are ambiguous');
      }
      end += 1;
    }
    if (previous && first.ms - previous.ms > gapThresholdMs) {
      gaps.push({ from: previous.timestamp, to: first.timestamp, elapsedMs: first.ms - previous.ms });
    }
    const count = end - i;
    if (first.direction === 'ARRIVAL') {
      arrivals += count;
      observedBalance += count;
      if (!Number.isSafeInteger(observedBalance)) throw new RangeError('Observed balance overflow');
    } else {
      departures += count;
      observedBalance -= count;
      if (observedBalance < 0) throw new RangeError('Observed balance would become negative');
    }
    previous = first;
    i = end;
  }
  return {
    scopeId, openingBalance, arrivals, departures, observedBalance,
    appliedCount: unique.size, replayedCount, gapThresholdMs, gaps,
    coverage: !previous ? 'NO_OBSERVATIONS' : gaps.length ? 'OBSERVATION_GAPS' : 'NO_DETECTED_GAPS',
  };
}

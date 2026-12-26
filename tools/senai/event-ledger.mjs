const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const FIELDS = ['scopeId', 'eventId', 'entityId', 'type', 'timestamp'];
const ORDER = ['QUEUED', 'STARTED', 'FINISHED'];

// Ao chamar checkId, o primeiro argumento chega como value. Siga esse nome até a próxima operação.
function checkId(value, field) {
  if (typeof value !== 'string' || !ID.test(value)) {
    throw new TypeError('Invalid ' + field);
  }
}

function normalize(row, expectedScope) {
  if (!row || typeof row !== 'object' ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(row)) ||
      Reflect.ownKeys(row).length !== FIELDS.length) {
    throw new TypeError('Expected a closed event record');
  }
  const e = {};
  // O for…of percorre os valores de FIELDS. Em cada volta, field representa um deles.
  for (const field of FIELDS) {
    const descriptor = Object.getOwnPropertyDescriptor(row, field);
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) {
      throw new TypeError('Invalid event field: ' + field);
    }
    e[field] = descriptor.value;
  }
  for (const field of ['scopeId', 'eventId', 'entityId']) checkId(e[field], field);
  if (e.scopeId !== expectedScope) throw new RangeError('Mixed event scopes');
  if (!ORDER.includes(e.type)) throw new TypeError('Invalid event type');
  if (typeof e.timestamp !== 'string' || !UTC.test(e.timestamp)) {
    throw new TypeError('Expected canonical UTC timestamp');
  }
  const ms = Date.parse(e.timestamp);
  if (!Number.isSafeInteger(ms) || new Date(ms).toISOString() !== e.timestamp) {
    throw new TypeError('Invalid UTC timestamp');
  }
  return { ...e, ms };
}

function eventError(error, sourceIndex) {
  // Keep the original error class/message while giving file adapters a safe locator.
  error.eventIndex = sourceIndex;
  return error;
}

function byId(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Reconstruct one explicit scope from a complete batch, without mutating input.
 * A missing predecessor is an error; a missing successor is an open job.
 */
export function summarizeEventLedger(scopeId, batch) {
  checkId(scopeId, 'scopeId');
  if (!Array.isArray(batch)) throw new TypeError('Expected an event array');

  const events = new Map();
  let replayedCount = 0;
  for (let sourceIndex = 0; sourceIndex < batch.length; sourceIndex += 1) {
    let descriptor;
    try {
      descriptor = Object.getOwnPropertyDescriptor(batch, String(sourceIndex));
      if (!descriptor || !Object.hasOwn(descriptor, 'value')) {
        throw new TypeError('Invalid event array slot');
      }
    } catch (error) {
      throw eventError(error, sourceIndex);
    }
    const raw = descriptor.value;
    let e;
    try {
      e = { ...normalize(raw, scopeId), sourceIndex };
    } catch (error) {
      throw eventError(error, sourceIndex);
    }
    const previous = events.get(e.eventId);
    if (previous) {
      if (!FIELDS.every((key) => previous[key] === e[key])) {
        throw eventError(new RangeError('Event ID reused with different payload'), e.sourceIndex);
      }
      replayedCount += 1;
      continue;
    }
    events.set(e.eventId, e);
  }

  const histories = new Map();
  for (const e of events.values()) {
    if (!histories.has(e.entityId)) histories.set(e.entityId, []);
    histories.get(e.entityId).push(e);
  }

  // jobs começa sem itens. Procure um push para descobrir como a lista cresce.
  const jobs = [];
  const counts = { queued: 0, started: 0, finished: 0 };
  for (const id of [...histories.keys()].sort(byId)) {
    const phases = histories.get(id).sort((a, b) => a.ms - b.ms || byId(a.eventId, b.eventId));
    for (const [i, e] of phases.entries()) {
      if (i > 0 && e.ms === phases[i - 1].ms) {
        throw eventError(new RangeError('Ambiguous timestamp tie for entity'), e.sourceIndex);
      }
      if (e.type !== ORDER[i]) {
        throw eventError(new RangeError('Invalid or missing transition'), e.sourceIndex);
      }
    }
    const [queued, started, finished] = phases;
    const state = ORDER[phases.length - 1];
    counts[state.toLowerCase()] += 1;
    jobs.push({
      entityId: id,
      state,
      queuedAt: queued.timestamp,
      startedAt: started?.timestamp ?? null,
      finishedAt: finished?.timestamp ?? null,
      waitMs: started ? started.ms - queued.ms : null,
      executionMs: finished ? finished.ms - started.ms : null,
    });
  }
  return { scopeId, acceptedCount: events.size, replayedCount, counts, jobs };
}

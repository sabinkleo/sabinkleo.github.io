/**
 * Synthetic inspection evidence, not a classifier or release decision.
 * The plan declares required checks for each item; an evidence reference is
 * an opaque label, not proof that a file exists or is valid. PASS only means
 * all planned checks have mutually consistent, evidence-backed PASS reports.
 */
const RESULTS = new Set(['PASS', 'FAIL', 'UNKNOWN']);
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

// Ao chamar fields, o primeiro argumento chega como value. Siga esse nome até a próxima operação.
function fields(value, required, optional = []) {
  if (value === null || typeof value !== 'object' ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
      !required.every(key => Object.hasOwn(value, key)) ||
      Reflect.ownKeys(value).some(key => !required.includes(key) && !optional.includes(key))) {
    throw new TypeError('invalid inspection record fields');
  }
  for (const key of [...required, ...optional]) {
    if (Object.hasOwn(value, key)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, 'value')) {
        throw new TypeError('inspection record fields must be own data properties');
      }
    }
  }
}
function token(value, label) {
  if (typeof value !== 'string' || !ID.test(value)) throw new TypeError('invalid ' + label);
  return value;
}
function counts(states) {
  const totals = { total: 0, pass: 0, fail: 0, unknown: 0 };
  // O for…of percorre os valores de states. Em cada volta, state representa um deles.
  for (const state of states) {
    totals.total += 1;
    totals[state.toLowerCase()] += 1;
  }
  return totals;
}
function assess(checkId, records) {
  const observationCount = records.length;
  let supportedPass = 0;
  let supportedFail = 0;
  for (const record of records) {
    if (record.evidenceRef === null) continue;
    if (record.result === 'PASS') supportedPass += 1;
    if (record.result === 'FAIL') supportedFail += 1;
  }
  const base = { checkId, observationCount, supportedPass, supportedFail };
  if (supportedPass && supportedFail) {
    return { ...base, status: 'UNKNOWN', reason: 'CONFLICTING_OBSERVATIONS' };
  }
  if (supportedFail) return { ...base, status: 'FAIL', reason: 'SUPPORTED_FAIL' };
  if (observationCount > 0 && supportedPass === observationCount) {
    return { ...base, status: 'PASS', reason: 'SUPPORTED_PASS' };
  }
  return { ...base, status: 'UNKNOWN', reason: observationCount ? 'INCOMPLETE_EVIDENCE' : 'NO_OBSERVATION' };
}

/**
 * Input:
 *   plan: [{itemId, requiredChecks: [checkId, ...]}]
 *   observations: [{eventId, itemId, checkId, result, evidenceRef?}]
 * The same normalized event is a replay. Distinct events for the same check
 * are not assumed ordered or superseding. Evidence-free reports remain visible
 * in observation counts, disqualify a PASS, and cannot create a supported FAIL.
 */
export function summarizeInspection(plan, observations) {
  if (!Array.isArray(plan) || !plan.length) throw new TypeError('inspection plan cannot be empty');
  if (!Array.isArray(observations)) throw new TypeError('observations must be an array');

  const planned = new Map();
  for (const row of plan) {
    fields(row, ['itemId', 'requiredChecks']);
    const itemId = token(row.itemId, 'item ID');
    if (planned.has(itemId)) throw new TypeError('duplicate plan item');
    if (!Array.isArray(row.requiredChecks) || !row.requiredChecks.length) {
      throw new TypeError('required checks cannot be empty');
    }
    const checks = new Map();
    for (const value of row.requiredChecks) {
      const checkId = token(value, 'check ID');
      if (checks.has(checkId)) throw new TypeError('duplicate required check');
      checks.set(checkId, []);
    }
    planned.set(itemId, checks);
  }

  const events = new Map();
  let replays = 0;
  for (const row of observations) {
    fields(row, ['eventId', 'itemId', 'checkId', 'result'], ['evidenceRef']);
    const eventId = token(row.eventId, 'event ID');
    const itemId = token(row.itemId, 'item ID');
    const checkId = token(row.checkId, 'check ID');
    const { result } = row;
    if (!RESULTS.has(result)) throw new TypeError('invalid observation result');
    const evidenceRef = !Object.hasOwn(row, 'evidenceRef') || row.evidenceRef === null
      ? null : token(row.evidenceRef, 'evidence label');
    const existing = events.get(eventId);
    if (existing) {
      if (existing.itemId !== itemId || existing.checkId !== checkId ||
          existing.result !== result || existing.evidenceRef !== evidenceRef) {
        throw new TypeError('event ID conflict');
      }
      replays += 1;
      continue;
    }
    const check = planned.get(itemId)?.get(checkId);
    if (!check) throw new TypeError('observation outside the inspection plan');
    const event = { itemId, checkId, result, evidenceRef };
    events.set(eventId, event);
    check.push(event);
  }

  const items = [...planned.keys()].sort(compare).map(itemId => {
    const item = planned.get(itemId);
    const checks = [...item.keys()].sort(compare).map(checkId => assess(checkId, item.get(checkId)));
    const status = checks.some(check => check.status === 'FAIL') ? 'FAIL'
      : checks.every(check => check.status === 'PASS') ? 'PASS' : 'UNKNOWN';
    return { itemId, status, disposition: 'NOT_RECORDED', checks };
  });
  return {
    itemTotals: counts(items.map(item => item.status)),
    checkTotals: counts(items.flatMap(item => item.checks.map(check => check.status))),
    eventTotals: { unique: events.size, replays },
    items,
  };
}

/**
 * Aggregate synthetic, planned check assessments by check type for triage.
 * Each item/check counts once, regardless of how many observations it has.
 * The failure rate is among determinate checks, not a population defect rate.
 * Unknowns remain separate; ranking is not a cause, severity or disposition.
 */
export function summarizeInspectionByCheck(plan, observations) {
  const { itemTotals, checkTotals, eventTotals, items } = summarizeInspection(plan, observations);
  const groups = new Map();
  for (const { checks } of items) {
    for (const { checkId, status, reason } of checks) {
      if (!groups.has(checkId)) {
        groups.set(checkId, {
          checkId, total: 0, pass: 0, fail: 0, unknown: 0,
          unknownReasons: { NO_OBSERVATION: 0, INCOMPLETE_EVIDENCE: 0, CONFLICTING_OBSERVATIONS: 0 },
        });
      }
      const group = groups.get(checkId);
      group.total += 1;
      group[status.toLowerCase()] += 1;
      if (status === 'UNKNOWN') group.unknownReasons[reason] += 1;
    }
  }
  const byCheck = [...groups.values()].sort((a, b) => b.fail - a.fail || compare(a.checkId, b.checkId))
    .map(({ checkId, total, pass, fail, unknown, unknownReasons }) => {
      const determinate = pass + fail;
      return {
        checkId, total, pass, fail, unknown, determinate,
        determinateFailureRate: determinate ? fail / determinate : null,
        unknownReasons,
      };
    });
  return { evidence: 'synthetic-inspection', itemTotals, checkTotals, eventTotals, byCheck };
}

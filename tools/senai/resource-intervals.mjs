// Readings belong to one cumulative meter, scope and unit. Input timestamps
// are canonical UTC ISO 8601 with milliseconds; windows are half-open [start,end).
// Delta across an interval is counted only if both endpoints are observed,
// lie inside the window (end boundary allowed), and the elapsed time is trusted.
// There is no interpolation or inference of resource savings.
const CANONICAL_UTC_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function msOf(value, name) {
  const ms = typeof value === 'string' && CANONICAL_UTC_MS.test(value)
    ? Date.parse(value)
    : NaN;
  if (!Number.isFinite(ms) || new Date(ms).toISOString() !== value) {
    throw new TypeError(`${name} must be canonical UTC YYYY-MM-DDTHH:mm:ss.sssZ`);
  }
  return ms;
}

function tag(value, name) {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim()) {
    throw new TypeError(`${name} must be a nonempty, trimmed string`);
  }
  return value;
}

function normalize(readings, scope, unit) {
  if (!Array.isArray(readings)) throw new TypeError('readings must be an array');
  const unique = new Map();
  for (const reading of readings) {
    if (!reading || typeof reading !== 'object' || Array.isArray(reading)) {
      throw new TypeError('reading must be an object');
    }
    const { at, value, reset = false } = reading;
    const ms = msOf(at, 'reading.at');
    if ((reading.scope !== undefined && reading.scope !== scope) ||
        (reading.unit !== undefined && reading.unit !== unit)) {
      throw new RangeError('reading scope and unit must match report');
    }
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      throw new RangeError('reading.value must be finite and nonnegative, or null for missing');
    }
    if (typeof reset !== 'boolean' || (reset && value === null)) {
      throw new TypeError('reading.reset must be boolean and requires an observed value when true');
    }
    const prior = unique.get(ms);
    if (prior && (prior.value !== value || prior.reset !== reset)) {
      throw new RangeError(`conflicting readings at ${at}`);
    }
    if (!prior) unique.set(ms, { ms, value: value === 0 ? 0 : value, reset });
  }
  return [...unique.values()].sort((a, b) => a.ms - b.ms);
}

/**
 * @param {{scope:string, unit:string, window:{start:string,end:string},
 * maxGapMs:number, readings:Array<{at:string,value:number|null,reset?:boolean,
 * scope?:string,unit?:string}>}} input
 * A null value or absent boundary is unknown, not zero. A declared reset
 * invalidates the interval ending at that sample; an undeclared decrease
 * invalidates that interval too. The new observed value can anchor the next
 * interval. A gap exceeding maxGapMs is unknown even with two observations.
 */
export function summarizeResourceIntervals({ scope, unit, window, maxGapMs, readings }) {
  tag(scope, 'scope');
  tag(unit, 'unit');
  const start = msOf(window?.start, 'window.start');
  const end = msOf(window?.end, 'window.end');
  if (end <= start) throw new RangeError('window.end must be after window.start');
  if (!Number.isSafeInteger(maxGapMs) || maxGapMs <= 0) {
    throw new RangeError('maxGapMs must be a positive safe integer');
  }

  const points = normalize(readings, scope, unit).filter(({ ms }) => ms >= start && ms <= end);
  const unknownMsByReason = {
    missing_boundary: 0, missing_reading: 0, gap: 0, reset: 0, decrease: 0,
  };
  let observedDelta = 0;
  let observedMs = 0;
  if (points.length === 0) unknownMsByReason.missing_boundary = end - start;
  else unknownMsByReason.missing_boundary = (points[0].ms - start) + (end - points.at(-1).ms);

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const next = points[i];
    const duration = next.ms - prev.ms;
    // Fixed precedence avoids double-counting durations with several causes.
    if (next.reset) unknownMsByReason.reset += duration;
    else if (prev.value === null || next.value === null) unknownMsByReason.missing_reading += duration;
    else if (next.value < prev.value) unknownMsByReason.decrease += duration;
    else if (duration > maxGapMs) unknownMsByReason.gap += duration;
    else {
      observedMs += duration;
      observedDelta += next.value - prev.value;
      if (!Number.isFinite(observedDelta)) throw new RangeError('observed delta exceeds numeric range');
    }
  }

  const durationMs = end - start;
  const unknownMs = durationMs - observedMs;
  return {
    scope,
    unit,
    window: { start: window.start, end: window.end },
    maxGapMs,
    durationMs,
    observedMs,
    unknownMs,
    // Null for no observed duration distinguishes it from measured zero use.
    observedDelta: observedMs === 0 ? null : observedDelta,
    unknownMsByReason,
  };
}

/**
 * Conservative comparison: requires the exact same window, scope, unit and gap
 * policy, with complete coverage in both series. Returns a signed observed
 * difference (candidate minus baseline), not a savings estimate.
 */
export function compareResourceIntervals(baselineInput, candidateInput) {
  const baseline = summarizeResourceIntervals(baselineInput);
  const candidate = summarizeResourceIntervals(candidateInput);
  let reason = null;
  if (baseline.scope !== candidate.scope) reason = 'scope_mismatch';
  else if (baseline.unit !== candidate.unit) reason = 'unit_mismatch';
  else if (baseline.window.start !== candidate.window.start ||
           baseline.window.end !== candidate.window.end) reason = 'window_mismatch';
  else if (baseline.maxGapMs !== candidate.maxGapMs) reason = 'coverage_policy_mismatch';
  else if (baseline.unknownMs !== 0 || candidate.unknownMs !== 0) reason = 'unknown_coverage';
  if (reason) return { comparable: false, reason, observedDifference: null, baseline, candidate };

  return {
    comparable: true,
    reason: null,
    observedDifference: candidate.observedDelta - baseline.observedDelta,
    baseline,
    candidate,
  };
}

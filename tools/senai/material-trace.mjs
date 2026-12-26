// SENAI #13172, synthetic records only. Reconcile one batch/window selected by
// the caller; no clock, warehouse balances, ERP calls, regulatory certification,
// or actual operation. A join on a stable movement ID does not establish cause.
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const DETAILS = ['materialId', 'unit', 'quantity', 'fromCustodian', 'toCustodian'];
const FIELDS = ['observationId', 'movementId', ...DETAILS];
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const equal = (a, b, keys) => keys.every((key) => a[key] === b[key]);

function read(raw) {
  if (!raw || typeof raw !== 'object' ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(raw)) ||
      Reflect.ownKeys(raw).length !== FIELDS.length) {
    throw new TypeError('Expected closed movement observation');
  }
  const record = {};
  // O for…of percorre os valores de FIELDS. Em cada volta, key representa um deles.
  for (const key of FIELDS) {
    const field = Object.getOwnPropertyDescriptor(raw, key);
    if (!field || !Object.hasOwn(field, 'value')) throw new TypeError('Invalid movement field');
    record[key] = field.value;
    if (key !== 'quantity' && (typeof record[key] !== 'string' || !ID.test(record[key]))) {
      throw new TypeError('Invalid movement identifier or unit');
    }
  }
  if (!Number.isSafeInteger(record.quantity) || record.quantity <= 0) {
    throw new TypeError('Movement quantity must be a positive safe integer');
  }
  if (record.fromCustodian === record.toCustodian) throw new RangeError('Custody endpoints must differ');
  return record;
}

// Ao chamar byMovement, o primeiro argumento chega como records. Siga esse nome até a próxima operação.
function byMovement(records) {
  if (!Array.isArray(records)) throw new TypeError('Expected movement observation array');
  const byObservation = new Map();
  const movements = new Map();
  let replays = 0;
  for (const raw of records) {
    const value = read(raw);
    const seen = byObservation.get(value.observationId);
    if (seen) {
      if (!equal(value, seen, FIELDS)) throw new RangeError('Observation ID reused with different payload');
      replays += 1;
      continue;
    }
    byObservation.set(value.observationId, value);
    const previous = movements.get(value.movementId);
    if (previous) {
      if (!equal(previous.details, value, DETAILS)) throw new RangeError('Conflicting observations in one source');
      previous.observationIds.push(value.observationId);
    } else {
      movements.set(value.movementId, {
        details: Object.fromEntries(DETAILS.map(key => [key, value[key]])),
        observationIds: [value.observationId],
      });
    }
  }
  for (const source of movements.values()) source.observationIds.sort(cmp);
  return { movements, observations: byObservation.size, replays };
}

/**
 * Each source supplies confirmed records within that source, not certified
 * factual truth. observationId is scoped to a source; movementId is shared.
 * Integer quantities are recorded in an explicit unit; there are no unit
 * conversions. Rows missing a source cannot be called reconciled.
 */
export function reconcileMaterialTrace({ physical, system }) {
  const first = byMovement(physical);
  const second = byMovement(system);
  const ids = [...new Set([...first.movements.keys(), ...second.movements.keys()])].sort(cmp);
  const counts = { matched: 0, mismatch: 0, physicalOnly: 0, systemOnly: 0 };
  const perUnit = new Map();
  const movements = ids.map((movementId) => {
    const p = first.movements.get(movementId) ?? null;
    const s = second.movements.get(movementId) ?? null;
    const differences = p && s ? DETAILS.filter(key => p.details[key] !== s.details[key]) : [];
    let status;
    if (!s) { status = 'PHYSICAL_ONLY'; counts.physicalOnly += 1; }
    else if (!p) { status = 'SYSTEM_ONLY'; counts.systemOnly += 1; }
    else if (differences.length) { status = 'MISMATCH'; counts.mismatch += 1; }
    else {
      status = 'MATCHED';
      counts.matched += 1;
      const { unit, quantity } = p.details;
      const qty = (perUnit.get(unit) ?? 0) + quantity;
      if (!Number.isSafeInteger(qty)) throw new RangeError('Matched movement quantity overflow');
      perUnit.set(unit, qty);
    }
    return { movementId, status, physical: p, system: s, differences };
  });
  return {
    counts, movements,
    sources: {
      physical: { observations: first.observations, replays: first.replays },
      system: { observations: second.observations, replays: second.replays },
    },
    // Gross units moved, not a balance. Different units are deliberately separate.
    matchedMovementsByUnit: [...perUnit].sort(([a], [b]) => cmp(a, b))
      .map(([unit, quantity]) => ({ unit, quantity })),
  };
}

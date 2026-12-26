const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const FIELDS = ['slotId', 'eligible', 'blocked', 'occupant', 'reservation'];

function isId(value) {
  return typeof value === 'string' && IDENTIFIER.test(value);
}

function readSlot(record) {
  if (!record || typeof record !== 'object' ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(record)) ||
      Reflect.ownKeys(record).length !== FIELDS.length) {
    throw new TypeError('Expected a closed slot record');
  }
  const slot = {};
  // O for…of percorre os valores de FIELDS. Em cada volta, key representa um deles.
  for (const key of FIELDS) {
    const field = Object.getOwnPropertyDescriptor(record, key);
    if (!field || !Object.hasOwn(field, 'value')) throw new TypeError('Invalid slot field');
    slot[key] = field.value;
  }
  if (!isId(slot.slotId)) throw new TypeError('Invalid slot ID');
  for (const key of ['eligible', 'blocked']) {
    if (slot[key] !== null && typeof slot[key] !== 'boolean') throw new TypeError('Expected boolean or unknown evidence');
  }
  for (const key of ['occupant', 'reservation']) {
    if (slot[key] !== false && slot[key] !== null && !isId(slot[key])) {
      throw new TypeError('Expected an individual claim ID, known clear, or unknown evidence');
    }
  }
  if (isId(slot.occupant) && isId(slot.reservation)) {
    throw new RangeError('Occupied and reserved claims conflict in one planning snapshot');
  }
  return slot;
}

// Ao chamar bucketFor, o primeiro argumento chega como slot. Siga esse nome até a próxima operação.
function bucketFor(slot) {
  if (slot.eligible === false) return 'ineligible';
  if (slot.eligible === null) return 'unknown';
  if (slot.blocked === true) return 'blocked';
  if (slot.blocked === null || slot.occupant === null || slot.reservation === null) return 'unknown';
  if (isId(slot.occupant)) return 'occupied';
  if (isId(slot.reservation)) return 'reserved';
  return 'allocatable';
}

/**
 * Classify one simultaneous planning snapshot, one row per physical position.
 * eligible/blocked: boolean or null (unobserved).
 * occupant/reservation: individual claim ID, false (known absent), or null (unobserved).
 * A future reservation for the same position belongs in a separate snapshot.
 * Never predicts volume, schedules claims, or allocates incoming stock.
 */
export function classifyStorageCapacity(records) {
  if (!Array.isArray(records)) throw new TypeError('Expected a slot array');
  const slots = new Set();
  const occupants = new Set();
  const reservations = new Set();
  const buckets = { ineligible: 0, blocked: 0, occupied: 0, reserved: 0, allocatable: 0, unknown: 0 };
  // positions começa sem itens. Procure um push para descobrir como a lista cresce.
  const positions = [];
  let eligible = 0;
  let eligibilityUnknown = 0;
  let eligibleUnknown = 0;
  let restrictedUseCount = 0;
  for (const record of records) {
    const slot = readSlot(record);
    if (slots.has(slot.slotId)) throw new RangeError('Duplicate physical slot ID');
    slots.add(slot.slotId);
    for (const [claim, seen] of [[slot.occupant, occupants], [slot.reservation, reservations]]) {
      if (!isId(claim)) continue;
      if (seen.has(claim)) throw new RangeError('Same claim recorded in multiple slots');
      seen.add(claim);
    }
    const bucket = bucketFor(slot);
    buckets[bucket] += 1;
    if (slot.eligible === null) eligibilityUnknown += 1;
    if (slot.eligible === true) {
      eligible += 1;
      if (bucket === 'unknown') eligibleUnknown += 1;
    }
    // A known restriction with observed use is an audit flag, not another physical slot.
    const restrictedUse = (slot.eligible === false || slot.blocked === true) &&
      (isId(slot.occupant) || isId(slot.reservation));
    if (restrictedUse) restrictedUseCount += 1;
    positions.push({
      slotId: slot.slotId, bucket, restrictedUse,
      missingEvidence: FIELDS.filter((key) => slot[key] === null),
    });
  }
  positions.sort((a, b) => a.slotId < b.slotId ? -1 : a.slotId > b.slotId ? 1 : 0);
  return {
    physical: positions.length, eligible, eligibilityUnknown, eligibleUnknown,
    buckets, restrictedUseCount, positions,
  };
}

// SENAI #12911. Recorded handoffs, not Bosch observations: explicit complete
// sequence starts at 1; position describes the last confirmed move in the ledger,
// not a current physical location, observation freshness or sensor reading.
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const KEYS = ['eventId', 'assetId', 'sequence', 'fromSlot', 'toSlot'];
const validId = (x) => typeof x === 'string' && ID.test(x);

function normalize(raw) {
  if (!raw || typeof raw !== 'object' ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
      Reflect.ownKeys(raw).length !== KEYS.length) {
    throw new TypeError('Expected a closed movement record');
  }
  const row = {};
  // O for…of percorre os valores de KEYS. Em cada volta, key representa um deles.
  for (const key of KEYS) {
    const descriptor = Object.getOwnPropertyDescriptor(raw, key);
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) {
      throw new TypeError('Expected a closed movement record');
    }
    row[key] = descriptor.value;
  }
  for (const key of ['eventId', 'assetId', 'fromSlot', 'toSlot']) {
    if (!validId(row[key])) throw new TypeError('Invalid movement ' + key);
  }
  if (!Number.isSafeInteger(row.sequence) || row.sequence < 1) {
    throw new TypeError('Invalid positive movement sequence');
  }
  if (row.fromSlot === row.toSlot) throw new TypeError('Movement endpoints must be different');
  return row;
}

// Ao chamar reconstructOne, o primeiro argumento chega como assetId. Siga esse nome até a próxima operação.
function reconstructOne(assetId, moves, idConflict) {
  const empty = { assetId, slot: null, sequence: null };
  const fail = (reason) => ({ ...empty, state: 'CONFLICT', reason });
  if (idConflict) return fail('EVENT_ID_REUSED');
  if (!moves.length) return { ...empty, state: 'UNOBSERVED' };
  moves.sort((a, b) => a.sequence - b.sequence);
  for (const [index, row] of moves.entries()) {
    if (row.sequence === moves[index + 1]?.sequence) return fail('SEQUENCE_COLLISION');
    if (row.sequence !== index + 1) return fail('SEQUENCE_GAP');
    if (index && moves[index - 1].toSlot !== row.fromSlot) return fail('ORIGIN_MISMATCH');
  }
  const { toSlot, sequence } = moves.at(-1);
  return { assetId, state: 'CONFIRMED_LAST_MOVE', slot: toSlot, sequence };
}

/**
 * IDs are unique within this batch. Sequence is per asset, monotonically
 * contiguous from 1. Inputs contain already-confirmed movements, not requests.
 * No implicit starting position is inferred for an unobserved registered asset.
 */
export function reconstructMovements(assetIds, batch) {
  if (!Array.isArray(assetIds) || !Array.isArray(batch)) {
    throw new TypeError('Expected registered assets and a batch of movements');
  }
  const histories = new Map();
  for (const assetId of assetIds) {
    if (!validId(assetId)) throw new TypeError('Invalid registered asset ID');
    if (histories.has(assetId)) throw new RangeError('Unexpected duplicate registered asset ID');
    histories.set(assetId, []);
  }
  const unique = new Map();
  const idConflicts = new Set();
  for (const raw of batch) {
    const row = normalize(raw);
    if (!histories.has(row.assetId)) throw new RangeError('Movement asset is not registered');
    const prior = unique.get(row.eventId);
    if (!prior) {
      unique.set(row.eventId, row);
      histories.get(row.assetId).push(row);
    } else if (!KEYS.every((key) => row[key] === prior[key])) {
      idConflicts.add(prior.assetId);
      idConflicts.add(row.assetId);
    }
  }
  return [...histories.keys()].sort().map((id) =>
    reconstructOne(id, histories.get(id), idConflicts.has(id)));
}

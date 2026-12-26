// Synthetic reconciliation for a single vehicle. This module does not acquire or persist data.
const isTime = (value) => Number.isSafeInteger(value) && value >= 0;

/**
 * Observations: [{ slot: string, observedAtMs: integer }], all from the same vehicle.
 * Policy: { asOfMs: integer, maxAgeMs: positive integer }, on the same clock.
 * CURRENT only when a unique newest slot is younger than maxAgeMs.
 * At ages >= maxAgeMs it is STALE; equally recent opposing slots are always CONFLICT.
 */
export function reconcileLocation(observations, { asOfMs, maxAgeMs } = {}) {
  if (!Array.isArray(observations) || !isTime(asOfMs) || !isTime(maxAgeMs) || maxAgeMs === 0) {
    throw new TypeError('Expected observations and a valid clock/expiry policy');
  }
  let newest = -1;
  const slots = new Set();

  // O for…of percorre os valores de observations. Em cada volta, record representa um deles.
  for (const record of observations) {
    const { slot, observedAtMs } = record ?? {};
    if (typeof slot !== 'string' || !slot.trim() || !isTime(observedAtMs) || observedAtMs > asOfMs) {
      throw new TypeError('Observation requires a non-empty slot and valid non-future timestamp');
    }
    if (observedAtMs > newest) {
      slots.clear();
      newest = observedAtMs;
    }
    if (observedAtMs === newest) slots.add(slot.trim());
  }

  const unconfirmed = { confirmedSlot: null, latestKnown: null };
  if (newest < 0) return { state: 'UNOBSERVED', ...unconfirmed };

  const ageMs = asOfMs - newest;
  if (slots.size > 1) {
    return { state: 'CONFLICT', ...unconfirmed,
      conflict: { slots: [...slots].sort(), observedAtMs: newest, ageMs } };
  }

  const [slot] = slots;
  const latestKnown = { slot, observedAtMs: newest, ageMs };
  return ageMs < maxAgeMs
    ? { state: 'CURRENT', confirmedSlot: slot, latestKnown }
    : { state: 'STALE', confirmedSlot: null, latestKnown };
}

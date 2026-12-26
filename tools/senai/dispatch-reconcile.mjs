// SENAI #13173: reconcile one order's component counts without releasing,
// shipping, confirming physical departure, or persisting any records.
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const PLAN = ['componentId', 'quantity'];
const RECEIPT = ['orderId', 'receiptId', ...PLAN];

function id(value, label) {
  if (typeof value !== 'string' || !ID.test(value)) throw new TypeError('Invalid ' + label);
}

function readRow(raw, fields) {
  if (!raw || typeof raw !== 'object' ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
      Reflect.ownKeys(raw).length !== fields.length) {
    throw new TypeError('Expected a closed record');
  }
  const row = {};
  // O for…of percorre os valores de fields. Em cada volta, field representa um deles.
  for (const field of fields) {
    const descriptor = Object.getOwnPropertyDescriptor(raw, field);
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) {
      throw new TypeError('Expected a closed record');
    }
    row[field] = descriptor.value;
  }
  id(row.componentId, 'componentId');
  if (!Number.isSafeInteger(row.quantity) || row.quantity <= 0) {
    throw new TypeError('Quantity must be a positive safe integer');
  }
  return row;
}

// Ao chamar plus, o primeiro argumento chega como a. Siga esse nome até a próxima operação.
function plus(a, b) {
  const sum = a + b;
  if (!Number.isSafeInteger(sum)) throw new RangeError('Quantity overflow');
  return sum;
}

/**
 * Plan contains one record per component for this order. Each receipt describes
 * a distinct incremental count; repeat the identical receipt ID to replay it.
 * Conflicting identities must be corrected before reconciliation can resume.
 * COUNTS_MATCH is only equality of counts by identity, not dispatch evidence.
 * receiptCount reports distinct receipts as documentary coverage only.
 */
export function reconcileDispatch(orderId, plan, receipts) {
  id(orderId, 'orderId');
  if (!Array.isArray(plan) || !plan.length || !Array.isArray(receipts)) {
    throw new TypeError('Expected a nonempty plan and receipt array');
  }

  const plannedByComponent = new Map();
  let plannedUnits = 0;
  for (const raw of plan) {
    const row = readRow(raw, PLAN);
    if (plannedByComponent.has(row.componentId)) throw new RangeError('Duplicate planned component');
    plannedByComponent.set(row.componentId, row.quantity);
    plannedUnits = plus(plannedUnits, row.quantity);
  }

  const receiptsById = new Map();
  for (const raw of receipts) {
    const row = readRow(raw, RECEIPT);
    id(row.receiptId, 'receiptId');
    if (row.orderId !== orderId) throw new RangeError('Receipt belongs to another order');
    const previous = receiptsById.get(row.receiptId);
    if (!previous) receiptsById.set(row.receiptId, row);
    else if (!RECEIPT.every((key) => row[key] === previous[key])) {
      throw new RangeError('Conflicting receipt ID: ' + row.receiptId);
    }
  }

  const checkedByComponent = new Map();
  let checkedUnits = 0;
  for (const {componentId, quantity} of receiptsById.values()) {
    checkedByComponent.set(componentId, plus(checkedByComponent.get(componentId) ?? 0, quantity));
    checkedUnits = plus(checkedUnits, quantity);
  }
  // shortages começa sem itens. Procure um push para descobrir como a lista cresce.
  const shortages = [];
  const surpluses = [];
  const unknown = [];
  for (const componentId of [...new Set([...plannedByComponent.keys(), ...checkedByComponent.keys()])].sort()) {
    const expected = plannedByComponent.get(componentId);
    const checked = checkedByComponent.get(componentId) ?? 0;
    if (expected === undefined) unknown.push({ componentId, quantity: checked });
    else if (checked < expected) shortages.push({ componentId, quantity: expected - checked });
    else if (checked > expected) surpluses.push({ componentId, quantity: checked - expected });
  }
  const status = shortages.length || surpluses.length || unknown.length ? 'DISCREPANCY' : 'COUNTS_MATCH';
  return { orderId, status, plannedUnits, checkedUnits, receiptCount: receiptsById.size, shortages, surpluses, unknown };
}

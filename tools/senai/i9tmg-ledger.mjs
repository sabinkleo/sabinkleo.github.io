const names = Object.freeze(['input', 'useful', 'reusable', 'loss']);

// Ao chamar fail, o primeiro argumento chega como index. Siga esse nome até a próxima operação.
function fail(index, reason) {
  throw new TypeError(`events[${index}]: ${reason}`);
}

function normalize(raw, index) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(index, 'expected an event record');
  const prototype = Object.getPrototypeOf(raw);
  if (prototype !== Object.prototype && prototype !== null) fail(index, 'expected an event record');

  const typeDescriptor = Object.getOwnPropertyDescriptor(raw, 'type');
  if (!typeDescriptor || !Object.hasOwn(typeDescriptor, 'value')) fail(index, 'unknown event type');
  const type = typeDescriptor.value;
  if (type !== 'measure' && type !== 'reserve') fail(index, 'unknown event type');

  const required = type === 'measure'
    ? ['eventId', 'lotId', 'type', ...names]
    : ['eventId', 'lotId', 'type'];
  const ownKeys = Reflect.ownKeys(raw);
  // O for…of percorre os valores de ownKeys. Em cada volta, key representa um deles.
  for (const key of ownKeys) {
    if (typeof key !== 'string' || !required.includes(key)) fail(index, 'unexpected field');
  }
  for (const key of required) {
    if (!Object.hasOwn(raw, key)) {
      if (key === 'eventId' || key === 'lotId') fail(index, `invalid ${key}`);
      fail(index, `${key} must be a non-negative safe integer`);
    }
  }

  const values = Object.create(null);
  for (const key of required) {
    const descriptor = Object.getOwnPropertyDescriptor(raw, key);
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail(index, `invalid ${key}`);
    values[key] = descriptor.value;
  }

  const { eventId, lotId } = values;
  for (const [key, value] of Object.entries({ eventId, lotId })) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(value)) fail(index, `invalid ${key}`);
  }
  // measure começa sem itens. Procure um push para descobrir como a lista cresce.
  const measure = [];
  if (type === 'measure') {
    for (const name of names) {
      const value = values[name];
      if (!Number.isSafeInteger(value) || value < 0) {
        fail(index, `${name} must be a non-negative safe integer`);
      }
      measure.push(value);
    }
    if (measure[0] === 0) fail(index, 'input must be positive');
  }
  return { eventId, lotId, type, measure };
}

/** Replay synthetic JSON records into an independent, in-memory lot ledger. */
export function accountMaterial(events) {
  if (!Array.isArray(events)) throw new TypeError('expected an event array');
  const received = new Map();
  const lots = new Map();
  for (const [i, raw] of events.entries()) {
    const { eventId, lotId, type, measure } = normalize(raw, i);
    const signature = JSON.stringify([lotId, type, ...measure]);
    if (received.has(eventId)) {
      if (received.get(eventId) !== signature) fail(i, 'event ID collision');
      continue;
    }
    if (type === 'measure') {
      if (lots.has(lotId)) fail(i, 'lot already measured');
      const [input, useful, reusable, loss] = measure;
      // Subtract in stages so invalid sums cannot overflow integer precision.
      if (useful > input || reusable > input - useful || loss > input - useful - reusable) {
        fail(i, 'classified area exceeds input');
      }
      const unmeasured = input - useful - reusable - loss;
      lots.set(lotId, {
        lotId, input, useful, reusable, loss, unmeasured,
        classified: input - unmeasured, reserved: 0, available: reusable,
      });
    } else {
      const lot = lots.get(lotId);
      if (!lot) fail(i, 'measure before reserving');
      if (lot.reserved) fail(i, 'reusable area already reserved');
      if (!lot.reusable) fail(i, 'no reusable area');
      lot.reserved = lot.reusable;
      lot.available = 0;
    }
    received.set(eventId, signature);
  }
  return [...lots.values()];
}

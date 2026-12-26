// export torna a função disponível a outros módulos. A chamada é que executa o corpo entre chaves.
// A fictional day, not an export or reconstruction of any company.
export function labFixtures(variant = 'divergent') {
  if (!['divergent', 'matched'].includes(variant)) throw new TypeError('Unknown synthetic scenario');
  const scopeId = 'DEMO-RECEPTION';
  const event = (index, direction, seconds) => ({
    scopeId, eventId: 'DEMO-MOVE-' + index, direction,
    timestamp: '2026-12-21T08:00:' + String(seconds).padStart(2, '0') + '.000Z',
  });
  const arrivals = Array.from({ length: 5 }, (_, i) => event(i + 1, 'ARRIVAL', i + 1));
  const departures = Array.from({ length: 3 }, (_, i) => event(i + 6, 'DEPARTURE', i + 21));
  const position = (id, flags) => ({
    slotId: 'DEMO-POS-' + id, eligible: true, blocked: false, occupant: false, reservation: false,
    ...flags,
  });
  const orderId = 'DEMO-ORDER';
  const receipt = (id, componentId, quantity) => ({ orderId, receiptId: 'DEMO-PACK-' + id, componentId, quantity });
  const a = receipt(1, 'DEMO-SKU-A', variant === 'divergent' ? 6 : 7);
  const b = receipt(2, 'DEMO-SKU-B', variant === 'divergent' ? 4 : 3);
  return {
    date: '2026-12-21',
    reception: {
      scopeId, gapThresholdMs: 10_000, openingBalance: 0,
      events: [...departures, ...arrivals, { ...arrivals[0] }],
    },
    capacity: [
      position(1, { eligible: false, occupant: 'DEMO-LOAD-A' }),
      position(2, { blocked: true }),
      position(3, { occupant: 'DEMO-LOAD-B' }),
      position(4, { reservation: 'DEMO-CLAIM-A' }),
      position(5), position(6, { occupant: null }),
      position(7, { eligible: null }),
    ],
    picking: {
      currentLotOrder: ['DEMO-LOT-2', 'DEMO-LOT-1', 'DEMO-LOT-3'],
      until: 480,
      lots: [
        { id: 'DEMO-LOT-1', sku: 'DEMO-SKU-A', qty: 8, arrivedAt: 0 },
        { id: 'DEMO-LOT-2', sku: 'DEMO-SKU-A', qty: 4, arrivedAt: 30 },
        { id: 'DEMO-LOT-3', sku: 'DEMO-SKU-B', qty: 4, arrivedAt: 10 },
      ],
      demands: [
        { id: 'DEMO-PICK-A', sku: 'DEMO-SKU-A', qty: 7, requestedAt: 60 },
        { id: 'DEMO-PICK-B', sku: 'DEMO-SKU-B', qty: 3, requestedAt: 60 },
      ],
    },
    groupingPieces: 4,
    dispatch: { orderId, receipts: [a, b, { ...a }] },
  };
}

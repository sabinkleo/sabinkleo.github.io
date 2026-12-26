// export torna a função disponível a outros módulos. A chamada é que executa o corpo entre chaves.
// Synthetic and deterministic. No sensors, credentials, network calls, or live work orders.
const register = [['AT-01','A1'],['AT-02','A2'],['AT-03','B1']];
const readings = new Map([['AT-01','A1'],['AT-02','B2']]);
const schedule = [
  { id:'AT-01', en:'Packing conveyor', pt:'Esteira de embalagem', days:-4 },
  { id:'AT-02', en:'Air compressor', pt:'Compressor de ar', days:5 },
  { id:'AT-03', en:'Pallet scale', pt:'Balança de pallets', days:18 },
];
export function reconcileAssets() {
  return register.map(([id, expected]) => {
    const actual = readings.get(id) ?? null;
    return { id, expected, actual, state: actual === null ? 'absent' : actual === expected ? 'read' : 'moved' };
  });
}
export function planMaintenance(horizon) {
  if (![0,7,30].includes(horizon)) throw new RangeError('Unsupported maintenance horizon');
  return schedule.filter(asset => horizon === 0 ? asset.days < 0 : asset.days <= horizon)
    .sort((a,b) => a.days-b.days).map(asset => ({...asset}));
}

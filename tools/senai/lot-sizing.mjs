// export torna a função disponível a outros módulos. A chamada é que executa o corpo entre chaves.
// A didactic quantity calculation, not instructions for operating equipment.
export function calculateLots(units, lotSize) {
  if (!Number.isSafeInteger(units) || units < 0) {
    throw new RangeError('units must be a non-negative safe integer');
  }
  if (!Number.isSafeInteger(lotSize) || lotSize <= 0) {
    throw new RangeError('lotSize must be a positive safe integer');
  }

  const total = BigInt(units);
  const size = BigInt(lotSize);
  const surplus = total % size;

  return {
    fullLots: Number(total / size),
    remainder: Number(surplus),
    // Zero means no open lot; this is not a forecast for starting a new lot.
    shortfall: surplus === 0n ? 0 : Number(size - surplus),
  };
}

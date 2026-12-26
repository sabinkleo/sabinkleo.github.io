import { pathToFileURL } from 'node:url';

function checkIds(ids, label) {
  if (!Array.isArray(ids)) throw new TypeError(`${label}: esperado vetor de IDs`);
  // O for…of percorre os valores de ids. Em cada volta, id representa um deles.
  for (const id of ids) {
    if (typeof id !== 'string' || !id || id.trim() !== id) {
      throw new TypeError(`${label}: ID vazio ou inválido`);
    }
  }
}

function validatePlan(value, cohort, label) {
  if (!value || typeof value !== 'object') throw new TypeError(`${label}: plano inválido`);
  const seen = new Set();
  for (const bucket of ['assigned', 'overflow']) {
    const ids = value[bucket];
    checkIds(ids, `${label}.${bucket}`);
    for (const id of ids) {
      if (!cohort.has(id)) throw new Error(`${label}: ID fora da coorte: ${id}`);
      if (seen.has(id)) throw new Error(`${label}: ID duplicado: ${id}`);
      seen.add(id);
    }
  }
  const missing = [...cohort].filter(id => !seen.has(id)).sort();
  if (missing.length) throw new Error(`${label}: IDs faltando: ${missing.join(', ')}`);
  return new Set(value.assigned);
}

export function comparePlans(incoming, before, after) {
  checkIds(incoming, 'incoming');
  if (!incoming.length) throw new Error('incoming: coorte vazia');
  const cohort = new Set();
  for (const id of incoming) {
    if (cohort.has(id)) throw new Error(`incoming: ID duplicado: ${id}`);
    cohort.add(id);
  }
  const previous = validatePlan(before, cohort, 'before');
  const next = validatePlan(after, cohort, 'after');
  const totals = assigned => ({assigned: assigned.size, overflow: cohort.size - assigned.size});
  return {
    total: cohort.size,
    before: totals(previous),
    after: totals(next),
    recovered: [...next].filter(id => !previous.has(id)).sort(),
    regressed: [...previous].filter(id => !next.has(id)).sort(),
    netAssigned: next.size - previous.size,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3 || process.argv[2] !== '--demo') {
    process.stderr.write('Uso: node tools/senai/jtekt-cohort.mjs --demo\n');
    process.exitCode = 2;
  } else {
    const incoming = ['P06', 'P07', 'P08', 'P09', 'P10'];
    const before = { assigned: incoming.slice(0, 3), overflow: incoming.slice(3) };
    const after = { assigned: incoming, overflow: [] };
    process.stdout.write(JSON.stringify(comparePlans(incoming, before, after), null, 2) + '\n');
  }
}

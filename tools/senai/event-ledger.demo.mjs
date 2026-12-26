// Aqui summarizeEventLedger vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import { summarizeEventLedger } from './event-ledger.mjs';

const scopeId = 'LAB-SINTETICO';
const t = (second) => '2026-12-21T12:00:' + String(second).padStart(2, '0') + '.000Z';
const e = (eventId, entityId, type, second) => ({
  scopeId, eventId, entityId, type, timestamp: t(second),
});
const start = e('e-02', 'ENTREGA-01', 'STARTED', 7);
const report = summarizeEventLedger(scopeId, [
  e('e-03', 'ENTREGA-01', 'FINISHED', 18), start,
  e('e-05', 'ESTOQUE-02', 'QUEUED', 3),
  e('e-01', 'ENTREGA-01', 'QUEUED', 2), { ...start },
  e('e-06', 'SERVICO-03', 'STARTED', 14),
  e('e-04', 'SERVICO-03', 'QUEUED', 6),
]);
console.log(JSON.stringify(report, null, 2));

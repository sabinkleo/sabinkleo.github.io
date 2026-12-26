import { summarizeEventLedger } from './event-ledger.mjs';

export const EVENT_CSV_LIMITS = Object.freeze({
  bytes: 1_048_576,
  events: 5_000,
  fieldCodeUnits: 256,
});
const HEADER = ['scopeId', 'eventId', 'entityId', 'type', 'timestamp'];

export class EventCsvError extends Error {
  constructor(line, code, description) {
    super('Linha ' + line + ': ' + description);
    this.name = 'EventCsvError';
    this.code = code;
    this.line = line;
  }
}

function fail(line, code, description) {
  throw new EventCsvError(line, code, description);
}

function parseRecords(csv) {
  if (typeof csv !== 'string') fail(1, 'INPUT', 'esperado texto CSV');
  if (csv.length > EVENT_CSV_LIMITS.bytes ||
      new TextEncoder().encode(csv).byteLength > EVENT_CSV_LIMITS.bytes) {
    fail(1, 'SIZE_LIMIT', 'arquivo ultrapassa 1 MiB em UTF-8');
  }

  // rows começa sem itens. Procure um push para descobrir como a lista cresce.
  const rows = [];
  let line = 1;
  let lineStart = 1;
  let fields = [];
  let field = '';
  let state = 'start';
  let pending = false;

  const append = (value) => {
    field += value;
    if (field.length > EVENT_CSV_LIMITS.fieldCodeUnits) {
      fail(lineStart, 'FIELD_LIMIT', 'campo ultrapassa 256 unidades UTF-16');
    }
  };
  const closeField = () => {
    if (fields.length === HEADER.length) {
      fail(lineStart, 'FIELD_COUNT', 'esperadas exatamente cinco colunas');
    }
    fields.push(field);
    field = '';
    state = 'start';
  };
  const closeRow = () => {
    closeField();
    if (fields.length !== HEADER.length) {
      fail(lineStart, 'FIELD_COUNT', 'esperadas exatamente cinco colunas');
    }
    if (rows.length >= EVENT_CSV_LIMITS.events + 1) {
      fail(lineStart, 'ROW_LIMIT', 'lote ultrapassa 5.000 eventos');
    }
    rows.push({ line: lineStart, fields });
    fields = [];
    pending = false;
  };

  for (let i = csv.charCodeAt(0) === 0xfeff ? 1 : 0; i < csv.length; i += 1) {
    const c = csv[i];
    pending = true;
    if (c === '\r' || c === '\n') {
      if (c === '\r') {
        if (csv[i + 1] !== '\n') fail(line, 'NEWLINE', 'retorno sem quebra correspondente');
        i += 1;
      }
      if (state === 'quoted') append(c === '\r' ? '\r\n' : '\n');
      else closeRow();
      line += 1;
      if (state !== 'quoted') lineStart = line;
    } else if (state === 'quoted') {
      if (c !== '"') append(c);
      else if (csv[i + 1] === '"') {
        append('"');
        i += 1;
      } else {
        state = 'closed';
      }
    } else if (c === ',') {
      closeField();
    } else if (state === 'closed') {
      fail(line, 'QUOTE', 'caractere depois de fechar aspas');
    } else if (c === '"') {
      if (state !== 'start') fail(line, 'QUOTE', 'aspas fora do início do campo');
      state = 'quoted';
    } else {
      state = 'plain';
      append(c);
    }
  }
  if (state === 'quoted') fail(lineStart, 'QUOTE', 'campo entre aspas não terminado');
  if (pending) closeRow();
  if (!rows.length || !HEADER.every((name, i) => rows[0].fields[i] === name)) {
    fail(1, 'HEADER', 'cabeçalho fora do contrato');
  }
  return rows.slice(1);
}

const REASONS = new Map([
  ['Invalid scopeId', 'escopo em formato inválido'],
  ['Invalid eventId', 'identificador do evento inválido'],
  ['Invalid entityId', 'identificador do item inválido'],
  ['Mixed event scopes', 'evento de outro escopo'],
  ['Invalid event type', 'tipo de evento inválido'],
  ['Expected canonical UTC timestamp', 'data fora do formato UTC canônico'],
  ['Invalid UTC timestamp', 'data UTC inválida'],
  ['Event ID reused with different payload', 'identificador reutilizado com outro conteúdo'],
  ['Ambiguous timestamp tie for entity', 'empate de horário para o mesmo item'],
  ['Invalid or missing transition', 'transição inválida ou ausente'],
]);

/** Read a closed, bounded event CSV and validate the entire batch once. */
export function summarizeEventCsv(scopeId, csv) {
  const rows = parseRecords(csv);
  // Leia a transformação de um único item dentro de map. O conjunto dos resultados forma batch.
  const batch = rows.map(({ fields }) => Object.fromEntries(HEADER.map((key, i) => [key, fields[i]])));
  try {
    return summarizeEventLedger(scopeId, batch);
  } catch (error) {
    const description = REASONS.get(error.message);
    if (!description) throw error;
    const line = rows[error.eventIndex]?.line ?? 1;
    fail(line, 'EVENT', description);
  }
}

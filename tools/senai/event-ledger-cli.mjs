import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { EVENT_CSV_LIMITS, EventCsvError, summarizeEventCsv } from './event-ledger-csv.mjs';

const DEMO = new URL('./event-ledger-synthetic.csv', import.meta.url);
const USAGE = [
  'Uso: node tools/senai/event-ledger-cli.mjs --scope ESCOPO [arquivo.csv|-]',
  '     node tools/senai/event-ledger-cli.mjs --demo',
  'Sem arquivo, lê CSV do stdin. A saída padrão é um resumo JSON sem identificadores.',
  'Códigos de saída: 0 sucesso, 2 uso, 3 CSV, 4 leitura, 1 erro interno.',
].join('\n');

class InputError extends Error {}
const csvError = (code, description) => new EventCsvError(1, code, description);
const sizeError = () => csvError('SIZE_LIMIT', 'arquivo ultrapassa 1 MiB em UTF-8');

// Ao chamar parseArgs, o primeiro argumento chega como args. Siga esse nome até a próxima operação.
function parseArgs(args) {
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) return { help: true };
  if (args.length === 1 && args[0] === '--demo') return { scope: 'LAB', file: fileURLToPath(DEMO) };
  if (args[0] === '--scope' && [2, 3].includes(args.length) &&
      /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(args[1])) {
    const file = args[2] ?? '-';
    if (file === '-' || (file && !file.startsWith('-'))) return { scope: args[1], file };
  }
  return null;
}

async function readStream(stream) {
  const chunks = [];
  let bytes = 0;
  // O for…of percorre os valores de stream. Em cada volta, chunk representa um deles.
  for await (const chunk of stream) {
    bytes += chunk.byteLength;
    if (bytes > EVENT_CSV_LIMITS.bytes) throw sizeError();
    chunks.push(chunk);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks, bytes));
  } catch {
    throw csvError('ENCODING', 'entrada não é UTF-8 válido');
  }
}

async function readInput(file) {
  try {
    if (file === '-') return await readStream(process.stdin);
    // A execução deste trecho espera o resultado da promessa antes de atribuir um valor a handle.
    const handle = await open(file, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      const stat = await handle.stat();
      if (!stat.isFile()) throw new InputError();
      if (stat.size > EVENT_CSV_LIMITS.bytes) throw sizeError();
      return await readStream(handle.createReadStream({ autoClose: false }));
    } finally {
      await handle.close();
    }
  } catch (error) {
    if (error instanceof EventCsvError) throw error;
    throw new InputError();
  }
}

function durationStats(jobs, key) {
  let count = 0;
  let minMs = null;
  let maxMs = null;
  for (const job of jobs) {
    const value = job[key];
    if (value === null) continue;
    count += 1;
    minMs = minMs === null ? value : Math.min(minMs, value);
    maxMs = maxMs === null ? value : Math.max(maxMs, value);
  }
  return { count, minMs, maxMs };
}

async function run(args) {
  const options = parseArgs(args);
  if (!options) {
    console.error('ARGUMENTS: argumentos inválidos; use --help');
    return 2;
  }
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  try {
    const csv = await readInput(options.file);
    const output = summarizeEventCsv(options.scope, csv);
    console.log(JSON.stringify({
      acceptedCount: output.acceptedCount,
      replayedCount: output.replayedCount,
      counts: output.counts,
      waitMs: durationStats(output.jobs, 'waitMs'),
      executionMs: durationStats(output.jobs, 'executionMs'),
    }));
    return 0;
  } catch (error) {
    if (error instanceof EventCsvError) {
      console.error(error.code + ': ' + error.message);
      return 3;
    }
    if (error instanceof InputError) {
      console.error('INPUT_IO: não foi possível ler um arquivo regular ou stdin');
      return 4;
    }
    console.error('INTERNAL: não foi possível gerar o resumo');
    return 1;
  }
}

process.exitCode = await run(process.argv.slice(2));

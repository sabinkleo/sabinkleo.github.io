// Aqui readFileSync vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync('src/rug/' + f, 'utf8');
export function html(pt = false) {
  return read('shell.html')
    .replace('LANG', pt ? 'pt-BR' : 'en')
    .replace(
      'GAME',
      () =>
        '<script>/*' +
        read('MIT.txt') +
        '*/\n' +
        read('matter.cjs') +
        '</script><script>\n' +
        ['levels', 'physics', 'save', 'draw', 'mint', 'input']
          .map((f) => read(f + '.js'))
          .join('\n') +
        '</script>',
    );
}
if (process.argv[1] === new URL(import.meta.url).pathname)
  writeFileSync('RugPull.html', html());

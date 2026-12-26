import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

// A execução deste trecho espera o resultado da promessa antes de atribuir um valor a html.
const html = await readFile(new URL('../n1/visao/index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
function scriptRequests(search) {
  const loaded = [];
  const element = () => ({
    addEventListener() {},
    classList: { add() {} },
  });
  const storage = { getItem: () => null };
  const context = {
    URLSearchParams,
    location: { search },
    isSecureContext: true,
    window: { addEventListener() {} },
    sessionStorage: storage,
    localStorage: storage,
    document: {
      body: element(),
      head: { append: (script) => loaded.push(script.src) },
      createElement: element,
      getElementById: element,
      querySelectorAll: () => [],
    },
  };
  for (const [, attributes, source] of scripts) {
    const src = attributes.match(/\bsrc="([^"]+)"/);
    if (src) loaded.push(src[1]);
    else runInNewContext(source, context);
  }
  return loaded;
}

test('modo treino não requisita leitor QR externo', () => {
  assert.deepEqual(scriptRequests('?treino=endereco'), []);
});
test('modo normal mantém o fallback para câmera', () => {
  assert.deepEqual(scriptRequests(''), ['https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js']);
});

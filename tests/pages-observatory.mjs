import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const origin = 'https://verticelabs.me';

export function verifyObservatory(root) {
  const read = (name) => readFileSync(join(root, name), 'utf8');
  const slugs = Object.keys(JSON.parse(read('observatorio/edicoes.json')));
  assert.ok(slugs.length, 'Missing published Observatory editions');
  // O for…of percorre os valores de slugs. Em cada volta, slug representa um deles.
  for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);

  for (const slug of ['', ...slugs]) {
    const suffix = slug ? slug + '/' : '';
    const routes = { 'pt-BR': '/observatorio/' + suffix, en: '/en/observatory/' + suffix };
    for (const [lang, route] of Object.entries(routes)) {
      const page = read(route.slice(1) + 'index.html');
      assert.ok(page.includes('<html lang="' + lang + '"'), route + ': language');
      assert.ok(page.includes('rel="canonical" href="' + origin + route + '"'), route + ': canonical');
      for (const [alternate, target] of Object.entries(routes)) {
        assert.ok(page.includes('rel="alternate" hreflang="' + alternate + '" href="' + origin + target + '"'), route + ': alternate ' + alternate);
      }
      assert.equal((page.match(/<header\b[^>]*\bdata-vl-header\b/g) ?? []).length, 1, route + ': shared masthead');
      for (const asset of ['/assets/fonts.css', '/assets/vl-nav.js']) assert.ok(page.includes(asset), route + ': ' + asset);
    }
  }
  console.log('Verified Observatory navigation and locale metadata on ' + (2 * (slugs.length + 1)) + ' assembled pages');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  verifyObservatory(process.argv[2] ?? 'dist');
}

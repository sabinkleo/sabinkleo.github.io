import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

const legacyPaths = [
  'src/styles/tokens.css', 'CNAME', 'robots.txt', 'analise-cripto', 'assets', 'bot/data', 'bot/history',
  'bot/results', 'bot/state', 'crm/config.json', 'crm/crm.mjs', 'crm/index.html',
  'crm/style.css', 'crm/transfer.mjs', 'drops', 'games', 'duelo-bot', 'estudos', 'horoscopo', 'klein',
  'bot/perps/engine.mjs',
  'n1', 'observatorio', 'perps', 'politica-de-privacidade', 'privacy',
  'radar-ia-cripto', 'raio-x-vendas', 'signal-lab', 'solucoes', 'tuning', 'tunning',
];

// Export only explicitly published editorial fields; no review notes, internal data or credentials.
async function buildArticleContexts(dir) {
  const manifest = JSON.parse(await readFile(new URL('observatorio/edicoes.json', dir), 'utf8'));
  for (const slug of Object.keys(manifest)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Error('Invalid article slug');
    const record = JSON.parse(await readFile(new URL('editorial/records/' + slug + '.json', import.meta.url), 'utf8'));
    if (record.slug !== slug || !['approved','published','updated'].includes(record.content_status)) throw Error('Non-public article');
    const fields = ['slug','title','summary','what_changed','who_is_affected','how_to_adapt','brazil_note','limitations','business_opportunity','opportunity_status','updated_at'];
    const context = Object.fromEntries(fields.map(key => [key, record[key]]));
    context.sources = record.sources.map(({title,url}) => ({title,url}));
    await writeFile(new URL('observatorio/' + slug + '/context.json', dir), JSON.stringify(context));
  }
}

// Standardize every published static page while preserving the offline game and print output.
async function attachPublicHud(dir, prefix = '') {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (['_astro', 'crm'].includes(entry.name)) continue;
    const url = new URL(encodeURIComponent(entry.name) + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) {
      await attachPublicHud(url, prefix + entry.name + '/');
      continue;
    }
    if (!entry.name.endsWith('.html')) continue;
    let html = await readFile(url, 'utf8');
    if (prefix === 'solucoes/' && entry.name === 'index.html') {
      const email = process.env.PUBLIC_CONTACT_EMAIL || '';
      if (/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) {
        html = html.replace('<a class="secondary-link" id="contact-email" hidden>', '<a class="secondary-link" id="contact-email" href="mailto:' + encodeURIComponent(email).replace('%40','@') + '">');
      }
    }
    const assets = [];
    if (/^(?:n1|drops|tuning|tunning|raio-x-vendas|estudos|horoscopo|klein)\//.test(prefix) && !html.includes('/assets/product-tools.css')) {
      assets.push('<link rel="stylesheet" href="/assets/product-tools.css">');
    }
    const offlineGame = prefix === 'games/embercrown/' && entry.name === 'index.html';
    if (!html.includes('data-vl-theme') && !html.includes('/assets/vl-theme.css')) {
      if (offlineGame) {
        let theme = await readFile(new URL('assets/vl-theme.css', import.meta.url), 'utf8');
        const tokens = await readFile(new URL('assets/vl-tokens.css', import.meta.url), 'utf8');
        theme = theme.replace('@import url("/assets/vl-tokens.css");', tokens);
        assets.push('<style data-vl-theme>' + theme + '</style>');
      } else {
        assets.push('<link data-vl-theme rel="stylesheet" href="/assets/vl-theme.css">');
        if (!html.includes('name="theme-color"')) {
          assets.push('<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f7f2ef"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#171216">');
        }
      }
    }
    if (prefix !== 'crm/' && !prefix.startsWith('games/') && !prefix.startsWith('teardown/') && !html.includes('/assets/command-hud.js')) {
      assets.push('<link rel="stylesheet" href="/assets/command-hud.css"><script defer src="/assets/command-hud.js"></script>');
    }
    if (!/<body[^>]*\bclass="[^"]*\bvl-themed\b/.test(html)) {
      html = html.replace(/<body(\s[^>]*)?>/i, (tag) => tag.includes('class=') ? tag.replace(/class="([^"]*)"/, 'class="$1 vl-themed"') : tag.replace('<body', '<body class="vl-themed"'));
    }
    if (/<meta name="theme-color"(?![^>]*prefers-color-scheme)/i.test(html)) {
      html = html.replace(/<meta name="theme-color"[^>]*>/i, '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f7f2ef"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#171216">');
    }
    if (assets.length) html = html.replace(/<\/head>/i, assets.join('') + '</head>');
    await writeFile(url, html);
  }
}

export default defineConfig({
  site: 'https://verticelabs.me',
  trailingSlash: 'always',
  vite: { plugins: [tailwindcss()] },
  integrations: [{
    name: 'vertice-legacy-routes',
    hooks: {
      'astro:config:setup': ({ addRenderer }) => addRenderer({
        name: 'vertice-native-diagnostic',
        serverEntrypoint: fileURLToPath(new URL('./src/renderers/diagnostic-server.mjs', import.meta.url)),
        clientEntrypoint: fileURLToPath(new URL('./src/renderers/diagnostic-client.mjs', import.meta.url)),
      }),
      'astro:build:done': async ({ dir }) => {
        await Promise.all(legacyPaths.map((path) => cp(
          new URL(path, import.meta.url), new URL(path, dir),
          { recursive: true, filter: (source) => !source.endsWith('/vision-worker') },
        )));
        await cp(new URL('index.html', import.meta.url), new URL('pt/catalogo/index.html', dir), { recursive: true });
        await buildArticleContexts(dir);
        const output = fileURLToPath(dir);
        // The index and navigation must see the final translated and legacy routes.
        execFileSync('python3', ['-m', 'editorial.bilingual', '--output', output], {stdio: 'inherit'});
        await attachPublicHud(dir);
        execFileSync('python3', ['-m', 'tools.build_directory', output], {stdio: 'inherit'});
      },
    },
  }],
});

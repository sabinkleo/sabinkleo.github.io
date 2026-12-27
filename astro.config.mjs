import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

const legacyPaths = [
  'src/styles/tokens.css', 'CNAME', 'robots.txt', 'analise-cripto', 'assets', 'bot/data', 'bot/history',
  'bot/results', 'bot/state', 'crm/config.json', 'crm/crm.mjs', 'crm/index.html',
  'crm/style.css', 'crm/transfer.mjs', 'drops', 'games', 'duelo-bot', 'estudos', 'horoscopo', 'klein',
  'bot/perps/engine.mjs',
  'n1', 'studio', 'observatorio', 'perps', 'politica-de-privacidade', 'privacy',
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

function sharedHeader(en, html) {
  // Reuse real translations from the editorial build, including article slugs.
  const pairs = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="(en|pt-BR)" href="https:\/\/verticelabs\.me(\/[^"]*)"/g)]
    .map(([, locale, path]) => [locale, path]));
  const home = en ? '/' : '/pt/';
  const labels = en
    ? { index:'VÉRTICE / INDEX', tools:'Tools', observatory:'Observatory', solutions:'Solutions', engineering:'Engineering', diagnosis:'Free diagnosis', language:'Language', theme:'Use lavender background', workshop:'ALSO IN THE WORKSHOP', arcade:'Arcade' }
    : { index:'VÉRTICE / ÍNDICE', tools:'Ferramentas', observatory:'Observatório', solutions:'Soluções', engineering:'Engenharia', diagnosis:'Diagnóstico grátis', language:'Idioma', theme:'Usar fundo lavanda', workshop:'TAMBÉM NA OFICINA', arcade:'Arcade' };
  return `<header class="vl-masthead" data-vl-header><div class="vl-masthead-inner"><a class="vl-wordmark" href="${home}" aria-label="Vértice Labs">Vértice<span>Labs</span></a><button class="vl-menu-toggle" type="button" aria-controls="vl-site-menu" aria-expanded="false" data-menu-open><span>Menu</span><span aria-hidden="true">+</span></button></div></header><dialog class="vl-menu-sheet" id="vl-site-menu" data-menu-sheet aria-labelledby="vl-menu-title"><div class="vl-menu-inner"><div class="vl-menu-head"><p id="vl-menu-title" class="vl-menu-label">${labels.index}</p><button class="vl-menu-close" type="button" aria-label="${en ? 'Close menu' : 'Fechar menu'}" data-menu-close>×</button></div><nav class="vl-menu-links" aria-label="${en ? 'Site menu' : 'Menu do site'}"><a href="${home}#inspection">${labels.tools}<span>01</span></a><a href="${en ? '/en/observatory/' : '/observatorio/'}">${labels.observatory}<span>02</span></a><a href="/solucoes/">${labels.solutions}<span>03</span></a><a data-attribution href="/en/">${labels.engineering}<span>04</span></a><a href="/raio-x-vendas/">${labels.diagnosis}<span>05</span></a></nav><div class="vl-menu-meta">${pairs.en && pairs['pt-BR'] ? `<div class="vl-language-switch" aria-label="${labels.language}"><a href="${pairs.en}" lang="en" hreflang="en"${en ? ' aria-current="page"' : ''}>EN</a><span aria-hidden="true">/</span><a href="${pairs['pt-BR']}" lang="pt-BR" hreflang="pt-BR"${en ? '' : ' aria-current="page"'}>PT</a></div>` : ''}<button class="vl-theme-toggle" type="button" data-theme-toggle><span data-theme-label>${labels.theme}</span><span aria-hidden="true">◐</span></button></div><div class="vl-menu-other"><span class="vl-menu-label">${labels.workshop}</span><a href="/games/">${labels.arcade} ↗</a><span data-hud-trigger></span></div></div></dialog>`;
}

function sharedFooter(en) {
  return `<div class="vl-legacy-footer-links"><span class="vl-footer-signature">VÉRTICE LABS / CURITIBA, BR</span><nav aria-label="${en ? 'Footer links' : 'Links do rodapé'}"><a href="${en ? '/en/observatory/' : '/observatorio/'}">${en ? 'Observatory' : 'Observatório'}</a><a href="/games/">Arcade</a><a href="/politica-de-privacidade/">${en ? 'Privacy' : 'Privacidade'}</a></nav></div>`;
}

function ensureSkipTarget(html) {
  const skip = html.match(/<a\b(?=[^>]*class=["'][^"']*(?:skip|vl-public-skip)[^"']*["'])[^>]*href=["']#([^"']+)["']/i);
  const requested = skip?.[1] || 'conteudo';
  if (new RegExp(`\\bid=["']${requested.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i').test(html)) return html;
  const main = html.match(/<main\b[^>]*>/i);
  if (main) {
    if (/\bid=["'][^"']+["']/i.test(main[0])) {
      return html.replace(main[0], `<span id="${requested}" tabindex="-1"></span>` + main[0]);
    }
    return html.replace(main[0], main[0].replace(/>$/, ` id="${requested}" tabindex="-1">`));
  }
  const dialogEnd = html.indexOf('</dialog>');
  const contentStart = dialogEnd >= 0 ? dialogEnd + '</dialog>'.length : html.indexOf('</header>') + '</header>'.length;
  const tail = html.slice(Math.max(0, contentStart));
  const content = tail.match(/<(?:section|article|h1|p|div)\b[^>]*>/i);
  if (content) {
    const target = content[0].replace(/>$/, ` id="${requested}" tabindex="-1">`);
    return html.slice(0, contentStart) + tail.replace(content[0], target);
  }
  return html.slice(0, contentStart) + `<span id="${requested}" tabindex="-1"></span>` + html.slice(contentStart);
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
    if (prefix.startsWith('studio/')) continue; // isolated mobile-first public demonstrations, own navigation
    if (['games/market-mayhem/', 'pt/games/market-mayhem/', 'games/rug-pull/', 'pt/games/rug-pull/'].includes(prefix)) continue; // self-contained Arcade games
    let html = await readFile(url, 'utf8');
    const en = /^en\//.test(prefix) || /<html\b[^>]*\blang=["']en(?:-[^"']+)?["']/i.test(html);
    html = html.replace(/<link\b[^>]*fonts\.googleapis\.com[^>]*>/gi, '').replace(/<link\b[^>]*fonts\.gstatic\.com[^>]*>/gi, '');
    if (!html.includes('data-vl-header')) {
      const header = sharedHeader(en, html);
      // Replace shared legacy headers while preserving route-specific navigation.
      const navPattern = /<nav\b(?:(?=[^>]*class=["'][^"']*\bvl-unified-nav\b[^"']*["'])|(?=[^>]*class=["'][^"']*\bvl-nav\b[^"']*["'])(?=[^>]*aria-label=["']Menu da Vértice["']))[^>]*>[\s\S]*?<\/nav>/i;
      const hasSkip = /<a\b[^>]*class=["'][^"']*(?:vl-public-skip|\bskip\b)[^"']*["']/i.test(html);
      const skip = `<a class="vl-public-skip" href="#conteudo">${en ? 'Skip to content' : 'Ir para o conteúdo'}</a>`;
      const hadNav = navPattern.test(html);
      if (hadNav) html = html.replace(navPattern, header);
      else html = html.replace(/<body([^>]*)>/i, `<body$1>${hasSkip ? '' : skip}${header}`);
      if (hadNav && !hasSkip) html = html.replace(header, skip + header);
      const footerLinks = sharedFooter(en);
      const markup = html.replace(/<script\b[\s\S]*?<\/script>/gi, match => ' '.repeat(match.length));
      const footerStart = markup.search(/<footer\b/i);
      if (footerStart >= 0) {
        const footerEnd = markup.toLowerCase().indexOf('</footer>', footerStart);
        if (footerEnd >= 0) html = html.slice(0, footerEnd) + footerLinks + html.slice(footerEnd);
      } else html = html.replace(/<\/body>/i, `<footer class="vl-global-footer">${footerLinks}</footer></body>`);
    }
    if (prefix !== 'crm/') html = ensureSkipTarget(html);
    if (['observatorio/github-cli-eventos-pr/', 'en/observatory/github-cli-eventos-pr/'].includes(prefix)) {
      const example = en
        ? 'Example for teams monitoring a pull request with preview access. Compare one CI event with a check every 30 seconds. Over 5 minutes, that means 10 checks if the first runs at 30 seconds. Log the actual wait. This calculation does not establish a time saving.'
        : 'Exemplo para equipes com acesso à prévia que acompanham um pull request. Compare um evento de CI com uma consulta a cada 30 segundos. Em 5 minutos, são 10 consultas se a primeira ocorrer aos 30 segundos. Meça a espera real. Essa conta não comprova economia de tempo.';
      html = html.replace('<div class="byline">', `<p>${example} <a href="#fontes">${en ? 'Check the GitHub sources' : 'Consultar fontes do GitHub'}</a></p><div class="byline">`);
    }
    if (prefix === 'solucoes/' && entry.name === 'index.html') {
      const email = process.env.PUBLIC_CONTACT_EMAIL || '';
      if (/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) {
        html = html.replace('<a class="secondary-link" id="contact-email" hidden>', '<a class="secondary-link" id="contact-email" href="mailto:' + encodeURIComponent(email).replace('%40','@') + '">');
      }
    }
    const assets = [];
    if (!html.includes('property="og:image"') && html.includes('property="og:title"')) {
      const card = {'raio-x-vendas/':'sales-pt', 'solucoes/':'solutions-pt', 'pt/catalogo/':'catalog-pt', 'games/':'arcade-pt'}[prefix];
      assets.push(`<meta property="og:image" content="https://verticelabs.me/social/${card || (en ? 'labs-en' : 'labs-pt')}.png">`);
    }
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
      }
    }
    if (prefix !== 'crm/' && !prefix.startsWith('games/') && !prefix.startsWith('teardown/') && !html.includes('/assets/command-hud.js')) {
      assets.push('<link rel="stylesheet" href="/assets/command-hud.css"><script defer src="/assets/command-hud.js"></script>');
    }
    if (!/<body[^>]*\bclass="[^"]*\bvl-themed\b/.test(html)) {
      html = html.replace(/<body(\s[^>]*)?>/i, (tag) => tag.includes('class=') ? tag.replace(/class="([^"]*)"/, 'class="$1 vl-themed"') : tag.replace('<body', '<body class="vl-themed"'));
    }
    // Brand controls the browser chrome; remove legacy OS-dependent variants.
    const themeColor = '<meta name="theme-color" content="#FFFFFF">';
    const themePattern = /<meta\b(?=[^>]*\sname\s*=\s*(?:"theme-color"|'theme-color'|theme-color(?=[\s/>])))[^>]*>/gi;
    if (html.search(themePattern) !== -1) {
      let seen = false;
      html = html.replace(themePattern, () => seen ? '' : (seen = true, themeColor));
    } else {
      assets.push(themeColor);
    }
    if (!html.includes('/assets/fonts.css')) assets.push('<link rel="stylesheet" href="/assets/fonts.css">');
    if (!html.includes('/assets/vl-nav.css')) assets.push('<link rel="stylesheet" href="/assets/vl-nav.css">');
    if (!html.includes('/assets/vl-nav.js')) assets.push('<script defer src="/assets/vl-nav.js"></script>');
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
        // Full local Astro preview only: do not copy fixture logs, screenshots or README.
        // The minimal production artifact uses a separate builder and never sees this list.
        await Promise.all(['laboratorio/index.html','laboratorio/css','laboratorio/js'].map(path =>
          cp(new URL(path, import.meta.url), new URL(path, dir), { recursive: true })));
        await cp(new URL('index.html', import.meta.url), new URL('pt/catalogo/index.html', dir), { recursive: true });
        // The shared consent UI ships outside Vite's asset pipeline.
        const consent = new URL('assets/measurement.js', dir);
        const { code } = await transform(await readFile(consent, 'utf8'), { minify: true });
        await writeFile(consent, code);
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

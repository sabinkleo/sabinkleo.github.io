// Only the explicit release routes may enter any discovery document.
// No filesystem walk, build timestamps, external requests or private runtime data.
export const origin = 'https://verticelabs.me';
const organization = {
  '@type': 'Organization', '@id': origin + '/#organizacao', name: 'Vértice Labs', url: origin + '/',
  areaServed: { '@type': 'City', name: 'Curitiba' }
};
const website = {
  '@type': 'WebSite', '@id': origin + '/#site', url: origin + '/', name: 'Vértice Labs',
  inLanguage: 'pt-BR', publisher: { '@id': organization['@id'] }
};
const reference = node => ({ '@id': node['@id'] });
const decode = text => text.replaceAll('&quot;', '"').replaceAll('&#39;', "'")
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
function one(html, re, path) {
  const values = [...html.matchAll(re)];
  if (values.length !== 1 || !values[0][1].trim()) throw Error('Invalid public metadata at ' + path + ' for ' + re);
  return decode(values[0][1].trim());
}
export function describe(path, html) {
  const url = one(html, /<link rel="canonical" href="([^"]+)"/g, path);
  if (url !== origin + path || !/^\/(?:[a-z0-9-]+\/)*$/.test(path)
    || /<meta[^>]+name="robots"[^>]+noindex/i.test(html)) throw Error('Noncanonical or excluded page ' + path);
  const title = one(html, /<title>([^<]+)<\/title>/g, path);
  const description = one(html, /<meta name="description" content="([^"]+)"/g, path);
  return { url, title, description };
}

function graphFor(path, { url, title, description }) {
  const guide = path.startsWith('/academy/guia/');
  const page = {
    '@type': path === '/academy/' ? 'CollectionPage' : 'WebPage', '@id': url + '#pagina',
    url, name: title, description, inLanguage: 'pt-BR', isPartOf: reference(website)
  };
  const graph = [page];
  if (path === '/') {
    graph.push(organization, website);
    page.about = reference(organization);
  } else if (path === '/solucoes/') {
    page.mainEntity = {
      '@type': 'ItemList',
      itemListElement: [
        ['sites', 'Landing pages e sites'], ['criativos', 'Criativos e Meta Ads'], ['atendimento', 'WhatsApp e funil de vendas']
      ].map(([id, name], i) => ({
        '@type': 'ListItem', position: i + 1,
        item: { '@type': 'Service', name, url: url + '#' + id, provider: reference(organization) }
      }))
    };
  } else if (guide) {
    page.mainEntity = { '@type': 'Article', headline: title.split(' | ')[0], inLanguage: 'pt-BR',
      mainEntityOfPage: reference(page), publisher: reference(organization), url, description };
  } else if (path === '/raio-x-vendas/' || path === '/academy/ferramentas/') {
    page.mainEntity = { '@type': 'WebApplication', name: title.split(' | ')[0],
      applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: 'pt-BR',
      url, publisher: reference(organization), offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' } };
  }
  if (path !== '/') {
    const steps = [['Vértice Labs', '/']];
    if (path.startsWith('/academy/') && path !== '/academy/') steps.push(['Vértice Academy', '/academy/']);
    steps.push([path === '/solucoes/' ? 'Serviços' : title.split(' | ')[0], path]);
    page.breadcrumb = { '@type': 'BreadcrumbList', itemListElement: steps.map(([name, slug], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: origin + slug
    })) };
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

// Add metadata after validating the original HTML. The schema.org vocabulary
// is data, never an exemption for external requests or scripts.
export function enrich(path, html) {
  const page = describe(path, html);
  if (path === '/') {
    html = html.replace('<!-- public-catalog -->', '<a href="/dados-publicos.json">Dados públicos</a>');
  }
  if (!html.includes('</head>')) throw Error('Missing head at ' + path);
  if (html.includes('application/ld+json') || html.includes('property="og:image"')) {
    throw Error('Review existing structured markup at ' + path);
  }
  const academy = path.startsWith('/academy/');
  const img = academy
    ? ['/academy/assets/learning-illustration.webp', 1152, 864, 'Ilustração da Vértice Academy gerada por IA']
    : ['/solucoes/media/raio-x.webp', 960, 600, 'Raio-X de Vendas, simulador da Vértice Labs'];
  const data = JSON.stringify(graphFor(path, page)).replaceAll('<', '\\u003c');
  return html.replace('</head>', () => [
    '<meta property="og:site_name" content="Vértice Labs">',
    '<meta property="og:locale" content="pt_BR">',
    '<meta property="og:image" content="' + origin + img[0] + '">',
    '<meta property="og:image:width" content="' + img[1] + '">',
    '<meta property="og:image:height" content="' + img[2] + '">',
    '<meta property="og:image:alt" content="' + img[3] + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<script type="application/ld+json">' + data + '</script>', '</head>'
  ].join('\n'));
}

export function discovery(pages) {
  if (new Set(pages.map(p => p.url)).size !== pages.length) throw Error('Duplicate public URL');
  const sitemap = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map(({url}) => '  <url><loc>' + url + '</loc></url>'), '</urlset>', ''].join('\n');
  const json = JSON.stringify({ version: 1, language: 'pt-BR', site: origin + '/', pages }, null, 2) + '\n';
  const links = group => group.map(p => '- [' + p.title.replace(/[\[\]]/g, '') + '](' + p.url + ')');
  const groups = [
    ['Serviços e simulador', pages.filter(p => !/\/(academy|observatorio)\//.test(p.url))],
    ['Vértice Academy', pages.filter(p => p.url.startsWith(origin + '/academy/'))],
    ['Observatório', pages.filter(p => p.url.startsWith(origin + '/observatorio/'))]
  ];
  const markdown = ['# Vértice Labs', '',
    '> Sites, anúncios e organização de contatos pelo WhatsApp em Curitiba e a distância. Atendimento em português.',
    '', 'A conversa inicial é gratuita. Os simuladores usam dados agregados e produzem estimativas. A contratação exige avaliação humana.',
    ...groups.flatMap(([heading, entries]) => ['', '## ' + heading, '', ...links(entries)]),
    '', '## Índices', '', '- [Catálogo público JSON](' + origin + '/dados-publicos.json)',
    '- [RSS do Observatório](' + origin + '/observatorio/feed.xml)', ''].join('\n');
  return { sitemap, json, markdown };
}

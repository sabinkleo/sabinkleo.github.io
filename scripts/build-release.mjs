// Build the intentionally minimal Pages release. Never copy the repo or the full Astro dist.
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const dest = resolve(process.argv[2] || '_site');
const template = await readFile(join(root, 'releases/maintenance/template.html'), 'utf8');
const sheets = [
  ['index.html', 'Site em manutenção', 'ESTADO DA OFICINA', 'As ferramentas do laboratório estão temporariamente fora do ar. Ainda não há uma data de retorno publicada.', ''],
  ['404.html', 'Página não encontrada', 'ERRO 404', 'Este endereço não tem uma página publicada. Você pode conferir o estado do laboratório na página inicial.', '<a class="cta" href="/">Voltar ao início →</a>']
];
// A used output directory may contain old public/private artifacts. Fail rather than clean or reuse it.
await mkdir(dest, { recursive:false });
for (const [name, title, eyebrow, description, action] of sheets) {
  const values = {title, eyebrow, description, action};
  await writeFile(join(dest, name), template.replace(/{{(title|eyebrow|description|action)}}/g, (_,key) => values[key]));
}
await copyFile(join(root, 'CNAME'), join(dest, 'CNAME'));
await writeFile(join(dest, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
for (const [route,source] of [['Linux','Linux/index.html'], ['linux','Linux/index.html'], ['positivo','public/positivo/index.html']]) {
  await mkdir(join(dest,route));
  await copyFile(join(root,source), join(dest,route,'index.html'));
}

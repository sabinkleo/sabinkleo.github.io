# Vértice Labs

**Oficina digital de mecatrônica** · CAD no navegador, inventário local e bancadas simuladas. O código do portfólio e o site em produção **não são a mesma entrega**.

| O que você quer ver? | Onde começar |
| --- | --- |
| Vitrine pública | [verticelabs.me](https://verticelabs.me/) · serviços, Raio-X, Academy e Observatório; demais ferramentas em manutenção |
| Experimentar o portfólio completo | Prévia local abaixo, em português em `/pt/` |
| Conferir o que o Pages publica | [Montagem da versão mínima](scripts/build-release.mjs) e [teste de contrato](tests/maintenance-release.test.mjs) |

### Duas entregas independentes

**Produção:** o workflow [Publish Vértice Pages](.github/workflows/pages.yml) monta apenas a vitrine comercial resumida na raiz, os serviços e condições em `/solucoes/`, o simulador local `/raio-x-vendas/`, os guias e calculadoras locais da `/academy/`, o `/observatorio/` editorial revisado, dependências visuais e de cálculo explicitamente autorizadas, a página 404, os atalhos de acesso já existentes (byte a byte) e o domínio. Nenhum outro módulo, catálogo, aplicativo privado, telemetria ou rastreador é incluído. A versão reduzida não publica o Astro dist; links para demonstrações fechadas são substituídos pelo aviso de manutenção. A aprovação e publicação deste contrato são independentes do preview de desenvolvimento. Para reproduzir, use Node 22 ou superior e um diretório de saída que ainda não exista:

```sh
node --test tests/maintenance-release.test.mjs tests/academy-tools.test.mjs
node scripts/build-release.mjs _preview_publico
python -m http.server 8000 --bind 127.0.0.1 --directory _preview_publico
```

**Portfólio em desenvolvimento:** `npm ci`, `npm run build`, `npm run preview`. Abra `/pt/` para escolher uma das três bancadas: desenhar a placa no CAD, conferir um estoque ou simular a resposta da esfera. O resultado fica em `dist/`; não o use no lugar do artefato mínimo sem revisar a política de publicação.

## Busca, agentes e atendimento na vitrine

A versão mínima inclui a calculadora de pedidos sem resposta na página inicial. Para testar, altere 24 recebidos e 17 respondidos para 20 e 18. O resultado passa de sete para dois. Os totais ficam na página e não entram no link de contato. O exemplo permanece legível sem JavaScript.

- O gerador confere a URL canônica e monta `/sitemap.xml`, `/dados-publicos.json` e `/llms.txt` a partir da mesma lista pública. O arquivo de texto é um índice auxiliar. A descoberta pelos buscadores usa o HTML e o sitemap. O RSS editorial continua em `/observatorio/feed.xml`.
- O JSON público traz versão, idioma, site e uma lista de páginas com URL, título e descrição. É somente leitura. Nenhum caminho de acesso, CRM ou pasta de desenvolvimento integra a lista.
- Navegadores com [WebMCP](https://developer.chrome.com/docs/ai/webmcp/imperative-api) podem apresentar a ferramenta local `calcular_pedidos_sem_resposta`. Ela recebe apenas dois inteiros entre 0 e 999999, `recebidos` e `respondidos`, e devolve `pendentes` e `fracaoPendente` (nula com zero recebidos). Não acessa os campos do usuário, não envia mensagens e não inicia compras. A disponibilidade depende do navegador.
- A regra da vitrine em `releases/home/robots.txt` permite as rotas públicas de pesquisa, com os mesmos limites para os rastreadores. Restrições de rastreamento não substituem controle de acesso. Verifique o artefato antes de publicar.
- Ao incluir uma rota, atualize a lista de publicação, o teste de inventário e o contrato do monitor de produção. Execute os testes da versão mínima acima e, com Playwright instalado, `node tests/editorial-release-smoke.mjs`.

## Antes de enviar mudanças no site

Execute `python3 tools/site_smoke.py` antes do push para conferir links e metadados no código-fonte. Inclua descrição, URL canônica e metadados Open Graph já no primeiro commit de uma página nova, inclusive se tiver `noindex`. Para links que só existem no artefato gerado, como `/dados-publicos.json`, faça a inserção durante a montagem e confira com `node --test tests/maintenance-release.test.mjs`.

O Site QA cancela execuções anteriores ainda em andamento na mesma PR. O monitor confere as rotas públicas depois de cada publicação bem-sucedida e na verificação diária.

## Rotas no código-fonte (prévia local; não são um índice de produção)

- `/` and `/pt/` — English and Portuguese workbenches. See [routes and checks](docs/handoff/bench.md).
- `/tools/cad/` and `/pt/tools/cad/` — direct editor links. Append `guide/` for the plate exercise.
- `/n1/` — local inventory, movements and reconciliation across five stockroom profiles. The page includes a downloadable offline HTML and two demonstration rounds.
- [Guia da equipe N1](n1/equipe/) — Portuguese instructions, two independent practice tasks with CSV handoffs, and a guide to working on the same stockroom dataset.
- [N1 Visão](n1/visao/) — QR shelf checks and an optional [on-device photo comparison](n1/visao/fotos/). Photo comparison downloads TensorFlow.js and MobileNet V1 on demand and runs inference on the browser's CPU backend.
- `/tuning/` — automotive pre-dyno intake tool.
- `/tunning/` — compatibility redirect to `/tuning/`.

The public release preserves the `CNAME` for `verticelabs.me`. The local preview combines Astro and static modules. The inventory core is self-contained. The tuning module keeps its configured WhatsApp
destination, performs all assessment locally in the browser, and does not
claim that a WhatsApp click is a confirmed sale or qualified lead.

- `/privacy/` — OPSEC Lab: an educational, client-side-only browser signal inspection and self-assessed privacy checklist. No external JS, analytics pixel, backend, cookies, or persistence on this module. Results are not transmitted by its script; regular hosting requests remain possible.

## Local verification

From the repository root:

```powershell
python -m http.server 8000
```

Open `/`, `/n1/`, `/tuning/`, and `/tunning/` on the local server. In N1, each warehouse demo round starts with 20 items, three discrepancies and 17 matches. The demo and personal inventory have separate storage for each profile. A JSON backup can move inventory between the website and the offline copy. The source module
contains no analytics IDs; do not add tracking IDs or customer data without
approval.

## Vértice Intelligence

[`/observatorio/`](observatorio/) reúne guias e matérias com fontes, histórico editorial e ferramentas relacionadas. A [operação editorial](editorial/README.md) descreve a entrada do radar, a geração local, as verificações e a revisão dos pacotes de mídia.

## Vértice Academy

[`/academy/`](academy/) é um centro educativo público e gratuito com seis guias e duas ferramentas locais: checklist de página/contato e calculadora de custos por oportunidade/cliente. Exemplos fictícios, links oficiais e limitações explícitas; não transmite as entradas nem exige conta. Não confundir com o portfólio interno.

## Mensuração opcional

O [guia de configuração e teste](ops/MEASUREMENT_SETUP.md) descreve o contêiner GTM, os eventos permitidos e a validação antes da publicação.

## Prévia V2

Para conferir o site localmente, use `npm ci`, `npm run build` e `npm run preview`.
Abra a URL local exibida pelo preview. A pasta `dist/` combina a nova home
Astro/Tailwind com as páginas e os arquivos estáticos existentes. O workflow de publicação monta sua página inicial separadamente e não copia essa prévia.

Para verificar a integração opcional em `/control/`, copie `.env.example`
para `.env` antes de executar o build. O acesso requer uma sessão existente
no Appwrite e acesso à equipe indicada pelo ID em `PUBLIC_APPWRITE_OPERATOR_TEAM_ID`.
Registre a origem da prévia no Appwrite para permitir essa consulta. A interface
é estática e contém apenas dados de demonstração. Permissões de dados reais
devem continuar no backend.

`PUBLIC_VERTICE_AI_URL` recebe a URL base pública do Worker. A verificação
manual da prévia usa `GET /health` relativo a essa base, com CORS para a origem
da prévia. Sem a variável, o botão fica desativado. As integrações próprias dos
módulos legados, incluindo o verificador N1, mantêm a configuração existente.

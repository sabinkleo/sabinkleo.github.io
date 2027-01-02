# Duelo entre o bot e o buy-and-hold

O [painel público](https://verticelabs.me/duelo-bot/) compara duas carteiras spot em USDT. Cada uma começa com o mesmo saldo total, repartido igualmente entre os pares, sem rebalanceamento. A simulação usa dados públicos de mercado spot e registra a origem por candle. O simulador mantém as ordens apenas em memória e nos arquivos locais.

## Rodar e testar

Na raiz do clone, com Node.js 24.5 ou mais recente, npm e Python 3 para servir o site:

```sh
npm ci --prefix bot --ignore-scripts
npm --prefix bot test
node --test tests/cripto.test.mjs tests/radar-eventos.test.mjs
npm --prefix bot run backtest
npm --prefix bot run paper
python -m http.server 8000 --bind 127.0.0.1
```

Abra `http://127.0.0.1:8000/duelo-bot/`. A segunda execução de `paper` dentro da mesma hora reconstrói os arquivos derivados a partir do estado salvo. O clone já inclui um backtest e uma simulação iniciada. Para reproduzir o corte publicado em uma cópia de trabalho, defina `fim_utc` no `config.yaml` como o instante de `teste.fim` em ISO UTC. Com o valor nulo, o backtest avança até a última hora completa. O treino pode escolher outro limiar se o corte mudar. A simulação já iniciada continua usando a calibração salva em seu próprio estado.

## Cotações da simulação horária

A cada execução o Duelo tenta buscar os três pares em USDT na [Kraken](https://docs.kraken.com/exchange/guides/general/historical-data). Se faltar uma abertura ou uma hora fechada, descarta o lote inteiro e tenta a [API de dados públicos da Binance](https://github.com/binance/binance-spot-api-docs/blob/master/faqs/market_data_only.md). A Bybit continua como terceira opção. As consultas são somente leitura, sem chave. A janela da Kraken é limitada. A Binance permite consultar períodos anteriores em páginas.

As duas carteiras usam as mesmas aberturas. A simulação guarda a bolsa de cada candle no CSV e indica a origem mais recente no painel. O histórico anterior permanece como foi registrado. Diferenças de preço entre bolsas podem afetar sinais e marcações na transição. O teste histórico publicado e as operações já registradas permanecem inalterados.

## Dados, execução e avaliação

- `config.yaml` define pares, datas, intervalo, custos, saldo, fração de treino e fontes. Os padrões de 0,10% de taxa e 0,05% de slippage são hipóteses por execução. Confira a taxa taker spot na [tabela da Bybit](https://www.bybit.com/en/help-center/article/Trading-Fee-Structure). O slippage é uma hipótese independente da taxa.
- Para a Bybit, o coletor pagina `GET /v5/market/kline` com `category=spot` e janelas UTC limitadas. Se a v5 estiver indisponível, usa o endpoint público de candles que alimenta o gráfico spot da própria Bybit. Defina `mercado.grafico_spot: null` para exigir a v5 em novos downloads. Cada candle traz a fonte em `data/*.csv`. Na coleta inaugural a v5 respondeu HTTP 403 no ambiente local e no executor do GitHub. Os candles vieram do gráfico spot. A abertura usada pelo simulador é a publicada no candle. Em uma conferência das 24 horas de BTCUSDT em 18/11/2026 UTC, os fechamentos coincidiram com o arquivo de negócios da Bybit e a maior diferença entre a abertura do gráfico e o primeiro negócio da hora foi de 6,20 USDT. A validação exige OHLCV coerente, horários alinhados e cobertura contínua para todos os pares. Somente candles fechados entram no cache.
- `strategy.yaml` define EMA rápida/lenta, período do RSI de Wilder e condições de entrada e saída. No cruzamento para cima, compra apenas se o RSI no mesmo fechamento atingir o limiar. No cruzamento para baixo, sai. Entre sinais, mantém a posição. No aquecimento, fica em caixa.
- O treino usa a parte inicial de 60% dos candles e escolhe o limiar de RSI com maior retorno líquido da carteira. Os candidatos e retornos ficam em `backtest.json`. No empate prevalece a ordem do YAML. Com o limiar congelado, o teste cobre os 40% finais uma única vez. As duas carteiras reiniciam com capital idêntico no corte, usando o passado disponível para aquecer os indicadores e conhecer o alvo. No backtest, os sinais só viram operações na próxima abertura. Compras pagam abertura × (1 + slippage) e vendas recebem abertura × (1 − slippage). O hold faz uma compra por par na abertura inicial de cada amostra. Posições abertas são marcadas ao preço público, sem venda fictícia no fim.
- O retorno e a diferença em pontos percentuais usam o saldo inicial de cada carteira. O drawdown é a maior queda percentual desde um pico, incluindo o capital inicial. O Sharpe usa retornos simples por intervalo, taxa livre de risco zero e desvio-padrão amostral, anualizado pelo número de intervalos do ano. Sem variância ou observações suficientes, aparece um travessão. Cada compra ou venda conta como uma operação. O tempo em posição é a média da fração de intervalos comprados nos pares. As taxas são somadas em USDT.
- No backtest, a curva registra fechamentos. No paper, a cada hora o motor lê o candle fechado e usa apenas o preço público de abertura do seguinte para a execução e a marcação. Esse é um preço simulado de preenchimento. O agendador pode iniciar minutos depois. O primeiro processamento estabelece a estreia. Uma falha posterior é recuperada pelas aberturas intermediárias em ordem. As premissas e a regra ajustada ficam vinculadas ao estado.
- `results/backtest.json`, `results/patrimonio.csv` e `results/veredito.txt` contêm o histórico, com datas em UTC. `state/paper_state.json` guarda saldos, quantidades, último candle, operações, curva e exposição. `state/trades.csv` identifica o livro de cada operação e `results/paper.json` alimenta a página. Os timestamps numéricos em JSON e no cache são milissegundos Unix. O painel exibe horários de Brasília.

## Agendamento e retomada

1. O arquivo `.github/workflows/duelo-paper.yml` na branch padrão executa uma verificação por hora, no minuto 17 UTC. O motor não duplica aberturas já processadas e recupera as intermediárias se a execução anterior tiver faltado. O GitHub pode atrasar ou perder eventos agendados; a aba **Actions → Duelo spot simulado** mostra o histórico. Para uma execução imediata, selecione **Run workflow** na branch padrão. Alterações do agendador em `main` ainda disparam uma execução manualizável de validação.
2. O job instala as dependências do lockfile com cache do npm e consulta os candles. Os testes do motor rodam no workflow independente **Duelo engine CI** quando o código ou agendador muda, e também em execuções manuais do papel; não são repetidos em cada evento agendado. O próprio GitHub fornece um token temporário com `contents: write` para versionar o estado, o cache e o resultado em um único commit. Não há credenciais da Bybit para configurar. Se Actions estiver desativado em um fork, habilite-o na aba **Actions** e permita a escrita do workflow na branch padrão.
3. Uma falha de cotação produz uma mensagem UTC e o comando sai com código 75. O agendador publica apenas `bot/results/paper-status.json`. Livros, operações, cache e checkpoint permanecem intactos. Se todas as bolsas tentadas e as duas rotas da Bybit recusarem o mesmo par com HTTP 403, o status degradado identifica o par bloqueado. A primeira ocorrência falha. Repetições automáticas do mesmo bloqueio no mesmo checkpoint geram um aviso no resumo, após salvar o status. O painel continua mostrando a indisponibilidade. Uma execução manual, falha de gravação, dado inválido ou outro erro continua falhando.
4. Uma consulta posterior válida retoma as aberturas pendentes em ordem e atualiza o status. Nenhuma operação usa preço estimado durante a indisponibilidade. Repetir uma abertura já processada não duplica operações.
5. O site lê o paper versionado diretamente da branch de runtime, pois um commit com o token do Actions pode não iniciar outro build do Pages. O painel em produção lê `raw.githubusercontent.com` para atualização de paper sem depender de deploy. O backtest de referência permanece fixo durante o acompanhamento horário.


### Acesso às cotações

O fluxo testa automaticamente a leitura das cotações em PRs internas que mexem no coletor ou nas fontes, sem publicar o lote de teste. Se todas as bolsas recusarem o acesso, confira a disponibilidade dos provedores para a rede do executor. A variável de repositório `DUELO_RUNNER` permite selecionar pelo rótulo um executor Linux confiável já autorizado a consultar as fontes. Sem essa configuração o fluxo usa `ubuntu-latest`. Após mudar o executor, use **Run workflow** para verificar o acesso. O job tem permissão de escrita no repositório. Use somente um executor isolado e sob seu controle.

## Eficiência e crescimento do Git

- A configuração anterior disparava 4 jobs por hora para **uma única nova abertura horária**. A rotina agora agenda 1/h, com recuperação em caso de atraso. Isso reduz **75% dos disparos agendados** (96 → 24 por dia), não garante duração de execução idêntica.
- A idempotência evita commits repetidos da mesma abertura, mas **ainda pode haver cerca de 24 commits/dia** quando chegam candles. A mudança de agenda não elimina o crescimento histórico de `bot/data`.
- Os commits do próprio `GITHUB_TOKEN` não disparam automaticamente outro build de Pages. O painel em produção lê `raw.githubusercontent.com` para atualização de paper sem depender de deploy.
- Uma migração de cache e estado para branch separada requer um protocolo atômico: snapshot atual do estado, ponto de corte, teste de retomada, URLs de leitura e rollback. **Não apagar história, reescrever `main` ou mover arquivos apenas para esconder custos.** A migração está fora desta alteração de baixo risco.

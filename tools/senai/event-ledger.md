# Fila operacional por eventos (sintética)

`summarizeEventLedger(scopeId, batch)` recebe os eventos completos de um escopo e devolve a contagem por estado e uma linha por serviço, entrega ou movimentação. Cada evento contém exatamente `scopeId`, `eventId`, `entityId`, `type` e `timestamp` (UTC ISO com milissegundos). Os IDs são ASCII de 1 a 80 caracteres, alfanuméricos com ponto, hífen e sublinhado após o primeiro.

- Só aceita a sequência `QUEUED → STARTED → FINISHED`. A ordem de chegada pode variar, mas a cronologia tem de ser válida. Eventos do mesmo item no mesmo milissegundo são ambíguos.
- Repetição idêntica de um evento não altera a fila; reusar o mesmo ID com outro conteúdo invalida o lote. Um evento de outro escopo invalida o lote, não é descartado silenciosamente.
- Espera = início − entrada; execução = fim − início. Duração de etapa aberta é `null`, nunca zero inferido. Os resultados são ordenados por ID.
- Não consulta relógio, API ou banco. A seleção/autorização do escopo e guardar eventos são responsabilidade da camada chamadora; o parâmetro não é autenticação. Não mede operação industrial real.

```sh
node --test tests/senai-event-ledger.test.mjs
node tools/senai/event-ledger.demo.mjs
```

Exemplo fictício: uma entrega esperou 5 s e levou 11 s; um item de estoque aguarda e um serviço já começou. O replay do início da entrega não cria outro evento aplicado.

## CSV local

O adaptador `summarizeEventCsv(scopeId, text)` recebe texto UTF-8 decodificado e valida o lote inteiro antes de devolver o mesmo resumo do ledger. A primeira linha deve ser, nesta ordem:

```csv
scopeId,eventId,entityId,type,timestamp
LAB,e1,JOB,QUEUED,2026-12-21T12:00:02.000Z
LAB,e2,JOB,STARTED,2026-12-21T12:00:07.000Z
LAB,e3,JOB,FINISHED,2026-12-21T12:00:18.000Z
```

Separador vírgula, BOM inicial opcional, finais LF/CRLF e aspas duplas com escape duplicado. As aspas não relaxam a validação de identificadores ou datas. Ordem ou quantidade errada de colunas, linha em branco e lote ambíguo são erros. Limites: **1 MiB UTF-8**, **5.000 eventos** e **256 unidades UTF-16 por campo**. Em erro de formato ou evento, o adaptador informa a linha física e a categoria do problema, sem reproduzir o conteúdo da célula. Não grava arquivos nem aplica parcialmente um lote.

```sh
node --test tests/senai-event-ledger.test.mjs tests/senai-event-ledger-csv.test.mjs
```

### Bancada Node, sem rede

```sh
node tools/senai/event-ledger-cli.mjs --demo
node tools/senai/event-ledger-cli.mjs --scope LAB tools/senai/event-ledger-synthetic.csv
cat tools/senai/event-ledger-synthetic.csv | node tools/senai/event-ledger-cli.mjs --scope LAB -
```

A bancada usa o mesmo adaptador; não instala dependências. O exemplo contém apenas eventos fictícios. A saída JSON contém contagens e duração mínima/máxima por etapa, sem identificadores ou horários absolutos. Etapas sem medição têm contagem zero e extremos `null`. O arquivo deve ser regular; leitura de arquivo e stdin checa o limite de 1 MiB em bytes antes da decodificação UTF-8 estrita. Um lote inválido não produz saída parcial. Códigos de saída: `0` sucesso, `2` uso inválido, `3` CSV inválido, `4` falha de leitura e `1` erro interno. Erros de CSV têm código e linha (1 para falha de codificação ou tamanho no nível do arquivo, sem posição de registro); nenhum erro ecoa a linha ou o caminho.

```sh
node --test tests/senai-event-ledger-cli.test.mjs
```

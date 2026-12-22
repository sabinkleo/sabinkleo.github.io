# Fluxo observado de fila (SENAI #13133)

Demonstração sintética de uma peça da fábrica virtual: conciliar entradas e saídas anônimas sem inventar pareamento de itens, causas, perdas ou volumes ausentes. A fonte da demanda pede monitoramento contínuo; frequência de observação, sensor e regra para reconciliar com inventário real não estão especificados.

`summarizeOccupancyFlow(events, { scopeId, gapThresholdMs, openingBalance = 0 })` recebe eventos fechados com `scopeId`, `eventId`, `direction` (`ARRIVAL`/`DEPARTURE`) e `timestamp` ISO UTC canônico com milissegundos. Cada evento representa uma unidade observada. O saldo é inicial + entradas − saídas, sem estimativa de saldo físico:

- Ordena por horário UTC, sem depender da ordem de chegada. Repetições idênticas por ID e escopo são ignoradas; divergências para o mesmo ID são rejeitadas.
- Eventos do mesmo lado no mesmo instante somam. Entradas e saídas simultâneas no mesmo instante são rejeitadas porque a ordem real é desconhecida. Prefixo negativo implica dados ou saldo inicial incompatíveis, não um reparo automático.
- Registra lacunas **internas** superiores ao limiar em milissegundos, após deduplicar, sem presumir perda. Sem observações: `NO_OBSERVATIONS`. `NO_DETECTED_GAPS` não é confirmação de cobertura integral e não avalia bordas da janela. Um limite de silêncio só faz sentido se o sensor/amostrador tiver uma cadência esperada.
- O ledger de tarefas serve para itens identificados com entrada/início/fim. Este fluxo reutiliza seus princípios, mas não fabrica um ID de tarefa ou uma transição para movimentos anônimos.

```sh
node --test tests/senai-occupancy-flow.test.mjs
```

Aceite sintético: 5 entradas − 3 saídas = 2 unidades observadas, sem implicação sobre capacidade da planta ou volume real.

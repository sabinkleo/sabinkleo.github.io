# Comparação de planos logísticos

Prova didática com dados sintéticos: os dois planos precisam distribuir **os mesmos IDs** entre alocados e excedentes. Diferenças de volume, duplicatas e IDs de fora invalidam a comparação, mesmo quando os totais coincidem.

```sh
node tools/senai/jtekt-cohort.mjs --demo
node --test tests/senai-jtekt-cohort.test.mjs
```

A função `comparePlans(incoming, before, after)` recebe a lista de chegadas e dois planos no formato `{ assigned: [], overflow: [] }`. Devolve totais, IDs recuperados e regredidos e saldo líquido. No exemplo fixo, P09 e P10 saem do excedente: antes 3/2; depois 5/0. É um validador de contabilidade, não um planejador, uma prova de capacidade, ou resultado de operação.

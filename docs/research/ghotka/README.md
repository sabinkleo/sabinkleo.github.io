# GHOTKA MAGNO — otimização robusta com certificado de cobertura

> **Relatório técnico de pesquisa independente · 26 de dezembro de 2026 · versão 0.1**
>
> [Demonstração sintética executável](./demo.py) · [Página do projeto](https://verticelabs.me/ghotka/) (publicação condicionada ao gate de qualidade)
>
> **Estado:** pré-publicação. Este é um relato técnico em formato de projeto de pesquisa/TCC, não um trabalho acadêmico defendido, nem artigo revisado por pares. Diablo IV é somente o domínio experimental; não há vínculo com a Blizzard Entertainment.

## Resumo

A explosão combinatória em configurações de personagens torna inviável a busca exaustiva ingênua de todo o espaço de um jogo complexo. Este estudo investiga um procedimento verificável de otimização que maximiza o pior resultado entre cenários fixos e exige sobrevivência em todos eles. A estratégia associa enumeração finita, simulação de combate, poda admissível pelo mínimo observado e um registro auditável das decisões. Em um subdomínio fechado, 16.038 candidatos foram cobertos por uma verificação de testemunhos; a classificação foi reproduzida semanticamente em uma reconstrução. O domínio ampliado compreende 521.235 candidatos, dos quais 256.513 estavam resolvidos no último checkpoint informado da execução reconstruída. Os resultados referem-se ao simulador, não ao jogo real. Uma experiência auxiliar demonstrou que otimizar um atributo isoladamente pode degradar o objetivo robusto em 11,55%, reforçando a distinção entre um gerador de candidatos e um certificado.

**Palavras-chave:** otimização combinatória; maximin; busca exata; simulação; branch-and-bound; reprodutibilidade; Rust.

## 1. Introdução e problema

O problema não é apenas encontrar uma configuração que produza um número de dano alto. É decidir, com escopo preciso, se outra configuração permitida pode superar a solução encontrada sem reprovar os cenários de sobrevivência.

Em um sistema de combate, mudanças de arma e modificadores influenciam eventos, recursos, tempo de atividade e dano de forma dependente. Portanto, uma fórmula simplificada de DPS não é automaticamente um limite superior do simulador. Podar pelo resultado desse proxy poderia excluir o verdadeiro máximo.

**Questão de pesquisa:** é possível reduzir a quantidade de execuções completas sem perder a garantia de máximo em um conjunto finito de candidatos e cenários simulados?

**Hipótese operacional:** quando o objetivo de uma solução é o menor de razões de desempenho e a viabilidade exige sobrevivência universal, a informação parcial do próprio simulador produz limites seguros, independentemente de uma aproximação analítica do combate.

## 2. Objetivos

- **Geral:** demonstrar a correção de uma busca finita robusta baseada em testemunhos.
- **Específicos:** congelar as regras de geração; formalizar a função de objetivo; validar a poda contra enumeração direta em exemplos pequenos; registrar a cobertura; distinguir simulação, prova matemática e validação experimental.

## 3. Delimitação do domínio

O simulador usa regras modeladas do jogo-base, sem conteúdo de expansão. No domínio de 521.235 candidatos, a rota de excelência, a configuração de habilidades e parte dos equipamentos permanecem fixas. Variam somente as combinações consideradas de armas, anéis e Livro dos Mortos. Não se altera o conjunto de cenários durante uma busca.

O produto estrutural de cardinalidades é válido exclusivamente sob as regras implementadas de compatibilidade e simetria. A cobertura do subdomínio e a cobertura do domínio amplo não autorizam extrapolar para todas as configurações possíveis do jogo, nem para combinações de gemas, aspectos, níveis, rotações e distribuições de pontos que não fazem parte do recorte.

## 4. Modelo matemático

Seja C o conjunto finito de candidatos legais, S o conjunto de 12 cenários fixos, e r(c,s) = DPS(c,s) / R(s), em que R(s) > 0 é uma referência congelada por cenário. Os valores de referência são normalizadores do objetivo, não medições externas nem metas garantidas.

A viabilidade de c exige a ausência de morte em todos os cenários de S. O problema é:

```text
F(c) = min_{s∈S} r(c,s)
Maximizar F(c) sujeito a vivo(c,s) = verdadeiro para todo s∈S.
```

Os 12 cenários são o produto de três perfis de combate, duas sementes e duas hipóteses de herança. A cada execução os parâmetros, a versão do simulador e o cenário são fixos.

### 4.1. Proposição de poda admissível

Para qualquer subconjunto não vazio A ⊆ S, defina U(c,A) = min(s∈A) r(c,s).

Como A é subconjunto de S, o mínimo sobre S nunca é maior do que o mínimo sobre A:

```text
F(c) ≤ U(c,A).
```

Assim, se já existe um candidato completamente avaliado e viável b e U(c,A) < F(b), nenhum cenário restante pode tornar c estritamente melhor. Para igualdade, a poda precisa respeitar uma ordem de desempate estável; nesta implementação, os identificadores determinísticos estabelecem essa ordem. Se ocorrer morte em qualquer cenário, c é inviável pelo próprio enunciado.

**Consequência:** caso todos os candidatos de C estejam registrados como completos, podados por limite ou inviáveis com testemunho, e os registros validem sua justificativa, o melhor candidato completamente avaliado é um máximo de C para este modelo e objetivo. O argumento não se aplica automaticamente a outros objetivos ou a limites provenientes de proxies.

### 4.2. Limite de aplicação

A validade formal assume valores finitos e uma função de avaliação consistente para a mesma entrada. Uma falha de execução, cenário ausente, mudança de regras ou alteração de uma semente não é testemunho de inviabilidade. Uma eventual troca de binário requer verificar hashes, equivalência da representação dos resultados e compatibilidade de domínio antes de aproveitar um registro anterior.

## 5. Metodologia computacional

1. **Congelamento:** manifesto de versão, ordem estável, cenários, sementes, referências e domínio.
2. **Oráculo de regressão:** comparar o núcleo Rust ao modelo de referência onde existam casos correspondentes. Equivalência entre programas não constitui equivalência com o jogo.
3. **Busca:** processar os candidatos legais, avaliando cenários até completar, reprovar ou atingir o limite de poda.
4. **Recibo:** registrar o identificador, o prefixo observado e a decisão, preservando o limite usado no momento da poda.
5. **Verificação:** recontar IDs e garantir ausência de omissões e duplicatas; conferir testemunhos, desempate, campeão e hashes.
6. **Persistência:** escrever checkpoints atômicos e preservar o registro de decisões fora do processo. Em caso de interrupção, recomputar quando não houver dados verificáveis.

Arquitetura proposta para reprodução:

```text
domínio congelado → gerador determinístico → simulador
                                          ↓
                       testemunhos ← decisão ← escore parcial
                             ↓
                      verificador separado
                             ↓
                      relatório da cobertura
```

O CP-SAT é usado para formular problemas estruturais e produzir candidatos. Conforme a documentação do OR-Tools, os estados de solução viável e ótima têm significados distintos [1]. A possibilidade de um certificado verificável de um problema de programação inteira é exemplificada pelo projeto VIPR [2], utilizado como referência conceitual, não como certificador direto deste simulador. A busca não exclui candidatos com base em heurística sem um limite demonstrado.

## 6. Resultados

| Experimento | Resultado | Interpretação |
| --- | ---: | --- |
| Subdomínio fechado D0 | 16.038/16.038 | Cobertura validada do recorte; 16.055 avaliações de cenários no primeiro registro |
| Reconstrução D0 | 16.038/16.038 | Replay semanticamente equivalente após reconstrução; não é identidade binária |
| Domínio ampliado D1 | 256.513/521.235 | Checkpoint parcial da execução reconstruída; 49,21% |
| D1: inviáveis | 233.562 | Testemunho de morte em cenário obrigatório |
| D1: podados | 22.950 | Limite admissível observado |
| D1: completos | 1 | Candidato completamente avaliado registrado neste checkpoint |
| D1: avaliações de cenário | 256.530 | Contagem de execuções, não contagem de candidatos |
| Melhor escore observado | 1,0009247518748312 | Escore normalizado adimensional, não DPS do jogo |
| Testes sintéticos internos | 2.000/2.000 | Casos de poda e contagem comparados à força bruta |
| Rota candidata de atributo principal | −11,55% | Variação relativa no escore robusto, apesar de aumentar atributo |

A soma das decisões parciais D1 é exatamente 256.513. Restavam 264.722 candidatos do recorte ampliado no checkpoint comunicado. Não é uma estimativa de cobertura do espaço inteiro de Diablo IV. Não há garantia sobre o tempo restante da busca; o custo dos candidatos varia.

### 6.1. Estudo auxiliar: por que uma função proxy falha?

Um modelo CP-SAT de conectividade e orçamento estrutural encontrou solução viável que aumentava o atributo objetivo. O tempo limite impediu declarar o máximo de atributo. Ao simular a candidata nos mesmos cenários do objetivo robusto, o escore caiu aproximadamente 11,55%. O resultado não demonstra que maximizar atributos sempre seja ruim; demonstra que **viabilidade e melhoria em um proxy não bastam para certificar melhoria no combate modelado**.

## 7. Validação, ameaças à validade e ética

- **Interna:** o verificador depende do modelo, domínio e testemunhos; validar casos sintéticos e reproduzir resultados detecta classes de erros, mas não prova ausência de toda falha de implementação.
- **De constructo:** a função maximin privilegia desempenho consistente nos cenários escolhidos; objetivos de velocidade de limpeza, dano máximo pontual ou outros perfis podem ordenar candidatos diferentemente.
- **Externa:** o motor é uma abstração, com resolução temporal e regras incertas. Os resultados não substituem experimentos controlados no jogo e não garantem superar uma dificuldade específica.
- **Escopo:** não se afirma otimização global de todo o jogo, nem medida de DPS real, nem validação experimental no Xbox.
- **Reprodutibilidade pública:** o pacote completo e os registros privados não estão publicados. Este relatório divulga estatísticas agregadas e uma demonstração sintética autônoma. Logo, o resultado privado não é, neste momento, reproduzível integralmente por terceiros.
- **Direitos e privacidade:** não são expostos dados de conta, imagens, inventário pessoal, credenciais ou material de terceiros. O trabalho é independente e não implica patrocínio, aprovação ou cooperação com os projetos citados.

## 8. Demonstração pública

A demonstração [demo.py](./demo.py) usa exclusivamente seis candidatos artificiais e três cenários, sem dependências externas. Em Python 3:

```bash
cd docs/research/ghotka
python3 demo.py
```

Saída esperada:

```text
Campeao ID 5, escore 1.10
Avaliacoes: 13/18
PASS: resultado identico ao oraculo exaustivo
PASS: 1.000 matrizes sinteticas reproduziveis
```

O teste inclui empate, inviabilidade, vários campeões provisórios e a comparação de 1.000 matrizes aleatórias com o oráculo exaustivo, fixando a semente. A demonstração não é o motor de combate privado e seus números não simulam o jogo.

## 9. Trabalhos futuros e contribuições

A prioridade é ampliar o domínio preservando a prova; não apresentar uma busca heurística como certificado. O próximo passo científico é calibrar as mecânicas mediante experimentos controlados, conservar dados de referência independentes e justificar novos limites antes de utilizá-los na poda.

Contribuições técnicas úteis incluem:

- um contraexemplo mínimo à propriedade de poda ou desempate, com expectativa e seed;
- uma verificação independente de cobertura em registros sintéticos;
- um limite admissível para um novo tipo de objetivo, com prova e comparação à força bruta;
- testes de checkpoints, interrupções e discrepâncias de versão;
- documentação de mecânicas baseada em notas oficiais datadas e evidência verificável.

Para propor alterações, use uma branch isolada, reproduza o exemplo sintético, identifique claramente alterações e limitações e abra uma proposta no repositório público. Não inclua dados pessoais, material privado ou credenciais. O licenciamento do futuro motor público deverá ser explicitado pelo titular; este relatório não concede licença sobre o restante do repositório.

## 10. Referências

Recursos primários de metodologia, consultados em 26/12/2026:

1. GOOGLE. [CP-SAT Solver](https://developers.google.com/optimization/cp/cp_solver). Documentação oficial do OR-Tools. [Repositório](https://github.com/google/or-tools).
2. CHEUNG, K. K. H.; GLEIXNER, A.; STEFFY, D. E. *Verifying Integer Programming Results*. IPCO, 2017. [DOI](https://doi.org/10.1007/978-3-319-59250-3_13); [projeto VIPR](https://github.com/scipopt/vipr).
3. DUCKDB. [Reading and writing Parquet files](https://duckdb.org/docs/data/parquet/overview). Documentação oficial. [Repositório](https://github.com/duckdb/duckdb).
4. HYPOTHESIS WORKS. [Hypothesis documentation](https://hypothesis.readthedocs.io/en/latest/). Documentação oficial de testes de propriedades. [Repositório](https://github.com/HypothesisWorks/hypothesis).
5. RAYON. [Rayon: data parallelism in Rust](https://github.com/rayon-rs/rayon). Referência de projeto para paralelização CPU; não é evidência de ganho de desempenho deste experimento.

**Conclusão:** a maior contribuição do protótipo não é afirmar um ótimo irrestrito, e sim tornar verificável a cobertura de um problema definido, separando claramente o que foi demonstrado, o que ainda é hipótese e o que deve ser medido.

# Radar público

O coletor gera candidatos com fonte, data de publicação e pontuação. As fontes de `llun/feeds` são listadas em [feeds.opml](https://github.com/llun/feeds/blob/main/feeds.opml). Os candidatos exigem revisão editorial antes de integrar a edição oficial.

O workflow executa às 02:23, 08:23, 14:23 e 20:23 UTC e às 10:00 UTC, equivalentes a 07:00 em São Paulo. Ele propõe um PR. A publicação depende de revisão e merge.

Os modelos opcionais são configurados por variáveis `GROQ_GUARD_MODEL`, `GROQ_SUMMARY_MODEL`, `NVIDIA_DECISION_MODEL` e secrets correspondentes. Sem configuração, a ordenação usa palavras-chave. A verificação por modelo é auxiliar.

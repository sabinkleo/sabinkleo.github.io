# Radar público

O coletor cria candidatos de fontes públicas para revisão em um artefato de Actions. As fontes de `llun/feeds` são listadas em [feeds.opml](https://github.com/llun/feeds/blob/main/feeds.opml). O radar publicado em `/observatorio/hyper-radar/` é gerado pelo fluxo editorial a partir de matérias aprovadas.

O workflow executa às 02:23, 08:23, 14:23 e 20:23 UTC e às 10:00 UTC, equivalentes a 07:00 em São Paulo. A publicação depende da revisão e do merge do PR editorial.

Os modelos opcionais são configurados por variáveis `GROQ_GUARD_MODEL`, `GROQ_SUMMARY_MODEL`, `NVIDIA_DECISION_MODEL` e secrets correspondentes. Sem configuração, a ordenação usa palavras-chave. A verificação por modelo é auxiliar.

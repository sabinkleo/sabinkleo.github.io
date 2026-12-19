# Radar público

O coletor consulta fontes públicas e gera candidatos a cada seis horas, às 07:00 de São Paulo e por execução manual. As matérias aprovadas continuam em `/observatorio/hyper-radar/`.

Após a coleta, o workflow publica títulos, fontes e resumos disponíveis em `/observatorio/radar-ao-vivo/` e atualiza `RADAR_HOJE.md`. A publicação automática exige permissão de escrita em `main` e integração de deploy do site. Se a proteção da branch impedir o push, o artefato permanece disponível no Actions por três dias.

Os modelos opcionais são configurados por variáveis `GROQ_GUARD_MODEL`, `GROQ_SUMMARY_MODEL`, `NVIDIA_DECISION_MODEL` e secrets correspondentes. Confira preço e cota antes de habilitar. Sem configuração, a ordenação usa palavras-chave. A classificação por modelo pode falhar e os títulos ao vivo exigem conferência na fonte.

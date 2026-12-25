# Laboratório Virtual de Mecatrônica — Vértice Labs

Três experiências didáticas executadas integralmente no navegador. Sem build, API, login, backend, chaves, conexão física ou dependências CDN.

**Estado:** simulação. Nenhuma bancada física foi construída, calibrada ou ensaiada. Os números não são autorização de carga, dosagem ou acionamento real.

## Executar localmente

Com Python 3, a partir da raiz do repositório:

```sh
python3 -m http.server 8000
```

Acesse http://localhost:8000/laboratorio/#utm, #titulacao ou #bola. Não abra via `file:` porque ES modules precisam de um servidor HTTP.

## Testes

```sh
cd laboratorio
node --test tests/*.test.mjs
```

O teste de navegador opcional usa Python Playwright e Chromium já instalados no ambiente de QA; não é requisito do site. Veja `tests/browser_smoke.py` e as capturas.

## Estrutura
- `js/physics/`: modelos puros, sem DOM.
- `js/ui/`: interface e gráficos; usa requestAnimationFrame para renderização.
- `js/device/simulator.mjs`: dispositivo virtual com connect/start/stop/read/reset/tick; simulação síncrona por passo. Uma implementação ESP32-S3 futura deve respeitar esse contrato, sem expor o hardware diretamente nesta versão.
- `css/`: estilos responsivos, compartilhados.
- `tests/`: critérios numéricos, contrato do dispositivo e teste de navegador.
- `capturas/`: imagens observadas dos seis viewports/alvos.

## Limites e próximas etapas

UTM: modelo elástico uniaxial, não reproduz ruptura, deslizamento nem distribuição de tensão medida. Fotoelasticidade usa intensidades discretas; a cor é aproximada.

Titulação: equilíbrio ideal em solução diluída a temperatura fixa, sem coeficientes de atividade, mistura dinâmica ou calibração de eletrodo. Cor de fenolftaleína e ruído são modelos, não medições.

Bola e placa: esfera rígida rolando sem deslizar; dois eixos aproximados, saturações e perturbações simuladas. Perdas, latência e ruído não representam um sensor real.

ESP32-S3: só após montagem, instrumentação e validação de cada bancada. O contrato de dispositivo é a fronteira de integração; nenhuma ação física ou firmware é parte deste PR.

## Publicação

Diretório `laboratorio/` na raiz da branch `feat/laboratorio`. O workflow Pages existente combina Jekyll e Astro; não foi alterado. Merge somente com aprovação de Fabio; o endereço planejado é https://verticelabs.me/laboratorio/.

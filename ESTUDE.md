# Coordenadas e funções

1. Abra [`src/draft/model.mjs`](src/draft/model.mjs) e procure `center`.
2. Leia só o bloco que usa o primeiro valor. Anote no papel o que entra e o que sai.
3. Antes de continuar, faça uma previsão.

**Um retângulo começa em x = 10 e tem largura 6. Qual é o x do centro?**

<details>
<summary>Conferir a resposta</summary>

13. A função soma 10 a metade de 6. Agora tente y = 2 e altura 8. A resposta é 6.

</details>

## Para retomar amanhã

Anote uma linha com o nome `center`, o último valor que entendeu e a próxima operação. Mude um único dado e refaça a previsão.

Para ver os comentários em verde, baixe o [leitor local](https://github.com/sabinkleo/focus-ai/blob/estudo/logica-pt/leitor.html) e abra o HTML no navegador. Use **Abrir código** para selecionar o arquivo que baixou desta branch. O leitor mostra 12 linhas por vez.

## Comentários verdes no VS Code

Abra [Aulas.code-workspace](Aulas.code-workspace) pelo menu **Arquivo → Abrir Workspace do Arquivo**. A cor, a quebra de linha e o espaçamento só valem nessa janela. O GitHub usa as cores do próprio site.

Para retomar, pressione **Ctrl+G** e informe a linha onde parou. Leia o comentário anterior e tente completar a frase “o valor entrou como ___ e saiu como ___”.

## Laboratório de bolso · 07/15

Encontre o centro Leia primeiro os comentários. Cubra a última linha e tente prever o que o programa vai mostrar.

```javascript
// JavaScript usa const para
// dar nome a um valor fixo.
const x = 10;
const largura = 6;
// A divisão acontece primeiro.
const centro = x + largura / 2;
console.log(centro);
```

<details>
<summary>Seguir um valor por vez</summary>

- **Linha 3** · `x = 10` — Marque a borda esquerda em 10.
- **Linha 4** · `largura = 6` — O lado direito termina em 16.
- **Linha 6** · `10 + 3 = 13` — A divisão tem prioridade. Some só a metade da largura.
- **Linha 7** · `13` — A resposta está a três unidades de cada borda.

</details>

### Troque os dados

Uma caixa começa em x = 4 e tem largura 8. Qual é o x do centro?

- **A** · `4`
- **B** · `8`
- **C** · `12`

<details>
<summary>Conferir a resposta</summary>

**B** · Metade da largura é 8 ÷ 2 = 4. Avance 4 a partir do início e chegue a 4 + 4 = 8.

</details>

**Para retomar** · Localize primeiro a borda esquerda.

# Painel pessoal Spotify · Vértice Labs

Não é um aplicativo registrado ou publicado ainda. A URL prevista de retorno (exata, com barra final) é `https://verticelabs.me/spotify/`.

1. Acesse https://developer.spotify.com/dashboard com sua própria conta e, se elegível, crie um app pessoal. Não publique Client Secret, senha, token nem dados pessoais.
2. Registre a URL exata de retorno e habilite Web API; confirme limites e usuários autorizados conforme o modo de desenvolvimento.
3. Com a versão revisada publicada, abra /spotify/, cole somente o Client ID público, clique Conectar e aprove os três escopos de leitura no Spotify.
4. O painel usa PKCE S256, dados em memória, até 50 itens recentes, 20 itens por ranking, paginação das curtidas. Não é um histórico completo nem contagem de plays de todos os tempos.
5. Para encerrar: Desconectar e limpar; a revogação efetiva do acesso ocorre em https://www.spotify.com/account/apps/.

A rota não integra o catálogo/sitemap comercial. O URL é público, mas não existe conta compartilhada, banco, armazenamento de tokens ou transmissão das listas. Não é adequado para enviar dados obtidos pela API a uma IA. As anotações pessoais são escritas manualmente pelo usuário, independentes da resposta da API. A solicitação de dados pessoais diretamente à Spotify está em https://www.spotify.com/account/privacy/.

Referências oficiais:
- https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
- https://developer.spotify.com/documentation/web-api/concepts/scopes
- https://developer.spotify.com/policy
- https://developer.spotify.com/terms

Validação: `node --test tests/spotify.test.mjs` e `node --test tests/maintenance-release.test.mjs`. O fluxo autenticado real só pode ser validado depois da autorização do próprio titular; não simular sucesso.

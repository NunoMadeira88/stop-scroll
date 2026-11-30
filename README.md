# Stop Scroll

Extensão de browser (Chrome e Firefox), em 6 línguas (EN, PT, ES, FR, DE, IT), que tira das redes sociais os vídeos curtos e tudo o que não vem de quem segues.

Ao clicar no ícone, o popup mostra as opções do site que está aberto (YouTube, Instagram…).
Cada opção liga e desliga individualmente e fica guardada logo; "Ver todos os sites" mostra os restantes.

As opções dividem-se em dois tipos:

- **Vídeos curtos**: Shorts, Reels, Spotlight, TikTok, Kwai
- **Distrações**: anúncios, sugestões, recomendações e "Explorar". Fica só o que publicam as contas que segues.

| Site | Vídeos curtos | Distrações |
|---|---|---|
| YouTube | Esconde Shorts; `/shorts/ID` abre como vídeo normal | Início → Subscrições; sem sugestões no fim do vídeo; sem anúncios na página; autoplay desligado (as sugestões ao lado do vídeo ficam, sem Shorts) |
| Instagram | Esconde Reels; `/reel/ID` abre como publicação | Feed "A seguir" (`?variant=following`); esconde patrocinados e sugestões; a página Explorar fica só com a pesquisa (resultados, hashtags e perfis continuam visíveis) |
| Facebook | Esconde Reels | Esconde patrocinados, sugestões, posts de quem não segues e a coluna da direita |
| X / Twitter | – | Muda para "A seguir"; esconde anúncios, "Quem seguir", tendências e Explorar |
| LinkedIn | – | Esconde promovidos, sugeridos e a coluna de notícias |
| Snapchat | Bloqueia o Spotlight | – |
| TikTok, Kwai | Bloqueia o site inteiro | – |

**Anúncios em vídeo** (os que passam antes/durante o vídeo do YouTube) não são removidos. Para isso, instala também o [uBlock Origin](https://ublockorigin.com).

## Instalar

**Chrome:** `chrome://extensions` → ativar "Modo de programador" → "Carregar expandida" → escolher esta pasta.

**Firefox:** `about:debugging#/runtime/this-firefox` → "Carregar extra temporário" → escolher `manifest.json`.
(No Firefox fica instalado só até fechares o browser. Requer Firefox 140 ou mais recente.)

## Quando algo voltar a aparecer

As redes sociais mudam o HTML com frequência. Tudo está em `src/content.js`, na lista `SITES`
(a lista de sites e opções, com os valores por omissão, está em `src/catalog.js`):

- cada opção do catálogo corresponde a uma entrada com o mesmo nome em `SITES`
- `css`: seletores a esconder
- `textRules`: esconde um post se tiver um destes textos (ex.: "Patrocinado", "Seguir")
- `redirect`: para onde mandar quando se abre uma certa página

## Publicar

Textos da loja, justificação das permissões e passos de atualização: ver `STORE.md`.
O pacote para enviar fica em `dist/`.

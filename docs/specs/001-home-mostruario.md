# Spec 001 — Home Hana Decor

- **Status:** aprovada → implementação (versão 3, após revisão do Matheus em 2026-09-11)
- **PRD:** RF-01 a RF-11 · RNF-01 a RNF-07
- **Pasta do site:** raiz do repositório, com `index.html` no root (pedido de 2026-09-11: "o site so deve ter um index html no root"). Deploy na VPS (spec 002; até 2026-09-18 foi Vercel). Testes em `tests/` e documentos em `docs/`, fora da imagem Docker (`.dockerignore`) e barrados no servidor e no middleware.

## 1. Contexto

Recriar a home de `hanadecor.com.br` fora do WordPress, mais bonita e menos genérica, **mantendo a identidade do site antigo** (fontes, tons claros, hero com foto de fundo) e trocando o conteúdo por material real da Hana Decor: placas de mostruário, fotos de obras de clientes e o ensaio novo das cubas.

### Revisões do Matheus (2026-09-11) — valem acima da primeira direção

| # | Pedido (palavras dele) | Decisão |
|---|---|---|
| R1 | "a estrutura muito generica esses numeros assim muito genericos" · "não quero que divida as seções por numeros/topicos" | nenhum numeral de seção, índice 01/02/03, rótulo de tópico ou régua com nome de seção |
| R2 | "as fontes mantenha do site antigo" | **Marcellus** (títulos) + **DM Sans** (texto) |
| R3 | "eu quero o hero com foto de fundo e texto centralizado na seção" | hero em tela cheia com foto real ao fundo e texto centralizado |
| R4 | "a tonalidade [...] esta diferente das antigas, antes passava um tom bem mais clean e limpo esse esta forte" | paleta do site antigo: `#F4F1EB`, `#AF9888`, `#262626`, `#DFDEDC`, branco; sem o amarelo do brandbook |
| R5 | "esse footer esta ridicularmente feio" | rodapé refeito: claro, com logo, contatos, depósitos, navegação e redes |
| R6 | "o botão de whatsapp deve ser somente na lateral com o logo" | botão fixo redondo, só com o logo oficial do WhatsApp, no canto |
| R7 | "as fotos extras pegue do drive essas não gostei" | fotos vêm do Drive (`CRIAÇÃO\HANA DECOR\01 - ENTREGAS\MIDIAS`) |
| R8 | "esse sombreamento foge da estetica do site e esse amarelo usado nos botões estão ridiculos" | sem véu/degradê escuro pesado e sem sombras decorativas; botões no estilo do site antigo (contorno, Marcellus), sem amarelo |
| R9 | "esses textos que voce adicionou totalmente ruins eu não quero que tenha muito texto deve ser algo rapido apenas para conversão então 4 seções é mais q o suficiente" | **4 seções**; só os textos do site antigo + nomes dos produtos; nada de parágrafo de catálogo, especificação, diferenciais ou frases novas na página |
| R10 | "eu quero que todas as bordas do site seja de imagens e botões sejam arredondados ja que o seixo tem esse formato" | cantos arredondados em fotos, painéis e campos; botões em pílula |
| R11 | "eu quero que tenha modal nos seixos na parte de apresentação e das cubas tambem algo mais detalhado assim [...] ao clicar no seixo deve aparecer uma foto de caso de uso e algumas informações" | clique no seixo ou na cuba abre **modal de produto**: foto de uso (ou ângulos da cuba), nome e poucas informações do catálogo da marca + botão de orçamento. A informação fica **dentro do modal**, não na página |
| R12 | "o icone de whatapp que voce usou não são reais realmente reais voce que fez com svg e eu não quero isso" | logos **oficiais** baixados do Meta Brand Resource Center (WhatsApp 2026, Instagram 2023, Facebook); nenhum ícone de marca desenhado à mão |
| R15 | "ao copiar o site ou salvar o site com curl -o e etc eu quero que não passe o codigo nem faça nada" | `middleware.js` (Vercel Routing Middleware, sem dependência): ferramenta de linha de comando ou requisição sem cara de navegador recebe **casca 200** sem o site; `/style.css` e `/main.js` abertos na barra ou por hotlink recebem só um comentário; imagens não saem para ferramentas; fonte do middleware/`vercel.json`/API nunca é servida; buscadores e prévias de link passam. **Limite declarado:** atrito, não proteção — o navegador precisa receber CSS e JS, então DevTools continua lendo, e `curl` com cabeçalhos de navegador falsificados atravessa |
| R16 | "quero validação de tudo no site tambem em relação a segurança e etc" | cabeçalhos de segurança no `vercel.json` (CSP com allowlist Google/GTM/Meta, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP nas imagens); **token do CRM e URLs dos webhooks saem do navegador** para `api/lead.js` (token em `HANA_CRM_TOKEN`); formulário com campo-armadilha, limites de tamanho e `noopener`; validação de HTML, Lighthouse, links e segredos |
| R17 | "no footer coloque Desenvolvido por Morro Alto - Creative Office link: morroalto.co" | crédito no rodapé com link `https://morroalto.co` (instrução direta do Matheus, prevalece sobre a regra global de ignorar a marca Morro Alto — mesmo precedente do [[site-clinica-jessica]]) |
| R18 | "essa foto deve ser a do hero principal" (foto do banheiro com parede e piso de seixos brancos, enviada em 2026-09-18) | hero passa a usar essa foto. O arquivo recebido tem 1280×853 e não há versão maior no Drive (68 fotos do mesmo formato comparadas): publicada no tamanho original, sem ampliar |
| R19 | "Cubas e Hijau & Hitam nessa parte coloque um efeito de carrosel devagar automatico" | as duas faixas andam sozinhas, devagar e em loop contínuo; param com o mouse em cima, com foco de teclado, com toque, com modal aberto e fora da tela; as setas continuam; com "reduzir movimento" do sistema ficam paradas |
| R20 | "tire a opção de trocar a foto com botão e permita rolar os efeitos" | saem as setas das faixas; o visitante rola o carrossel arrastando com o mouse, deslizando o dedo ou rolando de lado no trackpad, com loop nos dois sentidos; o carrossel não para mais só com o mouse em cima, só enquanto a pessoa arrasta ou rola (e volta 1,5 s depois); arrastar não abre o modal |
| R21 | "quando clica no modal e sai o carrosel para de rodar" (bug) | causa: o modal devolve o foco à foto ao fechar e a faixa pausava com qualquer foco. Agora o foco só pausa quando vem do teclado (Tab); clique e foco devolvido pelo modal não pausam |
| R14 | "a barra de rolagem de todo o site deve ser customizada" | barra fina com polegar `--taupe` em pílula sobre trilho `--off`, na página, no modal e no menu mobile; as faixas de fotos seguem sem barra (navegação pelas setas) |
| R13 | "o icone de clicar deve ser diferente pois o cursor do mouse afeta na usabilidade alem disso deve ter um indicativo que se clicar acontece algo" | cursor de clique (`pointer`, não a lupa `zoom-in`) em toda foto que abre algo; selo "+" sempre visível no canto, que no desktop se abre em "Ver detalhes"/"Ampliar" ao passar o mouse ou focar pelo teclado; nome acessível descrevendo a ação |

> [!note] Conflito registrado
> O brandbook da marca define amarelo `#FFEE00` → dourado `#FBBA33`, creme `#FEF1D6` e as fontes Wantsignature/Acumin. O Matheus preferiu a identidade do site antigo (R2, R4). O amarelo continua só no logo.

### Referências (rodada de 2026-09-11)

| # | Referência | Categoria | Aproveitar | Descartar |
|---|---|---|---|---|
| 1 | [Island Stone & Tile](https://islandstone.com/) | nicho (seixo telado nascido em Bali) | material real como protagonista; placas de amostra | cards arredondados com seta |
| 2 | [Kast Concrete Basins](https://kastconcretebasins.com/) | fabricante de cubas | fotos de peça em fundo único e consistente | azul da marca, texto cinza-claro |
| 3 | [Marvell Tile & Stone](https://www.marvellco.com.au/) — [Awwwards SOTD](https://www.awwwards.com/sites/marvell-tile-stone) | galeria | paleta de 2 tons claros, respiro | título branco sobre bege |
| 4 | [Codrops — Product Grid com clip-path](https://tympanus.net/codrops/2025/05/27/animated-product-grid-preview-with-gsap-clip-path/) | movimento | foto que "abre" por `clip-path` | GSAP, layout de loja |
| 5 | [21st.dev — Expand on hover](https://21st.dev/@larsen66/components/expand-on-hover/expand-on-hover) | registry | comportamento de faixa de fotos navegável | estilo e React do kit |
| 6 | Catálogo em PDF da Hana Decor (etiqueta "WHITE TIMOR / Peça: 30x30 cm") | fora da web | etiqueta de amostra | — |

### Proibido voltar

Numeral de seção em contorno · índice numerado de produtos · régua com nome de seção · amarelo/creme forte · Archivo · grão sobre a página · rodapé preto com fios · botão fixo com texto · grid de cards iguais · foto de banco sem licença confirmada · fotos de terceiros (pastas de referência do Drive, `ts-*` com código de produto de concorrente).

## 2. Sistema visual

| Token | Valor | Papel |
|---|---|---|
| `--off` | `#F4F1EB` | fundo claro (cor primária do site antigo) |
| `--branco` | `#FFFFFF` | seções alternadas |
| `--texto` | `#262626` | texto e botões escuros |
| `--taupe` | `#AF9888` | fios e detalhes (2,4:1 — nunca texto pequeno) |
| `--taupe-texto` | `#766558` | texto pequeno em taupe (4,9:1 sobre `#F4F1EB`) — derivado |
| `--linha` | `#DFDEDC` | divisórias |
| `--cinza` | `#BBB7B4` | detalhes (cor de destaque do site antigo) |

Tipografia: **Marcellus** em títulos (caixa alta nos títulos de seção, como no site antigo) e botões; **DM Sans** no texto.

## 3. Estrutura da página (4 seções)

1. **Hero** em tela cheia: foto real de seixos ao fundo com véu leve e uniforme, texto **centralizado**: "sofisticação atemporal", `h1` "Seixos Telados", texto e "Simule seu orçamento". Cabeçalho transparente por cima → fundo `--off` ao rolar.
2. **Nossos produtos** — "Textura orgânica, presença marcante." + "nossos produtos"; três linhas: Seixos importados (12 placas reais do mostruário, só com o nome), Cubas e Hijau & Hitam (faixas de fotos), cada uma com seu botão de cotação do site antigo.
3. **Sobre nós** — "autenticidade" + texto; "Excelência, exclusividade e confiança." + texto; "Pronto para aplicação" + texto + 10+ / 90k / 100%; fotos reais.
4. **Contato** — texto, formulário do simulador, depósitos, telefone e e-mail.

Depois das seções: **rodapé** claro, **botão fixo** redondo com o logo do WhatsApp (abre o simulador) e os diálogos do simulador e da foto ampliada.

## 4. Comportamento (Dado / Quando / Então)

### Simulador de orçamento
- **Dado** qualquer ponto da página, **quando** clico num elemento `data-simulador` (inclusive o botão do WhatsApp), **então** o diálogo abre e o foco vai para o Nome.
- **Dado** o diálogo aberto, **quando** aperto ESC ou clico fora, **então** ele fecha e o foco volta ao botão que o abriu.
- **Dado** que digito `11999998888`, **então** o campo mostra `(11) 99999-8888`.
- **Dado** nome ou telefone vazio, **quando** envio, **então** aparece "Preencha nome e telefone" em `aria-live` e nada é enviado.
- **Dado** telefone fora do formato, **então** aparece "Telefone inválido. Use o formato (00) 00000-0000".
- **Dado** dados válidos, **então** abre `wa.me/5511992005040` com a mensagem do contrato, faz os 2 `POST` (planilha e CRM), registra `lead_whatsapp` no `dataLayer` e fecha.
- **Dado** `?utm_source=instagram` na URL, **então** o valor vai ao CRM e fica em cookie.

### Produtos e fotos
- **Dado** a página carregada, **então** as três linhas de produto estão visíveis; Cubas e Hijau & Hitam em carrossel lento, sem setas.
- **Quando** arrasto a faixa com o mouse, deslizo o dedo ou rolo de lado no trackpad, **então** a faixa rola, nos dois sentidos, sem fim.
- **Quando** clico numa foto, **então** ela abre ampliada; ESC fecha.

### Menu mobile
- **Dado** tela ≤ 1080 px, **quando** toco no menu, **então** o painel abre (`aria-expanded="true"`) e ESC fecha.

## 5. Contratos

### Mensagem do simulador (idêntica ao site antigo)
```
Olá! Desejo receber mais informações sobre seixos e conhecer as opções disponíveis.

Nome: {nome}
WhatsApp: {telefone}
```

### Payloads
- **Navegador → `POST /api/lead`** (`same-origin`, `keepalive`, JSON): `nome`, `telefone` (formatado), `site` (campo-armadilha, vazio), 17 parâmetros de campanha, `fbc`, `fbp`, `page_url`, `page_path`, `document_referrer`, `tempo_pagina`, `ga_client_id`. **Sem token e sem URLs de terceiros.**
- **Função → Planilha** (`HANA_PLANILHA_URL`, padrão = Apps Script do site antigo): `origem_lp: "Orgânico"`, `nome`, `telefone: "p:+55{digitos}"`, parâmetros de campanha, `fbc`, `fbp`, `page_url`, `page_path`, `user_agent` (do cabeçalho da requisição).
- **Função → CRM** (`https://crm.hanadecor.workers.dev/webhook/lead`): `token` (`HANA_CRM_TOKEN`), `nome`, `telefone: "55{digitos}"`, `origem: "LP - institucional"`, `obs: "Seixo Telado"`, parâmetros de campanha, `event_source_url`, `document_referrer`, `tempo_pagina`, `ga_client_id`.
- **Variáveis de ambiente (`.env` da VPS, spec 002):** `HANA_CRM_TOKEN` (obrigatória para o CRM). Recomendado **rotacionar** o token: o atual está público no HTML do WordPress.

### Links diretos de WhatsApp (texto do site antigo)
| Botão | Mensagem |
|---|---|
| Ícone WhatsApp (cabeçalho/rodapé) | "Olá, encontrei a Hana Decor pelo site e gostaria de saber mais sobre os produtos e solicitar uma cotação." |
| Realizar cotação de cuba | "Olá, vim pelo site e gostaria de receber mais informações sobre as cubas da Hana Decor." |
| Realizar cotação de Hijau & Hitam | "Olá, vim pelo site e gostaria de realizar uma cotação para os produtos Hijau e Hitam." |

### Adicionar foto a uma galeria (RF-08)
Copiar uma linha `<li class="strip-item">…</li>` e trocar `data-full`, `src`, `alt`, `width`, `height`. Nenhum JS muda.

## 6. Critérios de aceite

| ID | Critério | Teste |
|---|---|---|
| TXT-01 | Todos os textos do site antigo estão no HTML novo | estático |
| TXT-02 | O placeholder "No content is added yet." não aparece | estático |
| EST-03 | `index.html` no root do repositório, sem pasta `site/` | estático |
| SEG-05 | ~~`.vercelignore`~~ — substituído pelo DEP-01 da spec 002 (`.dockerignore` + lista fechada no `server.mjs`) | — |
| WP-01 | Nenhuma marca de WordPress em `site/` | estático |
| WP-02 | Nenhum arquivo ou pasta com `wp-` no nome em `site/` | estático |
| IMG-01 | Toda `<img>` tem `alt`, `width` e `height` | estático |
| IMG-02 | Todo arquivo local referenciado existe | estático |
| IMG-03 | Toda imagem em `site/img` tem ≤ 400 KB | estático |
| IMG-04 | Nenhuma imagem sem uso em `site/` | estático |
| SEO-01 | Um `h1`; `title`, `description`, `canonical`, `og:image` existente, JSON-LD válido | estático |
| SEO-02 | `robots.txt` e `sitemap.xml` apontando para o domínio | estático |
| GTM-01 | `GTM-5VWKG7C4` no `head` e `noscript` no início do `body` | estático |
| CONT-01 | Telefone, e-mail, Instagram e Facebook | estático |
| WA-01 | Links diretos com as três mensagens do contrato | estático |
| LEAD-06 | Nenhum token de 48 hex gravado em `site/` | estático |
| FONT-01 | Fontes do site antigo (Marcellus + DM Sans), sem Archivo | estático |
| COR-01 | Paleta clara do site antigo declarada; sem `#FFEE00`, `#FBBA33`, `#FEF1D6` | estático |
| EST-01 | Nenhuma seção dividida por número/tópico | estático |
| EST-02 | Sem sombras decorativas (`box-shadow` só em anel de foco) | estático |
| SEC-01 | No máximo 4 seções na página | estático |
| TXT-03 | Nenhum dos textos acrescentados e rejeitados volta à página | estático |
| ICON-01 | Ícones de WhatsApp, Instagram e Facebook são arquivos oficiais (sem SVG desenhado no HTML) | estático |
| FORM-01 | Botões em pílula; fotos, painéis e campos com cantos arredondados | navegador |
| MODAL-01 | Clique num seixo abre o modal com nome, foto de caso de uso, informações e botão de orçamento; ESC fecha e devolve o foco | navegador |
| MODAL-02 | Clique numa cuba abre o modal com nome, 2+ fotos da peça, informações e o link de cotação de cuba | navegador |
| UX-01 | Fotos clicáveis (seixos, cubas, Hijau & Hitam) com cursor `pointer`, selo visível sem hover, rótulo da ação ao passar o mouse e nome acessível com a ação | navegador |
| SCROLL-01 | Barra de rolagem customizada no site todo: fina, polegar taupe arredondado sobre trilho claro (padrão `scrollbar-color`/`scrollbar-width` + `::-webkit-scrollbar` para Safari), herdada por modal e menu | navegador + estático |
| COPY-01 | `curl`/`wget`/HTTrack/`python-requests`/UA vazio pedindo o documento recebem casca HTML 200 sem conteúdo do site, sem `style.css`/`main.js` | middleware |
| COPY-02 | Documento pedido sem `Accept: text/html` ou sem `Accept-Language` recebe a casca | middleware |
| COPY-03 | Navegador de verdade (UA + `Accept` + `Accept-Language`) segue para o site | middleware |
| COPY-04 | `/style.css` e `/main.js` abertos na barra (`Sec-Fetch-Dest: document`), por hotlink (`cross-site`) ou por ferramenta recebem só um comentário; carregados pela página (`style`/`script`, same-origin) seguem | middleware |
| COPY-05 | Buscadores e prévias (Googlebot, Bingbot, facebookexternalhit, WhatsApp, Twitterbot, LinkedInBot, Lighthouse) seguem | middleware |
| COPY-06 | Imagens: ferramenta recebe resposta vazia; navegador e prévias seguem | middleware |
| COPY-07 | `/middleware.js`, `/cabecalhos.json`, `/server.mjs` e `/api/lead.js` nunca devolvem código | middleware |
| COPY-08 | `POST /api/lead` vindo do navegador segue; ferramenta é barrada | middleware |
| API-01 | `api/lead.js` recusa método diferente de POST (405) | função |
| API-02 | Recusa origem de outro site (403) e corpo grande demais ou inválido (400) | função |
| API-03 | Campo-armadilha preenchido: responde 204 e **não** repassa nada | função |
| API-04 | Lead válido: repassa à planilha e ao CRM com o **token da variável de ambiente**, nos payloads do contrato; responde 204 sem expor token nem resposta de terceiros | função |
| API-05 | Sem `HANA_CRM_TOKEN`: ainda envia a planilha, não chama o CRM, responde 204 | função |
| API-06 | Nome higienizado (caracteres de controle fora, até 80) e telefone só com 10–11 dígitos | função |
| SEG-01 | `cabecalhos.json` (antes `vercel.json`) com CSP (`default-src`, `script-src`, `connect-src`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri`, `form-action`), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP; CORP nas imagens | estático |
| SEG-02 | Com os cabeçalhos do `cabecalhos.json` aplicados, a página carrega sem violação de CSP e o simulador funciona | navegador |
| SEG-03 | Todo `target="_blank"` tem `rel` com `noopener`; `window.open` usa `noopener` | estático + navegador |
| SEG-04 | Campo-armadilha preenchido no navegador: nenhum POST e nenhum WhatsApp aberto | navegador |
| LEAD-07 | `main.js` não contém token, URL do CRM nem URL da planilha; envia para `/api/lead` | estático |
| CRED-01 | Rodapé com "Desenvolvido por Morro Alto - Creative Office" e link `https://morroalto.co` | estático |
| LEAD-01 | Simulador abre por `data-simulador`, foca o Nome, ESC devolve o foco | navegador |
| LEAD-02 | Máscara do telefone | navegador |
| LEAD-03 | Validação em `aria-live`, sem `alert()` | navegador |
| LEAD-04 | Envio válido abre `wa.me`, faz os 2 `POST` e o `dataLayer.push` | navegador |
| LEAD-05 | `utm_source` chega ao CRM e fica em cookie | navegador |
| HERO-01 | Hero com foto de fundo cobrindo a seção e texto centralizado | navegador |
| HERO-02 | Hero usa `img/hero-banheiro-seixos.webp` (desktop) e `img/hero-banheiro-seixos-mobile.webp` (celular); arquivos antigos do hero removidos | estático |
| CAR-01 | Faixas de Cubas e Hijau & Hitam andam sozinhas, devagar (entre 10 e 80 px/s), sem interação | navegador |
| CAR-02 | Carrossel continua andando com o mouse parado em cima (R20) | navegador |
| CAR-03 | Com `prefers-reduced-motion: reduce` a faixa não anda sozinha e não ganha cópias | navegador |
| CAR-04 | Cópias do loop ficam fora do leitor de tela e do Tab (`aria-hidden`, `tabindex=-1`); clique na cópia abre o mesmo modal | navegador |
| CAR-05 | Arrastar com o mouse rola a faixa nos dois sentidos (com loop no começo) e não abre o modal | navegador |
| CAR-06 | Rolagem lateral do trackpad (wheel com deltaX) mexe a faixa | navegador |
| CAR-07 | Depois de abrir e fechar o modal (X ou ESC) com o mouse, o carrossel volta a andar (R21) | navegador |
| CAR-08 | Foco de teclado (Tab) dentro da faixa pausa o carrossel | navegador |
| FAB-01 | Botão fixo redondo, só com o logo do WhatsApp, abre o simulador | navegador |
| PROD-01 | Três linhas de produto visíveis; nenhuma seta de trocar foto nas faixas (R20) | navegador |
| PROD-02 | Sem JS, as três galerias ficam visíveis | navegador |
| PROD-03 | Foto abre ampliada; ESC fecha | navegador |
| NAV-01 | Menu mobile abre/fecha com `aria-expanded` e ESC | navegador |
| RESP-01 | Sem rolagem horizontal de 360 a 1920 px | navegador |
| A11Y-01 | Com `prefers-reduced-motion`, nenhum bloco fica invisível | navegador |
| CON-01 | Nenhum erro de console ao carregar e rolar | navegador |

## 7. Como rodar os testes

```powershell
node --test tests/estatico.test.mjs
$env:PLAYWRIGHT_PATH = "C:/Users/Matheus Corte/Desktop/BraiaLab/node_modules/playwright"
node --test tests/navegador.test.mjs
```

## 8. Fora de escopo

Páginas `/bio/`, `/seixos/`, `/seixos_google/`, `/seixos-premium/`, `/sobre/`; deploy; política de privacidade.

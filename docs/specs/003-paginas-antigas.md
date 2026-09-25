# Spec 003 — Páginas antigas do WordPress no site novo

- **Status:** substituída no mesmo dia pela revisão abaixo (2026-09-25)

> [!important] Revisão de 2026-09-25 — o WordPress vai para `lp.hanadecor.com.br`
> Pedido do tráfego, repassado pelo Matheus: *"Cria um subdomínio da hana, lp. e migra wordpress dps, ai
> ajusto depois, e ai pode publicar o site q fez na raiz, ai usa o cloudflare na hana."*
> O espelho foi retirado do repositório. A raiz fica só com o site novo, e `/bio/`, `/seixos/`,
> `/seixos_google/`, `/seixos-premium/`, `/sobre/`, `/wp-admin`, `/wp-content`, `/wp-includes`, `/wp-json` e
> `/wp-login.php` respondem **301 para `https://lp.hanadecor.com.br` + mesmo caminho + mesma query**
> (UTM, gclid e fbclid preservados), para qualquer cliente. Teste: LP-01.
> O WordPress no `lp.` (domínio do site na Hostinger e registro de DNS) é feito no painel da Hostinger.
> A seção abaixo fica como histórico do espelho.
- **PRD:** RF-01 (textos mantidos) · decisão de 2026-09-25
- **Pedido (palavras do Matheus):** "faça essa pagina novamente" (a `/bio/`) · "todas as / que tinha antes de eu alterar deve continuar"

## 1. Contexto

Com o domínio na VPS, só a home existia: os outros endereços do WordPress passaram a dar 404. O link da
bio do Instagram e as campanhas do Google e do Meta apontam para eles. O site antigo ainda responde pelo
IP da Hostinger, e foi de lá que os textos, os fluxos e as marcações de CRM abaixo foram lidos.

| Endereço | O que era |
|---|---|
| `/bio/` | link da bio: logo, dois botões (catálogo e equipe) e um formulário com nome, WhatsApp e "Como conheceu a Hana?" |
| `/seixos/` | landing de anúncio: seixo telado âmbar, ficha técnica, textos e orçamento |
| `/seixos_google/` | a mesma landing para o Google Ads, com CTA "FALAR NO WHATSAPP" |
| `/seixos-premium/` | a mesma landing com a linha "Para projetos premium e sofisticados" |
| `/sobre/` | página institucional: quem somos, por que escolher, essência e contato |

**Fidelidade (pedido do Matheus em 2026-09-25: "eu preciso que todos os / sejam exatamente iguais antes",
"use as mesmas fotos mesmas cores e mesmos textos"):** as páginas são **espelhadas**, não refeitas. O HTML,
o CSS, as fontes e as 159 imagens vieram da hospedagem antiga (que ainda responde pelo IP) para `antigo/`,
com os caminhos `wp-content` e `wp-includes` renomeados para `conteudo` e `sistema`. Conferido: altura da
página, textos e imagens batem com o site antigo.

**O que mudou, e só isso:** o envio do lead. Nas páginas antigas o token do CRM vinha em texto puro no HTML
público, junto com as URLs da planilha e do webhook. Agora o navegador manda o lead para `/api/lead` e o
servidor repassa — mesmo CRM, mesma origem por página, mesmos campos. O `dataLayer` do GTM (Meta Ads e
Google Ads) ficou intacto.

## 2. Comportamento (Dado / Quando / Então)

- **Dado** `/bio/`, **quando** clico em "Catálogo no WhatsApp" ou "Fale com nossa equipe", **então** abre o formulário com nome, WhatsApp e "Como conheceu a Hana?" (Vim do Google · Vi o anúncio no Instagram · Sou seguidor).
- **Dado** o formulário do `/bio/` preenchido, **então** o lead vai para `/api/lead` e abre o WhatsApp: catálogo em `wa.me/c/5511992005040` (a vitrine não aceita mensagem) e equipe em `wa.me/5511992005040?text=...`.
- **Dado** qualquer endereço antigo sem a barra final (`/bio`), **então** 301 para a versão com barra.
- **Dado** `curl` em qualquer uma dessas páginas, **então** casca vazia, como na home.

## 3. Contratos

| Página | `pagina` enviado a `/api/lead` | origem no CRM | obs no CRM |
|---|---|---|---|
| home | `home` (ou ausente) | `LP - institucional` | `Seixo Telado` |
| `/bio/` catálogo | `bio-catalogo` | `Link na bio` | `Catálogo \| Como conheceu: <opção>` |
| `/bio/` equipe | `bio-equipe` | `Link na bio` | `Falar com equipe \| Como conheceu: <opção>` |
| `/seixos/` · `/seixos_google/` · `/seixos-premium/` | `seixos` · `seixos-google` · `seixos-premium` | `LP - institucional` | `Seixo Telado` |

`pagina` e `conheceu` fora da lista conhecida caem no padrão da home — o navegador não escolhe texto
livre que vá para o CRM.

## 4. Critérios de aceite

| ID | Critério | Tipo |
|---|---|---|
| PAG-01 | As cinco páginas respondem 200 e trazem os textos do site antigo | servidor |
| PAG-02 | Endereço sem barra final responde 301 para a versão com barra | servidor |
| PAG-03 | `curl` nas cinco páginas recebe casca sem conteúdo | servidor |
| PAG-04 | Cada página tem `title` do site antigo, canonical próprio e entra no `sitemap.xml` | estático |
| PAG-05 | `/bio/`: escolher a intenção abre o formulário com nome, WhatsApp e "Como conheceu"; enviar manda o lead e abre o WhatsApp certo (catálogo → `wa.me/c/`) | navegador |
| ESP-01 | Nenhuma página espelhada tem token, webhook direto ou chamada ao WordPress; as com formulário usam `/api/lead` | estático |
| COPY-09 | Imagens e fontes das páginas espelhadas passam pelo anticópia sem virar HTML | middleware |
| API-07 | `pagina` e `conheceu` viram origem e obs no CRM, com lista fechada | API |

## 5. Fora de escopo

- `/wp-admin`, `wp-json`, feeds e `xmlrpc.php`: removidos do HTML espelhado; continuam 404, de propósito.
- O formulário de newsletter da `/sobre/` era do Elementor e ia para o `admin-ajax` do WordPress: sem backend, ele não envia.

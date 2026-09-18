# Spec 002 — Hana Decor na VPS (sai da Vercel)

- **Status:** aprovada → implementação (2026-09-18)
- **PRD:** RNF de segurança e desempenho · decisão de 2026-09-18
- **Pedido (palavras do Matheus):** "quero tirar esse site da vercel e colocar na vps"

## 1. Contexto

O site rodava na Vercel usando três recursos da plataforma: Routing Middleware (`middleware.js`, anticópia),
Function (`api/lead.js`, repasse do lead) e cabeçalhos no `vercel.json`. Na VPS da Hostinger
(`187.127.41.22`) os sites rodam em Docker atrás do proxy compartilhado `edge-caddy` (`/root/edge`, um
arquivo por site em `conf/sites/`, rede `edge`), como o morroalto.co desde 2026-09-14.

Decisão: **um servidor Node sem dependência** (`server.mjs`, `node:http`) que reaproveita os mesmos
módulos. A regra continua num lugar só: anticópia em `middleware.js`, lead em `api/lead.js`, cabeçalhos em
`cabecalhos.json` (o antigo `vercel.json`, renomeado porque o site sai da Vercel). O Caddy só termina o
TLS e repassa.

## 2. Comportamento (Dado / Quando / Então)

- **Dado** um navegador, **quando** pede `/`, **então** recebe a home completa com os cabeçalhos de segurança.
- **Dado** `curl`/`wget`/scraper, **quando** pede `/`, `/style.css`, `/main.js` ou imagem, **então** recebe a mesma casca do middleware (regras e matcher do `middleware.js`).
- **Dado** qualquer cliente, **quando** pede arquivo que não é do site público (`server.mjs`, `cabecalhos.json`, `Dockerfile`, `docs/`, `tests/`, `deploy/`, `api/lead.js`, `.git/`, `../`), **então** 404. Arquivo público é **lista fechada** (allowlist), não "tudo menos".
- **Dado** o navegador, **quando** faz `POST /api/lead`, **então** o servidor chama `tratarLead` com o `.env` da VPS.
- **Dado** `robots.txt` e `sitemap.xml`, **então** passam para qualquer cliente (fora do matcher, como na Vercel).
- **Dado** o Docker, **quando** checa `/saude`, **então** 200.

## 3. Contratos

| Item | Valor |
|---|---|
| Porta interna | `8080` (nenhuma porta publicada; só a rede `edge`) |
| Container | `hanadecor-site` (nome único na VPS — erro 25 da vault) |
| Imagem | `hanadecor-site:<commit>` sobre `node:26.9.0-alpine3.24`, usuário `node`, sistema de arquivos só leitura |
| Variáveis | `HANA_CRM_TOKEN` (obrigatória para o CRM), `HANA_PLANILHA_URL`, `HANA_CRM_URL` (opcionais) — no `.env` da VPS, chmod 600 |
| Cache | HTML `no-cache`; CSS/JS/imagens `public, max-age=604800` (CSS e JS já mudam de URL com `?v=`) |
| Corpo | até 8 KB por requisição (a API usa até 4 KB); acima disso 413 |
| Proxy | `hanadecor.com.br` → `hanadecor-site:8080`; `www` → 308 para o domínio sem www |
| HSTS | `max-age=63072000`, **sem** `includeSubDomains`/`preload`: `loja.hanadecor.com.br` é loja de terceiro (loja.li) e o `ftp`/e-mail são da Hostinger |
| DNS (Hostinger) | apagar `ALIAS @` e `CNAME www` (CDN da Hostinger); criar `A @` e `A www` → `187.127.41.22`; manter MX, SPF, DMARC, DKIM, `autodiscover`, `autoconfig`, `ftp` e `loja` |

## 4. Critérios de aceite

| ID | Critério | Tipo |
|---|---|---|
| SRV-01 | Navegador recebe a home completa com CSP, HSTS e `X-Frame-Options` | servidor |
| SRV-02 | `curl` em `/`, `/style.css` e `/main.js` recebe casca sem o código | servidor |
| SRV-03 | Página carregando CSS/JS (`Sec-Fetch-Dest` style/script same-origin) recebe o arquivo real | servidor |
| SRV-04 | Arquivos privados e tentativas de `../` dão 404 sem vazar conteúdo | servidor |
| SRV-05 | `POST /api/lead` do navegador chega ao `tratarLead` (planilha recebe) e responde 204; de `curl` não repassa | servidor |
| SRV-06 | `robots.txt`, `sitemap.xml` e `/saude` respondem para qualquer cliente | servidor |
| SRV-07 | Imagem com `Cross-Origin-Resource-Policy`, tipo e cache corretos; `HEAD` funciona; `POST /` dá 405; corpo > 8 KB dá 413 | servidor |
| DEP-01 | `Dockerfile` copia só o site público + servidor, roda como `node`, com `HEALTHCHECK` em `/saude` e imagem fixada em versão exata | estático |
| DEP-02 | Nada de Vercel no repositório: sem `vercel.json` e sem `.vercelignore` | estático |

## 5. Fora de escopo e decisões do Matheus

- **Trocar o DNS** de `hanadecor.com.br` (zona DNS na Hostinger; hoje aponta para o WordPress pela CDN da Hostinger) — decisão dele: páginas do WordPress não migradas (`/bio/`, `/seixos/`...) quebram na troca.
- **Apagar o projeto `hanadecor` da Vercel** — só depois de o site abrir pela VPS no domínio, senão some o único link de prévia.
- `HANA_CRM_TOKEN` — o valor é dele; sem ele o lead vai só para a planilha.

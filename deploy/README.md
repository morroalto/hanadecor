# Deploy da Hana Decor na VPS

Spec: [`docs/specs/002-deploy-vps.md`](../docs/specs/002-deploy-vps.md). VPS Hostinger `187.127.41.22`, a
mesma do morroalto.co: cada site é um container Docker atrás do proxy compartilhado `edge-caddy`
(`/root/edge`, um arquivo por site em `conf/sites/`).

| Na VPS | O quê |
|---|---|
| `/root/hanadecor-site/docker-compose.yml` | container `hanadecor-site` (porta 8080, só na rede `edge`) |
| `/root/hanadecor-site/.env` | `IMAGEM_TAG` e `HANA_CRM_TOKEN` (chmod 600, nunca no git) |
| `/root/hanadecor-site/src/<commit>/` | código das 3 últimas versões publicadas |
| `/root/edge/conf/sites/hanadecor.caddy` | rota do domínio — **só depois de virar o DNS** |

## Publicar uma versão

Do PC, na raiz do repositório, com tudo commitado:

```bash
bash deploy/publicar.sh
```

Constrói a imagem `hanadecor-site:<commit>` na VPS, troca o container e volta sozinho para a versão
anterior se a nova não ficar saudável em 90 s.

## Token do CRM

```bash
ssh root@187.127.41.22
cd /root/hanadecor-site && nano .env        # HANA_CRM_TOKEN=...
docker compose up -d
```

Sem o token o lead vai só para a planilha. Recomendado gerar um token novo: o antigo ficava público no
HTML do WordPress.

## Virar o domínio (FEITO em 2026-09-21)

> O domínio é registrado no **Registro.br** (não na Hostinger) e estava delegado a uma conta Cloudflare.
> A troca foi feita no Registro.br, para `ns1.dns-parking.com` e `ns2.dns-parking.com`, o que ativou a zona
> da Hostinger. O arquivo `hanadecor.caddy` já está em `/root/edge/conf/sites/`. O roteiro abaixo fica
> como referência para outro domínio ou para refazer.

### Roteiro

1. **Hostinger → Domínios → hanadecor.com.br → DNS:** apagar o `ALIAS @` (→ `hanadecor.com.br.cdn.hstgr.net`)
   e o `CNAME www` (→ `www.hanadecor.com.br.cdn.hstgr.net`) e criar `A @` e `A www` → `187.127.41.22`
   (TTL 300). **Manter** MX, SPF, `_dmarc`, DKIM (`hostingermail-*._domainkey`), `autodiscover`,
   `autoconfig`, `ftp` e `loja` (loja externa, loja.li). Se o ALIAS voltar sozinho, desligar a CDN da
   Hostinger no hPanel do site antigo.
2. Quando `nslookup hanadecor.com.br 1.1.1.1` devolver `187.127.41.22`, na VPS:

```bash
cp /root/hanadecor-site/src/$(grep IMAGEM_TAG /root/hanadecor-site/.env | cut -d= -f2)/deploy/vps/hanadecor.caddy /root/edge/conf/sites/
docker exec edge-caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker exec edge-caddy caddy reload   --config /etc/caddy/Caddyfile --adapter caddyfile
```

3. Conferir: `curl -sI https://hanadecor.com.br` (200 e os cabeçalhos de segurança) e
   `curl -s https://hanadecor.com.br | head` (casca curta: é o anticópia funcionando).

Antes de virar: as páginas do WordPress que não foram migradas (`/bio/`, `/seixos/`, `/seixos_google/`,
`/seixos-premium/`, `/sobre/`) passam a dar 404 — o link da bio do Instagram aponta para uma delas.

## Voltar uma versão

```bash
ssh root@187.127.41.22
cd /root/hanadecor-site
docker image ls hanadecor-site               # tags disponíveis
sed -i 's/^IMAGEM_TAG=.*/IMAGEM_TAG=<tag>/' .env && docker compose up -d
```

## Rodar local

```bash
node server.mjs          # http://127.0.0.1:8080 (o anticópia vale também aqui)
```

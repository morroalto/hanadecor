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

## Virar o domínio (sai o WordPress, entra a VPS)

1. **Cloudflare → hanadecor.com.br → DNS:** registros `A` de `hanadecor.com.br` e `www` para
   `187.127.41.22`, **nuvem cinza** (só DNS), como o morroalto.co. Atenção a e-mail: não mexer em `MX`.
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

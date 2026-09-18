#!/usr/bin/env bash
# Publica o commit atual na VPS — spec docs/specs/002-deploy-vps.md
#
# Envia o código (git archive), constrói a imagem na própria VPS, troca o
# container e VOLTA para a versão anterior se a nova não ficar saudável.
# Não mexe no Caddy nem no DNS (ver deploy/README.md).
#
# Uso, da raiz do repositório e com tudo commitado:  bash deploy/publicar.sh
set -euo pipefail

VPS="${VPS:-root@187.127.41.22}"
DIR=/root/hanadecor-site
TAG="$(git rev-parse --short HEAD)"

if [ -n "$(git status --porcelain)" ]; then
  echo "Há mudanças não commitadas: commite antes de publicar (a tag da imagem é o commit)." >&2
  exit 1
fi

echo "Publicando $TAG em $VPS"
git archive --format=tar HEAD | ssh "$VPS" "set -e; mkdir -p $DIR/src; rm -rf $DIR/src/$TAG; mkdir $DIR/src/$TAG; tar -x -C $DIR/src/$TAG"
scp -q deploy/vps/docker-compose.yml "$VPS:$DIR/docker-compose.yml"

ssh "$VPS" bash -s -- "$DIR" "$TAG" <<'REMOTO'
set -euo pipefail
DIR="$1"; TAG="$2"
cd "$DIR"

if [ ! -f .env ]; then
  cp "src/$TAG/deploy/vps/env.exemplo" .env
  chmod 600 .env
fi
sed -i 's/\r$//' .env   # .env editado no Windows chega com CRLF
ANTERIOR="$(grep -E '^IMAGEM_TAG=' .env | cut -d= -f2 || true)"

docker build -q -t "hanadecor-site:$TAG" "src/$TAG" >/dev/null
sed -i "s/^IMAGEM_TAG=.*/IMAGEM_TAG=$TAG/" .env
docker compose up -d --remove-orphans

estado=ausente
for _ in $(seq 1 45); do
  estado="$(docker inspect -f '{{.State.Health.Status}}' hanadecor-site 2>/dev/null || echo ausente)"
  [ "$estado" = healthy ] && break
  sleep 2
done

if [ "$estado" != healthy ]; then
  echo "hanadecor-site:$TAG não ficou saudável ($estado)." >&2
  if [ -n "$ANTERIOR" ] && [ "$ANTERIOR" != "$TAG" ]; then
    sed -i "s/^IMAGEM_TAG=.*/IMAGEM_TAG=$ANTERIOR/" .env
    docker compose up -d
    echo "Voltou para hanadecor-site:$ANTERIOR." >&2
  fi
  exit 1
fi
echo "hanadecor-site:$TAG no ar e saudável (anterior: ${ANTERIOR:-nenhuma})."

# Guarda só as 3 últimas cópias do código e as imagens atual + anterior.
ls -1t src | tail -n +4 | xargs -r -I{} rm -rf "src/{}"
docker image ls hanadecor-site --format '{{.Tag}}' \
  | grep -v -x -e "$TAG" -e "${ANTERIOR:-$TAG}" \
  | xargs -r -I{} docker image rm "hanadecor-site:{}" >/dev/null || true
REMOTO

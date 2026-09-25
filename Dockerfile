# Hana Decor na VPS — spec docs/specs/002-deploy-vps.md
# Imagem mínima: Node puro, sem npm install (o site não tem dependência).
# Só entra o site público + o servidor; docs, testes e deploy ficam de fora.
FROM node:26.9.0-alpine3.24

ENV NODE_ENV=production \
    PORT=8080

WORKDIR /app

COPY --chown=node:node index.html style.css main.js favicon.ico robots.txt sitemap.xml ./
COPY --chown=node:node server.mjs middleware.js cabecalhos.json ./
COPY --chown=node:node api ./api
COPY --chown=node:node img ./img

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/saude || exit 1

CMD ["node", "server.mjs"]

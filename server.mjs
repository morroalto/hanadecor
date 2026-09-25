/* ═══════════════════════════════════════════════════════════════════
   Servidor da Hana Decor na VPS — spec docs/specs/002-deploy-vps.md

   Node puro (node:http), sem dependência. Faz na VPS o que a Vercel fazia:
   1. anticópia: chama o middleware.js nos caminhos do config.matcher;
   2. lead: POST /api/lead vai para o tratarLead de api/lead.js;
   3. cabeçalhos de segurança: os mesmos de cabecalhos.json;
   4. arquivos: só os da LISTA FECHADA abaixo (nunca "tudo menos").

   Atrás do edge-caddy, que termina o TLS e comprime. Porta 8080, sem
   porta publicada no host. Rodar local: node server.mjs → http://127.0.0.1:8080
   ═══════════════════════════════════════════════════════════════════ */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import middleware, { config as configMiddleware } from './middleware.js';
import { tratarLead } from './api/lead.js';

const RAIZ = dirname(fileURLToPath(import.meta.url));
const LIMITE_CORPO = 8 * 1024;

/** Páginas que existiam no WordPress e continuam valendo (spec 003). Cada uma é uma pasta
 *  com index.html; sem a barra final, o servidor redireciona. */
const PAGINAS = ['bio', 'seixos', 'seixos_google', 'seixos-premium', 'sobre'];

/** Os únicos arquivos que saem do servidor. Caminho com ".." nunca casa. */
const PUBLICOS = new RegExp(
  '^/(index\\.html|style\\.css|main\\.js|favicon\\.ico|robots\\.txt|sitemap\\.xml' +
  '|(?:' + PAGINAS.join('|') + ')/index\\.html' +
  '|img/(?:[\\w-]+/)*[\\w-]+\\.(?:webp|png|jpe?g|svg|ico)' +
  // páginas espelhadas do site antigo: CSS, JS, fontes e imagens que elas carregam
  '|antigo/(?:[\\w.@-]+/)*[\\w.@-]+\\.(?:css|js|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot))$');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.gif': 'image/gif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
};

/** Regras de cabeçalho no formato { headers: [{ source, headers: [{ key, value }] }] }. */
const REGRAS = JSON.parse(readFileSync(join(RAIZ, 'cabecalhos.json'), 'utf8')).headers.map((regra) => ({
  padrao: new RegExp('^' + regra.source + '$'),
  cabecalhos: regra.headers,
}));

function cabecalhosDe(caminho) {
  const saida = {};
  for (const regra of REGRAS) {
    if (regra.padrao.test(caminho)) for (const h of regra.cabecalhos) saida[h.key] = h.value;
  }
  return saida;
}

/** '/img/:path*' casa /img e tudo abaixo; o resto é caminho exato. */
const MATCHER = [].concat(configMiddleware.matcher).map((p) =>
  p.endsWith('/:path*') ? new RegExp('^' + p.slice(0, -7).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:/.*)?$') : p);
const passaPeloMiddleware = (caminho) => MATCHER.some((m) => (typeof m === 'string' ? m === caminho : m.test(caminho)));

class CorpoGrande extends Error {}

async function lerCorpo(req) {
  const partes = [];
  let total = 0;
  for await (const parte of req) {
    total += parte.length;
    if (total > LIMITE_CORPO) throw new CorpoGrande();
    partes.push(parte);
  }
  return Buffer.concat(partes);
}

/** Pedido do Node → Request da Web, com o Host original (o Caddy preserva). */
async function paraRequest(req, url) {
  const cabecalhos = new Headers();
  for (const [nome, valor] of Object.entries(req.headers)) {
    if (valor !== undefined) cabecalhos.set(nome, Array.isArray(valor) ? valor.join(', ') : valor);
  }
  const init = { method: req.method, headers: cabecalhos };
  if (req.method !== 'GET' && req.method !== 'HEAD') init.body = await lerCorpo(req);
  return new Request(url, init);
}

async function responder(res, metodo, resposta, extras) {
  const cabecalhos = { ...extras };
  resposta.headers.forEach((valor, nome) => { if (nome !== 'x-middleware-next') cabecalhos[nome] = valor; });
  res.writeHead(resposta.status, cabecalhos);
  if (metodo === 'HEAD' || !resposta.body) { res.end(); return; }
  res.end(Buffer.from(await resposta.arrayBuffer()));
}

function simples(res, status, texto, extras = {}) {
  res.writeHead(status, { ...extras, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
  res.end(texto);
}

export function criarServidor({ env = process.env, fetch: buscar = globalThis.fetch } = {}) {
  return createServer(async (req, res) => {
    try {
      const protocolo = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      // caminho malformado (ex.: "//") não pode virar erro 500
      let url;
      try { url = new URL(req.url, `${protocolo}://${req.headers.host || 'localhost'}`); }
      catch { simples(res, 400, 'Pedido inválido'); return; }
      let caminho;
      try { caminho = decodeURIComponent(url.pathname); } catch { simples(res, 400, 'Pedido inválido'); return; }
      const extras = cabecalhosDe(caminho);

      if (caminho === '/saude') { simples(res, 200, 'ok'); return; }

      const pedido = await paraRequest(req, url);

      if (passaPeloMiddleware(caminho)) {
        const barreira = middleware(pedido);
        if (barreira.headers.get('x-middleware-next') !== '1') {
          await responder(res, req.method, barreira, extras);
          return;
        }
      }

      if (caminho === '/api/lead') {
        await responder(res, req.method, await tratarLead(pedido, { env, fetch: buscar }), extras);
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { ...extras, allow: 'GET, HEAD' });
        res.end();
        return;
      }

      // /bio → /bio/ (o endereço antigo tem barra e é o que está no Instagram e nos anúncios)
      const pasta = caminho.replace(/^\//, '');
      if (PAGINAS.includes(pasta)) {
        res.writeHead(301, { ...extras, location: '/' + pasta + '/', 'cache-control': 'no-cache' });
        res.end();
        return;
      }

      const arquivo = caminho.endsWith('/') ? caminho + 'index.html' : caminho;
      if (arquivo.includes('..') || !PUBLICOS.test(arquivo)) {
        simples(res, 404, 'Página não encontrada', extras);
        return;
      }

      let corpo;
      try { corpo = await readFile(join(RAIZ, arquivo)); } catch { simples(res, 404, 'Página não encontrada', extras); return; }
      const tipo = extname(arquivo).toLowerCase();
      res.writeHead(200, {
        ...extras,
        'content-type': TIPOS[tipo] || 'application/octet-stream',
        'content-length': corpo.length,
        // HTML sempre revalida; CSS e JS mudam de URL com ?v=; imagens mudam pouco.
        'cache-control': tipo === '.html' ? 'no-cache' : 'public, max-age=604800',
      });
      res.end(req.method === 'HEAD' ? undefined : corpo);
    } catch (erro) {
      if (erro instanceof CorpoGrande) {
        if (!res.headersSent) simples(res, 413, 'Pedido grande demais');
        req.resume();
        return;
      }
      console.error('Erro no servidor:', erro);
      if (!res.headersSent) simples(res, 500, 'Erro interno');
      else res.end();
    }
  });
}

// Executado direto (node server.mjs): sobe na porta do ambiente ou 8080.
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const porta = Number(process.env.PORT || 8080);
  const servidor = criarServidor();
  servidor.listen(porta, '0.0.0.0', () => console.log(`Hana Decor no ar na porta ${porta}`));
  const encerrar = () => servidor.close(() => process.exit(0));
  process.on('SIGTERM', encerrar);
  process.on('SIGINT', encerrar);
}

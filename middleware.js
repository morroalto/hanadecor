/* ═══════════════════════════════════════════════════════════════════
   Atrito contra cópia automatizada — Hana Decor

   Pedido do Matheus (2026-09-11): "ao copiar o site ou salvar o site com
   curl -o e etc eu quero que não passe o código nem faça nada".

   Função Web (Request → Response) SEM dependência, chamada pelo
   server.mjs para os caminhos do `config.matcher`. `seguir()` devolve
   resposta vazia com o cabeçalho x-middleware-next: sinal para o servidor
   seguir para o arquivo estático ou para a API (mesmo contrato do
   next() da Vercel, onde o site rodou até 2026-09-18). Padrão herdado do site da Clínica Jéssica Marques,
   validado em produção em 2026-08-21.

   LIMITE, dito sem rodeios: isto é ATRITO, não proteção. O CSS e o JS
   precisam chegar ao navegador para o site existir — quem abrir o
   DevTools continua lendo os dois, e um `curl` que falsifique User-Agent,
   Accept e Accept-Language de navegador atravessa. O que isto para é a
   cópia preguiçosa: curl e wget crus, `curl -o`, HTTrack, scrapers
   prontos, hotlink do CSS por um clone. Barreira de verdade exige desafio
   de JavaScript na borda (ex.: Cloudflare com proxy e Bot Fight Mode), que é
   configuração de painel.

   Regra de ouro: na dúvida, DEIXA PASSAR. Falso positivo serve a página
   sem estilo para um cliente real — custa mais caro que um scraper.
   ═══════════════════════════════════════════════════════════════════ */

/** Buscadores e prévias de link: precisam do conteúdo real, senão o site
 *  some do Google e o link no WhatsApp vira card vazio. */
const PERMITIDOS =
  /googlebot|google-inspectiontool|storebot-google|mediapartners-google|adsbot-google|google-site-verification|bingbot|adidxbot|duckduckbot|applebot|yandexbot|baiduspider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|pinterest|redditbot|lighthouse|chrome-lighthouse|pagespeed|gtmetrix/i;

/** Ferramentas de linha de comando e bibliotecas de HTTP. */
const FERRAMENTAS =
  /curl|wget|libwww|lwp-|httrack|webcopier|webzip|teleport|offline ?explorer|site-?sucker|scrapy|python-requests|python-urllib|httpx|aiohttp|go-http-client|okhttp|java\/|apache-httpclient|axios|node-fetch|got\/|undici|guzzle|mechanize|winhttp|powershell|invoke-webrequest|postman|insomnia|zgrab|masscan|nikto|sqlmap|wpscan|headlesschrome|phantomjs|selenium|puppeteer|playwright/i;

/** Arquivos que existem no projeto mas nunca devem ser servidos. O server.mjs
 *  só entrega arquivo de uma lista fechada; aqui é a segunda trava. */
const PRIVADOS = /^\/(middleware\.js|server\.mjs|cabecalhos\.json|Dockerfile|api\/.+\.js|docs\/.*|tests\/.*|deploy\/.*|\.gitignore|\.dockerignore)$/;

/** Casca do documento: HTML válido, 200, e nada do conteúdo real. */
const CASCA_HTML = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hana Decor</title></head>
<body><noscript>Este site precisa de um navegador.</noscript></body></html>`;

/** Casca dos assets: arquivo válido e vazio, com o tipo certo. */
const CASCA_ASSET = '/* Hana Decor */\n';

/** Continua para o arquivo estático ou para a função. */
function seguir() {
  return new Response(null, { headers: { 'x-middleware-next': '1' } });
}

/** 200 de propósito: um 403 anuncia a barreira e convida a contorná-la. */
function casca(corpo, tipo, status = 200) {
  return new Response(corpo, {
    status,
    headers: {
      'content-type': tipo,
      'cache-control': 'no-store, must-revalidate',
      vary: 'user-agent, accept, accept-language, sec-fetch-dest, sec-fetch-site',
      'x-robots-tag': 'noindex',
    },
  });
}

/** Navegador de verdade anuncia idioma e pede HTML na navegação. O curl não
 *  faz nem um nem outro — nem quando trocam só o User-Agent. */
function pareceNavegador(req) {
  const aceita = req.headers.get('accept') || '';
  const idioma = req.headers.get('accept-language');
  return Boolean(idioma) && aceita.includes('text/html');
}

export default function middleware(req) {
  const ua = req.headers.get('user-agent') || '';
  const caminho = new URL(req.url).pathname;
  const ferramenta = !ua || FERRAMENTAS.test(ua);

  // ---- Código do servidor: nunca, para ninguém (nem buscador) ----------
  if (PRIVADOS.test(caminho)) {
    return casca(CASCA_HTML, 'text/html; charset=utf-8', 404);
  }

  // ---- API do lead: só o navegador; ferramenta recebe "sucesso" vazio --
  if (caminho.startsWith('/api/')) {
    return ferramenta ? new Response(null, { status: 204 }) : seguir();
  }

  // Buscadores e prévias: passam no documento e nos arquivos públicos.
  if (PERMITIDOS.test(ua)) return seguir();

  // ---- Imagens e arquivos das páginas espelhadas (fontes, PNG, JPG) ----
  // Sem isto o navegador receberia a casca HTML no lugar da imagem (logo sumia na /bio/).
  if (caminho.startsWith('/img/') || (caminho.startsWith('/antigo/') && !/\.(css|js)$/.test(caminho))) {
    return ferramenta ? casca(null, 'application/octet-stream') : seguir();
  }

  // ---- CSS e JS -------------------------------------------------------
  if (/\.(css|js)$/.test(caminho)) {
    const destino = req.headers.get('sec-fetch-dest'); // 'style' | 'script' | 'document'
    const origem = req.headers.get('sec-fetch-site');
    const acessoDireto = destino === 'document'; // barra de endereço / nova aba
    const hotlink = Boolean(destino) && destino !== 'document' && origem === 'cross-site'; // clone apontando para cá

    if (acessoDireto || hotlink || ferramenta) {
      const tipo = caminho.endsWith('.css') ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8';
      return casca(CASCA_ASSET, tipo);
    }
    // Página carregando o arquivo (inclusive Safari antigo, sem Sec-Fetch): passa.
    return seguir();
  }

  // ---- Documento ------------------------------------------------------
  if (ferramenta || !pareceNavegador(req)) {
    return casca(CASCA_HTML, 'text/html; charset=utf-8');
  }
  return seguir();
}

export const config = {
  matcher: [
    '/', '/index.html', '/style.css', '/main.js', '/img/:path*', '/middleware.js', '/cabecalhos.json', '/server.mjs',
    '/bio/:path*', '/seixos/:path*', '/seixos_google/:path*', '/seixos-premium/:path*', '/sobre/:path*',
    '/antigo/:path*',
    '/Dockerfile', '/api/:path*', '/docs/:path*', '/tests/:path*', '/deploy/:path*', '/.gitignore', '/.dockerignore',
  ],
};

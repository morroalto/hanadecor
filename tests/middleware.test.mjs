// Atrito anticópia — spec docs/specs/001-home-mostruario.md (COPY-01 a COPY-08)
// Node puro: node --test tests/middleware.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import middleware, { config } from '../middleware.js';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const NAVEGADOR = {
  'user-agent': CHROME,
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8',
  'sec-fetch-dest': 'document',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-site': 'none',
};

function pedido(caminho, cabecalhos = {}, metodo = 'GET') {
  return new Request('https://hanadecor.com.br' + caminho, { method: metodo, headers: cabecalhos });
}
const segue = (resposta) => resposta.headers.get('x-middleware-next') === '1';

test('COPY-01 ferramentas de linha de comando recebem casca sem o site', async () => {
  const ferramentas = ['curl/8.9.1', 'Wget/1.24.5', 'Mozilla/4.5 (compatible; HTTrack 3.0x; Windows 98)', 'python-requests/2.32.3', 'Go-http-client/2.0', ''];
  for (const ua of ferramentas) {
    const resposta = middleware(pedido('/', { 'user-agent': ua, accept: '*/*' }));
    assert.ok(!segue(resposta), `passou: "${ua}"`);
    assert.equal(resposta.status, 200);
    assert.match(resposta.headers.get('content-type'), /text\/html/);
    const corpo = await resposta.text();
    assert.ok(corpo.length < 600, `casca grande (${corpo.length}) para "${ua}"`);
    for (const proibido of ['style.css', 'main.js', 'Seixos Telados', 'data-produto', 'GTM-']) {
      assert.ok(!corpo.includes(proibido), `casca vazou "${proibido}" para "${ua}"`);
    }
  }
});

test('COPY-02 documento sem Accept text/html ou sem Accept-Language recebe casca', () => {
  const semIdioma = { ...NAVEGADOR }; delete semIdioma['accept-language'];
  const semHtml = { ...NAVEGADOR, accept: '*/*' };
  assert.ok(!segue(middleware(pedido('/', semIdioma))));
  assert.ok(!segue(middleware(pedido('/', semHtml))));
  assert.ok(!segue(middleware(pedido('/index.html', semHtml))));
});

test('COPY-03 navegador de verdade segue para o site', () => {
  assert.ok(segue(middleware(pedido('/', NAVEGADOR))));
  assert.ok(segue(middleware(pedido('/index.html', NAVEGADOR))));
});

test('COPY-04 CSS e JS: barra de endereço, hotlink e ferramenta recebem só comentário; a página carrega', async () => {
  for (const [arquivo, destino, tipo] of [['/style.css', 'style', /text\/css/], ['/main.js', 'script', /javascript/]]) {
    const direto = middleware(pedido(arquivo, NAVEGADOR));
    assert.ok(!segue(direto), `${arquivo} aberto na barra passou`);
    assert.match(direto.headers.get('content-type'), tipo);
    const corpo = await direto.text();
    assert.ok(corpo.length < 120 && !/[{};]\s*\S/.test(corpo.replace(/\/\*[\s\S]*?\*\//g, '')), `${arquivo} devolveu código`);

    const hotlink = middleware(pedido(arquivo, { ...NAVEGADOR, 'sec-fetch-dest': destino, 'sec-fetch-site': 'cross-site', accept: '*/*' }));
    assert.ok(!segue(hotlink), `${arquivo} hotlink passou`);

    const curl = middleware(pedido(arquivo, { 'user-agent': 'curl/8.9.1', accept: '*/*' }));
    assert.ok(!segue(curl), `${arquivo} via curl passou`);

    const pagina = middleware(pedido(arquivo, { ...NAVEGADOR, 'sec-fetch-dest': destino, 'sec-fetch-mode': 'no-cors', 'sec-fetch-site': 'same-origin', accept: '*/*' }));
    assert.ok(segue(pagina), `${arquivo} carregado pela página foi barrado`);
  }
});

test('COPY-05 buscadores e prévias de link seguem', () => {
  const bots = [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'WhatsApp/2.23.20.0',
    'Twitterbot/1.0',
    'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
    'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36 Chrome-Lighthouse',
  ];
  for (const ua of bots) {
    assert.ok(segue(middleware(pedido('/', { 'user-agent': ua, accept: '*/*' }))), `barrou: ${ua}`);
    assert.ok(segue(middleware(pedido('/img/og-image.jpg', { 'user-agent': ua, accept: '*/*' }))), `barrou imagem: ${ua}`);
  }
});

test('COPY-06 imagens: ferramenta recebe vazio; navegador segue', async () => {
  const curl = middleware(pedido('/img/amostras/seixo-ambar.webp', { 'user-agent': 'curl/8.9.1', accept: '*/*' }));
  assert.ok(!segue(curl));
  assert.equal((await curl.arrayBuffer()).byteLength, 0);
  assert.ok(segue(middleware(pedido('/img/amostras/seixo-ambar.webp', { ...NAVEGADOR, 'sec-fetch-dest': 'image', 'sec-fetch-site': 'same-origin', accept: 'image/avif,image/webp,*/*' }))));
  assert.ok(segue(middleware(pedido('/img/amostras/seixo-ambar.webp', NAVEGADOR))), 'abrir a imagem numa aba deve funcionar');
});

test('COPY-09 arquivos das páginas espelhadas passam para o navegador e não viram HTML', () => {
  for (const caminho of ['/antigo/conteudo/uploads/2025/04/LOGO-1.png', '/antigo/conteudo/plugins/x/fonte.woff2']) {
    const resposta = middleware(pedido(caminho, { ...NAVEGADOR, accept: 'image/avif,image/webp,*/*', 'sec-fetch-dest': 'image', 'sec-fetch-site': 'same-origin' }));
    assert.ok(segue(resposta), caminho + ' foi barrado para o navegador');
  }
  assert.ok(segue(middleware(pedido('/antigo/conteudo/plugins/x/estilo.css', { ...NAVEGADOR, accept: 'text/css,*/*', 'sec-fetch-dest': 'style', 'sec-fetch-site': 'same-origin' }))));
});

test('COPY-07 código do middleware, do servidor, dos cabeçalhos e da API nunca é servido', async () => {
  for (const caminho of ['/middleware.js', '/cabecalhos.json', '/server.mjs', '/Dockerfile', '/api/lead.js', '/docs/produto/PRD.md', '/tests/api-lead.test.mjs', '/deploy/vps/docker-compose.yml', '/.gitignore', '/.dockerignore']) {
    for (const cabecalhos of [NAVEGADOR, { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)', accept: '*/*' }, { 'user-agent': 'curl/8.9.1' }]) {
      const resposta = middleware(pedido(caminho, cabecalhos));
      assert.ok(!segue(resposta), `${caminho} passou`);
      const corpo = await resposta.text();
      assert.ok(!/export|matcher|headers|HANA_CRM_TOKEN|fetch\(/.test(corpo), `${caminho} vazou código`);
    }
  }
});

test('COPY-08 POST /api/lead do navegador segue; de ferramenta é barrado', () => {
  const doNavegador = { 'user-agent': CHROME, accept: '*/*', 'accept-language': 'pt-BR', 'content-type': 'application/json', origin: 'https://hanadecor.com.br', 'sec-fetch-dest': 'empty', 'sec-fetch-mode': 'cors', 'sec-fetch-site': 'same-origin' };
  assert.ok(segue(middleware(pedido('/api/lead', doNavegador, 'POST'))));
  assert.ok(!segue(middleware(pedido('/api/lead', { 'user-agent': 'curl/8.9.1', 'content-type': 'application/json' }, 'POST'))));
  assert.ok(!segue(middleware(pedido('/api/lead', { 'user-agent': 'python-requests/2.32.3' }, 'POST'))));
});

test('COPY-00 o matcher cobre documento, assets, imagens, fontes do servidor e API', () => {
  const matcher = [].concat(config.matcher);
  for (const caminho of ['/', '/index.html', '/style.css', '/main.js', '/img/:path*', '/middleware.js', '/cabecalhos.json', '/server.mjs', '/Dockerfile', '/api/:path*', '/docs/:path*', '/tests/:path*', '/deploy/:path*', '/.gitignore', '/.dockerignore']) {
    assert.ok(matcher.includes(caminho), 'matcher sem ' + caminho);
  }
});

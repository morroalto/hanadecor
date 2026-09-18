// Servidor da VPS — spec docs/specs/002-deploy-vps.md
// Node puro: node --test tests/servidor.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { criarServidor } from '../server.mjs';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const NAVEGADOR = {
  'user-agent': CHROME,
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'pt-BR,pt;q=0.9',
  'sec-fetch-dest': 'document',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-site': 'none',
};

let servidor;
let base;
const repassados = [];

before(async () => {
  const buscaFalsa = async (url, init) => { repassados.push({ url, corpo: JSON.parse(init.body) }); return new Response(null, { status: 200 }); };
  servidor = criarServidor({ env: {}, fetch: buscaFalsa });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
});

after(() => new Promise((ok) => servidor.close(ok)));

const pedir = (caminho, cabecalhos = {}, init = {}) => fetch(base + caminho, { headers: cabecalhos, redirect: 'manual', ...init });

test('SRV-01 navegador recebe a home completa com os cabeçalhos de segurança', async () => {
  const r = await pedir('/', NAVEGADOR);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/html/);
  const corpo = await r.text();
  assert.match(corpo, /Seixos Telados/);
  assert.match(r.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
  assert.match(r.headers.get('strict-transport-security') || '', /max-age=\d+/);
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('cache-control'), 'no-cache');
});

test('SRV-02 curl recebe casca em /, /style.css e /main.js', async () => {
  for (const caminho of ['/', '/index.html', '/style.css', '/main.js']) {
    const r = await pedir(caminho, { 'user-agent': 'curl/8.9.1', accept: '*/*' });
    const corpo = await r.text();
    assert.ok(!/Seixos Telados|--taupe|querySelector/.test(corpo), `${caminho} vazou conteúdo para o curl`);
  }
});

test('SRV-03 página carregando CSS e JS recebe o arquivo real', async () => {
  const css = await pedir('/style.css?v=10', { ...NAVEGADOR, accept: 'text/css,*/*;q=0.1', 'sec-fetch-dest': 'style', 'sec-fetch-mode': 'no-cors', 'sec-fetch-site': 'same-origin' });
  assert.equal(css.status, 200);
  assert.match(css.headers.get('content-type'), /text\/css/);
  assert.match(await css.text(), /--taupe/);
  const js = await pedir('/main.js?v=10', { ...NAVEGADOR, accept: '*/*', 'sec-fetch-dest': 'script', 'sec-fetch-mode': 'no-cors', 'sec-fetch-site': 'same-origin' });
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type'), /javascript/);
  assert.match(await js.text(), /querySelector/);
});

test('SRV-04 arquivos privados e ../ dão 404 sem vazar conteúdo', async () => {
  const privados = [
    '/server.mjs', '/cabecalhos.json', '/Dockerfile', '/.dockerignore', '/middleware.js', '/api/lead.js',
    '/docs/specs/002-deploy-vps.md', '/tests/servidor.test.mjs', '/deploy/vps/docker-compose.yml',
    '/.git/config', '/.gitignore', '/img/../server.mjs', '/%2e%2e/server.mjs', '/img/%2e%2e/%2e%2e/etc/passwd',
  ];
  for (const caminho of privados) {
    for (const cabecalhos of [NAVEGADOR, { 'user-agent': 'curl/8.9.1' }, { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)', accept: '*/*' }]) {
      const r = await pedir(caminho, cabecalhos);
      const corpo = await r.text();
      assert.ok(r.status === 404 || r.status === 400, `${caminho} respondeu ${r.status}`);
      assert.ok(!/import |export |createServer|HANA_CRM_TOKEN|FROM node|\[core\]/.test(corpo), `${caminho} vazou conteúdo`);
    }
  }
});

test('SRV-05 POST /api/lead do navegador chega ao repasse; de curl não', async () => {
  const antes = repassados.length;
  const corpo = JSON.stringify({ nome: 'Maria Souza', telefone: '(11) 99999-8888', site: '' });
  const navegador = await pedir('/api/lead', {
    'user-agent': CHROME, accept: '*/*', 'accept-language': 'pt-BR', 'content-type': 'application/json',
    origin: base, 'sec-fetch-dest': 'empty', 'sec-fetch-mode': 'cors', 'sec-fetch-site': 'same-origin',
  }, { method: 'POST', body: corpo });
  assert.equal(navegador.status, 204);
  assert.equal(repassados.length - antes, 1, 'lead não foi repassado à planilha (sem token, só planilha)');
  assert.equal(repassados.at(-1).corpo.telefone, 'p:+5511999998888');

  const curl = await pedir('/api/lead', { 'user-agent': 'curl/8.9.1', 'content-type': 'application/json' }, { method: 'POST', body: corpo });
  assert.equal(curl.status, 204);
  assert.equal(repassados.length - antes, 1, 'lead do curl foi repassado');
});

test('SRV-06 robots.txt, sitemap.xml e /saude respondem para qualquer cliente', async () => {
  for (const [caminho, padrao] of [['/robots.txt', /Sitemap:/i], ['/sitemap.xml', /<urlset/], ['/saude', /ok/]]) {
    const r = await pedir(caminho, { 'user-agent': 'curl/8.9.1' });
    assert.equal(r.status, 200, caminho);
    assert.match(await r.text(), padrao, caminho);
  }
});

test('SRV-07 imagem com CORP, tipo e cache; HEAD funciona; POST / dá 405; corpo grande dá 413', async () => {
  const img = await pedir('/img/marca/favicon-32.png', { ...NAVEGADOR, accept: 'image/*', 'sec-fetch-dest': 'image', 'sec-fetch-site': 'same-origin' });
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.equal(img.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.match(img.headers.get('cache-control'), /max-age=604800/);
  assert.ok((await img.arrayBuffer()).byteLength > 0);

  const head = await pedir('/', NAVEGADOR, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');

  const post = await pedir('/', NAVEGADOR, { method: 'POST', body: 'x' });
  assert.equal(post.status, 405);

  const grande = await pedir('/api/lead', { 'user-agent': CHROME, origin: base, 'content-type': 'application/json' }, { method: 'POST', body: 'x'.repeat(9000) });
  assert.equal(grande.status, 413);
});

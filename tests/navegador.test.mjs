// Testes de comportamento no navegador — spec docs/specs/001-home-mostruario.md
// Precisa do Playwright, que NÃO entra no site (Trilha B, sem package.json):
//   $env:PLAYWRIGHT_PATH = "C:/Users/Matheus Corte/Desktop/BraiaLab/node_modules/playwright"
//   node --test tests/navegador.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

let playwright = null;
try {
  playwright = require(process.env.PLAYWRIGHT_PATH || 'playwright');
} catch {
  playwright = null;
}
const pular = playwright ? false : 'Playwright indisponível — defina PLAYWRIGHT_PATH';

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain',
};

let servidor;
let base;
let navegador;
// POSTs que chegaram em /api/lead (a função real é testada em tests/api-lead.test.mjs)
const leadsLocais = [];

// Os mesmos cabeçalhos de segurança do servidor (cabecalhos.json), para a página ser testada sob a CSP real
async function cabecalhosDoDeploy(caminho) {
  try {
    const config = JSON.parse(await readFile(join(RAIZ, 'cabecalhos.json'), 'utf8'));
    const saida = {};
    for (const regra of config.headers || []) {
      if (new RegExp('^' + regra.source + '$').test(caminho)) {
        for (const h of regra.headers) saida[h.key] = h.value;
      }
    }
    return saida;
  } catch {
    return {};
  }
}

before(async () => {
  if (pular) return;
  servidor = createServer(async (req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const extras = await cabecalhosDoDeploy(caminho);
    if (req.method === 'POST' && caminho === '/api/lead') {
      let corpo = '';
      for await (const pedaco of req) corpo += pedaco;
      leadsLocais.push({ corpo, cabecalhos: req.headers });
      res.writeHead(204, extras).end();
      return;
    }
    const alvo = normalize(join(RAIZ, caminho.endsWith('/') ? caminho + 'index.html' : caminho));
    if (!alvo.startsWith(RAIZ)) { res.writeHead(403).end(); return; }
    try {
      const corpo = await readFile(alvo);
      res.writeHead(200, { ...extras, 'content-type': TIPOS[extname(alvo)] || 'application/octet-stream' }).end(corpo);
    } catch {
      res.writeHead(404).end('404');
    }
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
  navegador = await playwright.chromium.launch();
});

after(async () => {
  if (navegador) await navegador.close();
  if (servidor) servidor.close();
});

// Rede externa isolada: fontes e GTM respondem vazio; os dois webhooks são gravados.
async function novaPagina(opcoes = {}) {
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, locale: 'pt-BR', ...opcoes });
  const posts = [];
  await contexto.route(/^https?:\/\/(?!127\.0\.0\.1)/, async (route) => {
    const req = route.request();
    if (req.method() === 'POST') posts.push({ url: req.url(), corpo: req.postData() });
    const tipo = /\.css|fonts\.googleapis/.test(req.url()) ? 'text/css' : 'text/javascript';
    await route.fulfill({ status: 200, contentType: tipo, body: '' });
  });
  await contexto.addInitScript(() => {
    window.__abertos = [];
    window.__recursos = [];
    window.__alertas = [];
    window.__csp = [];
    window.open = (url, alvo, recursos) => { window.__abertos.push(url); window.__recursos.push(String(recursos || '')); return null; };
    window.alert = (m) => { window.__alertas.push(m); };
    document.addEventListener('securitypolicyviolation', (e) => { window.__csp.push(e.violatedDirective + ' → ' + e.blockedURI); });
  });
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on('pageerror', (e) => erros.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  return { contexto, pagina, posts, erros };
}

test('LEAD-01 simulador abre por data-simulador, foca o Nome e ESC devolve o foco', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const gatilho = pagina.locator('[data-simulador]').first();
  await gatilho.click();
  await pagina.waitForFunction(() => document.querySelector('#simulador')?.open === true);
  assert.equal(await pagina.evaluate(() => document.activeElement?.id), 'sim-nome');
  await pagina.keyboard.press('Escape');
  await pagina.waitForFunction(() => document.querySelector('#simulador')?.open === false);
  assert.equal(await pagina.evaluate(() => document.activeElement?.hasAttribute('data-simulador')), true);
  await contexto.close();
});

test('LEAD-02 máscara do telefone', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  await pagina.locator('[data-simulador]').first().click();
  await pagina.locator('#sim-telefone').pressSequentially('11999998888');
  assert.equal(await pagina.inputValue('#sim-telefone'), '(11) 99999-8888');
  await contexto.close();
});

test('LEAD-03 validação em aria-live, sem alert()', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  await pagina.locator('[data-simulador]').first().click();
  await pagina.locator('#simulador [type="submit"]').click();
  const status = pagina.locator('#simulador [aria-live]');
  assert.equal((await status.textContent()).trim(), 'Preencha nome e telefone');
  await pagina.fill('#sim-nome', 'Maria');
  await pagina.locator('#sim-telefone').pressSequentially('1199');
  await pagina.locator('#simulador [type="submit"]').click();
  assert.equal((await status.textContent()).trim(), 'Telefone inválido. Use o formato (00) 00000-0000');
  assert.deepEqual(await pagina.evaluate(() => window.__alertas), []);
  assert.deepEqual(await pagina.evaluate(() => window.__abertos), []);
  await contexto.close();
});

test('LEAD-04 envio válido abre o WhatsApp, manda o lead para /api/lead (sem token) e faz o dataLayer.push', { skip: pular }, async () => {
  const { contexto, pagina, posts } = await novaPagina();
  const inicio = leadsLocais.length;
  await pagina.goto(base + '/');
  await pagina.locator('[data-simulador]').first().click();
  await pagina.fill('#sim-nome', 'Maria Souza');
  await pagina.locator('#sim-telefone').pressSequentially('11999998888');
  await pagina.locator('#simulador [type="submit"]').click();
  await pagina.waitForFunction(() => document.querySelector('#simulador')?.open === false);

  const abertos = await pagina.evaluate(() => window.__abertos);
  assert.equal(abertos.length, 1);
  const url = new URL(abertos[0]);
  assert.equal(url.origin + url.pathname, 'https://wa.me/5511992005040');
  assert.equal(url.searchParams.get('text'),
    'Olá! Desejo receber mais informações sobre seixos e conhecer as opções disponíveis.\n\nNome: Maria Souza\nWhatsApp: (11) 99999-8888');

  await pagina.waitForTimeout(400);
  const novos = leadsLocais.slice(inicio);
  assert.equal(novos.length, 1, 'POST para /api/lead não saiu (ou saiu duplicado)');
  const lead = JSON.parse(novos[0].corpo);
  assert.equal(lead.nome, 'Maria Souza');
  assert.equal(lead.telefone, '(11) 99999-8888');
  assert.equal(lead.site, '');
  assert.ok(!('token' in lead), 'o navegador mandou token');
  assert.ok('tempo_pagina' in lead && 'ga_client_id' in lead && 'page_url' in lead);
  assert.deepEqual(posts.filter((p) => /script\.google\.com|workers\.dev/.test(p.url)), [], 'o navegador ainda chama os webhooks direto');

  const evento = await pagina.evaluate(() => (window.dataLayer || []).find((e) => e.event === 'lead_whatsapp'));
  assert.ok(evento, 'dataLayer sem lead_whatsapp');
  assert.equal(evento.origem, 'popup_formulario');
  assert.equal(evento.gtm_origem, 'LP - institucional');
  await contexto.close();
});

test('LEAD-05 utm_source da URL chega ao /api/lead e fica em cookie', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  const inicio = leadsLocais.length;
  await pagina.goto(base + '/?utm_source=instagram&utm_campaign=seixos');
  await pagina.locator('[data-simulador]').first().click();
  await pagina.fill('#sim-nome', 'João');
  await pagina.locator('#sim-telefone').pressSequentially('21988887777');
  await pagina.locator('#simulador [type="submit"]').click();
  await pagina.waitForTimeout(400);
  const novos = leadsLocais.slice(inicio);
  assert.equal(novos.length, 1);
  const dados = JSON.parse(novos[0].corpo);
  assert.equal(dados.utm_source, 'instagram');
  assert.equal(dados.utm_campaign, 'seixos');
  const cookies = await contexto.cookies(base);
  assert.ok(cookies.some((c) => c.name === 'utm_source' && c.value === 'instagram'), 'cookie utm_source ausente');
  await contexto.close();
});

test('SEG-02 sob os cabeçalhos do cabecalhos.json a página carrega sem violação de CSP e o simulador funciona', { skip: pular }, async () => {
  const { contexto, pagina, erros } = await novaPagina();
  const inicio = leadsLocais.length;
  const resposta = await pagina.goto(base + '/');
  assert.match(resposta.headers()['content-security-policy'] || '', /default-src 'self'/, 'servidor de teste sem a CSP do deploy');
  const altura = await pagina.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < altura; y += 700) { await pagina.evaluate((v) => window.scrollTo(0, v), y); await pagina.waitForTimeout(40); }
  await pagina.locator('.specimen button').first().click();
  await pagina.waitForFunction(() => document.querySelector('#produto-modal')?.open === true);
  await pagina.keyboard.press('Escape');
  await pagina.locator('[data-simulador]').first().click();
  await pagina.fill('#sim-nome', 'Teste CSP');
  await pagina.locator('#sim-telefone').pressSequentially('11988887777');
  await pagina.locator('#simulador [type="submit"]').click();
  await pagina.waitForTimeout(400);
  assert.deepEqual(await pagina.evaluate(() => window.__csp), [], 'violação de CSP');
  assert.equal(leadsLocais.length - inicio, 1, 'CSP bloqueou o envio do lead');
  assert.deepEqual(erros.filter((e) => /Content Security Policy|Refused to/i.test(e)), []);
  await contexto.close();
});

test('SEG-03 o WhatsApp abre com noopener', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  await pagina.locator('[data-simulador]').first().click();
  await pagina.fill('#sim-nome', 'Ana');
  await pagina.locator('#sim-telefone').pressSequentially('11977776666');
  await pagina.locator('#simulador [type="submit"]').click();
  await pagina.waitForTimeout(200);
  const recursos = await pagina.evaluate(() => window.__recursos);
  assert.equal(recursos.length, 1);
  assert.match(recursos[0], /noopener/);
  await contexto.close();
});

test('SEG-04 campo-armadilha preenchido: nenhum POST e nenhum WhatsApp aberto', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  const inicio = leadsLocais.length;
  await pagina.goto(base + '/');
  await pagina.locator('[data-simulador]').first().click();
  await pagina.fill('#sim-nome', 'Robô');
  await pagina.locator('#sim-telefone').pressSequentially('11966665555');
  await pagina.evaluate(() => { document.querySelector('#simulador input[name="site"]').value = 'https://spam.exemplo'; });
  await pagina.locator('#simulador [type="submit"]').click();
  await pagina.waitForTimeout(400);
  assert.deepEqual(await pagina.evaluate(() => window.__abertos), []);
  assert.equal(leadsLocais.length - inicio, 0, 'lead de robô foi enviado');
  const armadilha = await pagina.evaluate(() => {
    const campo = document.querySelector('#simulador input[name="site"]');
    const r = campo.getBoundingClientRect();
    return { tabindex: campo.tabIndex, visivel: r.width > 1 && r.height > 1 && getComputedStyle(campo).visibility !== 'hidden', ocultoLeitor: !!campo.closest('[aria-hidden="true"]') };
  });
  assert.equal(armadilha.tabindex, -1);
  assert.equal(armadilha.visivel, false, 'campo-armadilha visível');
  assert.equal(armadilha.ocultoLeitor, true, 'campo-armadilha exposto ao leitor de tela');
  await contexto.close();
});

test('PROD-01 três linhas de produto visíveis e nenhuma seta de trocar foto nas faixas', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const alturas = await pagina.locator('.product').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  assert.equal(alturas.length, 3);
  assert.ok(alturas.every((h) => h > 200), 'alturas: ' + alturas.join(', '));
  const setas = pagina.locator('.strip-nav, [aria-label="Próximas fotos"], [aria-label="Fotos anteriores"]');
  assert.equal(await setas.count(), 0, 'ainda há setas nas faixas');
  await contexto.close();
});

test('HERO-01 hero com foto de fundo cobrindo a seção e texto centralizado', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const medida = await pagina.evaluate(() => {
    const hero = document.querySelector('.hero');
    const foto = hero.querySelector('.hero-bg img');
    const conteudo = hero.querySelector('.hero-content');
    const rh = hero.getBoundingClientRect();
    const rf = foto.getBoundingClientRect();
    const rc = conteudo.getBoundingClientRect();
    return {
      coberto: rf.width >= rh.width - 1 && rf.height >= rh.height - 1,
      alinhamento: getComputedStyle(conteudo).textAlign,
      centroConteudo: Math.round(rc.left + rc.width / 2),
      centroHero: Math.round(rh.left + rh.width / 2),
      alturaHero: rh.height,
    };
  });
  assert.ok(medida.coberto, 'a foto não cobre o hero');
  assert.equal(medida.alinhamento, 'center');
  assert.ok(Math.abs(medida.centroConteudo - medida.centroHero) <= 2, `conteúdo fora do centro: ${medida.centroConteudo} vs ${medida.centroHero}`);
  assert.ok(medida.alturaHero >= 600, `hero baixo: ${medida.alturaHero}`);
  await contexto.close();
});

test('FAB-01 botão fixo redondo, só com o logo do WhatsApp, abre o simulador', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const fab = pagina.locator('.fab');
  const info = await fab.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const visivel = [...el.childNodes].filter((n) => n.nodeType === 3 ? n.textContent.trim() : !n.classList?.contains('sr-only') && n.textContent.trim());
    const logo = el.querySelector('img[src*="whatsapp"]');
    return { w: r.width, h: r.height, raio: getComputedStyle(el).borderRadius, posicao: getComputedStyle(el).position, textoVisivel: visivel.length, logo: !!logo && logo.naturalWidth > 0 };
  });
  assert.equal(info.posicao, 'fixed');
  assert.ok(Math.abs(info.w - info.h) < 1, `não é redondo: ${info.w}x${info.h}`);
  assert.ok(info.logo, 'sem o logo oficial carregado');
  assert.equal(info.textoVisivel, 0, 'botão com texto visível');
  await fab.click();
  await pagina.waitForFunction(() => document.querySelector('#simulador')?.open === true);
  await contexto.close();
});

test('PROD-02 sem JS as três galerias ficam visíveis', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina({ javaScriptEnabled: false });
  await pagina.goto(base + '/');
  const alturas = await pagina.locator('.product').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  assert.equal(alturas.length, 3);
  assert.ok(alturas.every((h) => h > 200), 'alturas: ' + alturas.join(', '));
  await contexto.close();
});

test('FORM-01 botões em pílula e fotos/painéis/campos arredondados', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const raios = await pagina.evaluate(() => {
    const px = (sel) => { const el = document.querySelector(sel); return el ? parseFloat(getComputedStyle(el).borderTopLeftRadius) : -1; };
    return {
      botao: px('.btn'), amostra: px('.specimen button'), faixa: px('.strip-item button'),
      foto: px('.about-photo'), formulario: px('.contact-form'), campo: px('.field input'),
    };
  });
  assert.ok(raios.botao >= 100, 'botão não é pílula: ' + raios.botao);
  for (const [nome, valor] of Object.entries(raios)) {
    assert.ok(valor >= 12, `${nome} sem canto arredondado (${valor}px)`);
  }
  await contexto.close();
});

test('MODAL-01 clique no seixo abre modal com foto de uso, informações e orçamento', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const seixo = pagina.locator('.specimen button').first();
  await seixo.scrollIntoViewIfNeeded();
  const nome = (await pagina.locator('.specimen p').first().textContent()).trim();
  await seixo.click();
  await pagina.waitForFunction(() => document.querySelector('#produto-modal')?.open === true);
  const modal = pagina.locator('#produto-modal');
  assert.match((await modal.locator('h2').textContent()), new RegExp(nome, 'i'));
  const fotos = await modal.locator('img').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
  assert.ok(fotos.some((s) => /img\/usos\//.test(s)), 'sem foto de caso de uso: ' + fotos.join(', '));
  assert.ok((await modal.locator('dl dd').count()) >= 3, 'poucas informações');
  assert.equal(await modal.locator('[data-simulador]').count(), 1, 'sem botão de orçamento');
  await pagina.keyboard.press('Escape');
  await pagina.waitForFunction(() => document.querySelector('#produto-modal')?.open === false);
  assert.equal(await pagina.evaluate(() => document.activeElement?.closest('.specimen') !== null), true, 'foco não voltou ao seixo');
  await contexto.close();
});

test('MODAL-02 clique na cuba abre modal com fotos da peça, informações e cotação', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const cuba = pagina.locator('.product').nth(1).locator('.strip-item button').first();
  await cuba.scrollIntoViewIfNeeded();
  await cuba.click();
  await pagina.waitForFunction(() => document.querySelector('#produto-modal')?.open === true);
  const modal = pagina.locator('#produto-modal');
  assert.ok((await modal.locator('h2').textContent()).trim().length > 3);
  assert.ok((await modal.locator('.pm-thumbs img').count()) >= 2, 'menos de 2 fotos da peça');
  assert.ok((await modal.locator('dl dd').count()) >= 2, 'poucas informações');
  const link = await modal.locator('a[href*="wa.me"]').getAttribute('href');
  assert.match(decodeURIComponent(link), /cubas da Hana Decor/);
  await pagina.keyboard.press('Escape');
  await pagina.waitForFunction(() => document.querySelector('#produto-modal')?.open === false);
  await contexto.close();
});

test('UX-01 fotos clicáveis com cursor de clique, selo visível e rótulo da ação', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const alvos = [
    { nome: 'seixo', sel: '.specimen button', rotulo: 'Ver detalhes' },
    { nome: 'cuba', sel: '.product:nth-of-type(2) .strip-item button', rotulo: 'Ver detalhes' },
    { nome: 'hijau-hitam', sel: '.product:nth-of-type(3) .strip-item button', rotulo: 'Ampliar' },
  ];
  for (const alvo of alvos) {
    const botao = pagina.locator(alvo.sel).first();
    await botao.scrollIntoViewIfNeeded();
    await pagina.mouse.move(0, 0);
    await pagina.waitForTimeout(500);
    const antes = await botao.evaluate((el) => {
      const selo = el.querySelector('.tile-hint');
      const r = selo ? selo.getBoundingClientRect() : { width: 0, height: 0 };
      return {
        cursor: getComputedStyle(el).cursor,
        selo: !!selo,
        opacidade: selo ? getComputedStyle(selo).opacity : '0',
        tamanho: Math.min(r.width, r.height),
        nomeAcessivel: el.getAttribute('aria-label') || '',
      };
    });
    assert.equal(antes.cursor, 'pointer', `${alvo.nome}: cursor ${antes.cursor}`);
    assert.ok(antes.selo, `${alvo.nome}: sem selo indicativo`);
    assert.equal(antes.opacidade, '1', `${alvo.nome}: selo invisível sem hover`);
    assert.ok(antes.tamanho >= 24, `${alvo.nome}: selo pequeno demais (${antes.tamanho}px)`);
    assert.match(antes.nomeAcessivel, new RegExp(alvo.rotulo), `${alvo.nome}: nome acessível sem a ação`);
    await botao.hover();
    await pagina.waitForTimeout(600);
    const depois = await botao.evaluate((el) => {
      const texto = el.querySelector('.tile-hint-text');
      return texto ? { conteudo: texto.textContent.trim(), opacidade: getComputedStyle(texto).opacity, largura: texto.getBoundingClientRect().width } : null;
    });
    assert.ok(depois, `${alvo.nome}: selo sem rótulo`);
    assert.equal(depois.conteudo, alvo.rotulo);
    assert.equal(depois.opacidade, '1', `${alvo.nome}: rótulo não aparece no hover`);
    assert.ok(depois.largura > 20, `${alvo.nome}: rótulo sem largura no hover (${depois.largura}px)`);
  }
  await contexto.close();
});

test('SCROLL-01 barra de rolagem customizada na página e herdada pelo modal', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const barra = await pagina.evaluate(() => {
    const html = getComputedStyle(document.documentElement);
    const modal = getComputedStyle(document.querySelector('#produto-modal'));
    return { cor: html.scrollbarColor, largura: html.scrollbarWidth, corModal: modal.scrollbarColor };
  });
  assert.notEqual(barra.cor, 'auto', 'página sem scrollbar-color');
  assert.match(barra.cor, /rgb\(175, 152, 136\)/, 'polegar não é o taupe da marca: ' + barra.cor);
  assert.equal(barra.largura, 'thin');
  assert.equal(barra.corModal, barra.cor, 'modal não herdou a barra');
  await contexto.close();
});

test('PROD-03 foto da galeria abre ampliada e ESC fecha', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const foto = pagina.locator('.product').nth(2).locator('[data-full]').first();
  await foto.scrollIntoViewIfNeeded();
  await foto.click();
  await pagina.waitForFunction(() => document.querySelector('#lightbox')?.open === true);
  const src = await pagina.locator('#lightbox img').getAttribute('src');
  assert.match(src, /img\/.+\.(webp|jpg)$/);
  await pagina.keyboard.press('Escape');
  await pagina.waitForFunction(() => document.querySelector('#lightbox')?.open === false);
  await contexto.close();
});

test('NAV-01 menu mobile abre e fecha com aria-expanded e ESC', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina({ viewport: { width: 390, height: 844 } });
  await pagina.goto(base + '/');
  const botao = pagina.locator('.menu-toggle');
  assert.ok(await botao.isVisible());
  await botao.click();
  assert.equal(await botao.getAttribute('aria-expanded'), 'true');
  await pagina.keyboard.press('Escape');
  assert.equal(await botao.getAttribute('aria-expanded'), 'false');
  await contexto.close();
});

test('RESP-01 sem rolagem horizontal de 360 a 1920 px', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  const estouros = [];
  for (const largura of [360, 390, 768, 1024, 1440, 1920]) {
    await pagina.setViewportSize({ width: largura, height: 900 });
    await pagina.goto(base + '/');
    const medida = await pagina.evaluate(() => ({ scroll: document.documentElement.scrollWidth, cliente: document.documentElement.clientWidth }));
    if (medida.scroll > medida.cliente) estouros.push(`${largura}px: ${medida.scroll} > ${medida.cliente}`);
  }
  assert.deepEqual(estouros, []);
  await contexto.close();
});

test('A11Y-01 com prefers-reduced-motion nenhum bloco animado fica invisível', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina({ reducedMotion: 'reduce' });
  await pagina.goto(base + '/');
  const invisiveis = await pagina.evaluate(() => [...document.querySelectorAll('[data-anim]')]
    .filter((el) => {
      const s = getComputedStyle(el);
      return s.opacity !== '1' || (s.clipPath !== 'none' && !/inset\(0(px)?( 0(px)?)*\)/.test(s.clipPath));
    })
    .map((el) => el.className));
  assert.deepEqual(invisiveis, []);
  await contexto.close();
});

test('CON-01 nenhum erro de console ao carregar e rolar', { skip: pular }, async () => {
  const { contexto, pagina, erros } = await novaPagina();
  await pagina.goto(base + '/');
  const altura = await pagina.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < altura; y += 600) {
    await pagina.evaluate((v) => window.scrollTo(0, v), y);
    await pagina.waitForTimeout(60);
  }
  await pagina.waitForTimeout(400);
  assert.deepEqual(erros, []);
  await contexto.close();
});

// ---- R19: carrossel automático e lento em Cubas (produto 2) e Hijau & Hitam (produto 3) ----
async function posicao(trilho) { return trilho.evaluate((el) => el.scrollLeft); }

test('CAR-01 faixas de Cubas e Hijau & Hitam andam sozinhas, devagar', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  for (const n of [1, 2]) {
    const trilho = pagina.locator('.product').nth(n).locator('.strip-track');
    await trilho.scrollIntoViewIfNeeded();
    await pagina.mouse.move(5, 5);
    await pagina.waitForTimeout(500);
    const a = await posicao(trilho);
    await pagina.waitForTimeout(2000);
    const velocidade = ((await posicao(trilho)) - a) / 2;
    assert.ok(velocidade >= 10 && velocidade <= 80, `faixa ${n}: ${velocidade.toFixed(1)} px/s`);
  }
  await contexto.close();
});

test('CAR-02 carrossel continua andando com o mouse parado em cima', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const trilho = pagina.locator('.product').nth(1).locator('.strip-track');
  await trilho.scrollIntoViewIfNeeded();
  await trilho.hover();
  await pagina.waitForTimeout(400);
  const a = await posicao(trilho);
  await pagina.waitForTimeout(1500);
  assert.ok((await posicao(trilho)) - a >= 15, 'parou com o mouse em cima');
  await contexto.close();
});

test('CAR-03 com "reduzir movimento" a faixa fica parada e sem cópias', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina({ reducedMotion: 'reduce' });
  await pagina.goto(base + '/');
  for (const [n, total] of [[1, 8], [2, 5]]) {
    const produto = pagina.locator('.product').nth(n);
    const trilho = produto.locator('.strip-track');
    await trilho.scrollIntoViewIfNeeded();
    await pagina.mouse.move(5, 5);
    const a = await posicao(trilho);
    await pagina.waitForTimeout(1500);
    assert.equal(await posicao(trilho), a, `faixa ${n} andou com reduzir movimento`);
    assert.equal(await produto.locator('.strip-item').count(), total, `faixa ${n} ganhou cópias`);
  }
  await contexto.close();
});

test('CAR-04 cópias do loop fora do leitor de tela e do Tab; clique na cópia abre o modal', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const copias = pagina.locator('.product').nth(1).locator('.strip-item[aria-hidden="true"]');
  assert.ok((await copias.count()) >= 8, 'loop sem cópias');
  const tabindex = await copias.locator('button').evaluateAll((els) => els.map((b) => b.getAttribute('tabindex')));
  assert.ok(tabindex.every((t) => t === '-1'), 'cópia focável: ' + tabindex.join(','));
  await copias.first().locator('button').click();
  await pagina.waitForTimeout(400);
  assert.equal(await pagina.locator('#produto-modal').evaluate((d) => d.open), true, 'modal não abriu pela cópia');
  await contexto.close();
});

test('CAR-05 arrastar com o mouse rola a faixa nos dois sentidos e não abre o modal', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const trilho = pagina.locator('.product').nth(1).locator('.strip-track');
  await trilho.scrollIntoViewIfNeeded();
  const caixa = await trilho.boundingBox();
  const x = caixa.x + caixa.width / 2;
  const y = caixa.y + caixa.height / 2;
  const a = await posicao(trilho);
  await pagina.mouse.move(x, y);
  await pagina.mouse.down();
  await pagina.mouse.move(x - 300, y, { steps: 15 });
  await pagina.mouse.up();
  const b = await posicao(trilho);
  assert.ok(b - a >= 250, `arrastar para a esquerda deveria avançar: ${a} -> ${b}`);
  await pagina.waitForTimeout(300);
  assert.equal(await pagina.locator('#produto-modal').evaluate((d) => d.open), false, 'arrastar abriu o modal');

  // no começo da faixa, arrastar para a direita dá a volta em vez de travar em 0
  await trilho.evaluate((el) => { el.scrollLeft = 5; });
  await pagina.mouse.move(x, y);
  await pagina.mouse.down();
  await pagina.mouse.move(x + 200, y, { steps: 10 });
  await pagina.mouse.up();
  assert.ok((await posicao(trilho)) > 100, 'travou no começo em vez de dar a volta');
  await contexto.close();
});

test('CAR-06 rolagem lateral do trackpad mexe a faixa', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const trilho = pagina.locator('.product').nth(2).locator('.strip-track');
  await trilho.scrollIntoViewIfNeeded();
  await trilho.hover();
  const a = await posicao(trilho);
  await pagina.mouse.wheel(300, 0);
  await pagina.waitForTimeout(600);
  assert.ok((await posicao(trilho)) - a >= 200, 'wheel lateral não rolou a faixa');
  await contexto.close();
});

test('CAR-07 depois de abrir e fechar o modal (X ou ESC) o carrossel volta a andar', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const produto = pagina.locator('.product').nth(1);
  const trilho = produto.locator('.strip-track');
  await trilho.scrollIntoViewIfNeeded();
  for (const fechar of ['x', 'esc']) {
    await produto.locator('.strip-item:not([aria-hidden]) button').first().click();
    await pagina.waitForFunction(() => document.querySelector('#produto-modal')?.open === true);
    if (fechar === 'x') await pagina.locator('#produto-modal [data-fechar], #produto-modal .modal-close').first().click();
    else await pagina.keyboard.press('Escape');
    await pagina.waitForFunction(() => document.querySelector('#produto-modal')?.open === false);
    await pagina.mouse.move(5, 5);
    await pagina.waitForTimeout(1800); // passa a pausa de 1,5 s do clique
    const a = await posicao(trilho);
    await pagina.waitForTimeout(1200);
    assert.ok((await posicao(trilho)) - a >= 10, `carrossel parado depois de fechar o modal (${fechar})`);
  }
  await contexto.close();
});

test('CAR-08 foco de teclado (Tab) dentro da faixa pausa o carrossel', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  await pagina.goto(base + '/');
  const produto = pagina.locator('.product').nth(1);
  const trilho = produto.locator('.strip-track');
  await trilho.scrollIntoViewIfNeeded();
  await pagina.mouse.move(5, 5);
  await pagina.keyboard.press('Tab'); // navegação por teclado
  await produto.locator('.strip-item:not([aria-hidden]) button').first().focus();
  await pagina.waitForTimeout(300);
  const a = await posicao(trilho);
  await pagina.waitForTimeout(1200);
  assert.ok(Math.abs((await posicao(trilho)) - a) <= 1, 'andou com o foco de teclado dentro da faixa');
  await contexto.close();
});

test('PAG-05 /bio/ espelhada: intenção, formulário, WhatsApp certo e lead em /api/lead', { skip: pular }, async () => {
  const { contexto, pagina } = await novaPagina();
  const inicio = leadsLocais.length;
  await pagina.goto(base + '/bio/');

  // catálogo: abre a vitrine do WhatsApp (wa.me/c/), que não aceita mensagem
  await pagina.locator('[data-intencao="catalogo"]').click();
  await pagina.waitForSelector('#modal.aberto');
  await pagina.fill('#nome', 'Maria Souza');
  await pagina.locator('#telefone').pressSequentially('11999998888');
  await pagina.selectOption('#conheceu', 'Vim do Google');
  await pagina.locator('#enviar').click();
  await pagina.waitForTimeout(500);

  assert.deepEqual(await pagina.evaluate(() => window.__alertas), []);
  assert.deepEqual(await pagina.evaluate(() => window.__abertos), ['https://wa.me/c/5511992005040']);
  assert.equal(leadsLocais.length - inicio, 1, 'lead não saiu para /api/lead');
  const lead = JSON.parse(leadsLocais.at(-1).corpo);
  assert.equal(lead.pagina, 'bio-catalogo');
  assert.equal(lead.conheceu, 'Vim do Google');
  assert.equal(lead.nome, 'Maria Souza');
  assert.ok(!('token' in lead), 'token no navegador');

  // equipe: conversa com a mensagem do site antigo
  await pagina.locator('[data-intencao="equipe"]').click();
  await pagina.waitForSelector('#modal.aberto');
  await pagina.fill('#nome', 'João Lima');
  await pagina.locator('#telefone').pressSequentially('11988887777');
  await pagina.selectOption('#conheceu', 'Sou seguidor');
  await pagina.locator('#enviar').click();
  await pagina.waitForTimeout(500);
  const url = new URL((await pagina.evaluate(() => window.__abertos)).at(-1));
  assert.equal(url.origin + url.pathname, 'https://wa.me/5511992005040');
  assert.match(url.searchParams.get('text'), /^Olá! Desejo falar com um especialista sobre seixos telados\./);
  assert.equal(JSON.parse(leadsLocais.at(-1).corpo).pagina, 'bio-equipe');
  await contexto.close();
});

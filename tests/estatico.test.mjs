// Testes estáticos da home — spec docs/specs/001-home-mostruario.md
// Node puro (node:test), sem dependências: node --test tests/estatico.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

// O site mora na raiz do repositório (pedido de 2026-09-11: "o site só deve ter um index.html no root").
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const INDEX = join(RAIZ, 'index.html');
const html = existsSync(INDEX) ? readFileSync(INDEX, 'utf8') : '';

/** Pastas do repositório que não são o site publicado (ficam fora da imagem Docker e do servidor). */
// 'antigo' e as pastas das páginas espelhadas são o site do WordPress preservado (spec 003):
// eles têm Elementor e afins de propósito, e são conferidos pelo teste ESP-01.
const FORA_DO_SITE = new Set(['.git', '.vscode', '.claude', 'docs', 'tests', 'deploy', 'node_modules',
  'hanadecor.com.br', 'site', 'antigo', 'bio', 'seixos', 'seixos_google', 'seixos-premium', 'sobre']);

function arquivos(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((nome) => !(dir === RAIZ && FORA_DO_SITE.has(nome))).flatMap((nome) => {
    const caminho = join(dir, nome);
    return statSync(caminho).isDirectory() ? [caminho, ...arquivos(caminho)] : [caminho];
  });
}

function decodifica(texto) {
  return texto
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

// maiúsculas, espaços e tipo de traço não contam como diferença de texto
function normaliza(texto) {
  return decodifica(texto).toLowerCase().replace(/[–—-]/g, '-').replace(/\s+/g, '');
}

function textoVisivel(doc) {
  const semScripts = doc
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
  const corpo = semScripts.slice(semScripts.search(/<body/i));
  const placeholders = [...corpo.matchAll(/placeholder="([^"]*)"/g)].map((m) => m[1]).join(' ');
  return corpo.replace(/<[^>]+>/g, ' ') + ' ' + placeholders;
}

const TEXTOS_ORIGINAIS = [
  'sofisticação atemporal',
  'Seixos Telados',
  'Os Seixos Telados e Cubas da Hana Decor são revestimentos naturais com design, resistência e sofisticação. Peças exclusivas prontas para valorizar seu projeto',
  'Simule seu orçamento',
  'Sobre nós',
  'autenticidade',
  'Na Hana Decor, acreditamos que a beleza está nos detalhes. Trabalhamos com produtos em pedra natural que combinam resistência, estética e exclusividade. Entregamos revestimentos prontos para aplicação, com acabamento premium e atendimento personalizado para arquitetos, designers e clientes que valorizam qualidade e sofisticação.',
  'Excelência, exclusividade e confiança.',
  'Na Hana Decor, unimos matéria-prima de qualidade, processos eficientes e atendimento personalizado para oferecer revestimentos que elevam qualquer projeto.',
  'Orçamento de Seixo',
  'Textura orgânica, presença marcante.',
  'nossos produtos',
  'Seixos importados',
  'Estética natural',
  'Cubas',
  'Esculpida com arte',
  'Realizar cotação de cuba',
  'Hijau & Hitam',
  'Acabamento premium',
  'Realizar cotação de Hijau & Hitam',
  'Pronto para aplicação',
  'Criamos soluções em pedra natural que unem estética, resistência e sofisticação. Nossos produtos são desenvolvidos para transformar ambientes',
  '10+', 'Anos de experiência',
  '90k', 'Projetos realizados',
  '100%', 'Clientes satisfeitos',
  'contato',
  'Entre em contato com nossa equipe e descubra como nossos produtos podem valorizar seus ambientes com elegância, qualidade e exclusividade.',
  'Nossos Depósitos', 'Cotia – São Paulo', 'Trancoso – Bahia',
  'Fale conosco', '(11) 99200-5040', 'vendas@hanadecor.com.br',
  'Instagram', 'Facebook', 'Whatsapp',
  'Orçamento no Whatsapp',
  'Fale com um especialista e receba seu orçamento pelo WhatsApp',
  'Preencha seus dados e entraremos em contato em instantes.',
  'Nome', '(00) 99999-9999', 'Abrir WhatsApp',
];

test('EST-03 index.html no root do repositório, sem pasta site/', () => {
  assert.ok(existsSync(INDEX), 'index.html não encontrado no root');
  assert.ok(!existsSync(join(RAIZ, 'site', 'index.html')), 'ainda existe site/index.html');
});

test('index.html existe', () => {
  assert.ok(existsSync(INDEX), 'index.html não encontrado');
});

test('TXT-01 todos os textos do site antigo estão na home nova', () => {
  const corpus = normaliza(textoVisivel(html));
  const faltando = TEXTOS_ORIGINAIS.filter((t) => !corpus.includes(normaliza(t)));
  assert.deepEqual(faltando, [], 'textos ausentes: ' + faltando.join(' | '));
});

test('TXT-02 o placeholder quebrado do formulário antigo não aparece', () => {
  assert.ok(html.length > 0);
  assert.ok(!/No content is added yet/i.test(html));
});

test('WP-01 nenhuma marca de WordPress no conteúdo de site/', () => {
  const textos = arquivos(RAIZ).filter((f) => ['.html', '.css', '.js', '.xml', '.txt', '.json', '.webmanifest'].includes(extname(f)));
  assert.ok(textos.length > 0, 'nenhum arquivo de texto em site/');
  const achados = textos.flatMap((f) => {
    const m = readFileSync(f, 'utf8').match(/wp-content|wp-includes|wp-json|elementor|yoast|xmlrpc|wordpress/gi);
    return m ? [`${f.replace(RAIZ, '')}: ${[...new Set(m)].join(', ')}`] : [];
  });
  assert.deepEqual(achados, []);
});

test('WP-02 nenhum arquivo ou pasta com "wp-" no nome em site/', () => {
  const nomes = arquivos(RAIZ).filter((f) => /wp-/i.test(f.replace(RAIZ, '')));
  assert.ok(existsSync(RAIZ));
  assert.deepEqual(nomes, []);
});

test('IMG-01 toda <img> tem alt, width e height', () => {
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  assert.ok(imgs.length > 0, 'nenhuma imagem na página');
  const ruins = imgs.filter((tag) => !/\balt="/.test(tag) || !/\bwidth="\d+"/.test(tag) || !/\bheight="\d+"/.test(tag));
  assert.deepEqual(ruins, []);
});

test('IMG-02 todo arquivo local referenciado existe', () => {
  const refs = new Set();
  for (const m of html.matchAll(/\b(?:src|href|data-full)="([^"#?]+)(?:\?[^"]*)?"/g)) refs.add(m[1]);
  const css = existsSync(join(RAIZ, 'style.css')) ? readFileSync(join(RAIZ, 'style.css'), 'utf8') : '';
  for (const m of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) refs.add(m[1]);
  const locais = [...refs].filter((r) => !/^(https?:|data:|mailto:|tel:|\/\/)/.test(r) && r !== '/');
  assert.ok(locais.length > 0, 'nenhuma referência local encontrada');
  const faltando = locais.filter((r) => !existsSync(join(RAIZ, decodeURI(r.replace(/^\//, '')))));
  assert.deepEqual(faltando, []);
});

test('IMG-03 toda imagem em site/img tem no máximo 400 KB', () => {
  const imgs = arquivos(join(RAIZ, 'img')).filter((f) => /\.(webp|jpe?g|png|avif|gif|svg|ico)$/i.test(f));
  assert.ok(imgs.length > 0, 'site/img vazio');
  const pesadas = imgs.filter((f) => statSync(f).size > 400 * 1024).map((f) => `${f.replace(RAIZ, '')} (${Math.round(statSync(f).size / 1024)} KB)`);
  assert.deepEqual(pesadas, []);
});

test('IMG-04 nenhuma imagem sem uso em site/ (pasta só com o necessário)', () => {
  const css = existsSync(join(RAIZ, 'style.css')) ? readFileSync(join(RAIZ, 'style.css'), 'utf8') : '';
  const textos = html + '\n' + css;
  const imagens = arquivos(RAIZ).filter((f) => /\.(webp|jpe?g|png|avif|gif|svg|ico)$/i.test(f));
  assert.ok(imagens.length > 0);
  const semUso = imagens
    .map((f) => f.replace(RAIZ, '').replace(/\\/g, '/').replace(/^\//, ''))
    .filter((rel) => !textos.includes(rel));
  assert.deepEqual(semUso, []);
});

test('SEO-01 um h1, title, description, canonical, og:image existente e JSON-LD válido', () => {
  assert.equal((html.match(/<h1\b/gi) || []).length, 1, 'deve haver exatamente um h1');
  assert.match(html, /<title>[^<]{10,}<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]{50,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/hanadecor\.com\.br\/"/);
  const og = html.match(/<meta property="og:image" content="https:\/\/hanadecor\.com\.br\/([^"]+)"/);
  assert.ok(og, 'og:image ausente');
  assert.ok(existsSync(join(RAIZ, og[1])), 'arquivo do og:image não existe: ' + og[1]);
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ld, 'JSON-LD ausente');
  const dados = JSON.parse(ld[1]);
  assert.equal(dados.name, 'Hana Decor');
});

test('SEO-02 robots.txt e sitemap.xml apontando para o domínio', () => {
  const robots = join(RAIZ, 'robots.txt');
  const sitemap = join(RAIZ, 'sitemap.xml');
  assert.ok(existsSync(robots) && existsSync(sitemap));
  assert.match(readFileSync(robots, 'utf8'), /Sitemap: https:\/\/hanadecor\.com\.br\/sitemap\.xml/);
  assert.match(readFileSync(sitemap, 'utf8'), /<loc>https:\/\/hanadecor\.com\.br\/<\/loc>/);
});

test('GTM-01 Google Tag Manager GTM-5VWKG7C4 no head e noscript no body', () => {
  const head = html.slice(0, html.search(/<\/head>/i));
  assert.match(head, /googletagmanager\.com\/gtm\.js[\s\S]*GTM-5VWKG7C4/);
  const inicioBody = html.slice(html.search(/<body/i), html.search(/<body/i) + 400);
  assert.match(inicioBody, /<noscript><iframe src="https:\/\/www\.googletagmanager\.com\/ns\.html\?id=GTM-5VWKG7C4"/);
});

test('CONT-01 telefone, e-mail, Instagram e Facebook', () => {
  assert.match(html, /href="tel:\+5511992005040"/);
  assert.match(html, /href="mailto:vendas@hanadecor\.com\.br"/);
  assert.match(html, /href="https:\/\/www\.instagram\.com\/hanadecorrevestimentos\/"/);
  assert.match(html, /href="https:\/\/www\.facebook\.com\/people\/Hana-decor\/61553966204432\/"/);
});

test('WA-01 links diretos de WhatsApp com as mensagens do site antigo', () => {
  const mensagens = [...html.matchAll(/href="https:\/\/wa\.me\/5511992005040\?text=([^"]+)"/g)]
    .map((m) => decodeURIComponent(decodifica(m[1]).replace(/\+/g, ' ')));
  const esperadas = [
    'Olá, encontrei a Hana Decor pelo site e gostaria de saber mais sobre os produtos e solicitar uma cotação.',
    'Olá, vim pelo site e gostaria de receber mais informações sobre as cubas da Hana Decor.',
    'Olá, vim pelo site e gostaria de realizar uma cotação para os produtos Hijau e Hitam.',
  ];
  const faltando = esperadas.filter((e) => !mensagens.includes(e));
  assert.deepEqual(faltando, []);
});

const CSS = existsSync(join(RAIZ, 'style.css')) ? readFileSync(join(RAIZ, 'style.css'), 'utf8') : '';

test('FONT-01 fontes do site antigo: Marcellus e DM Sans, sem Archivo', () => {
  assert.match(html, /fonts\.googleapis\.com\/css2\?[^"]*family=DM\+Sans/);
  assert.match(html, /fonts\.googleapis\.com\/css2\?[^"]*family=Marcellus/);
  assert.ok(!/Archivo/i.test(html + CSS), 'Archivo ainda aparece');
  assert.match(CSS, /'Marcellus'/);
  assert.match(CSS, /'DM Sans'/);
});

test('COR-01 paleta clara do site antigo, sem o amarelo/creme forte', () => {
  for (const cor of ['#F4F1EB', '#AF9888', '#262626']) {
    assert.ok(CSS.toUpperCase().includes(cor), 'faltando ' + cor);
  }
  const proibidas = ['#FFEE00', '#FBBA33', '#FEF1D6', '#FDE3AD'].filter((c) => (CSS + html).toUpperCase().includes(c));
  assert.deepEqual(proibidas, []);
});

test('EST-01 nenhuma seção dividida por número ou tópico', () => {
  assert.ok(html.length > 0);
  assert.ok(!/class="[^"]*\b(numeral|product-num|section-foot|pillars)\b/.test(html), 'marcador de número/tópico no HTML');
  const numerosSoltos = html.match(/>\s*0[1-9]\s*</g) || [];
  assert.deepEqual(numerosSoltos, []);
});

test('EST-02 sem sombras decorativas (box-shadow só em anel de foco)', () => {
  assert.ok(CSS.length > 0);
  const sombras = [...CSS.matchAll(/box-shadow\s*:\s*([^;]+);/g)].map((m) => m[1].trim())
    .filter((v) => v !== 'none' && !/^0 0 0 \d+(\.\d+)?px /.test(v));
  assert.deepEqual(sombras, []);
});

test('SEC-01 no máximo 4 seções na página', () => {
  const secoes = (html.match(/<section\b/g) || []).length;
  assert.ok(secoes >= 1 && secoes <= 4, `${secoes} seções`);
});

test('TXT-03 textos acrescentados e rejeitados não voltam', () => {
  const rejeitados = [
    'Variedade de', 'Importação direta da Indonésia', 'Atendimento consultivo', 'Suporte à especificação',
    'Pedras naturais da Indonésia', 'Entregamos em todo', 'Disponíveis em uma variedade', 'Além de seu apelo estético',
    'Conhecer o mostruário', 'selecionadas e fixadas cuidadosamente', 'esculpidas artesanalmente', 'Black Lava',
    'Especificações', 'Espessura', 'Peça: 30x30',
  ];
  const corpus = textoVisivel(html);
  const voltaram = rejeitados.filter((t) => corpus.includes(t));
  assert.deepEqual(voltaram, []);
});

test('ICON-01 ícones de WhatsApp, Instagram e Facebook são arquivos oficiais', () => {
  const fab = html.match(/<button class="fab"[\s\S]*?<\/button>/);
  assert.ok(fab, 'botão fixo ausente');
  assert.ok(!/<svg/i.test(fab[0]), 'botão fixo com SVG desenhado');
  assert.match(fab[0], /<img[^>]+src="img\/marca\/whatsapp-[a-z]+\.svg"/);
  const redes = html.match(/<ul class="social[^"]*"[\s\S]*?<\/ul>/g) || [];
  assert.ok(redes.length > 0, 'lista de redes ausente');
  for (const lista of redes) {
    assert.ok(!/<svg/i.test(lista), 'rede com SVG desenhado');
    for (const marca of ['whatsapp', 'instagram', 'facebook']) {
      assert.match(lista, new RegExp(`<img[^>]+src="img/marca/${marca}-[a-z]+\\.(svg|png|webp)"`), 'faltando logo oficial: ' + marca);
    }
  }
});

test('SCROLL-01 barra de rolagem customizada também no WebKit (Safari)', () => {
  assert.match(CSS, /::-webkit-scrollbar\s*\{[^}]*width/);
  const polegar = CSS.match(/::-webkit-scrollbar-thumb\s*\{([^}]*)\}/);
  assert.ok(polegar, 'sem ::-webkit-scrollbar-thumb');
  assert.match(polegar[1], /border-radius/);
  assert.match(polegar[1], /var\(--taupe\)/);
});

test('SEG-01 cabecalhos.json com cabeçalhos de segurança completos', () => {
  const arquivo = join(RAIZ, 'cabecalhos.json');
  assert.ok(existsSync(arquivo), 'cabecalhos.json ausente');
  const config = JSON.parse(readFileSync(arquivo, 'utf8'));
  const geral = (config.headers || []).find((h) => h.source === '/(.*)');
  assert.ok(geral, 'sem regra de cabeçalhos para /(.*)');
  const h = Object.fromEntries(geral.headers.map((x) => [x.key.toLowerCase(), x.value]));
  const csp = h['content-security-policy'] || '';
  for (const diretiva of ["default-src 'self'", 'script-src', 'connect-src', "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) {
    assert.ok(csp.includes(diretiva), 'CSP sem ' + diretiva);
  }
  assert.ok(!/crm\.hanadecor|script\.google/.test(csp), 'CSP ainda libera os webhooks no navegador');
  assert.match(h['strict-transport-security'] || '', /max-age=\d{8,}/);
  // loja.hanadecor.com.br é de terceiro (loja.li): HSTS não pode valer para subdomínio nem ir para a lista de preload
  assert.ok(!/includeSubDomains|preload/i.test(h['strict-transport-security'] || ''), 'HSTS com includeSubDomains/preload');
  assert.equal(h['x-frame-options'], 'DENY');
  assert.equal(h['x-content-type-options'], 'nosniff');
  assert.match(h['referrer-policy'] || '', /strict-origin-when-cross-origin/);
  assert.match(h['permissions-policy'] || '', /camera=\(\)/);
  assert.equal(h['cross-origin-opener-policy'], 'same-origin');
  const imagens = (config.headers || []).find((x) => x.source === '/img/(.*)');
  assert.ok(imagens && imagens.headers.some((x) => x.key.toLowerCase() === 'cross-origin-resource-policy'), 'imagens sem CORP');
});

test('SEG-03 todo target="_blank" tem rel com noopener', () => {
  const links = html.match(/<a\b[^>]*target="_blank"[^>]*>/g) || [];
  assert.ok(links.length > 0);
  const inseguros = links.filter((l) => !/rel="[^"]*noopener/.test(l));
  assert.deepEqual(inseguros, []);
});

test('LEAD-07 main.js sem token nem URL de webhook; envia para /api/lead', () => {
  const js = readFileSync(join(RAIZ, 'main.js'), 'utf8');
  assert.ok(!/crmToken|token\s*:/i.test(js), 'main.js ainda carrega token');
  assert.ok(!/script\.google\.com|workers\.dev/.test(js), 'main.js ainda aponta para os webhooks');
  assert.match(js, /['"]\/api\/lead['"]/);
});

test('CRED-01 crédito da Morro Alto no rodapé com link', () => {
  const rodape = html.slice(html.search(/<footer/i), html.search(/<\/footer>/i));
  assert.ok(normaliza(textoVisivel('<body>' + rodape)).includes(normaliza('Desenvolvido por Morro Alto - Creative Office')));
  assert.match(rodape, /<a\b[^>]*href="https:\/\/morroalto\.co\/?"[^>]*rel="[^"]*noopener/);
});

test('LEAD-06 nenhum token de 48 caracteres hexadecimais gravado em site/', () => {
  const textos = arquivos(RAIZ).filter((f) => ['.html', '.css', '.js', '.json'].includes(extname(f)));
  assert.ok(textos.length > 0);
  const achados = textos.filter((f) => /\b[0-9a-f]{48}\b/i.test(readFileSync(f, 'utf8')));
  assert.deepEqual(achados, []);
});

test('HERO-02 hero com a foto do banheiro de seixos, no desktop e no celular, sem os arquivos antigos', () => {
  assert.match(html, /<source[^>]+srcset="img\/hero-banheiro-seixos-mobile\.webp"/, 'source do celular não aponta para a foto nova');
  assert.match(html, /<img[^>]+src="img\/hero-banheiro-seixos\.webp"/, 'img do hero não aponta para a foto nova');
  for (const nome of ['hero-banheiro-seixos.webp', 'hero-banheiro-seixos-mobile.webp']) {
    assert.ok(existsSync(join(RAIZ, 'img', nome)), 'falta img/' + nome);
  }
  for (const nome of ['hero-seixos.webp', 'hero-seixos-mobile.webp']) {
    assert.ok(!existsSync(join(RAIZ, 'img', nome)), 'arquivo antigo do hero ainda existe: img/' + nome);
  }
});

test('DEP-01 Dockerfile só com o site público e o servidor, usuário node, healthcheck e versão exata', () => {
  const arquivo = join(RAIZ, 'Dockerfile');
  assert.ok(existsSync(arquivo), 'Dockerfile ausente');
  const df = readFileSync(arquivo, 'utf8');
  assert.match(df, /^FROM node:\d+\.\d+\.\d+-alpine\d+\.\d+\s*$/m, 'imagem sem versão exata');
  assert.match(df, /^USER node\s*$/m, 'container roda como root');
  assert.match(df, /HEALTHCHECK[\s\S]*\/saude/, 'sem healthcheck em /saude');
  assert.ok(!/COPY \. /.test(df), 'COPY . copiaria docs, testes e .git para a imagem');
  for (const proibido of ['docs', 'tests', 'deploy', '.git']) {
    assert.ok(!new RegExp('COPY[^\n]*\b' + proibido.replace('.', '\.') + '\b').test(df), 'Dockerfile copia ' + proibido);
  }
  const ignorados = readFileSync(join(RAIZ, '.dockerignore'), 'utf8');
  for (const item of ['docs', 'tests', '.git', '.env']) assert.match(ignorados, new RegExp('^' + item.replace('.', '\.'), 'm'), '.dockerignore sem ' + item);
});

test('DEP-02 nada de Vercel no repositório', () => {
  assert.ok(!existsSync(join(RAIZ, 'vercel.json')), 'vercel.json ainda existe');
  assert.ok(!existsSync(join(RAIZ, '.vercelignore')), '.vercelignore ainda existe');
  assert.ok(existsSync(join(RAIZ, 'cabecalhos.json')), 'cabecalhos.json ausente');
});

test('PAG-04 páginas antigas com canonical próprio e no sitemap.xml', () => {
  const sitemap = readFileSync(join(RAIZ, 'sitemap.xml'), 'utf8');
  for (const pasta of ['bio', 'seixos', 'seixos_google', 'seixos-premium', 'sobre']) {
    const arquivo = join(RAIZ, pasta, 'index.html');
    assert.ok(existsSync(arquivo), 'falta ' + pasta + '/index.html');
    const pagina = readFileSync(arquivo, 'utf8');
    assert.match(pagina, new RegExp(`<link rel="canonical" href="https://hanadecor\.com\.br/${pasta}/"`), pasta + ' sem canonical próprio');
    assert.ok(sitemap.includes(`https://hanadecor.com.br/${pasta}/`), pasta + ' fora do sitemap');
    assert.match(pagina, /<title>[^<]+<\/title>/, pasta + ' sem título');
  }
});

test('ESP-01 páginas espelhadas sem token, sem webhook direto e sem chamar o WordPress', () => {
  const comLead = ['bio', 'seixos', 'seixos_google', 'seixos-premium'];
  for (const pasta of ['bio', 'seixos', 'seixos_google', 'seixos-premium', 'sobre']) {
    const pagina = readFileSync(join(RAIZ, pasta, 'index.html'), 'utf8');
    for (const proibido of ['TOKEN_CRM', 'crm.hanadecor.workers.dev', 'script.google.com', 'hanadecor.com.br/wp-']) {
      assert.ok(!pagina.includes(proibido), `${pasta} ainda tem ${proibido}`);
    }
    assert.ok(!/[0-9a-f]{40,}/.test(pagina), pasta + ' tem algo com cara de token');
    if (comLead.includes(pasta)) assert.ok(pagina.includes("'/api/lead'"), pasta + ' não envia o lead para /api/lead');
  }
});

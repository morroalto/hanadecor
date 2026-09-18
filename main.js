/* ==========================================================================
   HANA DECOR — interações
   Vanilla JS, sem dependências. Seções: CONFIG · CABEÇALHO · MENU MOBILE ·
   REVEAL · FAIXAS DE FOTOS · FOTO AMPLIADA · SIMULADOR · LEADS
   ========================================================================== */

(function () {
  'use strict';

  /* ============ CONFIG DO FUNIL ============ */
  /* O navegador só fala com /api/lead. Token do CRM e URLs da planilha e do CRM ficam no
     servidor (site/api/lead.js + variáveis de ambiente da Vercel) — no site antigo
     eles estavam públicos no HTML. */
  var LEAD = {
    whatsapp: '5511992005040',
    endpoint: '/api/lead',
    origemCrm: 'LP - institucional',     // usado no dataLayer (GTM), igual ao site antigo
    mensagem: 'Olá! Desejo receber mais informações sobre seixos e conhecer as opções disponíveis.'
  };

  var PARAMS_TRACK = [
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
    'fbclid', 'gclid', 'msclkid',
    'campaignid', 'adgroupid', 'creative', 'targetid', 'matchtype', 'network', 'device', 'loc_physical_ms'
  ];

  var inicioVisita = Date.now();
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ============ CABEÇALHO: transparente sobre o hero, sólido ao rolar ============ */
  var header = document.querySelector('.site-header');

  function onScrollHeader() {
    header.classList.toggle('scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', onScrollHeader, { passive: true });
  onScrollHeader();

  /* sem transição no painel do menu durante resize/zoom (evita links "voando" no breakpoint) */
  var resizeTimer;
  window.addEventListener('resize', function () {
    document.body.classList.add('resizing');
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { document.body.classList.remove('resizing'); }, 200);
  });

  /* ============ MENU MOBILE ============ */
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.querySelector('.site-nav');

  function closeMenu() {
    nav.classList.remove('open');
    header.classList.remove('menu-aberto');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menu');
    document.body.classList.remove('menu-open');
  }

  function openMenu() {
    nav.classList.add('open');
    header.classList.add('menu-aberto');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Fechar menu');
    document.body.classList.add('menu-open');
  }

  toggle.addEventListener('click', function () {
    if (nav.classList.contains('open')) { closeMenu(); } else { openMenu(); }
  });

  nav.addEventListener('click', function (event) {
    if (event.target.closest('a, button')) { closeMenu(); }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      closeMenu();
      toggle.focus();
    }
  });

  /* ============ REVEAL (IntersectionObserver) ============ */
  var animados = document.querySelectorAll('[data-anim]');

  if (reducedMotion.matches || !('IntersectionObserver' in window)) {
    animados.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var olhoReveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          olhoReveal.unobserve(entry.target);
        }
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    animados.forEach(function (el) { olhoReveal.observe(el); });
  }

  /* ============ FAIXAS DE FOTOS (setas criadas aqui: sem JS a faixa rola no dedo) ============
     Faixa com data-auto vira carrossel lento e contínuo. As fotos ganham duas cópias (fora do
     leitor de tela e do Tab) e, ao completar uma volta, a posição recua uma volta inteira, sem
     salto visível. Para com mouse em cima, foco, toque, modal aberto e fora da tela; com
     "reduzir movimento" no sistema nada anda e nada é copiado. */
  var VELOCIDADE_CARROSSEL = 28; // px por segundo

  document.querySelectorAll('[data-strip]').forEach(function (strip) {
    var trilho = strip.querySelector('.strip-track');
    if (!trilho || trilho.children.length < 2) { return; }

    var originais = Array.prototype.slice.call(trilho.children);
    var automatico = strip.hasAttribute('data-auto') && !reducedMotion.matches;
    if (automatico) {
      // duas cópias: uma volta sempre cabe inteira, mesmo com poucas fotos em tela larga
      for (var copia = 0; copia < 2; copia++) {
        originais.forEach(function (item) {
          var clone = item.cloneNode(true);
          clone.setAttribute('aria-hidden', 'true');
          clone.querySelectorAll('button, a').forEach(function (el) { el.setAttribute('tabindex', '-1'); });
          trilho.appendChild(clone);
        });
      }
      strip.classList.add('is-auto');
    }

    /** Largura de uma volta: do começo da 1ª foto ao começo da 1ª cópia. */
    function volta() {
      return automatico ? trilho.children[originais.length].offsetLeft - trilho.children[0].offsetLeft : 0;
    }

    var pausas = { mouse: false, foco: false, toque: false, seta: false, foraDaTela: true };
    var timerToque = 0;
    var timerSeta = 0;

    function seta(rotulo, caminho, passo) {
      var botao = document.createElement('button');
      botao.type = 'button';
      botao.setAttribute('aria-label', rotulo);
      botao.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + caminho + '"/></svg>';
      botao.addEventListener('click', function () {
        var item = trilho.querySelector('.strip-item');
        var largura = item ? item.getBoundingClientRect().width + 16 : trilho.clientWidth * 0.6;
        if (automatico) {
          // no loop a seta nunca bate na ponta: antes, recua ou avança uma volta sem animação
          var v = volta();
          if (passo > 0 && trilho.scrollLeft + largura > v) { trilho.scrollLeft -= v; }
          if (passo < 0 && trilho.scrollLeft - largura < 0) { trilho.scrollLeft += v; }
          pausas.seta = true;
          clearTimeout(timerSeta);
          timerSeta = setTimeout(function () { pausas.seta = false; }, 1400);
        }
        trilho.scrollBy({ left: passo * largura, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      });
      return botao;
    }

    var navegacao = document.createElement('div');
    navegacao.className = 'strip-nav';
    var anterior = seta('Fotos anteriores', 'M15 5 8 12l7 7', -1);
    var proxima = seta('Próximas fotos', 'M9 5l7 7-7 7', 1);
    navegacao.appendChild(anterior);
    navegacao.appendChild(proxima);
    strip.appendChild(navegacao);

    function atualizar() {
      var max = trilho.scrollWidth - trilho.clientWidth - 2;
      anterior.disabled = !automatico && trilho.scrollLeft <= 2;
      proxima.disabled = !automatico && trilho.scrollLeft >= max;
      navegacao.hidden = max <= 0;
    }
    trilho.addEventListener('scroll', atualizar, { passive: true });
    window.addEventListener('resize', atualizar);
    window.addEventListener('load', atualizar);
    atualizar();

    if (!automatico) { return; }

    // ---- motivos para parar ----
    strip.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { pausas.mouse = true; } });
    strip.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { pausas.mouse = false; } });
    strip.addEventListener('focusin', function () { pausas.foco = true; });
    strip.addEventListener('focusout', function (e) { if (!strip.contains(e.relatedTarget)) { pausas.foco = false; } });
    trilho.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') { return; }
      pausas.toque = true;
      clearTimeout(timerToque);
    });
    ['pointerup', 'pointercancel'].forEach(function (tipo) {
      trilho.addEventListener(tipo, function (e) {
        if (e.pointerType === 'mouse') { return; }
        clearTimeout(timerToque);
        timerToque = setTimeout(function () { pausas.toque = false; }, 2500);
      });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entradas) {
        pausas.foraDaTela = !entradas[0].isIntersecting;
      }).observe(trilho);
    } else {
      pausas.foraDaTela = false;
    }

    function parado() {
      return pausas.mouse || pausas.foco || pausas.toque || pausas.seta || pausas.foraDaTela ||
        document.hidden || !!document.querySelector('dialog[open]');
    }

    // ---- movimento: posição em fração de pixel, porque scrollLeft arredonda ----
    var posicao = trilho.scrollLeft;
    var ultimo = 0;
    function quadro(agora) {
      var dt = ultimo ? Math.min(agora - ultimo, 100) : 0;
      ultimo = agora;
      if (!parado()) {
        if (Math.abs(trilho.scrollLeft - posicao) > 2) { posicao = trilho.scrollLeft; } // alguém mexeu
        posicao += VELOCIDADE_CARROSSEL * dt / 1000;
        var v = volta();
        if (v > 0 && posicao >= v) { posicao -= v; }
        trilho.scrollLeft = posicao;
      }
      window.requestAnimationFrame(quadro);
    }
    window.requestAnimationFrame(quadro);
  });

  /* ============ INDICATIVO DE CLIQUE NAS FOTOS ============ */
  /* Selo "+" (que no desktop se abre no rótulo da ação) em toda foto clicável. Nasce aqui, e não
     no HTML, para que foto nova copiada no index.html ganhe o selo sem mexer em nada. */
  function adicionarSelo(botao, rotulo, nomeAcessivel) {
    if (botao.querySelector('.tile-hint')) { return; }
    var selo = document.createElement('span');
    var texto = document.createElement('span');
    var icone = document.createElement('span');
    selo.className = 'tile-hint';
    selo.setAttribute('aria-hidden', 'true');
    texto.className = 'tile-hint-text';
    texto.textContent = rotulo;
    icone.className = 'tile-hint-icon';
    selo.appendChild(texto);
    selo.appendChild(icone);
    botao.appendChild(selo);
    botao.setAttribute('aria-label', nomeAcessivel);
  }

  document.querySelectorAll('[data-produto]').forEach(function (botao) {
    var prefixo = botao.getAttribute('data-produto') === 'seixo' ? 'Seixo ' : '';
    adicionarSelo(botao, 'Ver detalhes', 'Ver detalhes: ' + prefixo + (botao.getAttribute('data-nome') || ''));
  });

  document.querySelectorAll('[data-full]').forEach(function (botao) {
    var foto = botao.querySelector('img');
    adicionarSelo(botao, 'Ampliar', 'Ampliar foto: ' + (foto ? foto.alt : ''));
  });

  /* ============ DIÁLOGOS (foco devolvido a quem abriu) ============ */
  function abrirDialogo(dialogo, origem) {
    dialogo._origem = origem || document.activeElement;
    if (typeof dialogo.showModal === 'function') { dialogo.showModal(); } else { dialogo.setAttribute('open', ''); }
  }

  function fecharDialogo(dialogo) {
    if (typeof dialogo.close === 'function') { dialogo.close(); } else { dialogo.removeAttribute('open'); }
  }

  document.querySelectorAll('dialog').forEach(function (dialogo) {
    dialogo.addEventListener('close', function () {
      var origem = dialogo._origem;
      dialogo._origem = null;
      if (origem && typeof origem.focus === 'function') { origem.focus(); }
    });
    /* clique fora da caixa fecha */
    dialogo.addEventListener('click', function (event) {
      if (event.target === dialogo || event.target.closest('[data-fechar]')) { fecharDialogo(dialogo); }
    });
  });

  /* ============ FOTO AMPLIADA ============ */
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = lightbox.querySelector('img');

  document.addEventListener('click', function (event) {
    var alvo = event.target.closest('[data-full]');
    if (!alvo) { return; }
    var miniatura = alvo.querySelector('img');
    lightboxImg.src = alvo.getAttribute('data-full');
    lightboxImg.alt = miniatura ? miniatura.alt : '';
    if (miniatura) {
      lightboxImg.width = miniatura.naturalWidth || miniatura.width;
      lightboxImg.height = miniatura.naturalHeight || miniatura.height;
    }
    abrirDialogo(lightbox, alvo);
  });

  /* ============ MODAL DE PRODUTO (seixos e cubas) ============ */
  /* Conteúdo vem dos data-* do botão clicado. Informações = catálogo da Hana Decor
     (peça 30x30 cm, espessura 2 cm, aplicação) e o que se vê nas fotos das cubas. */
  var produtoModal = document.getElementById('produto-modal');
  var pmImg = produtoModal.querySelector('.pm-principal img');
  var pmLegenda = produtoModal.querySelector('.pm-legenda');
  var pmThumbs = produtoModal.querySelector('.pm-thumbs');
  var pmLinha = produtoModal.querySelector('.pm-linha');
  var pmTitulo = produtoModal.querySelector('.pm-titulo');
  var pmDados = produtoModal.querySelector('.pm-dados');
  var pmAcoes = produtoModal.querySelector('.pm-acoes');

  var TIPOS = {
    seixo: {
      linha: 'Estética natural',
      prefixo: 'Seixo ',
      dados: function (el) {
        return [
          ['Peça', 'Tela de 30x30 cm'],
          ['Espessura', '2 cm'],
          ['Aplicação', 'Paredes, pisos e áreas molhadas'],
          ['Acabamento', el.getAttribute('data-acabamento') || 'Natural']
        ];
      },
      acao: function () {
        var botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'btn btn-dark';
        botao.setAttribute('data-simulador', '');
        botao.textContent = 'Orçamento de Seixo';
        return botao;
      }
    },
    cuba: {
      linha: 'Esculpida com arte',
      prefixo: '',
      dados: function (el) {
        return [
          ['Material', el.getAttribute('data-material') || 'Pedra natural'],
          ['Tipo', 'Cuba de apoio'],
          ['Acabamento', 'Interior polido e lateral natural'],
          ['Peça', 'Única: formato e tonalidade variam']
        ];
      },
      acao: function () {
        var link = document.createElement('a');
        link.className = 'btn btn-dark';
        link.href = 'https://wa.me/5511992005040?text=' + encodeURIComponent('Olá, vim pelo site e gostaria de receber mais informações sobre as cubas da Hana Decor.');
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = 'Realizar cotação de cuba';
        return link;
      }
    }
  };

  function mostrarFoto(foto, botoes, indice) {
    pmImg.src = foto.src;
    pmImg.alt = foto.alt;
    pmLegenda.textContent = foto.legenda;
    botoes.forEach(function (b, i) { b.setAttribute('aria-pressed', i === indice ? 'true' : 'false'); });
  }

  function abrirProduto(el) {
    var tipo = TIPOS[el.getAttribute('data-produto')];
    if (!tipo) { return; }
    var nome = el.getAttribute('data-nome') || '';
    var fotos = (el.getAttribute('data-fotos') || '').split(';').filter(Boolean).map(function (item) {
      var partes = item.split('|');
      var legenda = (partes[1] || '').trim();
      return { src: partes[0].trim(), legenda: legenda, alt: tipo.prefixo + nome + (legenda ? ' — ' + legenda : '') };
    });

    pmLinha.textContent = tipo.linha;
    pmTitulo.textContent = tipo.prefixo + nome;

    pmDados.textContent = '';
    tipo.dados(el).forEach(function (par) {
      var linha = document.createElement('div');
      var dt = document.createElement('dt');
      var dd = document.createElement('dd');
      dt.textContent = par[0];
      dd.textContent = par[1];
      linha.appendChild(dt);
      linha.appendChild(dd);
      pmDados.appendChild(linha);
    });

    pmThumbs.textContent = '';
    var botoes = fotos.map(function (foto, i) {
      var li = document.createElement('li');
      var botao = document.createElement('button');
      var img = document.createElement('img');
      botao.type = 'button';
      botao.setAttribute('aria-label', 'Ver foto ' + (i + 1) + (foto.legenda ? ': ' + foto.legenda : ''));
      img.src = foto.src;
      img.alt = '';
      img.width = 120;
      img.height = 120;
      botao.appendChild(img);
      li.appendChild(botao);
      pmThumbs.appendChild(li);
      return botao;
    });
    botoes.forEach(function (botao, i) {
      botao.addEventListener('click', function () { mostrarFoto(fotos[i], botoes, i); });
    });
    pmThumbs.hidden = fotos.length < 2;
    if (fotos.length) { mostrarFoto(fotos[0], botoes, 0); }

    pmAcoes.textContent = '';
    pmAcoes.appendChild(tipo.acao());

    abrirDialogo(produtoModal, el);
  }

  document.addEventListener('click', function (event) {
    var alvo = event.target.closest('[data-produto]');
    if (alvo) { abrirProduto(alvo); }
  });

  /* ============ SIMULADOR ============ */
  var simulador = document.getElementById('simulador');

  document.addEventListener('click', function (event) {
    var gatilho = event.target.closest('[data-simulador]');
    if (!gatilho) { return; }
    event.preventDefault();
    /* botão de orçamento dentro do modal de produto: fecha o modal e devolve o foco ao seixo depois */
    var origem = gatilho;
    if (produtoModal.open && produtoModal.contains(gatilho)) {
      origem = produtoModal._origem || gatilho;
      produtoModal._origem = null;
      fecharDialogo(produtoModal);
    }
    limparStatus(simulador.querySelector('[data-lead]'));
    abrirDialogo(simulador, origem);
    var nome = document.getElementById('sim-nome');
    if (nome) { nome.focus(); }
  });

  /* ============ LEADS: cookies de campanha, máscara, validação e envio ============ */
  function setCookie(nome, valor) {
    if (!valor) { return; }
    var expira = new Date(Date.now() + 90 * 864e5).toUTCString();
    var seguro = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = nome + '=' + encodeURIComponent(valor) + '; expires=' + expira + '; path=/; SameSite=Lax' + seguro;
  }

  function getCookie(nome) {
    var m = document.cookie.match(new RegExp('(^|; )' + nome + '=([^;]*)'));
    return m ? decodeURIComponent(m[2]) : '';
  }

  function getParam(nome) {
    return new URLSearchParams(window.location.search).get(nome) || '';
  }

  /* _ga = GA1.1.1234567890.1678886400 -> 1234567890.1678886400 */
  function getGaClientId() {
    var ga = getCookie('_ga');
    if (!ga) { return ''; }
    var p = ga.split('.');
    return p.length >= 4 ? p[2] + '.' + p[3] : '';
  }

  function salvarTracking() {
    PARAMS_TRACK.forEach(function (p) { var v = getParam(p); if (v) { setCookie(p, v); } });
    var fbp = getCookie('_fbp');
    if (fbp) { setCookie('fbp', fbp); }
    var fbclid = getParam('fbclid') || getCookie('fbclid');
    if (fbclid && !getCookie('fbc')) { setCookie('fbc', 'fb.1.' + Date.now() + '.' + fbclid); }
  }

  function getTracking() {
    var t = {};
    PARAMS_TRACK.forEach(function (p) { t[p] = getCookie(p) || getParam(p) || ''; });
    t.fbc = getCookie('fbc') || '';
    t.fbp = getCookie('fbp') || getCookie('_fbp') || '';
    return t;
  }

  salvarTracking();

  function mascaraTelefone(valor) {
    var v = valor.replace(/\D/g, '').slice(0, 11);
    var f = '';
    if (v.length > 0) { f = '(' + v.substring(0, 2); }
    if (v.length >= 3) { f += ') ' + v.substring(2, 7); }
    if (v.length >= 8) { f += '-' + v.substring(7, 11); }
    return f;
  }

  document.querySelectorAll('[data-telefone]').forEach(function (campo) {
    campo.addEventListener('input', function () { campo.value = mascaraTelefone(campo.value); });
  });

  function limparStatus(form) {
    var status = form && form.querySelector('[aria-live]');
    if (status) { status.textContent = ''; }
  }

  function enviarLead(nome, telefone, armadilha) {
    var tracking = getTracking();
    var mensagem = LEAD.mensagem + '\n\nNome: ' + nome + '\nWhatsApp: ' + telefone;

    /* abre o WhatsApp primeiro: precisa ficar dentro do gesto do usuário.
       noopener: a aba do WhatsApp não ganha acesso a esta página (window.opener) */
    window.open('https://wa.me/' + LEAD.whatsapp + '?text=' + encodeURIComponent(mensagem), '_blank', 'noopener');

    /* um POST para a função do próprio site; ela valida e repassa à planilha e ao CRM */
    var lead = Object.assign({ nome: nome, telefone: telefone, site: armadilha }, tracking, {
      page_url: window.location.href,
      page_path: window.location.pathname,
      document_referrer: document.referrer || '',
      tempo_pagina: String(Math.round((Date.now() - inicioVisita) / 1000)),
      ga_client_id: getGaClientId()
    });
    fetch(LEAD.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(lead),
      keepalive: true,
      credentials: 'same-origin'
    }).catch(function (erro) { console.warn('Lead não enviado: ' + erro.message); });

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({
      event: 'lead_whatsapp',
      nome: nome,
      telefone: telefone,
      origem: 'popup_formulario',
      origem_lp: LEAD.origemCrm
    }, tracking, {
      gtm_nome: nome,
      gtm_telefone: telefone,
      gtm_origem: LEAD.origemCrm,
      gtm_utm_source: tracking.utm_source,
      gtm_utm_medium: tracking.utm_medium,
      gtm_utm_campaign: tracking.utm_campaign,
      gtm_utm_content: tracking.utm_content,
      gtm_utm_term: tracking.utm_term,
      gtm_gclid: tracking.gclid,
      gtm_fbclid: tracking.fbclid
    }));
  }

  document.querySelectorAll('[data-lead]').forEach(function (form) {
    var status = form.querySelector('[aria-live]');

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var nome = form.querySelector('input[name="nome"]').value.replace(/\s+/g, ' ').trim().slice(0, 80);
      var campoTelefone = form.querySelector('input[name="telefone"]');
      var telefone = campoTelefone.value.trim();
      var campoArmadilha = form.querySelector('input[name="site"]');

      /* campo-armadilha preenchido = robô: finge que deu certo e não envia nada */
      if (campoArmadilha && campoArmadilha.value) {
        form.reset();
        var dialogoRobo = form.closest('dialog');
        if (dialogoRobo) { fecharDialogo(dialogoRobo); }
        return;
      }

      if (!nome || !telefone) {
        status.textContent = 'Preencha nome e telefone';
        (nome ? campoTelefone : form.querySelector('input[name="nome"]')).focus();
        return;
      }
      if (!/^\(\d{2}\)\s\d{5}-\d{4}$/.test(telefone)) {
        status.textContent = 'Telefone inválido. Use o formato (00) 00000-0000';
        campoTelefone.focus();
        return;
      }

      status.textContent = '';
      enviarLead(nome, telefone, campoArmadilha ? campoArmadilha.value : '');
      form.reset();

      var dialogo = form.closest('dialog');
      if (dialogo) { fecharDialogo(dialogo); }
    });
  });
})();

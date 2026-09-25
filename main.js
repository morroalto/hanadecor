/* ==========================================================================
   HANA DECOR — interações
   Vanilla JS, sem dependências. Seções: CONFIG · CABEÇALHO · MENU MOBILE ·
   REVEAL · FAIXAS DE FOTOS · FOTO AMPLIADA · SIMULADOR · LEADS
   ========================================================================== */

(function () {
  'use strict';

  /* ============ CONFIG DO FUNIL ============ */
  /* O navegador só fala com /api/lead. Token do CRM e URLs da planilha e do CRM ficam no
     servidor (api/lead.js + .env da VPS) — no site antigo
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

  /* a /bio/ não tem cabeçalho nem menu: cada bloco só roda se os elementos existirem */
  if (header) {
    var onScrollHeader = function () {
      header.classList.toggle('scrolled', window.scrollY > 24);
    };
    window.addEventListener('scroll', onScrollHeader, { passive: true });
    onScrollHeader();
  }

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
    if (!nav || !toggle) { return; }
    nav.classList.remove('open');
    header.classList.remove('menu-aberto');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menu');
    document.body.classList.remove('menu-open');
  }

  function openMenu() {
    if (!nav || !toggle) { return; }
    nav.classList.add('open');
    header.classList.add('menu-aberto');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Fechar menu');
    document.body.classList.add('menu-open');
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      if (nav.classList.contains('open')) { closeMenu(); } else { openMenu(); }
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a, button')) { closeMenu(); }
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && nav && nav.classList.contains('open')) {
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

  /* ============ FAIXAS DE FOTOS ============
     Sem JS a faixa rola no dedo e no trackpad. Faixa com data-auto vira carrossel lento e
     contínuo: as fotos ganham duas cópias (fora do leitor de tela e do Tab) e, ao completar
     uma volta, a posição recua uma volta inteira, sem salto visível. A pessoa rola quando
     quiser (arrasta com o mouse, desliza o dedo, rola de lado no trackpad), nos dois sentidos,
     sem fim; o carrossel para só enquanto ela rola e volta 1,5 s depois. Também para com
     foco de teclado, modal aberto e fora da tela. Com "reduzir movimento" nada anda e nada
     é copiado. Sem setas: pedido do Matheus em 2026-09-18 (spec R20). */
  var VELOCIDADE_CARROSSEL = 28; // px por segundo
  var RETOMA_APOS = 1500;        // ms depois da última interação

  // Foco só pausa o carrossel quando vem do teclado (Tab). O clique também foca o botão, e o
  // modal devolve o foco à foto ao fechar: sem este filtro o carrossel ficava parado depois de
  // abrir e fechar um modal com o mouse (teste CAR-07).
  var navegandoPorTeclado = false;
  document.addEventListener('keydown', function (e) { if (e.key === 'Tab') { navegandoPorTeclado = true; } }, true);
  document.addEventListener('pointerdown', function () { navegandoPorTeclado = false; }, true);

  document.querySelectorAll('[data-strip][data-auto]').forEach(function (strip) {
    var trilho = strip.querySelector('.strip-track');
    if (!trilho || trilho.children.length < 2 || reducedMotion.matches) { return; }

    // duas cópias: uma volta sempre cabe inteira, mesmo com poucas fotos em tela larga
    var originais = Array.prototype.slice.call(trilho.children);
    for (var copia = 0; copia < 2; copia++) {
      originais.forEach(function (item) {
        var clone = item.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.querySelectorAll('button, a').forEach(function (el) { el.setAttribute('tabindex', '-1'); });
        trilho.appendChild(clone);
      });
    }
    strip.classList.add('is-auto');

    /** Largura de uma volta: do começo da 1ª foto ao começo da 1ª cópia. */
    function volta() {
      return trilho.children[originais.length].offsetLeft - trilho.children[0].offsetLeft;
    }

    /** Mantém a posição longe das pontas, para rolar sem fim nos dois sentidos. */
    function darAVolta() {
      var v = volta();
      var max = trilho.scrollWidth - trilho.clientWidth;
      if (v <= 0) { return; }
      if (trilho.scrollLeft < 1) { trilho.scrollLeft += v; }
      else if (trilho.scrollLeft > max - 1) { trilho.scrollLeft -= v; }
    }

    // ---- quando parar ----
    var pausas = { interacao: false, foco: false, foraDaTela: true };
    var timerInteracao = 0;
    function interagiu() {
      pausas.interacao = true;
      clearTimeout(timerInteracao);
      timerInteracao = setTimeout(function () { pausas.interacao = false; }, RETOMA_APOS);
    }
    strip.addEventListener('focusin', function () { pausas.foco = navegandoPorTeclado; });
    strip.addEventListener('focusout', function (e) { if (!strip.contains(e.relatedTarget)) { pausas.foco = false; } });
    trilho.addEventListener('pointerdown', interagiu);
    trilho.addEventListener('touchmove', interagiu, { passive: true });
    trilho.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { interagiu(); }
    }, { passive: true });
    trilho.addEventListener('scroll', function () {
      if (pausas.interacao && !(arrasto && arrasto.ativo)) { darAVolta(); }
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entradas) {
        pausas.foraDaTela = !entradas[0].isIntersecting;
      }).observe(trilho);
    } else {
      pausas.foraDaTela = false;
    }

    // ---- arrastar com o mouse (dedo e trackpad já rolam nativamente) ----
    var arrasto = null;
    var acabouDeArrastar = false;
    trilho.addEventListener('dragstart', function (e) { e.preventDefault(); });
    trilho.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) { return; }
      arrasto = { x: e.clientX, inicio: trilho.scrollLeft, id: e.pointerId, ativo: false };
    });
    trilho.addEventListener('pointermove', function (e) {
      if (!arrasto || e.pointerId !== arrasto.id) { return; }
      var dx = e.clientX - arrasto.x;
      if (!arrasto.ativo && Math.abs(dx) < 6) { return; }
      if (!arrasto.ativo) {
        arrasto.ativo = true;
        trilho.setPointerCapture(e.pointerId);
        strip.classList.add('is-arrastando');
      }
      interagiu();
      var v = volta();
      var alvo = arrasto.inicio - dx;
      var max = trilho.scrollWidth - trilho.clientWidth;
      // passou de uma ponta: recomeça o arrasto uma volta adiante/atrás, sem salto
      if (v > 0 && alvo < 1) { arrasto.inicio += v; alvo += v; }
      else if (v > 0 && alvo > max - 1) { arrasto.inicio -= v; alvo -= v; }
      trilho.scrollLeft = alvo;
    });
    function soltar(e) {
      if (!arrasto || e.pointerId !== arrasto.id) { return; }
      acabouDeArrastar = arrasto.ativo;
      arrasto = null;
      strip.classList.remove('is-arrastando');
      setTimeout(function () { acabouDeArrastar = false; }, 0);
    }
    trilho.addEventListener('pointerup', soltar);
    trilho.addEventListener('pointercancel', soltar);
    // arrastar não é clicar: o clique que o navegador gera no fim do arrasto não abre o modal
    trilho.addEventListener('click', function (e) {
      if (acabouDeArrastar) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    function parado() {
      return pausas.interacao || pausas.foco || pausas.foraDaTela ||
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
  var lightboxImg = lightbox ? lightbox.querySelector('img') : null;

  document.addEventListener('click', function (event) {
    if (!lightbox) { return; }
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
  var pmImg = produtoModal ? produtoModal.querySelector('.pm-principal img') : null;
  var pmLegenda = produtoModal ? produtoModal.querySelector('.pm-legenda') : null;
  var pmThumbs = produtoModal ? produtoModal.querySelector('.pm-thumbs') : null;
  var pmLinha = produtoModal ? produtoModal.querySelector('.pm-linha') : null;
  var pmTitulo = produtoModal ? produtoModal.querySelector('.pm-titulo') : null;
  var pmDados = produtoModal ? produtoModal.querySelector('.pm-dados') : null;
  var pmAcoes = produtoModal ? produtoModal.querySelector('.pm-acoes') : null;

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
    if (alvo && produtoModal) { abrirProduto(alvo); }
  });

  /* ============ SIMULADOR ============ */
  var simulador = document.getElementById('simulador');

  document.addEventListener('click', function (event) {
    var gatilho = event.target.closest('[data-simulador]');
    if (!gatilho) { return; }
    event.preventDefault();
    /* botão de orçamento dentro do modal de produto: fecha o modal e devolve o foco ao seixo depois */
    var origem = gatilho;
    if (!simulador) { return; }
    if (produtoModal && produtoModal.open && produtoModal.contains(gatilho)) {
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

  function enviarLead(nome, telefone, armadilha, extra) {
    extra = extra || {};
    var tracking = getTracking();
    var texto = extra.mensagem !== undefined && extra.mensagem !== null ? extra.mensagem : LEAD.mensagem;
    var mensagem = texto + '\n\nNome: ' + nome + '\nWhatsApp: ' + telefone;

    /* abre o WhatsApp primeiro: precisa ficar dentro do gesto do usuário.
       noopener: a aba do WhatsApp não ganha acesso a esta página (window.opener) */
    /* a vitrine do catalogo (wa.me/c/) nao aceita ?text= — por isso o destino pode vir pronto */
    var destino = extra.url || 'https://wa.me/' + LEAD.whatsapp + '?text=' + encodeURIComponent(mensagem);
    window.open(destino, '_blank', 'noopener');

    /* um POST para a função do próprio site; ela valida e repassa à planilha e ao CRM */
    var lead = Object.assign({
      nome: nome,
      telefone: telefone,
      site: armadilha,
      pagina: extra.pagina || 'home',
      conheceu: extra.conheceu || ''
    }, tracking, {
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
      var campoConheceu = form.querySelector('[name="conheceu"]');
      enviarLead(nome, telefone, campoArmadilha ? campoArmadilha.value : '', {
        pagina: form.getAttribute('data-pagina') || 'home',
        conheceu: campoConheceu ? campoConheceu.value : '',
        mensagem: form.getAttribute('data-mensagem'),
        url: form.getAttribute('data-url')
      });
      form.reset();

      var dialogo = form.closest('dialog');
      if (dialogo) { fecharDialogo(dialogo); }
    });
  });
})();

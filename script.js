(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Al cargar (o recargar) la página siempre arranca arriba, sin ancla */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (location.hash) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  window.scrollTo(0, 0);
  window.addEventListener('load', function () { if (!location.hash) window.scrollTo(0, 0); });

  /* ---------- Router (#caso-review, #caso-lealtad, #caso-unid, #caso-empresas, o la home) ---------- */
  var views = Array.prototype.slice.call(document.querySelectorAll('.view'));
  var current = null;
  function route() {
    var h = (location.hash || '').replace('#', '');
    var target = views.filter(function (v) { return v.dataset.view === h; })[0];
    var anchor = null;
    if (!target) { target = views[0]; anchor = h ? document.getElementById(h) : null; }
    var changed = target !== current;
    if (changed) {
      views.forEach(function (v) { v.hidden = v !== target; });
      target.classList.remove('view-enter'); void target.offsetWidth; target.classList.add('view-enter');
      current = target;
      if (!anchor) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      setupToc(target);
    }
    // Al cambiar de vista el salto es inmediato; dentro de la misma vista, suave
    if (anchor) requestAnimationFrame(function () { anchor.scrollIntoView({ behavior: (changed || reduce) ? 'instant' : 'smooth' }); });
    document.title = target.dataset.view === 'home' ? 'María Eugenia Skrt' : (target.querySelector('h1').textContent + ' · María Eugenia Skrt');
  }
  // Enlaces internos dentro de un caso (TOC) no cambian de vista
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.toc a');
    if (!a) return;
    e.preventDefault();
    var el = document.getElementById(a.getAttribute('href').slice(1));
    if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });
  window.addEventListener('hashchange', route);

  /* ---------- Header que se esconde al bajar ---------- */
  var bar = document.getElementById('topbar');
  var lastY = window.scrollY;
  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    if (!menu.hidden) return;
    if (y > 240 && y > lastY + 4) bar.classList.add('is-hidden');
    else if (y < lastY - 4) bar.classList.remove('is-hidden');
    lastY = y;
  }, { passive: true });

  /* ---------- Menú ---------- */
  var menu = document.getElementById('menu');
  var menuBtn = document.getElementById('menu-btn');
  function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? (lang === 'en' ? 'Close' : 'Cerrar') : (lang === 'en' ? 'Menu' : 'Menú');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a[href^="#"]')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  /* ---------- Mesa: objetos que se arrastran, escoba, lápiz y mate ---------- */
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) root.classList.add('has-hover');
  var board = document.getElementById('board');
  var items = board ? Array.prototype.slice.call(board.querySelectorAll('.item')) : [];
  var zTop = 10;
  items.forEach(function (it, i) {
    it.style.setProperty('--i', i);
    it.dataset.ox = it.style.getPropertyValue('--x');
    it.dataset.oy = it.style.getPropertyValue('--y');
    it.dataset.or = it.style.getPropertyValue('--r');
    it.dataset.ow = it.style.getPropertyValue('--w');
  });
  if (board) requestAnimationFrame(function () { setTimeout(function () { board.classList.add('ready'); }, 150); });

  function place(it, x, y, r, w) { it.style.setProperty('--x', x); it.style.setProperty('--y', y); if (r != null) it.style.setProperty('--r', r); if (w) it.style.setProperty('--w', w); }

  // Arrastrar
  items.forEach(function (it) {
    it.addEventListener('pointerdown', function (e) {
      if (board.classList.contains('drawing') || e.button > 0) return;
      if (e.target.closest('button, a, textarea')) return;
      e.preventDefault();
      board.classList.remove('tidying');
      var br = board.getBoundingClientRect();
      var sx = e.clientX, sy = e.clientY, ox = it.offsetLeft, oy = it.offsetTop, moved = false;
      if (!it.classList.contains('paper')) it.style.zIndex = ++zTop;
      it.classList.add('grabbing');
      try { it.setPointerCapture(e.pointerId); } catch (err) {}
      function move(ev) {
        var dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        var nx = Math.max(-it.offsetWidth / 2, Math.min(br.width - it.offsetWidth / 2, ox + dx));
        var ny = Math.max(0, Math.min(br.height - 40, oy + dy));
        place(it, nx + 'px', ny + 'px');
      }
      function up() { it.classList.remove('grabbing'); it.removeEventListener('pointermove', move); it.removeEventListener('pointerup', up); it.removeEventListener('pointercancel', up); if (moved) { tidy = false; it.dataset.moved = '1'; setTimeout(function () { delete it.dataset.moved; }, 50); } else if (it.id === 'hl-pen') setHL(true); }
      it.addEventListener('pointermove', move); it.addEventListener('pointerup', up); it.addEventListener('pointercancel', up);
    });
  });

  // Escoba: ordena en dos columnas prolijas o vuelve a desparramar
  var tidy = false;
  var broom = document.getElementById('tool-broom');
  function sweep() {
    if (!board) return;
    board.classList.add('tidying');
    tidy = true;
    // Ordenar no borra lo resaltado (pedido de Eugenia, 2026-12-01)
    if (tidy) {
      items.forEach(function (it) {
        var t = (it.dataset.t || '').split(',');
        if (t.length >= 2) place(it, t[0], t[1], t[2] || '0deg', t[3]);
      });
    } else {
      items.forEach(function (it) {
        var x = parseFloat(it.dataset.ox) + (Math.random() * 3 - 1.5), y = parseFloat(it.dataset.oy) + (Math.random() * 3 - 1.5);
        place(it, x + '%', y + '%', (parseFloat(it.dataset.or) + Math.random() * 6 - 3).toFixed(1) + 'deg', it.dataset.ow);
      });
    }
    /* Euge no comenta el cambio de modo */
    setTimeout(function () { board.classList.remove('tidying'); }, 900);
  }
  if (broom) broom.addEventListener('click', sweep);

  // Lápiz: dibujar sobre la mesa
  var ink = document.getElementById('ink');
  var ctx = ink && ink.getContext ? ink.getContext('2d') : null;
  function sizeInk() {
    if (!ctx) return;
    // El resaltador cubre toda la página, no solo el hero
    // Se achica antes de medir: si no, el lienzo de una página larga (un caso) estira la home
    ink.style.height = '0px';
    var w = document.documentElement.clientWidth, h = document.documentElement.scrollHeight;
    var dpr = Math.min(2, window.devicePixelRatio || 1, 16000 / h);
    ink.style.width = w + 'px'; ink.style.height = h + 'px';
    var keep = null;
    try { if (ink.width) keep = ctx.getImageData(0, 0, ink.width, ink.height); } catch (e) {}
    ink.width = w * dpr; ink.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (keep) ctx.putImageData(keep, 0, 0);
  }
  function isAction(el) { return !!(el && el.closest && el.closest('a, button, input, textarea, select, label, [role="button"], .work-card, .zoomable, .skill, .skills-wrap')); }
  function clearInk() { if (ctx) ctx.clearRect(0, 0, ink.width, ink.height); }
  if (ctx) {
    sizeInk(); window.addEventListener('resize', sizeInk);
    // Si el contenido cambia de alto (imágenes, vistas), el lienzo acompaña
    var main = document.querySelector('main'), inkRaf = 0, lastH = 0;
    if (main && 'ResizeObserver' in window) new ResizeObserver(function () {
      var mh = main.offsetHeight; if (mh === lastH) return; lastH = mh;
      cancelAnimationFrame(inkRaf); inkRaf = requestAnimationFrame(sizeInk);
    }).observe(main);
    var drawing = false, lx = 0, ly = 0;
    // El lienzo no captura el mouse: se dibuja desde el documento, salvo sobre cards, botones y links
    document.addEventListener('pointerdown', function (e) {
      if (!root.classList.contains('hl-drawing') || e.button > 0 || isAction(e.target)) return;
      e.preventDefault();
      drawing = true; var r = ink.getBoundingClientRect(); lx = e.clientX - r.left; ly = e.clientY - r.top;
    });
    document.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      var r = ink.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      ctx.strokeStyle = '#b57bff';
      ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke();
      lx = x; ly = y;
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { document.addEventListener(ev, function () { drawing = false; }); });
  }
  // Resaltador: al tocarlo, resalta o dibuja sobre el hero
  var hlHint = document.getElementById('hl-hint');
  function setHL(on) {
    if (!board || !ctx) return;
    if (on) sizeInk();
    board.classList.toggle('drawing', on);
    root.classList.toggle('hl-on', on && fine);
    root.classList.toggle('hl-drawing', on);
    if (hlHint) hlHint.hidden = !on;
    placeCap(on);
  }
  // La tapa queda apoyada en el escritorio mientras se usa el resaltador; tocarla lo cierra
  var hlCap = document.getElementById('hl-cap');
  function placeCap(on) {
    if (!hlCap) return;
    if (!on) { hlCap.hidden = true; hlCap.setAttribute('tabindex', '-1'); return; }
    var pen = document.getElementById('hl-pen');
    if (pen && board) {
      var b = board.getBoundingClientRect(), p = pen.getBoundingClientRect();
      var w = Math.round(pen.offsetWidth * 120 / 231);
      hlCap.style.width = w + 'px';
      hlCap.style.left = Math.round(p.left - b.left + p.width / 2 - w / 2 + 18) + 'px';
      hlCap.style.top = Math.round(p.top - b.top + 6) + 'px';
      var r = parseFloat(getComputedStyle(pen).getPropertyValue('--r')) || 0;
      hlCap.style.transform = 'rotate(' + (r + 28) + 'deg)';
    }
    hlCap.hidden = false; hlCap.setAttribute('tabindex', '0');
  }
  if (hlCap) {
    hlCap.addEventListener('click', function () { setHL(false); });
    hlCap.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setHL(false); } });
  }
  // La herramienta en la mano: sigue al cursor con la punta en el punto exacto
  var hand = document.getElementById('hl-hand');
  function moveHand(x, y, down) { if (hand) hand.style.transform = 'translate(' + (x - 17.8) + 'px,' + y + 'px) rotate(' + (down ? 204 : 210) + 'deg)'; }
  if (hand) {
    var hx = 0, hy = 0;
    document.addEventListener('pointermove', function (e) {
      hx = e.clientX; hy = e.clientY;
      moveHand(hx, hy, e.buttons > 0);
      var act = isAction(e.target);
      hand.style.opacity = root.classList.contains('hl-drawing') && !act ? '1' : '0';
      root.classList.toggle('hl-over-action', act);
    });
    document.addEventListener('pointerdown', function (e) { if (root.classList.contains('hl-drawing') && !isAction(e.target)) moveHand(e.clientX, e.clientY, true); });
    document.addEventListener('pointerup', function (e) { moveHand(e.clientX, e.clientY, false); });
  }
  // Soltar el resaltador: tocando la tapa (o Escape, por accesibilidad de teclado)
  window.addEventListener('hashchange', function () { clearInk(); setTimeout(sizeInk, 60); });
  window.addEventListener('load', function () { sizeInk(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && board && board.classList.contains('drawing')) setHL(false); });
  var hlPen = document.getElementById('hl-pen');
  if (hlPen) { hlPen.setAttribute('tabindex', '0'); hlPen.setAttribute('role', 'button'); hlPen.setAttribute('aria-label', 'Resaltador'); hlPen.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setHL(true); } }); }

  // Mate
  var mateBtn = document.getElementById('tool-mate');
  if (mateBtn) mateBtn.addEventListener('click', function () {
    var r = mateBtn.getBoundingClientRect();
    goTo(r.left + r.width * .6, r.top + r.height * .7, 4200);
    /* Euge solo saluda en Proyectos */
  });

  // Contador de palabras: cuenta el texto real de la home
  var ccMode = 1;
  function ccUpdate() {
    var num = document.getElementById('cc-num'), unit = document.getElementById('cc-unit');
    if (!num) return;
    var home = document.querySelector('[data-view="home"]') || document.body;
    var txt = (home.innerText || '').replace(/\s+/g, ' ').trim();
    var en = lang === 'en';
    var n = ccMode ? Array.from(txt).length : (txt ? txt.split(' ').length : 0);
    num.textContent = n.toLocaleString(en ? 'en-US' : 'es-AR');
    unit.textContent = ccMode ? (en ? 'characters' : 'caracteres') : (en ? 'words' : 'palabras');
  }
  setTimeout(ccUpdate, 300);

  // Checklist de próximos pasos
  document.querySelectorAll('.todo button').forEach(function (b) {
    b.addEventListener('click', function () {
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    });
  });


  /* ---------- Bienvenida: un cursor tipo Figma muestra qué se puede hacer ---------- */
  (function () {
    var tc = document.getElementById('cur-tour'), tsay = document.getElementById('tour-say');
    var frame = board && board.querySelector('img[src$="cuaderno.webp"]');
    if (!fine || !tc || !frame || !hlPen) return;
    var cx = window.innerWidth * .55, cy = window.innerHeight + 40, stop = false, timers = [];
    function at(x, y) { cx = x; cy = y; tc.classList.toggle('flip', x > window.innerWidth - 330); tc.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
    function glide(x, y, ms, step, done) {
      var x0 = cx, y0 = cy, t0 = performance.now();
      (function f(now) {
        if (stop) return;
        var k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        at(x0 + (x - x0) * e, y0 + (y - y0) * e);
        if (step) step(e);
        if (k < 1) requestAnimationFrame(f); else if (done) done();
      })(t0);
    }
    function later(fn, ms) { timers.push(setTimeout(function () { if (!stop) fn(); }, ms)); }
    function speak(txt) { tsay.textContent = txt; tc.classList.add('talking'); }
    function end() { stop = true; timers.forEach(clearTimeout); tc.classList.remove('talking'); tc.classList.remove('show'); frame.classList.remove('grabbing'); }
    // Si la persona empieza a usar la mesa, el tour se corre
    // Si la persona agarra algo de la mesa, el tour se corre
    board.addEventListener('pointerdown', function () { if (started && !stop) end(); });
    var isEn = function () { return lang === 'en'; };
    // Arranca cuando la pestaña está a la vista y el hero se ve en pantalla
    var started = false;
    function tryStart() {
      if (started || document.hidden || document.getElementById('view-home').hidden) return;
      var b = board.getBoundingClientRect();
      if (b.bottom < window.innerHeight * .6 || b.top > window.innerHeight * .3) return;
      started = true; run();
    }
    document.addEventListener('visibilitychange', tryStart);
    window.addEventListener('scroll', tryStart, { passive: true });
    window.addEventListener('hashchange', function () { setTimeout(function () { if (document.getElementById('view-home').hidden) { if (started && !stop) { hlPen.classList.remove('tour-glow'); end(); } } else tryStart(); }, 0); });
    window.addEventListener('load', function () { setTimeout(tryStart, 600); });
    setTimeout(tryStart, 900);
    function run() { later(function () {
      var r = frame.getBoundingClientRect();
      at(r.left + r.width * .5, window.innerHeight + 30);
      tc.classList.add('show');
      glide(r.left + r.width * .16, r.top + r.height * .78, 1100, null, function () {
        speak(isEn() ? 'You can play with the objects' : 'Podés jugar con los elementos');
        later(function () {
          // Agarra el cuaderno y lo baja un poco
          frame.classList.add('grabbing');
          if (!frame.classList.contains('paper')) frame.style.zIndex = ++zTop;
          var ox = frame.offsetLeft, oy = frame.offsetTop, sx = cx, sy = cy, dx = 0, dy = 60;
          board.classList.remove('tidying');
          glide(sx + dx, sy + dy, 900, function (e) { place(frame, (ox + dx * e) + 'px', (oy + dy * e) + 'px'); }, function () {
            frame.classList.remove('grabbing');
            later(function () {
              tc.classList.remove('talking');
              var p = hlPen.getBoundingClientRect();
              glide(p.left + p.width * .6, p.top + p.height * .35, 900, null, function () {
                speak(isEn() ? 'Use the highlighter to mark whatever interests you most' : 'Usá el marcador para resaltar lo que más te interese');
                hlPen.classList.add('tour-glow');
                later(function () { hlPen.classList.remove('tour-glow'); end(); }, 5000);
              });
            }, 600);
          });
        }, 700);
      });
    }, 1400); }
  })();

  /* ---------- Cursores tipo Figma: "vos" y "Euge" ---------- */
  var me = document.getElementById('cur-me');
  var eu = document.getElementById('cur-euge');
  var euSay = document.getElementById('euge-say');
  var mx = -100, my = -100;
  var ex = window.innerWidth * .62, ey = window.innerHeight * .78, etx = ex, ety = ey, hold = 0;
  function goTo(x, y, ms) { etx = x; ety = y; hold = Date.now() + (ms || 2500); }
  var sayTimer = null;
  function say(txt, ms) {
    if (!euSay) return;
    euSay.textContent = txt;
    eu.classList.add('talking');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { eu.classList.remove('talking'); }, ms || 3600);
  }
  if (fine && me && eu && getComputedStyle(eu).display !== 'none') {
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY; me.classList.add('on');
      me.style.transform = 'translate(' + (mx + 16) + 'px,' + (my + 18) + 'px)';
    }, { passive: true });
    document.addEventListener('mouseleave', function () { me.classList.remove('on'); });

    function eugeZone() {
      var pa = document.getElementById('proyectos'), rows = pa && (pa.querySelector('.work') || pa.querySelector('.rows'));
      var W = window.innerWidth, H = window.innerHeight;
      if (!pa || !rows || !root.classList.contains('in-projects')) {
        // fuera de Proyectos: Euge anda por el margen derecho, sin tapar contenido
        var gl = Math.min(W - 260, Math.max(W * .5, (W + 1120) / 2 - 40));
        return { l: gl, r: Math.max(gl, W - 260), t: 120, b: H - 160 };
      }
      var pr = pa.getBoundingClientRect(), rr = rows.getBoundingClientRect();
      var l = Math.min(rr.right + 28, W - 260), r = Math.max(l, Math.min(pr.right, window.innerWidth) - 260);
      return { l: l, r: r, t: Math.max(pr.top, rr.top - 40), b: Math.max(rr.top, rr.bottom - 40) };
    }
    function pickTarget() {
      if (Date.now() < hold) return;
      var W = window.innerWidth, H = window.innerHeight;
      var z = eugeZone(); if (!z) return;
      etx = z.l + Math.random() * (z.r - z.l) * .7; ety = z.t + Math.random() * (z.b - z.t);
      // que no se pise con "vos"
      if (Math.abs(etx - mx) < 120 && Math.abs(ety - my) < 80) { etx += 180; }
      etx = Math.max(20, Math.min(W - 140, etx)); ety = Math.max(70, Math.min(H - 60, ety));
    }
    setInterval(pickTarget, 3200);
    var lastScroll = window.scrollY;
    window.addEventListener('scroll', function () { var d = window.scrollY - lastScroll; lastScroll = window.scrollY; ety -= d * .6; ey -= d * .6; }, { passive: true });
    (function loop() {
      var k = reduce ? 1 : .035;
      // Euge no sale del área de "Proyectos" y nunca pasa por encima de las cards
      var z = eugeZone();
      if (z && root.classList.contains('cur-on')) {
        etx = Math.max(z.l, Math.min(z.r, etx)); ety = Math.max(z.t, Math.min(z.b, ety));
        ex = Math.max(z.l, Math.min(z.r, ex)); ey = Math.max(z.t, Math.min(z.b, ey));
      }
      ex += (etx - ex) * k; ey += (ety - ey) * k;
      eu.style.transform = 'translate(' + ex.toFixed(1) + 'px,' + ey.toFixed(1) + 'px)';
      requestAnimationFrame(loop);
    })();
    // Los cursores solo aparecen mientras se recorre la sección "Proyectos"
    var proj = document.getElementById('proyectos'), greeted = false;
    // Los cursores aparecen recién con el primer scroll y quedan visibles en el inicio
    function curCheck() {
      var on = root.classList.contains('in-projects');
      if (on && !root.classList.contains('cur-on')) {
        root.classList.add('cur-on');
        var z0 = eugeZone(); if (z0) { ex = etx = z0.l + 20; ey = ety = (z0.t + z0.b) / 2; }
        if (!greeted) { greeted = true; setTimeout(function () { say(T('say.hi'), 5000); }, 400); }
      } else if (!on) root.classList.remove('cur-on');
    }
    window.addEventListener('scroll', curCheck, { passive: true });
    if (proj && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var on = en.isIntersecting && !document.getElementById('view-home').hidden;
          root.classList.toggle('in-projects', on);
          curCheck();
          if (on) {
            var r = proj.getBoundingClientRect();
            var z0 = eugeZone(); if (z0) { ex = etx = z0.l + 40; ey = ety = (z0.t + z0.b) / 2; }
            hold = 0;
          }
        });
      }, { rootMargin: '-25% 0px -25% 0px' }).observe(proj);
    }
  }

  /* ---------- Índice del caso ---------- */
  var tocObs = null;
  function setupToc(view) {
    if (tocObs) { tocObs.disconnect(); tocObs = null; }
    var links = Array.prototype.slice.call(view.querySelectorAll('.toc a'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    tocObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    links.forEach(function (a) { var s = document.getElementById(a.getAttribute('href').slice(1)); if (s) tocObs.observe(s); });
  }

  /* ---------- Lightbox ---------- */
  var lb = document.getElementById('lightbox');
  var lbImg = lb.querySelector('img');
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('img.zoomable');
    if (img) { lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt; lb.hidden = false; return; }
    if (!lb.hidden && (e.target === lb || e.target.id === 'lb-close' || e.target === lbImg)) lb.hidden = true;
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lb.hidden = true; });

  /* ---------- Copiar correo ---------- */
  var copyBtn = document.getElementById('copy-mail');
  copyBtn.addEventListener('click', function () {
    var val = document.getElementById('mail-val');
    var done = function () { var t = copyBtn.textContent; copyBtn.textContent = lang === 'en' ? 'Copied' : 'Copiado'; setTimeout(function () { copyBtn.textContent = t; }, 1600); };
    var select = function () { var r = document.createRange(); r.selectNodeContents(val); var s = getSelection(); s.removeAllRanges(); s.addRange(r); };
    try { navigator.clipboard.writeText(val.textContent).then(done, select); } catch (err) { select(); }
  });

  /* ---------- Idioma (home en ES / EN; los casos están en español) ---------- */
  var EN = {
    'hero.n4': 'Voice and tone', 'hero.n6': 'AI-ready style guides', 'hero.caption': 'My desk, seen from above',
    'bring.title': 'What I bring to a team', 'bring.sub': 'Practices and tools I use in every project.', 'bring.c4': 'Information architecture', 'bring.c5': 'AI-ready style guides', 'bring.c7': 'Facilitation',
    'nav.menu': 'Menu', 'nav.work': 'Projects',
    'cur.me': 'you', 'hero.folder': 'content skill', 'hero.f1': 'Glossary', 'hero.f2': 'Writing guide', 'hero.f3': 'Cognitive biases', 'hero.tidy': 'Tidy up the desk',
    'hero.name': 'Hi! I’m Euge', 'hero.todo': 'To-dos', 'hero.t1': 'Facilitate workshop', 'hero.t2': 'Analyze A/B test', 'hero.t3': 'Iterate onboarding step 3',
    'cook.title': 'Currently cooking', 'cook.p1': 'I’m researching tools for creativity and thinking at', 'cook.p2': ', in the Tools for Creativity program.',
    'st.lead': 'Everyday microcopy. Each piece is a moment where words do the work.',
    'st.empty': 'Nothing here yet', 'st.empty2': 'When you save a case study, you’ll find it in this list.', 'st.l.empty': 'Empty state', 'nav.about': 'About', 'nav.contact': 'Contact',
    'hero.title': 'I connect ideas, people and words to design products that add value',
    'hero.bio': "I combine systems thinking and creativity to turn business needs and complex information into digital products, brand narratives and scalable systems.",
    'hero.note': 'No process is linear',
    'cta.linkedin': 'Contact me on LinkedIn', 'cta.read': 'Read the case',
    'work.title': 'Projects', 'work.p1': 'Project 01', 'work.p2': 'Project 02',
    'work.t1': 'From financial data to stories of value',
    'work.t2': 'Loyalty program: designing trust',
    'work.cap1': 'programmed savings sign-ups during the review week',
    'work.d1': 'A personalized journey that quadrupled sign-ups for a banking product.',
    'work.d2': 'How we told 200,000 people they will get fewer benefits without breaking the bond.',
    'work.tag2': 'level 5 → 1', 'work.hand2': 'what do you read first?',
    'work.t3': 'One door, different industries', 'work.d3': 'We implemented a single sign-up and authentication solution for more than 30 companies.',
    'work.t4': 'Expanding access to business banking', 'work.d4': 'We digitized business account opening in Paraguay.', 'cta.behance': 'Read case on Behance ↗', 'cta.case': 'Read case →', 'chip.tests2': 'Concept testing', 'chip.journey': 'Communication journey', 'chip.b2b': 'B2B product', 'chip.usab': 'Usability testing',
    'chip.tone': 'Voice and tone', 'chip.tests': 'Moderated user interviews',
    'st.eyebrow': "Let's begin", 'st.title': "Let's tell good stories",
    'st.welcome': 'So glad you’re here!', 'st.welcome2': 'You can now browse the portfolio.',
    'st.l.search': 'Search', 'st.found': 'We found what you were looking for', 'st.found2': '1 result · María Eugenia Skrt',
    'st.l.mail': 'Email subject', 'st.inbox': 'Inbox', 'st.mail': 'You might find this interesting.', 'st.mail2': 'Two cases on how words move metrics…', 'st.mail3': 'Your weekly digest', 'st.yday': 'yesterday',
    'st.l.error': 'Error message', 'st.field': 'Email', 'st.error': 'Shall we try again? The domain is missing, e.g. .com',
    'st.l.push': 'Push notification', 'st.push': 'You have a new message', 'st.push2': '“Shall we talk this week?”', 'st.now': 'now',
    'about.title': 'About me', 'about.hand': 'Hi, I’m Euge',
    'about.p1': 'I’m Euge, a UX designer with a generalist profile and a specialization in Content.',
    'about.p4': 'I was born and raised in Entre Ríos. I’ve always been obsessed with words and well-told stories. I studied Literature at the University of Buenos Aires, specialized in Literary Theory and taught more than 300 high school students.',
    'about.p5': 'My first big design challenge came in the middle of the pandemic, without my knowing it. As a teacher, I found myself looking for ways to build online classes that would spark the interest of teenagers with little enthusiasm for <em>Martín Fierro</em>. I wanted to communicate better, catch their attention and make joining a Meet worthwhile. That’s how I discovered UX and found a new way to combine many of my interests: understanding people, solving problems, connecting ideas and creating experiences.',
    'about.p6': 'Since then, I’ve worked on projects for fintech, telecommunications and education.',
    'about.p2': 'In the teams I work with, I combine systems thinking and creativity to turn business needs into valuable solutions. I care about connecting strategy, research and design to build products that not only solve problems, but also surprise and, why not, move people.',
    'about.photo': 'photo 08 · with the Mac and the bookshelf behind',
    'cv.exp': 'Experience', 'cv.edu': 'Education', 'cv.lang': 'Languages', 'cv.skills': 'Skills', 'about.game': '<strong>How to play:</strong> grab a skill and use it as a paddle to get the ball into the circle.', 'about.score': 'Goals',
    'cv.e1': 'Content strategy, information architecture and scalable systems for digital products and experiences.',
    'cv.e2': 'Design and optimization of digital experiences, content systems and voice and tone.',
    'cv.e3': 'User research and content design for educational platforms.',
    'cv.r4': 'Language, Literature and Communication Theory teacher',
    'cv.e4': 'Planning and teaching curricula, institutional projects and group coordination.',
    'cv.ub': '· University diploma in UX Research', 'cv.uba': '· Teaching degree and BA in Literature',
    'cv.native': 'Native', 'cv.es': 'Spanish', 'cv.en': 'English', 'cv.it': 'Italian',
    'case.back': 'Back to work',
    'contact.title': 'Let’s talk!', 'contact.lead': 'If you think I could be a good fit for your team or you want to shape your project, write to me.',
    'contact.mail': 'Email', 'contact.copy': 'Copy', 'more.title': 'Other work', 'more.cta': 'Read the case on Behance', 'foot.made': 'I vibe coded this portfolio with Claude'
  };
  if (window.I18N_EN) Object.keys(window.I18N_EN).forEach(function (k) { EN[k] = window.I18N_EN[k]; });
  var ES = {};
  document.querySelectorAll('[data-i18n]').forEach(function (el) { ES[el.dataset.i18n] = el.textContent; });
  document.querySelectorAll('[data-i18n-html]').forEach(function (el) { ES[el.dataset.i18nHtml] = el.innerHTML; });
  document.querySelectorAll('[data-i18n-alt]').forEach(function (el) { ES[el.dataset.i18nAlt] = el.getAttribute('alt'); });
  document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { ES[el.dataset.i18nAria] = el.getAttribute('aria-label'); });
  var lang = 'es';
  var SAY = {
    es: { hi: '¡Qué lindo encontrarte por acá!', btnTidy: 'Ordenar', btnMess: 'Desordenar', tidy: 'Listo, ordenado. Por un rato.', mess: 'Con un poco de lío es mejor.', draw: 'Dale, dibujá lo que quieras.', drawOff: 'Guardo el lápiz.', mate: '¿Un mate mientras leés? Está recién cebado.', no: 'Bueno, igual te los dejo más abajo.' },
    en: { hi: 'So nice to find you here!', btnTidy: 'Tidy up', btnMess: 'Mess up', tidy: 'Done, all tidy. For a while.', mess: 'A little mess is better.', draw: 'Go ahead, draw anything.', drawOff: 'Putting the pencil away.', mate: 'Mate while you read? Freshly prepared.', no: 'Fine, I’ll leave them further down anyway.' }
  };
  function T(k) { return (SAY[lang] || SAY.es)[k.replace('say.', '')] || ''; }
  function setLang(l) {
    lang = l;
    var dict = l === 'en' ? EN : ES;
    document.querySelectorAll('[data-i18n]').forEach(function (el) { var v = dict[el.dataset.i18n]; if (v != null) el.textContent = v; });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) { var v = dict[el.dataset.i18nHtml]; if (v != null) el.innerHTML = v; });
    document.querySelectorAll('[data-i18n-alt]').forEach(function (el) { var v = dict[el.dataset.i18nAlt]; if (v != null) el.setAttribute('alt', v); });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { var v = dict[el.dataset.i18nAria]; if (v != null) el.setAttribute('aria-label', v); });
    var cur = document.querySelector('.view:not([hidden]) h1');
    document.title = cur ? cur.textContent + ' · María Eugenia Skrt' : 'María Eugenia Skrt';
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === l)); });
    root.lang = l;
    document.querySelectorAll('.tool').forEach(function (b) { var t = b.getAttribute('data-tip-' + l); if (t) b.setAttribute('aria-label', t); });
    if (menuBtn) menuBtn.textContent = menu.hidden ? (l === 'en' ? 'Menu' : 'Menú') : (l === 'en' ? 'Close' : 'Cerrar');
    ccUpdate();
    try { localStorage.setItem('lang', l); } catch (e) {}
  }
  document.querySelectorAll('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { setLang(b.dataset.lang); }); });
  // Idioma inicial: ?lang=en en la URL, si no el último elegido; por defecto español
  var startLang = null;
  try { var q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'es') startLang = q; } catch (e) {}
  if (!startLang) { try { startLang = localStorage.getItem('lang'); } catch (e) {} }
  if (startLang === 'en') setLang('en'); else root.lang = lang;

  route();
})();

/* Pistas: se apagan cuando la persona ya probó cada cosa */
(function () {
  function done(sel, ev) { document.querySelectorAll(sel).forEach(function (el) { el.addEventListener(ev, function () { el.classList.add('tried'); }, { once: true }); }); }
  done('.hl-pen', 'pointerdown'); done('.folder', 'pointerenter'); done('.todo', 'click'); done('.tool', 'click');
})();

/* Barra: marca la sección visible */
(function () {
  var links = document.querySelectorAll('.navlinks a[href^="#"]');
  if (!('IntersectionObserver' in window) || !links.length) return;
  var map = {}; links.forEach(function (a) { var el = document.querySelector(a.getAttribute('href')); if (el) map[el.id] = a; });
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { var a = map[e.target.id]; if (!a) return; if (e.isIntersecting) { links.forEach(function (l) { l.classList.remove('on'); }); a.classList.add('on'); } else a.classList.remove('on'); }); }, { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
})();

/* Video de la Review: se reproduce solo cuando está a la vista */
(function () {
  var v = document.getElementById('review-video');
  if (!v || !('IntersectionObserver' in window)) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) { if (!reduce) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } }
      else if (!v.paused) v.pause();
    });
  }, { threshold: 0.4 }).observe(v);
})();

/* Skills: chips que caen y se pueden arrastrar (Matter.js) */
(function () {
  var box = document.querySelector('.skills[data-chips]');
  if (!box || !window.Matter || !('IntersectionObserver' in window)) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // En mobile no hay juego: las skills se ven ordenadas y centradas
  if (window.matchMedia && window.matchMedia('(max-width: 760px)').matches) return;
  var M = window.Matter, chips = [].slice.call(box.querySelectorAll('.skill'));
  var engine, bodies = [], walls = [], W = 0, H = 0, running = false, raf = 0, drag = null, started = false;
  var wrap = box.parentNode, ballEl = wrap.querySelector('.sk-ball'), goalEl = wrap.querySelector('.sk-goal'), scoreEl = document.getElementById('sk-score');
  var ball = null, goal = { x: 0, y: 0, r: 34 }, BR = 11, score = 0, still = 0, scoring = false, spawnRight = true;

  function build() {
    var maxW = box.clientWidth - 16;
    chips.forEach(function (c) { if (c.offsetWidth > maxW) { c.style.whiteSpace = 'normal'; c.style.maxWidth = maxW + 'px'; c.style.borderRadius = '22px'; } });
    var sizes = chips.map(function (c) { return { w: c.offsetWidth, h: c.offsetHeight }; });
    box.classList.add('physics');
    W = box.clientWidth; H = box.clientHeight;
    engine = M.Engine.create(); engine.gravity.y = 1.1;
    var t = 60;
    walls = [
      M.Bodies.rectangle(W / 2, H + t / 2, W * 3, t, { isStatic: true }),
      M.Bodies.rectangle(-t / 2, H / 2 - 400, t, H * 3, { isStatic: true }),
      M.Bodies.rectangle(W + t / 2, H / 2 - 400, t, H * 3, { isStatic: true })
    ];
    bodies = chips.map(function (c, i) {
      var s = sizes[i];
      var x = Math.min(Math.max(s.w / 2 + 4, 30 + Math.random() * (W - 60)), W - s.w / 2 - 4);
      var b = M.Bodies.rectangle(x, -60 - i * 70, s.w, s.h, { chamfer: { radius: Math.min(s.h / 2 - 1, 22) }, restitution: .35, friction: .4, frictionAir: .012, density: .002 });
      M.Body.setAngle(b, (Math.random() - .5) * .9);
      b.el = c; b.w = s.w; b.h = s.h;
      return b;
    });
    M.Composite.add(engine.world, walls.concat(bodies));
    placeGoal();
    if (ballEl) {
      ball = M.Bodies.circle(0, -40, BR, { restitution: .5, friction: .02, frictionAir: .09, density: .001 });
      M.Composite.add(engine.world, ball);
      spawnBall();
    }
  }
  function placeGoal() {
    goal.r = W < 300 ? 28 : 34;
    goal.x = Math.round(W * .3); goal.y = Math.round(H * .4);
    if (goalEl) { goalEl.style.width = goalEl.style.height = goal.r * 2 + 'px'; goalEl.style.transform = 'translate(' + (goal.x - goal.r) + 'px,' + (goal.y - goal.r) + 'px)'; }
  }
  // Fin del juego: mensaje de éxito y las skills se ordenan para leerse bien
  var over = false;
  function endGame() {
    if (over) return;
    over = true; running = false; release();
    var help = wrap.querySelector('.sk-help [data-i18n-html]'), win = wrap.querySelector('.sk-win');
    if (help) help.hidden = true;
    wrap.classList.add('won');
    if (win) { win.hidden = false; win.classList.remove('out'); }
    var again = wrap.querySelector('.sk-again'); if (again) again.hidden = false;
    // Las skills se ordenan apenas aparece el toast; el toast dura 3 segundos
    arrange();
    winTimer = setTimeout(function () {
      if (win) win.classList.add('out');
      setTimeout(function () { if (win) win.hidden = true; if (!over) return; var ttl = wrap.querySelector('.sk-title'); if (ttl) ttl.hidden = false; }, 350);
    }, 3000);
  }
  // Jugar de nuevo: las skills vuelven a caer y aparece otra pelotita
  var winTimer = 0;
  function restart() {
    clearTimeout(winTimer);
    var help = wrap.querySelector('.sk-help [data-i18n-html]'), win = wrap.querySelector('.sk-win'), again = wrap.querySelector('.sk-again');
    if (help) help.hidden = false;
    if (win) { win.hidden = true; win.classList.remove('out'); }
    if (again) again.hidden = true;
    var ttl = wrap.querySelector('.sk-title'); if (ttl) ttl.hidden = true;
    wrap.classList.remove('won', 'done');
    if (goalEl) goalEl.classList.remove('hit');
    if (ballEl) ballEl.classList.remove('in');
    chips.forEach(function (c) { c.style.transition = ''; c.style.transform = ''; });
    if (engine) { M.Composite.clear(engine.world, false); M.Engine.clear(engine); }
    bodies = []; walls = []; ball = null; drag = null;
    over = false; running = false; last = 0;
    build(); play();
  }
  var againBtn = wrap.querySelector('.sk-again');
  if (againBtn) againBtn.addEventListener('click', restart);
  function arrange() {
    var first = chips.map(function (c) { return c.getBoundingClientRect(); });
    box.classList.remove('physics'); wrap.classList.add('done');
    chips.forEach(function (c) { c.style.transform = ''; c.style.whiteSpace = ''; c.style.maxWidth = ''; c.style.borderRadius = ''; });
    var last = chips.map(function (c) { return c.getBoundingClientRect(); });
    chips.forEach(function (c, i) {
      c.style.transition = 'none';
      c.style.transform = 'translate(' + (first[i].left - last[i].left) + 'px,' + (first[i].top - last[i].top) + 'px)';
    });
    void box.offsetWidth;
    chips.forEach(function (c, i) {
      c.style.transition = 'transform .7s cubic-bezier(.2,.8,.2,1) ' + (i * 40) + 'ms';
      c.style.transform = '';
    });
  }
  function spawnBall() {
    if (!ball) return;
    var x = spawnRight ? W * (.72 + Math.random() * .16) : W * (.08 + Math.random() * .1);
    spawnRight = !spawnRight;
    M.Body.setPosition(ball, { x: x, y: -BR - 4 });
    M.Body.setVelocity(ball, { x: 0, y: 0 });
    still = 0; scoring = false;
    if (ballEl) ballEl.classList.remove('in');
  }
  function checkBall(dt) {
    if (!ball || scoring) return;
    var dx = ball.position.x - goal.x, dy = ball.position.y - goal.y;
    if (Math.sqrt(dx * dx + dy * dy) < goal.r) {
      scoring = true;
      if (goalEl) goalEl.classList.add('hit');
      if (ballEl) ballEl.classList.add('in');
      M.Body.setStatic(ball, true);
      M.Body.setPosition(ball, { x: goal.x, y: goal.y });
      if (ballEl) ballEl.style.transform = 'translate(' + (goal.x - BR) + 'px,' + (goal.y - BR) + 'px)';
      endGame();
      return;
    }
    var sp = ball.speed;
    still = sp < .25 ? still + dt : 0;
    if (still > 2200 || ball.position.y > H + 60 || ball.position.x < -60 || ball.position.x > W + 60) spawnBall();
  }
  function draw() {
    bodies.forEach(function (b) {
      b.el.style.transform = 'translate(' + (b.position.x - b.w / 2) + 'px,' + (b.position.y - b.h / 2) + 'px) rotate(' + b.angle + 'rad)';
    });
    if (ball && ballEl) ballEl.style.transform = 'translate(' + (ball.position.x - BR) + 'px,' + (ball.position.y - BR) + 'px)';
  }
  var last = 0;
  function loop(ts) {
    if (over) { raf = 0; return; }
    var dt = last ? Math.min(ts - last, 32) : 16.7; last = ts;
    M.Engine.update(engine, dt);
    checkBall(dt);
    if (over) { raf = 0; return; }
    draw();
    raf = running ? requestAnimationFrame(loop) : 0;
  }
  function play() { if (!running && !over) { running = true; last = 0; raf = requestAnimationFrame(loop); } }
  function pause() { running = false; }

  function local(e) { var r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  box.addEventListener('pointerdown', function (e) {
    if (!started || over) return;
    var li = e.target.closest('.skill'); if (!li) return;
    var b = bodies.filter(function (x) { return x.el === li; })[0]; if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var p = local(e);
    var off = M.Vector.rotate(M.Vector.sub(p, b.position), -b.angle);
    drag = M.Constraint.create({ pointA: p, bodyB: b, pointB: M.Vector.rotate(off, b.angle), stiffness: .2, damping: .1, length: 0 });
    drag.off = off;
    M.Composite.add(engine.world, drag);
    li.classList.add('grab');
    try { box.setPointerCapture(e.pointerId); } catch (err) {}
    play();
  });
  box.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var p = local(e);
    drag.pointA = { x: Math.max(0, Math.min(W, p.x)), y: Math.max(-40, Math.min(H, p.y)) };
    drag.pointB = M.Vector.rotate(drag.off, drag.bodyB.angle);
  });
  function release() {
    if (!drag || !engine) return;
    drag.bodyB.el.classList.remove('grab');
    M.Composite.remove(engine.world, drag); drag = null;
  }
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);

  new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) { if (!started) { started = true; build(); } play(); }
      else pause();
    });
  }, { threshold: 0.35 }).observe(box);

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (!started || over) return;
      var nW = box.clientWidth, nH = box.clientHeight;
      if (nW === W && nH === H) return;
      var t = 60; W = nW; H = nH;
      M.Body.setPosition(walls[0], { x: W / 2, y: H + t / 2 });
      M.Body.setPosition(walls[2], { x: W + t / 2, y: H / 2 - 400 });
      placeGoal();
      bodies.forEach(function (b) { if (b.position.x > W - 10) M.Body.setPosition(b, { x: W - b.w / 2 - 4, y: b.position.y - 40 }); });
      play();
    }, 150);
  });
})();

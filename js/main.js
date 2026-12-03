/* El Caserío de Fatás — interacciones (demo Upscall, v2). Sin dependencias. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const WA_NUM = '34684091196'; // [PENDIENTE] confirmar WhatsApp de reservas
  const wa = txt => `https://wa.me/${WA_NUM}?text=${encodeURIComponent(txt)}`;

  /* ---------- Intro portada: misma lógica que La Hacienda de María ---------- */
  const root = document.documentElement;
  const heroImage = $('.hero__img');
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const imgReady = new Promise(resolve => {
    if (!heroImage || heroImage.complete) resolve();
    else {
      heroImage.addEventListener('load', resolve, { once: true });
      heroImage.addEventListener('error', resolve, { once: true });
    }
  });
  const revealHero = () => requestAnimationFrame(() => root.classList.add('loaded'));
  Promise.all([fontsReady, imgReady]).then(revealHero).catch(revealHero);
  setTimeout(revealHero, 2200);

  /* ---------- apariciones (se observa el padre: un elemento recortado al 100 % no cuenta como visible) ---------- */
  const groups = new Map();
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    (groups.get(en.target) || []).forEach(el => el.classList.add('is-in'));
    io.unobserve(en.target);
  }), { rootMargin: '0px 0px -6% 0px', threshold: 0 });
  const watch = (el, by) => { if (!groups.has(by)) { groups.set(by, []); io.observe(by); } groups.get(by).push(el); };
  $$('[data-reveal]').forEach(el => {
    const sibs = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
    const i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--d', `${Math.min(i, 6) * 0.08}s`);
    watch(el, el.parentElement);
  });
  $$('[data-clip]').forEach(el => watch(el, el.parentElement));

  /* ---------- nav ---------- */
  const nav = $('[data-nav]');
  let lastY = scrollY, scrollRaf = 0;
  const updateNav = () => {
    scrollRaf = 0;
    const y = window.scrollY;
    nav.classList.toggle('is-solid', y > window.innerHeight * 0.75);
    if (y > lastY + 6 && y > window.innerHeight && !document.body.classList.contains('menu-open')) nav.classList.add('is-hidden');
    else if (y < lastY - 6) nav.classList.remove('is-hidden');
    lastY = y;
  };
  const onScroll = () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(updateNav); };
  addEventListener('scroll', onScroll, { passive: true }); updateNav();

  /* ---------- menú móvil ---------- */
  const burger = $('[data-burger]'), menu = $('[data-menu]');
  const setMenu = open => {
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    document.body.classList.toggle('menu-open', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 800); }
  };
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) setMenu(false); });

  /* ---------- habitaciones: carrusel automático + flechas + swipe ---------- */
  $$('[data-slides]').forEach((box, k) => {
    const slides = $$('.slide', box), dots = $$('.room__dots i', box);
    if (slides.length < 2) return;
    let i = Math.max(0, slides.findIndex(s => s.classList.contains('is-on')));
    let timer = null, visible = false, hover = false, interactionPause = false;
    const go = n => {
      slides[i].classList.remove('is-on'); if (dots[i]) dots[i].classList.remove('is-on');
      i = (n + slides.length) % slides.length;
      slides[i].classList.add('is-on'); if (dots[i]) dots[i].classList.add('is-on');
    };
    const stop = () => { clearInterval(timer); timer = null; };
    const start = () => {
      if (timer || !visible || hover || interactionPause || reduce) return;
      timer = setInterval(() => go(i + 1), 3400);
    };
    const restartSoon = () => {
      stop(); interactionPause = true;
      setTimeout(() => { interactionPause = false; start(); }, 4200);
    };
    const prev = $('.room__arrow--prev', box), next = $('.room__arrow--next', box);
    prev && prev.addEventListener('click', () => { go(i - 1); restartSoon(); });
    next && next.addEventListener('click', () => { go(i + 1); restartSoon(); });
    let startX = 0, startY = 0;
    box.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      startX = e.clientX; startY = e.clientY;
    }, { passive: true });
    box.addEventListener('pointerup', e => {
      if (e.target.closest('button') || !startX) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        go(i + (dx < 0 ? 1 : -1)); restartSoon();
      }
      startX = startY = 0;
    }, { passive: true });
    box.addEventListener('pointercancel', () => { startX = startY = 0; });
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) setTimeout(start, k * 350); else stop();
    }, { threshold: .3 }).observe(box);
    if (canHover) {
      box.addEventListener('mouseenter', () => { hover = true; stop(); });
      box.addEventListener('mouseleave', () => { hover = false; start(); });
    }
  });

  /* ---------- cintas en bucle (galería y reseñas): se mueven solas, pausa al pasar el ratón, arrastrables ---------- */
  let suppressClick = false;
  $$('[data-loop]').forEach(loop => {
    const track = $('[data-loop-track]', loop);
    const speed = parseFloat(loop.dataset.speed || '0.4'); // px por fotograma a 60 fps; negativo = hacia la derecha
    [...track.children].forEach(n => {
      const c = n.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1;
      $$('a,button', c).forEach(x => x.tabIndex = -1);
      track.appendChild(c);
    });
    let W = 0, x = 0, paused = false, onScreen = false, dragging = false, startX = 0, startPos = 0, moved = 0, resumeT = null, last = 0;
    const measure = () => { W = track.scrollWidth / 2; if (speed < 0 && x === 0) x = -W / 2; };
    const wrap = () => { if (W) { while (x <= -W) x += W; while (x > 0) x -= W; } };
    const paint = () => { track.style.transform = `translate3d(${x}px,0,0)`; };
    measure(); addEventListener('resize', measure); addEventListener('load', measure);
    let raf = 0;
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0; last = 0; loop.classList.remove('is-running');
    };
    const tick = t => {
      raf = 0;
      if (document.hidden || !onScreen || paused || dragging || reduce) { stop(); return; }
      const dt = last ? Math.min(2, (t - last) / 16.67) : 1;
      last = t; x -= speed * dt; wrap(); paint();
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf || document.hidden || !onScreen || paused || dragging || reduce) return;
      loop.classList.add('is-running');
      raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(([en]) => {
      onScreen = en.isIntersecting;
      onScreen ? start() : stop();
    }, { rootMargin: '80px 0px' }).observe(loop);
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    if (canHover) {
      loop.addEventListener('mouseenter', () => { paused = true; stop(); });
      loop.addEventListener('mouseleave', () => { paused = false; start(); });
    }
    loop.addEventListener('pointerdown', e => {
      dragging = true; stop(); moved = 0; startX = e.clientX; startPos = x; clearTimeout(resumeT); loop.__pid = e.pointerId;
    });
    loop.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX; moved = Math.max(moved, Math.abs(dx));
      if (moved > 6 && !loop.classList.contains('is-drag')) { loop.classList.add('is-drag'); try { loop.setPointerCapture(loop.__pid); } catch (_) {} }
      x = startPos + dx; wrap(); paint();
    });
    const end = () => {
      if (!dragging) return;
      dragging = false; loop.classList.remove('is-drag');
      if (moved > 6) { suppressClick = true; setTimeout(() => suppressClick = false, 60); }
      if (!canHover) { paused = true; resumeT = setTimeout(() => { paused = false; start(); }, 1800); } else start();
    };
    loop.addEventListener('pointerup', end); loop.addEventListener('pointercancel', end); loop.addEventListener('lostpointercapture', end);
    loop.addEventListener('dragstart', e => e.preventDefault());
  });

  /* ---------- visor a pantalla completa (flechas, teclado y swipe) ---------- */
  const lb = $('[data-lb]'), lbImg = $('[data-lb-img]'), lbCap = $('[data-lb-cap]');
  const origs = $$('[data-lb-item]').filter(b => b.getAttribute('aria-hidden') !== 'true' && !b.closest('[aria-hidden="true"]'));
  const items = origs.sort((a, b) => a.dataset.lbItem - b.dataset.lbItem);
  let cur = 0, lastFocus = null;
  const show = i => { cur = (i + items.length) % items.length; const it = items[cur]; lbImg.src = it.dataset.full; lbImg.alt = it.dataset.cap; lbCap.textContent = `${cur + 1} / ${items.length} · ${it.dataset.cap}`; };
  const open = i => { lastFocus = document.activeElement; show(i); lb.hidden = false; document.documentElement.style.overflow = 'hidden'; $('[data-lb-close]').focus(); };
  const close = () => { lb.hidden = true; document.documentElement.style.overflow = ''; lastFocus && lastFocus.focus && lastFocus.focus(); };
  $$('[data-lb-item]').forEach(b => b.addEventListener('click', () => { if (!suppressClick) open(+b.dataset.lbItem); }));
  $('[data-lb-close]').addEventListener('click', close);
  $('[data-lb-prev]').addEventListener('click', () => show(cur - 1));
  $('[data-lb-next]').addEventListener('click', () => show(cur + 1));
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') show(cur + 1);
    if (e.key === 'ArrowLeft') show(cur - 1);
  });
  let tx = 0;
  lb.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 45) show(cur + (dx < 0 ? 1 : -1)); });

  /* ---------- temporadas ---------- */
  // Chrome no siempre dispara la carga diferida dentro de un carril con scroll horizontal: se fuerza al acercarse.
  new IntersectionObserver((ens, ob) => { if (ens[0].isIntersecting) { $$('.act img').forEach(i => i.loading = 'eager'); ob.disconnect(); } }, { rootMargin: '600px 0px' }).observe($('.seasons'));
  const sea = $('.seasons'), btns = $$('[data-season-btn]');
  const setSeason = s => {
    sea.dataset.season = s;
    btns.forEach(b => { const on = b.dataset.seasonBtn === s; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    $$('[data-season-panel]').forEach(p => { const on = p.dataset.seasonPanel === s; p.hidden = !on; p.classList.toggle('is-on', on); });
  };
  btns.forEach(b => {
    b.addEventListener('click', () => setSeason(b.dataset.seasonBtn));
    b.addEventListener('keydown', e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; const o = btns.find(x => x !== b); o.focus(); setSeason(o.dataset.seasonBtn); });
  });
  const m = new Date().getMonth();
  if (m >= 4 && m <= 9) setSeason('verano');

  /* ---------- formulario → WhatsApp ---------- */
  const f = $('[data-bform]');
  if (f) {
    const iso = d => d.toISOString().slice(0, 10);
    f.in.min = iso(new Date()); f.out.min = iso(new Date(Date.now() + 864e5));
    f.in.addEventListener('change', () => {
      if (!f.in.value) return;
      const d = new Date(f.in.value); d.setDate(d.getDate() + 1);
      f.out.min = iso(d);
      if (!f.out.value || f.out.value <= f.in.value) f.out.value = iso(d);
    });
    const fmt = v => v.split('-').reverse().join('/');
    f.addEventListener('submit', e => {
      e.preventDefault();
      const err = $('[data-bform-err]', f);
      if (!f.in.value || !f.out.value) { err.textContent = 'Elige las fechas de llegada y salida.'; return; }
      if (f.out.value <= f.in.value) { err.textContent = 'La salida tiene que ser después de la llegada.'; return; }
      err.textContent = '';
      const n = Math.round((new Date(f.out.value) - new Date(f.in.value)) / 864e5), ni = +f.ni.value;
      const txt = `Hola, os escribo desde vuestra web. Me gustaría reservar en El Caserío de Fatás:\n\n` +
        `• Llegada: ${fmt(f.in.value)}\n• Salida: ${fmt(f.out.value)} (${n} noche${n > 1 ? 's' : ''})\n` +
        `• Personas: ${f.ad.value} adulto${f.ad.value > 1 ? 's' : ''}${ni ? ` y ${ni} niño${ni > 1 ? 's' : ''}` : ''}\n` +
        `• Alojamiento: ${f.tipo.value}\n\n¿Tenéis disponibilidad? ¿Qué precio sería? Gracias.`;
      window.open(wa(txt), '_blank', 'noopener');
    });
  }
})();

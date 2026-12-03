/* El Caserío de Fatás — interacciones (demo Upscall) */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const desktop = () => innerWidth >= 900;
  const WA_NUM = '34684091196'; // [PENDIENTE] confirmar WhatsApp de reservas
  const wa = txt => `https://wa.me/${WA_NUM}?text=${encodeURIComponent(txt)}`;

  /* ---------- hero: entrada ---------- */
  const hero = $('.hero');
  requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('is-ready')));

  /* ---------- reveals con IntersectionObserver (no dependen de GSAP) ---------- */
  // Se observa un "testigo" sin recortar (el padre), porque un elemento con clip-path al 100%
  // no cuenta como visible para IntersectionObserver en Chrome.
  const groups = new Map();
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      (groups.get(en.target) || []).forEach(el => el.classList.add('is-in'));
      io.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
  const watch = (el, by) => { if (!groups.has(by)) { groups.set(by, []); io.observe(by); } groups.get(by).push(el); };
  // escalonado: hermanos con data-reveal reciben retardo creciente
  $$('[data-reveal]').forEach(el => {
    const sibs = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
    const i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--d', `${Math.min(i, 6) * 0.08}s`);
    watch(el, el.parentElement);
  });
  $$('[data-clip]').forEach(el => watch(el, el.parentElement));

  /* ---------- nav: sólida al bajar, se esconde al bajar rápido ---------- */
  const nav = $('[data-nav]');
  let lastY = 0;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('is-solid', y > innerHeight * 0.6);
    nav.classList.toggle('is-hidden', y > lastY + 4 && y > innerHeight && !document.body.classList.contains('menu-open'));
    if (y < lastY - 4) nav.classList.remove('is-hidden');
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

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

  /* ---------- frase que se "escribe" con el scroll ---------- */
  const st = $('[data-words]');
  if (st) {
    st.innerHTML = st.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
    const words = $$('.w', st);
    const paint = () => {
      const r = st.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    };
    if (reduce) words.forEach(w => w.classList.add('on'));
    else { addEventListener('scroll', paint, { passive: true }); paint(); }
  }

  /* ---------- temporadas ---------- */
  const sea = $('.seasons');
  const btns = $$('[data-season-btn]');
  const setSeason = s => {
    sea.dataset.season = s;
    btns.forEach(b => { const on = b.dataset.seasonBtn === s; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    $$('[data-season-img]').forEach(im => im.classList.toggle('is-on', im.dataset.seasonImg === s));
    $$('[data-season-panel]').forEach(p => { const on = p.dataset.seasonPanel === s; p.hidden = !on; p.classList.toggle('is-on', on); });
  };
  btns.forEach(b => {
    b.addEventListener('click', () => setSeason(b.dataset.seasonBtn));
    b.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const o = btns.find(x => x !== b); o.focus(); setSeason(o.dataset.seasonBtn);
    });
  });
  // en verano (mayo-octubre) se abre por defecto la pestaña de verano
  const m = new Date().getMonth();
  if (m >= 4 && m <= 9) setSeason('verano');

  /* ---------- WhatsApp: mensajes por tipo de habitación ---------- */
  $$('[data-wa-type]').forEach(a => {
    a.href = wa(`Hola, os escribo desde vuestra web. Me interesa la opción "${a.dataset.waType}" en El Caserío de Fatás. ¿Tenéis disponibilidad? Mis fechas serían: `);
  });

  /* ---------- formulario de reserva → WhatsApp ---------- */
  const f = $('[data-bform]');
  if (f) {
    const iso = d => d.toISOString().slice(0, 10);
    const today = new Date(); const tmr = new Date(Date.now() + 864e5);
    f.in.min = iso(today); f.out.min = iso(tmr);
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
      const n = Math.round((new Date(f.out.value) - new Date(f.in.value)) / 864e5);
      const ni = +f.ni.value;
      const txt = `Hola, os escribo desde vuestra web. Me gustaría reservar en El Caserío de Fatás:\n\n` +
        `• Llegada: ${fmt(f.in.value)}\n• Salida: ${fmt(f.out.value)} (${n} noche${n > 1 ? 's' : ''})\n` +
        `• Personas: ${f.ad.value} adulto${f.ad.value > 1 ? 's' : ''}${ni ? ` y ${ni} niño${ni > 1 ? 's' : ''}` : ''}\n` +
        `• Alojamiento: ${f.tipo.value}\n\n¿Tenéis disponibilidad? ¿Qué precio sería? Gracias.`;
      window.open(wa(txt), '_blank', 'noopener');
    });
  }

  /* ---------- lightbox ---------- */
  const lb = $('[data-lb]'), lbImg = $('[data-lb-img]'), lbCap = $('[data-lb-cap]');
  const items = $$('[data-lb-item]');
  let cur = 0, lastFocus = null;
  const show = i => {
    cur = (i + items.length) % items.length;
    const it = items[cur];
    lbImg.src = it.dataset.full; lbImg.alt = it.dataset.cap; lbCap.textContent = `${cur + 1} / ${items.length} · ${it.dataset.cap}`;
  };
  const open = i => { lastFocus = document.activeElement; show(i); lb.hidden = false; document.documentElement.style.overflow = 'hidden'; lenis && lenis.stop(); $('[data-lb-close]').focus(); };
  const close = () => { lb.hidden = true; document.documentElement.style.overflow = ''; lenis && lenis.start(); lastFocus && lastFocus.focus(); };
  items.forEach((it, i) => $('button', it).addEventListener('click', () => { if (!dragMoved) open(i); }));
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
  lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); });

  /* ---------- rail en móvil: barra de progreso nativa ---------- */
  const rail = $('[data-rail]'), prog = $('[data-rail-progress]');
  let dragMoved = false;
  const railProg = () => { const max = rail.scrollWidth - rail.clientWidth; prog.style.transform = `scaleX(${Math.max(.08, max ? rail.scrollLeft / max : 0)})`; };
  rail.addEventListener('scroll', railProg, { passive: true });

  /* ---------- contador de la nota ---------- */
  const cnt = $('[data-count]');
  if (cnt && !reduce) {
    const ioC = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return; ioC.disconnect();
      const to = parseFloat(cnt.dataset.count), t0 = performance.now();
      const step = t => { const p = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - p, 4); cnt.textContent = (to * e).toFixed(1).replace('.', ','); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, { threshold: .6 });
    ioC.observe(cnt);
  }

  /* ---------- GSAP (si carga): scroll cinemático ---------- */
  let lenis = null;
  const boot = () => {
    if (reduce || !window.gsap || !window.ScrollTrigger) { document.documentElement.classList.add('no-pin'); return; }
    gsap.registerPlugin(ScrollTrigger);

    // Lenis solo en escritorio con ratón (en iOS/Android, scroll nativo)
    if (!touch && window.Lenis) {
      lenis = new Lenis({ duration: 1.1, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
      $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
        const id = a.getAttribute('href'); if (id.length < 2) return;
        const t = $(id); if (!t) return; e.preventDefault(); lenis.scrollTo(t, { offset: id === '#inicio' ? 0 : -20 });
      }));
    }

    // hero: la foto se aleja y el texto sube al hacer scroll
    gsap.to('.hero__img', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero__inner', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '35% top', end: 'bottom top', scrub: true } });

    // momento Oroel: la ventana se abre a pantalla completa
    const oroelFrame = $('[data-oroel-frame]');
    gsap.timeline({ scrollTrigger: { trigger: '.oroel', start: 'top top', end: () => `+=${innerHeight * (desktop() ? 1.1 : .8)}`, scrub: .6, pin: '[data-oroel]', anticipatePin: 1 } })
      .fromTo(oroelFrame, { clipPath: 'inset(14% 9% 14% 9% round 22px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none' }, 0)
      .fromTo('.oroel__img', { scale: 1.2 }, { scale: 1, ease: 'none' }, 0)
      .fromTo('.oroel__copy', { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, ease: 'none' }, .15);

    // parallax suave en fotos marcadas (solo escritorio)
    if (desktop()) {
      $$('[data-par]').forEach(img => {
        gsap.fromTo(img, { yPercent: -parseFloat(img.dataset.par) }, { yPercent: parseFloat(img.dataset.par), ease: 'none', scrollTrigger: { trigger: img.closest('figure'), start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    }

    // galería: en escritorio el scroll vertical la desplaza en horizontal
    const track = $('[data-rail-track]');
    ScrollTrigger.matchMedia({
      '(min-width: 900px)': () => {
        const sec = $('#galeria'); sec.classList.add('is-pinned');
        const dist = () => track.scrollWidth - innerWidth;
        const tw = gsap.to(track, {
          x: () => -dist(), ease: 'none',
          scrollTrigger: { trigger: sec, start: 'top top', end: () => `+=${dist()}`, scrub: .8, pin: true, invalidateOnRefresh: true, anticipatePin: 1,
            onUpdate: s => { prog.style.transform = `scaleX(${Math.max(.08, s.progress)})`; } }
        });
        return () => { sec.classList.remove('is-pinned'); tw.scrollTrigger && tw.scrollTrigger.kill(); tw.kill(); gsap.set(track, { x: 0 }); };
      }
    });

    // reseñas: deriva vertical ligera de la columna par (escritorio)
    if (desktop()) gsap.fromTo('.q:nth-child(even)', { y: 60 }, { y: -40, ease: 'none', scrollTrigger: { trigger: '.quotes', start: 'top bottom', end: 'bottom top', scrub: true } });

    // cierre: la foto se acerca
    gsap.fromTo('.final__img', { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.final', start: 'top bottom', end: 'bottom bottom', scrub: true } });

    addEventListener('load', () => ScrollTrigger.refresh());
  };
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot, { once: true });
})();

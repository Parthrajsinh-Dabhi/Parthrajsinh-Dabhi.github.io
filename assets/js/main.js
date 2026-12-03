/* Portfolio UI: nav, reveal, counters, tilt, galleries, skill sphere. No dependencies. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ---------- nav: scrolled state, progress bar, active link ---------- */
  const nav = $('.nav');
  const bar = $('.progress-bar');
  const links = $$('.nav-links a[href^="#"]');
  const sections = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
  let ticking = false;
  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle('scrolled', y > 20);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    let current = null;
    for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.35) current = s.id;
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current && !a.classList.contains('nav-cta')));
    ticking = false;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  const burger = $('#burger'), menu = $('#nav-links');
  burger.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    burger.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
  });
  menu.addEventListener('click', e => {
    if (e.target.closest('a')) { menu.classList.remove('open'); burger.classList.remove('open'); burger.setAttribute('aria-expanded', false); }
  });

  /* ---------- cursor glow ---------- */
  const glow = $('.cursor-glow');
  if (finePointer && !reduced) {
    addEventListener('pointermove', e => {
      glow.style.opacity = 1;
      glow.style.transform = `translate3d(${e.clientX - 260}px, ${e.clientY - 260}px, 0)`;
    }, { passive: true });
    glow.style.left = glow.style.top = '0px';
  }

  /* ---------- reveal on scroll + counters + meters ---------- */
  function countUp(el) {
    const target = +el.dataset.count;
    if (reduced) { el.textContent = target.toLocaleString('en-US'); return; }
    const dur = 1600, t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(target * e).toLocaleString('en-US');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      el.classList.add('in');
      $$('[data-count]', el).forEach(countUp);
      $$('.meter i', el).forEach(i => { i.style.width = i.dataset.w + '%'; });
      io.unobserve(el);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  if (!reduced) $$('[data-count]').forEach(el => { el.textContent = '0'; });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------- typed roles ---------- */
  const typed = $('#typed');
  const roles = [
    'memory layers for AI agents',
    'forecasting models',
    'decision tools for energy markets',
    'Power BI dashboards',
    'full-stack web apps',
    'a startup and a community',
  ];
  if (typed && !reduced) {
    let r = 0, i = roles[0].length, del = true;
    const tick = () => {
      if (del) { i--; if (i <= 0) { del = false; r = (r + 1) % roles.length; } }
      else { i++; if (i >= roles[r].length) { del = true; typed.textContent = roles[r]; return setTimeout(tick, 2200); } }
      typed.textContent = roles[r].slice(0, Math.max(0, i)) || '​';
      setTimeout(tick, del ? 28 : 55);
    };
    setTimeout(tick, 2600);
  }

  /* ---------- 3D tilt for cards ---------- */
  function tilt(el, max = 7) {
    const g = $('.glare', el);
    let raf = 0;
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.transform = `perspective(1000px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max}deg) translateZ(0)`;
        if (g) g.style.background = `radial-gradient(600px circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,.07), transparent 40%)`;
      });
    });
    el.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); el.style.transform = ''; });
  }
  if (finePointer && !reduced) {
    $$('.tilt').forEach(el => tilt(el));
    $$('.project').forEach(el => tilt(el, 2.2));
    const card = $('#id-card');
    if (card) tilt(card, 16);
    $$('.id-card .glare').forEach(g => g.style.opacity = 1);
  }

  /* ---------- magnetic buttons ---------- */
  if (finePointer && !reduced) {
    $$('.magnetic').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* ---------- marquee: duplicate for seamless loop ---------- */
  const track = $('#marquee-track');
  if (track) track.innerHTML += track.innerHTML;

  /* ---------- project filters ---------- */
  const filters = $$('.filter');
  filters.forEach(f => f.addEventListener('click', () => {
    filters.forEach(x => x.classList.toggle('active', x === f));
    const cat = f.dataset.filter;
    $$('.project').forEach(p => {
      const show = cat === 'all' || p.dataset.cats.split(' ').includes(cat);
      p.classList.toggle('hidden', !show);
      if (show) p.classList.add('in');
    });
  }));

  /* ---------- galleries ---------- */
  $$('[data-gallery]').forEach(gal => {
    const imgs = $$('.gallery-img', gal), tabs = $('.gallery-tabs', gal), cap = $('.gallery-caption', gal);
    let idx = 0, timer = null, userPicked = false;
    imgs.forEach((im, i) => {
      const b = document.createElement('button');
      b.className = 'gallery-tab' + (i === 0 ? ' active' : '');
      b.textContent = im.dataset.tab || `View ${i + 1}`;
      b.addEventListener('click', () => { userPicked = true; show(i); stop(); });
      tabs.appendChild(b);
      im.addEventListener('click', () => openLightbox(im.src, im.dataset.caption));
    });
    function show(i) {
      idx = i;
      imgs.forEach((im, j) => im.classList.toggle('active', j === i));
      $$('.gallery-tab', tabs).forEach((t, j) => t.classList.toggle('active', j === i));
      cap.textContent = imgs[i].dataset.caption;
    }
    const start = () => { if (!reduced && !timer && !userPicked) timer = setInterval(() => show((idx + 1) % imgs.length), 4500); };
    const stop = () => { clearInterval(timer); timer = null; };
    show(0);
    gal.addEventListener('pointerenter', stop);
    new IntersectionObserver(([en]) => en.isIntersecting ? start() : stop(), { threshold: 0.3 }).observe(gal);
  });

  /* ---------- lightbox ---------- */
  const lb = $('#lightbox');
  function openLightbox(src, caption) {
    $('img', lb).src = src; $('img', lb).alt = caption; $('figcaption', lb).textContent = caption;
    lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false');
  }
  const closeLb = () => { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); };
  lb.addEventListener('click', closeLb);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeLb(); });

  /* ---------- pipeline (Aurelia) light-up ---------- */
  const pipe = $('#pipeline');
  if (pipe) {
    const steps = $$('.pipe-step', pipe);
    let k = 0, t = null;
    const run = () => {
      steps.forEach((s, i) => s.classList.toggle('lit', i <= k));
      k = k >= steps.length + 2 ? 0 : k + 1;
    };
    if (reduced) steps.forEach(s => s.classList.add('lit'));
    else new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !t) { t = setInterval(run, 700); run(); }
      else if (!en.isIntersecting) { clearInterval(t); t = null; }
    }, { threshold: 0.3 }).observe(pipe);
  }

  /* ---------- copy email ---------- */
  const copyBtn = $('#copy-email'), toast = $('#toast');
  copyBtn?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copyBtn.dataset.email); }
    catch { location.href = 'mailto:' + copyBtn.dataset.email; return; }
    toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 1800);
  });

  /* ---------- 3D skill sphere (DOM, CSS transforms) ---------- */
  const sphere = $('#sphere');
  if (sphere) {
    const skills = [
      ['Python', 'data'], ['SQL', 'data'], ['Power BI', 'data'], ['DAX', 'data'], ['pandas', 'data'], ['Streamlit', 'data'],
      ['XGBoost', 'ai'], ['SHAP', 'ai'], ['scikit-learn', 'ai'], ['Forecasting', 'ai'], ['Calibration', 'ai'], ['Backtesting', 'ai'],
      ['MCP', 'pink'], ['LLM memory', 'pink'], ['Embeddings', 'pink'], ['LongMemEval', 'pink'], ['Prompt security', 'pink'],
      ['PuLP', 'energy'], ['HiGHS', 'energy'], ['MILP', 'energy'], ['EPEX', 'energy'], ['KWKG', 'energy'],
      ['TypeScript', 'soft'], ['React', 'soft'], ['FastAPI', 'soft'], ['Node.js', 'soft'], ['Angular', 'soft'], ['WebSockets', 'soft'], ['Java', 'soft'],
      ['PostgreSQL', 'biz'], ['MongoDB', 'biz'], ['MySQL', 'biz'], ['AWS', 'biz'], ['Startups', 'biz'], ['Stakeholders', 'biz'],
      ['pytest', 'muted'], ['Git', 'muted'], ['CI/CD', 'muted'], ['Playwright', 'muted'], ['Scrum', 'muted'],
    ];
    const colors = { data: '#22d3ee', ai: '#a78bfa', pink: '#f472b6', energy: '#fbbf24', soft: '#60a5fa', biz: '#34d399', muted: '#cbd5e1' };
    const n = skills.length;
    const pts = skills.map(([label, c], i) => {
      const y = 1 - (i / (n - 1)) * 2, rad = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i;
      const el = document.createElement('span');
      el.className = 'sphere-tag'; el.textContent = label; el.style.color = colors[c];
      sphere.appendChild(el);
      return { el, x: Math.cos(th) * rad, y, z: Math.sin(th) * rad };
    });
    let rx = 0.003, ry = 0.005, drag = null, visible = false;
    const R = () => sphere.clientWidth * 0.4;
    function render() {
      const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), r = R();
      for (const p of pts) {
        // rotate around X then Y
        let y = p.y * cx - p.z * sx, z = p.y * sx + p.z * cx;
        let x = p.x * cy + z * sy; z = -p.x * sy + z * cy;
        p.x = x; p.y = y; p.z = z;
        const s = (z + 2) / 3;
        p.el.style.transform = `translate(-50%,-50%) translate3d(${x * r}px, ${y * r}px, 0) scale(${0.6 + s * 0.6})`;
        p.el.style.opacity = (0.25 + s * 0.75).toFixed(2);
        p.el.style.zIndex = Math.round(s * 100);
        p.el.style.filter = z < -0.3 ? 'blur(1px)' : 'none';
      }
    }
    function loop() {
      if (!drag) { rx += (0.0025 - rx) * 0.02; ry += (0.004 - ry) * 0.02; }
      render();
      if (visible && !reduced) requestAnimationFrame(loop);
    }
    // apply small step even if reduced so tags are laid out
    rx = 0; ry = 0; render(); rx = 0.003; ry = 0.005;
    new IntersectionObserver(([en]) => { const was = visible; visible = en.isIntersecting; if (visible && !was) loop(); }).observe(sphere);
    sphere.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; sphere.setPointerCapture(e.pointerId); });
    sphere.addEventListener('pointermove', e => {
      if (!drag) return;
      ry = (e.clientX - drag.x) * 0.004; rx = -(e.clientY - drag.y) * 0.004;
      drag = { x: e.clientX, y: e.clientY };
      if (reduced) render();
    });
    const end = () => { drag = null; };
    sphere.addEventListener('pointerup', end); sphere.addEventListener('pointercancel', end);
  }
})();

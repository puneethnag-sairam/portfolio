(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Navigation ---------- */
  var nav = $('#nav'), toggle = $('#navToggle'), links = $('#navLinks');
  function onScroll() { nav.classList.toggle('is-scrolled', window.scrollY > 40); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  function closeMenu() {
    links.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
    document.body.style.overflow = '';
  }
  toggle.addEventListener('click', function () {
    var open = !links.classList.contains('is-open');
    links.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
  });
  $$('a', links).forEach(function (a) { a.addEventListener('click', closeMenu); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  // Active section highlighting
  var navMap = {};
  $$('.nav__links a[href^="#"]').forEach(function (a) { navMap[a.getAttribute('href').slice(1)] = a; });
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting && navMap[en.target.id]) {
        $$('.nav__links a').forEach(function (a) { a.classList.remove('is-active'); });
        navMap[en.target.id].classList.add('is-active');
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(function (s) { spy.observe(s); });

  /* ---------- Reveal on scroll ---------- */
  var revealIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target, sibs = $$('.reveal', el.parentNode), i = sibs.indexOf(el);
      el.style.transitionDelay = reduce ? '0s' : Math.min(i, 6) * 0.08 + 's';
      el.classList.add('is-visible');
      revealIO.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach(function (el) { revealIO.observe(el); });

  /* ---------- Counters ---------- */
  function runCounter(el) {
    var to = parseFloat(el.dataset.to), dec = parseInt(el.dataset.dec, 10) || 0;
    if (reduce) { el.textContent = to.toFixed(dec); return; }
    var start = null, dur = 1800;
    function tick(t) {
      if (!start) start = t;
      var p = Math.min((t - start) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (to * eased).toFixed(dec);
      if (p < 1) requestAnimationFrame(tick); else el.textContent = to.toFixed(dec);
    }
    requestAnimationFrame(tick);
  }
  var countIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { runCounter(en.target); countIO.unobserve(en.target); }
    });
  }, { threshold: 0.6 });
  $$('.count').forEach(function (c) { countIO.observe(c); });

  /* ---------- Experience accordion ---------- */
  $$('.card').forEach(function (card) {
    var head = $('.card__head', card);
    if (head.getAttribute('aria-expanded') === 'true') card.classList.add('is-open');
    head.addEventListener('click', function () {
      var open = !card.classList.contains('is-open');
      card.classList.toggle('is-open', open);
      head.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---------- World map ---------- */
  // Region codes match map-dots.js: 0 US, 1 CA, 2 EU, 3 Nordic, 4 GCC, 5 APAC, 6 LATAM, 7 ROW
  var REGIONS = {
    0: { k: 'North America', t: 'United States', items: [
      ['CBE-0 and CBE-30 drug variation submissions', 'Baxter'],
      ['EU and US regulatory change assessments', 'Baxter'],
      ['BLA prepared in eCTD format (Ruconest)', 'Kinapse'],
      ['eCTD lifecycle, NeeS and paper publishing', 'Kinapse · iMed'] ] },
    1: { k: 'North America', t: 'Canada', items: [
      ['Major eCTD submissions for Canada', 'Kinapse'] ] },
    2: { k: 'Europe', t: 'European Union', items: [
      ['Type IA, Type IB and Type II, work-sharing and grouping variations', 'Baxter'],
      ['Device labelling and design change submission packages', 'Baxter'],
      ['EU initial MAA eCTD submissions', 'Kinapse'],
      ['Annual reports, licence renewals and variation dossiers', 'Kinapse · iMed'] ] },
    3: { k: 'Europe', t: 'Nordic Regions', items: [
      ['eCTD, NeeS and paper publishing for Nordic regions using Lorenz docuBridge', 'iMed'] ] },
    4: { k: 'Middle East', t: 'Gulf Cooperation Council', items: [
      ['Drug variation submission packages', 'Baxter'],
      ['Device labelling and design change submission packages', 'Baxter'],
      ['GCC baseline eCTD submissions', 'Kinapse'] ] },
    5: { k: 'Asia-Pacific', t: 'Asia-Pacific', items: [
      ['Drug variation submission packages per regional guidelines', 'Baxter'],
      ['DoCs and EPCs for ARTG (Australia) submissions', 'Baxter'] ] },
    6: { k: 'Americas', t: 'Latin America', items: [
      ['Drug variation submission packages per regional guidelines', 'Baxter'] ] },
    7: { k: 'Global', t: 'Rest of World', items: [
      ['eCTD, NeeS and paper submissions for Rest of World markets', 'Kinapse'],
      ['MAAs and supplements for non-major global markets', 'Freyr'] ] }
  };
  var svg = $('#worldMap'), card = $('#regionCard'), buttons = $$('#regionList button');
  var NS = 'http://www.w3.org/2000/svg', dotsByRegion = {}, selected = null;

  if (svg && window.MAP_DOTS) {
    var cols = 0, rows = 0, frag = document.createDocumentFragment();
    window.MAP_DOTS.split(';').forEach(function (s) {
      var p = s.split(','), x = +p[0], y = +p[1], r = +p[2];
      cols = Math.max(cols, x); rows = Math.max(rows, y);
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x * 10 + 5); c.setAttribute('cy', y * 10 + 5); c.setAttribute('r', 3.1);
      c.setAttribute('class', 'd ' + (r === 7 ? 'rw' : 'x'));
      c.dataset.r = r;
      (dotsByRegion[r] = dotsByRegion[r] || []).push(c);
      frag.appendChild(c);
    });
    svg.setAttribute('viewBox', '0 0 ' + (cols * 10 + 10) + ' ' + (rows * 10 + 10));
    svg.appendChild(frag);

    svg.addEventListener('click', function (e) {
      var r = e.target.dataset && e.target.dataset.r;
      if (r !== undefined) select(+r);
    });
    svg.addEventListener('mouseover', function (e) {
      var r = e.target.dataset && e.target.dataset.r;
      if (r !== undefined && window.matchMedia('(hover: hover)').matches) select(+r);
    });
  }

  function select(r) {
    if (r === selected) return;
    if (selected !== null) (dotsByRegion[selected] || []).forEach(function (c) { c.classList.remove('on'); });
    selected = r;
    svg.classList.add('has-sel');
    (dotsByRegion[r] || []).forEach(function (c) { c.classList.add('on'); });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.r === r)); });
    var d = REGIONS[r];
    card.innerHTML = '<p class="region-card__k">' + d.k + '</p><h3 class="region-card__t">' + d.t + '</h3><ul>' +
      d.items.map(function (i) { return '<li>' + i[0] + ' <em>· ' + i[1] + '</em></li>'; }).join('') + '</ul>';
    card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap');
  }
  buttons.forEach(function (b) {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () { select(+b.dataset.r); });
    b.addEventListener('mouseenter', function () { if (window.matchMedia('(hover: hover)').matches) select(+b.dataset.r); });
  });

  /* ---------- Contact form (opens the visitor's email client) ---------- */
  var form = $('#contactForm');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = true;
    $$('[required]', form).forEach(function (f) {
      var bad = !f.value.trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value));
      f.closest('.field').classList.toggle('is-invalid', bad);
      if (bad) ok = false;
    });
    var note = $('#formNote');
    if (!ok) { note.textContent = 'Please complete your name, a valid email and a message.'; return; }
    var v = function (n) { return form.elements[n].value.trim(); };
    var subject = 'Professional enquiry' + (v('org') ? ' from ' + v('org') : '');
    var body = v('message') + '\n\n' + v('name') + (v('org') ? '\n' + v('org') : '') + '\n' + v('email');
    window.location.href = 'mailto:puneeth.nag@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    note.textContent = 'Your email client should now open with the message ready to send.';
  });

  var y = $('#year'); if (y) y.textContent = new Date().getFullYear();
})();

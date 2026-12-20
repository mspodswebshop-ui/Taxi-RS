// DigitalDirect — gedrag van de website. Geen frameworks, één klein bestand.
(() => {
  'use strict';
  const DD = window.DD || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const opslag = {
    lees(k, s = localStorage) { try { return s.getItem(k); } catch { return null; } },
    zet(k, v, s = localStorage) { try { s.setItem(k, v); } catch { /* privémodus */ } },
  };
  const lokaal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const API = DD.api || (lokaal ? 'http://localhost:4200' : '');

  // Bezoekers op het oude onrender-adres naar het echte domein sturen (canonical regelt het voor Google).
  try {
    const echt = new URL(DD.site);
    if (!lokaal && echt.hostname !== location.hostname && /\.onrender\.com$/.test(location.hostname) && !/\.onrender\.com$/.test(echt.hostname)) {
      location.replace(echt.origin + location.pathname + location.search + location.hash);
    }
  } catch { /* ongeldig */ }

  // ---------- Herkomst onthouden (eerste bezoek in deze sessie) ----------
  const params = new URLSearchParams(location.search);
  if (!opslag.lees('dd-bron', sessionStorage)) {
    let bron = params.get('utm_source') || params.get('ref') || '';
    if (!bron && document.referrer) { try { const h = new URL(document.referrer).hostname; if (h !== location.hostname) bron = h; } catch { /* */ } }
    opslag.zet('dd-bron', JSON.stringify({ bron: bron.slice(0, 80), medium: (params.get('utm_medium') || '').slice(0, 40), campagne: (params.get('utm_campaign') || '').slice(0, 80), landing: location.pathname }), sessionStorage);
  }
  const herkomst = () => { try { return JSON.parse(opslag.lees('dd-bron', sessionStorage) || '{}'); } catch { return {}; } };

  // ---------- Menu ----------
  const kop = $('[data-kop]');
  const ham = $('.hamburger'), mm = $('#mmenu'), achter = $('[data-mm-achter]');
  const html = document.documentElement;
  const snel = matchMedia('(prefers-reduced-motion: reduce)');
  let mmTimer;
  const mmOpen = () => html.classList.contains('mm-open');
  const focusbaar = () => $$('a[href], button:not([disabled])', mm).filter(el => el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden');
  function zetMenu(open, { focusTerug = true } = {}) {
    if (!mm || !ham || open === mmOpen()) return;
    clearTimeout(mmTimer);
    ham.setAttribute('aria-expanded', String(open));
    ham.setAttribute('aria-label', open ? ham.dataset.labelSluit : ham.dataset.labelOpen);
    if (open) {
      mm.hidden = false; achter.hidden = false;
      void mm.offsetWidth; // reflow zodat de animatie start
      html.classList.add('mm-open', 'mm-slot');
      requestAnimationFrame(() => $('.mm-sluit', mm)?.focus({ preventScroll: true }));
    } else {
      html.classList.remove('mm-open');
      mmTimer = setTimeout(() => { mm.hidden = true; achter.hidden = true; html.classList.remove('mm-slot'); }, snel.matches ? 0 : 420);
      if (focusTerug) ham.focus({ preventScroll: true });
    }
  }
  ham?.addEventListener('click', () => zetMenu(!mmOpen()));
  $('.mm-sluit', mm)?.addEventListener('click', () => zetMenu(false));
  achter?.addEventListener('click', () => zetMenu(false));
  // Uitklapbare categorieen (een tegelijk open)
  $$('.mm-uitklap', mm).forEach(b => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    $$('.mm-uitklap', mm).forEach(x => x.setAttribute('aria-expanded', 'false'));
    b.setAttribute('aria-expanded', String(open));
  }));
  // Sluit zodra iemand een pagina kiest
  $$('a[href]', mm).forEach(a => a.addEventListener('click', () => zetMenu(false, { focusTerug: false })));
  // Focus binnen het menu houden
  mm?.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = focusbaar(); if (!f.length) return;
    const eerste = f[0], laatste = f[f.length - 1];
    if (e.shiftKey && document.activeElement === eerste) { e.preventDefault(); laatste.focus(); }
    else if (!e.shiftKey && document.activeElement === laatste) { e.preventDefault(); eerste.focus(); }
  });
  matchMedia('(min-width: 1121px)').addEventListener?.('change', e => { if (e.matches) zetMenu(false, { focusTerug: false }); });
  addEventListener('pageshow', e => { if (e.persisted) zetMenu(false, { focusTerug: false }); });
  const groep = $('.nav-groep'), knop = $('.nav-knop');
  const zetMega = open => { groep?.classList.toggle('open', open); knop?.setAttribute('aria-expanded', String(open)); };
  knop?.addEventListener('click', e => { e.stopPropagation(); zetMega(!groep.classList.contains('open')); });
  document.addEventListener('click', e => { if (groep && !groep.contains(e.target)) zetMega(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { zetMega(false); if (mmOpen()) zetMenu(false); } });
  if (matchMedia('(hover: hover) and (min-width: 1121px)').matches && groep) {
    let t; groep.addEventListener('mouseenter', () => { clearTimeout(t); zetMega(true); }); groep.addEventListener('mouseleave', () => { t = setTimeout(() => zetMega(false), 160); });
  }
  const opScroll = () => kop?.classList.toggle('gescrold', scrollY > 8);
  addEventListener('scroll', opScroll, { passive: true }); opScroll();

  // ---------- Verschijnen bij scrollen ----------
  const reveal = $$('[data-reveal]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(items => items.forEach(i => { if (i.isIntersecting) { i.target.classList.add('zichtbaar'); io.unobserve(i.target); } }), { rootMargin: '0px 0px -8% 0px' });
    reveal.forEach((el, i) => { el.style.transitionDelay = `${Math.min(i % 6, 5) * 60}ms`; io.observe(el); });
  } else reveal.forEach(el => el.classList.add('zichtbaar'));

  // ---------- 3D: scène volgt de muis, kaarten kantelen licht ----------
  const rustig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fijn = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const scene = $('[data-scene]');
  if (scene && !rustig) {
    const stapel = $('.stapel', scene);
    let raf = 0;
    const beweeg = (x, y) => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { stapel.style.setProperty('--rx', `${x * 10}deg`); stapel.style.setProperty('--ry', `${-y * 8}deg`); }); };
    if (fijn) addEventListener('pointermove', e => beweeg(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5), { passive: true });
    else addEventListener('scroll', () => beweeg(0, Math.min(scrollY / 600, 1) - .3), { passive: true });
  }
  if (fijn && !rustig) {
    $$('[data-tilt]').forEach(k => {
      k.addEventListener('pointermove', e => { const r = k.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; k.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-2px)`; });
      k.addEventListener('pointerleave', () => { k.style.transform = ''; });
    });
  }

  // ---------- Toestemming & Google Analytics ----------
  const banner = $('[data-consent]');
  let gaGeladen = false;
  function laadGa() {
    if (gaGeladen || !DD.ga4) return; gaGeladen = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', DD.ga4, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
    const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(DD.ga4); document.head.appendChild(s);
  }
  const keuze = () => opslag.lees('dd-toestemming');
  if (keuze() === 'ja') laadGa();
  else if (!keuze() && banner && DD.ga4) banner.hidden = false;
  $('[data-consent-ja]')?.addEventListener('click', () => { opslag.zet('dd-toestemming', 'ja'); banner.hidden = true; laadGa(); });
  $('[data-consent-nee]')?.addEventListener('click', () => {
    opslag.zet('dd-toestemming', 'nee'); banner.hidden = true;
    if (gaGeladen) { // Toestemming ingetrokken: GA-cookies wissen en pagina herladen zonder GA.
      document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => /^_ga/.test(n)).forEach(n => { document.cookie = `${n}=; Max-Age=0; path=/; domain=${location.hostname.replace(/^www\./, '.')}`; document.cookie = `${n}=; Max-Age=0; path=/`; });
      location.reload();
    }
  });
  $$('[data-consent-open]').forEach(b => b.addEventListener('click', () => { banner.hidden = false; $('[data-consent-ja]', banner)?.focus(); }));
  const meld = (naam, extra = {}) => { if (gaGeladen && window.gtag) gtag('event', naam, extra); };
  $$('[data-event]').forEach(a => a.addEventListener('click', () => meld(a.dataset.event, { link_url: a.href })));

  // ---------- Eigen bezoekersteller (zonder cookies, zonder IP-opslag) ----------
  if (opslag.lees('dd-niet-tellen') !== '1' && (lokaal || location.protocol === 'https:') && navigator.sendBeacon && API) {
    if (params.has('niet-tellen')) opslag.zet('dd-niet-tellen', '1');
    else {
      const h = herkomst();
      navigator.sendBeacon(API + '/api/bezoek', JSON.stringify({ pad: location.pathname, ref: params.get('utm_source') || params.get('ref') || '', verwijzer: document.referrer, taal: DD.taal, bron: h.bron }));
    }
  }

  // ---------- Formulieren ----------
  const tekstVan = taal => ({
    nl: { verplicht: 'Vul dit veld in.', email: 'Vul een geldig e-mailadres in.', kort: 'Schrijf minstens 20 tekens.', akkoord: 'Vink dit aan om verder te gaan.', url: 'Vul een geldig webadres in.', bezig: 'Bezig met versturen…', ok: 'Bedankt! Je aanvraag is goed ontvangen. Je krijgt binnen één werkdag antwoord.', okc: 'Bedankt voor je bericht. We antwoorden zo snel mogelijk.', fout: 'Versturen lukte niet. Probeer opnieuw of stuur ons een bericht via WhatsApp.', wakker: 'De server wordt even gewekt, nog een ogenblik…' },
    en: { verplicht: 'Please fill in this field.', email: 'Please enter a valid email address.', kort: 'Please write at least 20 characters.', akkoord: 'Please tick this box to continue.', url: 'Please enter a valid web address.', bezig: 'Sending…', ok: 'Thank you! Your request has been received. You will hear back within one business day.', okc: 'Thank you for your message. We will reply as soon as possible.', fout: 'Sending failed. Please try again or message us on WhatsApp.', wakker: 'Waking up the server, one moment…' },
    fr: { verplicht: 'Veuillez remplir ce champ.', email: 'Veuillez indiquer une adresse e-mail valide.', kort: 'Écrivez au moins 20 caractères.', akkoord: 'Cochez cette case pour continuer.', url: 'Indiquez une adresse web valide.', bezig: 'Envoi en cours…', ok: 'Merci ! Votre demande a bien été reçue. Réponse sous un jour ouvrable.', okc: 'Merci pour votre message. Nous répondons au plus vite.', fout: 'L’envoi a échoué. Réessayez ou écrivez-nous sur WhatsApp.', wakker: 'Réveil du serveur, un instant…' },
  }[taal] || {});
  const M = tekstVan(DD.taal);
  const geopend = Date.now();
  // De API slaapt soms (gratis server): alvast wekken als er een formulier op de pagina staat.
  if ($('[data-form]') || $('[data-boek]')) fetch(API + '/api/ping', { mode: 'cors' }).catch(() => {});

  function zetFout(veld, tekst) {
    const fout = document.getElementById('e-' + veld.name);
    veld.setAttribute('aria-invalid', tekst ? 'true' : 'false');
    if (fout) fout.textContent = tekst || '';
  }
  function controleer(f, enkel) {
    let eerste = null;
    for (const v of enkel ? [enkel] : $$('input, select, textarea', f)) {
      if (!v.name || v.name === 'fax') continue;
      let t = '';
      const w = v.type === 'checkbox' ? v.checked : v.value.trim();
      if (v.required && !w) t = v.type === 'checkbox' ? M.akkoord : M.verplicht;
      else if (v.type === 'email' && w && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(w)) t = M.email;
      else if (v.minLength > 0 && w && w.length < v.minLength) t = v.minLength >= 20 ? M.kort : M.verplicht;
      else if (v.name === 'website' && w && !/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(w)) t = M.url;
      zetFout(v, t);
      if (t && !eerste) eerste = v;
    }
    if (!enkel) eerste?.focus();
    return !eerste;
  }
  async function post(pad, data) {
    let wekTimer = null;
    const status = data.__status;
    delete data.__status;
    wekTimer = setTimeout(() => { if (status) status.textContent = M.wakker; }, 4000);
    try {
      const r = await fetch(API + pad, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout?.(70_000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(j.fout || M.fout); e.veld = j.veld; throw e; }
      return j;
    } finally { clearTimeout(wekTimer); }
  }

  // Offerte vooraf invullen: ?dienst= of een raming uit de calculator.
  const offerte = $('[data-form="offerte"]');
  if (offerte) {
    const d = params.get('dienst'); if (d && offerte.dienst.querySelector(`option[value="${CSS.escape(d)}"]`)) offerte.dienst.value = d;
    const raming = opslag.lees('dd-raming', sessionStorage);
    if (raming && params.has('raming')) {
      try { const r = JSON.parse(raming); if (r.dienst) offerte.dienst.value = r.dienst; offerte.bericht.value = r.tekst + '\n\n'; } catch { /* */ }
    }
  }

  $$('[data-form]').forEach(f => {
    $$('input, select, textarea', f).forEach(v => ['input', 'change'].forEach(ev => v.addEventListener(ev, () => { if (v.getAttribute('aria-invalid') === 'true') controleer(f, v); })));
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const status = $('.form-status', f), knopje = $('button[type="submit"]', f);
      status.className = 'form-status'; status.textContent = '';
      if (!controleer(f)) return;
      const data = Object.fromEntries(new FormData(f));
      data.akkoord = f.akkoord.checked; data.soort = f.dataset.form; data.taal = DD.taal; data.pagina = location.pathname;
      data.ms = Date.now() - geopend; data.herkomst = herkomst();
      const raming = opslag.lees('dd-raming', sessionStorage);
      if (raming && f.dataset.form === 'offerte') { try { data.raming = JSON.parse(raming).bedrag; } catch { /* */ } }
      knopje.disabled = true; status.textContent = M.bezig; data.__status = status;
      try {
        const antwoord = await post(f.dataset.pad || '/api/leads', data);
        // Online betalen (Stripe Checkout) als dat in het beheer is ingesteld.
        if (antwoord && typeof antwoord.checkout_url === 'string' && /^https:\/\/checkout\.stripe\.com\//.test(antwoord.checkout_url)) {
          meld('begin_checkout', { form: f.dataset.form, value: (antwoord.bedrag_cent || 0) / 100, currency: 'EUR' });
          status.textContent = M.bezig; location.href = antwoord.checkout_url; return;
        }
        status.className = 'form-status ok'; status.textContent = f.dataset.ok || (f.dataset.form === 'contact' ? M.okc : M.ok);
        meld('generate_lead', { form: f.dataset.form, service: data.dienst || '', ...(data.aantal ? { quantity: Number(data.aantal) } : {}) });
        f.reset(); sessionStorage.removeItem?.('dd-raming'); f.dispatchEvent(new Event('input'));
      } catch (err) {
        status.className = 'form-status fout'; status.textContent = err.message && err.message !== 'Failed to fetch' ? err.message : M.fout;
        const v = err.veld && f.elements[err.veld]; if (v) { zetFout(v, err.message); v.focus(); }
      } finally { knopje.disabled = false; }
    });
  });

  // ---------- Terug van Stripe Checkout: korte melding boven het bestelformulier
  {
    const betaling = params.get('betaling'), f = $('[data-form="nfc"]');
    if (f && (betaling === 'ok' || betaling === 'geannuleerd')) {
      const lang = document.documentElement.lang;
      const TX = {
        ok: { nl: 'Bedankt! Je betaling wordt verwerkt. Je krijgt een bevestiging per e-mail zodra ze binnen is.', en: 'Thank you! Your payment is being processed. You will receive a confirmation email once it has come through.', fr: 'Merci ! Votre paiement est en cours de traitement. Vous recevrez une confirmation par e-mail dès sa réception.' },
        bevestigd: { nl: 'Bedankt! Je betaling is ontvangen. Je krijgt een bevestiging per e-mail.', en: 'Thank you! Your payment has been received. You will receive a confirmation email.', fr: 'Merci ! Votre paiement a bien été reçu. Vous recevrez une confirmation par e-mail.' },
        geannuleerd: { nl: 'De betaling werd geannuleerd. Je bestelling is bewaard; je kan opnieuw bestellen of ons een WhatsApp sturen.', en: 'The payment was cancelled. Your order has been saved; you can order again or send us a WhatsApp message.', fr: 'Le paiement a été annulé. Votre commande est enregistrée ; vous pouvez recommander ou nous envoyer un WhatsApp.' },
      };
      const tekst = k => (TX[k][lang] || TX[k].nl);
      const m = document.createElement('p');
      m.className = 'form-status ' + (betaling === 'ok' ? 'ok' : 'fout'); m.setAttribute('role', 'status');
      m.textContent = tekst(betaling);
      f.prepend(m);
      const sessie = params.get('sessie');
      if (betaling === 'ok' && /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sessie || '')) {
        fetch(API + '/api/nfc/betaling/' + sessie, { cache: 'no-store' }).then(r => r.json()).then(j => { if (j.betaald) m.textContent = tekst('bevestigd'); }).catch(() => {});
        meld('purchase', { transaction_id: sessie.slice(-12), currency: 'EUR' });
      }
      history.replaceState(null, '', location.pathname + location.hash);
    }
  }

  // ---------- Google NFC: goedkoopste combinatie van pakketten (de server rekent het bedrag altijd opnieuw uit) ----------
  const nfc = $('[data-nfc-calc]');
  if (nfc) {
    const PR = JSON.parse(nfc.dataset.prijzen), verzend = Number(nfc.dataset.verzend) || 0, max = Number(nfc.dataset.max) || 250;
    const lang = document.documentElement.lang, loc = lang === 'en' ? 'en-GB' : lang + '-BE';
    const fmt = n => new Intl.NumberFormat(loc, { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
    const PK = [['nfc_1', 1], ['nfc_3', 3], ['nfc_5', 5], ['nfc_10', 10]].filter(([k]) => PR[k] > 0);
    const woord = { nl: ['sticker', 'stickers'], en: ['sticker', 'stickers'], fr: ['autocollant', 'autocollants'] }[lang] || ['sticker', 'stickers'];
    function prijs(n) {
      const best = [0], keuze = [null];
      for (let i = 1; i <= n; i++) { best[i] = Infinity; for (const [k, a] of PK) if (a <= i && best[i - a] + PR[k] < best[i]) { best[i] = best[i - a] + PR[k]; keuze[i] = [k, a]; } }
      const combi = {}; for (let i = n; i > 0; i -= keuze[i][1]) combi[keuze[i][1]] = (combi[keuze[i][1]] || 0) + 1;
      return { totaal: best[n], combi };
    }
    const geldig = v => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : 1; };
    const invoer = $('#nfc-aantal-calc', nfc), schuif = $('[data-schuif]', nfc);
    function toon(n) {
      const p = prijs(n);
      $('[data-nfc-uit]', nfc).textContent = fmt(p.totaal + verzend / 100);
      $('[data-nfc-combi]', nfc).textContent = Object.entries(p.combi).sort((a, b) => b[0] - a[0]).map(([a, x]) => `${x} × ${a} ${woord[a > 1 ? 1 : 0]}`).join(' + ');
    }
    const zet = (v, bron) => { const n = geldig(v); if (bron !== invoer) invoer.value = n; if (bron !== schuif) schuif.value = Math.min(n, Number(schuif.max)); toon(n); };
    invoer.addEventListener('input', () => { if (invoer.value !== '') zet(invoer.value, invoer); });
    invoer.addEventListener('change', () => zet(invoer.value));
    schuif.addEventListener('input', () => zet(schuif.value, schuif));
    $$('[data-stap]', nfc).forEach(b => b.addEventListener('click', () => zet(geldig(invoer.value) + Number(b.dataset.stap))));
    zet(invoer.value);
    // Bestelformulier: aantal overnemen en het totaal tonen.
    const form = $('[data-form="nfc"]'), aantal = form && form.aantal, totaal = $('[data-nfc-totaal]');
    const kies = n => { if (aantal) { aantal.value = geldig(n); form.dispatchEvent(new Event('input')); } };
    $('[data-nfc-calc-knop]', nfc).addEventListener('click', () => kies(invoer.value));
    $$('[data-nfc-kies]').forEach(a => a.addEventListener('click', () => kies(a.dataset.nfcKies)));
    if (form && totaal) form.addEventListener('input', () => { totaal.textContent = fmt(prijs(geldig(aantal.value)).totaal + verzend / 100); });
  }

  // ---------- Prijscalculator ----------
  const calc = $('[data-calc]');
  if (calc) {
    const P = JSON.parse(calc.dataset.prijzen);
    const f = $('form', calc);
    const fmt = n => new Intl.NumberFormat(document.documentElement.lang === 'en' ? 'en-GB' : document.documentElement.lang + '-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
    const rond = n => Math.ceil(n / 10) * 10;
    const ids = { website: 'website', webshop: 'webshop', chatbot: 'chatbot', ai: 'ai', automatisering: 'automatisering', data: 'data', dashboard: 'dashboards', seo: 'seo' };
    function reken() {
      const type = f.type.value, n = name => Number(f[name]?.value || 0);
      $$('[data-voor]', f).forEach(el => el.toggleAttribute('data-verborgen', !el.dataset.voor.split(' ').includes(type)));
      $$('output', f).forEach(o => { const i = f[o.id.replace('o-', '')]; if (i) o.textContent = i.value; });
      const extras = $$('input[name="extra"]:checked', f).map(x => x.value);
      let eenmalig = 0, maand = 0;
      const paginas = n('paginas'), talen = n('talen'), kopp = n('koppelingen');
      if (type === 'website') {
        // Starter = 1 pagina, Business = tot 6, Premium = tot 12 (+ beheer en blog inbegrepen), daarboven per extra pagina
        eenmalig = paginas <= 1 ? P.website_start : paginas <= 6 ? P.website_business : P.website_maatwerk + Math.max(0, paginas - 12) * P.calc_extra_pagina;
      } else if (type === 'webshop') {
        // Starter tot 50 producten, Business tot 250, Premium tot 1.000 (+ 1 koppeling inbegrepen)
        const prod = n('producten'), premium = prod > 250;
        eenmalig = (prod <= 50 ? P.webshop_start : !premium ? P.webshop_groei : P.webshop_maatwerk) + Math.max(0, Math.ceil((prod - 1000) / 50)) * P.calc_product_per_50 + Math.max(0, paginas - 8) * P.calc_extra_pagina + Math.max(0, kopp - (premium ? 1 : 0)) * P.calc_koppeling;
      } else if (type === 'chatbot') { eenmalig = P.chatbot_setup; maand += P.chatbot_maand; }
      else if (type === 'ai') { eenmalig = kopp <= 1 ? P.ai_workshop : P.ai_poc + Math.max(0, kopp - 3) * P.calc_koppeling; }
      else if (type === 'data') { eenmalig = P.data_analyse; }
      else if (type === 'seo') { eenmalig = P.seo_eenmalig; }
      else if (type === 'automatisering') { eenmalig = kopp <= 2 ? P.auto_flow : P.auto_proces + Math.max(0, kopp - 4) * P.calc_koppeling; }
      else if (type === 'dashboard') { eenmalig = P.dashboard + Math.max(0, kopp - 3) * P.calc_koppeling; maand += P.dashboard_maand; }
      if (['website', 'webshop', 'chatbot'].includes(type)) eenmalig += Math.max(0, talen - 1) * P.calc_extra_taal;
      if (['website', 'webshop'].includes(type)) {
        const map = { teksten: P.calc_teksten_per_pagina * Math.max(1, paginas), boekingen: P.calc_boekingen, blog: P.calc_blog, beheer: P.calc_beheer, seo: P.calc_seo_setup, logo: P.calc_logo };
        const inbegrepen = type === 'website' && paginas > 6 ? ['beheer', 'blog'] : [];
        extras.filter(x => !inbegrepen.includes(x)).forEach(x => { eenmalig += map[x] || 0; });
      }
      const ond = f.onderhoud.value; if (ond) maand += P['onderhoud_' + ond];
      const bedrag = fmt(eenmalig);
      $('[data-uit="eenmalig"]', calc).textContent = bedrag;
      $('[data-maand]', calc).hidden = !maand;
      $('[data-uit="maand"]', calc).textContent = fmt(maand);
      const labels = $$('input:checked', f).map(x => x.nextElementSibling?.textContent).filter(Boolean);
      const regels = [`${$('.calc-uitkomst .kicker', calc).textContent}: ${bedrag}${maand ? ' + ' + fmt(maand) + '/m' : ''}`, labels.join(', ')];
      if (['website', 'webshop'].includes(type)) regels.push(`${paginas} p.`);
      if (type === 'webshop') regels.push(`${n('producten')} producten/products`);
      opslag.zet('dd-raming', JSON.stringify({ dienst: ids[type], bedrag, tekst: regels.join(' · ') }), sessionStorage);
    }
    f.addEventListener('input', reken); reken();
    const k = $('[data-calc-knop]', calc);
    k.addEventListener('click', () => { k.href = calc.dataset.offerte + '?raming=1'; });
  }

  // ---------- Gesprek plannen ----------
  const boek = $('[data-boek]');
  if (boek) {
    const B = JSON.parse(boek.dataset.tekst), intl = boek.dataset.intl;
    const f = $('form', boek), dagenEl = $('[data-dagen]', boek), urenEl = $('[data-uren]', boek), status = $('.form-status', boek);
    let dagen = [], gekozen = { datum: '', tijd: '' };
    const dagNaam = d => new Intl.DateTimeFormat(intl, { weekday: 'short', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
    const dagNr = d => new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
    function toonUren() {
      const dag = dagen.find(d => d.datum === gekozen.datum);
      urenEl.innerHTML = '';
      (dag?.uren || []).forEach(u => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'uur'; b.textContent = u.tijd; b.disabled = !u.vrij;
        b.setAttribute('aria-pressed', String(gekozen.tijd === u.tijd));
        b.addEventListener('click', () => { gekozen.tijd = u.tijd; toonUren(); });
        urenEl.appendChild(b);
      });
    }
    function toonDagen() {
      dagenEl.innerHTML = '';
      if (!dagen.length) { dagenEl.innerHTML = `<p>${B.geen}</p>`; return; }
      dagen.forEach(d => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'dag';
        b.innerHTML = `${dagNaam(d.datum)}<b>${dagNr(d.datum)}</b>`;
        b.setAttribute('aria-pressed', String(gekozen.datum === d.datum));
        b.addEventListener('click', () => { gekozen = { datum: d.datum, tijd: '' }; toonDagen(); toonUren(); });
        dagenEl.appendChild(b);
      });
    }
    fetch(API + '/api/agenda').then(r => r.json()).then(j => {
      dagen = (j.dagen || []).filter(d => d.uren.some(u => u.vrij));
      if (dagen[0]) gekozen.datum = dagen[0].datum;
      toonDagen(); toonUren();
    }).catch(() => { dagenEl.innerHTML = `<p>${B.fout}</p>`; });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      status.className = 'form-status';
      if (!gekozen.datum || !gekozen.tijd) { status.className = 'form-status fout'; status.textContent = B.uur; return; }
      if (!f.naam.value.trim() || !f.telefoon.value.trim()) { status.className = 'form-status fout'; status.textContent = M.verplicht; (f.naam.value.trim() ? f.telefoon : f.naam).focus(); return; }
      const knopje = $('button[type="submit"]', f); knopje.disabled = true; status.textContent = M.bezig;
      try {
        await post('/api/boekingen', { dienst: f.dienst.value, datum: gekozen.datum, tijd: gekozen.tijd, naam: f.naam.value, telefoon: f.telefoon.value, email: f.email.value, bericht: f.bericht.value, website: f.website.value, taal: DD.taal, __status: status });
        status.className = 'form-status ok';
        status.textContent = B.ok.replace('{dag}', `${dagNaam(gekozen.datum)} ${dagNr(gekozen.datum)}`).replace('{uur}', gekozen.tijd);
        meld('generate_lead', { form: 'gesprek' });
        f.reset();
      } catch (err) { status.className = 'form-status fout'; status.textContent = err.message || B.fout; }
      finally { knopje.disabled = false; }
    });
  }
})();

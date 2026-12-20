/* DigitalDirect · dynamische NFC-stickers: activatie en klantendashboard.
   Inloggen gebeurt met een token (Authorization-header), niet met cookies: zo werkt het tussen digitaldirect.be en de API. */
(() => {
  'use strict';
  const DD = window.DD || {}, T = window.NFCT;
  if (!T) return;
  const API = DD.api || '', taal = DD.taal || 'nl', A = T.act, D = T.dash, G = T.alg;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const SLEUTEL = 'dd-nfc-token';
  const token = {
    lees() { try { return localStorage.getItem(SLEUTEL) || ''; } catch { return ''; } },
    zet(t) { try { localStorage.setItem(SLEUTEL, t); } catch { /* privévenster: alleen deze pagina */ } },
    wis() { try { localStorage.removeItem(SLEUTEL); } catch { /* */ } },
  };
  const loc = taal === 'en' ? 'en-GB' : taal + '-BE';
  const getal = n => new Intl.NumberFormat(loc).format(n || 0);

  class ApiFout extends Error { constructor(m, status, veld) { super(m); this.status = status; this.veld = veld; } }
  async function api(pad, { method = 'GET', body, status } = {}) {
    const wek = setTimeout(() => { if (status) status.textContent = G.wekken; }, 4000);
    try {
      const t = token.lees();
      const r = await fetch(API + pad, {
        method, cache: 'no-store',
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(t ? { Authorization: 'Bearer ' + t } : {}) },
        body: body ? JSON.stringify({ ...body, taal }) : undefined,
        signal: AbortSignal.timeout?.(75_000),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new ApiFout(j.fout || G.fout, r.status, j.veld);
      return j;
    } catch (e) {
      if (e instanceof ApiFout) throw e;
      throw new ApiFout(G.fout, 0);
    } finally { clearTimeout(wek); }
  }

  // Zelfde regels als de server: alleen https-links van Google.
  const GOOGLE = /^((www|search|maps|business)\.)?google\.(com|be|nl|fr|de|lu|co\.uk|[a-z]{2,3}|com\.[a-z]{2})$/i;
  function googleLink(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
    try {
      const u = new URL(v);
      if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
      const h = u.hostname.toLowerCase();
      if (!(GOOGLE.test(h) || ['g.page', 'goo.gl', 'maps.app.goo.gl', 'g.co'].includes(h))) return null;
      return v.length <= 600 ? u.href : null;
    } catch { return null; }
  }

  function zetFout(v, tekst) {
    const e = document.getElementById('e-' + v.id);
    if (e) e.textContent = tekst || '';
    v.setAttribute('aria-invalid', tekst ? 'true' : 'false');
  }
  function wisFouten(f) { $$('input', f).forEach(v => zetFout(v, '')); }
  // Een foutmelding verdwijnt zodra je het veld aanpast.
  document.addEventListener('input', e => { const v = e.target; if (v.getAttribute && v.getAttribute('aria-invalid') === 'true') zetFout(v, ''); });
  document.addEventListener('change', e => { const v = e.target; if (v.type === 'checkbox' && v.checked && v.getAttribute('aria-invalid') === 'true') zetFout(v, ''); });

  // Testknoppen: link controleren en in een nieuw tabblad openen.
  $$('[data-test-link]').forEach(k => k.addEventListener('click', () => {
    const v = $(k.dataset.testLink), u = googleLink(v.value);
    if (!u) { zetFout(v, A.testFout); v.focus(); return; }
    zetFout(v, ''); v.value = u;
    window.open(u, '_blank', 'noopener');
  }));

  async function uitloggen() {
    try { await api('/api/nfc/logout', { method: 'POST', body: {} }); } catch { /* token is toch weg */ }
    token.wis();
  }

  // ======================================================== ACTIVATIE
  const act = $('[data-nfc-activeer]');
  if (act) {
    const q = new URLSearchParams(location.search);
    const id = (q.get('id') || '').toUpperCase();
    const fId = act.elements.namedItem('id');
    if (/^DD\d{3,7}$/.test(id)) { fId.value = id; }
    let ingelogd = false;
    const account = $('[data-account]', act), banner = $('[data-ingelogd]', act);
    function zetIngelogd(klant) {
      ingelogd = Boolean(klant);
      account.hidden = ingelogd; banner.hidden = !ingelogd;
      $$('input', account).forEach(v => { v.required = !ingelogd; });
      if (klant) $('[data-ingelogd-tekst]', act).textContent = A.ingelogd.replace('{email}', klant.email);
    }
    if (token.lees()) api('/api/nfc/mijn').then(j => zetIngelogd(j.klant), e => { if (e.status === 401) token.wis(); });
    $('[data-uitloggen]', act).addEventListener('click', async () => { await uitloggen(); zetIngelogd(null); });
    if (fId.value) act.code.focus?.({ preventScroll: true });

    act.addEventListener('submit', async e => {
      e.preventDefault();
      wisFouten(act);
      const status = $('.form-status', act), knop = $('button[type="submit"]', act);
      status.className = 'form-status'; status.textContent = '';
      const fouten = [];
      const idv = fId.value.trim().toUpperCase(); fId.value = idv;
      if (!/^DD\d{3,7}$/.test(idv)) fouten.push([fId, idv ? A.idFout : A.verplicht]);
      const code = act.code.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 12) fouten.push([act.code, code ? A.codeFout : A.verplicht]);
      if (!ingelogd) {
        if (act.bedrijf.value.trim().length < 2) fouten.push([act.bedrijf, A.verplicht]);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(act.email.value.trim())) fouten.push([act.email, act.email.value ? A.emailFout : A.verplicht]);
        if (act.wachtwoord.value.length < 10) fouten.push([act.wachtwoord, A.wwFout]);
      }
      const link = googleLink(act.google_link.value);
      if (!link) fouten.push([act.google_link, act.google_link.value ? A.testFout : A.verplicht]);
      if (!act.akkoord.checked) fouten.push([act.akkoord, A.akkoordFout]);
      if (fouten.length) { fouten.forEach(([v, t]) => zetFout(v, t)); fouten[0][0].focus(); return; }
      act.google_link.value = link;

      knop.disabled = true; status.textContent = A.bezig;
      try {
        const j = await api('/api/nfc/activeer', { method: 'POST', status, body: {
          id: idv, code, google_link: link, akkoord: true, fax: act.fax.value,
          ...(ingelogd ? {} : { bedrijf: act.bedrijf.value.trim(), email: act.email.value.trim(), wachtwoord: act.wachtwoord.value }),
        } });
        if (j.token) token.zet(j.token);
        status.className = 'form-status ok'; status.textContent = A.ok;
        setTimeout(() => { location.href = T.dashPad + '#nieuw=' + encodeURIComponent(j.id); }, 1200);
      } catch (err) {
        status.className = 'form-status fout'; status.textContent = err.message;
        const kaart = { id: fId, code: act.code, bedrijf: act.bedrijf, email: act.email, wachtwoord: act.wachtwoord, google_link: act.google_link, akkoord: act.akkoord };
        const v = kaart[err.veld];
        if (v) { zetFout(v, err.message); v.focus(); }
        if (err.status === 401) { token.wis(); zetIngelogd(null); }
        knop.disabled = false;
      }
    });
  }

  // ======================================================== DASHBOARD
  const dash = $('[data-nfc-dash]');
  if (dash) {
    const scherm = naam => $$('[data-scherm]', dash).forEach(s => { s.hidden = s.dataset.scherm !== naam; });
    const ladenTekst = $('[data-laden-tekst]', dash);
    let data = null, per = 'dag', wie = '';

    $$('[data-naar]', dash).forEach(b => b.addEventListener('click', () => { scherm(b.dataset.naar); $('input', $(`[data-scherm="${b.dataset.naar}"]`, dash))?.focus(); }));
    $$('[data-uitloggen]', dash).forEach(b => b.addEventListener('click', async () => { await uitloggen(); scherm('login'); }));

    function formulier(naam, verwerk) {
      const f = $(`[data-scherm="${naam}"]`, dash);
      f.addEventListener('submit', async e => {
        e.preventDefault(); wisFouten(f);
        const status = $('.form-status', f), knop = $('button[type="submit"]', f);
        status.className = 'form-status'; status.textContent = '';
        knop.disabled = true;
        try { await verwerk(f, status); } catch (err) {
          status.className = 'form-status fout'; status.textContent = err.message;
          const v = err.veld && f.elements[err.veld]; if (v) zetFout(v, err.message);
        } finally { knop.disabled = false; }
      });
    }
    formulier('login', async (f, status) => {
      const j = await api('/api/nfc/login', { method: 'POST', status, body: { email: f.email.value.trim(), wachtwoord: f.wachtwoord.value } });
      token.zet(j.token); f.reset(); await laad();
    });
    formulier('vergeten', async (f, status) => {
      await api('/api/nfc/wachtwoord-vergeten', { method: 'POST', status, body: { email: f.email.value.trim() } });
      status.className = 'form-status ok'; status.textContent = D.vergetenOk;
    });
    let resetToken = '';
    formulier('reset', async (f, status) => {
      if (f.wachtwoord.value.length < 10) { zetFout(f.wachtwoord, A.wwFout); return; }
      const j = await api('/api/nfc/wachtwoord-reset', { method: 'POST', status, body: { token: resetToken, wachtwoord: f.wachtwoord.value } });
      token.zet(j.token); history.replaceState(null, '', location.pathname); await laad();
    });

    async function laad() {
      scherm('laden'); ladenTekst.textContent = '';
      try {
        data = await api('/api/nfc/mijn', { status: ladenTekst });
      } catch (e) {
        if (e.status === 401) { token.wis(); scherm('login'); const s = $('[data-scherm="login"] .form-status', dash); s.className = 'form-status fout'; s.textContent = G.uitgelogd; return; }
        ladenTekst.textContent = e.message; return;
      }
      toonApp(); scherm('app'); laadGrafiek();
    }

    function toonApp() {
      $('[data-hallo]', dash).textContent = D.hallo.replace('{bedrijf}', data.klant.bedrijf || data.klant.email);
      $('[data-email]', dash).textContent = data.klant.email;
      const tags = data.tags;
      $('[data-kpi="totaal"]', dash).textContent = getal(tags.reduce((s, t) => s + t.openingen, 0));
      $('[data-kpi="d30"]', dash).textContent = getal(tags.reduce((s, t) => s + t.openingen_30, 0));
      $('[data-kpi="stickers"]', dash).textContent = getal(tags.length);
      const lijst = $('[data-lijst]', dash);
      lijst.textContent = '';
      if (!tags.length) { const p = document.createElement('p'); p.className = 'zacht'; p.textContent = D.geen; lijst.append(p); return; }
      const nieuw = decodeURIComponent((/#nieuw=([^&]+)/.exec(location.hash) || [])[1] || '');
      for (const t of tags) lijst.append(kaart(t, t.id === nieuw));
    }

    function el(tag, cls, tekst) { const e = document.createElement(tag); if (cls) e.className = cls; if (tekst != null) e.textContent = tekst; return e; }
    function kaart(t, nieuw) {
      const k = el('article', 'kaart vlak nfc-tag' + (nieuw ? ' nieuw' : ''));
      const kop = el('div', 'nfc-tag-kop');
      const titel = el('div');
      titel.append(el('h3', '', t.naam || D.naamLeeg), el('p', 'klein zacht', [t.id, t.vestiging].filter(Boolean).join(' · ')));
      const badge = el('span', 'nfc-badge s-' + t.status, D.statussen[t.status] || t.status);
      kop.append(titel, badge);
      const link = el('p', 'nfc-tag-link klein');
      link.append(el('span', 'zacht', D.link + ': '), el('span', '', t.bestemming || '—'));
      const cijfers = el('p', 'nfc-tag-cijfers');
      cijfers.append(el('b', '', getal(t.openingen)), el('span', 'zacht', ' ' + D.openingen.toLowerCase() + ' · '), el('b', '', getal(t.openingen_30)), el('span', 'zacht', ' ' + D.d30.toLowerCase()));
      const knoppen = el('div', 'nfc-tag-knoppen');
      const knop = (tekst, fn, cls = 'knop knop-ghost knop-klein') => { const b = el('button', cls, tekst); b.type = 'button'; b.addEventListener('click', fn); knoppen.append(b); return b; };
      const anker = (tekst, href, naam) => { const a = el('a', 'knop knop-ghost knop-klein', tekst); a.href = href; a.setAttribute('download', naam); knoppen.append(a); };
      if (t.status === 'actief') knop(D.bewerk, () => bewerk(t), 'knop knop-klein');
      if (t.bestemming) knop(D.test, () => window.open(t.bestemming, '_blank', 'noopener'));
      const kop2 = knop(D.kopieer, async () => {
        try { await navigator.clipboard.writeText(t.url); kop2.textContent = D.gekopieerd; setTimeout(() => { kop2.textContent = D.kopieer; }, 1600); } catch { prompt(D.kopieer, t.url); }
      });
      anker(D.qrSvg, `${API}/api/nfc/qr/${t.id}.svg`, `digitaldirect-${t.id}.svg`);
      anker(D.qrPng, `${API}/api/nfc/qr/${t.id}.png`, `digitaldirect-${t.id}.png`);
      knop(D.stats, () => { wie = t.id; laadGrafiek(); $('.nfc-grafiek-kaart', dash).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      k.append(kop, link, cijfers, knoppen);
      if (t.status === 'geblokkeerd' || t.status === 'gedeactiveerd') k.append(el('p', 'klein zacht', D.geblokkeerdUitleg));
      const url = el('p', 'klein zacht nfc-tag-url'); url.textContent = t.url; k.append(url);
      return k;
    }

    // ---------- bewerken
    const dlg = $('[data-bewerk]', dash), df = $('form', dlg);
    let bezig = null;
    function bewerk(t) {
      bezig = t; wisFouten(df);
      $('[data-bewerk-id]', dlg).textContent = t.id;
      df.naam.value = t.naam || ''; df.vestiging.value = t.vestiging || ''; df.bestemming.value = t.bestemming || '';
      const s = $('.form-status', df); s.className = 'form-status'; s.textContent = '';
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      df.naam.focus();
    }
    $('[data-sluit]', dlg).addEventListener('click', () => dlg.close ? dlg.close() : dlg.removeAttribute('open'));
    df.addEventListener('submit', async e => {
      e.preventDefault(); wisFouten(df);
      const status = $('.form-status', df), knop = $('button[type="submit"]', df);
      const link = googleLink(df.bestemming.value);
      if (!link) { zetFout(df.bestemming, A.testFout); df.bestemming.focus(); return; }
      knop.disabled = true; status.className = 'form-status'; status.textContent = '';
      try {
        await api('/api/nfc/mijn/' + bezig.id, { method: 'PATCH', status, body: { naam: df.naam.value.trim(), vestiging: df.vestiging.value.trim(), bestemming: link } });
        Object.assign(bezig, { naam: df.naam.value.trim(), vestiging: df.vestiging.value.trim(), bestemming: link });
        toonApp(); dlg.close ? dlg.close() : dlg.removeAttribute('open');
        meld(D.opgeslagen);
      } catch (err) {
        status.className = 'form-status fout'; status.textContent = err.message;
        if (err.veld === 'bestemming') zetFout(df.bestemming, err.message);
        if (err.status === 401) { token.wis(); dlg.close?.(); scherm('login'); }
      } finally { knop.disabled = false; }
    });
    function meld(tekst) {
      let m = $('.nfc-toast'); if (!m) { m = el('div', 'nfc-toast'); m.setAttribute('role', 'status'); document.body.append(m); }
      m.textContent = tekst; m.classList.add('aan'); clearTimeout(meld.t); meld.t = setTimeout(() => m.classList.remove('aan'), 3500);
    }

    // ---------- grafiek
    $$('[data-per]', dash).forEach(b => b.addEventListener('click', () => {
      per = b.dataset.per; $$('[data-per]', dash).forEach(x => x.setAttribute('aria-pressed', String(x === b))); laadGrafiek();
    }));
    async function laadGrafiek() {
      const vak = $('[data-grafiek]', dash);
      const tag = data.tags.find(t => t.id === wie);
      const wieEl = $('[data-grafiek-wie]', dash);
      wieEl.textContent = tag ? `· ${tag.naam || tag.id}` : `· ${D.alle}`;
      if (tag && !$('[data-alle]', wieEl.parentNode)) {
        const b = el('button', 'knop-link klein', D.alle); b.type = 'button'; b.dataset.alle = '';
        b.addEventListener('click', () => { wie = ''; b.remove(); laadGrafiek(); });
        wieEl.after(' ', b);
      }
      try {
        const j = await api(wie ? `/api/nfc/mijn/${wie}/stats?per=${per}` : `/api/nfc/mijn-stats?per=${per}`);
        teken(vak, j.reeks);
      } catch (e) { vak.textContent = e.message; }
    }
    const fmtLabel = (p, lang = false) => {
      const d = new Date(p + 'T12:00:00');
      if (per === 'maand') return d.toLocaleDateString(loc, { month: 'short', ...(lang ? { year: 'numeric' } : {}) });
      return d.toLocaleDateString(loc, { day: 'numeric', month: 'short', ...(lang && per === 'week' ? { year: 'numeric' } : {}) });
    };
    function teken(vak, reeks) {
      const W = 720, H = 240, L = 34, R = 8, B = 28, TOP = 12;
      const max = Math.max(1, ...reeks.map(r => r.openingen));
      const stap = max <= 4 ? 1 : Math.ceil(max / 4 / (10 ** Math.floor(Math.log10(max / 4)))) * (10 ** Math.floor(Math.log10(max / 4)));
      const top = Math.ceil(max / stap) * stap;
      const bw = (W - L - R) / reeks.length, y = v => TOP + (H - TOP - B) * (1 - v / top);
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', `${D.grafiekKop}: ${getal(reeks.reduce((s, r) => s + r.openingen, 0))}`);
      const mk = (n, a) => { const e = document.createElementNS(ns, n); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); return e; };
      for (let v = 0; v <= top; v += stap) {
        mk('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v ? 'raster' : 'as' });
        mk('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'as-tekst' }).textContent = getal(v);
      }
      const elk = Math.ceil(reeks.length / 8);
      reeks.forEach((r, i) => {
        const x = L + i * bw, b = Math.max(2, bw - 2 - Math.min(10, bw * 0.25)), h = (H - TOP - B) - (y(r.openingen) - TOP);
        if (r.openingen) {
          const r4 = Math.min(4, b / 2, h);
          mk('path', { class: 'staaf', d: `M${x + (bw - b) / 2},${H - B} v${-(h - r4)} q0,${-r4} ${r4},${-r4} h${b - 2 * r4} q${r4},0 ${r4},${r4} v${h - r4} z` });
        }
        if (i % elk === 0) mk('text', { x: x + bw / 2, y: H - 8, 'text-anchor': 'middle', class: 'as-tekst' }).textContent = fmtLabel(r.periode);
        const hit = mk('rect', { x, y: TOP, width: bw, height: H - TOP - B, class: 'hit', tabindex: 0 });
        hit.dataset.i = i;
      });
      const tip = el('div', 'nfc-tip'); tip.hidden = true;
      const toonTip = (i, rect) => {
        const r = reeks[i]; tip.textContent = '';
        tip.append(el('b', '', fmtLabel(r.periode, true)), el('span', '', `${getal(r.openingen)} ${D.openingen.toLowerCase()}`), ...(r.qr ? [el('span', 'zacht', `${D.viaQr}: ${getal(r.qr)}`)] : []));
        tip.hidden = false;
        const box = vak.getBoundingClientRect(), rr = rect.getBoundingClientRect();
        tip.style.left = Math.min(box.width - 150, Math.max(0, rr.left - box.left + rr.width / 2 - 70)) + 'px';
        tip.style.top = '0px';
      };
      svg.addEventListener('pointerover', e => { if (e.target.classList?.contains('hit')) toonTip(+e.target.dataset.i, e.target); });
      svg.addEventListener('focusin', e => { if (e.target.classList?.contains('hit')) toonTip(+e.target.dataset.i, e.target); });
      svg.addEventListener('pointerleave', () => { tip.hidden = true; });
      svg.addEventListener('focusout', () => { tip.hidden = true; });
      vak.textContent = ''; vak.append(svg, tip);
      // tabel als alternatief
      const tw = $('[data-grafiek-tabel]', dash); tw.textContent = '';
      const tabel = el('table'), thead = el('thead'), tr = el('tr');
      [D.periode, D.openingen, D.qr].forEach(h => tr.append(el('th', '', h))); thead.append(tr); tabel.append(thead);
      const tb = el('tbody');
      reeks.slice().reverse().forEach(r => { const rij = el('tr'); rij.append(el('td', '', fmtLabel(r.periode, true)), el('td', '', getal(r.openingen)), el('td', '', getal(r.qr))); tb.append(rij); });
      tabel.append(tb); tw.append(tabel);
    }

    // ---------- start
    const reset = /#reset=([A-Za-z0-9_-]{40,60})/.exec(location.hash);
    if (reset) { resetToken = reset[1]; scherm('reset'); }
    else if (token.lees()) laad();
    else scherm('login');
  }
})();

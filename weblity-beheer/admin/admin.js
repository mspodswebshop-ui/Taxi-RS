// DigitalDirect beheer. Geen externe bibliotheken; alle data komt van de eigen API.
// Er wordt nergens data verzonnen: ontbreekt een koppeling, dan staat dat er duidelijk.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const unesc = s => String(s ?? '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const NL = 'nl-BE';
  const euro = (c, dec = 0) => new Intl.NumberFormat(NL, { style: 'currency', currency: 'EUR', maximumFractionDigits: dec, minimumFractionDigits: dec }).format((c || 0) / 100);
  const getal = n => (n == null ? '—' : Number(n).toLocaleString(NL));
  const pct = (v, d = 1) => (v == null || !Number.isFinite(v) ? '—' : (v * 100).toFixed(d).replace('.', ',') + ' %');
  const dag = d => d ? new Intl.DateTimeFormat(NL, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Brussels' }).format(new Date(d.length === 10 ? d + 'T12:00:00Z' : d)) : '—';
  const dagKort = d => new Intl.DateTimeFormat(NL, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
  const maandKort = m => new Intl.DateTimeFormat(NL, { month: 'short', timeZone: 'UTC' }).format(new Date(m + '-15T12:00:00Z'));
  const maandLang = m => new Intl.DateTimeFormat(NL, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-15T12:00:00Z'));
  const tijd = d => d ? new Intl.DateTimeFormat(NL, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' }).format(new Date(d)) : '—';
  const vandaag = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(new Date());
  const woorden = t => (String(t || '').trim().match(/\S+/g) || []).length;
  const main = $('#main');
  const S = { periode: 30, seoDagen: 30, tab: 'paginas', leads: null, cms: null, filter: { q: '', soort: '' } };

  // ---------------------------------------------------------------- API
  async function api(pad, { method = 'GET', body } = {}) {
    const r = await fetch(pad, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401 && pad !== '/api/login') { toonLogin(); throw new Error('Je bent uitgelogd.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.fout || `Er ging iets mis (${r.status}).`);
    return j;
  }
  function toast(t, fout = false) {
    const el = $('#toast'); el.textContent = t; el.className = 'toast toon' + (fout ? ' fout' : '');
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.className = 'toast'; }, fout ? 6000 : 3000);
  }
  async function bezig(knop, fn) {
    if (knop) knop.disabled = true;
    try { return await fn(); } catch (err) { toast(err.message, true); } finally { if (knop) knop.disabled = false; }
  }
  // CSP: geen inline styles in HTML. Breedtes en kleuren via data-attributen en CSSOM.
  function stijl(root = document) {
    $$('[data-w]', root).forEach(el => { el.style.width = Math.max(0, Math.min(100, +el.dataset.w)) + '%'; });
    $$('[data-x]', root).forEach(el => { el.style.left = Math.max(0, Math.min(100, +el.dataset.x)) + '%'; });
  }

  // ---------------------------------------------------------------- dialoog
  const dlg = $('#dlg');
  function open(titel, body, voet = '') {
    $('#dlg-in').innerHTML = `<div class="dlg-kop"><h2>${titel}</h2><button class="sluit" type="button" data-a="sluit" aria-label="Sluiten">×</button></div><div class="dlg-body">${body}</div>${voet ? `<div class="dlg-voet">${voet}</div>` : ''}`;
    if (!dlg.open) dlg.showModal();
    stijl(dlg);
  }
  const sluit = () => { if (dlg.open) dlg.close(); if (location.hash.split('/').length > 1) history.replaceState(null, '', '#' + location.hash.slice(1).split('/')[0]); };
  dlg.addEventListener('click', e => { if (e.target === dlg) sluit(); });

  // ---------------------------------------------------------------- login
  function toonLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#wachtwoord').focus(); }
  $('#login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const knop = $('button', e.target); $('#login-fout').textContent = '';
    knop.disabled = true;
    try { await api('/api/login', { method: 'POST', body: { wachtwoord: $('#wachtwoord').value } }); $('#wachtwoord').value = ''; start(); }
    catch (err) { $('#login-fout').textContent = err.message; }
    finally { knop.disabled = false; }
  });

  // ---------------------------------------------------------------- navigatie
  const VIEWS = {};
  const TITELS = { overzicht: 'Overzicht', leads: 'Leads & CRM', nfc: 'Google NFC', 'nfc-tags': 'NFC-stickers', seo: 'SEO-dashboard', zoekwoorden: 'Zoekwoordenplan', geo: 'GEO-meting', inhoud: 'Inhoud & SEO-CMS', boekingen: 'Gesprekken', instellingen: 'Instellingen' };
  async function route() {
    const [naam, sub] = (location.hash.slice(1) || 'overzicht').split('/');
    const v = VIEWS[naam] ? naam : 'overzicht';
    $$('[data-nav]').forEach(a => { if (a.dataset.nav === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#titel').textContent = TITELS[v]; document.title = TITELS[v] + ' · DigitalDirect beheer';
    $('#top-acties').innerHTML = '';
    $('#zij').classList.remove('open');
    if (route.huidig !== v) { main.innerHTML = '<p class="laden">Laden…</p>'; route.huidig = v; }
    try { await VIEWS[v](sub); } catch (err) { main.innerHTML = `<div class="melding waarsch">${esc(err.message)}</div>`; }
    stijl(main);
  }
  addEventListener('hashchange', route);

  // Eén klik-afhandeling voor alle knoppen met data-a.
  const ACTIES = {};
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el || !ACTIES[el.dataset.a]) return;
    e.preventDefault();
    ACTIES[el.dataset.a](el, e);
  });
  ACTIES.sluit = sluit;
  ACTIES.menu = () => $('#zij').classList.toggle('open');
  ACTIES.uitloggen = async () => { await api('/api/logout', { method: 'POST' }).catch(() => {}); toonLogin(); };

  const seg = (naam, waarden, huidig) => `<div class="seg" role="group">${waarden.map(([v, l]) => `<button type="button" data-a="${naam}" data-v="${v}" aria-pressed="${String(v) === String(huidig)}">${l}</button>`).join('')}</div>`;
  const kaart = (titel, inhoud, extra = '', cls = '') => `<section class="kaart ${cls}"><div class="kaart-kop"><h2>${titel}</h2>${extra}</div>${inhoud}</section>`;
  const badge = (ok, tekstOk, tekstNok, waarsch = false) => `<span class="badge ${ok ? 'goed' : waarsch ? 'let' : 'slecht'}"><span class="stip"></span>${esc(ok ? tekstOk : tekstNok)}</span>`;

  // ================================================================= OVERZICHT
  const DIENST = {};
  VIEWS.overzicht = async () => {
    $('#top-acties').innerHTML = seg('periode', [[7, '7 dagen'], [30, '30 dagen'], [90, '90 dagen'], [365, '12 maanden']], S.periode);
    const r = await api('/api/beheer/rapport?periode=' + S.periode);
    const dm = r.dezeMaand, doel = r.doel.klanten;
    const t = r.totaal;
    const labels = r.reeks.map(x => x.k);
    const kort = r.perMaand ? maandKort : dagKort, lang = r.perMaand ? maandLang : dag;
    const voortgang = Math.min(100, dm.klanten / doel * 100);
    const verwachtNu = dm.dag / dm.dagen * 100;
    main.innerHTML = `
      <div class="raster r-4">
        <section class="kaart kpi"><div class="label">Nieuwe klanten in ${esc(maandLang(dm.maand))}</div>
          <div class="waarde">${dm.klanten} <span class="zachter">/ ${doel}</span></div>
          <div class="balk" title="Streepje = waar je nu zou moeten staan om het doel te halen"><span data-w="${voortgang}"></span><i data-x="${verwachtNu}"></i></div>
          <div class="sub">${dm.klanten >= doel ? 'Doel gehaald 🎉' : `Nog ${doel - dm.klanten} nodig · ±${dm.nodig_per_week.toFixed(1).replace('.', ',')} per week`}</div>
          <div class="sub">${dm.projectie_klanten == null ? '' : `<span class="label-proj">Projectie</span> ${String(dm.projectie_klanten).replace('.', ',')} tegen maandeinde (lineair doorgetrokken, geen echte data)`}</div></section>
        <section class="kaart kpi"><div class="label">Aanvragen (${r.perMaand ? '12 maanden' : r.periode + ' dagen'})</div><div class="waarde">${getal(t.aanvragen)}</div>
          <div class="sub">waarvan ${getal(t.offertes)} offerteaanvragen</div><div class="sub">deze maand: ${getal(dm.aanvragen)}</div></section>
        <section class="kaart kpi"><div class="label">Omzet (${r.perMaand ? '12 maanden' : r.periode + ' dagen'})</div><div class="waarde">${euro(t.omzet_cent)}</div>
          <div class="sub">deze maand: ${euro(dm.omzet_cent)}${r.doel.omzet_cent ? ' / doel ' + euro(r.doel.omzet_cent) : ''}</div></section>
        <section class="kaart kpi"><div class="label">Conversie</div><div class="waarde">${pct(t.conversie_klant, 0)}</div>
          <div class="sub">aanvraag → klant</div><div class="sub">bezoek → aanvraag: ${pct(t.conversie_bezoek)}</div></section>
      </div>
      <div class="raster r-2 sectie">
        ${kaart('Bezoekers', '<div id="g-bezoek"></div><p class="klein zachter">Eigen, cookieloze teller op de website (bots uitgesloten). Organisch = via Google, Bing of DuckDuckGo. GA4-cijfers staan in het SEO-dashboard.</p>')}
        ${kaart('Aanvragen en nieuwe klanten', `<div id="g-leads"></div><p class="klein zachter">Aanvragen = offertes, audits, contact en geboekte gesprekken via de site. Nieuwe klant = lead op status "aanvaard" of "afgerond".${r.perMaand ? ' Gestippeld = jouw doel per maand.' : ''}</p>`)}
        ${kaart('Omzet', '<div id="g-omzet"></div><p class="klein zachter">Ontvangen bedragen die je bij een lead of bij Inkomsten registreert.</p>')}
        ${kaart('Conversie bezoek → aanvraag', '<div id="g-conv"></div><p class="klein zachter">Leeg = geen bezoekers die dag/maand.</p>')}
      </div>
      <div class="raster r-3 sectie">
        ${kaart('Op te volgen', r.opvolgen.length ? `<ul class="lijst">${r.opvolgen.map(l => `<li><a href="#leads/${l.id}">${esc(l.naam)}${l.bedrijf ? ' · ' + esc(l.bedrijf) : ''}</a><span class="badge ${l.opvolgen <= vandaag() ? 'let' : ''}">${esc(dag(l.opvolgen))}</span></li>`).join('')}</ul>` : '<p class="leeg">Niets op te volgen deze week.</p>')}
        ${kaart('Pipeline', pipelineSamenvatting(r.pipeline))}
        ${kaart('Leads per bron', r.bronnen.length ? `<table><thead><tr><th>Bron</th><th class="num">Leads</th><th class="num">Klanten</th></tr></thead><tbody>${r.bronnen.map(b => `<tr><td>${esc(b.bron)}</td><td class="num">${b.leads}</td><td class="num">${b.klanten}</td></tr>`).join('')}</tbody></table>` : '<p class="leeg">Nog geen leads in deze periode.</p>')}
      </div>`;
    const K = Grafiek.KLEUR;
    Grafiek.lijn($('#g-bezoek'), { titel: 'Bezoekers', labels, kort, lang, reeksen: [{ naam: 'Alle bezoekers', waarden: r.reeks.map(x => x.bezoekers), kleur: K.s1 }, { naam: 'Organisch', waarden: r.reeks.map(x => x.organisch), kleur: K.s2 }], fmt: getal });
    Grafiek.staaf($('#g-leads'), { titel: 'Aanvragen en klanten', labels, kort, lang, reeksen: [{ naam: 'Aanvragen', waarden: r.reeks.map(x => x.aanvragen), kleur: K.s1 }, { naam: 'Nieuwe klanten', waarden: r.reeks.map(x => x.klanten), kleur: K.s3 }], fmt: getal, doel: r.perMaand ? { waarde: doel, naam: `Doel ${doel} klanten/maand` } : null });
    Grafiek.staaf($('#g-omzet'), { titel: 'Omzet', labels, kort, lang, reeksen: [{ naam: 'Omzet', waarden: r.reeks.map(x => x.omzet_cent), kleur: K.s1 }], fmt: c => euro(c), asFmt: c => euro(c), doel: r.perMaand && r.doel.omzet_cent ? { waarde: r.doel.omzet_cent, naam: 'Omzetdoel' } : null });
    Grafiek.lijn($('#g-conv'), { titel: 'Conversie', labels, kort, lang, reeksen: [{ naam: 'Conversie', waarden: r.reeks.map(x => x.bezoekers ? x.aanvragen / x.bezoekers * 100 : null), kleur: K.s3 }], fmt: v => v == null ? '—' : v.toFixed(1).replace('.', ',') + ' %' });
  };
  ACTIES.periode = el => { S.periode = +el.dataset.v; route(); };

  const STATUS = { nieuw: 'Nieuw', gecontacteerd: 'Gecontacteerd', offerte: 'Offerte verstuurd', aanvaard: 'Aanvaard', afgerond: 'Afgerond', verloren: 'Verloren' };
  const SOORT = { offerte: 'Offerte', audit: 'Gratis audit', contact: 'Contact', gesprek: 'Gesprek', handmatig: 'Handmatig', reviewkaart: 'Reviewkaart' };
  function pipelineSamenvatting(rijen) {
    const m = Object.fromEntries(rijen.map(r => [r.status, r]));
    return `<table><tbody>${Object.entries(STATUS).map(([k, l]) => `<tr><td>${l}</td><td class="num">${m[k]?.n || 0}</td><td class="num zacht">${m[k]?.waarde ? euro(m[k].waarde) : ''}</td></tr>`).join('')}</tbody></table><p class="klein zachter">Bedrag = som van de offertebedragen die je invulde.</p>`;
  }

  // ================================================================= LEADS & CRM
  VIEWS.leads = async sub => {
    $('#top-acties').innerHTML = `<button class="knop knop-klein" data-a="lead-nieuw">+ Lead toevoegen</button>`;
    const j = await api('/api/beheer/leads');
    S.leads = j; Object.assign(DIENST, j.diensten);
    teller(j.leads);
    tekenLeads();
    if (sub && /^\d+$/.test(sub)) leadDetail(sub);
  };
  function teller(leads) { const n = leads.filter(l => l.status === 'nieuw').length; const el = $('#teller-leads'); el.hidden = !n; el.textContent = n; }
  function tekenLeads() {
    const { leads } = S.leads, f = S.filter;
    const q = f.q.toLowerCase();
    const zicht = leads.filter(l => (!f.soort || l.soort === f.soort) && (!q || [l.naam, l.email, l.bedrijf, l.telefoon, l.bericht].join(' ').toLowerCase().includes(q)));
    const vd = vandaag();
    main.innerHTML = `
      <div class="filters">
        <input type="search" id="lead-zoek" placeholder="Zoek op naam, e-mail, bedrijf…" value="${esc(f.q)}" aria-label="Zoeken">
        <select id="lead-soort" aria-label="Soort"><option value="">Alle soorten</option>${Object.entries(SOORT).map(([k, v]) => `<option value="${k}"${f.soort === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
      </div>
      <p class="klein zachter">${zicht.length} van ${leads.length} leads · klik op een kaart voor details, notities en omzet.</p>
      <div class="pipeline">${Object.entries(STATUS).map(([st, label]) => {
        const kol = zicht.filter(l => l.status === st);
        const waarde = kol.reduce((a, l) => a + (l.offerte_cent || 0), 0);
        return `<section class="kolom" aria-label="${label}"><div class="kolom-kop"><span>${label} <span class="zachter">${kol.length}</span></span><span class="zachter">${waarde ? euro(waarde) : ''}</span></div>
          ${kol.map(l => `<button class="lead${l.opvolgen && l.opvolgen <= vd && !['afgerond', 'verloren'].includes(l.status) ? ' te-laat' : ''}" data-a="lead" data-id="${l.id}" type="button">
            <b>${esc(l.naam)}</b>${l.bedrijf ? `<span class="zacht klein">${esc(l.bedrijf)}</span>` : ''}
            <span class="meta"><span class="badge">${SOORT[l.soort] || esc(l.soort)}</span>${l.dienst ? `<span>${esc(DIENST[l.dienst] || l.dienst)}</span>` : ''}${l.offerte_cent ? `<span>${euro(l.offerte_cent)}</span>` : l.budget ? `<span>${esc(l.budget)}</span>` : ''}</span>
            <span class="meta"><span>${esc(dag(l.aangemaakt))}</span>${l.opvolgen ? `<span>↻ ${esc(dag(l.opvolgen))}</span>` : ''}${l.taal ? `<span>${l.taal.toUpperCase()}</span>` : ''}</span>
          </button>`).join('') || '<p class="leeg klein">—</p>'}</section>`;
      }).join('')}</div>`;
    const z = $('#lead-zoek');
    z.addEventListener('input', () => { S.filter.q = z.value; const pos = z.selectionStart; tekenLeads(); const n = $('#lead-zoek'); n.focus(); n.setSelectionRange(pos, pos); });
    $('#lead-soort').addEventListener('change', e => { S.filter.soort = e.target.value; tekenLeads(); });
  }
  ACTIES.lead = el => { history.replaceState(null, '', '#leads/' + el.dataset.id); leadDetail(el.dataset.id); };

  async function leadDetail(id) {
    let j;
    try { j = await api('/api/beheer/leads/' + id); } catch (err) { return toast(err.message, true); }
    const l = j.lead;
    const wa = (l.telefoon || '').replace(/[^\d+]/g, '').replace(/^\+/, '').replace(/^0/, '32');
    const rij = (k, v) => v ? `<tr><th>${k}</th><td>${v}</td></tr>` : '';
    open(`${esc(l.naam)} <span class="badge">${SOORT[l.soort] || esc(l.soort)}</span>`, `
      <div class="contact-knoppen">
        ${l.email ? `<a class="knop knop-2 knop-klein" href="mailto:${esc(l.email)}?subject=${encodeURIComponent('Je aanvraag bij DigitalDirect')}">✉ ${esc(l.email)}</a>` : ''}
        ${l.telefoon ? `<a class="knop knop-2 knop-klein" href="tel:${esc(l.telefoon.replace(/\s/g, ''))}">☎ ${esc(l.telefoon)}</a>` : ''}
        ${wa.length >= 9 ? `<a class="knop knop-2 knop-klein" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
      </div>
      <form id="lead-form" class="sectie">
        <div class="veld-rij">
          <div class="veld"><label for="l-status">Status</label><select id="l-status" name="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${l.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
          <div class="veld"><label for="l-offerte">Offertebedrag (€, excl. btw)</label><input id="l-offerte" name="offerte" type="number" min="0" step="1" inputmode="numeric" value="${l.offerte_cent != null ? l.offerte_cent / 100 : ''}"></div>
          <div class="veld"><label for="l-opvolgen">Opvolgen op</label><input id="l-opvolgen" name="opvolgen" type="date" value="${l.opvolgen || ''}"></div>
        </div>
        <div class="veld-rij">
          <div class="veld"><label for="l-bedrijf">Bedrijf</label><input id="l-bedrijf" name="bedrijf" type="text" value="${esc(l.bedrijf)}"></div>
          <div class="veld"><label for="l-tel">Telefoon</label><input id="l-tel" name="telefoon" type="tel" value="${esc(l.telefoon)}"></div>
          <div class="veld"><label for="l-dienst">Dienst</label><select id="l-dienst" name="dienst"><option value="">—</option>${Object.entries(DIENST).map(([k, v]) => `<option value="${k}"${l.dienst === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
        </div>
        <div class="veld" id="l-reden-veld"${l.status === 'verloren' ? '' : ' hidden'}><label for="l-reden">Waarom verloren? (helpt je verbeteren)</label><input id="l-reden" name="verloren_reden" type="text" value="${esc(l.verloren_reden)}"></div>
        ${l.gewonnen_op ? `<p class="klein zacht">Klant sinds ${esc(dag(l.gewonnen_op))}${l.afgerond_op ? ' · afgerond ' + esc(dag(l.afgerond_op)) : ''}</p>` : ''}
        <button class="knop" type="submit">Opslaan</button>
      </form>
      <div class="raster r-2 sectie">
        <div><h3>Aanvraag</h3><table class="klein"><tbody>
          ${rij('Ontvangen', esc(tijd(l.aangemaakt)))}${rij('Taal', esc(l.taal.toUpperCase()))}${rij('Budget', esc(l.budget))}${rij('Timing', esc(l.tijdlijn))}
          ${rij('Website', l.website ? `<a href="${esc(/^https?:/.test(l.website) ? l.website : 'https://' + l.website)}" target="_blank" rel="noopener noreferrer">${esc(l.website)}</a>` : '')}
          ${rij('Raming calculator', l.raming ? '€ ' + esc(l.raming) : '')}${rij('Pagina', esc(l.pagina))}
          ${rij('Bron', esc([l.bron, l.medium, l.campagne].filter(Boolean).join(' / ')))}${rij('Eerste pagina', esc(l.landing))}
        </tbody></table></div>
        <div><h3>Bericht</h3>${l.bericht ? `<pre class="bericht">${esc(l.bericht)}</pre>` : '<p class="zachter">Geen bericht.</p>'}</div>
      </div>
      <div class="raster r-2 sectie">
        <div><h3>Notities</h3>
          <form id="notitie-form" class="sectie"><textarea name="tekst" rows="2" placeholder="Bv. gebeld, offerte gemaild, terugbellen dinsdag…" aria-label="Nieuwe notitie" required></textarea><button class="knop knop-klein sectie" type="submit">Notitie toevoegen</button></form>
          <div class="sectie">${j.notities.map(n => `<div class="notitie"><small><span>${esc(tijd(n.tijd))}</span><button class="knop-link" data-a="notitie-weg" data-id="${n.id}" data-lead="${l.id}">verwijder</button></small>${esc(n.tekst)}</div>`).join('') || '<p class="zachter klein">Nog geen notities.</p>'}</div>
        </div>
        <div><h3>Omzet van deze klant: ${euro(l.omzet_cent, 2)}</h3>
          <form id="inkomst-form" class="sectie"><div class="veld-rij"><div class="veld"><label for="i-bedrag">Ontvangen (€)</label><input id="i-bedrag" name="bedrag" type="number" min="0.01" step="0.01" required></div><div class="veld"><label for="i-datum">Datum</label><input id="i-datum" name="datum" type="date" value="${vandaag()}" required></div></div>
          <div class="veld"><label for="i-oms">Omschrijving</label><input id="i-oms" name="omschrijving" type="text" placeholder="Voorschot website"></div><button class="knop knop-klein" type="submit">Betaling registreren</button></form>
          <ul class="lijst sectie">${j.inkomsten.map(i => `<li><span>${esc(dag(i.datum))} · ${esc(i.omschrijving)}</span><b class="getal">${euro(i.bedrag_cent, 2)}</b></li>`).join('')}</ul>
        </div>
      </div>`, `<button class="knop knop-gevaar knop-klein" data-a="lead-weg" data-id="${l.id}">Lead verwijderen</button>`);
    $('#l-status').addEventListener('change', e => { $('#l-reden-veld').hidden = e.target.value !== 'verloren'; });
    $('#lead-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target;
      await bezig($('button[type=submit]', f), async () => {
        const off = f.offerte.value.trim();
        await api('/api/beheer/leads/' + l.id, { method: 'PATCH', body: { status: f.status.value, offerte_cent: off === '' ? null : Math.round(Number(off) * 100), opvolgen: f.opvolgen.value, bedrijf: f.bedrijf.value, telefoon: f.telefoon.value, dienst: f.dienst.value, verloren_reden: f.verloren_reden.value } });
        toast('Opgeslagen'); await herlaadLeads(l.id);
      });
    });
    $('#notitie-form').addEventListener('submit', async e => {
      e.preventDefault();
      await bezig($('button', e.target), async () => { await api(`/api/beheer/leads/${l.id}/notities`, { method: 'POST', body: { tekst: e.target.tekst.value } }); await leadDetail(l.id); });
    });
    $('#inkomst-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target;
      await bezig($('button', f), async () => {
        await api(`/api/beheer/leads/${l.id}/inkomst`, { method: 'POST', body: { bedrag_cent: Math.round(Number(f.bedrag.value) * 100), datum: f.datum.value, omschrijving: f.omschrijving.value } });
        toast('Betaling geregistreerd'); await herlaadLeads(l.id);
      });
    });
  }
  async function herlaadLeads(openId) {
    if (route.huidig === 'leads') { S.leads = await api('/api/beheer/leads'); teller(S.leads.leads); tekenLeads(); }
    if (openId) await leadDetail(openId);
  }
  ACTIES['notitie-weg'] = async el => bezig(el, async () => { await api('/api/beheer/notities/' + el.dataset.id, { method: 'DELETE' }); await leadDetail(el.dataset.lead); });
  ACTIES['lead-weg'] = async el => {
    if (!confirm('Deze lead en alle notities definitief verwijderen? Geregistreerde betalingen blijven bewaard.')) return;
    await bezig(el, async () => { await api('/api/beheer/leads/' + el.dataset.id, { method: 'DELETE' }); sluit(); toast('Verwijderd'); await herlaadLeads(); });
  };
  ACTIES['lead-nieuw'] = () => {
    open('Lead toevoegen', `<form id="nieuw-form"><p class="klein zacht">Voor een klant die je via telefoon, mail of persoonlijk contact leerde kennen.</p>
      <div class="veld-rij"><div class="veld"><label for="n-naam">Naam *</label><input id="n-naam" name="naam" type="text" required minlength="2"></div><div class="veld"><label for="n-bedrijf">Bedrijf</label><input id="n-bedrijf" name="bedrijf" type="text"></div></div>
      <div class="veld-rij"><div class="veld"><label for="n-email">E-mail</label><input id="n-email" name="email" type="email"></div><div class="veld"><label for="n-tel">Telefoon</label><input id="n-tel" name="telefoon" type="tel"></div></div>
      <div class="veld-rij"><div class="veld"><label for="n-dienst">Dienst</label><select id="n-dienst" name="dienst"><option value="">—</option>${Object.entries(DIENST).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div><div class="veld"><label for="n-bron">Bron</label><input id="n-bron" name="bron" type="text" placeholder="bv. doorverwijzing, netwerk, beurs"></div></div>
      <div class="veld"><label for="n-bericht">Notitie / vraag</label><textarea id="n-bericht" name="bericht" rows="3"></textarea></div>
      <button class="knop" type="submit">Toevoegen</button></form>`);
    $('#nieuw-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target;
      await bezig($('button', f), async () => {
        const r = await api('/api/beheer/leads', { method: 'POST', body: Object.fromEntries(new FormData(f)) });
        toast('Lead toegevoegd'); await herlaadLeads(r.id);
      });
    });
  };

  // Delen die in admin-2.js zitten (SEO, inhoud, gesprekken, instellingen) gebruiken deze hulpjes.
  window.DD = { $, $$, esc, unesc, euro, getal, pct, dag, dagKort, tijd, vandaag, woorden, api, toast, bezig, stijl, open, sluit, kaart, badge, seg, VIEWS, ACTIES, S, main, route, DIENST };

  // ---------------------------------------------------------------- start
  async function start() {
    const { ingelogd } = await api('/api/sessie').catch(() => ({ ingelogd: false }));
    if (!ingelogd) return toonLogin();
    $('#login').hidden = true; $('#app').hidden = false;
    api('/api/beheer/leads').then(j => { teller(j.leads); Object.assign(DIENST, j.diensten); }).catch(() => {});
    api('/api/beheer/cms').then(j => { $('#site-link').href = j.site + '/'; }).catch(() => {});
    route.huidig = null;
    await route();
  }
  window.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
})();

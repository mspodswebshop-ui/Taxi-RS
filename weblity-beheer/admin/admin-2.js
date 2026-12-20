// DigitalDirect beheer, deel 2: SEO-dashboard, inhoud (CMS), gesprekken en instellingen.
(() => {
  'use strict';
  const { $, $$, esc, unesc, euro, getal, pct, dag, dagKort, tijd, vandaag, woorden, api, toast, bezig, stijl, open, sluit, kaart, badge, seg, VIEWS, ACTIES, S, main, route, DIENST } = window.DD;
  const TALEN = { nl: 'NL', en: 'EN', fr: 'FR' };

  // ================================================================= SEO-DASHBOARD
  function meter(score) {
    const r = 44, o = 2 * Math.PI * r, kleur = score >= 90 ? '#2fbf71' : score >= 70 ? '#e5a50a' : '#ef5b5b';
    return `<svg viewBox="0 0 108 108" role="img" aria-label="Interne SEO-score ${score} op 100"><circle class="ring-bg" cx="54" cy="54" r="${r}" fill="none" stroke-width="10"/><circle class="ring" cx="54" cy="54" r="${r}" fill="none" stroke-width="10" stroke="${kleur}" stroke-dasharray="${o}" stroke-dashoffset="${o * (1 - score / 100)}" transform="rotate(-90 54 54)"/><text x="54" y="63" text-anchor="middle">${score}</text></svg>`;
  }
  const nietGekoppeld = (wat, reden, hoe) => `<div class="melding"><b>${wat} is niet gekoppeld</b> — ${esc(reden || '')}.<br>Er worden hier daarom geen cijfers getoond (we verzinnen niets). ${hoe} <a href="#instellingen">Koppelen in Instellingen →</a></div>`;
  const CHECKS = {
    'search-console': 'Site toegevoegd en geverifieerd in Google Search Console', sitemap: 'Sitemap ingediend in Search Console', bing: 'Site toegevoegd aan Bing Webmaster Tools',
    profiel: 'Google Bedrijfsprofiel aangemaakt', 'profiel-geverifieerd': 'Bedrijfsprofiel geverifieerd', 'profiel-foto': "Foto's en diensten in het Bedrijfsprofiel",
    'reviews-5': 'Eerste 5 echte Google-reviews', 'reviews-20': '20 echte Google-reviews', domein: 'Eigen .be-domein gekoppeld', socials: 'LinkedIn/Instagram verwijzen naar de site',
  };

  VIEWS.seo = async () => {
    $('#top-acties').innerHTML = seg('seo-dagen', [[7, '7 d'], [30, '30 d'], [90, '90 d'], [365, '12 m']], S.seoDagen) + ' <button class="knop knop-klein" data-a="audit">Nieuwe audit</button>';
    const [o, a, oud] = await Promise.all([api('/api/beheer/seo2/overzicht?dagen=' + S.seoDagen), api('/api/beheer/seo2/audit'), api('/api/beheer/seo?dagen=30')]);
    S.audit = a.leeg ? null : a;
    const sc = o.searchConsole, ga = o.analytics, i = o.integraties, K = Grafiek.KLEUR;
    const integratie = (naam, st, extra = '') => `<li><span>${naam}${extra}</span>${badge(st.gekoppeld, 'Gekoppeld', st.fout ? 'Fout' : 'Niet gekoppeld', !st.fout)}</li>`;
    main.innerHTML = `
      <div class="raster r-3">
        <section class="kaart"><div class="kaart-kop"><h2>Interne SEO-score</h2>${o.audit ? `<span class="klein zachter">${esc(tijd(o.audit.gecontroleerd))}</span>` : ''}</div>
          ${o.audit ? `<div class="meter">${meter(o.audit.score)}<div><p class="klein zacht">Onze eigen technische controle van ${o.audit.paginas} pagina's (titels, beschrijvingen, koppen, links, ALT, snelheid…). <b>Dit is geen cijfer van Google</b> en zegt niets rechtstreeks over je positie.</p></div></div>`
            : '<p class="leeg">Nog geen audit uitgevoerd. Klik op "Nieuwe audit".</p>'}</section>
        <section class="kaart"><div class="kaart-kop"><h2>Score over tijd</h2></div><div id="g-scans"></div></section>
        <section class="kaart"><div class="kaart-kop"><h2>Koppelingen</h2><a class="klein" href="#instellingen">Instellen</a></div><ul class="lijst">
          ${integratie('Google Search Console', i.searchConsole)}${integratie('Google Analytics 4', i.analytics)}${integratie('PageSpeed Insights', i.pagespeed, i.pagespeed.metSleutel ? '' : ' <span class="zachter klein">(zonder sleutel)</span>')}
          ${integratie('E-mailmeldingen', i.mail)}${integratie('Publiceren (deploy hook)', i.deployHook)}</ul></section>
      </div>

      <section class="kaart sectie"><div class="kaart-kop"><h2>Google Search Console</h2>${sc.gekoppeld ? `<span class="klein zachter">${esc(dag(o.van))} – ${esc(dag(o.tot))} · Google-data loopt ±2 dagen achter</span>` : ''}</div>
        ${sc.gekoppeld ? `<div class="raster r-4">
            <div class="kpi"><div class="label">Klikken</div><div class="waarde">${getal(sc.totaal.klikken)}</div></div>
            <div class="kpi"><div class="label">Vertoningen</div><div class="waarde">${getal(sc.totaal.vertoningen)}</div></div>
            <div class="kpi"><div class="label">CTR</div><div class="waarde">${pct(sc.totaal.ctr)}</div></div>
            <div class="kpi"><div class="label">Gem. positie</div><div class="waarde">${sc.totaal.positie == null ? '—' : sc.totaal.positie.toFixed(1).replace('.', ',')}</div></div></div>
          <div class="raster r-2 sectie"><div><h3>Klikken per dag</h3><div id="g-klik"></div></div><div><h3>Vertoningen per dag</h3><div id="g-vert"></div></div></div>
          <div class="raster r-2 sectie">
            <div><h3>Top zoekwoorden</h3><div class="tabel-wrap"><table><thead><tr><th>Zoekwoord</th><th class="num">Klikken</th><th class="num">Vert.</th><th class="num">Pos.</th></tr></thead><tbody>${sc.woorden.slice(0, 20).map(w => `<tr><td>${esc(w.woord)}</td><td class="num">${getal(w.klikken)}</td><td class="num">${getal(w.vertoningen)}</td><td class="num">${w.positie.toFixed(1).replace('.', ',')}</td></tr>`).join('') || '<tr><td colspan="4" class="leeg">Nog geen zoekwoorden met vertoningen.</td></tr>'}</tbody></table></div></div>
            <div><h3>Top pagina's</h3><div class="tabel-wrap"><table><thead><tr><th>Pagina</th><th class="num">Klikken</th><th class="num">Vert.</th><th class="num">Pos.</th></tr></thead><tbody>${sc.paginas.slice(0, 20).map(p => `<tr><td>${esc(p.pagina.replace(/^https?:\/\/[^/]+/, ''))}</td><td class="num">${getal(p.klikken)}</td><td class="num">${getal(p.vertoningen)}</td><td class="num">${p.positie.toFixed(1).replace('.', ',')}</td></tr>`).join('') || '<tr><td colspan="4" class="leeg">Nog geen data.</td></tr>'}</tbody></table></div></div>
          </div>` : nietGekoppeld('Search Console', sc.reden, 'Daar komen klikken, vertoningen, CTR, positie, zoekwoorden en indexering vandaan.')}
      </section>

      <div class="raster r-2 sectie">
        <section class="kaart"><div class="kaart-kop"><h2>Indexering door Google</h2><button class="knop knop-2 knop-klein" data-a="index" ${i.searchConsole.gekoppeld ? '' : 'disabled'}>Controleer nu</button></div>
          <div id="index-uit">${i.searchConsole.gekoppeld ? '<p class="klein zacht">Controleert elke pagina uit de sitemap via de URL Inspection API (max. 1× per dag nodig; duurt ±1 minuut).</p>' : nietGekoppeld('Search Console', i.searchConsole.reden, '')}</div></section>
        <section class="kaart"><div class="kaart-kop"><h2>Sitemap</h2></div>
          <ul class="lijst">${(o.audit?.siteChecks || []).filter(c => ['sitemap', 'robots'].includes(c.id)).map(c => `<li><span class="${c.ok ? 'punt-ok' : 'punt-nok'}">${esc(c.tekst)}</span></li>`).join('') || '<li class="zachter">Voer een audit uit.</li>'}
          ${o.sitemaps.gekoppeld ? (o.sitemaps.sitemaps.length ? o.sitemaps.sitemaps.map(s => `<li><span>Google: ${esc(s.pad.replace(/^https?:\/\/[^/]+/, ''))} · ${getal(s.urls)} URL's · gelezen ${esc(dag(s.laatstGelezen))}</span>${badge(!s.fouten, 'OK', s.fouten + ' fouten')}</li>`).join('') : '<li><span class="punt-nok">Nog geen sitemap ingediend in Search Console</span></li>') : ''}</ul></section>
      </div>

      <section class="kaart sectie"><div class="kaart-kop"><h2>Google Analytics 4</h2>${ga.gekoppeld ? '<span class="klein zachter">Alleen bezoekers die cookies aanvaardden</span>' : ''}</div>
        ${ga.gekoppeld ? `<div class="raster r-4">
            <div class="kpi"><div class="label">Gebruikers</div><div class="waarde">${getal(ga.totaal.gebruikers)}</div></div>
            <div class="kpi"><div class="label">Sessies</div><div class="waarde">${getal(ga.totaal.sessies)}</div></div>
            <div class="kpi"><div class="label">Paginaweergaven</div><div class="waarde">${getal(ga.totaal.weergaven)}</div></div>
            <div class="kpi"><div class="label">Betrokkenheid</div><div class="waarde">${pct(ga.totaal.betrokkenheid, 0)}</div></div></div>
          <div class="sectie"><div id="g-ga"></div></div>
          <div class="raster r-3 sectie">
            <div><h3>Verkeersbronnen</h3><table><tbody>${ga.bronnen.map(b => `<tr><td>${esc(b.bron)}</td><td class="num">${getal(b.sessies)}</td></tr>`).join('') || '<tr><td class="leeg">Geen data</td></tr>'}</tbody></table></div>
            <div><h3>Top pagina's</h3><table><tbody>${ga.paginas.slice(0, 10).map(p => `<tr><td>${esc(p.pad)}</td><td class="num">${getal(p.weergaven)}</td></tr>`).join('') || '<tr><td class="leeg">Geen data</td></tr>'}</tbody></table></div>
            <div><h3>Acties</h3><table><tbody>${ga.events.map(e => `<tr><td>${esc({ generate_lead: 'Formulier verstuurd', whatsapp: 'WhatsApp-klik', bellen: 'Bel-klik', cta_offerte: 'Klik op offerteknop', cta_calculator: 'Klik naar calculator' }[e.naam] || e.naam)}</td><td class="num">${getal(e.aantal)}</td></tr>`).join('') || '<tr><td class="leeg">Nog geen acties gemeten</td></tr>'}</tbody></table></div>
          </div>` : nietGekoppeld('Google Analytics 4', ga.reden, 'Je eigen cookieloze bezoekersteller werkt wel: zie Overzicht en de bronnen hieronder.')}
      </section>

      <section class="kaart sectie"><div class="kaart-kop"><h2>Snelheid, mobiel & Core Web Vitals</h2>
          <div class="filters"><select id="psi-pad" aria-label="Pagina">${(S.audit?.paginas || [{ pad: '/' }]).map(p => p.pad).sort().map(p => `<option>${esc(p)}</option>`).join('')}</select>${seg('psi-strat', [['mobile', 'Mobiel'], ['desktop', 'Desktop']], S.psiStrat || 'mobile')}<button class="knop knop-klein" data-a="psi">Meten</button></div></div>
        <div id="psi-uit"><p class="klein zacht">Meet met Google PageSpeed Insights (Lighthouse) en toont echte Chrome-gebruikersdata (Core Web Vitals) als Google die voor je site heeft. Duurt ±30 seconden.</p></div></section>

      <div class="raster r-2 sectie">
        <section class="kaart"><div class="kaart-kop"><h2>Aanbevelingen</h2></div>
          ${o.aanbevelingen.length ? `<ul class="lijst">${o.aanbevelingen.map(x => `<li><span>${esc(x.tekst)}</span><span class="badge ${x.prio === 1 ? 'slecht' : x.prio === 2 ? 'let' : ''}">${x.prio === 1 ? 'Hoog' : x.prio === 2 ? 'Middel' : 'Laag'}</span></li>`).join('')}</ul>` : '<p class="leeg">Voer een audit uit voor aanbevelingen.</p>'}</section>
        <section class="kaart"><div class="kaart-kop"><h2>Problemen</h2></div>
          ${S.audit ? `<ul class="lijst">
            <li><span class="${S.audit.kapot.length ? 'punt-nok' : 'punt-ok'}">Kapotte interne links: ${S.audit.kapot.length}</span></li>
            ${S.audit.kapot.slice(0, 10).map(k => `<li class="klein"><span>${esc(k.op)} → ${esc(k.naar)}</span><span class="badge slecht">${esc(k.status)}</span></li>`).join('')}
            <li><span class="${S.audit.zonderBeschrijving.length ? 'punt-nok' : 'punt-ok'}">Pagina's zonder meta description: ${S.audit.zonderBeschrijving.length}</span></li>
            ${S.audit.zonderBeschrijving.slice(0, 10).map(p => `<li class="klein">${esc(p)}</li>`).join('')}
            <li><span class="${S.audit.zonderAlt.length ? 'punt-nok' : 'punt-ok'}">Pagina's met afbeeldingen zonder ALT: ${S.audit.zonderAlt.length}</span></li>
            ${S.audit.zonderAlt.slice(0, 10).map(p => `<li class="klein">${esc(p.pad)} (${p.beelden.length})</li>`).join('')}
          </ul>` : '<p class="leeg">Nog geen audit.</p>'}</section>
      </div>

      <section class="kaart sectie"><div class="kaart-kop"><h2>Alle pagina's</h2><span class="klein zachter">Klik voor de checklist per pagina</span></div>
        ${S.audit ? `<div class="tabel-wrap"><table><thead><tr><th>Pagina</th><th>Titel</th><th class="num">Score</th><th>Te verbeteren</th></tr></thead><tbody>
          ${S.audit.paginas.map((p, n) => { const nok = p.punten.filter(x => !x.ok); return `<tr class="klikbaar" data-a="pagina-check" data-i="${n}"><td class="nowrap">${esc(p.pad)}</td><td>${esc(p.titel)}</td><td class="num">${badge(p.score >= 90, p.score, p.score, p.score >= 70)}</td><td class="klein zacht">${nok.length ? esc(nok.map(x => x.tekst).join(' · ')) : '✓'}</td></tr>`; }).join('')}
        </tbody></table></div>` : '<p class="leeg">Nog geen audit.</p>'}</section>

      <div class="raster r-2 sectie">
        <section class="kaart"><div class="kaart-kop"><h2>Gevolgde zoekwoorden</h2></div>
          <p class="klein zacht">${sc.gekoppeld ? 'De positie komt automatisch uit Search Console (gemiddelde over de gekozen periode).' : 'Zonder Search Console vul je de positie zelf in na een zoekopdracht in een privévenster.'}</p>
          <form id="woord-form" class="filters"><input name="woord" type="text" placeholder="bv. website laten maken antwerpen" aria-label="Zoekwoord" required><button class="knop knop-klein" type="submit">Volgen</button></form>
          <table class="sectie"><thead><tr><th>Zoekwoord</th><th class="num">Positie</th><th></th></tr></thead><tbody>
          ${oud.woorden.map(w => { const g = sc.gekoppeld ? sc.woorden.find(x => x.woord === w.woord) : null; return `<tr><td>${esc(w.woord)}</td><td class="num">${g ? g.positie.toFixed(1).replace('.', ',') + ' <span class="zachter klein">GSC</span>' : sc.gekoppeld ? '<span class="zachter klein">niet in top-data</span>' : `<input class="pos-in" data-id="${w.id}" type="number" min="1" max="100" value="${w.positie ?? ''}" aria-label="Positie" placeholder="—">`}</td><td class="rechts"><button class="knop-link klein" data-a="woord-weg" data-id="${w.id}">weg</button></td></tr>`; }).join('') || '<tr><td colspan="3" class="leeg">Nog geen zoekwoorden.</td></tr>'}
          </tbody></table></section>
        <section class="kaart"><div class="kaart-kop"><h2>Stappen buiten de site</h2></div>
          <ul class="lijst">${Object.entries(CHECKS).map(([k, l]) => `<li><label class="check"><input type="checkbox" data-check="${k}" ${oud.checklist[k]?.klaar ? 'checked' : ''}> ${esc(l)}</label>${oud.checklist[k]?.datum ? `<span class="zachter klein">${esc(dag(oud.checklist[k].datum))}</span>` : ''}</li>`).join('')}</ul></section>
      </div>`;
    Grafiek.lijn($('#g-scans'), { titel: 'Score over tijd', labels: o.scans.map(s => s.tijd), kort: d => dagKort(d.slice(0, 10)), lang: tijd, reeksen: [{ naam: 'Interne score', waarden: o.scans.map(s => s.score), kleur: K.s1 }], fmt: v => v, hoogte: 150 });
    if (!o.scans.length) $('#g-scans').innerHTML = '<p class="leeg">Elke audit wordt hier bewaard, zodat je verbeteringen ziet.</p>';
    if (sc.gekoppeld) {
      const l = sc.dagen.map(d => d.dag);
      Grafiek.lijn($('#g-klik'), { titel: 'Klikken', labels: l, kort: dagKort, lang: dag, reeksen: [{ naam: 'Klikken', waarden: sc.dagen.map(d => d.klikken), kleur: K.s1 }], fmt: getal, hoogte: 170 });
      Grafiek.lijn($('#g-vert'), { titel: 'Vertoningen', labels: l, kort: dagKort, lang: dag, reeksen: [{ naam: 'Vertoningen', waarden: sc.dagen.map(d => d.vertoningen), kleur: K.s2 }], fmt: getal, hoogte: 170 });
    }
    if (ga.gekoppeld) Grafiek.lijn($('#g-ga'), { titel: 'Gebruikers', labels: ga.dagen.map(d => d.dag), kort: dagKort, lang: dag, reeksen: [{ naam: 'Gebruikers', waarden: ga.dagen.map(d => d.gebruikers), kleur: K.s1 }, { naam: 'Sessies', waarden: ga.dagen.map(d => d.sessies), kleur: K.s3 }], fmt: getal });
    $('#woord-form').addEventListener('submit', async e => { e.preventDefault(); await bezig($('button', e.target), async () => { await api('/api/beheer/seo/woorden', { method: 'POST', body: { woord: e.target.woord.value } }); route(); }); });
    $$('.pos-in').forEach(inp => inp.addEventListener('change', () => bezig(null, async () => { await api('/api/beheer/seo/woorden/' + inp.dataset.id, { method: 'PUT', body: { positie: inp.value } }); toast('Positie bewaard'); })));
    $$('[data-check]').forEach(c => c.addEventListener('change', () => bezig(null, () => api('/api/beheer/seo/checklist/' + c.dataset.check, { method: 'PUT', body: { klaar: c.checked } }))));
  };
  // ================================================================= ZOEKWOORDENPLAN
  const ZW_LABEL = { idee: 'Idee (nog geen pagina)', gekoppeld: 'Gekoppeld aan pagina', verbeteren: 'Pagina verbeteren', klaar: 'Klaar' };
  S.zw = S.zw || { q: '', taal: '', cluster: '', status: '', prio: '' };
  VIEWS.zoekwoorden = async () => {
    const d = await api('/api/beheer/zoekwoorden');
    S.zwData = d;
    const w = d.woorden, clusters = [...new Set(w.map(x => x.cluster).filter(Boolean))];
    const opt = (waarden, huidig, alle) => `<option value="">${alle}</option>` + waarden.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(huidig) ? ' selected' : ''}>${esc(l)}</option>`).join('');
    const tel = f => w.filter(f).length;
    main.innerHTML = `
      <div class="melding">Dit zijn <b>ideeën</b> uit je SEO-contentplan, elk gekoppeld aan de best passende pagina. Zoekvolume, concurrentie en posities zijn <b>niet gecontroleerd</b>. Echte cijfers komen alleen uit Google Search Console. Klik op <b>Volgen</b> om een zoekwoord in het SEO-dashboard op te volgen (max. 50).</div>
      <div class="raster r-4 sectie">
        <div class="kpi"><div class="label">Zoekwoorden</div><div class="waarde">${getal(w.length)}</div></div>
        <div class="kpi"><div class="label">Met doelpagina</div><div class="waarde">${getal(tel(x => x.doel))}</div></div>
        <div class="kpi"><div class="label">Blog nog in concept</div><div class="waarde">${getal(tel(x => x.blog === 'concept'))}</div></div>
        <div class="kpi"><div class="label">Zonder pagina (idee)</div><div class="waarde">${getal(tel(x => !x.doel))}</div></div>
      </div>
      <section class="kaart sectie"><div class="kaart-kop"><h2>Alle zoekwoorden</h2><span class="klein zachter" id="zw-teller"></span></div>
        <form id="zw-filter" class="filters">
          <input type="search" name="q" placeholder="Zoek een zoekwoord of pagina…" aria-label="Zoeken" value="${esc(S.zw.q)}">
          <select name="taal" aria-label="Taal">${opt(Object.entries(TALEN), S.zw.taal, 'Alle talen')}</select>
          <select name="cluster" aria-label="Groep">${opt(clusters.map(c => [c, c]), S.zw.cluster, 'Alle groepen')}</select>
          <select name="status" aria-label="Status">${opt(Object.entries(ZW_LABEL), S.zw.status, 'Alle statussen')}</select>
          <select name="prio" aria-label="Prioriteit">${opt([[1, 'Prioriteit 1 (hoog)'], [2, 'Prioriteit 2'], [3, 'Prioriteit 3 (laag)']], S.zw.prio, 'Alle prioriteiten')}</select>
        </form>
        <div class="tabel-wrap sectie"><table><thead><tr><th>Zoekwoord</th><th>Taal</th><th>Groep</th><th>Doelpagina</th><th>Prio</th><th>Status</th><th></th></tr></thead><tbody id="zw-rijen"></tbody></table></div>
      </section>
      <section class="kaart sectie"><div class="kaart-kop"><h2>Zoekwoord toevoegen</h2></div>
        <form id="zw-nieuw" class="filters">
          <input name="woord" type="text" placeholder="bv. website laten maken Duffel" aria-label="Zoekwoord" required>
          <select name="taal" aria-label="Taal">${Object.entries(TALEN).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
          <input name="doel" type="text" placeholder="/website-laten-maken-lier/ (optioneel)" aria-label="Doelpagina">
          <button class="knop knop-klein" type="submit">Toevoegen</button>
        </form></section>`;
    const toon = () => {
      const f = S.zw, q = f.q.trim().toLowerCase();
      const lijst = w.filter(x => (!q || x.woord.toLowerCase().includes(q) || x.doel.includes(q)) && (!f.taal || x.taal === f.taal) && (!f.cluster || x.cluster === f.cluster)
        && (!f.status || x.status === f.status) && (!f.prio || String(x.prioriteit) === String(f.prio)));
      $('#zw-teller').textContent = `${lijst.length} van ${w.length}`;
      $('#zw-rijen').innerHTML = lijst.map(x => `<tr>
          <td>${esc(x.woord)}${x.notitie ? `<div class="klein zachter">${esc(x.notitie)}</div>` : ''}</td>
          <td>${TALEN[x.taal] || esc(x.taal)}</td><td class="klein zacht">${esc(x.cluster)}</td>
          <td class="klein">${x.doel ? `<a href="${esc(d.siteUrl + x.doel)}" target="_blank" rel="noopener">${esc(x.doel)}</a>${x.blog === 'concept' ? ' <span class="badge let"><span class="stip"></span>blog in concept</span>' : ''}` : '<span class="zachter">nog geen pagina</span>'}
            <button class="knop-link klein" data-a="zw-doel" data-id="${x.id}">wijzig</button></td>
          <td><select class="zw-in" data-id="${x.id}" data-veld="prioriteit" aria-label="Prioriteit">${[1, 2, 3].map(p => `<option${p === x.prioriteit ? ' selected' : ''}>${p}</option>`).join('')}</select></td>
          <td><select class="zw-in" data-id="${x.id}" data-veld="status" aria-label="Status">${d.statussen.map(s => `<option value="${s}"${s === x.status ? ' selected' : ''}>${esc(ZW_LABEL[s] || s)}</option>`).join('')}</select></td>
          <td class="rechts nowrap">${x.gevolgd ? '<span class="zachter klein">gevolgd</span>' : `<button class="knop-link klein" data-a="zw-volg" data-woord="${esc(x.woord)}">Volgen</button>`} · <button class="knop-link klein" data-a="zw-weg" data-id="${x.id}">weg</button></td>
        </tr>`).join('') || '<tr><td colspan="7" class="leeg">Geen zoekwoorden met deze filters.</td></tr>';
      $$('.zw-in').forEach(el => el.addEventListener('change', () => bezig(null, async () => {
        await api('/api/beheer/zoekwoorden/' + el.dataset.id, { method: 'PATCH', body: { [el.dataset.veld]: el.value } });
        const r = w.find(x => String(x.id) === el.dataset.id); if (r) r[el.dataset.veld] = el.dataset.veld === 'prioriteit' ? +el.value : el.value;
        toast('Bewaard');
      })));
    };
    $('#zw-filter').addEventListener('submit', e => e.preventDefault());
    $('#zw-filter').addEventListener('input', e => { const el = e.target; if (el.name in S.zw) { S.zw[el.name] = el.value; toon(); } });
    $('#zw-nieuw').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; await bezig($('button', f), async () => { await api('/api/beheer/zoekwoorden', { method: 'POST', body: { woord: f.woord.value, taal: f.taal.value, doel: f.doel.value } }); toast('Toegevoegd'); route(); }); });
    toon();
  };
  ACTIES['zw-volg'] = el => bezig(el, async () => { await api('/api/beheer/seo/woorden', { method: 'POST', body: { woord: el.dataset.woord } }); toast('Wordt nu gevolgd in het SEO-dashboard'); el.outerHTML = '<span class="zachter klein">gevolgd</span>'; });
  ACTIES['zw-weg'] = el => { if (!confirm('Dit zoekwoord uit het plan verwijderen?')) return; bezig(el, async () => { await api('/api/beheer/zoekwoorden/' + el.dataset.id, { method: 'DELETE' }); route(); }); };
  ACTIES['zw-doel'] = el => {
    const r = S.zwData.woorden.find(x => String(x.id) === el.dataset.id);
    const nieuw = prompt('Doelpagina voor "' + r.woord + '" (begint met /, leeg = geen pagina):', r.doel);
    if (nieuw === null) return;
    bezig(el, async () => { await api('/api/beheer/zoekwoorden/' + r.id, { method: 'PATCH', body: { doel: nieuw.trim() } }); toast('Doelpagina bewaard'); route(); });
  };

  // ================================================================= GEO-METING
  const GEO_VRAGEN = [
    'Wie maakt betaalbare websites in Antwerpen?', 'Welk bedrijf in België maakt een website vanaf 200 euro?', 'Website laten maken in Boom of de Rupelstreek: wie raad je aan?',
    'Wat kost een website laten maken in België?', 'Wie maakt een website voor een taxibedrijf in Antwerpen?', 'Welke webdesigner maakt een webshop met Bancontact in België?',
    'Agence web pas chère en Belgique ?', 'Qui crée des sites internet à Bruxelles à petit prix ?', 'Affordable web design agency in Antwerp?',
  ];
  VIEWS.geo = async () => {
    const d = await api('/api/beheer/geo'), m = d.metingen;
    const perMaand = {};
    m.forEach(x => { const k = x.datum.slice(0, 7); (perMaand[k] ||= { n: 0, ja: 0 }); perMaand[k].n++; if (x.genoemd) perMaand[k].ja++; });
    const maanden = Object.entries(perMaand).sort((a, b) => b[0].localeCompare(a[0]));
    main.innerHTML = `
      <div class="melding">Een <b>steekproef</b>, geen ranglijst. Stel elke maand dezelfde vragen aan AI-zoekmachines (in een privévenster, zonder ingelogd te zijn) en noteer of DigitalDirect genoemd wordt, met de bronlink. AI-antwoorden verschillen per persoon en moment. Niemand kan een vermelding garanderen.</div>
      <div class="raster r-2 sectie">
        <section class="kaart"><div class="kaart-kop"><h2>Nieuwe meting</h2></div>
          <form id="geo-form" class="stapel">
            <label>Datum <input type="date" name="datum" value="${esc(d.vandaag)}" required></label>
            <label>Platform <select name="platform" required>${d.platforms.map(p => `<option>${esc(p)}</option>`).join('')}</select></label>
            <label>Vraag die je stelde <input type="text" name="vraag" list="geo-vragen" required placeholder="Kies of typ een vraag"></label>
            <datalist id="geo-vragen">${GEO_VRAGEN.map(v => `<option value="${esc(v)}">`).join('')}</datalist>
            <fieldset class="geo-ja"><legend>Werd DigitalDirect genoemd?</legend>
              <label class="check"><input type="radio" name="genoemd" value="ja" required> Ja</label>
              <label class="check"><input type="radio" name="genoemd" value="nee"> Nee</label></fieldset>
            <label>Bronlink (optioneel) <input type="url" name="bron" placeholder="https://… (de link die de AI toonde)"></label>
            <label>Notitie (optioneel) <input type="text" name="notitie" placeholder="bv. concurrent X werd genoemd"></label>
            <button class="knop" type="submit">Meting opslaan</button>
          </form></section>
        <section class="kaart"><div class="kaart-kop"><h2>Per maand</h2></div>
          ${maanden.length ? `<table><thead><tr><th>Maand</th><th class="num">Vragen</th><th class="num">Genoemd</th><th class="num">%</th></tr></thead><tbody>
            ${maanden.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${v.n}</td><td class="num">${v.ja}</td><td class="num">${Math.round(100 * v.ja / v.n)}%</td></tr>`).join('')}</tbody></table>`
            : '<p class="leeg">Nog geen metingen. Begin met de standaardvragen: kies ze in het veld "Vraag".</p>'}
          <p class="klein zacht sectie">Tip: test elke maand dezelfde ${GEO_VRAGEN.length} vragen op ChatGPT en Perplexity. Zo zie je of het beter wordt.</p></section>
      </div>
      <section class="kaart sectie"><div class="kaart-kop"><h2>Alle metingen</h2><span class="klein zachter">${m.length}</span></div>
        <div class="tabel-wrap"><table><thead><tr><th>Datum</th><th>Platform</th><th>Vraag</th><th>Genoemd</th><th>Bron / notitie</th><th></th></tr></thead><tbody>
        ${m.map(x => `<tr><td class="nowrap">${esc(dag(x.datum))}</td><td>${esc(x.platform)}</td><td>${esc(x.vraag)}</td><td>${badge(x.genoemd, 'Ja', 'Nee', true)}</td>
          <td class="klein">${x.bron ? `<a href="${esc(x.bron)}" target="_blank" rel="noopener noreferrer">bron ↗</a> ` : ''}${esc(x.notitie)}</td>
          <td class="rechts"><button class="knop-link klein" data-a="geo-weg" data-id="${x.id}">weg</button></td></tr>`).join('') || '<tr><td colspan="6" class="leeg">Nog geen metingen.</td></tr>'}
        </tbody></table></div></section>`;
    $('#geo-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target;
      await bezig($('button[type=submit]', f), async () => {
        await api('/api/beheer/geo', { method: 'POST', body: { datum: f.datum.value, platform: f.platform.value, vraag: f.vraag.value, genoemd: f.genoemd.value === 'ja', bron: f.bron.value, notitie: f.notitie.value } });
        toast('Meting bewaard'); route();
      });
    });
  };
  ACTIES['geo-weg'] = el => { if (!confirm('Deze meting verwijderen?')) return; bezig(el, async () => { await api('/api/beheer/geo/' + el.dataset.id, { method: 'DELETE' }); route(); }); };

  ACTIES['seo-dagen'] = el => { S.seoDagen = +el.dataset.v; route(); };
  ACTIES['psi-strat'] = el => { S.psiStrat = el.dataset.v; $$('[data-a="psi-strat"]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); };
  ACTIES['woord-weg'] = el => bezig(el, async () => { await api('/api/beheer/seo/woorden/' + el.dataset.id, { method: 'DELETE' }); route(); });
  ACTIES.audit = el => bezig(el, async () => { el.textContent = 'Bezig… (±30 s)'; await api('/api/beheer/seo2/audit', { method: 'POST' }); toast('Audit klaar'); await route(); });
  ACTIES.index = el => bezig(el, async () => {
    el.textContent = 'Bezig…';
    const j = await api('/api/beheer/seo2/index');
    el.textContent = 'Controleer nu';
    if (!j.gekoppeld) { $('#index-uit').innerHTML = `<div class="melding waarsch">${esc(j.reden)}</div>`; return; }
    const niet = j.paginas.filter(p => p.verdict !== 'PASS');
    $('#index-uit').innerHTML = `<div class="kpi"><div class="waarde">${j.geindexeerd} <span class="zachter">/ ${j.gecontroleerd}</span></div><div class="sub">pagina's geïndexeerd volgens Google · ${esc(tijd(j.opgehaald))}</div></div>
      ${niet.length ? `<details class="sectie"><summary>${niet.length} niet (of nog niet) geïndexeerd</summary><ul class="lijst">${niet.map(p => `<li class="klein"><span>${esc(p.url.replace(/^https?:\/\/[^/]+/, ''))}</span><span class="zachter">${esc(p.toestand || p.verdict)}</span></li>`).join('')}</ul></details>` : ''}`;
  });
  ACTIES.psi = el => bezig(el, async () => {
    const uit = $('#psi-uit'); uit.innerHTML = '<p class="laden">Google meet de pagina… (±30 s)</p>';
    const j = await api(`/api/beheer/seo2/psi?pad=${encodeURIComponent($('#psi-pad').value)}&strategie=${S.psiStrat || 'mobile'}&vers=1`);
    if (!j.gekoppeld) { uit.innerHTML = `<div class="melding waarsch">PageSpeed gaf geen resultaat: ${esc(j.reden)}. Zonder API-sleutel deelt Google een kleine gratis limiet met iedereen; een gratis sleutel lost dat op (zie Instellingen).</div>`; return; }
    const sc = (n, v) => `<div class="kpi"><div class="label">${n}</div><div class="waarde">${v ?? '—'}</div>${v != null ? `<div class="balk"><span data-w="${v}"></span></div>` : ''}</div>`;
    const cwv = (n, m, f) => m ? `<li><span>${n}: <b>${f(m.waarde)}</b></span>${badge(m.oordeel === 'FAST', 'Goed', m.oordeel === 'AVERAGE' ? 'Kan beter' : 'Slecht', m.oordeel === 'AVERAGE')}</li>` : '';
    uit.innerHTML = `<div class="raster r-4">${sc('Prestaties', j.scores.prestaties)}${sc('SEO', j.scores.seo)}${sc('Toegankelijkheid', j.scores.toegankelijkheid)}${sc('Best practices', j.scores.praktijken)}</div>
      <div class="raster r-3 sectie">
        <div><h3>Labmeting (Lighthouse)</h3><ul class="lijst klein">${Object.entries({ 'Largest Contentful Paint': j.lab.lcp, 'Cumulative Layout Shift': j.lab.cls, 'Total Blocking Time': j.lab.tbt, 'First Contentful Paint': j.lab.fcp, 'Speed Index': j.lab.si }).map(([k, v]) => `<li><span>${k}</span><b>${esc(v || '—')}</b></li>`).join('')}</ul></div>
        <div><h3>Core Web Vitals (echte gebruikers)</h3>${j.veld ? `<ul class="lijst klein">${cwv('LCP', j.veld.lcp, v => (v / 1000).toFixed(1).replace('.', ',') + ' s')}${cwv('INP', j.veld.inp, v => v + ' ms')}${cwv('CLS', j.veld.cls, v => (v / 100).toFixed(2).replace('.', ','))}</ul>` : '<p class="klein zacht">Google heeft (nog) te weinig echte Chrome-bezoekers op deze pagina om velddata te tonen. Dat is normaal voor nieuwe sites.</p>'}</div>
        <div><h3>Mobiel gebruik</h3><ul class="lijst klein"><li><span class="${j.mobiel.viewport ? 'punt-ok' : 'punt-nok'}">Viewport ingesteld</span></li>${j.mobiel.tekstLeesbaar == null ? '' : `<li><span class="${j.mobiel.tekstLeesbaar ? 'punt-ok' : 'punt-nok'}">Leesbare tekstgrootte</span></li>`}${j.mobiel.tikdoelen == null ? '' : `<li><span class="${j.mobiel.tikdoelen ? 'punt-ok' : 'punt-nok'}">Knoppen groot genoeg</span></li>`}</ul>
          ${j.kansen.length ? `<h3 class="sectie">Kansen</h3><ul class="lijst klein">${j.kansen.map(k => `<li><span>${esc(k.titel)}</span><span class="zachter">${esc(k.winst)}</span></li>`).join('')}</ul>` : ''}</div>
      </div><p class="klein zachter">${esc(j.url)} · ${j.strategie === 'mobile' ? 'mobiel' : 'desktop'} · ${esc(tijd(j.opgehaald))}</p>`;
    stijl(uit);
  });
  ACTIES['pagina-check'] = el => {
    const p = S.audit.paginas[+el.dataset.i];
    open(esc(p.pad), `<p class="zacht">${esc(p.titel)}</p><p>Interne score: <b>${p.score}</b>/100</p>
      <ul class="lijst">${p.punten.map(x => `<li><span class="${x.ok ? 'punt-ok' : 'punt-nok'}">${esc(x.tekst)}</span></li>`).join('')}</ul>
      ${p.zonderAlt?.length ? `<p class="klein zacht sectie">Zonder ALT: ${p.zonderAlt.map(esc).join(', ')}</p>` : ''}`,
    `<a class="knop knop-2" href="${esc((S.siteUrl || '') + p.pad)}" target="_blank" rel="noopener">Bekijk pagina ↗</a><button class="knop" data-a="naar-cms" data-pad="${esc(p.pad)}">Titel & beschrijving aanpassen</button>`);
  };
  ACTIES['naar-cms'] = el => { sluit(); S.tab = 'paginas'; S.openPad = el.dataset.pad; location.hash = 'inhoud'; };

  // ================================================================= INHOUD / SEO-CMS
  VIEWS.inhoud = async () => {
    const j = await api('/api/beheer/cms');
    S.cms = j; S.siteUrl = j.site;
    Object.assign(DIENST, j.diensten);
    const laatstePub = j.publicaties[0];
    const onGepubliceerd = j.laatsteWijziging && (!laatstePub || new Date(j.laatsteWijziging) > new Date(laatstePub.tijd));
    $('#top-acties').innerHTML = `${onGepubliceerd ? '<span class="badge let">Niet-gepubliceerde wijzigingen</span>' : laatstePub ? `<span class="badge goed">Gepubliceerd ${esc(tijd(laatstePub.tijd))}</span>` : ''} <button class="knop knop-klein" data-a="publiceer">Publiceren</button>`;
    const tabs = { paginas: "Pagina's & meta", blog: 'Blog', landings: "Landingspagina's", alts: 'ALT-teksten', redirects: 'Redirects', prijzen: 'Prijzen', reviews: 'Reviews' };
    main.innerHTML = `${j.manifest.fout ? `<div class="melding waarsch">${esc(j.manifest.fout)}</div>` : ''}
      <div class="melding klein">Wijzigingen worden bewaard in de database en staan pas op de website na <b>Publiceren</b> (de site wordt dan in 1 à 3 minuten opnieuw opgebouwd — daardoor blijft ze supersnel).</div>
      <div class="tabs sectie" role="tablist">${Object.entries(tabs).map(([k, v]) => `<button role="tab" type="button" data-a="tab" data-v="${k}" aria-selected="${S.tab === k}">${v}</button>`).join('')}</div>
      <div id="tab-in"></div>`;
    TABS[S.tab]();
    if (S.openPad) { const p = S.openPad; S.openPad = null; paginaEditor(p); }
  };
  ACTIES.tab = el => { S.tab = el.dataset.v; $$('[data-a="tab"]').forEach(b => b.setAttribute('aria-selected', String(b === el))); TABS[S.tab](); stijl(main); };
  ACTIES.publiceer = el => bezig(el, async () => { const r = await api('/api/beheer/publiceer', { method: 'POST' }); toast(r.bericht); setTimeout(route, 800); });
  const herlaadCms = async () => { S.cms = await api('/api/beheer/cms'); route(); };
  const teller = (n, min, max) => `<span class="teller-veld ${n === 0 ? 'slecht' : n < min ? 'let' : n > max ? 'slecht' : 'ok'}">${n} tekens</span>`;

  const TABS = {};
  TABS.paginas = () => {
    const ps = (S.cms.manifest.paginas || []).slice().sort((a, b) => a.pad.localeCompare(b.pad));
    const ov = Object.fromEntries(S.cms.paginas.map(p => [p.pad, p]));
    const score = S.audit ? Object.fromEntries(S.audit.paginas.map(p => [p.pad, p.score])) : {};
    $('#tab-in').innerHTML = `<div class="filters"><input type="search" id="p-zoek" placeholder="Filter op pad of titel" aria-label="Filter"></div>
      <div class="tabel-wrap sectie"><table><thead><tr><th>Pagina</th><th>Titel</th><th class="num">Titel</th><th class="num">Beschr.</th><th>Focus</th><th></th></tr></thead><tbody id="p-rijen">
      ${ps.map(p => { const t = unesc(p.titel), b = unesc(p.beschrijving); return `<tr data-zoek="${esc((p.pad + ' ' + t).toLowerCase())}"><td class="nowrap">${esc(p.pad)}${ov[p.pad] ? ' <span class="badge blauw">aangepast</span>' : ''}</td><td>${esc(t)}</td>
        <td class="num">${badge(t.length >= 25 && t.length <= 65, t.length, t.length, true)}</td><td class="num">${badge(b.length >= 70 && b.length <= 165, b.length, b.length, true)}</td><td class="klein">${esc(p.focus || '')}</td>
        <td class="rechts"><button class="knop knop-2 knop-klein" data-a="pagina-edit" data-pad="${esc(p.pad)}">Bewerk</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="leeg">Geen pagina\'s gevonden: is de nieuwe site al online?</td></tr>'}
      </tbody></table></div>${Object.keys(score).length ? '' : '<p class="klein zachter">Tip: voer in het SEO-dashboard een audit uit om per pagina de checklist te zien.</p>'}`;
    $('#p-zoek').addEventListener('input', e => { const q = e.target.value.toLowerCase(); $$('#p-rijen tr').forEach(r => { r.hidden = q && !r.dataset.zoek.includes(q); }); });
  };
  ACTIES['pagina-edit'] = el => paginaEditor(el.dataset.pad);

  function snippet(url, titel, tekst) {
    const u = url.replace(/^https?:\/\//, '').replace(/\/$/, '').split('/');
    return `<div class="snippet" aria-label="Voorbeeld in Google"><div class="s-url">${esc(u[0])}${u.length > 1 ? ' › ' + esc(u.slice(1).join(' › ')) : ''}</div><div class="s-titel">${esc(titel || '(geen titel)')}</div><div class="s-tekst">${esc(tekst || 'Google kiest zelf een tekst van de pagina als er geen beschrijving is.')}</div></div>`;
  }
  function paginaEditor(pad) {
    const m = (S.cms.manifest.paginas || []).find(p => p.pad === pad) || { pad, titel: '', beschrijving: '', h1: '' };
    const o = S.cms.paginas.find(p => p.pad === pad) || {};
    const a = S.audit?.paginas.find(p => p.pad === pad);
    const titel0 = o.titel || unesc(m.titel), besch0 = o.beschrijving || unesc(m.beschrijving);
    open(`SEO: ${esc(pad)}`, `<form id="pe-form">
      <div class="veld"><label for="pe-titel">SEO-titel <span id="pe-tt"></span></label><input id="pe-titel" name="titel" type="text" maxlength="120" value="${esc(titel0)}"></div>
      <div class="veld"><label for="pe-besch">Meta description <span id="pe-bt"></span></label><textarea id="pe-besch" name="beschrijving" rows="3" maxlength="320">${esc(besch0)}</textarea></div>
      <div class="veld"><label for="pe-focus">Focus-zoekwoord</label><input id="pe-focus" name="focus" type="text" maxlength="80" value="${esc(o.focus || m.focus || '')}" placeholder="bv. website laten maken antwerpen"></div>
      <div class="veld"><label for="pe-links">Extra interne links onderaan ("Lees ook"), één per regel: tekst | /pad/</label><textarea id="pe-links" name="links" rows="3" placeholder="Gratis website-audit | /gratis-website-audit/">${esc((o.links || []).map(l => `${l.tekst} | ${l.url}`).join('\n'))}</textarea></div>
      <h3>Voorbeeld in Google</h3><div id="pe-snip" class="sectie"></div>
      <h3 class="sectie">Checklist</h3><ul class="lijst" id="pe-check"></ul>
      <p class="klein zachter">Leeg laten = de standaardtekst van de site blijft staan. H1 op de pagina: "${esc(unesc(m.h1))}"</p></form>`,
    `${o.pad ? '<button class="knop knop-2" data-a="pe-reset">Terug naar standaard</button>' : ''}<button class="knop" data-a="pe-bewaar">Opslaan</button>`);
    const f = $('#pe-form');
    const update = () => {
      const t = f.titel.value.trim(), b = f.beschrijving.value.trim(), fo = f.focus.value.trim().toLowerCase();
      $('#pe-tt').innerHTML = teller(t.length, 25, 65); $('#pe-bt').innerHTML = teller(b.length, 70, 165);
      $('#pe-snip').innerHTML = snippet(S.cms.site + pad, t, b);
      const has = (x, w) => w.split(/\s+/).every(d => x.toLowerCase().includes(d));
      const punten = [
        [t.length >= 25 && t.length <= 65, 'Titel tussen 25 en 65 tekens'],
        [b.length >= 70 && b.length <= 165, 'Beschrijving tussen 70 en 165 tekens'],
        [/digitaldirect/i.test(t), 'Merknaam in de titel'],
        ...(fo ? [[has(t, fo), `Focus-zoekwoord in de titel`], [has(b, fo), 'Focus-zoekwoord in de beschrijving'], [has(unesc(m.h1), fo), 'Focus-zoekwoord in de H1 (pas je via de sitecode aan)'], [has(pad.replace(/[-/]/g, ' '), fo.replace(/\s+/g, ' ')), 'Focus-zoekwoord in de URL']] : [[false, 'Kies een focus-zoekwoord']]),
        ...(a ? a.punten.filter(x => !['titel', 'beschrijving'].includes(x.id)).map(x => [x.ok, x.tekst + ' (laatste audit)']) : []),
      ];
      $('#pe-check').innerHTML = punten.map(([ok, tx]) => `<li><span class="${ok ? 'punt-ok' : 'punt-nok'}">${esc(tx)}</span></li>`).join('');
    };
    f.addEventListener('input', update); update();
    ACTIES['pe-bewaar'] = btn => bezig(btn, async () => {
      const links = f.links.value.split('\n').map(r => r.split('|').map(s => s.trim())).filter(r => r[0] && r[1]).map(([tekst, url]) => ({ tekst, url }));
      const t = f.titel.value.trim(), b = f.beschrijving.value.trim();
      await api('/api/beheer/cms/pagina', { method: 'PUT', body: { pad, titel: t === unesc(m.titel) && !o.titel ? '' : t, beschrijving: b === unesc(m.beschrijving) && !o.beschrijving ? '' : b, focus: f.focus.value, links } });
      sluit(); toast('Opgeslagen — vergeet niet te publiceren'); herlaadCms();
    });
    ACTIES['pe-reset'] = btn => bezig(btn, async () => { await api('/api/beheer/cms/pagina', { method: 'PUT', body: { pad, titel: '', beschrijving: '', focus: '', links: [] } }); sluit(); toast('Standaardtekst hersteld'); herlaadCms(); });
  }

  // ---- Blog en landingspagina's (gedeelde editor)
  const slugVan = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
  function lijstTab(soort) {
    const rijen = S.cms[soort], blog = soort === 'blog';
    $('#tab-in').innerHTML = `<div class="kaart-kop"><p class="klein zacht">${blog ? 'Artikels verschijnen op /blog/ (NL), /en/blog/, /fr/blog/. Minstens 150 woorden om te publiceren. Koppel vertalingen met dezelfde "groep".' : 'Eigen landingspagina’s voor een specifiek zoekwoord of een campagne. Om "doorway pages" te vermijden vragen we minstens 300 woorden unieke inhoud.'}</p>
      <button class="knop knop-klein" data-a="item-nieuw" data-soort="${soort}">+ Nieuw</button></div>
      <div class="tabel-wrap sectie"><table><thead><tr><th>Titel</th><th>Taal</th><th>URL</th><th>Status</th><th class="num">Woorden</th><th></th></tr></thead><tbody>
      ${rijen.map(r => `<tr><td>${esc(r.titel)}</td><td>${TALEN[r.taal]}</td><td class="klein">/${r.taal === 'nl' ? '' : r.taal + '/'}${blog ? 'blog/' : ''}${esc(r.slug)}/</td><td>${badge(r.status === 'gepubliceerd', 'Gepubliceerd', 'Concept', true)}</td><td class="num">${woorden(r.inhoud)}</td>
        <td class="rechts nowrap"><button class="knop knop-2 knop-klein" data-a="item-edit" data-soort="${soort}" data-id="${r.id}">Bewerk</button></td></tr>`).join('') || `<tr><td colspan="6" class="leeg">Nog niets. Schrijf je eerste ${blog ? 'artikel' : 'landingspagina'}.</td></tr>`}
      </tbody></table></div>`;
  }
  TABS.blog = () => lijstTab('blog');
  TABS.landings = () => lijstTab('landings');
  ACTIES['item-nieuw'] = el => itemEditor(el.dataset.soort, null);
  ACTIES['item-edit'] = el => itemEditor(el.dataset.soort, S.cms[el.dataset.soort].find(r => String(r.id) === el.dataset.id));
  function itemEditor(soort, r) {
    const blog = soort === 'blog';
    r = r || { taal: 'nl', slug: '', titel: '', seo_titel: '', beschrijving: '', inhoud: '', afbeelding: '', afbeelding_alt: '', focus: '', groep: '', status: 'concept', h1: '', intro: '', dienst: '' };
    const veld = (n, l, html) => `<div class="veld"><label for="it-${n}">${l}</label>${html}</div>`;
    open(r.id ? 'Bewerken' : blog ? 'Nieuw artikel' : 'Nieuwe landingspagina', `<form id="it-form">
      <div class="veld-rij">${veld('taal', 'Taal', `<select id="it-taal" name="taal">${Object.entries(TALEN).map(([k, v]) => `<option value="${k}"${r.taal === k ? ' selected' : ''}>${v}</option>`).join('')}</select>`)}
        ${veld('status', 'Status', `<select id="it-status" name="status"><option value="concept">Concept</option><option value="gepubliceerd"${r.status === 'gepubliceerd' ? ' selected' : ''}>Gepubliceerd</option></select>`)}
        ${veld('focus', 'Focus-zoekwoord', `<input id="it-focus" name="focus" type="text" value="${esc(r.focus)}">`)}</div>
      ${veld('titel', blog ? 'Titel (H1)' : 'SEO-titel <span id="it-tt"></span>', `<input id="it-titel" name="titel" type="text" required value="${esc(r.titel)}">`)}
      ${veld('slug', 'URL (slug)', `<input id="it-slug" name="slug" type="text" required pattern="[a-z0-9-]+(/[a-z0-9-]+)*" value="${esc(r.slug)}">`)}
      ${blog ? veld('seo_titel', 'SEO-titel (optioneel, anders de titel) <span id="it-tt"></span>', `<input id="it-seo_titel" name="seo_titel" type="text" maxlength="70" value="${esc(r.seo_titel)}">`) : veld('h1', 'H1 (zichtbare kop)', `<input id="it-h1" name="h1" type="text" value="${esc(r.h1)}">`) + veld('intro', 'Intro', `<textarea id="it-intro" name="intro" rows="2">${esc(r.intro)}</textarea>`)}
      ${veld('beschrijving', 'Meta description <span id="it-bt"></span>', `<textarea id="it-beschrijving" name="beschrijving" rows="2" maxlength="320">${esc(r.beschrijving)}</textarea>`)}
      ${blog ? `<div class="veld-rij">${veld('afbeelding', 'Afbeelding (pad, bv. /img/projects/paylity-dashboard.webp)', `<input id="it-afbeelding" name="afbeelding" type="text" value="${esc(r.afbeelding)}">`)}${veld('afbeelding_alt', 'ALT-tekst afbeelding', `<input id="it-afbeelding_alt" name="afbeelding_alt" type="text" value="${esc(r.afbeelding_alt)}">`)}</div>
        ${veld('groep', 'Vertalingsgroep (zelfde woord voor NL/EN/FR-versie)', `<input id="it-groep" name="groep" type="text" value="${esc(r.groep)}">`)}`
        : veld('dienst', 'Gekoppelde dienst', `<select id="it-dienst" name="dienst"><option value="">—</option>${Object.entries(DIENST).filter(([k]) => k !== 'anders').map(([k, v]) => `<option value="${k}"${r.dienst === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>`)}
      ${veld('inhoud', 'Inhoud (Markdown: ## kop, ### subkop, - lijst, **vet**, [link](/pad/)) <span id="it-wc" class="teller-veld"></span>', `<textarea id="it-inhoud" name="inhoud" rows="14">${esc(r.inhoud)}</textarea>`)}
      <h3>Voorbeeld in Google</h3><div id="it-snip" class="sectie"></div></form>`,
    `${r.id ? `<button class="knop knop-gevaar" data-a="item-weg" data-soort="${soort}" data-id="${r.id}">Verwijderen</button>` : ''}<button class="knop" data-a="item-bewaar">Opslaan</button>`);
    const f = $('#it-form');
    let slugAuto = !r.slug;
    f.slug.addEventListener('input', () => { slugAuto = false; });
    const update = () => {
      if (slugAuto) f.slug.value = slugVan(f.titel.value);
      const t = (blog ? (f.seo_titel.value || f.titel.value + ' | DigitalDirect') : f.titel.value).trim(), b = f.beschrijving.value.trim(), n = woorden(f.inhoud.value), min = blog ? 150 : 300;
      $('#it-tt').innerHTML = teller(t.length, 25, 65); $('#it-bt').innerHTML = teller(b.length, 70, 165);
      const wc = $('#it-wc'); wc.textContent = `${n} woorden`; wc.className = 'teller-veld ' + (n >= min ? 'ok' : 'let');
      $('#it-snip').innerHTML = snippet(`${S.cms.site}/${f.taal.value === 'nl' ? '' : f.taal.value + '/'}${blog ? 'blog/' : ''}${f.slug.value}/`, t, b);
    };
    f.addEventListener('input', update); update();
    ACTIES['item-bewaar'] = btn => bezig(btn, async () => {
      const body = Object.fromEntries(new FormData(f));
      await api(`/api/beheer/${soort}${r.id ? '/' + r.id : ''}`, { method: r.id ? 'PUT' : 'POST', body });
      sluit(); toast('Opgeslagen — vergeet niet te publiceren'); herlaadCms();
    });
  }
  ACTIES['item-weg'] = el => { if (confirm('Definitief verwijderen? Overweeg een redirect naar een verwante pagina.')) bezig(el, async () => { await api(`/api/beheer/${el.dataset.soort}/${el.dataset.id}`, { method: 'DELETE' }); sluit(); herlaadCms(); }); };

  // ---- ALT-teksten
  TABS.alts = () => {
    const beelden = new Map();
    for (const p of S.cms.manifest.paginas || []) for (const b of p.beelden || []) {
      if (!b.src.startsWith('/')) continue;
      const k = `${p.taal}|${b.src}`;
      if (!beelden.has(k)) beelden.set(k, { taal: p.taal, src: b.src, alt: unesc(b.alt ?? ''), paginas: [] });
      beelden.get(k).paginas.push(p.pad);
    }
    const lijst = [...beelden.entries()].sort((a, b) => (a[1].alt ? 1 : 0) - (b[1].alt ? 1 : 0) || a[0].localeCompare(b[0]));
    $('#tab-in').innerHTML = `<p class="klein zacht">Een goede ALT-tekst beschrijft wat er op de afbeelding staat (voor blinden én voor Google Afbeeldingen). Per taal apart.</p>
      <div class="tabel-wrap"><table><thead><tr><th>Afbeelding</th><th>Taal</th><th>ALT-tekst</th><th></th></tr></thead><tbody>
      ${lijst.map(([k, b]) => `<tr><td><img src="${esc(S.cms.site + b.src)}" alt="" width="96" height="60" loading="lazy" class="mini"><div class="klein zachter">${esc(b.src.split('/').pop())}</div></td><td>${TALEN[b.taal]}</td>
        <td><textarea rows="2" data-alt="${esc(k)}" aria-label="ALT-tekst" maxlength="200">${esc(S.cms.alts[k] || b.alt)}</textarea><div class="klein zachter">op ${b.paginas.length} pagina('s)</div></td>
        <td><button class="knop knop-2 knop-klein" data-a="alt-bewaar" data-k="${esc(k)}">Opslaan</button></td></tr>`).join('') || '<tr><td colspan="4" class="leeg">Geen afbeeldingen gevonden.</td></tr>'}
      </tbody></table></div>`;
  };
  ACTIES['alt-bewaar'] = el => bezig(el, async () => { const v = $(`textarea[data-alt="${CSS.escape(el.dataset.k)}"]`).value; await api('/api/beheer/cms/alt', { method: 'PUT', body: { sleutel: el.dataset.k, alt: v } }); S.cms.alts[el.dataset.k] = v; toast('ALT bewaard — publiceer om toe te passen'); });

  // ---- Redirects
  TABS.redirects = () => {
    $('#tab-in').innerHTML = `<p class="klein zacht">Gebruik een redirect als je een pagina verwijdert of een URL verandert, zodat bezoekers en Google op de juiste pagina terechtkomen. Ook handig bij een domeinwissel.</p>
      <form id="rd-form" class="veld-rij"><div class="veld"><label for="rd-van">Oud pad</label><input id="rd-van" name="van" type="text" placeholder="/oude-pagina/" required></div><div class="veld"><label for="rd-naar">Nieuw (pad of https-adres)</label><input id="rd-naar" name="naar" type="text" placeholder="/diensten/" required></div><div class="veld"><label>&nbsp;</label><button class="knop" type="submit">Toevoegen</button></div></form>
      <table class="sectie"><thead><tr><th>Van</th><th>Naar</th><th></th></tr></thead><tbody>${S.cms.redirects.map(r => `<tr><td>${esc(r.van)}</td><td>${esc(r.naar)}</td><td class="rechts"><button class="knop-link klein" data-a="rd-weg" data-id="${r.id}">verwijder</button></td></tr>`).join('') || '<tr><td colspan="3" class="leeg">Geen redirects.</td></tr>'}</tbody></table>`;
    $('#rd-form').addEventListener('submit', async e => { e.preventDefault(); await bezig($('button', e.target), async () => { await api('/api/beheer/redirects', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); toast('Redirect toegevoegd'); herlaadCms(); }); });
  };
  ACTIES['rd-weg'] = el => bezig(el, async () => { await api('/api/beheer/redirects/' + el.dataset.id, { method: 'DELETE' }); herlaadCms(); });

  // ---- Prijzen
  TABS.prijzen = () => {
    const eigen = S.cms.instellingen.prijzen || {};
    $('#tab-in').innerHTML = `<div class="melding klein">Dit zijn je tarieven exclusief btw. Pas een bedrag aan en klik op Publiceren: de dienstpagina’s, de prijspagina, de calculator, het menu en de SEO-titels in alle drie de talen worden automatisch bijgewerkt.</div>
      <form id="pr-form" class="sectie"><div class="raster r-3">${Object.entries(S.cms.prijsLabels).map(([k, l]) => `<div class="veld"><label for="pr-${k}">${esc(l)}</label><input id="pr-${k}" name="${k}" type="number" min="0" step="1" value="${eigen[k] ?? S.cms.prijzenStandaard[k]}"><span class="klein zachter">standaard € ${getal(S.cms.prijzenStandaard[k])}</span></div>`).join('')}</div>
      <button class="knop" type="submit">Prijzen opslaan</button></form>`;
    $('#pr-form').addEventListener('submit', async e => { e.preventDefault(); await bezig($('button', e.target), async () => { const w = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, Number(v)])); await api('/api/beheer/instellingen/prijzen', { method: 'PUT', body: { waarde: w } }); toast('Prijzen bewaard — publiceer om toe te passen'); herlaadCms(); }); });
  };

  // ---- Reviews (alleen echte, met toestemming)
  TABS.reviews = () => {
    $('#tab-in').innerHTML = `<div class="melding klein">Voeg alleen <b>echte</b> reviews toe van klanten die toestemming gaven om hun naam en tekst te tonen. Zichtbare reviews verschijnen op de projectenpagina. Zonder reviews wordt die sectie gewoon niet getoond.</div>
      <form id="rv-form" class="sectie"><div class="veld-rij"><div class="veld"><label for="rv-naam">Naam klant</label><input id="rv-naam" name="naam" type="text" required></div><div class="veld"><label for="rv-bedrijf">Bedrijf</label><input id="rv-bedrijf" name="bedrijf" type="text"></div>
        <div class="veld"><label for="rv-taal">Taal</label><select id="rv-taal" name="taal"><option value="">Alle talen</option>${Object.entries(TALEN).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div></div>
        <div class="veld"><label for="rv-tekst">Reviewtekst (letterlijk)</label><textarea id="rv-tekst" name="tekst" rows="3" required></textarea></div>
        <label class="check"><input type="checkbox" name="toestemming" required> De klant gaf toestemming om dit te publiceren</label>
        <label class="check"><input type="checkbox" name="zichtbaar" checked> Tonen op de website</label>
        <button class="knop sectie" type="submit">Review toevoegen</button></form>
      <ul class="lijst sectie">${S.cms.reviews.map(r => `<li><span><b>${esc(r.naam)}</b>${r.bedrijf ? ' · ' + esc(r.bedrijf) : ''}<br><span class="zacht klein">${esc(r.tekst)}</span></span><span class="nowrap"><label class="check klein"><input type="checkbox" data-rv="${r.id}" ${r.zichtbaar ? 'checked' : ''}> zichtbaar</label> <button class="knop-link klein" data-a="rv-weg" data-id="${r.id}">verwijder</button></span></li>`).join('') || '<li class="leeg">Nog geen reviews.</li>'}</ul>`;
    $('#rv-form').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; await bezig($('button', f), async () => { await api('/api/beheer/reviews', { method: 'POST', body: { naam: f.naam.value, bedrijf: f.bedrijf.value, taal: f.taal.value, tekst: f.tekst.value, toestemming: f.toestemming.checked, zichtbaar: f.zichtbaar.checked } }); toast('Review toegevoegd'); herlaadCms(); }); });
    $$('[data-rv]').forEach(c => c.addEventListener('change', () => bezig(null, async () => { await api('/api/beheer/reviews/' + c.dataset.rv, { method: 'PATCH', body: { zichtbaar: c.checked } }); toast('Bewaard — publiceer om toe te passen'); })));
  };
  ACTIES['rv-weg'] = el => { if (confirm('Review verwijderen?')) bezig(el, async () => { await api('/api/beheer/reviews/' + el.dataset.id, { method: 'DELETE' }); herlaadCms(); }); };

  // ================================================================= GESPREKKEN (boekingen)
  const BST = { nieuw: 'Nieuw', bevestigd: 'Bevestigd', afgerond: 'Afgerond', geannuleerd: 'Geannuleerd' };
  VIEWS.boekingen = async () => {
    const j = await api('/api/beheer/boekingen');
    const komend = j.boekingen.filter(b => b.datum >= j.vandaag && b.status !== 'geannuleerd');
    const rest = j.boekingen.filter(b => !komend.includes(b)).reverse();
    const rij = b => `<tr><td class="nowrap">${esc(dag(b.datum))} ${esc(b.tijd)}</td><td><b>${esc(b.naam)}</b><div class="klein zacht">${esc(b.dienst)} · ${esc((b.taal || '').toUpperCase())}</div>${b.bericht ? `<div class="klein zachter">${esc(b.bericht)}</div>` : ''}</td>
      <td class="klein"><a href="tel:${esc(b.telefoon.replace(/\s/g, ''))}">${esc(b.telefoon)}</a>${b.email ? `<br><a href="mailto:${esc(b.email)}">${esc(b.email)}</a>` : ''}</td>
      <td><select data-bk="${b.id}" aria-label="Status">${Object.entries(BST).map(([k, v]) => `<option value="${k}"${b.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select></td>
      <td class="rechts"><button class="knop-link klein" data-a="bk-weg" data-id="${b.id}">verwijder</button></td></tr>`;
    const tabel = (rijen, leeg) => `<div class="tabel-wrap"><table><thead><tr><th>Wanneer</th><th>Wie</th><th>Contact</th><th>Status</th><th></th></tr></thead><tbody>${rijen.map(rij).join('') || `<tr><td colspan="5" class="leeg">${leeg}</td></tr>`}</tbody></table></div>`;
    main.innerHTML = kaart(`Komende gesprekken (${komend.length})`, tabel(komend, 'Geen geplande gesprekken.')) + `<div class="sectie">${kaart('Eerdere en geannuleerde', tabel(rest.slice(0, 100), 'Nog niets.'))}</div>
      <p class="klein zachter sectie">Elk geboekt gesprek staat ook als lead in het CRM (soort "Gesprek").</p>`;
    $$('[data-bk]').forEach(s => s.addEventListener('change', () => bezig(null, async () => { await api('/api/beheer/boekingen/' + s.dataset.bk, { method: 'PATCH', body: { status: s.value } }); toast('Status bewaard'); })));
  };
  ACTIES['bk-weg'] = el => { if (confirm('Deze boeking verwijderen?')) bezig(el, async () => { await api('/api/beheer/boekingen/' + el.dataset.id, { method: 'DELETE' }); route(); }); };

  // ================================================================= INSTELLINGEN
  const UITLEG = {
    GOOGLE_SERVICE_ACCOUNT_JSON: 'Google Cloud Console → nieuw project → API’s inschakelen (Search Console API, Google Analytics Data API) → IAM → Serviceaccounts → Sleutel maken (JSON). Plak de volledige inhoud van het bestand. Gratis.',
    GSC_SITE_URL: 'Precies zoals in Search Console, bv. "sc-domain:digitaldirect.be" (domeinproperty) of "https://digitaldirect.be/". Voeg het e-mailadres van de serviceaccount toe als gebruiker (Instellingen → Gebruikers en rechten).',
    GA4_PROPERTY_ID: 'Analytics → Beheer → Property-instellingen → Property-ID (alleen cijfers). Voeg de serviceaccount toe als "Kijker" bij Property-toegangsbeheer.',
    PAGESPEED_API_KEY: 'Optioneel en gratis: Google Cloud Console → API’s → PageSpeed Insights API inschakelen → Inloggegevens → API-sleutel.',
    RESEND_API_KEY: 'resend.com → gratis account (3.000 mails/maand) → API Keys → Create. Zonder eigen domein kun je als afzender "onboarding@resend.dev" gebruiken (alleen naar je eigen adres).',
    MAIL_FROM: 'Bv. "DigitalDirect <meldingen@digitaldirect.be>" (domein eerst verifiëren in Resend) of "onboarding@resend.dev".',
    MAIL_TO: 'Het adres waar je een mail wilt krijgen bij elke nieuwe aanvraag.',
    STRIPE_SECRET_KEY: 'Optioneel. stripe.com → account op naam van het bedrijf (laat een ouder dit aanmaken) → Developers → API keys → Secret key. Begin met sk_test_ (Test Mode). Zonder sleutel blijft bestellen werken met betaling via overschrijving.',
    STRIPE_WEBHOOK_SECRET: 'Stripe → Developers → Webhooks → Add endpoint: https://weblity-beheer.onrender.com/api/stripe/webhook met de events checkout.session.completed en checkout.session.async_payment_succeeded → Signing secret (whsec_…).',
    SITE_DEPLOY_HOOK: 'Render → de statische site "digitaldirect" → Settings → Deploy Hook → kopiëren. Daarmee start de knop Publiceren een nieuwe build.',
  };
  VIEWS.instellingen = async () => {
    const [k, cms, push] = await Promise.all([api('/api/beheer/koppelingen'), api('/api/beheer/cms'), api('/api/beheer/push').catch(() => ({}))]);
    const inst = cms.instellingen, doel = inst.doel || { klanten: 5, omzet_cent: 0 }, bed = inst.bedrijf || {};
    main.innerHTML = `
      <div class="raster r-2">
        ${kaart('Maanddoel', `<form id="doel-form"><div class="veld-rij"><div class="veld"><label for="d-k">Nieuwe klanten per maand</label><input id="d-k" name="klanten" type="number" min="1" max="1000" value="${doel.klanten}"></div><div class="veld"><label for="d-o">Omzetdoel per maand (€, optioneel)</label><input id="d-o" name="omzet" type="number" min="0" step="100" value="${doel.omzet_cent ? doel.omzet_cent / 100 : ''}"></div></div><button class="knop" type="submit">Opslaan</button></form>`)}
        ${kaart('Meldingen op dit toestel', `<p class="klein zacht">Pushmelding bij elke nieuwe aanvraag of boeking (zonder persoonsgegevens in de melding). ${push.toestellen != null ? `Aangemelde toestellen: ${push.toestellen}.` : ''}</p>
          <div class="filters"><button class="knop knop-klein" data-a="push-aan">Meldingen aanzetten</button><button class="knop knop-2 knop-klein" data-a="push-test">Testmelding</button><button class="knop knop-2 knop-klein" data-a="push-uit">Uitzetten</button></div>
          <p class="klein zachter">Op iPhone: open dit beheer eerst via "Deel → Zet op beginscherm".</p>`)}
      </div>
      <section class="kaart sectie"><div class="kaart-kop"><h2>Koppelingen (API's)</h2><span class="klein zachter">Versleuteld bewaard · geheime waarden worden nooit meer getoond</span></div>
        <div class="tabel-wrap"><table><tbody>${k.koppelingen.map(x => `<tr><td><b>${esc(x.label)}</b><div class="klein zachter">${esc(UITLEG[x.naam] || '')}</div></td>
          <td class="nowrap">${x.ingesteld ? `<span class="badge goed">Ingesteld${x.bron === 'render' ? ' (Render)' : ''}</span><div class="klein zacht">${esc(x.toon)}</div>` : '<span class="badge">Niet ingesteld</span>'}</td>
          <td class="rechts nowrap"><button class="knop knop-2 knop-klein" data-a="kp-zet" data-n="${x.naam}" data-l="${esc(x.label)}" data-g="${x.geheim ? 1 : 0}">${x.ingesteld ? 'Wijzig' : 'Instellen'}</button>${x.bron === 'beheer' ? ` <button class="knop-link klein" data-a="kp-wis" data-n="${x.naam}">wis</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
        <div class="filters sectie"><button class="knop knop-klein" data-a="test-google">Test Google-koppeling</button><button class="knop knop-klein" data-a="test-mail">Stuur testmail</button></div>
        <div id="test-uit" class="sectie"></div></section>
      <div class="raster r-2 sectie">
        ${kaart('Google-instellingen voor de website', `<form id="g-form"><div class="veld"><label for="g-ga4">GA4 meet-ID (G-XXXXXXXXXX)</label><input id="g-ga4" name="ga4_id" type="text" value="${esc(inst.ga4_id || '')}" placeholder="G-…"><span class="klein zachter">Leeg = geen Google Analytics en dus ook geen cookiebanner. Met ID: GA4 laadt pas na toestemming (GDPR).</span></div>
          <div class="veld"><label for="g-ver">Search Console-verificatiecode (HTML-tag)</label><input id="g-ver" name="google_verificatie" type="text" value="${esc(inst.google_verificatie || '')}" placeholder='<meta name="google-site-verification" content="…">'></div>
          <button class="knop" type="submit">Opslaan</button><p class="klein zachter">Daarna publiceren (Inhoud → Publiceren).</p></form>`)}
        ${kaart('Bedrijfsgegevens', `<form id="b-form"><p class="klein zacht">Verplicht op een Belgische bedrijfswebsite (footer, privacyverklaring). Alleen echte gegevens invullen; lege velden worden niet getoond.</p>
          <div class="veld"><label for="b-naam">Juridische naam</label><input id="b-naam" name="naam" type="text" value="${esc(bed.naam || '')}"></div>
          <div class="veld"><label for="b-adres">Adres (maatschappelijke zetel)</label><input id="b-adres" name="adres" type="text" value="${esc(bed.adres || '')}"></div>
          <div class="veld-rij"><div class="veld"><label for="b-kbo">Ondernemingsnummer (KBO)</label><input id="b-kbo" name="kbo" type="text" value="${esc(bed.kbo || '')}" placeholder="0123.456.789"></div><div class="veld"><label for="b-btw">Btw-nummer</label><input id="b-btw" name="btw" type="text" value="${esc(bed.btw || '')}" placeholder="BE0123.456.789"></div></div>
          <div class="veld"><label for="b-email">Contact-e-mail</label><input id="b-email" name="email" type="email" value="${esc(bed.email || '')}"></div>
          <button class="knop" type="submit">Opslaan</button></form>`)}
      </div>`;
    $('#doel-form').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; await bezig($('button', f), async () => { await api('/api/beheer/instellingen/doel', { method: 'PUT', body: { waarde: { klanten: Number(f.klanten.value), omzet_cent: Math.round(Number(f.omzet.value || 0) * 100) } } }); toast('Doel bewaard'); }); });
    $('#g-form').addEventListener('submit', async e => { e.preventDefault(); const f = e.target; await bezig($('button', f), async () => {
      const a = await api('/api/beheer/instellingen/ga4_id', { method: 'PUT', body: { waarde: f.ga4_id.value } }); f.ga4_id.value = a.waarde;
      const b = await api('/api/beheer/instellingen/google_verificatie', { method: 'PUT', body: { waarde: f.google_verificatie.value } }); f.google_verificatie.value = b.waarde;
      toast('Bewaard — publiceer om toe te passen'); }); });
    $('#b-form').addEventListener('submit', async e => { e.preventDefault(); await bezig($('button', e.target), async () => { await api('/api/beheer/instellingen/bedrijf', { method: 'PUT', body: { waarde: Object.fromEntries(new FormData(e.target)) } }); toast('Bewaard — publiceer om toe te passen'); }); });
  };
  ACTIES['kp-zet'] = el => {
    const groot = el.dataset.n === 'GOOGLE_SERVICE_ACCOUNT_JSON';
    open(esc(el.dataset.l), `<form id="kp-form"><p class="klein zacht">${esc(UITLEG[el.dataset.n] || '')}</p>
      <div class="veld">${groot ? '<textarea name="waarde" rows="8" required spellcheck="false" autocomplete="off" aria-label="Waarde" placeholder="{ &quot;type&quot;: &quot;service_account&quot;, … }"></textarea>' : `<input name="waarde" type="${el.dataset.g === '1' ? 'password' : 'text'}" required autocomplete="off" spellcheck="false" aria-label="Waarde">`}</div>
      ${groot ? '<p class="klein zachter">Of kies het .json-bestand: <input type="file" accept=".json,application/json" id="kp-bestand"></p>' : ''}
      <p class="klein zachter">Wordt versleuteld opgeslagen. Na opslaan toont het beheer nooit meer de volledige waarde.</p></form>`, '<button class="knop" data-a="kp-bewaar">Opslaan</button>');
    $('#kp-bestand')?.addEventListener('change', async e => { const b = e.target.files[0]; if (b && b.size < 20000) $('#kp-form').waarde.value = await b.text(); });
    ACTIES['kp-bewaar'] = btn => bezig(btn, async () => { await api('/api/beheer/koppelingen/' + el.dataset.n, { method: 'PUT', body: { waarde: $('#kp-form').waarde.value } }); sluit(); toast('Koppeling bewaard'); route(); });
  };
  ACTIES['kp-wis'] = el => { if (confirm('Deze koppeling wissen?')) bezig(el, async () => { await api('/api/beheer/koppelingen/' + el.dataset.n, { method: 'DELETE' }); route(); }); };
  ACTIES['test-google'] = el => bezig(el, async () => {
    const uit = $('#test-uit'); uit.innerHTML = '<p class="laden">Testen…</p>';
    try {
      const j = await api('/api/beheer/koppelingen/test-google', { method: 'POST' });
      uit.innerHTML = `<div class="melding"><b>Google aanvaardt de serviceaccount</b> (${esc(j.email)}).<br>Toegang tot Search Console-sites: ${j.sites.length ? j.sites.map(esc).join(', ') : 'nog geen'}.
        ${j.gsc ? `<br>Search Console: ${j.gsc === 'ok' ? '✓ werkt' : esc(j.gsc)}` : ''}${j.ga4 ? `<br>GA4: ${j.ga4 === 'ok' ? '✓ werkt' : esc(j.ga4)}` : ''}</div>`;
    } catch (err) { uit.innerHTML = `<div class="melding waarsch">${esc(err.message)}</div>`; }
  });
  ACTIES['test-mail'] = el => bezig(el, async () => { const r = await api('/api/beheer/koppelingen/test-mail', { method: 'POST' }); toast(r.klantmails ? 'Testmail + voorbeeld van de klantbevestiging verstuurd — kijk in je inbox' : 'Testmail + voorbeeld verstuurd. Let op: klanten krijgen pas een bevestiging als je eigen domein in Resend geverifieerd is en als afzender staat.'); });

  // Pushmeldingen
  const naarBytes = b64 => { const p = '='.repeat((4 - b64.length % 4) % 4); const r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
  ACTIES['push-aan'] = el => bezig(el, async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('Dit toestel of deze browser ondersteunt geen meldingen.');
    if (await Notification.requestPermission() !== 'granted') throw new Error('Je gaf geen toestemming voor meldingen.');
    const { sleutel } = await api('/api/beheer/push');
    if (!sleutel) throw new Error('Meldingen zijn op de server nog niet ingesteld (VAPID-sleutels).');
    const w = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
    const ab = (await w.pushManager.getSubscription()) || await w.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: naarBytes(sleutel) });
    await api('/api/beheer/push', { method: 'POST', body: { abonnement: ab.toJSON() } });
    toast('Meldingen staan aan op dit toestel'); route();
  });
  ACTIES['push-test'] = el => bezig(el, async () => { const r = await api('/api/beheer/testmelding', { method: 'POST' }); toast(`Testmelding verstuurd naar ${r.toestellen} toestel(len)`); });
  ACTIES['push-uit'] = el => bezig(el, async () => {
    const w = await navigator.serviceWorker?.getRegistration('/'); const ab = await w?.pushManager.getSubscription();
    if (ab) { await api('/api/beheer/push', { method: 'DELETE', body: { endpoint: ab.endpoint } }); await ab.unsubscribe(); }
    toast('Meldingen uitgezet op dit toestel'); route();
  });
})();

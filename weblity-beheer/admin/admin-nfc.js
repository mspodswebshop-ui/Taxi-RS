// DigitalDirect beheer: Google Review NFC — bestellingen, voorraad, cijfers en instellingen.
// Alleen echte gegevens uit de database: geen voorbeeldcijfers.
(() => {
  'use strict';
  const { $, $$, esc, euro, getal, dag, tijd, api, toast, bezig, open, sluit, kaart, badge, VIEWS, ACTIES, S, main, route } = window.DD;
  const STATUS = { nieuw: 'Nieuw', bevestigd: 'Bevestigd', betaald: 'Betaald', geprogrammeerd: 'Geprogrammeerd', verzonden: 'Verzonden', afgerond: 'Afgerond', geannuleerd: 'Geannuleerd' };
  const KLEUR = { nieuw: 'blauw', bevestigd: 'let', betaald: 'goed', geprogrammeerd: 'goed', verzonden: 'goed', afgerond: '', geannuleerd: 'slecht' };
  const statusBadge = s => `<span class="badge ${KLEUR[s] || ''}">${esc(STATUS[s] || s)}</span>`;
  const naarCent = v => { const s = String(v ?? '').trim().replace(/\s|€/g, '').replace(',', '.'); if (s === '') return 0; const n = Number(s); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; };
  const centTekst = c => (c ? (c / 100).toFixed(2).replace('.', ',') : '');
  const NL = 'nl-BE';
  const maandKort = m => new Intl.DateTimeFormat(NL, { month: 'short', timeZone: 'UTC' }).format(new Date(m + '-15T12:00:00Z'));
  const maandLang = m => new Intl.DateTimeFormat(NL, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-15T12:00:00Z'));

  VIEWS.nfc = async sub => {
    const d = await api('/api/beheer/nfc');
    S.nfc = d;
    const t = d.totaal, b = d.bestellingen;
    const nodig = b.filter(x => ['nieuw', 'bevestigd', 'betaald'].includes(x.status) && !x.afgeboekt).reduce((s, x) => s + x.aantal, 0);
    const f = S.nfcFilter || '';
    const lijst = f ? b.filter(x => x.status === f) : b;
    $('#top-acties').innerHTML = `<a class="knop knop-2 knop-klein" href="${esc((S.siteUrl || 'https://digitaldirect.be') + '/google-nfc/')}" target="_blank" rel="noopener">Productpagina ↗</a>`;
    main.innerHTML = `
      <div class="raster r-4">
        <section class="kaart kpi"><div class="label">Omzet (betaald)</div><div class="waarde">${euro(t.omzet_cent)}</div><div class="sub">${getal(t.bestellingen)} bestellingen · ${getal(t.stickers)} stickers</div></section>
        <section class="kaart kpi"><div class="label">Inkoopkosten</div><div class="waarde">${euro(t.kost_cent, 2)}</div><div class="sub">van betaalde bestellingen</div></section>
        <section class="kaart kpi"><div class="label">Winst (omzet − inkoop)</div><div class="waarde">${euro(t.winst_cent)}</div><div class="sub">${t.omzet_cent ? Math.round(100 * t.winst_cent / t.omzet_cent) + ' % marge' : 'nog geen verkopen'}</div></section>
        <section class="kaart kpi"><div class="label">Voorraad</div><div class="waarde">${getal(d.voorraad)}</div><div class="sub">${nodig ? `${getal(nodig)} nodig voor open bestellingen${nodig > d.voorraad ? ' — <b>te weinig</b>' : ''}` : 'stickers op voorraad'}</div></section>
      </div>
      ${!d.instellingen.inkoop_cent ? '<div class="melding waarsch sectie">Vul je <b>inkoopprijs per sticker</b> in bij Instellingen hieronder. Anders kan de winst niet juist berekend worden.</div>' : ''}
      ${t.te_programmeren ? `<div class="melding sectie"><b>${t.te_programmeren}</b> bestelling(en) wachten op programmeren.</div>` : ''}
      ${t.open_cent ? `<p class="klein zacht sectie">Nog niet betaald (nieuw of bevestigd): ${euro(t.open_cent)}.</p>` : ''}
      ${kaart('Verkopen per maand', '<div id="g-nfc"></div><p class="klein zachter">Betaalde bestellingen, per maand van betaling. Winst = bedrag − inkoopkost van die bestelling.</p>', '', 'sectie')}
      <section class="kaart sectie"><div class="kaart-kop"><h2>Bestellingen</h2>
        <div class="filters"><select id="nfc-filter" aria-label="Filter op status"><option value="">Alle statussen (${b.length})</option>${d.statussen.map(s => `<option value="${s}"${s === f ? ' selected' : ''}>${STATUS[s]} (${b.filter(x => x.status === s).length})</option>`).join('')}</select></div></div>
        <div class="tabel-wrap"><table><thead><tr><th>#</th><th>Datum</th><th>Bedrijf</th><th class="num">Stickers</th><th class="num">Bedrag</th><th>Status</th><th>NFC</th><th></th></tr></thead><tbody>
        ${lijst.map(x => `<tr><td>${x.id}</td><td class="nowrap">${esc(dag(x.aangemaakt))}</td><td>${esc(x.bedrijf)}<div class="klein zachter">${esc(x.naam)} · ${esc(x.gemeente)}</div></td>
          <td class="num">${x.aantal}</td><td class="num">${euro(x.bedrag_cent)}</td><td>${statusBadge(x.status)}</td>
          <td>${badge(x.geprogrammeerd, 'Geprogrammeerd', 'Nog niet', !x.geprogrammeerd)}</td>
          <td class="rechts"><button class="knop knop-2 knop-klein" data-a="nfc-open" data-id="${x.id}">Open</button></td></tr>`).join('') || `<tr><td colspan="8" class="leeg">${b.length ? 'Geen bestellingen met deze status.' : 'Nog geen bestellingen. Ze verschijnen hier zodra iemand het formulier op /google-nfc/ invult.'}</td></tr>`}
        </tbody></table></div></section>
      <div class="raster r-2 sectie">
        <section class="kaart"><div class="kaart-kop"><h2>Voorraad aanpassen</h2><span class="badge ${d.voorraad > 0 ? 'goed' : 'slecht'}">${getal(d.voorraad)} op voorraad</span></div>
          <form id="nfc-voorraad" class="stapel">
            <label>Aantal stickers <input type="number" name="aantal" step="1" required placeholder="bv. 50 (inkoop) of -2 (kapot)"></label>
            <label>Wat je ervoor betaalde, totaal in € (optioneel) <input type="text" name="kost" inputmode="decimal" placeholder="bv. 42,50"></label>
            <label>Reden <input type="text" name="reden" maxlength="200" placeholder="bv. Inkoop bij leverancier X"></label>
            <button class="knop" type="submit">Opslaan</button>
            <p class="klein zachter">Bij een bestelling wordt de voorraad automatisch verminderd zodra de stickers <b>geprogrammeerd</b> zijn, en teruggezet bij annuleren.</p>
          </form>
          <h3 class="sectie">Laatste wijzigingen</h3>
          <ul class="lijst klein">${d.mutaties.slice(0, 15).map(m => `<li><span>${esc(tijd(m.tijd))} · ${esc(m.reden)}${m.kost_cent ? ` · ${euro(m.kost_cent, 2)}` : ''}</span><b>${m.aantal > 0 ? '+' : ''}${m.aantal}</b></li>`).join('') || '<li class="leeg">Nog geen voorraad ingevoerd.</li>'}</ul>
        </section>
        <section class="kaart"><div class="kaart-kop"><h2>Instellingen</h2></div>
          <form id="nfc-inst" class="stapel">
            <label>Inkoopprijs per sticker in € <input type="text" name="inkoop" inputmode="decimal" value="${esc(centTekst(d.instellingen.inkoop_cent))}" placeholder="bv. 0,85"></label>
            <label>Verzendkost per bestelling in € (0 = gratis / niet aangerekend) <input type="text" name="verzend" inputmode="decimal" value="${esc(centTekst(d.instellingen.verzend_cent))}" placeholder="0"></label>
            <label>Levertijd (getoond in de FAQ en de bevestigingsmail; leeg = geen belofte) <input type="text" name="levertijd" maxlength="120" value="${esc(d.instellingen.levertijd)}" placeholder="bv. 3 à 5 werkdagen na betaling"></label>
            <label>Productfoto (https-link naar .jpg/.png/.webp; leeg = illustratie) <input type="url" name="foto" value="${esc(d.instellingen.foto)}" placeholder="https://…/sticker.webp"></label>
            <label>ALT-tekst van de foto <input type="text" name="foto_alt" maxlength="160" value="${esc(d.instellingen.foto_alt)}"></label>
            <button class="knop" type="submit">Opslaan</button>
            <p class="klein zachter">Prijzen per pakket pas je aan bij <a href="#inhoud">Inhoud → Prijzen</a> (Google NFC). Verzendkost, levertijd en foto staan op de website na <b>Publiceren</b>; nieuwe bestellingen gebruiken ze meteen.</p>
          </form>
        </section>
      </div>`;

    // Grafiek: laatste 12 maanden, ook maanden zonder verkoop.
    const maanden = []; const nu = new Date();
    for (let i = 11; i >= 0; i--) { const x = new Date(Date.UTC(nu.getUTCFullYear(), nu.getUTCMonth() - i, 15)); maanden.push(x.toISOString().slice(0, 7)); }
    const per = Object.fromEntries(d.maanden.map(m => [m.maand, m]));
    const K = Grafiek.KLEUR;
    Grafiek.staaf($('#g-nfc'), { titel: 'Verkopen per maand', labels: maanden, kort: maandKort, lang: maandLang,
      reeksen: [{ naam: 'Omzet', waarden: maanden.map(m => per[m]?.omzet || 0), kleur: K.s1 }, { naam: 'Winst', waarden: maanden.map(m => (per[m]?.omzet || 0) - (per[m]?.kost || 0)), kleur: K.s3 }],
      fmt: c => euro(c), asFmt: c => euro(c) });

    $('#nfc-filter').addEventListener('change', e => { S.nfcFilter = e.target.value; route(); });
    $('#nfc-voorraad').addEventListener('submit', e => {
      e.preventDefault(); const fo = e.target;
      const kost = naarCent(fo.kost.value);
      if (Number.isNaN(kost)) return toast('Ongeldig bedrag.', true);
      bezig($('button', fo), async () => { await api('/api/beheer/nfc/voorraad', { method: 'POST', body: { aantal: Number(fo.aantal.value), kost_cent: kost, reden: fo.reden.value } }); toast('Voorraad bijgewerkt'); route(); });
    });
    $('#nfc-inst').addEventListener('submit', e => {
      e.preventDefault(); const fo = e.target;
      const inkoop = naarCent(fo.inkoop.value), verzend = naarCent(fo.verzend.value);
      if (Number.isNaN(inkoop) || Number.isNaN(verzend)) return toast('Ongeldig bedrag.', true);
      bezig($('button', fo), async () => { await api('/api/beheer/nfc/instellingen', { method: 'PUT', body: { inkoop_cent: inkoop, verzend_cent: verzend, levertijd: fo.levertijd.value, foto: fo.foto.value, foto_alt: fo.foto_alt.value } }); toast('Instellingen bewaard'); route(); });
    });
    if (sub && /^\d+$/.test(sub)) ACTIES['nfc-open']({ dataset: { id: sub } });
  };

  ACTIES['nfc-open'] = el => {
    const x = S.nfc.bestellingen.find(b => String(b.id) === String(el.dataset.id));
    if (!x) return;
    history.replaceState(null, '', '#nfc/' + x.id);
    const pak = Object.entries(x.pakketten || {}).map(([k, n]) => `${n} × ${k.replace('nfc_', '')}`).join(' + ');
    const tel = x.telefoon.replace(/[^\d+]/g, '');
    open(`Bestelling #${x.id} · ${esc(x.bedrijf)}`, `
      <ul class="lijst klein">
        <li><span>Datum</span><b>${esc(tijd(x.aangemaakt))}</b></li>
        <li><span>Contact</span><b>${esc(x.naam)}</b></li>
        <li><span>E-mail</span><a href="mailto:${esc(x.email)}">${esc(x.email)}</a></li>
        <li><span>Telefoon</span><a href="tel:${esc(tel)}">${esc(x.telefoon)}</a></li>
        <li><span>Stickers</span><b>${x.aantal} (${esc(pak)})</b></li>
        <li><span>Levering</span><b>${esc(x.straat)}, ${esc(x.postcode)} ${esc(x.gemeente)}, ${esc(x.land)}</b></li>
        <li><span>Taal</span><b>${esc(x.taal.toUpperCase())}</b></li>
        ${x.bron ? `<li><span>Bron</span><b>${esc(x.bron)}${x.medium ? ' / ' + esc(x.medium) : ''}</b></li>` : ''}
      </ul>
      ${x.opmerking ? `<p class="klein sectie"><b>Opmerking klant:</b><br>${esc(x.opmerking)}</p>` : ''}
      <form id="nfc-edit" class="stapel sectie">
        <label>Status <select name="status">${S.nfc.statussen.map(s => `<option value="${s}"${s === x.status ? ' selected' : ''}>${STATUS[s]}</option>`).join('')}</select></label>
        <label>Google-reviewlink (wordt op de stickers gezet) <input type="url" name="google_link" value="${esc(x.google_link)}" placeholder="https://g.page/r/…/review"></label>
        ${x.google_link ? `<p class="klein"><a href="${esc(x.google_link)}" target="_blank" rel="noopener noreferrer">Link testen ↗</a></p>` : '<p class="klein zacht">Geen link meegestuurd: zoek het Bedrijfsprofiel op en plak hier de reviewlink.</p>'}
        <label class="check"><input type="checkbox" name="geprogrammeerd"${x.geprogrammeerd ? ' checked' : ''}> Stickers geprogrammeerd en getest</label>
        <div class="raster r-2">
          <label>Betaald op <input type="date" name="betaald_op" value="${esc(x.betaald_op || '')}"></label>
          <label>Verzonden op <input type="date" name="verzonden_op" value="${esc(x.verzonden_op || '')}"></label>
        </div>
        <label>Track & trace <input type="text" name="track" maxlength="200" value="${esc(x.track)}"></label>
        <div class="raster r-2">
          <label>Bedrag in € <input type="text" name="bedrag" inputmode="decimal" value="${esc(centTekst(x.bedrag_cent))}"></label>
          <label>Inkoopkost in € <input type="text" name="inkoop" inputmode="decimal" value="${esc(centTekst(x.inkoop_cent))}"></label>
        </div>
        <label>Interne notitie <textarea name="notitie" rows="3" maxlength="4000">${esc(x.notitie)}</textarea></label>
      </form>`,
    `<button class="knop-link klein" data-a="nfc-weg" data-id="${x.id}">Verwijderen</button><button class="knop" data-a="nfc-bewaar" data-id="${x.id}">Opslaan</button>`);
  };
  ACTIES['nfc-bewaar'] = el => {
    const f = $('#nfc-edit');
    const bedrag = naarCent(f.bedrag.value), inkoop = naarCent(f.inkoop.value);
    if (Number.isNaN(bedrag) || Number.isNaN(inkoop)) return toast('Ongeldig bedrag.', true);
    bezig(el, async () => {
      await api('/api/beheer/nfc/' + el.dataset.id, { method: 'PATCH', body: {
        status: f.status.value, google_link: f.google_link.value, geprogrammeerd: f.geprogrammeerd.checked, betaald_op: f.betaald_op.value, verzonden_op: f.verzonden_op.value,
        track: f.track.value, bedrag_cent: bedrag, inkoop_cent: inkoop, notitie: f.notitie.value } });
      toast('Bestelling bijgewerkt'); sluit(); route();
    });
  };
  ACTIES['nfc-weg'] = el => {
    if (!confirm('Deze bestelling definitief verwijderen? Gebruik liever de status "Geannuleerd" als ze niet doorgaat.')) return;
    bezig(el, async () => { await api('/api/beheer/nfc/' + el.dataset.id, { method: 'DELETE' }); toast('Verwijderd'); sluit(); route(); });
  };
})();

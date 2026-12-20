// DigitalDirect beheer: dynamische NFC-stickers — aanmaken (met eenmalige activatiecodes), koppelen, blokkeren, QR, CSV en openingen.
// Alleen echte gegevens uit de database. Activatiecodes worden ENKEL getoond op het moment dat ze aangemaakt worden.
(() => {
  'use strict';
  const { $, esc, euro, getal, dag, tijd, api, toast, bezig, open, sluit, kaart, VIEWS, ACTIES, S, main, route } = window.DD;
  const STATUS = { voorraad: 'Op voorraad', verkocht: 'Verkocht', geactiveerd: 'Geactiveerd', geblokkeerd: 'Geblokkeerd', gedeactiveerd: 'Gedeactiveerd' };
  const KLEUR = { voorraad: '', verkocht: 'blauw', geactiveerd: 'goed', geblokkeerd: 'slecht', gedeactiveerd: 'let' };
  const statusBadge = s => `<span class="badge ${KLEUR[s] || ''}">${esc(STATUS[s] || s)}</span>`;
  const naarCent = v => { const s = String(v ?? '').trim().replace(/\s|€/g, '').replace(',', '.'); if (s === '') return 0; const n = Number(s); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; };
  const centTekst = c => (c ? (c / 100).toFixed(2).replace('.', ',') : '');
  const MAX_RIJEN = 300;
  const dagKort = d => new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
  const dagLang = d => new Intl.DateTimeFormat('nl-BE', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));

  function download(naam, inhoud, type = 'text/csv;charset=utf-8') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + inhoud], { type }));
    a.download = naam; document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  const csvVeld = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };

  VIEWS['nfc-tags'] = async () => {
    const d = await api('/api/beheer/nfc-tags');
    S.nfcTags = d;
    const tags = d.tags, ps = d.perStatus;
    const verkocht = tags.filter(t => ['verkocht', 'geactiveerd', 'geblokkeerd', 'gedeactiveerd'].includes(t.status));
    const omzet = verkocht.reduce((s, t) => s + t.verkoop_cent, 0), kost = verkocht.reduce((s, t) => s + t.inkoop_cent, 0);
    const opVoorraad = tags.filter(t => t.status === 'voorraad');
    const voorraadWaarde = opVoorraad.reduce((s, t) => s + t.inkoop_cent, 0);
    const open30 = d.openingen.reduce((s, r) => s + r.openingen, 0);
    const f = S.nfcTagFilter || { status: '', q: '' };
    const q = f.q.trim().toLowerCase();
    const lijst = tags.filter(t => (!f.status || t.status === f.status) && (!q || [t.id, t.bedrijf, t.naam, t.vestiging, t.klant_email].some(x => String(x || '').toLowerCase().includes(q))));

    $('#top-acties').innerHTML = `<a class="knop knop-2 knop-klein" href="${esc(d.site)}/nfc/activate/" target="_blank" rel="noopener">Activatiepagina ↗</a>
      <a class="knop knop-2 knop-klein" href="/api/beheer/nfc-tags/export.csv" download>Export CSV</a>`;
    main.innerHTML = `
      <div class="raster r-4">
        <section class="kaart kpi"><div class="label">Op voorraad</div><div class="waarde">${getal(ps.voorraad || 0)}</div><div class="sub">inkoopwaarde ${euro(voorraadWaarde, 2)}</div></section>
        <section class="kaart kpi"><div class="label">Verkocht / geactiveerd</div><div class="waarde">${getal(verkocht.length)}</div><div class="sub">${getal(ps.geactiveerd || 0)} geactiveerd · ${getal((ps.geblokkeerd || 0) + (ps.gedeactiveerd || 0))} geblokkeerd/uit</div></section>
        <section class="kaart kpi"><div class="label">Omzet · brutowinst</div><div class="waarde">${euro(omzet)}</div><div class="sub">winst ${euro(omzet - kost)}${omzet ? ` · ${Math.round(100 * (omzet - kost) / omzet)} % marge` : ''}</div></section>
        <section class="kaart kpi"><div class="label">Openingen (30 dagen)</div><div class="waarde">${getal(open30)}</div><div class="sub">${getal(d.klanten.length)} klantaccounts</div></section>
      </div>
      <p class="klein zachter sectie">Omzet en winst hier = verkoop- en inkoopprijs die per sticker zijn ingevuld. De bestellingen (betalingen) zelf staan bij <a href="#nfc">Google NFC</a>. Openingen zijn tikken/scans op de stickerlink, geen reviews.</p>
      ${kaart('Openingen per dag', '<div id="g-nfc-tags"></div>', '', 'sectie')}
      <div class="raster r-2 sectie">
        <section class="kaart"><div class="kaart-kop"><h2>Nieuwe stickers aanmaken</h2></div>
          <form id="nt-nieuw" class="stapel">
            <label>Aantal <select name="aantal">${[1, 10, 50, 100, 1000].map(n => `<option value="${n}"${n === 10 ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
            <div class="raster r-2">
              <label>Inkoopprijs per sticker in € <input type="text" name="inkoop" inputmode="decimal" placeholder="bv. 0,85"></label>
              <label>Verkoopprijs per sticker in € <input type="text" name="verkoop" inputmode="decimal" placeholder="bv. 20"></label>
            </div>
            <label>Notitie (bv. leverancier of reeks) <input type="text" name="notitie" maxlength="200"></label>
            <button class="knop" type="submit">Aanmaken</button>
            <p class="klein zachter">Elke sticker krijgt een vaste link (${esc(d.site)}/nfc/DD…) en een geheime activatiecode. De codes zie je <b>maar één keer</b>: download meteen de CSV. Nieuwe stickers werken meteen (ook zonder nieuwe build).</p>
          </form></section>
        <section class="kaart"><div class="kaart-kop"><h2>Klantaccounts</h2><span class="badge">${getal(d.klanten.length)}</span></div>
          <div class="tabel-wrap"><table><thead><tr><th>E-mail</th><th>Bedrijf</th><th class="num">Stickers</th><th>Laatst ingelogd</th><th></th></tr></thead><tbody>
          ${d.klanten.slice(0, 200).map(k => `<tr><td>${esc(k.email)}</td><td>${esc(k.bedrijf)}</td><td class="num">${k.stickers}</td><td class="nowrap">${k.laatst_ingelogd ? esc(tijd(k.laatst_ingelogd)) : '—'}</td>
            <td class="rechts"><button class="knop knop-2 knop-klein" data-a="nt-klant" data-id="${k.id}" data-v="${k.actief ? 0 : 1}">${k.actief ? 'Deactiveren' : 'Activeren'}</button></td></tr>`).join('') || '<tr><td colspan="5" class="leeg">Nog geen klanten. Een account ontstaat wanneer een klant een sticker activeert.</td></tr>'}
          </tbody></table></div></section>
      </div>
      <section class="kaart sectie"><div class="kaart-kop"><h2>Stickers</h2>
        <div class="filters"><input type="search" id="nt-zoek" placeholder="Zoek ID, bedrijf, e-mail…" value="${esc(f.q)}" aria-label="Zoeken">
          <select id="nt-filter" aria-label="Filter op status"><option value="">Alle (${tags.length})</option>${d.statussen.map(s => `<option value="${s}"${s === f.status ? ' selected' : ''}>${STATUS[s]} (${ps[s] || 0})</option>`).join('')}</select></div></div>
        <div class="tabel-wrap"><table><thead><tr><th>ID</th><th>Status</th><th>Klant</th><th>Naam · vestiging</th><th>Google-link</th><th class="num">Openingen</th><th class="num">Verkoop</th><th></th></tr></thead><tbody>
        ${lijst.slice(0, MAX_RIJEN).map(t => `<tr><td class="nowrap"><b>${esc(t.id)}</b></td><td>${statusBadge(t.status)}${t.mislukt >= 10 ? ' <span class="badge slecht">code geblokkeerd</span>' : ''}</td>
          <td>${esc(t.bedrijf || '')}<div class="klein zachter">${esc(t.klant_email || '')}</div></td><td>${esc([t.naam, t.vestiging].filter(Boolean).join(' · '))}</td>
          <td class="klein">${t.bestemming ? `<a href="${esc(t.bestemming)}" target="_blank" rel="noopener noreferrer">${esc(t.bestemming.replace(/^https:\/\//, '').slice(0, 38))}${t.bestemming.length > 46 ? '…' : ''}</a>` : '—'}</td>
          <td class="num">${getal(t.openingen)}</td><td class="num">${t.verkoop_cent ? euro(t.verkoop_cent, 2) : '—'}</td>
          <td class="rechts nowrap"><button class="knop knop-2 knop-klein" data-a="nt-kopieer" data-id="${t.id}">Link</button> <button class="knop knop-2 knop-klein" data-a="nt-open" data-id="${t.id}">Open</button></td></tr>`).join('')
          || `<tr><td colspan="8" class="leeg">${tags.length ? 'Geen stickers voor deze filter.' : 'Nog geen stickers. Maak hierboven je eerste reeks aan.'}</td></tr>`}
        </tbody></table></div>
        ${lijst.length > MAX_RIJEN ? `<p class="klein zachter">${getal(lijst.length - MAX_RIJEN)} meer: gebruik de zoekfunctie of de CSV-export.</p>` : ''}
      </section>`;

    const K = Grafiek.KLEUR;
    Grafiek.staaf($('#g-nfc-tags'), { titel: 'Openingen per dag', labels: d.openingen.map(r => r.periode), kort: dagKort, lang: dagLang,
      reeksen: [{ naam: 'Openingen', waarden: d.openingen.map(r => r.openingen), kleur: K.s1 }], fmt: getal, asFmt: getal });

    $('#nt-filter').addEventListener('change', e => { S.nfcTagFilter = { ...f, status: e.target.value }; route(); });
    let wacht;
    $('#nt-zoek').addEventListener('input', e => { clearTimeout(wacht); wacht = setTimeout(async () => { S.nfcTagFilter = { ...f, q: e.target.value }; await route(); const z = $('#nt-zoek'); z.focus(); z.setSelectionRange(z.value.length, z.value.length); }, 300); });
    $('#nt-nieuw').addEventListener('submit', e => {
      e.preventDefault(); const fo = e.target;
      const inkoop = naarCent(fo.inkoop.value), verkoop = naarCent(fo.verkoop.value);
      if (Number.isNaN(inkoop) || Number.isNaN(verkoop)) return toast('Ongeldig bedrag.', true);
      const aantal = Number(fo.aantal.value);
      if (aantal >= 100 && !confirm(`${aantal} stickers met activatiecodes aanmaken?`)) return;
      bezig($('button', fo), async () => {
        const r = await api('/api/beheer/nfc-tags', { method: 'POST', body: { aantal, inkoop_cent: inkoop, verkoop_cent: verkoop, notitie: fo.notitie.value } });
        toonCodes(r.stickers);
      });
    });
  };

  function toonCodes(stickers) {
    S.nieuweCodes = stickers;
    const naam = `nfc-codes-${stickers[0].id}-${stickers[stickers.length - 1].id}.csv`;
    const csv = ['id;activatiecode;link;qr'].concat(stickers.map(s => [s.id, s.code, s.url, s.url + '?bron=qr'].map(csvVeld).join(';'))).join('\r\n');
    S.nieuweCodesCsv = { naam, csv };
    download(naam, csv);
    open(`${stickers.length} sticker(s) aangemaakt`, `
      <div class="melding waarsch">De activatiecodes worden <b>alleen nu</b> getoond. De CSV is automatisch gedownload; bewaar hem veilig en stop elke code bij de juiste sticker. Kwijt? Maak later per sticker een nieuwe code.</div>
      <div class="tabel-wrap sectie"><table><thead><tr><th>ID</th><th>Activatiecode</th><th>Link</th></tr></thead><tbody>
      ${stickers.slice(0, 100).map(s => `<tr><td><b>${esc(s.id)}</b></td><td class="mono">${esc(s.code)}</td><td class="klein">${esc(s.url)}</td></tr>`).join('')}
      </tbody></table></div>${stickers.length > 100 ? `<p class="klein zachter">En nog ${stickers.length - 100}: zie de CSV.</p>` : ''}`,
      `<button class="knop knop-2" data-a="nt-csv-opnieuw">CSV opnieuw downloaden</button><button class="knop" data-a="nt-klaar">Klaar</button>`);
  }
  ACTIES['nt-csv-opnieuw'] = () => { const c = S.nieuweCodesCsv; if (c) download(c.naam, c.csv); };
  ACTIES['nt-klaar'] = () => { S.nieuweCodes = null; S.nieuweCodesCsv = null; sluit(); route(); };

  ACTIES['nt-kopieer'] = async el => {
    const url = `${S.nfcTags.site}/nfc/${el.dataset.id}`;
    try { await navigator.clipboard.writeText(url); toast('Link gekopieerd: ' + url); } catch { prompt('Stickerlink', url); }
  };
  ACTIES['nt-klant'] = el => bezig(el, async () => { await api('/api/beheer/nfc-klanten/' + el.dataset.id, { method: 'PATCH', body: { actief: el.dataset.v === '1' } }); toast('Klant bijgewerkt'); route(); });

  ACTIES['nt-open'] = el => {
    const t = S.nfcTags.tags.find(x => x.id === el.dataset.id);
    if (!t) return;
    const url = `${S.nfcTags.site}/nfc/${t.id}`;
    open(`Sticker ${esc(t.id)}`, `
      <ul class="lijst klein">
        <li><span>Vaste link</span><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></li>
        <li><span>QR-code</span><span><a href="/api/nfc/qr/${esc(t.id)}.svg" download>SVG</a> · <a href="/api/nfc/qr/${esc(t.id)}.png" download>PNG</a></span></li>
        <li><span>Aangemaakt</span><b>${esc(dag(t.aangemaakt))}</b></li>
        <li><span>Geactiveerd op</span><b>${t.geactiveerd_op ? esc(tijd(t.geactiveerd_op)) : '—'}</b></li>
        <li><span>Activatiecode</span><b>${t.code_gebruikt ? 'gebruikt' : t.status === 'geactiveerd' ? '—' : 'nog niet gebruikt'}${t.mislukt ? ` · ${t.mislukt} foute poging(en)${t.mislukt >= 10 ? ' (vergrendeld: maak een nieuwe code)' : ''}` : ''}</b></li>
        <li><span>Openingen</span><b>${getal(t.openingen)}</b></li>
      </ul>
      <form id="nt-edit" class="stapel sectie">
        <label>Status <select name="status">${S.nfcTags.statussen.map(s => `<option value="${s}"${s === t.status ? ' selected' : ''}>${STATUS[s]}</option>`).join('')}</select></label>
        <label>Eigenaar (e-mail van een bestaand klantaccount) <input type="email" name="klant_email" value="${esc(t.klant_email || '')}" list="nt-klanten"></label>
        <datalist id="nt-klanten">${S.nfcTags.klanten.map(k => `<option value="${esc(k.email)}">${esc(k.bedrijf)}</option>`).join('')}</datalist>
        <label>Google-reviewlink <input type="url" name="bestemming" value="${esc(t.bestemming)}" placeholder="https://g.page/r/…/review"></label>
        <div class="raster r-2"><label>Bedrijf <input type="text" name="bedrijf" maxlength="120" value="${esc(t.bedrijf)}"></label><label>Bestelling # <input type="text" name="bestelling_id" inputmode="numeric" value="${esc(t.bestelling_id || '')}"></label></div>
        <div class="raster r-2"><label>Naam <input type="text" name="naam" maxlength="60" value="${esc(t.naam)}"></label><label>Vestiging <input type="text" name="vestiging" maxlength="80" value="${esc(t.vestiging)}"></label></div>
        <div class="raster r-2"><label>Inkoopprijs € <input type="text" name="inkoop" inputmode="decimal" value="${esc(centTekst(t.inkoop_cent))}"></label><label>Verkoopprijs € <input type="text" name="verkoop" inputmode="decimal" value="${esc(centTekst(t.verkoop_cent))}"></label></div>
        <label>Notitie <textarea name="notitie" rows="2" maxlength="1000">${esc(t.notitie)}</textarea></label>
        <p class="klein zachter">Geblokkeerd/gedeactiveerd: wie de sticker scant, ziet een nette melding in plaats van de reviewpagina.</p>
      </form>`,
    `${t.status !== 'geactiveerd' ? `<button class="knop-link klein" data-a="nt-code" data-id="${t.id}">Nieuwe activatiecode</button>` : ''}
     ${t.klant_email || t.status === 'geactiveerd' ? `<button class="knop-link klein" data-a="nt-ontkoppel" data-id="${t.id}">Ontkoppelen</button>` : ''}
     <button class="knop" data-a="nt-bewaar" data-id="${t.id}">Opslaan</button>`);
  };
  ACTIES['nt-bewaar'] = el => {
    const f = $('#nt-edit');
    const inkoop = naarCent(f.inkoop.value), verkoop = naarCent(f.verkoop.value);
    if (Number.isNaN(inkoop) || Number.isNaN(verkoop)) return toast('Ongeldig bedrag.', true);
    bezig(el, async () => {
      await api('/api/beheer/nfc-tags/' + el.dataset.id, { method: 'PATCH', body: {
        status: f.status.value, klant_email: f.klant_email.value, bestemming: f.bestemming.value, bedrijf: f.bedrijf.value, bestelling_id: f.bestelling_id.value.trim(),
        naam: f.naam.value, vestiging: f.vestiging.value, inkoop_cent: inkoop, verkoop_cent: verkoop, notitie: f.notitie.value } });
      toast('Sticker bijgewerkt'); sluit(); route();
    });
  };
  ACTIES['nt-code'] = el => {
    if (!confirm('Een nieuwe activatiecode maken? De oude code werkt daarna niet meer.')) return;
    bezig(el, async () => { const r = await api(`/api/beheer/nfc-tags/${el.dataset.id}/code`, { method: 'POST', body: {} }); toonCodes([r]); });
  };
  ACTIES['nt-ontkoppel'] = el => {
    if (!confirm('Sticker loskoppelen van de klant? De link wordt gewist, de status wordt "Verkocht" en de activatiecode vervalt (maak daarna een nieuwe).')) return;
    bezig(el, async () => { await api('/api/beheer/nfc-tags/' + el.dataset.id, { method: 'PATCH', body: { ontkoppelen: true } }); toast('Sticker ontkoppeld'); sluit(); route(); });
  };
})();

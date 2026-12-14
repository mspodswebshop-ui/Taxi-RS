// Digital Direct — de boekpagina (book.html).
// Haalt de vrije uren op bij de boekingsserver, laat de bezoeker een dienst,
// dag en uur kiezen en stuurt de boeking in. Lukt dat om welke reden ook niet,
// dan kan de bezoeker altijd nog via WhatsApp of telefoon boeken.
(() => {
  'use strict';

  // Het adres van de boekingsserver (het beheerscherm draait op hetzelfde adres).
  const lokaal = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = lokaal ? 'http://localhost:4200' : 'https://weblity-beheer.onrender.com';
  const WHATSAPP = '32469226035';

  const $ = id => document.getElementById(id);
  // Teksten in de taal van de pagina (gebouwd door weblity-bouw/bouw.mjs).
  const I = JSON.parse(document.getElementById('i18n').textContent);
  const T = I.t, TAAL = I.taal;
  const DP = TAAL === 'fr' ? ' : ' : ': '; // in het Frans staat er een spatie voor de dubbele punt
  const keuze = { dienst: '', datum: '', tijd: '' };
  let agenda = [];

  const dagKort = new Intl.DateTimeFormat(I.intl, { weekday: 'short', timeZone: 'UTC' });
  const maandKort = new Intl.DateTimeFormat(I.intl, { month: 'short', timeZone: 'UTC' });
  const dagLang = new Intl.DateTimeFormat(I.intl, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const alsDatum = d => new Date(d + 'T12:00:00Z');

  function knop(klasse, n) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'keuze ' + klasse;
    b.style.setProperty('--n', n);
    b.setAttribute('aria-pressed', 'false');
    return b;
  }
  function markeer(houder, gekozen) {
    houder.querySelectorAll('.keuze').forEach(b => b.setAttribute('aria-pressed', String(b === gekozen)));
  }

  // ---------- Agenda ophalen ----------
  // De gratis server slaapt in als er even niemand langskwam. Wakker worden
  // duurt tot een minuut, dus we blijven het rustig opnieuw proberen.
  async function haalAgenda() {
    const begin = Date.now();
    const traag = setTimeout(() => {
      $('agendaStatus').textContent = T.wakker;
    }, 6000);
    while (Date.now() - begin < 90_000) {
      try {
        const r = await fetch(API + '/api/agenda', { signal: AbortSignal.timeout(25_000) });
        if (r.ok) { clearTimeout(traag); return r.json(); }
      } catch { /* nog niet wakker */ }
      await new Promise(klaar => setTimeout(klaar, 3000));
    }
    clearTimeout(traag);
    throw new Error('onbereikbaar');
  }

  function tekenDiensten(diensten) {
    $('diensten').replaceChildren(...diensten.map((naam, n) => {
      const b = knop('', n);
      // De server kent de Engelse naam; de bezoeker ziet die in zijn eigen taal.
      b.dataset.waarde = naam;
      b.textContent = I.diensten[naam] || naam;
      b.addEventListener('click', () => { keuze.dienst = naam; markeer($('diensten'), b); bijwerken(); });
      return b;
    }));
  }

  function tekenDagen() {
    $('dagen').replaceChildren(...agenda.map((dag, n) => {
      const d = alsDatum(dag.datum), vrij = dag.uren.filter(u => u.vrij).length;
      const b = knop('keuze--dag', n);
      b.disabled = vrij === 0;
      b.innerHTML = '<small></small><b></b><span></span>';
      b.children[0].textContent = dagKort.format(d);
      b.children[1].textContent = d.getUTCDate();
      b.children[2].textContent = maandKort.format(d);
      b.setAttribute('aria-label', dagLang.format(d) + (vrij ? '' : ', ' + T.volzet));
      b.addEventListener('click', () => { keuze.datum = dag.datum; keuze.tijd = ''; markeer($('dagen'), b); tekenUren(); bijwerken(); });
      return b;
    }));
  }

  function tekenUren() {
    const dag = agenda.find(d => d.datum === keuze.datum);
    $('urenHint').hidden = Boolean(dag);
    $('uren').replaceChildren(...(dag ? dag.uren : []).map((uur, n) => {
      const b = knop('keuze--uur', n);
      b.textContent = uur.tijd;
      b.disabled = !uur.vrij;
      if (!uur.vrij) b.setAttribute('aria-label', uur.tijd + ', ' + T.bezet);
      b.addEventListener('click', () => { keuze.tijd = uur.tijd; markeer($('uren'), b); bijwerken(); });
      return b;
    }));
  }

  // ---------- Overzicht rechts ----------
  function zet(id, waarde, leeg) {
    $(id).textContent = waarde || leeg;
    $(id).classList.toggle('leeg', !waarde);
  }
  function bijwerken() {
    zet('ovDienst', I.diensten[keuze.dienst] || keuze.dienst, T.nietGekozen);
    zet('ovDag', keuze.datum && dagLang.format(alsDatum(keuze.datum)), T.nietGekozen);
    zet('ovUur', keuze.tijd, T.nietGekozen);
    $('verstuur').disabled = !(keuze.dienst && keuze.datum && keuze.tijd);
    $('whatsapp').href = whatsappLink();
  }

  /** WhatsApp-bericht met alles wat de bezoeker al invulde. */
  function whatsappLink() {
    const regels = [T.waBoek];
    if (keuze.dienst) regels.push(`${T.waOnderwerp}${DP}${I.diensten[keuze.dienst] || keuze.dienst}`);
    if (keuze.datum) regels.push(`${T.waWanneer}${DP}${dagLang.format(alsDatum(keuze.datum))}` + (keuze.tijd ? ` ${T.om} ${keuze.tijd} ${T.belgTijd}` : ''));
    const naam = $('naam').value.trim(), bericht = $('bericht').value.trim();
    if (naam) regels.push(`${T.waNaam}${DP}${naam}`);
    if (bericht) regels.push('', bericht);
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(regels.join('\n'))}`;
  }
  ['naam', 'bericht'].forEach(id => $(id).addEventListener('input', () => { $('whatsapp').href = whatsappLink(); }));

  // ---------- Versturen ----------
  $('boek').addEventListener('submit', async e => {
    e.preventDefault();
    const fout = $('fout'), verstuur = $('verstuur');
    fout.textContent = '';
    if (!keuze.dienst || !keuze.datum || !keuze.tijd) { fout.textContent = T.kiesEerst; return; }
    if (!e.target.reportValidity()) return;

    verstuur.disabled = true;
    const tekst = verstuur.textContent;
    verstuur.textContent = T.bezig;
    try {
      const r = await fetch(API + '/api/boekingen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...keuze,
          naam: $('naam').value, telefoon: $('telefoon').value, email: $('email').value,
          bericht: $('bericht').value, website: $('website').value, taal: TAAL,
        }),
        signal: AbortSignal.timeout(70_000),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        fout.textContent = data.fout || T.boekMislukt;
        // Iemand was net sneller: toon de agenda opnieuw zodat het uur als bezet verschijnt.
        if (r.status === 409) { keuze.tijd = ''; agenda = (await haalAgenda()).dagen; tekenDagen(); tekenUren(); markeerDag(); bijwerken(); }
        return;
      }
      $('geluktTekst').textContent = `${dagLang.format(alsDatum(keuze.datum))} ${T.om} ${keuze.tijd}`;
      $('geluktNaam').textContent = $('naam').value.trim().split(' ')[0];
      $('boek').hidden = true;
      $('gelukt').hidden = false;
      $('gelukt').scrollIntoView({ block: 'center' });
      $('gelukt').focus({ preventScroll: true });
    } catch {
      fout.textContent = T.boekGeenVerbinding;
    } finally {
      verstuur.textContent = tekst;
      verstuur.disabled = !(keuze.dienst && keuze.datum && keuze.tijd);
    }
  });
  function markeerDag() {
    const i = agenda.findIndex(d => d.datum === keuze.datum);
    if (i >= 0) markeer($('dagen'), $('dagen').children[i]);
  }

  // ---------- Start ----------
  bijwerken();
  haalAgenda().then(data => {
    agenda = data.dagen;
    $('agendaStatus').hidden = true;
    $('stappen').hidden = false;
    tekenDiensten(data.diensten);
    tekenDagen();
    tekenUren();
    // Wie via een dienstpagina binnenkomt, heeft de dienst al gekozen.
    const q = new URLSearchParams(location.search);
    const vooraf = q.get('service') || q.get('dienst');
    const b = [...$('diensten').children].find(k => k.dataset.waarde === vooraf);
    if (b) b.click();
  }).catch(() => {
    $('agendaStatus').classList.remove('laden');
    $('agendaStatus').textContent = T.agendaWeg;
  });
})();

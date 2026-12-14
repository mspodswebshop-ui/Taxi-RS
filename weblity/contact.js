// Digital Direct — het projectformulier (contact.html).
// Stuurt de aanvraag naar de server van weblity-beheer, die ze bewaart in de
// database en een pushmelding stuurt. Er verschijnt alleen een bevestiging als
// de server de aanvraag echt heeft opgeslagen. Lukt dat niet, dan krijgt de
// bezoeker een eerlijke foutmelding en een WhatsApp-link met de ingevulde tekst.
(() => {
  'use strict';

  const lokaal = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = lokaal ? 'http://localhost:4200' : 'https://weblity-beheer.onrender.com';
  const WHATSAPP = '32469226035';

  const $ = id => document.getElementById(id);
  // Teksten in de taal van de pagina (gebouwd door weblity-bouw/bouw.mjs).
  const I = JSON.parse(document.getElementById('i18n').textContent);
  const T = I.t, TAAL = I.taal;
  const DP = TAAL === 'fr' ? ' : ' : ': '; // in het Frans staat er een spatie voor de dubbele punt
  const form = $('aanvraag'), verstuur = $('verstuur'), status = $('status'), fout = $('fout');
  const VELDEN = ['naam', 'email', 'bedrijf', 'land', 'dienst', 'budget', 'beschrijving'];

  // De gratis server slaapt na een kwartier zonder bezoek. Wek hem alvast,
  // zodat hij wakker is tegen dat de bezoeker op "versturen" drukt.
  fetch(API + '/api/ping', { signal: AbortSignal.timeout(60_000) }).catch(() => {});

  // Wie via een dienstpagina komt, heeft de dienst al gekozen.
  const q = new URLSearchParams(location.search);
  const vooraf = q.get('service');
  if (vooraf && [...$('dienst').options].some(o => o.value === vooraf)) $('dienst').value = vooraf;

  // Tekenteller voor de omschrijving.
  const tel = () => { const n = $('beschrijving').value.length; $('teller').textContent = n ? `${n} / 4000` : ''; };
  $('beschrijving').addEventListener('input', tel);

  // ---------- Controle per veld ----------
  const MELDING = T.fouten;
  function controleer(id) {
    const el = $(id);
    const ok = el.checkValidity();
    el.setAttribute('aria-invalid', String(!ok));
    let msg = el.parentElement.querySelector('.veld__fout');
    if (!ok) {
      if (!msg) {
        msg = document.createElement('small');
        msg.className = 'veld__fout';
        msg.id = id + '-fout';
        el.parentElement.append(msg);
        el.setAttribute('aria-describedby', msg.id);
      }
      msg.textContent = MELDING[id];
    } else if (msg) {
      msg.remove();
      el.removeAttribute('aria-describedby');
    }
    return ok;
  }
  VELDEN.forEach(id => {
    $(id).addEventListener('blur', () => { if ($(id).value) controleer(id); });
    $(id).addEventListener('input', () => { if ($(id).getAttribute('aria-invalid') === 'true') controleer(id); });
  });

  function gegevens() {
    const d = Object.fromEntries(VELDEN.map(id => [id, $(id).value.trim()]));
    d.website = $('website').value; // onzichtbaar veld tegen spamrobots
    d.taal = TAAL;
    return d;
  }

  function whatsappLink(d) {
    const tekst = [
      T.waAanvraag,
      `${T.waNaam}${DP}${d.naam}`, `${T.waBedrijf}${DP}${d.bedrijf} (${d.land})`, `${T.waMail}${DP}${d.email}`,
      `${T.waDienst}${DP}${I.diensten[d.dienst] || d.dienst}`, `${T.waBudget}${DP}${$('budget').selectedOptions[0]?.text || d.budget}`, '', d.beschrijving,
    ].join('\n');
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(tekst.slice(0, 1800))}`;
  }

  function toonFout(tekst, d) {
    fout.replaceChildren(tekst + ' ');
    const a = document.createElement('a');
    a.href = whatsappLink(d);
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = T.viaWa;
    fout.append(a, '.');
  }

  // ---------- Versturen ----------
  form.addEventListener('submit', async e => {
    e.preventDefault();
    fout.textContent = '';
    const fouten = VELDEN.filter(id => !controleer(id));
    if (fouten.length) { $(fouten[0]).focus(); status.textContent = ''; return; }

    const d = gegevens();
    const knopTekst = verstuur.innerHTML;
    verstuur.disabled = true;
    verstuur.textContent = T.versturen;
    status.textContent = '';
    const traag = setTimeout(() => { status.textContent = T.traag; }, 5000);

    try {
      const r = await fetch(API + '/api/aanvragen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(d),
        signal: AbortSignal.timeout(75_000),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) {
        toonFout(data.fout || T.nietVerstuurd, d);
        return;
      }
      $('geluktNaam').textContent = d.naam.split(' ')[0];
      $('geluktMail').textContent = d.email;
      $('geluktRef').textContent = data.id ? `(${T.referentie} #${data.id})` : '';
      form.hidden = true;
      document.querySelector('.contact__zij').hidden = true;
      $('gelukt').hidden = false;
      $('gelukt').scrollIntoView({ block: 'center' });
      $('gelukt').focus({ preventScroll: true });
    } catch {
      toonFout(T.geenServer, d);
    } finally {
      clearTimeout(traag);
      status.textContent = '';
      verstuur.disabled = false;
      verstuur.innerHTML = knopTekst;
    }
  });
})();

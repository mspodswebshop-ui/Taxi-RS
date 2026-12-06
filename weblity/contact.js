// Weblity — het projectformulier (contact.html).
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
  const MELDING = {
    naam: 'Please enter your name.',
    email: 'Please enter a valid email address.',
    bedrijf: 'Please enter your company name.',
    land: 'Please enter your country.',
    dienst: 'Please choose a service.',
    budget: 'Please choose a budget range.',
    beschrijving: 'Please describe your project in at least 20 characters.',
  };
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
    return d;
  }

  function whatsappLink(d) {
    const tekst = [
      'Hi Weblity, I tried to send a project request through your website:',
      `Name: ${d.naam}`, `Company: ${d.bedrijf} (${d.land})`, `Email: ${d.email}`,
      `Service: ${d.dienst}`, `Budget: ${d.budget}`, '', d.beschrijving,
    ].join('\n');
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(tekst.slice(0, 1800))}`;
  }

  function toonFout(tekst, d) {
    fout.replaceChildren(tekst + ' ');
    const a = document.createElement('a');
    a.href = whatsappLink(d);
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Send it via WhatsApp instead';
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
    verstuur.textContent = 'Sending…';
    status.textContent = '';
    const traag = setTimeout(() => { status.textContent = 'Connecting to our server, this can take up to a minute…'; }, 5000);

    try {
      const r = await fetch(API + '/api/aanvragen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(d),
        signal: AbortSignal.timeout(75_000),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) {
        toonFout(data.fout || 'Your request could not be sent. Please try again in a moment.', d);
        return;
      }
      $('geluktNaam').textContent = d.naam.split(' ')[0];
      $('geluktMail').textContent = d.email;
      $('geluktRef').textContent = data.id ? `(reference #${data.id})` : '';
      form.hidden = true;
      document.querySelector('.contact__zij').hidden = true;
      $('gelukt').hidden = false;
      $('gelukt').scrollIntoView({ block: 'center' });
      $('gelukt').focus({ preventScroll: true });
    } catch {
      toonFout('Your request could not be sent: our server did not respond. Check your connection and try again.', d);
    } finally {
      clearTimeout(traag);
      status.textContent = '';
      verstuur.disabled = false;
      verstuur.innerHTML = knopTekst;
    }
  });
})();

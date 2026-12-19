// Reviewkaart: actuele prijs ophalen en het bestelformulier versturen naar het beheer.
(() => {
  const API = document.querySelector('meta[name="api"]')?.content || 'https://weblity-beheer.onrender.com';
  const start = Date.now();

  // Prijs uit /admin → Prijzen. Zo is een nieuwe prijs meteen zichtbaar, ook zonder nieuwe bouw.
  const prijsEl = document.querySelector('[data-prijs]');
  if (prijsEl) fetch(API + '/api/publiek/reviewkaart').then(r => r.ok ? r.json() : null).then(j => {
    const p = j && Number(j.prijs);
    if (!p || p <= 0) return;
    prijsEl.textContent = '€ ' + Math.round(p);
    if (!prijsEl.nextElementSibling) prijsEl.insertAdjacentHTML('afterend', '<small> per kaart, excl. btw</small>');
    const u = document.querySelector('[data-prijs-uitleg]'); if (u) u.textContent = 'Eenmalig. Geen abonnement.';
  }).catch(() => {});

  const f = document.querySelector('[data-bestel]');
  if (!f) return;
  const melding = f.querySelector('[data-melding]');
  const knop = f.querySelector('button[type="submit"]');
  const toon = (tekst, soort) => { melding.textContent = tekst; melding.className = 'melding ' + (soort || ''); };
  const markeer = veld => { f.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid')); const e = veld && f.elements[veld]; if (e) { e.setAttribute('aria-invalid', 'true'); e.focus(); } };

  f.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    if (!d.naam || d.naam.trim().length < 2) { markeer('naam'); return toon('Vul je naam in.', 'fout'); }
    if (!d.bedrijf || d.bedrijf.trim().length < 2) { markeer('bedrijf'); return toon('Vul de naam van je zaak in.', 'fout'); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email || '')) { markeer('email'); return toon('Vul een geldig e-mailadres in.', 'fout'); }
    const aantal = Number(d.aantal);
    if (!Number.isInteger(aantal) || aantal < 1 || aantal > 100) { markeer('aantal'); return toon('Kies hoeveel kaarten je wil (1 tot 100).', 'fout'); }
    if (!f.elements.akkoord.checked) { markeer('akkoord'); return toon('Vink het akkoord aan om te bestellen.', 'fout'); }
    knop.disabled = true; toon('Even geduld, je bestelling wordt verstuurd…');
    try {
      const r = await fetch(API + '/api/leads', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ soort: 'reviewkaart', taal: 'nl', naam: d.naam, bedrijf: d.bedrijf, email: d.email, telefoon: d.telefoon || '',
          aantal, website: d.website || '', bericht: d.bericht || '', akkoord: true, fax: d.fax || '', ms: Date.now() - start, pagina: location.pathname,
          herkomst: { bron: new URLSearchParams(location.search).get('utm_source') || document.referrer.replace(/^https?:\/\/([^/]+).*/, '$1') || 'direct', landing: 'reviewkaart' } }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { markeer(j.veld); throw new Error(j.fout || 'Versturen lukte niet.'); }
      f.reset(); markeer(null);
      toon('Bedankt! Je bestelling is ontvangen. Je krijgt zo een bevestiging per e-mail, en binnen één werkdag de prijs en betaalgegevens.', 'goed');
    } catch (err) {
      toon((err.message || 'Versturen lukte niet.') + ' Lukt het niet? Bel of WhatsApp +32 469 22 60 35.', 'fout');
    } finally { knop.disabled = false; }
  });
})();

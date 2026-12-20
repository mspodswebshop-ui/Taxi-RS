// Reviewkaart — aparte site voor de Google-reviewkaart van DigitalDirect.
// Bouwt statische HTML naar ../reviewkaart. Gebruik:  node reviewkaart-site/bouw.mjs
//   SITE_URL  publiek adres (standaard https://reviewkaart.onrender.com)
//   API_URL   het beheer (standaard https://weblity-beheer.onrender.com): bestellingen en prijs
// De prijs komt uit /admin → Prijzen ("Google-reviewkaart"). 0 = "prijs op aanvraag".
// De bouw faalt niet als het beheer slaapt: dan staat "prijs op aanvraag" in de HTML
// en haalt de pagina zelf de actuele prijs op.

import { mkdirSync, writeFileSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = dirname(fileURLToPath(import.meta.url));
const UIT = join(HIER, '..', 'reviewkaart');
const SITE_URL = (process.env.SITE_URL || 'https://reviewkaart.onrender.com').replace(/\/+$/, '');
const API = (process.env.API_URL || 'https://weblity-beheer.onrender.com').replace(/\/+$/, '');
const TEL = '+32469226035', TEL_TEKST = '+32 469 22 60 35', WA = '32469226035';
const DD = 'https://digitaldirect.be';

// Doorsturen naar de NFC-productpagina op digitaldirect.be (gevraagd door de eigenaar, 20-12-2026).
// De oude reviewkaart-site blijft hieronder bewaard: zet REVIEWKAART_SITE=1 in Render om haar terug te bouwen.
if (process.env.REVIEWKAART_SITE !== '1') {
  const DOEL = DD + '/google-nfc/';
  const pagina = `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Google Review NFC-sticker | DigitalDirect</title><meta name="robots" content="noindex, follow"><link rel="canonical" href="${DOEL}">
<meta http-equiv="refresh" content="0; url=${DOEL}"><script>location.replace(${JSON.stringify(DOEL)} + location.search + location.hash)</script>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#050914;color:#f4f7ff;font:17px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif}a{color:#5aa0ff}</style></head>
<body><p>De reviewkaart heet nu <a href="${DOEL}">Google Review NFC-sticker bij DigitalDirect</a>.</p></body></html>`;
  rmSync(UIT, { recursive: true, force: true });
  mkdirSync(UIT, { recursive: true });
  writeFileSync(join(UIT, 'index.html'), pagina);
  writeFileSync(join(UIT, '404.html'), pagina);
  writeFileSync(join(UIT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${DD}/sitemap.xml\n`);
  console.log('Reviewkaart: doorsturen naar ' + DOEL);
  process.exit(0);
}

async function haalPrijs() {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(`${API}/api/publiek/reviewkaart`, { signal: AbortSignal.timeout(20000) });
      if (r.ok) { const j = await r.json(); return Number(j.prijs) > 0 ? Math.round(Number(j.prijs)) : 0; }
    } catch { /* beheer slaapt nog */ }
    await new Promise(r => setTimeout(r, 5000));
  }
  console.log('Prijs niet opgehaald: "prijs op aanvraag" in de HTML.');
  return 0;
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICOON = {
  tik: '<path d="M9 11V5a2 2 0 1 1 4 0v6"/><path d="M13 9.5a2 2 0 1 1 4 0V13"/><path d="M17 11.5a2 2 0 1 1 4 0V15a7 7 0 0 1-7 7h-1.5a6 6 0 0 1-4.6-2.2L4.6 16a2 2 0 0 1 3-2.6L9 15"/>',
  ster: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4"/>',
  app: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  euro: '<path d="M17 6.5A7 7 0 1 0 17 17.5"/><path d="M4 10h9M4 14h9"/>',
  schild: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  wa: '<path d="M3 21l1.6-5A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1a4 4 0 0 1-2-2l1-1-1-2z"/>',
  pijl: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON[n]}</svg>`;

const FAQ = [
  ['Werkt de kaart met elke gsm?', 'De meeste recente smartphones lezen NFC: iPhones vanaf de iPhone XS en bijna alle Android-toestellen met NFC aan. Voor andere gsm’s staat er ook een QR-code op de kaart, die werkt met de gewone camera.'],
  ['Moet mijn klant een app installeren?', 'Nee. Tikken of scannen opent meteen de pagina om een Google-review te schrijven. Je klant moet alleen ingelogd zijn met een Google-account om de review te plaatsen.'],
  ['Betaal ik een abonnement?', 'Nee. De kaart bevat een rechtstreekse link naar jouw Google-bedrijfsprofiel. Er zit geen tussenserver of maandelijkse kost achter.'],
  ['Hoe lang werkt de kaart?', 'Een NFC-chip heeft geen batterij nodig. De kaart blijft werken zolang je Google-bedrijfsprofiel bestaat.'],
  ['Ik heb nog geen Google-bedrijfsprofiel. Kan dit toch?', 'De kaart heeft een Google-bedrijfsprofiel nodig. Heb je er nog geen, vermeld het dan bij je bestelling: we leggen je uit hoe je er gratis een aanmaakt.'],
  ['Mag dit van Google?', 'Ja, klanten om een review vragen mag. Wat niet mag: een korting of cadeau geven in ruil voor een review, of alleen tevreden klanten laten reviewen. Vraag het dus gewoon aan iedereen, op een eerlijke manier.'],
  ['Krijg ik gegarandeerd meer reviews?', 'Nee, dat kan niemand eerlijk beloven. De kaart maakt het voor je klanten wel veel makkelijker: geen zoeken, geen lange link, één tik.'],
];

function bouw(prijs) {
  rmSync(UIT, { recursive: true, force: true });
  mkdirSync(join(UIT, 'assets'), { recursive: true });
  for (const f of readdirSync(join(HIER, 'static'))) copyFileSync(join(HIER, 'static', f), join(UIT, f === 'site.css' || f === 'site.js' ? join('assets', f) : f));

  const titel = 'Google-reviewkaart met NFC kopen in België | Reviewkaart';
  const beschrijving = 'Google-reviewkaart met NFC-chip en QR-code. Je klant tikt met zijn gsm op de kaart en schrijft meteen een review. Geen app, geen abonnement. Ingesteld op jouw zaak.';
  const prijsTekst = prijs ? `€ ${prijs}` : 'Op aanvraag';
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Product', name: 'Google-reviewkaart met NFC en QR-code', description: beschrijving, image: `${SITE_URL}/og.png`,
      brand: { '@type': 'Brand', name: 'DigitalDirect' }, url: SITE_URL + '/',
      ...(prijs ? { offers: { '@type': 'Offer', price: String(prijs), priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: SITE_URL + '/#bestellen', areaServed: { '@type': 'Country', name: 'België' } } } : {}) },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([v, a]) => ({ '@type': 'Question', name: v, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@context': 'https://schema.org', '@type': 'Organization', name: 'DigitalDirect', url: DD, telephone: TEL, logo: `${DD}/icon-512.png` },
  ];

  const kop = (t, b, pad, extra = '') => `<!doctype html>
<html lang="nl-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t)}</title>
<meta name="description" content="${esc(b)}">
<link rel="canonical" href="${SITE_URL}${pad}">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website"><meta property="og:locale" content="nl_BE">
<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(b)}">
<meta property="og:url" content="${SITE_URL}${pad}"><meta property="og:image" content="${SITE_URL}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/assets/site.css">
${extra}</head>
<body>
<header class="kop"><div class="wrap kop-in">
  <a class="logo" href="/" aria-label="Reviewkaart — home"><span class="logo-m" aria-hidden="true">${ic('ster')}</span><span>Review<b>kaart</b></span></a>
  <nav class="nav" aria-label="Hoofdmenu"><a href="/#hoe">Hoe werkt het</a><a href="/#voor-wie">Voor wie</a><a href="/#prijs">Prijs</a><a href="/#faq">Vragen</a></nav>
  <a class="knop knop-klein" href="/#bestellen" data-event="cta_kop">Bestellen</a>
</div></header>
`;

  const voet = `<footer class="voet"><div class="wrap voet-in">
  <div><a class="logo" href="/"><span class="logo-m" aria-hidden="true">${ic('ster')}</span><span>Review<b>kaart</b></span></a>
  <p class="klein">Reviewkaart is een dienst van <a href="${DD}/">DigitalDirect</a>, websites en software voor Belgische ondernemers.</p></div>
  <div class="voet-contact"><a href="tel:${TEL}" data-event="bellen">${ic('tel')} ${TEL_TEKST}</a><a href="https://wa.me/${WA}?text=${encodeURIComponent('Hallo, ik heb een vraag over de Google-reviewkaart.')}" rel="noopener" data-event="whatsapp">${ic('wa')} WhatsApp</a></div>
</div>
<div class="wrap voet-onder"><span>© ${new Date().getFullYear()} DigitalDirect</span><span><a href="${DD}/privacy/">Privacy</a> · Google is een merk van Google LLC. Reviewkaart is niet verbonden aan Google.</span></div>
</footer>
<a class="bel-zwevend" href="tel:${TEL}" aria-label="Bel ons" data-event="bellen">${ic('tel')}</a>
<script src="/assets/site.js" defer></script>
</body></html>
`;

  const stap = (n, i, t, p) => `<li class="stap"><span class="stap-nr">${n}</span>${ic(i)}<h3>${t}</h3><p>${p}</p></li>`;
  const voordeel = (i, t, p) => `<div class="voordeel">${ic(i)}<div><h3>${t}</h3><p>${p}</p></div></div>`;
  const sectoren = ['Kapsalons & barbiers', 'Restaurants & cafés', 'Garages & autohandel', 'Taxibedrijven', 'Schoonheidssalons', 'Winkels', 'Fysio & praktijken', 'Hotels & B&B’s'];

  const body = `<main>
<section class="hero"><div class="wrap hero-in">
  <div class="hero-tekst">
    <p class="kicker">${ic('ster')} Google-reviewkaart met NFC</p>
    <h1>Meer Google-reviews met één tik</h1>
    <p class="lead">Je klant houdt zijn gsm tegen de kaart en komt meteen bij jouw Google-reviews. Geen zoeken, geen lange link, geen app. Met QR-code voor elke gsm.</p>
    <div class="knoppen"><a class="knop" href="#bestellen" data-event="cta_hero">Bestel je kaart ${ic('pijl')}</a><a class="knop knop-licht" href="#hoe">Hoe werkt het?</a></div>
    <ul class="pluspunten"><li>${ic('check')} Geen abonnement</li><li>${ic('check')} Ingesteld op jouw zaak</li><li>${ic('check')} iPhone en Android</li></ul>
  </div>
  <div class="hero-beeld" aria-hidden="true">
    <div class="kaart"><div class="kaart-ster">${ic('ster')}${ic('ster')}${ic('ster')}${ic('ster')}${ic('ster')}</div><p class="kaart-kop">Tevreden?</p><p class="kaart-sub">Tik hier met je gsm<br>en laat een review achter</p><div class="kaart-onder"><span class="kaart-nfc">${ic('tik')}</span><span class="kaart-qr"></span></div></div>
    <div class="gsm"><div class="gsm-scherm"><span class="gsm-balk"></span><p class="gsm-kop">Schrijf een review</p><div class="gsm-sterren">${ic('ster')}${ic('ster')}${ic('ster')}${ic('ster')}${ic('ster')}</div><span class="gsm-lijn"></span><span class="gsm-lijn kort"></span><span class="gsm-knop"></span></div></div>
  </div>
</div></section>

<section class="sectie" id="hoe"><div class="wrap">
  <div class="sectie-kop"><h2>Zo werkt het</h2><p class="lead">Drie stappen. Jij hoeft niets technisch te doen.</p></div>
  <ol class="stappen">
    ${stap(1, 'check', 'Je bestelt', 'Vul het formulier in met de naam van je zaak. We zoeken de reviewlink van je Google-bedrijfsprofiel op.')}
    ${stap(2, 'schild', 'Wij stellen in en testen', 'We zetten jouw link op de NFC-chip en de QR-code, en testen de kaart met iPhone en Android.')}
    ${stap(3, 'tik', 'Je klant tikt', 'Leg de kaart aan de kassa of op tafel. Je klant tikt of scant en schrijft meteen een review.')}
  </ol>
</div></section>

<section class="sectie sectie-licht"><div class="wrap">
  <div class="sectie-kop"><h2>Waarom een reviewkaart?</h2><p class="lead">Veel tevreden klanten willen best een review schrijven, maar zoeken je zaak niet op. De kaart maakt het één tik.</p></div>
  <div class="voordelen">
    ${voordeel('tik', 'Eén tik, meteen de review', 'Geen zoeken in Google Maps. Je klant komt rechtstreeks op het venster om sterren te geven.')}
    ${voordeel('qr', 'Ook met QR-code', 'Gsm zonder NFC? De QR-code werkt met de gewone camera van elke smartphone.')}
    ${voordeel('app', 'Geen app nodig', 'Niet voor jou en niet voor je klant. De kaart opent gewoon een webpagina van Google.')}
    ${voordeel('euro', 'Eenmalig, geen abonnement', 'Je betaalt één keer. De link staat rechtstreeks op de kaart, zonder maandelijkse kosten.')}
  </div>
</div></section>

<section class="sectie" id="voor-wie"><div class="wrap">
  <div class="sectie-kop"><h2>Voor elke zaak met klanten aan de toonbank</h2><p class="lead">Ideaal als je klanten persoonlijk ziet en ze tevreden de deur uit gaan.</p></div>
  <ul class="tags">${sectoren.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
</div></section>

<section class="sectie sectie-licht" id="prijs"><div class="wrap smal">
  <div class="prijskaart">
    <p class="kicker">${ic('ster')} Prijs</p>
    <p class="prijs"><span data-prijs>${esc(prijsTekst)}</span>${prijs ? '<small> per kaart, excl. btw</small>' : ''}</p>
    <p class="prijs-uitleg" data-prijs-uitleg>${prijs ? 'Eenmalig. Geen abonnement.' : 'Vraag vrijblijvend je prijs aan via het formulier. Je krijgt binnen één werkdag antwoord.'}</p>
    <ul class="inbegrepen"><li>${ic('check')} NFC-kaart met QR-code</li><li>${ic('check')} Ingesteld op jouw Google-bedrijfsprofiel</li><li>${ic('check')} Getest met iPhone en Android</li><li>${ic('check')} Uitleg hoe je eerlijk om reviews vraagt</li></ul>
    <a class="knop knop-breed" href="#bestellen" data-event="cta_prijs">${prijs ? 'Bestel nu' : 'Vraag je prijs aan'} ${ic('pijl')}</a>
  </div>
</div></section>

<section class="sectie" id="bestellen"><div class="wrap smal">
  <div class="sectie-kop"><h2>Bestel je reviewkaart</h2><p class="lead">Je betaalt nu nog niets. Je krijgt binnen één werkdag een bevestiging met prijs en betaalgegevens.</p></div>
  <form class="formulier" data-bestel novalidate>
    <div class="veld-rij">
      <div class="veld"><label for="f-naam">Je naam *</label><input id="f-naam" name="naam" autocomplete="name" required maxlength="80"></div>
      <div class="veld"><label for="f-bedrijf">Naam van je zaak *</label><input id="f-bedrijf" name="bedrijf" autocomplete="organization" required maxlength="120"></div>
    </div>
    <div class="veld-rij">
      <div class="veld"><label for="f-email">E-mail *</label><input id="f-email" name="email" type="email" autocomplete="email" required maxlength="120"></div>
      <div class="veld"><label for="f-tel">Telefoon</label><input id="f-tel" name="telefoon" type="tel" autocomplete="tel" maxlength="30"></div>
    </div>
    <div class="veld-rij">
      <div class="veld"><label for="f-aantal">Aantal kaarten *</label><input id="f-aantal" name="aantal" type="number" min="1" max="100" step="1" value="1" required inputmode="numeric"></div>
      <div class="veld"><label for="f-website">Link naar je Google-profiel <span class="zacht">(mag leeg)</span></label><input id="f-website" name="website" type="url" inputmode="url" maxlength="200" placeholder="https://g.page/…"></div>
    </div>
    <div class="veld"><label for="f-bericht">Opmerking <span class="zacht">(mag leeg)</span></label><textarea id="f-bericht" name="bericht" rows="3" maxlength="2000" placeholder="Bijvoorbeeld: adres van je zaak, of je nog geen Google-profiel hebt…"></textarea></div>
    <div class="hp" aria-hidden="true"><label for="f-fax">Fax</label><input id="f-fax" name="fax" tabindex="-1" autocomplete="off"></div>
    <label class="akkoord"><input type="checkbox" name="akkoord" required> <span>Ik ga akkoord dat DigitalDirect mijn gegevens gebruikt om deze bestelling te behandelen (<a href="${DD}/privacy/">privacy</a>).</span></label>
    <button class="knop knop-breed" type="submit">Bestelling versturen ${ic('pijl')}</button>
    <p class="melding" data-melding role="status" aria-live="polite"></p>
  </form>
  <p class="klein midden">Liever eerst een vraag? Bel <a href="tel:${TEL}" data-event="bellen">${TEL_TEKST}</a> of stuur een <a href="https://wa.me/${WA}" rel="noopener" data-event="whatsapp">WhatsApp</a>.</p>
</div></section>

<section class="sectie sectie-licht" id="faq"><div class="wrap smal">
  <div class="sectie-kop"><h2>Veelgestelde vragen</h2></div>
  <div class="faq">${FAQ.map(([v, a]) => `<details><summary>${esc(v)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
</div></section>
</main>
`;

  const extra = `<meta name="api" content="${API}">\n${ld.map(x => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}\n`;
  writeFileSync(join(UIT, 'index.html'), kop(titel, beschrijving, '/', extra) + body + voet);
  writeFileSync(join(UIT, '404.html'), kop('Pagina niet gevonden | Reviewkaart', 'Deze pagina bestaat niet.', '/404.html', '<meta name="robots" content="noindex">\n')
    + `<main><section class="sectie"><div class="wrap smal midden"><h1>Pagina niet gevonden</h1><p class="lead">Deze pagina bestaat niet (meer).</p><p><a class="knop" href="/">Naar de reviewkaart</a></p></div></section></main>` + voet);
  writeFileSync(join(UIT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  const vandaag = new Date().toISOString().slice(0, 10);
  writeFileSync(join(UIT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE_URL}/</loc><lastmod>${vandaag}</lastmod></url></urlset>\n`);
  console.log(`Klaar: reviewkaart (${prijs ? '€ ' + prijs : 'prijs op aanvraag'})`);
}

bouw(await haalPrijs());

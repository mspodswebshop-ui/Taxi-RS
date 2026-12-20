// DigitalDirect — bouwt de volledige website (NL, EN, FR) als statische pagina's.
//
//   node digitaldirect-site/bouw.mjs
//
// Omgevingsvariabelen (allemaal optioneel):
//   SITE_URL   publiek adres, bv. https://digitaldirect.be (voor canonical, sitemap, hreflang)
//   API_URL    adres van het beheer/API, bv. https://weblity-beheer.onrender.com
//   CMS_URL    als gezet: haal gepubliceerde inhoud (titels, blog, landingspagina's,
//              redirects, prijzen, instellingen) op bij het beheer. Lukt dat niet,
//              dan stopt de bouw met een fout, zodat de vorige versie online blijft.
//   OUT_DIR    uitvoermap (standaard ../digitaldirect)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, TALEN, LOCALE, INTL, PREFIX, PAGINAS, ICOON, PROJECTEN } from './data/site.mjs';
import { DIENSTEN } from './data/diensten.mjs';
import { LOKAAL as LOKAAL_BASIS } from './data/lokaal.mjs';
import { EXTRA as LOKAAL_EXTRA } from './data/lokaal-extra.mjs';
const LOKAAL = [...LOKAAL_BASIS, ...LOKAAL_EXTRA];
import { UI } from './data/ui.mjs';
import { PRIJZEN_STANDAARD } from './data/prijzen.mjs';
import { NFC_PAKKETTEN, NFC_MAX } from './data/nfc.mjs';
import { NFC_TEKST } from './data/nfc-tekst.mjs';
import { NFC_PORTAAL } from './data/nfc-portaal.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(process.env.OUT_DIR || path.join(HIER, '..', 'digitaldirect'));
const VERSIE = Date.now().toString(36);
const VANDAAG = new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------- CMS ophalen
async function haalCms() {
  const url = (process.env.CMS_URL || '').replace(/\/+$/, '');
  if (!url) {
    const lokaal = path.join(HIER, 'cms.json');
    if (fs.existsSync(lokaal)) { console.log('CMS: lokaal bestand cms.json'); return JSON.parse(fs.readFileSync(lokaal, 'utf8')); }
    console.log('CMS: geen CMS_URL, bouw met standaardinhoud');
    return {};
  }
  // Het beheer draait op een gratis server die kan slapen: tot ~3 minuten opnieuw proberen.
  for (let poging = 1; poging <= 12; poging++) {
    try {
      const r = await fetch(url + '/api/publiek/cms', { signal: AbortSignal.timeout(20_000) });
      if (r.ok) { const j = await r.json(); console.log(`CMS: opgehaald (poging ${poging})`); return j; }
      console.log(`CMS: status ${r.status}, poging ${poging}`);
    } catch (e) { console.log(`CMS: ${e.message}, poging ${poging}`); }
    await new Promise(r => setTimeout(r, 15_000));
  }
  console.error('CMS onbereikbaar: bouw gestopt zodat de vorige versie online blijft.');
  process.exit(1);
}
const CMS = await haalCms();
const INST = CMS.instellingen || {};
const PRIJS = { ...PRIJZEN_STANDAARD, ...(INST.prijzen || {}) };
const OVERRIDE = CMS.paginas || {};          // { '/diensten/...': { titel, beschrijving, links:[{tekst,url}] } }
const ALTS = CMS.alts || {};                 // { 'nl|/img/projects/x': 'alt' }
const BLOG = (CMS.blog || []).filter(b => TALEN.includes(b.taal) && /^[a-z0-9-]+$/.test(b.slug));
const LANDINGS = (CMS.landings || []).filter(l => TALEN.includes(l.taal) && /^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(l.slug));
const REDIRECTS = (CMS.redirects || []).filter(r => /^\/[^\s?#]*$/.test(r.van) && r.naar);
const GA4 = /^G-[A-Z0-9]{4,12}$/.test(INST.ga4_id || '') ? INST.ga4_id : (process.env.GA4_ID || '');
const VERIF = /^[A-Za-z0-9_-]{10,80}$/.test(INST.google_verificatie || '') ? INST.google_verificatie : '';
const BEDRIJF = INST.bedrijf || {};

// ---------------------------------------------------------------- hulpjes
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON[n]}</svg>`;
const euro = (taal, n) => new Intl.NumberFormat(INTL[taal], { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const prijsIn = (taal, tekst) => String(tekst).replace(/\{([a-z0-9_]+)\}/g, (m, k) => (k in PRIJS ? euro(taal, PRIJS[k]) : m));
const url = pad => SITE.url + pad;
const padVan = (taal, rel) => '/' + PREFIX[taal] + rel;            // rel zoals 'diensten/' of ''
const lokTaal = l => l.taal || 'nl';
const lokPad = l => padVan(lokTaal(l), l.slug + '/');
const dienstPad = (d, taal) => padVan(taal, d.slug[taal] + '/');
const waLink = taal => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(UI[taal].wa)}`;
const altVoor = (taal, src, standaard) => ALTS[`${taal}|/${src}`] || standaard;

/** Eenvoudige, veilige markdown: ## kop, ### kop, lijsten, **vet**, *schuin*, [link](url). */
function markdown(md) {
  const inline = s => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g, (m, t, u) => {
      // Link naar een blogartikel dat (nog) niet gepubliceerd is: gewone tekst, nooit een dode link.
      const b = u.match(/^\/(?:(en|fr)\/)?blog\/([a-z0-9-]+)\/?$/);
      if (b && !BLOG.some(x => x.slug === b[2] && x.taal === (b[1] || 'nl'))) return t;
      return `<a href="${u}"${u.startsWith('http') ? ' rel="noopener"' : ''}>${t}</a>`;
    });
  const out = []; let lijst = null;
  for (const blok of String(md || '').replace(/\r/g, '').split(/\n{2,}/)) {
    const regels = blok.split('\n');
    if (regels.every(r => /^\s*[-*] /.test(r))) { out.push('<ul>' + regels.map(r => `<li>${inline(r.replace(/^\s*[-*] /, ''))}</li>`).join('') + '</ul>'); continue; }
    if (regels.every(r => /^\s*\d+\. /.test(r))) { out.push('<ol>' + regels.map(r => `<li>${inline(r.replace(/^\s*\d+\. /, ''))}</li>`).join('') + '</ol>'); continue; }
    const t = blok.trim();
    if (!t) continue;
    if (t.startsWith('### ')) out.push(`<h3>${inline(t.slice(4))}</h3>`);
    else if (t.startsWith('## ')) out.push(`<h2>${inline(t.slice(3))}</h2>`);
    else out.push(`<p>${inline(t).replace(/\n/g, '<br>')}</p>`);
  }
  void lijst;
  return out.join('\n');
}

// ---------------------------------------------------------------- uitvoer
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
function kopieer(van, naar) {
  for (const f of fs.readdirSync(van, { withFileTypes: true })) {
    const a = path.join(van, f.name), b = path.join(naar, f.name);
    if (f.isDirectory()) { fs.mkdirSync(b, { recursive: true }); kopieer(a, b); } else fs.copyFileSync(a, b);
  }
}
kopieer(path.join(HIER, 'static'), OUT);

const gebouwd = [];   // voor sitemap en manifest
function schrijf(pad, html, meta) {
  const bestand = path.join(OUT, pad.replace(/^\//, ''), pad.endsWith('/') ? 'index.html' : '');
  fs.mkdirSync(path.dirname(bestand), { recursive: true });
  fs.writeFileSync(bestand, html);
  if (meta) gebouwd.push({ pad, ...meta });
}

// ---------------------------------------------------------------- vaste stukken
function kop({ taal, pad, titel, beschrijving, alt = null, jsonld = [], noindex = false, ogType = 'website', ogBeeld = '/og-image.png' }) {
  const o = OVERRIDE[pad] || {};
  titel = prijsIn(taal, o.titel || titel); beschrijving = prijsIn(taal, o.beschrijving || beschrijving);
  const alternates = alt ? Object.entries(alt).filter(([, p]) => p) : [];
  const hreflang = alternates.length > 1
    ? alternates.map(([t, p]) => `<link rel="alternate" hreflang="${t}" href="${url(p)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${url(alt.nl || alternates[0][1])}">\n` : '';
  const ld = jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n');
  const cfg = { api: SITE.api, taal, ga4: GA4, site: SITE.url };
  return { titel, beschrijving, html: `<!DOCTYPE html>
<html lang="${taal}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titel)}</title>
<meta name="description" content="${esc(beschrijving)}">
${noindex ? '<meta name="robots" content="noindex, follow">\n' : ''}${VERIF ? `<meta name="google-site-verification" content="${esc(VERIF)}">\n` : ''}<link rel="canonical" href="${url(pad)}">
${hreflang}<meta name="theme-color" content="#050914">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${SITE.naam}">
<meta property="og:locale" content="${LOCALE[taal]}">
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(beschrijving)}">
<meta property="og:url" content="${url(pad)}">
<meta property="og:image" content="${url(ogBeeld)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/site.css?v=${VERSIE}">
<script>window.DD=${JSON.stringify(cfg)};document.documentElement.classList.add('js')</script>
<script src="/assets/site.js?v=${VERSIE}" defer></script>
${ld}
</head>
<body>
<a class="skip" href="#inhoud">${UI[taal].overslaan}</a>
` };
}

// Mobiel menu (smartphone & tablet): schuift van rechts in, diensten in uitklapbare categorieën.
const MM_CATS = { web: ['website', 'webshop', 'onderhoud'], ai: ['chatbot', 'ai', 'automatisering'], groei: ['data', 'dashboards', 'seo'] };
function mobielMenu(taal, actief, taalLinks) {
  const T = UI[taal], M = T.mm;
  const link = (href, label, huidig) => `<li><a class="mm-link" href="${href}"${huidig ? ' aria-current="page"' : ''}>${label}</a></li>`;
  const cats = Object.entries(MM_CATS).map(([k, ids]) => `<li class="mm-cat">
        <button class="mm-uitklap" type="button" aria-expanded="false" aria-controls="mm-${k}">${M.cats[k]}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
        <div class="mm-paneel" id="mm-${k}"><ul class="mm-sub">${ids.map(id => { const d = DIENSTEN.find(x => x.id === id); return `<li><a href="${dienstPad(d, taal)}">${ic(d.icoon)}<span>${esc(d[taal].naam)}</span><small>${UI[taal].vanaf} ${euro(taal, PRIJS[d.pakketten[0].prijs])}${d.pakketten[0].perMaand ? UI[taal].perMaand : ''}</small></a></li>`; }).join('')}</ul></div>
      </li>`).join('\n      ');
  return `<div class="mm-achter" data-mm-achter hidden></div>
<div class="mm" id="mmenu" role="dialog" aria-modal="true" aria-label="${T.menu}" hidden>
  <div class="mm-kop"><span class="logo"><span class="logo-m" aria-hidden="true"></span><span>Digital<b>Direct</b></span></span><button class="mm-sluit" type="button" aria-label="${M.sluit}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
  <nav class="mm-nav" aria-label="${T.menu}">
    <ul class="mm-lijst">
      ${link(padVan(taal, ''), T.home, actief === 'home')}
      <li class="mm-groep"><span class="mm-titel">${T.nav.diensten}</span>
        <ul class="mm-cats">
      ${cats}
          <li><a class="mm-alles" href="${padVan(taal, PAGINAS.diensten[taal])}">${M.alle} ${ic('pijl')}</a></li>
        </ul>
      </li>
      ${link(padVan(taal, PAGINAS.prijzen[taal]), T.nav.prijzen, actief === 'prijzen')}
      ${link(padVan(taal, PAGINAS.nfc[taal]), NFC_TEKST[taal].nav, actief === 'nfc')}
      ${link(padVan(taal, PAGINAS.projecten[taal]), M.portfolio, actief === 'projecten')}
      ${link(padVan(taal, PAGINAS.werkwijze[taal]) + '#over', M.over, actief === 'werkwijze')}
      ${link(padVan(taal, PAGINAS.blog[taal]), T.nav.blog, actief === 'blog')}
      ${link(padVan(taal, PAGINAS.contact[taal]), T.nav.contact, actief === 'contact')}
    </ul>
  </nav>
  <div class="mm-voet">
    <div class="mm-talen" role="group" aria-label="${M.taal}">${taalLinks}</div>
    <a class="knop knop-groot mm-cta" href="${padVan(taal, PAGINAS.offerte[taal])}" data-event="cta_offerte">${T.cta} ${ic('pijl')}</a>
  </div>
</div>`;
}

function header(taal, actief, alt) {
  const T = UI[taal];
  const navItem = (k, label) => `<a href="${padVan(taal, PAGINAS[k][taal])}"${actief === k ? ' aria-current="page"' : ''}>${label}</a>`;
  const taalLinks = TALEN.map(t => {
    const doel = alt?.[t] || padVan(t, '');
    return `<a href="${doel}" hreflang="${t}" lang="${t}"${t === taal ? ' aria-current="true"' : ''}>${t.toUpperCase()}</a>`;
  }).join('');
  return `<header class="kop" data-kop>
  <div class="wrap kop-in">
    <a class="logo" href="${padVan(taal, '')}" aria-label="DigitalDirect — ${T.home}"><span class="logo-m" aria-hidden="true"></span><span>Digital<b>Direct</b></span></a>
    <nav class="nav" id="nav" aria-label="${T.menu}">
      <div class="nav-groep">
        <button class="nav-knop" aria-expanded="false" aria-controls="mega"${actief === 'diensten' ? ' aria-current="page"' : ''}>${T.nav.diensten}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
        <div class="mega" id="mega">
          ${DIENSTEN.map(d => `<a href="${dienstPad(d, taal)}">${ic(d.icoon)}<span><b>${esc(d[taal].naam)}</b><small>${esc(d[taal].h1)}</small></span></a>`).join('\n          ')}
          <a class="mega-alles" href="${padVan(taal, PAGINAS.diensten[taal])}">${T.allesDiensten} ${ic('pijl')}</a>
        </div>
      </div>
      ${navItem('prijzen', T.nav.prijzen)}
      ${navItem('nfc', NFC_TEKST[taal].nav)}
      ${navItem('projecten', T.nav.projecten)}
      ${navItem('werkwijze', T.nav.werkwijze)}
      ${navItem('blog', T.nav.blog)}
      ${navItem('contact', T.nav.contact)}
      <div class="talen" role="group" aria-label="Taal / Language">${taalLinks}</div>
      <a class="knop knop-klein" href="${padVan(taal, PAGINAS.offerte[taal])}">${T.cta}</a>
    </nav>
    <button class="hamburger" type="button" aria-expanded="false" aria-controls="mmenu" aria-label="${T.mm.open}" data-label-open="${T.mm.open}" data-label-sluit="${T.mm.sluit}"><span></span><span></span><span></span></button>
  </div>
</header>
${mobielMenu(taal, actief, taalLinks)}
<main id="inhoud">`;
}

function kruimels(taal, items) {
  const lijst = [{ naam: UI[taal].home, pad: padVan(taal, '') }, ...items];
  return {
    html: `<nav class="kruimels wrap" aria-label="${UI[taal].kruimel}"><ol>${lijst.map((k, i) => i === lijst.length - 1
      ? `<li aria-current="page">${esc(k.naam)}</li>` : `<li><a href="${k.pad}">${esc(k.naam)}</a></li>`).join('')}</ol></nav>`,
    ld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: lijst.map((k, i) => ({ '@type': 'ListItem', position: i + 1, name: k.naam, item: url(k.pad) })) },
  };
}

function footer(taal) {
  const T = UI[taal], F = T.footer;
  const regioLijst = LOKAAL.filter(l => lokTaal(l) === taal && (l.stad || l.hub));
  const regio = regioLijst.length ? `<div><h2>${F.regio}</h2><ul>${regioLijst.map(l => `<li><a href="${lokPad(l)}">${esc(l.kort || l.h1.replace(/:.*$/, ''))}</a></li>`).join('')}</ul></div>` : '';
  const b = BEDRIJF;
  const gegevens = [b.naam || SITE.naam, b.adres, b.kbo ? (taal === 'en' ? 'Company no. ' : taal === 'fr' ? 'N° d’entreprise ' : 'Ondernemingsnr. ') + b.kbo : '', b.email].filter(Boolean).map(esc).join(' · ');
  return `</main>
<footer class="voet">
  <div class="wrap voet-raster">
    <div class="voet-merk">
      <a class="logo" href="${padVan(taal, '')}"><span class="logo-m" aria-hidden="true"></span><span>Digital<b>Direct</b></span></a>
      <p>${F.tagline}</p>
      <p class="voet-contact"><a href="tel:${SITE.telefoon}">${ic('tel')}${SITE.telefoonTekst}</a><a href="${waLink(taal)}" rel="noopener">${ic('wa')}WhatsApp</a></p>
    </div>
    <div><h2>${F.diensten}</h2><ul>${DIENSTEN.map(d => `<li><a href="${dienstPad(d, taal)}">${esc(d[taal].naam)}</a></li>`).join('')}</ul></div>
    ${regio}
    <div><h2>${F.bedrijf}</h2><ul>
      <li><a href="${padVan(taal, PAGINAS.prijzen[taal])}">${T.nav.prijzen}</a></li>
      <li><a href="${padVan(taal, PAGINAS.nfc[taal])}">${NFC_TEKST[taal].product}</a></li>
      <li><a href="${padVan(taal, 'nfc/dashboard/')}">${esc(NFC_PORTAAL[taal].dash.h1)}</a></li>
      <li><a href="${padVan(taal, PAGINAS.projecten[taal])}">${T.nav.projecten}</a></li>
      <li><a href="${padVan(taal, PAGINAS.werkwijze[taal])}">${T.nav.werkwijze}</a></li>
      <li><a href="${padVan(taal, PAGINAS.blog[taal])}">${T.nav.blog}</a></li>
      <li><a href="${padVan(taal, PAGINAS.audit[taal])}">${T.audit}</a></li>
      <li><a href="${padVan(taal, PAGINAS.gesprek[taal])}">${T.gesprek}</a></li>
      <li><a href="${padVan(taal, PAGINAS.contact[taal])}">${T.nav.contact}</a></li>
    </ul></div>
  </div>
  <div class="wrap voet-onder">
    <span>© ${new Date().getFullYear()} ${gegevens}. ${F.rechten}</span>
    <span><a href="${padVan(taal, PAGINAS.privacy[taal])}">Privacy</a> · <a href="${padVan(taal, PAGINAS.cookies[taal])}">Cookies</a> · <button type="button" class="linkknop" data-consent-open>${F.cookieKeuze}</button></span>
  </div>
</footer>
<a class="bel-zwevend" href="tel:${SITE.telefoon}" aria-label="${T.belLabel}" data-event="bellen">${ic('tel')}</a>
<a class="wa-zwevend" href="${waLink(taal)}" rel="noopener" aria-label="${T.waLabel}" data-event="whatsapp">${ic('wa')}</a>
<div class="consent" data-consent hidden role="dialog" aria-labelledby="consent-t" aria-live="polite">
  <p class="consent-t" id="consent-t">${T.consent.titel}</p>
  <p>${T.consent.tekst} <a href="${padVan(taal, PAGINAS.cookies[taal])}">${T.consent.meer}</a></p>
  <div class="consent-knoppen"><button type="button" class="knop knop-ghost" data-consent-nee>${T.consent.nodig}</button><button type="button" class="knop" data-consent-ja>${T.consent.alles}</button></div>
</div>
</body>
</html>
`;
}

/** Bouwt een volledige pagina en registreert ze voor sitemap en manifest. */
function pagina({ taal, pad, titel, beschrijving, alt, actief, kruimel, body, jsonld = [], type, focus = '', noindex = false, ogType }) {
  const k = kruimel ? kruimels(taal, kruimel) : null;
  const o = OVERRIDE[pad] || {};
  const extraLinks = Array.isArray(o.links) && o.links.length
    ? `<section class="sectie wrap lees-ook"><h2>${UI[taal].dienst.gerelateerd}</h2><ul>${o.links.filter(l => l.tekst && /^(\/|https?:\/\/)/.test(l.url)).map(l => `<li><a href="${esc(l.url)}">${esc(l.tekst)} ${ic('pijl')}</a></li>`).join('')}</ul></section>` : '';
  const kopje = kop({ taal, pad, titel, beschrijving, alt, jsonld: [...jsonld, ...(k ? [k.ld] : [])], noindex, ogType });
  const html = kopje.html + header(taal, actief, alt) + (k ? k.html : '') + body + extraLinks + footer(taal);
  // Gegevens voor het SEO-beheer: titel, h1, afbeeldingen en interne links.
  const h1 = (/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(body)?.[1] || '').replace(/<[^>]+>/g, '').trim();
  const beelden = [...html.matchAll(/<img\s[^>]*>/g)].map(m => ({ src: /src="([^"]+)"/.exec(m[0])?.[1] || '', alt: /alt="([^"]*)"/.exec(m[0])?.[1] ?? null }));
  const links = [...new Set([...body.matchAll(/href="(\/[^"#?]*)"/g)].map(m => m[1]))];
  const woorden = body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(w => /\p{L}/u.test(w)).length;
  schrijf(pad, html, noindex ? null : { taal, titel: kopje.titel, beschrijving: kopje.beschrijving, h1, type, focus: o.focus || focus, beelden, links, woorden, alt: alt || null });
}

// ---------------------------------------------------------------- bouwstenen
const sectieKop = (kicker, h2, tekst = '') => `<div class="sectie-kop" data-reveal>${kicker ? `<p class="kicker">${kicker}</p>` : ''}<h2>${h2}</h2>${tekst ? `<p class="lead">${tekst}</p>` : ''}</div>`;

const dienstKaart = (d, taal, h = 'h3') => `<a class="kaart dienst-kaart" href="${dienstPad(d, taal)}" data-reveal data-tilt>
  <span class="kaart-ic">${ic(d.icoon)}</span>
  <${h}>${esc(d[taal].naam)}</${h}>
  <p>${esc(prijsIn(taal, d[taal].beschrijving).split('. ')[0].replace(/\.$/, ''))}.</p>
  <span class="kaart-prijs">${UI[taal].vanaf} ${euro(taal, PRIJS[d.pakketten[0].prijs])}${d.pakketten[0].perMaand ? UI[taal].perMaand : ''}</span>
  <span class="kaart-pijl">${ic('pijl')}</span>
</a>`;

function faqBlok(taal, items, h2) {
  return `<section class="sectie wrap smal" aria-labelledby="faq-h">${sectieKop('', `<span id="faq-h">${h2}</span>`)}
  <div class="faq">${items.map(f => `<details data-reveal><summary>${esc(prijsIn(taal, f.v))}</summary><p>${esc(prijsIn(taal, f.a))}</p></details>`).join('\n')}</div></section>`;
}
const faqLd = (taal, items) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(f => ({ '@type': 'Question', name: prijsIn(taal, f.v), acceptedAnswer: { '@type': 'Answer', text: prijsIn(taal, f.a) } })) });

function ctaBlok(taal, h2, tekst, dienstId = '') {
  const T = UI[taal];
  const q = dienstId ? `?dienst=${dienstId}` : '';
  return `<section class="sectie wrap"><div class="cta-blok" data-reveal>
  <div><h2>${h2}</h2><p>${tekst}</p></div>
  <div class="cta-knoppen"><a class="knop knop-groot" href="${padVan(taal, PAGINAS.offerte[taal])}${q}" data-event="cta_offerte">${T.ctaLang} ${ic('pijl')}</a>
  <a class="knop knop-ghost" href="${padVan(taal, PAGINAS.gesprek[taal])}">${T.gesprek}</a>
  <a class="knop knop-ghost" href="${waLink(taal)}" rel="noopener" data-event="whatsapp">${ic('wa')} WhatsApp</a></div>
</div></section>`;
}

function picture(taal, b, alt, { eager = false, cls = '' } = {}) {
  const a = altVoor(taal, b.src + '.webp', alt);
  return `<picture class="${cls}"><source type="image/webp" srcset="/${b.src}-800.webp 800w, /${b.src}.webp ${b.w}w" sizes="(max-width: 760px) 100vw, 50vw"><img src="/${b.src}.webp" width="${b.w}" height="${b.h}" alt="${esc(a)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`;
}

function projectKaart(p, taal, h = 'h3') {
  const P = p[taal];
  return `<article class="project" data-reveal>
  ${picture(taal, p.beeld, P.alt)}
  <div class="project-tekst">
    <p class="kicker">${esc(P.soort)} · <span class="status">${esc(P.status)}</span></p>
    <${h}>${esc(p.titel)}</${h}>
    <p>${esc(P.kort)}</p>
    <p class="tags">${p.tech.map(t => `<span>${esc(t)}</span>`).join('')}</p>
    ${p.url ? `<a class="pijl-link" href="${p.url}" rel="noopener" target="_blank">${UI[taal].projecten_.bekijk} ${ic('pijl')}</a>` : ''}
  </div>
</article>`;
}

// De 3D-scène in de hero: drie lagen van een digitaal product (website, data, AI).
const scene = taal => `<div class="scene" aria-hidden="true" data-scene>
  <div class="stapel">
    <div class="laag laag-web"><div class="venster"><i></i><i></i><i></i></div><div class="lijnen"><b></b><b></b><b class="kort"></b><span class="laag-knop">${UI[taal].cta}</span></div></div>
    <div class="laag laag-data"><div class="staven"><b style="--h:38%"></b><b style="--h:55%"></b><b style="--h:47%"></b><b style="--h:72%"></b><b style="--h:64%"></b><b style="--h:88%"></b></div><svg viewBox="0 0 200 60"><path d="M0 50 C30 45 45 30 70 34 S120 12 150 16 190 4 200 2"/></svg></div>
    <div class="laag laag-ai"><p class="bel bel-in"></p><p class="bel bel-uit"></p><p class="bel bel-in kort"></p></div>
  </div>
  <div class="gloed"></div>
</div>`;

// ---------------------------------------------------------------- formulieren
function formVelden(taal, soort, dienstId = '') {
  const F = UI[taal].form;
  const opties = DIENSTEN.map(d => `<option value="${d.id}"${d.id === dienstId ? ' selected' : ''}>${esc(d[taal].naam)}</option>`).join('');
  const veld = (naam, label, html) => `<div class="veld"><label for="f-${naam}">${label}</label>${html}<p class="veld-fout" id="e-${naam}" aria-live="polite"></p></div>`;
  const input = (naam, label, type = 'text', extra = '') => veld(naam, label, `<input id="f-${naam}" name="${naam}" type="${type}" ${extra} aria-describedby="e-${naam}">`);
  const delen = [];
  delen.push(`<div class="veld-rij">${input('naam', F.naam, 'text', 'autocomplete="name" required minlength="2" maxlength="80"')}${input('email', F.email, 'email', 'autocomplete="email" required maxlength="120"')}</div>`);
  if (soort === 'offerte') {
    delen.push(`<div class="veld-rij">${input('telefoon', F.telefoon, 'tel', 'autocomplete="tel" maxlength="30"')}${input('bedrijf', F.bedrijf, 'text', 'autocomplete="organization" maxlength="120"')}</div>`);
    delen.push(`<div class="veld-rij">${veld('dienst', F.dienst, `<select id="f-dienst" name="dienst" required aria-describedby="e-dienst"><option value="">${F.kies}</option>${opties}<option value="anders">${F.nietZeker}</option></select>`)}
      ${veld('budget', F.budget, `<select id="f-budget" name="budget" required aria-describedby="e-budget"><option value="">${F.kies}</option>${F.budgetten.map((b, i) => `<option value="${i}">${esc(b)}</option>`).join('')}</select>`)}</div>`);
    delen.push(veld('tijdlijn', F.tijdlijn, `<select id="f-tijdlijn" name="tijdlijn" aria-describedby="e-tijdlijn"><option value="">${F.kies}</option>${F.tijdlijnen.map((b, i) => `<option value="${i}">${esc(b)}</option>`).join('')}</select>`));
    delen.push(input('website', F.websiteOpt, 'text', 'inputmode="url" maxlength="200" placeholder="www."'));
    delen.push(veld('bericht', F.project, `<textarea id="f-bericht" name="bericht" rows="6" required minlength="20" maxlength="4000" aria-describedby="e-bericht"></textarea>`));
  } else if (soort === 'audit') {
    delen.push(input('website', F.website, 'text', 'inputmode="url" required maxlength="200" placeholder="www."'));
    delen.push(input('telefoon', F.telefoon, 'tel', 'autocomplete="tel" maxlength="30"'));
    delen.push(veld('bericht', F.doelen, `<textarea id="f-bericht" name="bericht" rows="4" maxlength="2000" aria-describedby="e-bericht"></textarea>`));
  } else {
    delen.push(veld('bericht', F.bericht, `<textarea id="f-bericht" name="bericht" rows="6" required minlength="20" maxlength="4000" aria-describedby="e-bericht"></textarea>`));
  }
  delen.push(`<div class="veld veld-check"><input id="f-akkoord" name="akkoord" type="checkbox" required aria-describedby="e-akkoord"><label for="f-akkoord">${F.toestemming.replace('{privacy}', padVan(taal, PAGINAS.privacy[taal]))}</label><p class="veld-fout" id="e-akkoord" aria-live="polite"></p></div>`);
  // Honingpot: onzichtbaar voor mensen, robots vullen het in.
  delen.push(`<div class="hp" aria-hidden="true"><label for="f-fax">Fax</label><input id="f-fax" name="fax" tabindex="-1" autocomplete="off"></div>`);
  delen.push(`<button class="knop knop-groot" type="submit">${soort === 'contact' ? F.verstuurBericht : F.verstuur} ${ic('pijl')}</button><p class="form-status" role="status" aria-live="polite"></p>`);
  return `<form class="form" data-form="${soort}" novalidate>${delen.join('\n')}</form>`;
}

// ================================================================ PAGINA'S
const alleTalen = rel => Object.fromEntries(TALEN.map(t => [t, padVan(t, typeof rel === 'string' ? rel : rel[t])]));
const altVan = key => alleTalen(PAGINAS[key]);

for (const taal of TALEN) {
  const T = UI[taal];
  const P = k => padVan(taal, PAGINAS[k][taal]);

  // ---------------- Home
  {
    const H = T.home_;
    const org = {
      '@context': 'https://schema.org', '@type': 'ProfessionalService', '@id': SITE.url + '/#org', name: SITE.naam, url: SITE.url + '/',
      logo: url('/icon-512.png'), image: url('/og-image.png'), telephone: SITE.telefoon, priceRange: '€€',
      description: prijsIn(taal, H.beschrijving), areaServed: [{ '@type': 'Country', name: 'Belgium' }], knowsLanguage: ['nl', 'fr', 'en'],
      ...(BEDRIJF.adres ? { address: { '@type': 'PostalAddress', streetAddress: BEDRIJF.adres, addressCountry: 'BE' } } : { address: { '@type': 'PostalAddress', addressCountry: 'BE' } }),
      ...(BEDRIJF.kbo ? { vatID: 'BE' + String(BEDRIJF.kbo).replace(/\D/g, '') } : {}),
      hasOfferCatalog: { '@type': 'OfferCatalog', name: T.nav.diensten, itemListElement: DIENSTEN.map(d => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: d[taal].naam, url: url(dienstPad(d, taal)) } })) },
    };
    const web = { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.naam, url: url(padVan(taal, '')), inLanguage: taal, publisher: { '@id': SITE.url + '/#org' } };
    const vergelijk = T.vergelijk;
    const body = `
<section class="hero">
  <div class="wrap hero-in">
    <div class="hero-tekst">
      <p class="kicker" data-reveal>${H.kicker}</p>
      <h1 data-reveal>${H.h1}</h1>
      <p class="lead" data-reveal>${H.intro}</p>
      <div class="hero-knoppen" data-reveal>
        <a class="knop knop-groot" href="${P('offerte')}" data-event="cta_offerte">${T.ctaLang} ${ic('pijl')}</a>
        <a class="knop knop-ghost" href="${P('prijzen')}#calculator">${T.dienst.calcLink}</a>
      </div>
      <ul class="bewijs" data-reveal>${H.bewijs.map(b => `<li>${ic('check')}${esc(prijsIn(taal, b))}</li>`).join('')}</ul>
    </div>
    ${scene(taal)}
  </div>
</section>
<section class="sectie wrap" id="diensten">
  ${sectieKop(T.nav.diensten, H.dienstenH2, H.dienstenTekst)}
  <div class="raster raster-3">${DIENSTEN.map(d => dienstKaart(d, taal)).join('\n')}</div>
</section>
<section class="sectie wrap"><div class="cta-blok nfc-home" data-reveal>
  <div><p class="kicker">Google NFC</p><h2>${esc(NFC_TEKST[taal].homeH2)}</h2><p>${esc(NFC_TEKST[taal].homeTekst)} ${NFC_TEKST[taal].vanaf} ${euro(taal, PRIJS.nfc_1)}.</p></div>
  <div class="cta-knoppen"><a class="knop knop-groot" href="${P('nfc')}" data-event="nfc_home">${esc(NFC_TEKST[taal].homeKnop)} ${ic('pijl')}</a></div>
</div></section>
<section class="sectie wrap">
  ${sectieKop('', H.funnelH2)}
  <ol class="funnel">${H.funnel.map((s, i) => `<li data-reveal><span class="nr">${i + 1}</span><h3>${s.t}</h3><p>${s.d}</p></li>`).join('')}</ol>
  <div class="funnel-knoppen" data-reveal><a class="knop" href="${P('diensten')}">${T.allesDiensten}</a><a class="knop knop-ghost" href="${P('prijzen')}#calculator">${T.dienst.calcLink}</a><a class="knop knop-ghost" href="${P('offerte')}">${T.cta}</a></div>
</section>
<section class="sectie wrap">
  ${sectieKop('', H.waaromH2)}
  <div class="raster raster-4">${H.waarom.map(w => `<div class="kaart vlak" data-reveal><h3>${w.t}</h3><p>${w.d}</p></div>`).join('')}</div>
</section>
<section class="sectie wrap">
  ${sectieKop('', H.vergelijkH2)}
  <div class="tabel-wrap" data-reveal><table class="vergelijk"><thead><tr>${vergelijk.kolommen.map(k => `<th scope="col">${k}</th>`).join('')}</tr></thead><tbody>
  ${vergelijk.rijen.map(([doel, id, duur, prijs]) => { const d = DIENSTEN.find(x => x.id === id); return `<tr><th scope="row">${doel}</th><td><a href="${dienstPad(d, taal)}">${esc(d[taal].naam)}</a></td><td>${duur}</td><td>${euro(taal, PRIJS[prijs])}</td></tr>`; }).join('\n')}
  </tbody></table></div>
</section>
<section class="sectie wrap">
  ${sectieKop(T.nav.projecten, H.projectenH2)}
  <div class="projecten">${['prestige-taxi', 'enamour', 'taxi-antwerpen-direct', 'paylity'].map(id => PROJECTEN.find(p => p.id === id)).map(p => projectKaart(p, taal)).join('\n')}</div>
  <p class="midden"><a class="pijl-link" href="${P('projecten')}">${T.nav.projecten} ${ic('pijl')}</a></p>
</section>
${ctaBlok(taal, H.slotH2, H.slotTekst)}`;
    pagina({ taal, pad: padVan(taal, ''), titel: H.titel, beschrijving: H.beschrijving, alt: alleTalen(''), actief: 'home', body, jsonld: [org, web], type: 'home' });
  }

  // ---------------- Diensten-overzicht
  {
    const D = T.diensten_;
    const body = `<section class="pagina-kop wrap"><h1 data-reveal>${D.h1}</h1><p class="lead" data-reveal>${D.intro}</p></section>
<section class="sectie wrap"><div class="raster raster-3">${DIENSTEN.map(d => dienstKaart(d, taal, 'h2')).join('\n')}</div></section>
<section class="sectie wrap">${sectieKop('', T.home_.vergelijkH2)}
  <div class="tabel-wrap"><table class="vergelijk"><thead><tr>${T.vergelijk.kolommen.map(k => `<th scope="col">${k}</th>`).join('')}</tr></thead><tbody>
  ${T.vergelijk.rijen.map(([doel, id, duur, prijs]) => { const d = DIENSTEN.find(x => x.id === id); return `<tr><th scope="row">${doel}</th><td><a href="${dienstPad(d, taal)}">${esc(d[taal].naam)}</a></td><td>${duur}</td><td>${euro(taal, PRIJS[prijs])}</td></tr>`; }).join('\n')}
  </tbody></table></div></section>
${ctaBlok(taal, T.home_.slotH2, T.home_.slotTekst)}`;
    pagina({ taal, pad: P('diensten'), titel: D.titel, beschrijving: D.beschrijving, alt: altVan('diensten'), actief: 'diensten', kruimel: [{ naam: T.nav.diensten, pad: P('diensten') }], body, type: 'overzicht',
      jsonld: [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: DIENSTEN.map((d, i) => ({ '@type': 'ListItem', position: i + 1, url: url(dienstPad(d, taal)), name: d[taal].naam })) }] });
  }

  // ---------------- Dienstpagina's
  for (const d of DIENSTEN) {
    const S = d[taal], pad = dienstPad(d, taal);
    const pakketten = d.pakketten.map(p => {
      const bedrag = PRIJS[p.prijs];
      return `<div class="pakket${p.uitgelicht ? ' pakket-top' : ''}" data-reveal>
  ${p.uitgelicht ? `<span class="label">${T.populair}</span>` : ''}
  <h3>${esc(S.pakketNamen[p.kenmerken])}</h3>
  <p class="pakket-prijs">${p.vanaf ? `<small>${T.vanaf}</small> ` : ''}${euro(taal, bedrag)}<small>${p.perMaand ? T.perMaand : ''} ${T.exBtw}</small></p>
  <ul>${S.kenmerken[p.kenmerken].map(k => `<li>${ic('check')}${esc(k)}</li>`).join('')}</ul>
  <a class="knop${p.uitgelicht ? '' : ' knop-ghost'}" href="${P('offerte')}?dienst=${d.id}" data-event="cta_offerte">${T.cta}</a>
</div>`;
    }).join('\n');
    const andere = DIENSTEN.filter(x => x.id !== d.id).slice(0, 9);
    const verwant = { website: ['seo', 'onderhoud', 'webshop'], webshop: ['seo', 'automatisering', 'onderhoud'], chatbot: ['ai', 'automatisering', 'website'], ai: ['chatbot', 'automatisering', 'data'], automatisering: ['ai', 'dashboards', 'data'], data: ['dashboards', 'automatisering', 'ai'], dashboards: ['data', 'automatisering', 'seo'], seo: ['website', 'onderhoud', 'data'], onderhoud: ['website', 'seo', 'webshop'] }[d.id]
      .map(id => andere.find(x => x.id === id));
    const lokaleLinks = LOKAAL.filter(l => lokTaal(l) === taal && l.diensten.includes(d.id)).slice(0, 4);
    // GEO: een direct, feitelijk antwoordblok (prijs, voor wie, inbegrepen, verloop) dat mensen én AI-zoekmachines letterlijk kunnen overnemen.
    const KA = {
      nl: { h: 'In het kort', prijs: 'Wat kost het?', wie: 'Voor wie?', in: 'Wat zit in het basispakket?', hoe: 'Hoe verloopt het?', en: 'en', excl: 'Alle prijzen exclusief btw.',
        hoeT: 'Gratis kennismaking, daarna een vaste offerte vooraf. We voeren uit met tussentijdse feedback en volgen op na de oplevering. Werkt voor heel België, online of in overleg ter plaatse.', meer: 'Lees hoe we werken' },
      en: { h: 'At a glance', prijs: 'What does it cost?', wie: 'Who is it for?', in: 'What is in the base package?', hoe: 'How does it work?', en: 'and', excl: 'All prices exclude VAT.',
        hoeT: 'A free introduction, then a fixed quote up front. We deliver with feedback along the way and follow up after launch. Available across Belgium, online or on site by arrangement.', meer: 'See how we work' },
      fr: { h: 'En bref', prijs: 'Combien ça coûte ?', wie: 'Pour qui ?', in: 'Que comprend l’offre de base ?', hoe: 'Comment ça se passe ?', en: 'et', excl: 'Tous les prix sont HTVA.',
        hoeT: 'Un premier échange gratuit, puis un devis fixe à l’avance. Nous réalisons le projet avec vos retours et assurons le suivi après la livraison. Partout en Belgique, en ligne ou sur place selon accord.', meer: 'Notre méthode' },
    }[taal];
    const prijsDelen = d.pakketten.map(p => `${esc(S.pakketNamen[p.kenmerken])}: ${p.vanaf ? T.vanaf + ' ' : ''}${euro(taal, PRIJS[p.prijs])}${p.perMaand ? T.perMaand : ''}`);
    const prijsZin = prijsDelen.length > 1 ? prijsDelen.slice(0, -1).join(', ') + ` ${KA.en} ` + prijsDelen.at(-1) : prijsDelen[0];
    const kortBlok = `<section class="sectie wrap smal kort-antwoord" aria-labelledby="kort-${d.id}"><h2 id="kort-${d.id}" class="h3">${KA.h}</h2><dl>
  <div><dt>${KA.prijs}</dt><dd>${prijsZin}. ${KA.excl}</dd></div>
  <div><dt>${KA.wie}</dt><dd>${S.voorbeelden.map(v => esc(v.t)).join(' · ')}</dd></div>
  <div><dt>${KA.in}</dt><dd>${S.kenmerken[d.pakketten[0].kenmerken].map(esc).join(' · ')}</dd></div>
  <div><dt>${KA.hoe}</dt><dd>${KA.hoeT} <a href="${P('werkwijze')}">${KA.meer}</a></dd></div>
</dl></section>`;
    const body = `<section class="pagina-kop wrap dienst-kop">
  <div><p class="kicker" data-reveal>${ic(d.icoon)} ${esc(S.naam)}</p><h1 data-reveal>${esc(S.kort)} ${({ nl: 'in België', en: 'in Belgium', fr: 'en Belgique' })[taal]}</h1><p class="kop-slogan" data-reveal>${esc(S.h1)}</p><p class="lead" data-reveal>${esc(S.intro)}</p>
  <div class="hero-knoppen" data-reveal><a class="knop knop-groot" href="${P('offerte')}?dienst=${d.id}" data-event="cta_offerte">${T.ctaLang} ${ic('pijl')}</a><a class="knop knop-ghost" href="#prijzen">${T.dienst.prijzenH2}</a></div></div>
</section>
${kortBlok}
<section class="sectie wrap">${sectieKop('', T.dienst.voordelenH2)}
  <div class="raster raster-4">${S.voordelen.map(v => `<div class="kaart vlak" data-reveal data-tilt><h3>${esc(v.t)}</h3><p>${esc(v.d)}</p></div>`).join('')}</div></section>
<section class="sectie wrap">${sectieKop('', T.dienst.voorbeeldenH2)}
  <div class="raster raster-3">${S.voorbeelden.map((v, i) => `<div class="kaart voorbeeld" data-reveal><span class="nr">0${i + 1}</span><h3>${esc(v.t)}</h3><p>${esc(v.d)}</p></div>`).join('')}</div></section>
<section class="sectie wrap" id="prijzen">${sectieKop('', T.dienst.prijzenH2, T.indicatief)}
  <div class="pakketten pakketten-${d.pakketten.length}">${pakketten}</div>
  <p class="midden"><a class="pijl-link" href="${P('prijzen')}#calculator">${T.dienst.calcLink} ${ic('pijl')}</a></p></section>
${faqBlok(taal, S.faq, T.dienst.faqH2)}
<section class="sectie wrap">${sectieKop('', T.dienst.gerelateerd)}
  <div class="raster raster-3">${verwant.map(x => dienstKaart(x, taal)).join('\n')}</div>
  ${lokaleLinks.length ? `<p class="regio-links">${lokaleLinks.map(l => `<a href="${lokPad(l)}">${ic('pin')}${esc(l.zoekwoord.charAt(0).toUpperCase() + l.zoekwoord.slice(1))}</a>`).join('')}</p>` : ''}
</section>
${ctaBlok(taal, T.dienst.offerteH2, T.dienst.offerteTekst, d.id)}`;
    const service = {
      '@context': 'https://schema.org', '@type': 'Service', name: S.naam, serviceType: S.kort, description: prijsIn(taal, S.beschrijving), url: url(pad),
      provider: { '@type': 'ProfessionalService', '@id': SITE.url + '/#org', name: SITE.naam, url: SITE.url + '/' },
      areaServed: { '@type': 'Country', name: 'Belgium' },
      offers: d.pakketten.map(p => ({ '@type': 'Offer', name: S.pakketNamen[p.kenmerken], priceCurrency: 'EUR', price: PRIJS[p.prijs], priceSpecification: { '@type': 'UnitPriceSpecification', price: PRIJS[p.prijs], priceCurrency: 'EUR', valueAddedTaxIncluded: false, ...(p.perMaand ? { unitText: 'MONTH' } : {}) } })),
    };
    pagina({ taal, pad, titel: S.titel, beschrijving: S.beschrijving, alt: Object.fromEntries(TALEN.map(t => [t, dienstPad(d, t)])), actief: 'diensten',
      kruimel: [{ naam: T.nav.diensten, pad: P('diensten') }, { naam: S.naam, pad }], body, jsonld: [service, faqLd(taal, S.faq)], type: 'dienst', focus: S.kort.toLowerCase() });
  }

  // ---------------- Prijzen + calculator
  {
    const R = T.prijzen_, C = T.calc;
    const calcPrijzen = Object.fromEntries(Object.entries(PRIJS).filter(([k]) => /^(calc_|website_|webshop_|chatbot_|ai_|auto_|data_|dashboard|seo_|onderhoud_)/.test(k)));
    const body = `<section class="pagina-kop wrap"><h1 data-reveal>${R.h1}</h1><p class="lead" data-reveal>${R.intro}</p></section>
<section class="sectie wrap" id="calculator">${sectieKop('', R.calcH2, T.indicatief)}
<div class="calc" data-calc data-prijzen='${esc(JSON.stringify(calcPrijzen))}' data-offerte="${P('offerte')}">
  <form class="calc-form" onsubmit="return false">
    <fieldset><legend>${C.type}</legend><div class="keuzes">${Object.entries(C.types).map(([k, v], i) => `<label class="keuze"><input type="radio" name="type" value="${k}"${i === 0 ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
    <div class="calc-veld" data-voor="website webshop"><label for="c-paginas">${C.paginas}: <output id="o-paginas">5</output></label><input id="c-paginas" name="paginas" type="range" min="1" max="30" value="5"></div>
    <div class="calc-veld" data-voor="webshop"><label for="c-producten">${C.producten}: <output id="o-producten">50</output></label><input id="c-producten" name="producten" type="range" min="10" max="1000" step="10" value="50"></div>
    <div class="calc-veld" data-voor="website webshop chatbot"><label for="c-talen">${C.talen}: <output id="o-talen">1</output></label><input id="c-talen" name="talen" type="range" min="1" max="3" value="1"></div>
    <div class="calc-veld" data-voor="automatisering dashboard webshop ai"><label for="c-koppelingen">${C.koppelingen}: <output id="o-koppelingen">1</output></label><input id="c-koppelingen" name="koppelingen" type="range" min="0" max="8" value="1"></div>
    <fieldset data-voor="website webshop"><legend>${C.extra}</legend><div class="keuzes">${Object.entries(C.extras).map(([k, v]) => `<label class="keuze"><input type="checkbox" name="extra" value="${k}"><span>${v}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>${C.onderhoud}</legend><div class="keuzes"><label class="keuze"><input type="radio" name="onderhoud" value="" checked><span>${C.geen}</span></label>${['basis', 'plus', 'pro'].map(k => `<label class="keuze"><input type="radio" name="onderhoud" value="${k}"><span>${DIENSTEN.find(x => x.id === 'onderhoud')[taal].pakketNamen[k]} (${euro(taal, PRIJS['onderhoud_' + k])}${T.perMaand})</span></label>`).join('')}</div></fieldset>
  </form>
  <aside class="calc-uitkomst" aria-live="polite">
    <p class="kicker">${C.raming}</p>
    <p class="calc-bedrag"><span data-uit="eenmalig">—</span><small>${C.eenmalig} · ${T.exBtw}</small></p>
    <p class="calc-maand" data-maand hidden><span data-uit="maand">—</span><small>${C.maandelijks} · ${T.exBtw}</small></p>
    <p class="klein">${C.uitleg}</p>
    <a class="knop knop-groot" href="${P('offerte')}" data-calc-knop data-event="cta_calculator">${C.knop} ${ic('pijl')}</a>
  </aside>
</div></section>
<section class="sectie wrap">${sectieKop('', R.overzichtH2)}
  <div class="tabel-wrap"><table class="vergelijk prijstabel"><tbody>${DIENSTEN.map(d => `<tr><th scope="row"><a href="${dienstPad(d, taal)}">${esc(d[taal].naam)}</a></th><td>${d.pakketten.map(p => `${esc(d[taal].pakketNamen[p.kenmerken])}: ${p.vanaf ? T.vanaf + ' ' : ''}<b>${euro(taal, PRIJS[p.prijs])}</b>${p.perMaand ? T.perMaand : ''}`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>
  <p class="klein midden">${T.indicatief}</p></section>
${ctaBlok(taal, T.home_.slotH2, T.home_.slotTekst)}`;
    pagina({ taal, pad: P('prijzen'), titel: R.titel, beschrijving: R.beschrijving, alt: altVan('prijzen'), actief: 'prijzen', kruimel: [{ naam: T.nav.prijzen, pad: P('prijzen') }], body, type: 'prijzen' });
  }

  // ---------------- Google Review NFC (productpagina)
  {
    const N = NFC_TEKST[taal];
    const pad = P('nfc');
    const pk = NFC_PAKKETTEN.map(x => ({ ...x, prijs: Number(PRIJS[x.sleutel]) || 0, ...N.pakketten[x.id] }));
    const vanaf = pk[0].prijs;
    const pp = Object.fromEntries(pk.map(x => [x.sleutel, x.prijs]));
    const nfcInst = INST.nfc || {};
    const verzend = Math.max(0, Number(nfcInst.verzend_cent) || 0);
    const foto = /^https:\/\/[^\s<>"']+$/.test(nfcInst.foto || '') ? nfcInst.foto : '';
    const faq = N.faq.map((f, i) => (i === N.faq.length - 1 && nfcInst.levertijd ? { v: f.v, a: N.levertijdAntw(nfcInst.levertijd) } : f));
    const V = N.velden;
    const veld = (naam, label, html, cls = '') => `<div class="veld ${cls}"><label for="n-${naam}">${label}</label>${html}<p class="veld-fout" id="e-${naam}" aria-live="polite"></p></div>`;
    const inp = (naam, label, type, extra = '', cls = '') => veld(naam, label, `<input id="n-${naam}" name="${naam}" type="${type}" ${extra} aria-describedby="e-${naam}">`, cls);
    const illustratie = `<div class="nfc-scene" role="img" aria-label="${esc(N.beeldAlt)}">
      <div class="nfc-sticker" aria-hidden="true"><span class="nfc-g">G</span><span class="nfc-golf"></span><span class="nfc-golf g2"></span><small>${esc(N.tik)}</small></div>
      <div class="nfc-tel" aria-hidden="true"><div class="nfc-scherm"><span class="nfc-balk"></span><b>${esc(N.sterren)}</b><span class="nfc-sterren">★★★★★</span><span class="nfc-regel"></span><span class="nfc-regel kort"></span><span class="nfc-post"></span></div></div>
    </div>`;
    const product = {
      '@context': 'https://schema.org', '@type': 'Product', name: N.product, description: prijsIn(taal, N.beschrijving), brand: { '@type': 'Brand', name: SITE.naam },
      url: url(pad), image: foto || url('/og-image.png'), category: 'NFC sticker',
      offers: { '@type': 'AggregateOffer', priceCurrency: 'EUR', lowPrice: vanaf, highPrice: Math.max(...pk.map(x => x.prijs)), offerCount: pk.length, url: url(pad) + '#bestellen',
        seller: { '@id': SITE.url + '/#org' },
        offers: pk.map(x => ({ '@type': 'Offer', name: `${x.naam} — ${N.stickers(x.aantal)}`, price: x.prijs, priceCurrency: 'EUR', url: url(pad) + '#bestellen' })) },
    };
    const landOpties = Object.entries(N.landen).map(([k, v]) => `<option value="${k}"${k === 'België' ? ' selected' : ''}>${esc(v)}</option>`).join('');
    const body = `
<section class="hero nfc-hero">
  <div class="wrap hero-in">
    <div class="hero-tekst">
      <p class="kicker" data-reveal>${N.kicker}</p>
      <h1 data-reveal>${esc(N.h1)}</h1>
      <p class="lead" data-reveal>${esc(N.sub)}</p>
      <p class="nfc-vanaf" data-reveal>${N.vanaf} <b>${euro(taal, vanaf)}</b> <small>${V.exBtw}</small></p>
      <div class="hero-knoppen" data-reveal>
        <a class="knop knop-groot" href="#bestellen" data-event="nfc_bestel_hero">${N.bestel} ${ic('pijl')}</a>
        <a class="knop knop-ghost" href="#hoe">${N.hoe}</a>
      </div>
      <ul class="bewijs" data-reveal>${N.usps.map(u => `<li>${ic('check')}${esc(u)}</li>`).join('')}</ul>
    </div>
    ${foto ? `<figure class="nfc-foto" data-reveal><img src="${esc(foto)}" alt="${esc(nfcInst.foto_alt || N.beeldAlt)}" width="640" height="640" fetchpriority="high" decoding="async"></figure>` : illustratie}
  </div>
</section>
<section class="sectie wrap smal">
  <div class="kaart vlak nfc-wat" data-reveal><h2>${esc(N.watH2)}</h2><p>${esc(N.wat)}</p></div>
</section>
<section class="sectie wrap" id="hoe">
  ${sectieKop(N.stappenKicker, N.stappenH2)}
  <ol class="nfc-stappen">${N.stappen.map((s, i) => `<li data-reveal style="--i:${i}"><span class="nfc-stap-ic" aria-hidden="true">${['<svg viewBox="0 0 48 48"><rect x="15" y="6" width="18" height="34" rx="4"/><path d="M8 18c-3 4-3 8 0 12M4 14c-5 7-5 13 0 20"/></svg>', '<svg viewBox="0 0 48 48"><rect x="8" y="8" width="32" height="32" rx="6"/><path d="M8 16h32M14 24h20M14 30h12"/></svg>', '<svg viewBox="0 0 48 48"><path d="M24 7l5 10.5 11.5 1.5-8.5 8 2 11.5L24 33l-10 5.5 2-11.5-8.5-8L19 17.5z"/></svg>'][i]}</span><span class="nr">${i + 1}</span><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></li>`).join('')}</ol>
</section>
<section class="sectie wrap" id="prijzen">
  ${sectieKop(N.prijsKicker, N.prijsH2, N.prijsTekst)}
  <div class="raster raster-4 nfc-pakketten">${pk.map((x, i) => `<div class="kaart nfc-pakket${i === 1 ? ' uitgelicht' : ''}" data-reveal>
    ${i === 1 ? `<span class="nfc-label">${N.populair}</span>` : ''}<h3>${esc(x.naam)}</h3>
    <p class="nfc-prijs">${euro(taal, x.prijs)}<small>${V.exBtw}</small></p>
    <p class="klein">${N.stickers(x.aantal)}${x.aantal > 1 ? ` · ${new Intl.NumberFormat(INTL[taal], { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(x.prijs / x.aantal)} ${N.perSticker}` : ''}</p>
    <ul>${x.kenmerken.map(k => `<li>${ic('check')}${esc(k)}</li>`).join('')}</ul>
    <a class="knop${i === 1 ? '' : ' knop-ghost'}" href="#bestellen" data-nfc-kies="${x.aantal}" data-event="nfc_pakket">${N.kies} ${esc(x.naam)}</a>
  </div>`).join('')}</div>
  <div class="nfc-calc kaart vlak" data-nfc-calc data-prijzen='${esc(JSON.stringify(pp))}' data-verzend="${verzend}" data-max="${NFC_MAX}" data-reveal>
    <div>
      <h3>${N.calcH2}</h3>
      <label for="nfc-aantal-calc">${N.calcLabel}</label>
      <div class="nfc-teller"><button type="button" class="knop knop-ghost" data-stap="-1" aria-label="${N.calcMin}">−</button><input id="nfc-aantal-calc" type="number" inputmode="numeric" min="1" max="${NFC_MAX}" value="3"><button type="button" class="knop knop-ghost" data-stap="1" aria-label="${N.calcMeer}">+</button></div>
      <input type="range" min="1" max="30" value="3" aria-label="${N.calcLabel}" data-schuif>
      <p class="klein">${N.calcUitleg}</p>
    </div>
    <div class="nfc-calc-uit" aria-live="polite">
      <p class="kicker">${N.calcUit}</p>
      <p class="calc-bedrag"><span data-nfc-uit>${euro(taal, pp.nfc_3 || 0)}</span><small>${V.exBtw}${verzend ? ` · ${N.calcVerzend} ${new Intl.NumberFormat(INTL[taal], { style: 'currency', currency: 'EUR' }).format(verzend / 100)}` : ''}</small></p>
      <p class="klein"><span>${N.calcCombi}:</span> <span data-nfc-combi></span></p>
      <a class="knop knop-groot" href="#bestellen" data-nfc-calc-knop data-event="nfc_calc">${N.calcKnop} ${ic('pijl')}</a>
    </div>
  </div>
</section>
<section class="sectie wrap">
  ${sectieKop(N.sectorKicker, N.sectorH2, N.sectorTekst)}
  <div class="raster raster-4 nfc-sectoren">${N.sectoren.map(s => `<div class="kaart vlak" data-reveal><h3>${esc(s.naam)}</h3><p>${esc(s.plek)}</p></div>`).join('')}</div>
</section>
<section class="sectie wrap smal">
  <div class="kaart vlak nfc-eerlijk" data-reveal><h2>${esc(N.eerlijkH2)}</h2><ul>${N.eerlijk.map(e => `<li>${ic('check')}${esc(e)}</li>`).join('')}</ul><p class="klein">${esc(N.eerlijkNoot)}</p></div>
</section>
<section class="sectie wrap smal" id="bestellen">
  ${sectieKop(N.formKicker, N.formH2, N.formTekst)}
  <form class="form kaart" data-form="nfc" data-pad="/api/nfc/bestelling" data-ok="${esc(V.ok)}" novalidate>
    <div class="veld-rij">${inp('bedrijf', V.bedrijf, 'text', 'autocomplete="organization" required minlength="2" maxlength="120"')}${inp('naam', V.naam, 'text', 'autocomplete="name" required minlength="2" maxlength="80"')}</div>
    <div class="veld-rij">${inp('email', V.email, 'email', 'autocomplete="email" required maxlength="120"')}${inp('telefoon', V.telefoon, 'tel', 'autocomplete="tel" required minlength="8" maxlength="30"')}</div>
    ${veld('google_link', V.google, `<input id="n-google_link" name="google_link" type="url" inputmode="url" maxlength="300" placeholder="https://g.page/…" aria-describedby="e-google_link h-google_link"><p class="klein veld-hulp" id="h-google_link">${esc(V.googleHulp)}</p>`)}
    <div class="veld-rij">${inp('aantal', V.aantal, 'number', `inputmode="numeric" required min="1" max="${NFC_MAX}" value="1" data-nfc-aantal`)}<div class="veld nfc-totaal"><span class="label">${V.totaal}</span><p><b data-nfc-totaal>${euro(taal, vanaf)}</b> <small>${V.exBtw}</small></p></div></div>
    ${inp('straat', V.straat, 'text', 'autocomplete="address-line1" required minlength="3" maxlength="150"')}
    <div class="veld-rij veld-rij-3">${inp('postcode', V.postcode, 'text', 'autocomplete="postal-code" required minlength="3" maxlength="12"')}${inp('gemeente', V.gemeente, 'text', 'autocomplete="address-level2" required minlength="2" maxlength="80"')}${veld('land', V.land, `<select id="n-land" name="land" required autocomplete="country-name" aria-describedby="e-land">${landOpties}</select>`)}</div>
    ${veld('opmerking', V.opmerking, `<textarea id="n-opmerking" name="opmerking" rows="3" maxlength="2000" aria-describedby="e-opmerking"></textarea>`)}
    <div class="veld veld-check"><input id="n-akkoord" name="akkoord" type="checkbox" required aria-describedby="e-akkoord"><label for="n-akkoord">${V.toestemming.replace('{privacy}', P('privacy'))}</label><p class="veld-fout" id="e-akkoord" aria-live="polite"></p></div>
    <div class="hp" aria-hidden="true"><label for="n-fax">Fax</label><input id="n-fax" name="fax" tabindex="-1" autocomplete="off"></div>
    <button class="knop knop-groot" type="submit">${V.verstuur} ${ic('pijl')}</button><p class="form-status" role="status" aria-live="polite"></p>
  </form>
</section>
${faqBlok(taal, faq, N.faqH2)}
<section class="sectie wrap">
  <div class="cta-blok nfc-cross" data-reveal>
    <div><h2>${esc(N.crossH2)}</h2><p>${esc(N.crossTekst)}</p>
      <ul class="nfc-cross-lijst">${N.crossPakketten.map(([n, k]) => `<li><b>${n}</b> ${euro(taal, PRIJS[k])}</li>`).join('')}</ul></div>
    <div class="cta-knoppen"><a class="knop knop-groot" href="${P('prijzen')}" data-event="nfc_cross">${N.crossKnop} ${ic('pijl')}</a><a class="knop knop-ghost" href="${dienstPad(DIENSTEN.find(d => d.id === 'website'), taal)}">${esc(DIENSTEN.find(d => d.id === 'website')[taal].naam)}</a></div>
  </div>
</section>
<section class="wrap smal"><p class="klein midden nfc-onafh">${esc(N.onafh)}</p></section>`;
    pagina({ taal, pad, titel: N.titel, beschrijving: N.beschrijving, alt: altVan('nfc'), actief: 'nfc', kruimel: [{ naam: N.nav, pad }], body,
      jsonld: [product, faqLd(taal, faq)], type: 'product', focus: { nl: 'google review nfc sticker', en: 'google review nfc sticker', fr: 'autocollant nfc avis google' }[taal] });
  }

  // ---------------- Projecten
  {
    const R = T.projecten_;
    const body = `<section class="pagina-kop wrap"><h1 data-reveal>${R.h1}</h1><p class="lead" data-reveal>${R.intro}</p></section>
<section class="sectie wrap"><div class="projecten">${PROJECTEN.map(p => projectKaart(p, taal, 'h2')).join('\n')}</div></section>
${(CMS.reviews || []).filter(r => r.taal === taal || !r.taal).length ? `<section class="sectie wrap">${sectieKop('', 'Reviews')}<div class="raster raster-3">${(CMS.reviews || []).filter(r => r.taal === taal || !r.taal).map(r => `<figure class="kaart vlak review" data-reveal><blockquote>${esc(r.tekst)}</blockquote><figcaption>${esc(r.naam)}${r.bedrijf ? ' · ' + esc(r.bedrijf) : ''}</figcaption></figure>`).join('')}</div></section>` : ''}
${ctaBlok(taal, T.home_.slotH2, T.home_.slotTekst)}`;
    pagina({ taal, pad: P('projecten'), titel: R.titel, beschrijving: R.beschrijving, alt: altVan('projecten'), actief: 'projecten', kruimel: [{ naam: T.nav.projecten, pad: P('projecten') }], body, type: 'projecten' });
  }

  // ---------------- Werkwijze / over
  {
    const R = T.werkwijze_;
    const body = `<section class="pagina-kop wrap"><h1 data-reveal>${R.h1}</h1><p class="lead" data-reveal>${R.intro}</p></section>
<section class="sectie wrap"><ol class="tijdlijn">${R.stappen.map((s, i) => `<li data-reveal><span class="nr">${String(i + 1).padStart(2, '0')}</span><div><h2 class="h3">${s.t}</h2><p>${s.d}</p></div></li>`).join('')}</ol></section>
<section class="sectie wrap smal" id="over" data-reveal><h2>${R.overH2}</h2><p class="lead">${R.over}</p></section>
${ctaBlok(taal, T.home_.slotH2, T.home_.slotTekst)}`;
    pagina({ taal, pad: P('werkwijze'), titel: R.titel, beschrijving: R.beschrijving, alt: altVan('werkwijze'), actief: 'werkwijze', kruimel: [{ naam: T.nav.werkwijze, pad: P('werkwijze') }], body, type: 'info' });
  }

  // ---------------- Contact, offerte, audit, gesprek
  {
    const R = T.contact_;
    const body = `<section class="pagina-kop wrap"><h1 data-reveal>${R.h1}</h1><p class="lead" data-reveal>${R.intro}</p></section>
<section class="sectie wrap twee-kol">
  <div class="kaart vlak form-kaart" data-reveal><h2 class="h3">${R.bericht}</h2>${formVelden(taal, 'contact')}</div>
  <div class="kanalen" data-reveal><h2 class="h3">${R.kanalen}</h2>
    <a class="kanaal" href="${waLink(taal)}" rel="noopener" data-event="whatsapp">${ic('wa')}<span><b>WhatsApp</b><small>${SITE.telefoonTekst}</small></span></a>
    <a class="kanaal" href="tel:${SITE.telefoon}" data-event="bellen">${ic('tel')}<span><b>${T.belLabel}</b><small>${SITE.telefoonTekst}</small></span></a>
    <a class="kanaal" href="${P('gesprek')}">${ic('chat')}<span><b>${T.gesprek}</b><small>30 min</small></span></a>
    <a class="kanaal" href="${P('offerte')}">${ic('pijl')}<span><b>${T.ctaLang}</b></span></a>
  </div>
</section>`;
    pagina({ taal, pad: P('contact'), titel: R.titel, beschrijving: R.beschrijving, alt: altVan('contact'), actief: 'contact', kruimel: [{ naam: T.nav.contact, pad: P('contact') }], body, type: 'conversie',
      jsonld: [{ '@context': 'https://schema.org', '@type': 'ContactPage', name: R.h1, url: url(P('contact')) }] });

    const O = T.offerte_;
    const offerteBody = `<section class="pagina-kop wrap"><h1 data-reveal>${O.h1}</h1><p class="lead" data-reveal>${O.intro}</p></section>
<section class="sectie wrap twee-kol">
  <div class="kaart vlak form-kaart" data-reveal>${formVelden(taal, 'offerte')}</div>
  <div class="kanalen" data-reveal><ol class="mini-stappen">${T.werkwijze_.stappen.slice(0, 3).map((s, i) => `<li><span class="nr">${i + 1}</span><div><b>${s.t}</b><p>${s.d}</p></div></li>`).join('')}</ol>
    <a class="kanaal" href="${waLink(taal)}" rel="noopener" data-event="whatsapp">${ic('wa')}<span><b>WhatsApp</b><small>${SITE.telefoonTekst}</small></span></a></div>
</section>`;
    pagina({ taal, pad: P('offerte'), titel: O.titel, beschrijving: O.beschrijving, alt: altVan('offerte'), actief: 'offerte', kruimel: [{ naam: T.cta, pad: P('offerte') }], body: offerteBody, type: 'conversie' });

    const A = T.audit_;
    const auditBody = `<section class="pagina-kop wrap"><h1 data-reveal>${A.h1}</h1><p class="lead" data-reveal>${A.intro}</p></section>
<section class="sectie wrap twee-kol">
  <div class="kaart vlak form-kaart" data-reveal>${formVelden(taal, 'audit')}</div>
  <div data-reveal><ul class="vinklijst">${A.punten.map(p => `<li>${ic('check')}${p}</li>`).join('')}</ul></div>
</section>`;
    pagina({ taal, pad: P('audit'), titel: A.titel, beschrijving: A.beschrijving, alt: altVan('audit'), actief: 'audit', kruimel: [{ naam: T.audit, pad: P('audit') }], body: auditBody, type: 'conversie' });

    const G = T.gesprek_, B = T.boek;
    const gesprekBody = `<section class="pagina-kop wrap"><h1 data-reveal>${G.h1}</h1><p class="lead" data-reveal>${G.intro}</p></section>
<section class="sectie wrap smal"><div class="kaart vlak boek" data-boek data-tekst='${esc(JSON.stringify(B))}' data-intl="${INTL[taal]}">
  <form novalidate>
    <fieldset><legend>${B.onderwerp}</legend><div class="keuzes">${Object.entries(B.onderwerpen).map(([k, v], i) => `<label class="keuze"><input type="radio" name="dienst" value="${k}"${i === 0 ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
    <fieldset><legend>${B.dag}</legend><div class="dagen" data-dagen><p>${B.laden}</p></div></fieldset>
    <fieldset><legend>${B.uur}</legend><div class="uren" data-uren></div></fieldset>
    <fieldset><legend>${B.gegevens}</legend>
      <div class="veld-rij"><div class="veld"><label for="b-naam">${T.form.naam}</label><input id="b-naam" name="naam" autocomplete="name" required minlength="2" maxlength="80"></div>
      <div class="veld"><label for="b-tel">${B.telefoonVerplicht}</label><input id="b-tel" name="telefoon" type="tel" autocomplete="tel" required maxlength="30"></div></div>
      <div class="veld"><label for="b-mail">${T.form.email}</label><input id="b-mail" name="email" type="email" autocomplete="email" maxlength="120"></div>
      <div class="veld"><label for="b-bericht">${T.form.bericht}</label><textarea id="b-bericht" name="bericht" rows="3" maxlength="1500"></textarea></div>
      <div class="hp" aria-hidden="true"><label for="b-fax">Fax</label><input id="b-fax" name="website" tabindex="-1" autocomplete="off"></div>
    </fieldset>
    <button class="knop knop-groot" type="submit">${B.bevestig} ${ic('pijl')}</button>
    <p class="form-status" role="status" aria-live="polite"></p>
  </form>
</div></section>`;
    pagina({ taal, pad: P('gesprek'), titel: G.titel, beschrijving: G.beschrijving, alt: altVan('gesprek'), actief: 'gesprek', kruimel: [{ naam: T.gesprek, pad: P('gesprek') }], body: gesprekBody, type: 'conversie' });
  }

  // ---------------- Blog
  {
    const R = T.blog_;
    const posts = BLOG.filter(b => b.taal === taal).map(b => ({ ...b, titel: prijsIn(taal, b.titel), beschrijving: prijsIn(taal, b.beschrijving || ""), seo_titel: b.seo_titel ? prijsIn(taal, b.seo_titel) : b.seo_titel })).sort((a, b) => String(b.gepubliceerd_op).localeCompare(String(a.gepubliceerd_op)));
    const datum = d => new Intl.DateTimeFormat(INTL[taal], { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d));
    const body = `<section class="pagina-kop wrap"><h1 data-reveal>${R.h1}</h1><p class="lead" data-reveal>${R.intro}</p></section>
<section class="sectie wrap">${posts.length ? `<div class="raster raster-3">${posts.map(b => `<a class="kaart blog-kaart" href="${padVan(taal, 'blog/' + b.slug + '/')}" data-reveal>
  ${b.afbeelding ? `<img src="${esc(b.afbeelding)}" alt="${esc(b.afbeelding_alt || '')}" loading="lazy" width="800" height="450">` : ''}
  <time datetime="${esc(String(b.gepubliceerd_op).slice(0, 10))}">${datum(b.gepubliceerd_op)}</time><h2 class="h3">${esc(b.titel)}</h2><p>${esc(b.beschrijving)}</p><span class="pijl-link">${R.lees} ${ic('pijl')}</span></a>`).join('')}</div>` : `<p class="midden">${R.leeg}</p>`}</section>`;
    pagina({ taal, pad: P('blog'), titel: R.titel, beschrijving: R.beschrijving, alt: altVan('blog'), actief: 'blog', kruimel: [{ naam: T.nav.blog, pad: P('blog') }], body, type: 'blog', noindex: !posts.length });
    for (const b of posts) {
      const pad = padVan(taal, 'blog/' + b.slug + '/');
      const vertalingen = b.groep ? Object.fromEntries(BLOG.filter(x => x.groep === b.groep).map(x => [x.taal, padVan(x.taal, 'blog/' + x.slug + '/')])) : { [taal]: pad };
      const artikel = `<article class="wrap smal artikel">
  <header class="pagina-kop"><time datetime="${esc(String(b.gepubliceerd_op).slice(0, 10))}">${R.gepubliceerd} ${datum(b.gepubliceerd_op)}</time><h1>${esc(b.titel)}</h1><p class="lead">${esc(b.beschrijving)}</p></header>
  ${b.afbeelding ? `<img class="artikel-beeld" src="${esc(b.afbeelding)}" alt="${esc(b.afbeelding_alt || '')}" width="1200" height="675" fetchpriority="high">` : ''}
  <div class="prose">${markdown(prijsIn(taal, b.inhoud))}</div>
  ${b.bijgewerkt_op && String(b.bijgewerkt_op).slice(0, 10) !== String(b.gepubliceerd_op).slice(0, 10) ? `<p class="klein">${R.bijgewerkt} ${datum(b.bijgewerkt_op)}</p>` : ''}
  <p><a class="pijl-link" href="${P('blog')}">${R.terug} ${ic('pijl')}</a></p>
</article>
${ctaBlok(taal, T.home_.slotH2, T.home_.slotTekst)}`;
      pagina({ taal, pad, titel: b.seo_titel || `${b.titel} | DigitalDirect`, beschrijving: b.beschrijving, alt: vertalingen, actief: 'blog', ogType: 'article',
        kruimel: [{ naam: T.nav.blog, pad: P('blog') }, { naam: b.titel, pad }], body: artikel, type: 'blogpost', focus: b.focus || '',
        jsonld: [{ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: b.titel, description: b.beschrijving, inLanguage: taal, datePublished: b.gepubliceerd_op, dateModified: b.bijgewerkt_op || b.gepubliceerd_op, mainEntityOfPage: url(pad), author: { '@type': 'Organization', name: SITE.naam }, publisher: { '@id': SITE.url + '/#org' }, ...(b.afbeelding ? { image: b.afbeelding.startsWith('http') ? b.afbeelding : url(b.afbeelding) } : {}) }] });
    }
  }

  // ---------------- Landingspagina's uit het beheer
  for (const l of LANDINGS.filter(x => x.taal === taal)) {
    const pad = padVan(taal, l.slug + '/');
    // Een landingspagina mag nooit een bestaande pagina overschrijven.
    if (fs.existsSync(path.join(OUT, pad, 'index.html')) || LOKAAL.some(x => lokPad(x) === pad)) { console.warn('Landingspagina overgeslagen (pad bestaat al):', pad); continue; }
    const d = DIENSTEN.find(x => x.id === l.dienst);
    const body = `<section class="pagina-kop wrap"><h1 data-reveal>${esc(l.h1 || l.titel)}</h1>${l.intro ? `<p class="lead" data-reveal>${esc(l.intro)}</p>` : ''}
  <div class="hero-knoppen" data-reveal><a class="knop knop-groot" href="${P('offerte')}${d ? '?dienst=' + d.id : ''}" data-event="cta_offerte">${T.ctaLang} ${ic('pijl')}</a></div></section>
<section class="sectie wrap smal prose">${markdown(l.inhoud)}</section>
${d ? `<section class="sectie wrap">${sectieKop('', T.lokaal.dienstenH2)}<div class="raster raster-3">${dienstKaart(d, taal)}</div></section>` : ''}
${ctaBlok(taal, T.home_.slotH2, T.home_.slotTekst, d?.id)}`;
    pagina({ taal, pad, titel: l.titel, beschrijving: l.beschrijving, alt: { [taal]: pad }, kruimel: [{ naam: l.h1 || l.titel, pad }], body, type: 'landing', focus: l.focus || '' });
  }

  // ---------------- Privacy & cookies
  for (const key of ['privacy', 'cookies']) {
    const R = T[key + '_'];
    const b = BEDRIJF;
    const bedrijfTekst = [b.naam || SITE.naam, b.adres, b.kbo ? 'KBO/BCE ' + b.kbo : '', b.email].filter(Boolean).join(', ');
    const body = `<section class="pagina-kop wrap smal"><h1>${R.h1}</h1><p class="klein">${VANDAAG}</p></section>
<section class="sectie wrap smal prose">${R.blokken.map(([h, p]) => `<h2>${h}</h2><p>${esc(p.replace('{bedrijf}', bedrijfTekst))}</p>`).join('\n')}</section>`;
    pagina({ taal, pad: P(key), titel: R.titel, beschrijving: R.beschrijving, alt: altVan(key), actief: key, kruimel: [{ naam: R.h1, pad: P(key) }], body, type: 'juridisch' });
  }
}

// ---------------- Lokale, sector- en thematische landingspagina's (NL en FR)
for (const l of LOKAAL) {
  const taal = lokTaal(l), T = UI[taal], pad = lokPad(l), P = k => padVan(taal, PAGINAS[k][taal]);
  const diensten = l.diensten.map(id => DIENSTEN.find(d => d.id === id));
  const buren = l.buren.map(s => LOKAAL.find(x => x.slug === s)).filter(Boolean);
  const naamVan = x => x.kort || x.h1.replace(/:.*$/, '');
  const groepen = l.hub ? [[T.lokaal.stedenH2, x => x.stad], [T.lokaal.sectorenH2, x => x.sector], [T.lokaal.themaH2, x => !x.stad && !x.sector]]
    .map(([h, f]) => [h, LOKAAL.filter(x => x !== l && lokTaal(x) === taal && f(x))]).filter(([, a]) => a.length) : [];
  const hub = groepen.length ? `<section class="sectie wrap smal">${groepen.map(([h, a]) => `<h2 class="h3">${esc(h)}</h2><p class="regio-links">${a.map(b => `<a href="${lokPad(b)}">${ic('pin')}${esc(naamVan(b))}</a>`).join('')}</p>`).join('')}</section>` : '';
  const body = `<section class="pagina-kop wrap"><p class="kicker" data-reveal>${ic('pin')} ${esc(l.stad || l.kicker || (taal === 'fr' ? 'Belgique' : 'België'))}</p><h1 data-reveal>${esc(l.h1)}</h1><p class="lead" data-reveal>${esc(prijsIn(taal, l.intro))}</p>
  <div class="hero-knoppen" data-reveal><a class="knop knop-groot" href="${P('offerte')}?dienst=${diensten[0].id}" data-event="cta_offerte">${T.ctaLang} ${ic('pijl')}</a><a class="knop knop-ghost" href="${P('gesprek')}">${T.gesprek}</a></div></section>
<section class="sectie wrap smal prose">${l.secties.map(s => `<h2>${esc(s.h2)}</h2>${(s.p || []).map(p => `<p>${esc(prijsIn(taal, p))}</p>`).join('')}${s.lijst ? `<ul>${s.lijst.map(x => `<li>${esc(prijsIn(taal, x))}</li>`).join('')}</ul>` : ''}`).join('\n')}</section>
${hub}
<section class="sectie wrap">${sectieKop('', T.lokaal.dienstenH2)}<div class="raster raster-3">${diensten.map(d => dienstKaart(d, taal)).join('\n')}</div></section>
${faqBlok(taal, l.faq, T.lokaal.faqH2)}
${buren.length ? `<section class="sectie wrap smal"><h2 class="h3">${T.lokaal.burenH2}</h2><p class="regio-links">${buren.map(b => `<a href="${lokPad(b)}">${ic('pin')}${esc(naamVan(b))}</a>`).join('')}</p></section>` : ''}
${ctaBlok(taal, T.home_.slotH2, T.home_.slotTekst, diensten[0].id)}`;
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Service', name: l.h1.replace(/:.*$/, ''), serviceType: l.zoekwoord, url: url(pad), description: prijsIn(taal, l.beschrijving),
    provider: { '@type': 'ProfessionalService', '@id': SITE.url + '/#org', name: SITE.naam, url: SITE.url + '/' },
    areaServed: l.stad ? { '@type': 'City', name: l.stad } : { '@type': 'Country', name: 'Belgium' },
  }, faqLd(taal, l.faq)];
  pagina({ taal, pad, titel: l.titel, beschrijving: l.beschrijving, alt: { [taal]: pad }, kruimel: [{ naam: naamVan(l), pad }], body, jsonld: ld, type: 'lokaal', focus: l.zoekwoord });
}

const doorsturenVroeg = (doel, titel) => `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>${esc(titel)}</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${esc(doel)}"><script>location.replace(${JSON.stringify(doel)})</script></head><body><p><a href="${esc(doel)}">${esc(doel)}</a></p></body></html>`;
// ---------------- Dynamische NFC-stickers: activatie, klantendashboard en een vaste doorstuurpagina per sticker
{
  const NFC_TAGS = Array.isArray(CMS.nfcTags) ? CMS.nfcTags.filter(t => /^DD\d{3,7}$/.test(t.id)) : [];
  const altVoor = rel => Object.fromEntries(TALEN.map(t => [t, padVan(t, rel)]));
  for (const taal of TALEN) {
    const NP = NFC_PORTAAL[taal], A = NP.act, D = NP.dash;
    const actPad = padVan(taal, 'nfc/activate/'), dashPad = padVan(taal, 'nfc/dashboard/');
    const clientCfg = { act: { ...A, akkoord: undefined, hoe: undefined }, dash: D, alg: NP.alg, actPad, dashPad, site: SITE.url };
    const script = `<script>window.NFCT=${JSON.stringify(clientCfg).replace(/</g, '\\u003c')}</script><script src="/assets/nfc.js?v=${VERSIE}" defer></script>`;
    const veld = (id, label, html, hulp = '') => `<div class="veld"><label for="${id}">${label}</label>${html}${hulp ? `<p class="veld-hulp" id="h-${id}">${hulp}</p>` : ''}<p class="veld-fout" id="e-${id}" aria-live="polite"></p></div>`;
    const inp = (id, naam, type, extra = '') => `<input id="${id}" name="${naam}" type="${type}" ${extra} aria-describedby="e-${id} h-${id}">`;

    // Activatie
    pagina({ taal, pad: actPad, titel: A.titel, beschrijving: A.beschrijving, alt: altVoor('nfc/activate/'), noindex: true, body: `
<section class="pagina-kop wrap smal"><p class="kicker">Google NFC</p><h1>${esc(A.h1)}</h1><p class="lead">${esc(A.lead)}</p></section>
<section class="sectie wrap nfc-portaal"><div class="nfc-act-raster">
  <form class="form kaart form-kaart" data-nfc-activeer novalidate>
    <p class="nfc-melding" data-ingelogd hidden><span data-ingelogd-tekst></span> <button type="button" class="knop-link" data-uitloggen>${esc(A.nietJij)}</button></p>
    <h2 class="nfc-stapkop">${esc(A.stickerKop)}</h2>
    <div class="veld-rij">${veld('a-id', A.id, inp('a-id', 'id', 'text', 'required maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="DD001"'), A.idHulp)}
      ${veld('a-code', A.code, inp('a-code', 'code', 'text', 'required maxlength="16" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX"'), A.codeHulp)}</div>
    <div data-account>
      <h2 class="nfc-stapkop">${esc(A.accountKop)}</h2>
      ${veld('a-bedrijf', A.bedrijf, inp('a-bedrijf', 'bedrijf', 'text', 'required minlength="2" maxlength="120" autocomplete="organization"'))}
      <div class="veld-rij">${veld('a-email', A.email, inp('a-email', 'email', 'email', 'required maxlength="120" autocomplete="email"'))}
        ${veld('a-wachtwoord', A.wachtwoord, inp('a-wachtwoord', 'wachtwoord', 'password', 'required minlength="10" maxlength="200" autocomplete="new-password"'))}</div>
      <p class="veld-hulp nfc-hulp-los">${esc(A.wachtwoordHulp)}</p>
    </div>
    <h2 class="nfc-stapkop">${esc(A.linkKop)}</h2>
    ${veld('a-link', A.link, `<div class="nfc-link-rij">${inp('a-link', 'google_link', 'url', 'required maxlength="600" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://g.page/r/…/review"')}<button type="button" class="knop knop-ghost" data-test-link="#a-link">${esc(A.test)}</button></div>`, A.linkHulp)}
    <div class="veld veld-check"><input id="a-akkoord" name="akkoord" type="checkbox" required aria-describedby="e-a-akkoord"><label for="a-akkoord">${A.akkoord.replace('{privacy}', padVan(taal, PAGINAS.privacy[taal]))}</label><p class="veld-fout" id="e-a-akkoord" aria-live="polite"></p></div>
    <div class="hp" aria-hidden="true"><label for="a-fax">Fax</label><input id="a-fax" name="fax" tabindex="-1" autocomplete="off"></div>
    <button class="knop knop-groot" type="submit">${esc(A.knop)} ${ic('pijl')}</button><p class="form-status" role="status" aria-live="polite"></p>
  </form>
  <aside class="kaart vlak nfc-hoe"><h2>${esc(A.hoeKop)}</h2><ol>${A.hoe.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <p class="klein">${esc(A.onafh)}</p><p><a class="knop knop-ghost" href="${dashPad}">${esc(A.dashboard)} ${ic('pijl')}</a></p></aside>
</div></section>
${script}` });

    // Klantendashboard
    const per = Object.entries(D.per).map(([k, v], i) => `<button type="button" data-per="${k}" aria-pressed="${i === 0}">${esc(v)}</button>`).join('');
    pagina({ taal, pad: dashPad, titel: D.titel, beschrijving: D.beschrijving, alt: altVoor('nfc/dashboard/'), noindex: true, body: `
<section class="pagina-kop wrap smal"><p class="kicker">Google NFC</p><h1>${esc(D.h1)}</h1><p class="lead">${esc(D.lead)}</p></section>
<section class="sectie wrap nfc-portaal" data-nfc-dash>
  <div data-scherm="laden" class="nfc-laden"><span class="nfc-spinner" aria-hidden="true"></span><p data-laden-tekst role="status"></p></div>
  <form data-scherm="login" class="form kaart form-kaart nfc-smal" hidden novalidate>
    <h2>${esc(D.loginKop)}</h2>
    ${veld('d-email', A.email, inp('d-email', 'email', 'email', 'required maxlength="120" autocomplete="username"'))}
    ${veld('d-ww', D.ww, inp('d-ww', 'wachtwoord', 'password', 'required maxlength="200" autocomplete="current-password"'))}
    <button class="knop knop-groot" type="submit">${esc(D.inloggen)} ${ic('pijl')}</button><p class="form-status" role="status" aria-live="polite"></p>
    <p class="klein"><button type="button" class="knop-link" data-naar="vergeten">${esc(D.vergeten)}</button></p>
    <p class="klein zacht">${esc(D.geenAccount)} <a href="${actPad}">${esc(A.h1)}</a></p>
  </form>
  <form data-scherm="vergeten" class="form kaart form-kaart nfc-smal" hidden novalidate>
    <h2>${esc(D.vergetenKop)}</h2><p class="zacht">${esc(D.vergetenTekst)}</p>
    ${veld('v-email', A.email, inp('v-email', 'email', 'email', 'required maxlength="120" autocomplete="email"'))}
    <button class="knop" type="submit">${esc(D.stuur)}</button><p class="form-status" role="status" aria-live="polite"></p>
    <p class="klein"><button type="button" class="knop-link" data-naar="login">${esc(D.terug)}</button></p>
  </form>
  <form data-scherm="reset" class="form kaart form-kaart nfc-smal" hidden novalidate>
    <h2>${esc(D.resetKop)}</h2>
    ${veld('r-ww', D.nieuwWw, inp('r-ww', 'wachtwoord', 'password', 'required minlength="10" maxlength="200" autocomplete="new-password"'))}
    <button class="knop" type="submit">${esc(D.resetKnop)}</button><p class="form-status" role="status" aria-live="polite"></p>
  </form>
  <div data-scherm="app" hidden>
    <div class="nfc-dash-kop"><div><h2 data-hallo></h2><p class="klein zacht" data-email></p></div>
      <div class="cta-knoppen"><a class="knop" href="${actPad}">${esc(D.nogEen)}</a><button type="button" class="knop knop-ghost" data-uitloggen>${esc(D.uitloggen)}</button></div></div>
    <div class="nfc-kpis">
      <div class="kaart vlak nfc-kpi"><span>${esc(D.totaal)}</span><b data-kpi="totaal">0</b></div>
      <div class="kaart vlak nfc-kpi"><span>${esc(D.d30)}</span><b data-kpi="d30">0</b></div>
      <div class="kaart vlak nfc-kpi"><span>${esc(D.stickersKop)}</span><b data-kpi="stickers">0</b></div>
    </div>
    <div class="kaart vlak nfc-grafiek-kaart">
      <div class="nfc-grafiek-kop"><h2>${esc(D.grafiekKop)} <small data-grafiek-wie>${esc(D.alle)}</small></h2><div class="nfc-seg" role="group" aria-label="${esc(D.periode)}">${per}</div></div>
      <div data-grafiek class="nfc-grafiek"></div>
      <details class="nfc-tabel-details"><summary>${esc(D.tabel)}</summary><div data-grafiek-tabel class="tabel-wrap"></div></details>
      <p class="klein zacht nfc-noot">${esc(D.noot)}</p>
    </div>
    <h2 class="nfc-lijst-kop">${esc(D.stickersKop)}</h2>
    <div data-lijst class="nfc-lijst"></div>
    <p class="klein zacht">${esc(D.qrNoot)}</p>
  </div>
  <dialog class="nfc-dialoog" data-bewerk aria-labelledby="b-kop"><form class="form" method="dialog" novalidate>
    <h2 id="b-kop">${esc(D.bewerkKop)} <span data-bewerk-id></span></h2>
    <div class="veld-rij">${veld('b-naam', D.naam, inp('b-naam', 'naam', 'text', `maxlength="80" placeholder="${esc(D.naamPh)}"`))}${veld('b-vestiging', D.vestiging, inp('b-vestiging', 'vestiging', 'text', `maxlength="80" placeholder="${esc(D.vestigingPh)}"`))}</div>
    ${veld('b-link', D.link, `<div class="nfc-link-rij">${inp('b-link', 'bestemming', 'url', 'required maxlength="600" inputmode="url" spellcheck="false"')}<button type="button" class="knop knop-ghost" data-test-link="#b-link">${esc(D.test)}</button></div>`, A.linkHulp)}
    <p class="form-status" role="status" aria-live="polite"></p>
    <div class="cta-knoppen"><button class="knop" type="submit" value="ok">${esc(D.opslaan)}</button><button class="knop knop-ghost" type="button" data-sluit>${esc(D.annuleer)}</button></div>
  </form></dialog>
</section>
${script}` });
  }

  // Vaste link per sticker: https://digitaldirect.be/nfc/DD001 — de bestemming staat erin "ingebakken" (snel, ook als de API slaapt)
  // en wordt bij een wakkere API nog even gecontroleerd, zodat een gewijzigde link meteen werkt.
  const TT = Object.fromEntries(TALEN.map(t => [t, { ...NFC_PORTAAL[t].tag, wekken: NFC_PORTAAL[t].alg.wekken, act: padVan(t, 'nfc/activate/') }]));
  const stickerPagina = tag => `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>DigitalDirect · Google Review</title><meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#050914">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="preconnect" href="${SITE.api}">
<style>html{background:#050914;color:#f4f7ff;font:400 17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;text-align:center}main{max-width:420px}.logo{font-weight:700;font-size:20px;margin:0 0 28px}.logo b{color:#5aa0ff}.sp{width:36px;height:36px;margin:0 auto 18px;border:3px solid rgba(148,178,255,.25);border-top-color:#2f7bff;border-radius:50%;animation:d 0.8s linear infinite}@keyframes d{to{transform:rotate(1turn)}}h1{font-size:22px;margin:0 0 10px}p{color:#a9b6d3;margin:0 0 20px}a.k{display:inline-block;background:#2f7bff;color:#fff;text-decoration:none;font-weight:600;padding:13px 22px;border-radius:12px}@media (prefers-reduced-motion:reduce){.sp{animation:none}}</style>
</head><body><main><p class="logo">Digital<b>Direct</b></p><div id="sp" class="sp" aria-hidden="true"></div><h1 id="h"></h1><p id="t"></p><p id="k"></p><noscript><p>JavaScript is nodig om door te gaan.</p></noscript></main>
<script>window.NFC=${JSON.stringify({ api: SITE.api, id: tag ? tag.id : '', s: tag ? tag.s : '', b: tag && tag.s === 'actief' ? tag.b : '', t: TT }).replace(/</g, '\\u003c')};
(function(){var C=window.NFC,q=new URLSearchParams(location.search),id=C.id;if(!id){var m=(q.get('id')||'').toUpperCase();if(/^DD\\d{3,7}$/.test(m))id=m}
var L=(navigator.language||'nl').slice(0,2).toLowerCase(),T=C.t[L]||C.t.nl;document.documentElement.lang=C.t[L]?L:'nl';
var bron=q.get('bron')==='qr'?'qr':'nfc',g=function(i){return document.getElementById(i)};g('h').textContent=T.laden;
if(!id){location.replace('/google-nfc/');return}
function toon(h,t,knop,href){g('sp').style.display='none';g('h').textContent=h;g('t').textContent=t||'';g('k').innerHTML='';if(knop){var a=document.createElement('a');a.className='k';a.href=href;a.textContent=knop;g('k').appendChild(a)}}
function ok(u){return /^https:\\/\\/[^\\s"<>]+$/.test(u||'')}
function ga(u){try{if(navigator.sendBeacon)navigator.sendBeacon(C.api+'/api/nfc/scan/'+id+'?bron='+bron)}catch(e){}location.replace(u)}
function verwerk(s,b){if(s==='actief'&&ok(b))return ga(b);if(s==='niet-geactiveerd')return toon(T.nietActief,T.nietActiefTekst,T.activeer,T.act+'?id='+id);if(s==='geblokkeerd'||s==='gedeactiveerd'||s==='onbekend')return toon(T.geblokkeerd,T.geblokkeerdTekst);toon(T.fout,'',T.opnieuw,location.href)}
function haal(ms){var c=window.AbortController?new AbortController():null,tm=c&&setTimeout(function(){c.abort()},ms);return fetch(C.api+'/api/nfc/tag/'+id,{cache:'no-store',signal:c&&c.signal}).then(function(r){clearTimeout(tm);if(!r.ok&&r.status!==404)throw 0;return r.json()})}
if(C.s==='actief'&&C.b){haal(1200).then(function(j){verwerk(j.status,j.bestemming)},function(){verwerk(C.s,C.b)})}
else{var w=setTimeout(function(){g('t').textContent=T.wekken},3000);haal(70000).then(function(j){clearTimeout(w);verwerk(j.status,j.bestemming)},function(){clearTimeout(w);toon(T.fout,'',T.opnieuw,location.href)})}})();</script></body></html>`;
  schrijf('/nfc/', stickerPagina(null));
  for (const t of NFC_TAGS) schrijf(`/nfc/${t.id}/`, stickerPagina(t));
  schrijf('/admin/nfc/', doorsturenVroeg(SITE.api + '/admin/#nfc-tags', 'DigitalDirect beheer · NFC'));
  console.log(`NFC: ${NFC_TAGS.length} stickerpagina's`);
}

// ---------------- 404, admin, redirects
{
  const T = UI.nl;
  const k = kop({ taal: 'nl', pad: '/404.html', titel: T.nietGevonden.titel, beschrijving: T.nietGevonden.tekst, noindex: true });
  const nfc404 = `<script>(function(){var m=/^\\/nfc\\/(dd\\d{3,7})\\/?$/i.exec(location.pathname);if(m)location.replace('/nfc/?id='+m[1].toUpperCase()+(location.search?'&'+location.search.slice(1):''))})()</script>`;
  schrijf('/404.html', k.html.replace('</head>', nfc404 + '</head>') + header('nl', '', null) + `<section class="pagina-kop wrap smal"><h1>${T.nietGevonden.h1}</h1><p class="lead">${T.nietGevonden.tekst}</p><p class="hero-knoppen"><a class="knop" href="/">Home</a><a class="knop knop-ghost" href="/diensten/">${T.allesDiensten}</a><a class="knop knop-ghost" href="/en/">English</a><a class="knop knop-ghost" href="/fr/">Français</a></p></section>` + footer('nl'));
}
const doorsturen = (doel, titel = 'DigitalDirect') => `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>${esc(titel)}</title><meta name="robots" content="noindex"><link rel="canonical" href="${esc(doel)}"><meta http-equiv="refresh" content="0; url=${esc(doel)}"><script>location.replace(${JSON.stringify(doel)})</script></head><body><p><a href="${esc(doel)}">${esc(doel)}</a></p></body></html>`;
schrijf('/admin/', doorsturen(SITE.api + '/admin', 'DigitalDirect beheer'));
for (const r of REDIRECTS) {
  const doel = r.naar.startsWith('/') ? url(r.naar) : r.naar;
  const pad = r.van.endsWith('/') || /\.[a-z]+$/.test(r.van) ? r.van : r.van + '/';
  const bestand = path.join(OUT, pad.replace(/^\//, ''), pad.endsWith('/') ? 'index.html' : '');
  if (fs.existsSync(bestand)) { console.warn('Redirect overgeslagen (er staat al een pagina):', pad); continue; }
  schrijf(pad, doorsturen(doel));
}

// ---------------- sitemap, robots, manifest
const metAlternates = gebouwd.filter(p => p.type !== 'juridisch' || true);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${metAlternates.map(p => {
  const alts = p.alt ? Object.entries(p.alt).filter(([, a]) => a) : [];
  return `<url><loc>${url(p.pad)}</loc><lastmod>${VANDAAG}</lastmod>${alts.length > 1 ? alts.map(([t, a]) => `<xhtml:link rel="alternate" hreflang="${t}" href="${url(a)}"/>`).join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${url(p.alt.nl || alts[0][1])}"/>` : ''}</url>`;
}).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, 'cms-manifest.json'), JSON.stringify({ gebouwd: new Date().toISOString(), site: SITE.url, paginas: gebouwd, prijzen: PRIJS }, null, 0));
console.log(`Klaar: ${gebouwd.length} pagina's in ${path.relative(process.cwd(), OUT) || OUT}`);

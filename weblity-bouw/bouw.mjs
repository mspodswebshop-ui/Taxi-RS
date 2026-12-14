// Digital Direct — bouwt alle HTML-pagina's van weblity/ uit herbruikbare stukken,
// in drie talen: Engels (hoofdtaal, in de hoofdmap), Nederlands (nl/) en Frans (fr/).
//
//   node weblity-bouw/bouw.mjs
//
// De uitvoer (weblity/*.html, weblity/nl/, weblity/fr/, sitemap.xml, robots.txt)
// staat mee in git, zodat Render de site zonder buildstap kan publiceren. Pas
// inhoud aan in inhoud.mjs, opmaak in weblity/styles.css en gedrag in weblity/*.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, TALEN, TAAL_MAP, LOCALE, INTL, ICOON, DIENST_BASIS, BUDGET_WAARDEN, PROJECT_BASIS, INHOUD } from './inhoud.mjs';
import { LOKAAL } from './lokaal.mjs';

const UIT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'weblity');
const VERSIE = Date.now().toString(36); // ververst css/js in de cache na elke bouw

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icoon = naam => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON[naam]}</svg>`;
const WA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8.5c-.3 1 .2 2.6 1.7 4.1s3.1 2 4.1 1.7l.7-1.4-1.8-1-.8.8c-.6-.2-1.9-1.5-2.1-2.1l.8-.8-1-1.8L9 8.5z" fill="currentColor"/></svg>';
const BEL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>';
const waLink = tekst => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(tekst)}`;

// Volledig adres van een pagina in een taal (voor canonical, hreflang en sitemap).
const adres = (taal, pad) => `${SITE.url}/${TAAL_MAP[taal]}${pad === 'index.html' ? '' : pad}`;
// Woorden in de lopende band op de home.
const BAND = {
  en: ['E-commerce', 'Dashboards', 'Chatbots', 'API Integrations'],
  nl: ['Webshops', 'Dashboards', 'Chatbots', 'API-koppelingen'],
  fr: ['E-commerce', 'Tableaux de bord', 'Chatbots', 'Intégrations API'],
};

const gebouwd = []; // pagina's voor de sitemap (alleen die in alle talen bestaan)

for (const TAAL of TALEN) {
  const I = INHOUD[TAAL], T = I.t;
  // Mappen: Engels staat in de hoofdmap, de andere talen een map dieper.
  const MAP = path.join(UIT, TAAL_MAP[TAAL]);
  fs.mkdirSync(MAP, { recursive: true });
  const A = TAAL === 'en' ? '' : '../'; // weg naar gedeelde bestanden (css, js, beelden)

  const DIENSTEN = DIENST_BASIS.map((b, i) => ({ ...b, ...I.diensten[i] }));
  const dienstLabel = Object.fromEntries([...DIENSTEN.map(d => [d.waarde, d.titel]), ['Not sure yet', I.nietZeker], ['Something else', I.ietsAnders]]);
  const budgetLabel = Object.fromEntries(BUDGET_WAARDEN.map((w, i) => [w, I.budgetten[i]]));
  const PROJECTEN = PROJECT_BASIS.map((b, i) => ({ ...b, ...I.projecten[i], beelden: b.beelden.map((x, j) => ({ ...x, alt: I.projecten[i].alts[j] })) }));
  const WA = waLink(I.waTekst);

  // ---------- Gedeelde stukken ----------

  function kopHtml({ titel, beschrijving, pad, jsonld = [], basis = A, eenTaal = false }) {
    const url = adres(TAAL, pad);
    const org = {
      '@context': 'https://schema.org', '@type': 'ProfessionalService', name: SITE.naam, url: adres(TAAL, 'index.html'),
      logo: SITE.url + '/icon-192.png', image: SITE.url + '/og-image.png', slogan: I.slogan, description: I.intro,
      telephone: SITE.telefoon, areaServed: [{ '@type': 'City', name: 'Antwerpen' }, { '@type': 'Country', name: 'België' }, 'Worldwide'], knowsLanguage: ['en', 'nl', 'fr'],
      address: { '@type': 'PostalAddress', addressCountry: 'BE' },
      hasOfferCatalog: { '@type': 'OfferCatalog', name: T.diensten, itemListElement: DIENSTEN.map(d => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: d.titel, url: adres(TAAL, d.slug + '.html') } })) },
    };
    const ld = [org, ...jsonld].map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
    const talen = eenTaal ? '' : TALEN.map(t => `<link rel="alternate" hreflang="${t}" href="${adres(t, pad)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${adres('en', pad)}">\n`;
    return `<!DOCTYPE html>
<html lang="${TAAL}" class="geen-js">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(titel)}</title>
<meta name="description" content="${esc(beschrijving)}">
<meta name="theme-color" content="#08080b">
${SITE.googleVerificatie ? `<meta name="google-site-verification" content="${esc(SITE.googleVerificatie)}">\n` : ''}<link rel="canonical" href="${url}">
${talen}<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.naam}">
<meta property="og:locale" content="${LOCALE[TAAL]}">
${TALEN.filter(t => t !== TAAL).map(t => `<meta property="og:locale:alternate" content="${LOCALE[t]}">`).join('\n')}
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(beschrijving)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE.url}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${basis}favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="${basis}icon-192.png">
<link rel="apple-touch-icon" href="${basis}apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400..700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${basis}styles.css?v=${VERSIE}">
${ld}
</head>
<body>
<a class="overslaan" href="#inhoud">${T.overslaan}</a>
<div class="korrel" aria-hidden="true"></div>
<div class="voortgang" aria-hidden="true"></div>
`;
  }

  // Taalkiezer: link naar dezelfde pagina in de andere talen.
  const taalKiezer = (pad, l) => `<div class="taal" role="group" aria-label="${T.taalKiezer}">${TALEN.map(t =>
    `<a href="${l === '/' ? '/' : A}${TAAL_MAP[t]}${pad}" hreflang="${t}" lang="${t}" title="${INHOUD[t].t.taalNaam}"${t === TAAL ? ' aria-current="true"' : ''}>${t.toUpperCase()}</a>`).join('')}</div>`;

  function menuHtml(actief, pad, l = '') {
    const huidig = naam => (actief === naam ? ' aria-current="page"' : '');
    const dienstActief = actief === 'services' || DIENSTEN.some(d => d.slug === actief);
    return `
<header class="kop">
  <div class="wrap kop__in">
    <a class="logo" href="${l}index.html" aria-label="${T.home}">Digital <em>Direct</em></a>
    <nav class="menu" id="menu" aria-label="${T.hoofdmenu}">
      <div class="menu__groep">
        <a href="${l}services.html" style="--n:0"${dienstActief ? ' aria-current="page"' : ''}>${T.diensten}</a>
        <button class="menu__open" type="button" aria-expanded="false" aria-controls="submenu" aria-label="${T.toonDiensten}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        <div class="submenu" id="submenu">
          ${DIENSTEN.map(d => `<a href="${l}${d.slug}.html"${huidig(d.slug)}><span class="submenu__icoon">${icoon(d.icoon)}</span><span><b>${d.titel}</b><small>${esc(d.tagline)}</small></span></a>`).join('\n          ')}
        </div>
      </div>
      <a href="${l}projects.html" style="--n:1"${huidig('projects')}>${T.projecten}</a><a href="${l}process.html" style="--n:2"${huidig('process')}>${T.werkwijze}</a><a href="${l}contact.html" style="--n:3"${huidig('contact')}>${T.contact}</a>
      ${taalKiezer(pad, l)}
      <a class="knop knop--goud" href="${l}contact.html">${T.startProject}</a>
    </nav>
    <button class="menuknop" type="button" aria-label="${T.menuOpen}" aria-expanded="false" aria-controls="menu"><span></span><span></span></button>
  </div>
</header>
`;
  }

  function voetHtml(scripts = [], basis = A, l = '') {
    return `
<footer class="voet">
  <div class="wrap">
    <div class="voet__in">
      <div class="voet__merk">
        <a class="logo" href="${l}index.html">Digital <em>Direct</em></a>
        <p class="voet__slogan">${I.slogan}</p>
        <p>${esc(I.intro)}</p>
      </div>
      <div>
        <h2 class="voet__kop">${T.diensten}</h2>
        <ul>${DIENSTEN.map(d => `<li><a href="${l}${d.slug}.html">${d.titel}</a></li>`).join('')}</ul>
      </div>
      <div>
        <h2 class="voet__kop">${T.bedrijf}</h2>
        <ul><li><a href="${l}projects.html">${T.projecten}</a></li><li><a href="${l}process.html">${T.werkwijze}</a></li><li><a href="${l}contact.html">${T.startProjectKlein}</a></li><li><a href="${l}book.html">${T.boekGesprek}</a></li>${TAAL === 'nl' ? LOKAAL.map(p => `<li><a href="${l}${p.pad}">${esc(p.link)}</a></li>`).join('') : ''}</ul>
      </div>
      <div>
        <h2 class="voet__kop">${T.contact}</h2>
        <ul>
          <li><a href="tel:${SITE.telefoon}">${SITE.telefoonTekst}</a></li>
          <li><a href="${WA}" target="_blank" rel="noopener">WhatsApp</a></li>
          <li><a href="${l}contact.html">${T.aanvraag}</a></li>
        </ul>
      </div>
    </div>
    <div class="voet__onder"><span>© <span id="jaar">2026</span> Digital Direct. ${T.rechten}</span><span>${T.basis}</span></div>
  </div>
</footer>

<a class="wa-zweef" href="${WA}" target="_blank" rel="noopener" aria-label="${T.waAria}">${WA_SVG}</a>

<div class="assistent" id="ai" data-taal="${TAAL}">
  <button class="ai-knop" id="aiKnop" type="button" aria-expanded="false" aria-controls="aiPaneel" aria-label="${I.ai.open}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON.chat}</svg><span class="ai-knop__tip" aria-hidden="true">${I.ai.open}</span></button>
  <section class="ai-paneel" id="aiPaneel" role="dialog" aria-modal="false" aria-labelledby="aiTitel" hidden>
    <header class="ai-paneel__kop">
      <div><h2 id="aiTitel">${I.ai.titel}</h2><p>${I.ai.sub}</p></div>
      <button type="button" class="ai-paneel__nieuw" id="aiNieuw" aria-label="${I.ai.nieuw}" title="${I.ai.nieuw}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/></svg></button>
      <button type="button" class="ai-paneel__sluit" id="aiSluit" aria-label="${I.ai.sluit}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <div class="ai-gesprek" id="aiGesprek" role="log" aria-live="polite">
      <div class="ai-bericht ai-bericht--bot">${esc(I.ai.welkom)}</div>
      <div class="ai-voorbeelden" id="aiVoorbeelden">${I.ai.voorbeelden.map(v => `<button type="button">${esc(v)}</button>`).join('')}</div>
    </div>
    <form class="ai-invoer" id="aiForm">
      <label class="overslaan" for="aiVraag">${I.ai.invoer}</label>
      <textarea id="aiVraag" rows="1" maxlength="1500" placeholder="${I.ai.invoer}" autocomplete="off"></textarea>
      <button type="submit" id="aiVerstuur" aria-label="${I.ai.verstuur}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
    </form>
    <p class="ai-noot">${I.ai.noot.replace('href="contact.html"', `href="${l}contact.html"`)}</p>
  </section>
</div>

<script src="${basis}main.js?v=${VERSIE}" defer></script>
<script src="${basis}assistent.js?v=${VERSIE}" defer></script>
${scripts.map(s => `<script src="${basis}${s}?v=${VERSIE}" defer></script>`).join('\n')}
</body>
</html>
`;
  }

  // Teksten en labels voor de scripts in de browser (formulieren, agenda).
  const i18n = () => `
<script type="application/json" id="i18n">${JSON.stringify({ taal: TAAL, intl: INTL[TAAL], t: I.js, diensten: dienstLabel, waTekst: I.waTekst }).replace(/</g, '\\u003c')}</script>`;

  function pagina({ pad, titel, beschrijving, actief, inhoud, scripts = [], jsonld }) {
    const html = kopHtml({ titel, beschrijving, pad, jsonld }) + menuHtml(actief, pad) + `\n<main id="inhoud">\n${inhoud}\n</main>\n` + (scripts.length && pad !== 'projects.html' ? i18n() : '') + voetHtml(scripts);
    fs.writeFileSync(path.join(MAP, pad), html);
    if (TAAL === 'en') gebouwd.push(pad);
  }

  const paginakop = ({ kicker, h1, intro, extra = '' }) => `
  <section class="paginakop">
    <div class="wrap">
      <div class="kicker" style="--i:0">${kicker}</div>
      <h1 style="--i:1">${h1}</h1>
      <p class="intro" style="--i:2">${intro}</p>
      ${extra}
    </div>
  </section>`;

  const sectieKop = (kicker, h2, tekst = '') => `
      <div class="sectie__kop">
        <div class="kicker" data-reveal>${kicker}</div>
        <h2 data-reveal>${h2}</h2>
        ${tekst ? `<p class="sectie__tekst" data-reveal>${tekst}</p>` : ''}
      </div>`;

  const oproep = ({ kicker = T.oproepKicker, h2, tekst = T.oproepTekst, knop = T.startProject, href = 'contact.html' } = {}) => `
  <section class="oproep">
    <div class="wrap">
      <div class="kicker" data-reveal>${kicker}</div>
      <h2 data-reveal>${h2}</h2>
      <p data-reveal>${tekst}</p>
      <div class="knoppen" data-reveal>
        <a class="knop knop--goud knop--groot" href="${href}">${knop}</a>
        <a class="knop knop--groot" href="book.html">${T.gratisGesprek}</a>
      </div>
    </div>
  </section>`;

  const dienstKaart = d => `<a class="kaart kaart--dienst" href="${d.slug}.html" data-reveal>
          <div class="kaart__top"><div class="kaart__icoon">${icoon(d.icoon)}</div><span class="kaart__nr">${d.nr}</span></div>
          <h3>${d.titel}</h3>
          <p>${esc(d.kaart)}</p>
          <ul class="kaart__lijst">${d.aanbod.map(a => `<li>${esc(a.t)}</li>`).join('')}</ul>
          <span class="link">${esc(T.ontdek(d))}</span>
        </a>`;

  const werkwijzeKaarten = () => `<ol class="kaarten kaarten--stappen">
        ${I.werkwijze.map((s, i) => `<li class="kaart" data-reveal><span class="kaart__nr">0${i + 1}</span><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></li>`).join('')}
      </ol>`;

  // De geanimeerde schermen van de uitgelichte projecten (home).
  const P = I.scherm.pay, Q = I.scherm.ai;
  const SCHERM_PAY = `<div class="scherm-wrap gloed" aria-hidden="true">
          <div class="scherm pay">
            <div class="scherm__balk"><i></i><i></i><i></i><span>paylity / dashboard</span></div>
            <div class="scherm__in">
              <aside><strong>Paylity</strong><span class="aan">${P[0]}</span><span>${P[1]}</span><span>${P[2]}</span><span>${P[3]}</span><span>${P[4]}</span><span>${P[5]}</span></aside>
              <main>
                <header><b>${P[0]}</b><span class="badge">TEST MODE</span></header>
                <div class="tegels">
                  <div class="tegel"><small>${P[6]}</small><b data-tel="1284.5" data-soort="euro">€0.00</b></div>
                  <div class="tegel"><small>${P[7]}</small><b data-tel="37">0</b></div>
                  <div class="tegel"><small>${P[8]}</small><b data-tel="96" data-soort="procent">0%</b></div>
                </div>
                <div class="grafiek"><i style="--h:38%;--n:0"></i><i style="--h:55%;--n:1"></i><i style="--h:44%;--n:2"></i><i style="--h:70%;--n:3"></i><i style="--h:62%;--n:4"></i><i style="--h:84%;--n:5"></i><i style="--h:100%;--n:6"></i></div>
                <div class="regels">
                  <div style="--n:0"><b>${P[9]}</b><span>Bancontact</span><span class="pil">${P[12]}</span></div>
                  <div style="--n:1"><b>${P[10]}</b><span>${P[11]}</span><span class="pil pil--wacht">${P[13]}</span></div>
                </div>
              </main>
            </div>
          </div>
        </div>`;
  const SCHERM_AI = `<div class="scherm-wrap gloed" style="--gloed:rgba(196,95,60,.24)" aria-hidden="true">
          <div class="scherm ai">
            <div class="scherm__balk"><i></i><i></i><i></i><span>mijn ai</span></div>
            <div class="scherm__in">
              <aside><strong>Mijn AI</strong><span class="aan">${Q[0]}</span><span>${Q[1]}</span><span>${Q[2]}</span><span>${Q[3]}</span></aside>
              <main>
                <span class="chip">Claude API · streaming</span>
                <div class="ik">${esc(Q[4])}</div>
                <div class="bot">${esc(Q[5]).replace(/\\n/g, '\n')}</div>
                <div class="invoer"><span>${Q[6]}</span><b><svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg></b></div>
              </main>
            </div>
          </div>
        </div>`;

  const labels = lijst => `<ul class="labels">${lijst.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
  const catLabels = p => labels(p.cat.map(c => dienstLabel[c]));
  const beeld = (b, laden = 'lazy') => `<picture><source media="(max-width: 700px)" srcset="${A}${b.src}-800.webp"><img src="${A}${b.src}.webp" width="${b.w}" height="${b.h}" alt="${esc(b.alt)}" loading="${laden}" decoding="async"></picture>`;

  // ---------- Home ----------
  const p0 = PROJECTEN[0], p1 = PROJECTEN[1];
  pagina({
    pad: 'index.html', actief: 'home',
    titel: T.homeTitel,
    beschrijving: I.homeBeschr || `${I.slogan} ${I.intro}`,
    inhoud: `
  <section class="held">
    <canvas aria-hidden="true"></canvas>
    <div class="wrap held__in">
      <div class="kicker">${T.heldKicker}</div>
      <h1 aria-label="${I.slogan}"><span class="w"><span style="--i:0">Build.</span></span> <span class="w"><em><span style="--i:1">Automate.</span></em></span> <span class="w"><span style="--i:2">Analyze.</span></span></h1>
      <p class="intro">${esc(I.intro)}</p>
      <div class="knoppen">
        <a class="knop knop--goud knop--groot" href="services.html">${T.ontdekDiensten}</a>
        <a class="knop knop--groot" href="contact.html">${T.startProject}</a>
      </div>
    </div>
    <div class="band" aria-hidden="true">
      <div class="band__rij">${[0, 1].map(() => [...DIENSTEN.map(d => d.titel), ...BAND[TAAL]].map(t => `<span>${t}</span>`).join('')).join('')}</div>
    </div>
  </section>

  <section class="sectie">
    <div class="wrap">
      ${sectieKop(T.dienstenKicker, T.dienstenH2, T.dienstenTekst)}
      <div class="kaarten kaarten--4">
        ${DIENSTEN.map(dienstKaart).join('')}
      </div>
    </div>
  </section>

  <section class="sectie">
    <div class="wrap">
      ${sectieKop(T.uitgelicht, T.gebouwdH)}
      <div class="duo">
        <div class="duo__tekst">
          <div class="kicker" data-reveal>${esc(p0.soort)}</div>
          <h2 data-reveal>Pay<em style="color:${p0.kleur}">lity</em></h2>
          <p class="lead" data-reveal>${esc(p0.lead)}</p>
          <p data-reveal>${esc(p0.kort)}</p>
          <div data-reveal>${catLabels(p0)}</div>
          <a class="link" href="projects.html#paylity" data-reveal>${T.bekijkProject}</a>
        </div>
        ${SCHERM_PAY}
      </div>
      <div class="duo duo--om">
        <div class="duo__tekst">
          <div class="kicker" data-reveal>${esc(p1.soort)}</div>
          <h2 data-reveal>Mijn <em style="color:${p1.kleur}">AI</em></h2>
          <p class="lead" data-reveal>${esc(p1.lead)}</p>
          <p data-reveal>${esc(p1.kort)}</p>
          <div data-reveal>${catLabels(p1)}</div>
          <a class="link" href="projects.html#mijn-ai" data-reveal>${T.bekijkProject}</a>
        </div>
        ${SCHERM_AI}
      </div>
    </div>
  </section>

  <section class="sectie">
    <div class="wrap">
      ${sectieKop(T.werkwijzeKicker, T.werkwijzeH2, T.werkwijzeTekst)}
      ${werkwijzeKaarten()}
      <p class="na-kaarten" data-reveal><a class="link" href="process.html">${T.zoWerkenWe}</a></p>
    </div>
  </section>
${oproep({ h2: T.oproepHome })}`,
  });

  // ---------- Diensten: overzicht ----------
  pagina({
    pad: 'services.html', actief: 'services',
    titel: T.dienstenTitel,
    beschrijving: T.dienstenBeschr,
    inhoud: `${paginakop({ kicker: T.diensten, h1: T.dienstenH1, intro: T.dienstenIntro })}

  <section class="sectie sectie--krap">
    <div class="wrap">
      ${DIENSTEN.map((d, i) => `<div class="duo${i % 2 ? ' duo--om' : ''}" id="${d.slug}">
        <div class="duo__tekst">
          <div class="kicker" data-reveal>${T.dienst} ${d.nr}</div>
          <h2 data-reveal>${d.titel}</h2>
          <p class="lead" data-reveal>${esc(d.tagline)}</p>
          <ul class="vinkjes" data-reveal>${d.aanbod.map(a => `<li>${esc(a.t)}</li>`).join('')}</ul>
          <div class="knoppen" data-reveal><a class="knop knop--goud" href="${d.slug}.html">${esc(T.ontdek(d))}</a></div>
        </div>
        <div class="dienstbeeld" data-reveal aria-hidden="true"><span>${d.nr}</span>${icoon(d.icoon)}</div>
      </div>`).join('\n      ')}
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop(T.altijdKicker, T.altijdH2)}
      <div class="kaarten kaarten--4">
        ${T.altijd.map(([h, p]) => `<div class="kaart" data-reveal><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('\n        ')}
      </div>
    </div>
  </section>
${oproep({ h2: T.dienstenOproep, tekst: T.dienstenOproepTekst })}`,
  });

  // ---------- Diensten: een pagina per dienst ----------
  for (const d of DIENSTEN) {
    const anderen = DIENSTEN.filter(x => x !== d);
    const vraag = encodeURIComponent(d.waarde);
    pagina({
      pad: `${d.slug}.html`, actief: d.slug,
      titel: [3, 2, 1, 0].map(n => n ? `${d.titel} — ${d.aanbod.slice(0, n).map(a => a.t).join(', ')} | Digital Direct` : `${d.titel} | Digital Direct`).find(t => t.length <= 62),
      beschrijving: d.seo,
      jsonld: [
        { '@context': 'https://schema.org', '@type': 'Service', name: d.titel, serviceType: d.waarde, description: d.seo, url: adres(TAAL, d.slug + '.html'), areaServed: 'Worldwide', inLanguage: TAAL, provider: { '@type': 'ProfessionalService', name: SITE.naam, url: SITE.url + '/' } },
        { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: adres(TAAL, 'index.html') },
          { '@type': 'ListItem', position: 2, name: T.diensten, item: adres(TAAL, 'services.html') },
          { '@type': 'ListItem', position: 3, name: d.titel, item: adres(TAAL, d.slug + '.html') }] },
      ],
      inhoud: `${paginakop({
        kicker: `<a href="services.html">${T.diensten}</a> <span aria-hidden="true">/</span> ${d.nr}`,
        h1: d.titel.replace(/(\S+)$/, '<em>$1</em>'),
        intro: esc(d.tagline),
        extra: `<div class="knoppen paginakop__knoppen" style="--i:3"><a class="knop knop--goud knop--groot" href="contact.html?service=${vraag}">${T.offerteVragen}</a><a class="knop knop--groot" href="#offer">${T.watWeBieden}</a></div>`,
      })}

  <section class="sectie sectie--krap">
    <div class="wrap duo duo--intro">
      <div class="duo__tekst proza">
        ${d.intro.map(p => `<p data-reveal>${esc(p)}</p>`).join('\n        ')}
      </div>
      <div class="dienstbeeld" data-reveal aria-hidden="true"><span>${d.nr}</span>${icoon(d.icoon)}</div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top" id="offer">
    <div class="wrap">
      ${sectieKop(T.watWeBieden, T.aanbodH2(d))}
      <div class="kaarten kaarten--aanbod">
        ${d.aanbod.map((a, i) => `<div class="kaart" data-reveal><span class="kaart__nr">0${i + 1}</span><h3>${esc(a.t)}</h3><p>${esc(a.d)}</p></div>`).join('')}
      </div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap duo duo--lijst">
      <div class="duo__tekst">
        <div class="kicker" data-reveal>${T.voordelenKicker}</div>
        <h2 data-reveal>${T.voordelenH2}</h2>
        <p data-reveal>${esc(T.voordelenTekst(d))}</p>
      </div>
      <ul class="voordelen">
        ${d.voordelen.map(v => `<li data-reveal><h3>${esc(v.t)}</h3><p>${esc(v.d)}</p></li>`).join('')}
      </ul>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop(T.gevallenKicker, T.gevallenH2, T.gevallenTekst)}
      <div class="kaarten">
        ${d.gevallen.map(g => `<div class="kaart kaart--geval" data-reveal><h3>${esc(g.t)}</h3><p>${esc(g.d)}</p></div>`).join('')}
      </div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      <div class="offerte" data-reveal>
        <div>
          <div class="kicker">${T.offerteKicker}</div>
          <h2>${T.offerteH2(d)}</h2>
          <p>${T.offerteTekst}</p>
        </div>
        <div class="knoppen">
          <a class="knop knop--goud knop--groot" href="contact.html?service=${vraag}">${T.offerteVragen}</a>
          <a class="knop knop--groot" href="book.html?service=${vraag}">${T.gratisGesprek}</a>
        </div>
      </div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop(T.meerKicker, T.meerH2)}
      <div class="kaarten">
        ${anderen.map(dienstKaart).join('')}
      </div>
    </div>
  </section>`,
    });
  }

  // ---------- Projecten ----------
  pagina({
    pad: 'projects.html', actief: 'projects',
    titel: T.projTitel,
    beschrijving: T.projBeschr,
    inhoud: `${paginakop({ kicker: T.projecten, h1: T.gebouwdH, intro: T.projIntro })}

  <section class="sectie sectie--krap">
    <div class="wrap">
      <div class="filter" role="group" aria-label="${T.filterLabel}" data-reveal>
        <button type="button" aria-pressed="true" data-cat="">${T.alle}</button>
        ${DIENSTEN.map(d => `<button type="button" aria-pressed="false" data-cat="${d.waarde}">${d.titel}</button>`).join('')}
      </div>
      <p class="filter__leeg" id="filterLeeg" role="status" hidden>${T.filterLeeg} <a class="link" href="contact.html">${T.wordEerste}</a></p>
      ${PROJECTEN.map((p, i) => `<article class="project" id="${p.id}" data-cat="${p.cat.join('|')}">
        <div class="project__kop">
          <div class="kicker" data-reveal>${T.project} 0${i + 1} · ${esc(p.soort)}</div>
          <h2 data-reveal>${esc(p.titel)}</h2>
          <p class="lead" data-reveal>${esc(p.lead)}</p>
        </div>
        <div class="project__beelden${p.beelden.length > 1 ? ' project__beelden--twee' : ''}" data-reveal>
          ${p.beelden.map((b, j) => `<figure class="venster${b.smal ? ' venster--smal' : ''}"><div class="venster__balk" aria-hidden="true"><i></i><i></i><i></i></div>${beeld(b, i === 0 && j === 0 ? 'eager' : 'lazy')}</figure>`).join('')}
        </div>
        <div class="project__info">
          <div class="project__tekst" data-reveal>
            <p>${esc(p.tekst)}</p>
            <ul class="vinkjes">${p.punten.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          </div>
          <dl class="feiten" data-reveal>
            <div><dt>${T.categorie}</dt><dd>${catLabels(p)}</dd></div>
            <div><dt>${T.type}</dt><dd>${esc(p.soort)}</dd></div>
            <div><dt>${T.technologie}</dt><dd>${labels(p.tech)}</dd></div>
            <div><dt>${T.status}</dt><dd>${esc(p.status)}</dd></div>
          </dl>
        </div>
      </article>`).join('\n      ')}
      <p class="kleingedrukt" data-reveal>${T.projNoot}</p>
    </div>
  </section>
${oproep({ kicker: T.projOproepKicker, h2: T.projOproep })}`,
    scripts: ['projects.js'],
  });

  // ---------- Werkwijze ----------
  pagina({
    pad: 'process.html', actief: 'process',
    titel: T.procTitel,
    beschrijving: T.procBeschr,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: TAAL, mainEntity: I.vragen.map(q => ({ '@type': 'Question', name: q.v, acceptedAnswer: { '@type': 'Answer', text: q.a } })) }],
    inhoud: `${paginakop({ kicker: T.werkwijze, h1: T.procH1, intro: T.procIntro })}

  <section class="sectie sectie--krap">
    <div class="wrap">
      <ol class="stappen">
        ${I.werkwijze.map((s, i) => `<li class="stap" data-reveal style="--d:0"><div class="stap__nr">0${i + 1}</div><div><h2 class="stap__titel">${esc(s.t)}</h2><p>${esc(s.d)}</p></div></li>`).join('')}
      </ol>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop(T.faqKicker, T.faqH2)}
      <div class="vragen">
        ${I.vragen.map(q => `<details data-reveal><summary>${esc(q.v)}</summary><p>${esc(q.a)}</p></details>`).join('')}
      </div>
    </div>
  </section>
${oproep({ h2: T.procOproep })}`,
  });

  // ---------- Contact: projectaanvraag ----------
  // De waarde blijft Engels (die kent de server), het label is in de taal van de pagina.
  const opties = (waarden, label, leeg) => `<option value="">${leeg}</option>` + waarden.map(w => `<option value="${esc(w)}">${esc(label[w])}</option>`).join('');
  pagina({
    pad: 'contact.html', actief: 'contact',
    titel: T.conTitel,
    beschrijving: T.conBeschr,
    inhoud: `${paginakop({ kicker: T.startProjectKlein, h1: T.conH1, intro: T.conIntro })}

  <div class="wrap contact">
    <form class="aanvraag" id="aanvraag" novalidate>
      <div class="velden">
        <div class="veld"><label for="naam">${T.naam}</label><input id="naam" name="naam" autocomplete="name" required minlength="2" maxlength="80"></div>
        <div class="veld"><label for="email">${T.zakelijkeMail}</label><input id="email" name="email" type="email" autocomplete="email" required maxlength="120" placeholder="${T.mailVoorbeeld}"></div>
        <div class="veld"><label for="bedrijf">${T.firma}</label><input id="bedrijf" name="bedrijf" autocomplete="organization" required maxlength="120"></div>
        <div class="veld"><label for="land">${T.land}</label><input id="land" name="land" autocomplete="country-name" required maxlength="60" list="landen"><datalist id="landen">${I.landen.map(l => `<option value="${esc(l)}">`).join('')}</datalist></div>
        <div class="veld"><label for="dienst">${T.dienstNodig}</label><select id="dienst" name="dienst" required>${opties([...DIENSTEN.map(d => d.waarde), 'Not sure yet'], dienstLabel, T.kiesDienst)}</select></div>
        <div class="veld"><label for="budget">${T.budget}</label><select id="budget" name="budget" required>${opties(BUDGET_WAARDEN, budgetLabel, T.kiesBudget)}</select></div>
        <div class="veld veld--breed"><label for="beschrijving">${T.beschrijving}</label><textarea id="beschrijving" name="beschrijving" required minlength="20" maxlength="4000" placeholder="${esc(T.beschrijvingHint)}"></textarea><small class="teller" id="teller" aria-live="polite"></small></div>
        <div class="val" aria-hidden="true"><label for="website">${T.laatLeeg}</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
      </div>
      <p class="kleingedrukt">${T.privacy}</p>
      <div class="aanvraag__onder">
        <button class="knop knop--goud knop--groot" id="verstuur" type="submit">${T.verstuurAanvraag}</button>
        <p class="status" id="status" role="status" aria-live="polite"></p>
      </div>
      <p class="fout" id="fout" role="alert"></p>
    </form>

    <aside class="contact__zij" aria-label="${T.andereWegen}">
      <div class="paneel">
        <h2>${T.watNu}</h2>
        <ol class="mini-stappen">
          ${T.stappen.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('\n          ')}
        </ol>
      </div>
      <div class="paneel">
        <h2>${T.liever}</h2>
        <p>${T.lieverTekst}</p>
        <div class="knoppen knoppen--stapel">
          <a class="knop" href="book.html">${T.gratisGesprek}</a>
          <a class="knop knop--wa" id="waKnop" href="${WA}" target="_blank" rel="noopener">${WA_SVG} WhatsApp</a>
          <a class="knop" href="tel:${SITE.telefoon}">${BEL_SVG} ${SITE.telefoonTekst}</a>
        </div>
      </div>
    </aside>

    <section class="gelukt" id="gelukt" hidden tabindex="-1">
      <svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46"/><path d="M30 49l12 12 24-26"/></svg>
      <h2>${T.bedankt} <em id="geluktNaam"></em>.</h2>
      <p>${T.ontvangen} <span id="geluktRef"></span>. ${T.antwoordNaar} <b id="geluktMail"></b>.</p>
      <div class="knoppen" style="justify-content:center">
        <a class="knop knop--goud" href="projects.html">${T.bekijkProjecten}</a>
        <a class="knop" href="index.html">${T.terugHome}</a>
      </div>
    </section>
  </div>`,
    scripts: ['contact.js'],
  });

  // ---------- Boeken: gratis gesprek ----------
  pagina({
    pad: 'book.html', actief: 'book',
    titel: T.boekTitel,
    beschrijving: T.boekBeschr,
    inhoud: `${paginakop({ kicker: T.boekKicker, h1: T.boekH1, intro: T.boekIntro })}

  <div class="wrap">
    <form class="boek" id="boek" novalidate>
      <div>
        <p class="laden" id="agendaStatus" role="status">${T.agendaLaden}</p>
        <div id="stappen" hidden>
          <section class="boek__stap">
            <h2><i>1</i> ${T.waarover}</h2>
            <div class="keuzes" id="diensten" role="group" aria-label="${T.dienst}"></div>
          </section>
          <section class="boek__stap">
            <h2><i>2</i> ${T.welkeDag}</h2>
            <div class="dagen" id="dagen" role="group" aria-label="${T.dag}"></div>
          </section>
          <section class="boek__stap">
            <h2><i>3</i> ${T.welkUur} <small class="tijdzone">${T.belgTijd}</small></h2>
            <p class="hint" id="urenHint">${T.kiesEerstDag}</p>
            <div class="keuzes" id="uren" role="group" aria-label="${T.uur}"></div>
          </section>
        </div>
        <section class="boek__stap">
          <h2><i>4</i> ${T.jouwGegevens}</h2>
          <div class="velden">
            <div class="veld"><label for="naam">${T.naam}</label><input id="naam" name="naam" autocomplete="name" required minlength="2" maxlength="80"></div>
            <div class="veld"><label for="telefoon">${T.telefoonLabel}</label><input id="telefoon" name="telefoon" type="tel" autocomplete="tel" inputmode="tel" required maxlength="30" placeholder="+32 470 12 34 56"></div>
            <div class="veld veld--breed"><label for="email">${T.mail} <span>${T.optioneel}</span></label><input id="email" name="email" type="email" autocomplete="email" maxlength="120"></div>
            <div class="veld veld--breed"><label for="bericht">${T.zoekJe} <span>${T.optioneel}</span></label><textarea id="bericht" name="bericht" maxlength="1500"></textarea></div>
            <div class="val" aria-hidden="true"><label for="website">${T.laatLeeg}</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
          </div>
          <p class="kleingedrukt">${T.boekPrivacy}</p>
        </section>
      </div>

      <aside class="overzicht" aria-label="${T.jouwBoeking}">
        <h3>${T.jouwBoeking}</h3>
        <dl>
          <div><dt>${T.onderwerp}</dt><dd id="ovDienst" class="leeg">${T.nietGekozen}</dd></div>
          <div><dt>${T.dag}</dt><dd id="ovDag" class="leeg">${T.nietGekozen}</dd></div>
          <div><dt>${T.uur}</dt><dd id="ovUur" class="leeg">${T.nietGekozen}</dd></div>
          <div><dt>${T.prijs}</dt><dd>${T.gratis}</dd></div>
        </dl>
        <button class="knop knop--goud" id="verstuur" type="submit" disabled>${T.bevestig}</button>
        <p class="fout" id="fout" role="alert" style="margin:0"></p>
        <div class="of">${T.of}</div>
        <a class="knop knop--wa" id="whatsapp" href="${WA}" target="_blank" rel="noopener">${WA_SVG} ${T.boekWa}</a>
        <a class="knop" href="tel:${SITE.telefoon}">${BEL_SVG} ${T.bel} ${SITE.telefoonTekst}</a>
      </aside>
    </form>

    <section class="gelukt" id="gelukt" hidden tabindex="-1">
      <svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46"/><path d="M30 49l12 12 24-26"/></svg>
      <h2>${T.geboekt} <em id="geluktNaam"></em>!</h2>
      <p>${T.ingepland} <b id="geluktTekst"></b> ${T.ingeplandNa}</p>
      <div class="knoppen" style="justify-content:center">
        <a class="knop knop--goud" href="index.html">${T.terugSite}</a>
        <a class="knop knop--wa" href="${WA}" target="_blank" rel="noopener">${WA_SVG} ${T.nogVraag}</a>
      </div>
    </section>
  </div>`,
    scripts: ['boeken.js'],
  });

  // ---------- Lokale Google-pagina's (alleen Nederlands, zie lokaal.mjs) ----------
  if (TAAL === 'nl') {
    for (const p of LOKAAL) {
      const url = adres('nl', p.pad);
      const jsonld = [
        { '@context': 'https://schema.org', '@type': 'Service', name: p.link, serviceType: 'Webontwikkeling', description: p.beschrijving, url, inLanguage: 'nl',
          areaServed: p.stad === 'België' ? { '@type': 'Country', name: 'België' } : { '@type': 'City', name: p.stad },
          provider: { '@type': 'ProfessionalService', name: SITE.naam, url: SITE.url + '/', telephone: SITE.telefoon } },
        { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: 'nl', mainEntity: p.vragen.map(q => ({ '@type': 'Question', name: q.v, acceptedAnswer: { '@type': 'Answer', text: q.a } })) },
        { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: adres('nl', 'index.html') },
          { '@type': 'ListItem', position: 2, name: p.link, item: url }] },
      ];
      const vraag = encodeURIComponent('Web Development');
      const inhoud = `${paginakop({
        kicker: esc(p.kicker), h1: p.h1, intro: esc(p.intro),
        extra: `<div class="knoppen paginakop__knoppen" style="--i:3"><a class="knop knop--goud knop--groot" href="book.html?service=${vraag}">${T.gratisGesprek}</a><a class="knop knop--groot" href="contact.html?service=${vraag}">${T.offerteVragen}</a></div>`,
      })}

  <section class="sectie sectie--krap">
    <div class="wrap">
      ${sectieKop('Wat je krijgt', 'Een website die <em>klanten</em> oplevert')}
      <div class="kaarten kaarten--aanbod">
        ${p.blokken.map((b, i) => `<div class="kaart" data-reveal><span class="kaart__nr">0${i + 1}</span><h3>${esc(b.t)}</h3><p>${esc(b.d)}</p></div>`).join('')}
      </div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap duo duo--intro">
      <div class="duo__tekst">
        <div class="kicker" data-reveal>Voor wie</div>
        <h2 data-reveal>Voor ondernemers in <em>${esc(p.stad)}</em></h2>
      </div>
      <div class="proza"><p data-reveal>${esc(p.voorWie)}</p><p data-reveal><a class="link" href="projects.html">${T.bekijkProjecten}</a></p></div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop(T.werkwijzeKicker, 'Zo gaat het in <em>vier stappen</em>')}
      <ol class="stappen">
        ${p.stappen.map((st, i) => `<li class="stap" data-reveal style="--d:0"><div class="stap__nr">0${i + 1}</div><div><h3 class="stap__titel">${esc(st.t)}</h3><p>${esc(st.d)}</p></div></li>`).join('')}
      </ol>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop(T.faqKicker, 'Veelgestelde <em>vragen</em>')}
      <div class="vragen">
        ${p.vragen.map(q => `<details data-reveal><summary>${esc(q.v)}</summary><p>${esc(q.a)}</p></details>`).join('')}
      </div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop(T.meerKicker, T.meerH2)}
      <div class="kaarten">
        ${DIENSTEN.map(dienstKaart).join('')}
      </div>
    </div>
  </section>
${oproep({ h2: 'Klaar voor een website die <em>werkt</em>?' })}`;
      const html = kopHtml({ titel: p.titel, beschrijving: p.beschrijving, pad: p.pad, jsonld, eenTaal: true })
        + menuHtml('', 'index.html') + `\n<main id="inhoud">\n${inhoud}\n</main>\n` + voetHtml();
      fs.writeFileSync(path.join(MAP, p.pad), html);
    }
  }

  // ---------- 404 (alleen Engels, in de hoofdmap) ----------
  // Render toont deze pagina voor elk onbekend adres, ook in nl/ of fr/, dus
  // alle links en bestanden gaan vanaf de hoofdmap ("/").
  if (TAAL === 'en') {
    const html = kopHtml({ titel: 'Page not found | Digital Direct', beschrijving: 'This page does not exist (anymore).', pad: '404.html', basis: '/', eenTaal: true })
      .replace('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<meta name="theme-color"')
      .replace(/<link rel="canonical"[^>]*>\n/, '')
      + menuHtml('', 'index.html', '/')
      + `\n<main id="inhoud">\n${paginakop({ kicker: 'Error 404', h1: 'Page not <em>found.</em>', intro: 'This page does not exist, or it has moved. · Deze pagina bestaat niet (meer). · Cette page n’existe pas (ou plus).', extra: '<div class="knoppen paginakop__knoppen" style="--i:3"><a class="knop knop--goud knop--groot" href="/">Back to home</a><a class="knop knop--groot" href="/nl/">Nederlands</a><a class="knop knop--groot" href="/fr/">Français</a></div>' })}\n</main>\n`
      + voetHtml([], '/', '/');
    fs.writeFileSync(path.join(UIT, '404.html'), html);
  }
}

// ---------- Oude Nederlandse adressen: doorsturen naar de Nederlandse pagina's ----------
// Links op Instagram en in berichten blijven zo werken (ook met ?ref=...).
const DOORSTUREN = {
  'boeken.html': { naar: 'nl/book.html' },
  'projecten.html': { naar: 'nl/projects.html' },
  'werkwijze.html': { naar: 'nl/process.html' },
  'diensten.html': { naar: 'nl/services.html', ankers: { web: 'nl/web-development.html', shop: 'nl/web-development.html', app: 'nl/web-development.html', ai: 'nl/ai-solutions.html' } },
};
for (const [oud, { naar, ankers = {} }] of Object.entries(DOORSTUREN)) {
  fs.writeFileSync(path.join(UIT, oud), `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="UTF-8">
<meta name="robots" content="noindex">
<title>Digital Direct</title>
<link rel="canonical" href="${SITE.url}/${naar}">
<script>(function(){var a=${JSON.stringify(ankers)},h=location.hash.slice(1);location.replace((a[h]||${JSON.stringify(naar)})+location.search+(a[h]?'':location.hash));})();</script>
<meta http-equiv="refresh" content="0; url=${naar}">
</head>
<body style="background:#08080b;color:#f2ede4;font-family:system-ui,sans-serif"><p>${INHOUD.nl.t.verhuisd} <a href="${naar}" style="color:#e8b45a">${naar}</a></p></body>
</html>
`);
}

// ---------- Sitemap en robots ----------
const vandaag = new Date().toISOString().slice(0, 10);
const alternatieven = p => TALEN.map(t => `<xhtml:link rel="alternate" hreflang="${t}" href="${adres(t, p)}"/>`).join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${adres('en', p)}"/>`;
fs.writeFileSync(path.join(UIT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${TALEN.flatMap(t => gebouwd.map(p => `  <url><loc>${adres(t, p)}</loc><lastmod>${vandaag}</lastmod>${alternatieven(p)}</url>`)).join('\n')}
${LOKAAL.map(p => `  <url><loc>${adres('nl', p.pad)}</loc><lastmod>${vandaag}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(UIT, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /instagram/
Disallow: /reclame/

Sitemap: ${SITE.url}/sitemap.xml
`);

console.log(`Gebouwd in ${TALEN.join(', ')}:`, gebouwd.join(', '), '+ 404');

// ---------- Kennis voor de assistent (assistent-en.json, -nl, -fr) ----------
// De assistent rechtsonder werkt helemaal in de browser, zonder AI-dienst of
// API-sleutel: hij herkent het onderwerp van een vraag en antwoordt met tekst
// van de website zelf. Die antwoorden worden hier gemaakt uit inhoud.mjs.
for (const TAAL of TALEN) {
  const I = INHOUD[TAAL], T = I.t, Z = I.ai.antw;
  const D = DIENST_BASIS.map((b, i) => ({ ...b, ...I.diensten[i] }));
  const P = PROJECT_BASIS.map((b, i) => ({ ...b, ...I.projecten[i] }));
  const WA = waLink(I.waTekst);
  const offerte = d => ({ t: T.offerteVragen, href: `contact.html?service=${encodeURIComponent(d.waarde)}` });
  const FORM = { t: Z.formulier, href: 'contact.html' }, BOEK = { t: Z.gesprek, href: 'book.html' }, WAK = { t: 'WhatsApp', href: WA };
  const vraag = n => `${I.vragen[n].a}`;
  const antwoorden = {
    diensten: { tekst: `${Z.diensten}\n${D.map(d => `• [${d.titel}](${d.slug}.html): ${d.tagline}`).join('\n')}`, suggesties: ['web', 'ai', 'data', 'auto'] },
    prijs: { tekst: vraag(0), knoppen: [FORM, BOEK], suggesties: ['duur', 'werkwijze'] },
    duur: { tekst: vraag(1), knoppen: [FORM], suggesties: ['prijs', 'werkwijze'] },
    buitenland: { tekst: vraag(2), knoppen: [BOEK], suggesties: ['diensten', 'contact'] },
    teksten: { tekst: vraag(3), suggesties: ['werkwijze', 'prijs'] },
    naFormulier: { tekst: vraag(4), knoppen: [FORM], suggesties: ['duur', 'contact'] },
    werkwijze: { tekst: `${Z.werkwijze}\n${I.werkwijze.map((s, i) => `${i + 1}. **${s.t}**: ${s.d}`).join('\n')}`, knoppen: [{ t: T.zoWerkenWe, href: 'process.html' }], suggesties: ['prijs', 'duur'] },
    projecten: { tekst: `${Z.projecten}\n${P.map(p => `• **${p.titel}** (${p.soort}): ${p.kort}`).join('\n')}`, knoppen: [{ t: T.bekijkProjecten, href: 'projects.html' }], suggesties: ['ai', 'web'] },
    contact: { tekst: `${Z.contact}\n• ${Z.formulier}: [contact.html](contact.html)\n• WhatsApp / ${Z.bel.toLowerCase()}: ${SITE.telefoonTekst}\n• ${Z.gesprek}: [book.html](book.html)`, knoppen: [FORM, WAK, BOEK] },
    gesprek: { tekst: Z.gesprekTekst, knoppen: [BOEK], suggesties: ['contact'] },
    starten: { tekst: Z.starten, knoppen: [FORM, BOEK] },
    groet: { tekst: Z.groet, suggesties: ['diensten', 'prijs', 'werkwijze', 'projecten'] },
    bedankt: { tekst: Z.bedankt, suggesties: ['diensten', 'contact'] },
    wie: { tekst: Z.wie, knoppen: [FORM, WAK] },
    weetNiet: { tekst: Z.weetNiet, knoppen: [FORM, WAK], suggesties: ['diensten', 'prijs', 'werkwijze', 'contact'] },
  };
  for (const d of D) {
    antwoorden[{ web: 'web', ai: 'ai', data: 'data', auto: 'auto' }[d.icoon]] = {
      tekst: `**${d.titel}**: ${d.tagline}\n${Z.dienstAanbod}\n${d.aanbod.map(a => `• ${a.t}`).join('\n')}`,
      knoppen: [{ t: Z.meerOver(d), href: `${d.slug}.html` }, offerte(d)],
      suggesties: ['prijs', 'projecten', 'werkwijze'],
    };
  }
  fs.writeFileSync(path.join(UIT, `assistent-${TAAL}.json`), JSON.stringify({ antwoorden, labels: I.ai.labels, wa: WA }));
}

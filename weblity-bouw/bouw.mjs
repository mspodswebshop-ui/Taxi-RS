// Weblity — bouwt alle HTML-pagina's van weblity/ uit herbruikbare stukken.
//
//   node weblity-bouw/bouw.mjs
//
// De uitvoer (weblity/*.html, sitemap.xml, robots.txt) staat mee in git, zodat
// Render de site zonder buildstap kan publiceren. Pas inhoud aan in inhoud.mjs,
// opmaak in weblity/styles.css en gedrag in weblity/main.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, ICOON, DIENSTEN, DIENST_KEUZES, BUDGETTEN, WERKWIJZE, VRAGEN, PROJECTEN, waLink } from './inhoud.mjs';

const UIT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'weblity');
const VERSIE = Date.now().toString(36); // ververst css/js in de cache na elke bouw

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icoon = (naam, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${ICOON[naam]}</svg>`;
const PIJL = '<span class="pijl" aria-hidden="true">→</span>';
const WA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8.5c-.3 1 .2 2.6 1.7 4.1s3.1 2 4.1 1.7l.7-1.4-1.8-1-.8.8c-.6-.2-1.9-1.5-2.1-2.1l.8-.8-1-1.8L9 8.5z" fill="currentColor"/></svg>';
const BEL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>';

// ---------- Gedeelde stukken ----------

function kopHtml({ titel, beschrijving, pad, jsonld = [] }) {
  const url = SITE.url + '/' + (pad === 'index.html' ? '' : pad);
  const org = {
    '@context': 'https://schema.org', '@type': 'ProfessionalService', name: SITE.naam, url: SITE.url + '/',
    logo: SITE.url + '/icon-192.png', image: SITE.url + '/og-image.png', slogan: SITE.slogan, description: SITE.intro,
    telephone: SITE.telefoon, areaServed: 'Worldwide', knowsLanguage: ['en', 'nl'],
    address: { '@type': 'PostalAddress', addressCountry: 'BE' },
    hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Services', itemListElement: DIENSTEN.map(d => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: d.titel, url: `${SITE.url}/${d.slug}.html` } })) },
  };
  const ld = [org, ...jsonld].map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en" class="geen-js">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(titel)}</title>
<meta name="description" content="${esc(beschrijving)}">
<meta name="theme-color" content="#08080b">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.naam}">
<meta property="og:locale" content="en_GB">
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(beschrijving)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE.url}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400..700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styles.css?v=${VERSIE}">
${ld}
</head>
<body>
<a class="overslaan" href="#inhoud">Skip to content</a>
<div class="korrel" aria-hidden="true"></div>
<div class="voortgang" aria-hidden="true"></div>
`;
}

function menuHtml(actief) {
  const huidig = naam => (actief === naam ? ' aria-current="page"' : '');
  const dienstActief = actief === 'services' || DIENSTEN.some(d => d.slug === actief);
  return `
<header class="kop">
  <div class="wrap kop__in">
    <a class="logo" href="index.html" aria-label="Weblity, home">Web<em>lity</em></a>
    <nav class="menu" id="menu" aria-label="Main menu">
      <div class="menu__groep">
        <a href="services.html" style="--n:0"${dienstActief ? ' aria-current="page"' : ''}>Services</a>
        <button class="menu__open" type="button" aria-expanded="false" aria-controls="submenu" aria-label="Show services"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
        <div class="submenu" id="submenu">
          ${DIENSTEN.map(d => `<a href="${d.slug}.html"${huidig(d.slug)}><span class="submenu__icoon">${icoon(d.icoon)}</span><span><b>${d.titel}</b><small>${esc(d.tagline)}</small></span></a>`).join('\n          ')}
        </div>
      </div>
      <a href="projects.html" style="--n:1"${huidig('projects')}>Projects</a><a href="process.html" style="--n:2"${huidig('process')}>Process</a><a href="contact.html" style="--n:3"${huidig('contact')}>Contact</a>
      <a class="knop knop--goud" href="contact.html">Start a Project</a>
    </nav>
    <button class="menuknop" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><span></span><span></span></button>
  </div>
</header>
`;
}

function voetHtml(scripts = []) {
  return `
<footer class="voet">
  <div class="wrap">
    <div class="voet__in">
      <div class="voet__merk">
        <a class="logo" href="index.html">Web<em>lity</em></a>
        <p class="voet__slogan">${SITE.slogan}</p>
        <p>${esc(SITE.intro)}</p>
      </div>
      <div>
        <h2 class="voet__kop">Services</h2>
        <ul>${DIENSTEN.map(d => `<li><a href="${d.slug}.html">${d.titel}</a></li>`).join('')}</ul>
      </div>
      <div>
        <h2 class="voet__kop">Company</h2>
        <ul><li><a href="projects.html">Projects</a></li><li><a href="process.html">Process</a></li><li><a href="contact.html">Start a project</a></li><li><a href="book.html">Book a call</a></li></ul>
      </div>
      <div>
        <h2 class="voet__kop">Contact</h2>
        <ul>
          <li><a href="tel:${SITE.telefoon}">${SITE.telefoonTekst}</a></li>
          <li><a href="${waLink()}" target="_blank" rel="noopener">WhatsApp</a></li>
          <li><a href="contact.html">Project inquiry</a></li>
        </ul>
      </div>
    </div>
    <div class="voet__onder"><span>© <span id="jaar">2026</span> Weblity. All rights reserved.</span><span>Based in Belgium · Working worldwide</span></div>
  </div>
</footer>

<a class="wa-zweef" href="${waLink()}" target="_blank" rel="noopener" aria-label="Message us on WhatsApp">${WA_SVG}</a>

<script src="main.js?v=${VERSIE}" defer></script>
${scripts.map(s => `<script src="${s}?v=${VERSIE}" defer></script>`).join('\n')}
</body>
</html>
`;
}

function pagina({ pad, titel, beschrijving, actief, inhoud, scripts, jsonld }) {
  const html = kopHtml({ titel, beschrijving, pad, jsonld }) + menuHtml(actief) + `\n<main id="inhoud">\n${inhoud}\n</main>\n` + voetHtml(scripts);
  fs.writeFileSync(path.join(UIT, pad), html);
  gebouwd.push(pad);
}
const gebouwd = [];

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

const oproep = ({ kicker = 'Start a project', h2, tekst = 'Tell us about your project and receive a clear proposal. No obligations.', knop = 'Start a Project', href = 'contact.html' } = {}) => `
  <section class="oproep">
    <div class="wrap">
      <div class="kicker" data-reveal>${kicker}</div>
      <h2 data-reveal>${h2}</h2>
      <p data-reveal>${tekst}</p>
      <div class="knoppen" data-reveal>
        <a class="knop knop--goud knop--groot" href="${href}">${knop} ${PIJL}</a>
        <a class="knop knop--groot" href="book.html">Book a free call</a>
      </div>
    </div>
  </section>`;

const dienstKaart = d => `<a class="kaart kaart--dienst" href="${d.slug}.html" data-reveal>
          <div class="kaart__top"><div class="kaart__icoon">${icoon(d.icoon)}</div><span class="kaart__nr">${d.nr}</span></div>
          <h3>${d.titel}</h3>
          <p>${esc(d.kaart)}</p>
          <ul class="kaart__lijst">${d.aanbod.map(a => `<li>${esc(a.t)}</li>`).join('')}</ul>
          <span class="link">Explore ${esc(d.kort)} ${PIJL}</span>
        </a>`;

const werkwijzeKaarten = () => `<ol class="kaarten kaarten--stappen">
        ${WERKWIJZE.map((s, i) => `<li class="kaart" data-reveal><span class="kaart__nr">0${i + 1}</span><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p></li>`).join('')}
      </ol>`;

// De geanimeerde schermen van de uitgelichte projecten (home).
const SCHERM_PAY = `<div class="scherm-wrap gloed" aria-hidden="true">
          <div class="scherm pay">
            <div class="scherm__balk"><i></i><i></i><i></i><span>paylity / dashboard</span></div>
            <div class="scherm__in">
              <aside><strong>Paylity</strong><span class="aan">Overview</span><span>Payments</span><span>Payment links</span><span>Customers</span><span>Invoices</span><span>Analytics</span></aside>
              <main>
                <header><b>Overview</b><span class="badge">TEST MODE</span></header>
                <div class="tegels">
                  <div class="tegel"><small>Revenue today</small><b data-tel="1284.5" data-soort="euro">€0.00</b></div>
                  <div class="tegel"><small>Successful</small><b data-tel="37">0</b></div>
                  <div class="tegel"><small>Success rate</small><b data-tel="96" data-soort="procent">0%</b></div>
                </div>
                <div class="grafiek"><i style="--h:38%;--n:0"></i><i style="--h:55%;--n:1"></i><i style="--h:44%;--n:2"></i><i style="--h:70%;--n:3"></i><i style="--h:62%;--n:4"></i><i style="--h:84%;--n:5"></i><i style="--h:100%;--n:6"></i></div>
                <div class="regels">
                  <div style="--n:0"><b>Order #1042</b><span>Bancontact</span><span class="pil">paid</span></div>
                  <div style="--n:1"><b>Payment link · Workshop</b><span>Card</span><span class="pil pil--wacht">pending</span></div>
                </div>
              </main>
            </div>
          </div>
        </div>`;
const SCHERM_AI = `<div class="scherm-wrap gloed" style="--gloed:rgba(196,95,60,.24)" aria-hidden="true">
          <div class="scherm ai">
            <div class="scherm__balk"><i></i><i></i><i></i><span>mijn ai</span></div>
            <div class="scherm__in">
              <aside><strong>Mijn AI</strong><span class="aan">Welcome email</span><span>Summer campaign ideas</span><span>Review a quote</span><span>Plan next week</span></aside>
              <main>
                <span class="chip">Claude API · streaming</span>
                <div class="ik">Write a short welcome email for new customers.</div>
                <div class="bot" data-typ="Hello and welcome!\\n\\nThank you for choosing us. From today on we are here for you: if you have a question, you will get a quick answer from a real person.\\n\\nSee you soon,\\nThe team"></div>
                <div class="invoer"><span>Ask a question…</span><b>↑</b></div>
              </main>
            </div>
          </div>
        </div>`;

const labels = lijst => `<ul class="labels">${lijst.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
const beeld = (b, laden = 'lazy') => `<picture><source media="(max-width: 700px)" srcset="${b.src}-800.webp"><img src="${b.src}.webp" width="${b.w}" height="${b.h}" alt="${esc(b.alt)}" loading="${laden}" decoding="async"></picture>`;

// ---------- Home ----------
const p0 = PROJECTEN[0], p1 = PROJECTEN[1];
pagina({
  pad: 'index.html', actief: 'home',
  titel: 'Weblity — Web Development, AI, Data Analytics & Automation',
  beschrijving: `${SITE.slogan} ${SITE.intro}`,
  inhoud: `
  <section class="held">
    <canvas aria-hidden="true"></canvas>
    <div class="wrap held__in">
      <div class="kicker">International digital solutions agency</div>
      <h1 aria-label="${SITE.slogan}"><span class="w"><span style="--i:0">Build.</span></span> <span class="w"><em><span style="--i:1">Automate.</span></em></span> <span class="w"><span style="--i:2">Analyze.</span></span></h1>
      <p class="intro">${esc(SITE.intro)}</p>
      <div class="knoppen">
        <a class="knop knop--goud knop--groot" href="services.html">Explore Services ${PIJL}</a>
        <a class="knop knop--groot" href="contact.html">Start a Project</a>
      </div>
    </div>
    <div class="band" aria-hidden="true">
      <div class="band__rij">${[0, 1].map(() => ['Web Development', 'AI Solutions', 'Data Analytics', 'Business Automation', 'E-commerce', 'Dashboards', 'Chatbots', 'API Integrations'].map(t => `<span>${t}</span>`).join('')).join('')}</div>
    </div>
  </section>

  <section class="sectie">
    <div class="wrap">
      ${sectieKop('Services', 'Four disciplines, <em>one partner.</em>', 'From your website to the data and processes behind it: we design, build and connect the digital tools your business runs on.')}
      <div class="kaarten kaarten--4">
        ${DIENSTEN.map(dienstKaart).join('')}
      </div>
    </div>
  </section>

  <section class="sectie">
    <div class="wrap">
      ${sectieKop('Featured projects', 'Built, <em>not promised.</em>')}
      <div class="duo">
        <div class="duo__tekst">
          <div class="kicker" data-reveal>${p0.soort}</div>
          <h2 data-reveal>Pay<em style="color:${p0.kleur}">lity</em></h2>
          <p class="lead" data-reveal>${esc(p0.lead)}</p>
          <p data-reveal>Payment links, a checkout with Bancontact and card, a dashboard and an API for online stores.</p>
          <div data-reveal>${labels(p0.categorieen)}</div>
          <a class="link" href="projects.html#paylity" data-reveal>View the project ${PIJL}</a>
        </div>
        ${SCHERM_PAY}
      </div>
      <div class="duo duo--om">
        <div class="duo__tekst">
          <div class="kicker" data-reveal>${p1.soort}</div>
          <h2 data-reveal>Mijn <em style="color:${p1.kleur}">AI</em></h2>
          <p class="lead" data-reveal>${esc(p1.lead)}</p>
          <p data-reveal>A complete chat app on the Claude API, with live streaming answers, multiple conversations and subscriptions.</p>
          <div data-reveal>${labels(p1.categorieen)}</div>
          <a class="link" href="projects.html#mijn-ai" data-reveal>View the project ${PIJL}</a>
        </div>
        ${SCHERM_AI}
      </div>
    </div>
  </section>

  <section class="sectie">
    <div class="wrap">
      ${sectieKop('Our process', 'Four steps, <em>no surprises.</em>', 'A clear process from the first call to launch, so you always know where your project stands.')}
      ${werkwijzeKaarten()}
      <p class="na-kaarten" data-reveal><a class="link" href="process.html">How we work ${PIJL}</a></p>
    </div>
  </section>
${oproep({ h2: 'Have a project<br>in <em>mind?</em>' })}`,
});

// ---------- Diensten: overzicht ----------
pagina({
  pad: 'services.html', actief: 'services',
  titel: 'Services — Web Development, AI, Data Analytics & Automation | Weblity',
  beschrijving: 'Web development, AI solutions, data analytics and business automation. Explore what Weblity can build for your business.',
  inhoud: `${paginakop({ kicker: 'Services', h1: 'What we <em>build.</em>', intro: 'Four disciplines that work best together. Not sure what you need yet? We figure it out together in a free call.' })}

  <section class="sectie sectie--krap">
    <div class="wrap">
      ${DIENSTEN.map((d, i) => `<div class="duo${i % 2 ? ' duo--om' : ''}" id="${d.slug}">
        <div class="duo__tekst">
          <div class="kicker" data-reveal>Service ${d.nr}</div>
          <h2 data-reveal>${d.titel}</h2>
          <p class="lead" data-reveal>${esc(d.tagline)}</p>
          <ul class="vinkjes" data-reveal>${d.aanbod.map(a => `<li>${esc(a.t)}</li>`).join('')}</ul>
          <div class="knoppen" data-reveal><a class="knop knop--goud" href="${d.slug}.html">Explore ${d.titel} ${PIJL}</a></div>
        </div>
        <div class="dienstbeeld" data-reveal aria-hidden="true"><span>${d.nr}</span>${icoon(d.icoon)}</div>
      </div>`).join('\n      ')}
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop('Always included', 'What you get <em>on every project.</em>')}
      <div class="kaarten kaarten--4">
        <div class="kaart" data-reveal><h3>Works on every screen</h3><p>Designed mobile-first and tested on phones, tablets and desktops.</p></div>
        <div class="kaart" data-reveal><h3>Fast</h3><p>Lightweight code without unnecessary dependencies, so pages and tools load quickly.</p></div>
        <div class="kaart" data-reveal><h3>Accessible and secure</h3><p>Readable contrast, keyboard support, and keys and data kept safely on the server.</p></div>
        <div class="kaart" data-reveal><h3>Clear agreements</h3><p>You know upfront what you get and what it costs. It is all in the quotation.</p></div>
      </div>
    </div>
  </section>
${oproep({ h2: 'Not sure what<br>you <em>need?</em>', tekst: 'Describe your challenge and we will suggest the right approach. No obligations.' })}`,
});

// ---------- Diensten: een pagina per dienst ----------
for (const d of DIENSTEN) {
  const anderen = DIENSTEN.filter(x => x !== d);
  pagina({
    pad: `${d.slug}.html`, actief: d.slug,
    titel: `${d.titel} — ${d.aanbod.slice(0, 3).map(a => a.t).join(', ')} | Weblity`,
    beschrijving: d.seo,
    jsonld: [
      { '@context': 'https://schema.org', '@type': 'Service', name: d.titel, serviceType: d.titel, description: d.seo, url: `${SITE.url}/${d.slug}.html`, areaServed: 'Worldwide', provider: { '@type': 'ProfessionalService', name: SITE.naam, url: SITE.url + '/' } },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
        { '@type': 'ListItem', position: 2, name: 'Services', item: SITE.url + '/services.html' },
        { '@type': 'ListItem', position: 3, name: d.titel, item: `${SITE.url}/${d.slug}.html` }] },
    ],
    inhoud: `${paginakop({
      kicker: `<a href="services.html">Services</a> <span aria-hidden="true">/</span> ${d.nr}`,
      h1: d.titel.replace(/ (\S+)$/, ' <em>$1</em>'),
      intro: esc(d.tagline),
      extra: `<div class="knoppen paginakop__knoppen" style="--i:3"><a class="knop knop--goud knop--groot" href="contact.html?service=${encodeURIComponent(d.titel)}">Request a quotation ${PIJL}</a><a class="knop knop--groot" href="#offer">What we offer</a></div>`,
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
      ${sectieKop('What we offer', `${esc(d.titel)} <em>services.</em>`)}
      <div class="kaarten kaarten--aanbod">
        ${d.aanbod.map((a, i) => `<div class="kaart" data-reveal><span class="kaart__nr">0${i + 1}</span><h3>${esc(a.t)}</h3><p>${esc(a.d)}</p></div>`).join('')}
      </div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap duo duo--lijst">
      <div class="duo__tekst">
        <div class="kicker" data-reveal>Business benefits</div>
        <h2 data-reveal>Why it <em>pays off.</em></h2>
        <p data-reveal>What ${esc(d.titel.toLowerCase())} brings to your business, beyond the technology itself.</p>
      </div>
      <ul class="voordelen">
        ${d.voordelen.map(v => `<li data-reveal><h3>${esc(v.t)}</h3><p>${esc(v.d)}</p></li>`).join('')}
      </ul>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop('Example use cases', 'Where it <em>fits.</em>', 'Typical situations where this service makes a difference. These are illustrative examples, not client cases.')}
      <div class="kaarten">
        ${d.gevallen.map(g => `<div class="kaart kaart--geval" data-reveal><h3>${esc(g.t)}</h3><p>${esc(g.d)}</p></div>`).join('')}
      </div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      <div class="offerte" data-reveal>
        <div>
          <div class="kicker">Quotation</div>
          <h2>Get a quote for <em>${esc(d.titel.toLowerCase())}.</em></h2>
          <p>Tell us about your project in a few sentences. You receive a clear proposal with scope, timeline and price.</p>
        </div>
        <div class="knoppen">
          <a class="knop knop--goud knop--groot" href="contact.html?service=${encodeURIComponent(d.titel)}">Request a quotation ${PIJL}</a>
          <a class="knop knop--groot" href="book.html?service=${encodeURIComponent(d.titel)}">Book a free call</a>
        </div>
      </div>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop('More services', 'Works well <em>together.</em>')}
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
  titel: 'Projects — Paylity and Mijn AI | Weblity',
  beschrijving: 'Projects built by Weblity: Paylity, a payment platform for online stores, and Mijn AI, a chat application on the Claude API.',
  inhoud: `${paginakop({ kicker: 'Projects', h1: 'Built, <em>not promised.</em>', intro: 'Products we designed and built ourselves. Real software, real screenshots.' })}

  <section class="sectie sectie--krap">
    <div class="wrap">
      <div class="filter" role="group" aria-label="Filter projects by category" data-reveal>
        <button type="button" aria-pressed="true" data-cat="">All</button>
        ${DIENSTEN.map(d => `<button type="button" aria-pressed="false" data-cat="${d.titel}">${d.titel}</button>`).join('')}
      </div>
      <p class="filter__leeg" id="filterLeeg" role="status" hidden>No projects in this category yet. <a class="link" href="contact.html">Be the first ${PIJL}</a></p>
      ${PROJECTEN.map((p, i) => `<article class="project" id="${p.id}" data-cat="${p.categorieen.join('|')}">
        <div class="project__kop">
          <div class="kicker" data-reveal>Project 0${i + 1} · ${esc(p.soort)}</div>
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
            <div><dt>Category</dt><dd>${labels(p.categorieen)}</dd></div>
            <div><dt>Type</dt><dd>${esc(p.soort)}</dd></div>
            <div><dt>Technologies</dt><dd>${labels(p.tech)}</dd></div>
            <div><dt>Status</dt><dd>${esc(p.status)}</dd></div>
          </dl>
        </div>
      </article>`).join('\n      ')}
      <p class="kleingedrukt" data-reveal>Screenshots show the actual applications running with demo data. The interfaces of these products are in Dutch.</p>
    </div>
  </section>
${oproep({ kicker: 'Your project', h2: 'Your project<br><em>next?</em>' })}`,
  scripts: ['projects.js'],
});

// ---------- Werkwijze ----------
pagina({
  pad: 'process.html', actief: 'process',
  titel: 'Our Process — From First Call to Launch | Weblity',
  beschrijving: 'From the first call to launch and support: how Weblity works, in four clear steps. Plus answers to frequently asked questions.',
  jsonld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: VRAGEN.map(q => ({ '@type': 'Question', name: q.v, acceptedAnswer: { '@type': 'Answer', text: q.a } })) }],
  inhoud: `${paginakop({ kicker: 'Process', h1: 'From idea to <em>launch.</em>', intro: 'Four steps. At every moment you know where your project stands and what comes next.' })}

  <section class="sectie sectie--krap">
    <div class="wrap">
      <ol class="stappen">
        ${WERKWIJZE.map((s, i) => `<li class="stap" data-reveal style="--d:0"><div class="stap__nr">0${i + 1}</div><div><h2 class="stap__titel">${esc(s.t)}</h2><p>${esc(s.d)}</p></div></li>`).join('')}
      </ol>
    </div>
  </section>

  <section class="sectie sectie--zonder-top">
    <div class="wrap">
      ${sectieKop('FAQ', 'Good to <em>know.</em>')}
      <div class="vragen">
        ${VRAGEN.map(q => `<details data-reveal><summary>${esc(q.v)}</summary><p>${esc(q.a)}</p></details>`).join('')}
      </div>
    </div>
  </section>
${oproep({ h2: 'Shall we<br><em>begin?</em>' })}`,
});

// ---------- Contact: projectaanvraag ----------
const opties = (lijst, leeg) => `<option value="">${leeg}</option>` + lijst.map(o => `<option>${esc(o)}</option>`).join('');
pagina({
  pad: 'contact.html', actief: 'contact',
  titel: 'Start a Project — Request a Quotation | Weblity',
  beschrijving: 'Tell Weblity about your project in web development, AI, data analytics or business automation and receive a clear proposal.',
  inhoud: `${paginakop({ kicker: 'Start a project', h1: 'Let\u2019s build <em>something.</em>', intro: 'Tell us about your project. We review every request personally and reply by email, usually within two working days.' })}

  <div class="wrap contact">
    <form class="aanvraag" id="aanvraag" novalidate>
      <div class="velden">
        <div class="veld"><label for="naam">Name</label><input id="naam" name="naam" autocomplete="name" required minlength="2" maxlength="80"></div>
        <div class="veld"><label for="email">Business email</label><input id="email" name="email" type="email" autocomplete="email" required maxlength="120" placeholder="you@company.com"></div>
        <div class="veld"><label for="bedrijf">Company</label><input id="bedrijf" name="bedrijf" autocomplete="organization" required maxlength="120"></div>
        <div class="veld"><label for="land">Country</label><input id="land" name="land" autocomplete="country-name" required maxlength="60" list="landen"><datalist id="landen">${['Belgium', 'Netherlands', 'Luxembourg', 'France', 'Germany', 'United Kingdom', 'Ireland', 'Spain', 'Italy', 'Switzerland', 'Morocco', 'United Arab Emirates', 'United States', 'Canada'].map(l => `<option value="${l}">`).join('')}</datalist></div>
        <div class="veld"><label for="dienst">Service required</label><select id="dienst" name="dienst" required>${opties(DIENST_KEUZES, 'Choose a service')}</select></div>
        <div class="veld"><label for="budget">Project budget</label><select id="budget" name="budget" required>${opties(BUDGETTEN, 'Choose a range')}</select></div>
        <div class="veld veld--breed"><label for="beschrijving">Project description</label><textarea id="beschrijving" name="beschrijving" required minlength="20" maxlength="4000" placeholder="What would you like to build or improve? Who is it for, and is there a deadline?"></textarea><small class="teller" id="teller" aria-live="polite"></small></div>
        <div class="val" aria-hidden="true"><label for="website">Leave this field empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
      </div>
      <p class="kleingedrukt">We only use your details to respond to this request and never share them with third parties. Ask us at any time to delete them.</p>
      <div class="aanvraag__onder">
        <button class="knop knop--goud knop--groot" id="verstuur" type="submit">Send project request ${PIJL}</button>
        <p class="status" id="status" role="status" aria-live="polite"></p>
      </div>
      <p class="fout" id="fout" role="alert"></p>
    </form>

    <aside class="contact__zij" aria-label="Other ways to reach us">
      <div class="paneel">
        <h2>What happens next?</h2>
        <ol class="mini-stappen">
          <li><b>We review your request</b><span>Personally, not by a bot.</span></li>
          <li><b>We reply by email</b><span>With questions or a proposal for a first call.</span></li>
          <li><b>You receive a quotation</b><span>Clear scope, timeline and price.</span></li>
        </ol>
      </div>
      <div class="paneel">
        <h2>Prefer to talk?</h2>
        <p>Pick a time for a free video or phone call, or message us directly.</p>
        <div class="knoppen knoppen--stapel">
          <a class="knop" href="book.html">Book a free call ${PIJL}</a>
          <a class="knop knop--wa" id="waKnop" href="${waLink()}" target="_blank" rel="noopener">${WA_SVG} WhatsApp</a>
          <a class="knop" href="tel:${SITE.telefoon}">${BEL_SVG} ${SITE.telefoonTekst}</a>
        </div>
      </div>
    </aside>

    <section class="gelukt" id="gelukt" hidden tabindex="-1">
      <svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46"/><path d="M30 49l12 12 24-26"/></svg>
      <h2>Thank you, <em id="geluktNaam"></em>.</h2>
      <p>Your project request has been received <span id="geluktRef"></span>. We will reply to <b id="geluktMail"></b>.</p>
      <div class="knoppen" style="justify-content:center">
        <a class="knop knop--goud" href="projects.html">View our projects</a>
        <a class="knop" href="index.html">Back to home</a>
      </div>
    </section>
  </div>`,
  scripts: ['contact.js'],
});

// ---------- Boeken: gratis gesprek ----------
pagina({
  pad: 'book.html', actief: 'book',
  titel: 'Book a Free Call | Weblity',
  beschrijving: 'Choose a day and time for a free introductory call with Weblity about your website, AI, data or automation project.',
  inhoud: `${paginakop({ kicker: 'Free introductory call', h1: 'Book a <em>call.</em>', intro: `Choose what you would like to discuss and when it suits you. Times are shown in Belgian time (CET). Prefer to write? Use the <a href="contact.html">project form</a>.` })}

  <div class="wrap">
    <form class="boek" id="boek" novalidate>
      <div>
        <p class="laden" id="agendaStatus" role="status">Loading calendar…</p>
        <div id="stappen" hidden>
          <section class="boek__stap">
            <h2><i>1</i> What is it about?</h2>
            <div class="keuzes" id="diensten" role="group" aria-label="Service"></div>
          </section>
          <section class="boek__stap">
            <h2><i>2</i> Which day?</h2>
            <div class="dagen" id="dagen" role="group" aria-label="Day"></div>
          </section>
          <section class="boek__stap">
            <h2><i>3</i> What time? <small class="tijdzone">Belgian time</small></h2>
            <p class="hint" id="urenHint">Choose a day first.</p>
            <div class="keuzes" id="uren" role="group" aria-label="Time"></div>
          </section>
        </div>
        <section class="boek__stap">
          <h2><i>4</i> Your details</h2>
          <div class="velden">
            <div class="veld"><label for="naam">Name</label><input id="naam" name="naam" autocomplete="name" required minlength="2" maxlength="80"></div>
            <div class="veld"><label for="telefoon">Phone or WhatsApp</label><input id="telefoon" name="telefoon" type="tel" autocomplete="tel" inputmode="tel" required maxlength="30" placeholder="+32 470 12 34 56"></div>
            <div class="veld veld--breed"><label for="email">Email <span>(optional)</span></label><input id="email" name="email" type="email" autocomplete="email" maxlength="120"></div>
            <div class="veld veld--breed"><label for="bericht">Briefly describe what you are looking for <span>(optional)</span></label><textarea id="bericht" name="bericht" maxlength="1500"></textarea></div>
            <div class="val" aria-hidden="true"><label for="website">Leave this field empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
          </div>
          <p class="kleingedrukt">We only use your details to arrange this call and never share them. Want us to delete them? Just let us know.</p>
        </section>
      </div>

      <aside class="overzicht" aria-label="Your booking">
        <h3>Your booking</h3>
        <dl>
          <div><dt>Topic</dt><dd id="ovDienst" class="leeg">not chosen</dd></div>
          <div><dt>Day</dt><dd id="ovDag" class="leeg">not chosen</dd></div>
          <div><dt>Time</dt><dd id="ovUur" class="leeg">not chosen</dd></div>
          <div><dt>Price</dt><dd>Free</dd></div>
        </dl>
        <button class="knop knop--goud" id="verstuur" type="submit" disabled>Confirm my booking</button>
        <p class="fout" id="fout" role="alert" style="margin:0"></p>
        <div class="of">or</div>
        <a class="knop knop--wa" id="whatsapp" href="${waLink()}" target="_blank" rel="noopener">${WA_SVG} Book via WhatsApp</a>
        <a class="knop" href="tel:${SITE.telefoon}">${BEL_SVG} Call ${SITE.telefoonTekst}</a>
      </aside>
    </form>

    <section class="gelukt" id="gelukt" hidden tabindex="-1">
      <svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46"/><path d="M30 49l12 12 24-26"/></svg>
      <h2>Booked, <em id="geluktNaam"></em>!</h2>
      <p>Your call is scheduled for <b id="geluktTekst"></b> (Belgian time). We will confirm the appointment by WhatsApp or phone.</p>
      <div class="knoppen" style="justify-content:center">
        <a class="knop knop--goud" href="index.html">Back to the site</a>
        <a class="knop knop--wa" href="${waLink()}" target="_blank" rel="noopener">${WA_SVG} Another question?</a>
      </div>
    </section>
  </div>`,
  scripts: ['boeken.js'],
});

// ---------- 404 ----------
pagina({
  pad: '404.html', actief: '',
  titel: 'Page not found | Weblity',
  beschrijving: 'This page does not exist (anymore).',
  inhoud: `${paginakop({ kicker: 'Error 404', h1: 'Page not <em>found.</em>', intro: 'This page does not exist, or it has moved.', extra: '<div class="knoppen paginakop__knoppen" style="--i:3"><a class="knop knop--goud knop--groot" href="index.html">Back to home</a><a class="knop knop--groot" href="services.html">Explore services</a></div>' })}`,
});
// Een 404 hoort niet in zoekmachines.
fs.writeFileSync(path.join(UIT, '404.html'), fs.readFileSync(path.join(UIT, '404.html'), 'utf8').replace('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<meta name="theme-color"').replace(/<link rel="canonical"[^>]*>\n/, ''));
gebouwd.pop();

// ---------- Oude Nederlandse adressen: doorsturen ----------
// Links op Instagram en in berichten blijven zo werken (ook met ?ref=...).
const DOORSTUREN = {
  'boeken.html': { naar: 'book.html' },
  'projecten.html': { naar: 'projects.html' },
  'werkwijze.html': { naar: 'process.html' },
  'diensten.html': { naar: 'services.html', ankers: { web: 'web-development.html', shop: 'web-development.html', app: 'web-development.html', ai: 'ai-solutions.html' } },
};
for (const [oud, { naar, ankers = {} }] of Object.entries(DOORSTUREN)) {
  fs.writeFileSync(path.join(UIT, oud), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="robots" content="noindex">
<title>Weblity</title>
<link rel="canonical" href="${SITE.url}/${naar}">
<script>(function(){var a=${JSON.stringify(ankers)},h=location.hash.slice(1);location.replace((a[h]||${JSON.stringify(naar)})+location.search+(a[h]?'':location.hash));})();</script>
<meta http-equiv="refresh" content="0; url=${naar}">
</head>
<body style="background:#08080b;color:#f2ede4;font-family:system-ui,sans-serif"><p>This page has moved: <a href="${naar}" style="color:#e8b45a">${naar}</a></p></body>
</html>
`);
}

// ---------- Sitemap en robots ----------
const vandaag = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(UIT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${gebouwd.map(p => `  <url><loc>${SITE.url}/${p === 'index.html' ? '' : p}</loc><lastmod>${vandaag}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(UIT, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /instagram/
Disallow: /reclame/

Sitemap: ${SITE.url}/sitemap.xml
`);

console.log('Gebouwd:', gebouwd.join(', '));

// Digital Direct-boekingen: de API voor de website en het beheerscherm.
//
// Twee soorten bezoekers:
//   - de website (weblity.onrender.com) vraagt de vrije uren op en stuurt
//     boekingen in. Dat mag zonder inloggen, maar alleen vanaf dat adres.
//   - jij, in het beheerscherm op dit adres. Daarvoor moet je inloggen.
//
// Instellingen staan in omgevingsvariabelen, zie README.md.

import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import * as webpush from 'web-push';
import { maakDb, maakTabellen } from './lib/db.js';
import { registreerV2, boekingAlsLead } from './lib/v2.js';
import { registreerNfc } from './lib/nfc.js';
import { registreerNfcTags } from './lib/nfc-tags.js';
import { laadConfig } from './lib/config.js';
import { stuurMail, stuurKlantMail } from './lib/mail.js';
import { boekingBevestiging } from './lib/mailsjabloon.js';
import { emailProbleem } from './lib/emailcheck.js';

const {
  DATABASE_URL,
  ADMIN_PASSWORD = '',
  SESSION_SECRET = '',
  VAPID_PUBLIC_KEY = '',
  VAPID_PRIVATE_KEY = '',
  PUBLIC_ORIGINS = 'https://digitaldirect.be,https://www.digitaldirect.be,https://digitaldirect.onrender.com,https://weblity.onrender.com,https://reviewkaart.onrender.com',
  SITE_URL = '',
  RENDER_EXTERNAL_URL = '',
  NODE_ENV = 'development',
  PORT = 4200,
} = process.env;

const PRODUCTIE = NODE_ENV === 'production';

// ---------- Wanneer kan er geboekt worden? ----------
// Pas dit blok aan als je andere uren wilt.
// Per weekdag de blokken waarin je gesprekken aanneemt: [van, tot]. Elk gesprek
// duurt een uur, dus "16 tot 18" geeft de uren 16:00 en 17:00. 24 = middernacht.
const OPENINGSUREN = {
  1: [[16, 18], [20, 22]],   // maandag
  2: [[16, 22]],             // dinsdag
  3: [[13, 18], [20, 22]],   // woensdag
  4: [[16, 22]],             // donderdag
  5: [[16, 18], [20, 24]],   // vrijdag
  6: [[7, 24]],              // zaterdag
  0: [[7, 22]],              // zondag
};

/** De beginuren van een weekdag, bv. ['16:00', '17:00', '20:00', '21:00']. */
function urenVan(dag) {
  const uren = [];
  for (const [van, tot] of OPENINGSUREN[dag] || []) {
    for (let u = van; u < tot; u++) uren.push(String(u).padStart(2, '0') + ':00');
  }
  return uren;
}
const DAGEN_VOORUIT = 14;                         // zoveel open dagen toont de website

// Dezelfde namen staan op de website (weblity-bouw/inhoud.mjs). De website is in
// het Engels, dus ook de diensten. Oude boekingen houden hun Nederlandse naam.
const DIENSTEN = ['Web Development', 'AI Solutions', 'Data Analytics', 'Business Automation', 'Something else'];
const STATUSSEN = ['nieuw', 'bevestigd', 'afgerond', 'geannuleerd'];

// ---------- Projectaanvragen (formulier op contact.html) ----------
const AANVRAAG_DIENSTEN = ['Web Development', 'AI Solutions', 'Data Analytics', 'Business Automation', 'Not sure yet'];
const BUDGETTEN = ['Under €2,500', '€2,500 – €5,000', '€5,000 – €10,000', '€10,000 – €25,000', 'Over €25,000', 'Not sure yet'];
const AANVRAAG_STATUSSEN = ['nieuw', 'beantwoord', 'gearchiveerd'];

if (!DATABASE_URL) {
  console.error('\nDATABASE_URL ontbreekt. Zet de verbindingsregel van je Postgres-database in de omgevingsvariabelen.\n');
  process.exit(1);
}
if (PRODUCTIE && (!ADMIN_PASSWORD || !SESSION_SECRET)) {
  console.error('\nADMIN_PASSWORD en SESSION_SECRET zijn verplicht.\n');
  process.exit(1);
}
const sessieSleutel = SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// ---------- Database (schema in lib/db.js) ----------
const db = maakDb(DATABASE_URL);

// ---------- Meldingen voor bezoekers, in hun eigen taal ----------
const TALEN = ['en', 'nl', 'fr'];
const taalVan = b => (TALEN.includes(b?.taal) ? b.taal : 'en');
const MELDINGEN = {
  teVeelBoek: { en: 'Too many requests. Please try again later or book via WhatsApp.', nl: 'Te veel aanvragen. Probeer het later opnieuw of boek via WhatsApp.', fr: 'Trop de demandes. Réessayez plus tard ou réservez via WhatsApp.' },
  teVeel: { en: 'Too many requests from your connection. Please try again later.', nl: 'Te veel aanvragen vanaf je verbinding. Probeer het later opnieuw.', fr: 'Trop de demandes depuis votre connexion. Réessayez plus tard.' },
  onderwerp: { en: 'Please choose what the call is about.', nl: 'Kies waarover het gesprek gaat.', fr: 'Choisissez le sujet de l’appel.' },
  uurWeg: { en: 'That time can no longer be booked. Please choose another time.', nl: 'Dat uur kan niet meer geboekt worden. Kies een ander uur.', fr: 'Ce créneau n’est plus disponible. Choisissez une autre heure.' },
  naam: { en: 'Please enter your name.', nl: 'Vul je naam in.', fr: 'Veuillez indiquer votre nom.' },
  telefoon: { en: 'Please enter a valid phone number.', nl: 'Vul een geldig telefoonnummer in.', fr: 'Veuillez indiquer un numéro de téléphone valide.' },
  emailRaar: { en: 'That email address does not look right.', nl: 'Dat e-mailadres lijkt niet te kloppen.', fr: 'Cette adresse e-mail ne semble pas correcte.' },
  netGeboekt: { en: 'Someone just booked that time. Please choose another time.', nl: 'Iemand heeft dat uur net geboekt. Kies een ander uur.', fr: 'Quelqu’un vient de réserver ce créneau. Choisissez une autre heure.' },
  email: { en: 'Please enter a valid email address.', nl: 'Vul een geldig e-mailadres in.', fr: 'Veuillez indiquer une adresse e-mail valide.' },
  bedrijf: { en: 'Please enter your company name.', nl: 'Vul de naam van je bedrijf in.', fr: 'Veuillez indiquer le nom de votre entreprise.' },
  land: { en: 'Please enter your country.', nl: 'Vul je land in.', fr: 'Veuillez indiquer votre pays.' },
  dienst: { en: 'Please choose a service.', nl: 'Kies een dienst.', fr: 'Veuillez choisir un service.' },
  budget: { en: 'Please choose a budget range.', nl: 'Kies een budget.', fr: 'Veuillez choisir une fourchette de budget.' },
  beschrijving: { en: 'Please describe your project in at least 20 characters.', nl: 'Beschrijf je project in minstens 20 tekens.', fr: 'Veuillez décrire votre projet en au moins 20 caractères.' },
  ongeldig: { en: 'Invalid request.', nl: 'Ongeldige aanvraag.', fr: 'Demande invalide.' },
  fout: { en: 'Something went wrong on our side. Please try again.', nl: 'Er ging bij ons iets mis. Probeer het opnieuw.', fr: 'Un problème est survenu de notre côté. Veuillez réessayer.' },
};

// ---------- Datum en tijd (altijd Belgische tijd) ----------
const klok = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false,
});
function nu() {
  const [datum, tijd] = klok.format(new Date()).split(' ');
  return { datum, tijd };
}
function plusDagen(datum, n) {
  const d = new Date(datum + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const weekdag = datum => new Date(datum + 'T12:00:00Z').getUTCDay();

/** De eerstvolgende open dagen, met per dag welke uren nog in de toekomst liggen. */
function openDagen() {
  const { datum: vandaag, tijd } = nu();
  const dagen = [];
  for (let i = 0; dagen.length < DAGEN_VOORUIT && i < 60; i++) {
    const datum = plusDagen(vandaag, i);
    const alle = urenVan(weekdag(datum));
    // Vandaag kan je alleen nog uren boeken die minstens een uur verder liggen.
    const uren = i === 0 ? alle.filter(u => u > plusUur(tijd)) : alle;
    if (uren.length) dagen.push({ datum, uren });
  }
  return dagen;
}
function plusUur(tijd) {
  const [u, m] = tijd.split(':').map(Number);
  return `${String(Math.min(u + 1, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// ---------- Kleine hulpjes ----------
const tekst = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B-\u001F]/g, '').trim().slice(0, max) : '');

/** Eenvoudige rem: hoogstens `max` pogingen per `venster` ms per sleutel. */
function rem(max, venster) {
  const teller = new Map();
  setInterval(() => {
    const t = Date.now();
    for (const [k, v] of teller) if (v.tot < t) teller.delete(k);
  }, 60_000).unref();
  return sleutel => {
    const t = Date.now();
    const v = teller.get(sleutel);
    if (!v || v.tot < t) { teller.set(sleutel, { n: 1, tot: t + venster }); return true; }
    return ++v.n <= max;
  };
}
const boekRem = rem(6, 60 * 60_000);    // 6 boekingen per uur per adres
const aanvraagRem = rem(5, 60 * 60_000); // 5 projectaanvragen per uur per adres

function gelijk(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// ---------- Inloggen ----------
const SESSIE_DAGEN = 30;
const teken = waarde => crypto.createHmac('sha256', sessieSleutel).update(waarde).digest('hex');
function maakSessie() {
  const tot = String(Date.now() + SESSIE_DAGEN * 86_400_000);
  return `${tot}.${teken(tot)}`;
}
function sessieGeldig(req) {
  const koekje = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('weblity_sessie='));
  if (!koekje) return false;
  const [tot, handtekening] = koekje.slice('weblity_sessie='.length).split('.');
  if (!tot || !handtekening || !/^\d+$/.test(tot)) return false;
  return gelijk(handtekening, teken(tot)) && Number(tot) > Date.now();
}
const koekje = (waarde, maxAge) =>
  `weblity_sessie=${waarde}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${PRODUCTIE ? '; Secure' : ''}`;

function alleenBeheerder(req, res, next) {
  if (!sessieGeldig(req)) return res.status(401).json({ fout: 'Niet ingelogd.' });
  // Wijzigingen moeten van het beheerscherm zelf komen, niet van een andere site.
  if (req.method !== 'GET') {
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ fout: 'Niet toegestaan.' });
  }
  next();
}

// ---------- Melding naar je toestellen (web push) ----------
// De melding gaat rechtstreeks naar de pushdienst van Apple, Google of Mozilla,
// die ze op je toestel aflevert. Er zit geen andere dienst tussen.
const PUSH_AAN = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
if (PUSH_AAN) webpush.setVapidDetails(PUBLIC_ORIGINS.split(',')[0].trim(), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

// Alleen de echte pushdiensten zijn toegestaan als bestemming.
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
function geldigAbonnement(a) {
  try {
    const u = new URL(a?.endpoint);
    return u.protocol === 'https:' && PUSH_HOSTS.test(u.hostname)
      && typeof a.keys?.p256dh === 'string' && typeof a.keys?.auth === 'string'
      && a.endpoint.length < 1000 && a.keys.p256dh.length < 200 && a.keys.auth.length < 100;
  } catch { return false; }
}

/** Stuurt de melding naar elk aangemeld toestel. Geeft terug hoeveel er aankwamen. */
async function stuurMelding(titel, bericht) {
  if (!PUSH_AAN) return 0;
  const { rows } = await db.query('SELECT endpoint, sleutels FROM push_abonnementen');
  const inhoud = JSON.stringify({ titel, bericht });
  const uitslag = await Promise.all(rows.map(async r => {
    try {
      await webpush.sendNotification({ endpoint: r.endpoint, keys: r.sleutels }, inhoud, { TTL: 86_400, urgency: 'high', timeout: 10_000 });
      return true;
    } catch (err) {
      // 404 of 410: dit toestel heeft de meldingen uitgezet of de app verwijderd.
      if (err.statusCode === 404 || err.statusCode === 410) {
        await db.query('DELETE FROM push_abonnementen WHERE endpoint = $1', [r.endpoint]).catch(() => {});
      } else {
        console.error('Melding mislukt:', err.statusCode || err.code || '', err.body || err.message);
      }
      return false;
    }
  }));
  return uitslag.filter(Boolean).length;
}

const datumTekst = datum => new Intl.DateTimeFormat('nl-BE', {
  weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
}).format(new Date(datum + 'T12:00:00Z'));

// ---------- De server ----------
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
// Bezoekers sturen kleine formulieren; het beheer mag grotere teksten sturen (blogartikels).
const jsonKlein = express.json({ limit: '20kb' }), jsonGroot = express.json({ limit: '300kb' });
app.use((req, res, next) => (req.path === '/api/stripe/webhook' ? express.raw({ type: '*/*', limit: '200kb' }) : req.path.startsWith('/api/beheer/') ? jsonGroot : jsonKlein)(req, res, next));

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'X-Robots-Tag': 'noindex, nofollow',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https:; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  });
  next();
});

// De website mag de openbare stukken aanroepen, andere sites niet.
// De reviewkaart-site (aparte Render-site) mag altijd bestellen en de prijs ophalen, ook als PUBLIC_ORIGINS op Render vastligt.
const toegestaan = [...new Set([...PUBLIC_ORIGINS.split(',').map(s => s.trim()).filter(Boolean), 'https://reviewkaart.onrender.com'])];
function openbaar(req, res, next) {
  const origin = req.headers.origin;
  const lokaal = !PRODUCTIE && origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (origin && (toegestaan.includes(origin) || lokaal)) {
    res.set({ 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' });
  }
  if (req.method === 'OPTIONS') {
    res.set({ 'Access-Control-Allow-Methods': 'GET, POST, PATCH', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400' });
    return res.sendStatus(204);
  }
  next();
}

// ---------- Bezoekers tellen ----------
const ROBOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|pingdom|uptime|curl|wget|python|axios|node-fetch/i;
const telRem = rem(300, 60 * 60_000);   // ruim genoeg voor een echte bezoeker, te weinig om de cijfers op te blazen

/** Een code die dezelfde bezoeker op dezelfde dag herkent, maar niet terug te rekenen is naar een IP-adres. */
function bezoekerCode(dag, ip, ua) {
  const dagSleutel = crypto.createHmac('sha256', sessieSleutel).update('bezoek:' + dag).digest();
  return crypto.createHmac('sha256', dagSleutel).update(ip + '|' + ua).digest('hex').slice(0, 16);
}

/** Maakt van een verwijzende pagina of ?ref= een leesbare bron. */
function bronVan(ref, verwijzer) {
  const r = tekst(ref, 40).toLowerCase().replace(/[^a-z0-9 _-]/g, '');
  const NAMEN = { instagram: 'Instagram', ig: 'Instagram', tiktok: 'TikTok', whatsapp: 'WhatsApp', wa: 'WhatsApp',
    facebook: 'Facebook', fb: 'Facebook', google: 'Google', linkedin: 'LinkedIn', youtube: 'YouTube', snapchat: 'Snapchat' };
  if (r) return NAMEN[r] || r.charAt(0).toUpperCase() + r.slice(1);
  let host = '';
  try { host = new URL(verwijzer).hostname.replace(/^www\./, ''); } catch { return ''; }
  if (toegestaan.some(o => { try { return new URL(o).hostname === host; } catch { return false; } })) return 'intern';
  const bekend = [
    [/(^|\.)google\./, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/duckduckgo/, 'DuckDuckGo'],
    [/instagram\.com$/, 'Instagram'], [/(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'],
    [/(tiktok\.com)$/, 'TikTok'], [/(whatsapp\.com|wa\.me)$/, 'WhatsApp'],
    [/(linkedin\.com|lnkd\.in)$/, 'LinkedIn'], [/(t\.co|x\.com|twitter\.com)$/, 'X'],
    [/snapchat\.com$/, 'Snapchat'], [/youtube\.com$/, 'YouTube'],
  ];
  for (const [re, naam] of bekend) if (re.test(host)) return naam;
  return host.slice(0, 60);
}

// De website stuurt dit als platte tekst (sendBeacon), zodat de browser geen extra controlevraag stuurt.
app.post('/api/bezoek', express.text({ type: '*/*', limit: '2kb' }), (req, res) => {
  res.status(204).end();
  const origin = req.headers.origin || '';
  const lokaal = !PRODUCTIE && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (!toegestaan.includes(origin) && !lokaal) return;
  const ua = String(req.headers['user-agent'] || '');
  if (!ua || ROBOT.test(ua) || !telRem(req.ip)) return;
  let b = {};
  try { b = JSON.parse(typeof req.body === 'string' ? req.body : '{}'); } catch { return; }
  const pad = '/' + tekst(b.pad, 120).replace(/^\/+/, '').replace(/\.html$/, '').replace(/^index$/, '');
  if (!/^\/[a-z0-9/_-]*$/i.test(pad)) return;
  const bron = bronVan(b.ref || b.bron, tekst(b.verwijzer, 300));
  const apparaat = /Mobi|Android|iPhone|iPod/i.test(ua) ? 'gsm' : /iPad|Tablet/i.test(ua) ? 'tablet' : 'computer';
  const dag = nu().datum;
  db.query('INSERT INTO bezoeken (dag, pad, bron, apparaat, bezoeker) VALUES ($1, $2, $3, $4, $5)',
    [dag, pad, bron === 'intern' ? '' : bron, apparaat, bezoekerCode(dag, req.ip, ua)])
    .catch(err => console.error('Bezoek niet bewaard:', err.message));
});

// Wekt de server alvast als de bezoeker de boekpagina opent.
app.use('/api/ping', openbaar, (req, res) => res.json({ ok: true }));

// De eerstvolgende dagen met per uur of het nog vrij is.
app.use('/api/agenda', openbaar);
app.get('/api/agenda', async (req, res) => {
  const dagen = openDagen();
  if (!dagen.length) return res.json({ diensten: DIENSTEN, dagen: [] });
  const { rows } = await db.query(
    `SELECT datum, tijd FROM boekingen WHERE status <> 'geannuleerd' AND datum BETWEEN $1 AND $2`,
    [dagen[0].datum, dagen.at(-1).datum]);
  const bezet = new Set(rows.map(r => `${r.datum} ${r.tijd}`));
  res.set('Cache-Control', 'no-store').json({
    diensten: DIENSTEN,
    dagen: dagen.map(d => ({ datum: d.datum, uren: d.uren.map(tijd => ({ tijd, vrij: !bezet.has(`${d.datum} ${tijd}`) })) })),
  });
});

// Een nieuwe boeking vanaf de website.
app.use('/api/boekingen', openbaar);
app.post('/api/boekingen', async (req, res) => {
  const b = req.body || {};
  // Onzichtbaar veld: mensen laten het leeg, spamrobots vullen het in.
  if (tekst(b.website, 200)) return res.json({ ok: true });
  const taal = taalVan(b), m = sleutel => ({ fout: MELDINGEN[sleutel][taal] });
  if (!boekRem(req.ip)) return res.status(429).json(m('teVeelBoek'));

  const dienst = tekst(b.dienst, 40), datum = tekst(b.datum, 10), tijd = tekst(b.tijd, 5);
  const naam = tekst(b.naam, 80), telefoon = tekst(b.telefoon, 30), email = tekst(b.email, 120), bericht = tekst(b.bericht, 1500);

  if (!DIENSTEN.includes(dienst)) return res.status(400).json(m('onderwerp'));
  const dag = openDagen().find(d => d.datum === datum);
  if (!dag || !dag.uren.includes(tijd)) return res.status(400).json(m('uurWeg'));
  if (naam.length < 2) return res.status(400).json(m('naam'));
  if ((telefoon.match(/\d/g) || []).length < 8 || !/^[+\d][\d\s./()-]+$/.test(telefoon)) return res.status(400).json(m('telefoon'));
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json(m('emailRaar'));
  if (email) {
    const p = await emailProbleem(email);
    if (p) return res.status(400).json({ fout: ({ nl: 'Dit e-mailadres kan geen e-mail ontvangen', en: 'This email address cannot receive email', fr: 'Cette adresse ne peut pas recevoir d’e-mails' })[taal] + (p.suggestie ? ` (${({ nl: 'bedoel je', en: 'did you mean', fr: 'vouliez-vous dire' })[taal]} ${p.suggestie}?)` : '.') });
  }

  try {
    const { rows } = await db.query(
      `INSERT INTO boekingen (dienst, datum, tijd, naam, telefoon, email, bericht, taal)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [dienst, datum, tijd, naam, telefoon, email, bericht, taal]);
    boekingAlsLead(db, { id: rows[0].id, naam, telefoon, email, bericht, taal, dienst }).catch(err => console.error('Lead voor boeking niet bewaard:', err.message));
    // De melding bevat bewust geen telefoonnummer of e-mailadres.
    stuurMelding('Nieuwe boeking', `${naam} · ${dienst} · ${taal.toUpperCase()}\n${datumTekst(datum)} om ${tijd}`).catch(err => console.error('Melding mislukt:', err.message));
    // Mail naar jezelf, en een bevestiging met agenda-uitnodiging naar de klant (als die een e-mailadres gaf).
    stuurMail({
      onderwerp: `Nieuwe boeking: ${naam} – ${datumTekst(datum)} om ${tijd}`, antwoordAan: email || undefined,
      tekst: [`Nieuwe boeking #${rows[0].id} (${taal.toUpperCase()})`, '', `Wanneer: ${datumTekst(datum)} om ${tijd}`, `Onderwerp: ${dienst}`, `Naam: ${naam}`, `Telefoon: ${telefoon}`, email ? `E-mail: ${email}` : 'E-mail: (niet opgegeven)', '', bericht || '(geen bericht)'].join('\n'),
    }).catch(err => console.error('E-mail mislukt:', err.message));
    if (email) {
      const mail = boekingBevestiging({ id: rows[0].id, naam, datum, tijd, dienst, telefoon, taal });
      stuurKlantMail({ aan: email, ...mail }).catch(err => console.error('Bevestigingsmail mislukt:', err.message));
    }
    res.status(201).json({ ok: true, id: rows[0].id, datum, tijd });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json(m('netGeboekt'));
    throw err;
  }
});

// Een projectaanvraag vanaf de website (contact.html).
app.use('/api/aanvragen', openbaar);
app.post('/api/aanvragen', async (req, res) => {
  const b = req.body || {};
  // Onzichtbaar veld: mensen laten het leeg, spamrobots vullen het in.
  if (tekst(b.website, 200)) return res.json({ ok: true });
  const taal = taalVan(b), m = sleutel => ({ fout: MELDINGEN[sleutel][taal] });
  if (!aanvraagRem(req.ip)) return res.status(429).json(m('teVeel'));

  const naam = tekst(b.naam, 80), email = tekst(b.email, 120), bedrijf = tekst(b.bedrijf, 120), land = tekst(b.land, 60);
  const dienst = tekst(b.dienst, 40), budget = tekst(b.budget, 40), beschrijving = tekst(b.beschrijving, 4000);

  if (naam.length < 2) return res.status(400).json(m('naam'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json(m('email'));
  if (bedrijf.length < 1) return res.status(400).json(m('bedrijf'));
  if (land.length < 2) return res.status(400).json(m('land'));
  if (!AANVRAAG_DIENSTEN.includes(dienst)) return res.status(400).json(m('dienst'));
  if (!BUDGETTEN.includes(budget)) return res.status(400).json(m('budget'));
  if (beschrijving.length < 20) return res.status(400).json(m('beschrijving'));

  // Komt sinds v2 rechtstreeks in het CRM (tabel leads).
  const { rows } = await db.query(
    `INSERT INTO leads (soort, naam, email, bedrijf, budget, bericht, taal, bron)
     VALUES ('offerte', $1, $2, $3, $4, $5, $6, 'oude website') RETURNING id`,
    [naam, email, bedrijf, budget, `${beschrijving}\n\nDienst: ${dienst}\nLand: ${land}`, taal]);
  // De melding bevat bewust geen e-mailadres.
  stuurMelding('Nieuwe projectaanvraag', `${naam} · ${bedrijf} (${land}) · ${taal.toUpperCase()}\n${dienst} · ${budget}`).catch(err => console.error('Melding mislukt:', err.message));
  res.status(201).json({ ok: true, id: rows[0].id });
});

// ---------- Beheer ----------
app.get('/api/sessie', (req, res) => res.json({ ingelogd: sessieGeldig(req) }));

// Alleen MISLUKTE pogingen tellen: 8 foute wachtwoorden per kwartier per adres, daarna slot.
const loginFouten = new Map();
setInterval(() => { const t = Date.now(); for (const [k, v] of loginFouten) if (v.tot < t) loginFouten.delete(k); }, 60_000).unref();
app.post('/api/login', (req, res) => {
  const t = Date.now(), f = loginFouten.get(req.ip);
  if (f && f.tot > t && f.n >= 8) return res.status(429).json({ fout: 'Te veel foute pogingen. Wacht een kwartier.' });
  if (!ADMIN_PASSWORD) return res.status(503).json({ fout: 'Er is nog geen wachtwoord ingesteld (ADMIN_PASSWORD).' });
  if (!gelijk(tekst(req.body?.wachtwoord, 200), ADMIN_PASSWORD)) {
    const v = f && f.tot > t ? f : { n: 0, tot: t + 15 * 60_000 };
    v.n++; loginFouten.set(req.ip, v);
    return res.status(401).json({ fout: 'Verkeerd wachtwoord.' });
  }
  loginFouten.delete(req.ip);
  res.set('Set-Cookie', koekje(maakSessie(), SESSIE_DAGEN * 86_400)).json({ ok: true });
});

app.post('/api/logout', (req, res) => res.set('Set-Cookie', koekje('', 0)).json({ ok: true }));

app.use('/api/beheer', alleenBeheerder);

app.get('/api/beheer/boekingen', async (req, res) => {
  const { rows } = await db.query(
    `SELECT b.id, b.aangemaakt, b.dienst, b.datum, b.tijd, b.naam, b.telefoon, b.email, b.bericht, b.status, b.taal,
            COALESCE((SELECT sum(i.bedrag_cent) FROM inkomsten i WHERE i.boeking_id = b.id), 0)::int AS ontvangen_cent
       FROM boekingen b ORDER BY b.datum, b.tijd LIMIT 1000`);
  res.set('Cache-Control', 'no-store').json({ vandaag: nu().datum, boekingen: rows });
});

app.patch('/api/beheer/boekingen/:id', async (req, res) => {
  const status = tekst(req.body?.status, 20);
  if (!/^\d+$/.test(req.params.id) || !STATUSSEN.includes(status)) return res.status(400).json({ fout: 'Ongeldige wijziging.' });
  try {
    const { rowCount } = await db.query('UPDATE boekingen SET status = $1 WHERE id = $2', [status, req.params.id]);
    if (!rowCount) return res.status(404).json({ fout: 'Boeking niet gevonden.' });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ fout: 'Dat uur is intussen door iemand anders geboekt.' });
    throw err;
  }
});

app.delete('/api/beheer/boekingen/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldige boeking.' });
  await db.query('DELETE FROM boekingen WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// ---------- Projectaanvragen ----------
app.get('/api/beheer/aanvragen', async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, aangemaakt, naam, email, bedrijf, land, dienst, budget, beschrijving, status, taal
       FROM aanvragen ORDER BY aangemaakt DESC LIMIT 1000`);
  res.set('Cache-Control', 'no-store').json({ aanvragen: rows });
});

app.patch('/api/beheer/aanvragen/:id', async (req, res) => {
  const status = tekst(req.body?.status, 20);
  if (!/^\d+$/.test(req.params.id) || !AANVRAAG_STATUSSEN.includes(status)) return res.status(400).json({ fout: 'Ongeldige wijziging.' });
  const { rowCount } = await db.query('UPDATE aanvragen SET status = $1 WHERE id = $2', [status, req.params.id]);
  if (!rowCount) return res.status(404).json({ fout: 'Aanvraag niet gevonden.' });
  res.json({ ok: true });
});

app.delete('/api/beheer/aanvragen/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldige aanvraag.' });
  await db.query('DELETE FROM aanvragen WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// ---------- Bezoekers ----------
app.get('/api/beheer/bezoekers', async (req, res) => {
  const dagen = [7, 30, 90].includes(Number(req.query.dagen)) ? Number(req.query.dagen) : 30;
  const tot = nu().datum, van = plusDagen(tot, -(dagen - 1));
  const [perDag, paginas, bronnen, apparaten, boekingen, totaal] = await Promise.all([
    db.query(`SELECT dag, count(DISTINCT bezoeker)::int AS bezoekers, count(*)::int AS weergaven
                FROM bezoeken WHERE dag BETWEEN $1 AND $2 GROUP BY dag`, [van, tot]),
    db.query(`SELECT pad, count(DISTINCT dag || bezoeker)::int AS bezoekers FROM bezoeken
               WHERE dag BETWEEN $1 AND $2 GROUP BY pad ORDER BY 2 DESC LIMIT 8`, [van, tot]),
    db.query(`SELECT bron, count(DISTINCT dag || bezoeker)::int AS bezoekers FROM bezoeken
               WHERE dag BETWEEN $1 AND $2 AND bron <> '' GROUP BY bron ORDER BY 2 DESC LIMIT 8`, [van, tot]),
    db.query(`SELECT apparaat, count(DISTINCT dag || bezoeker)::int AS bezoekers FROM bezoeken
               WHERE dag BETWEEN $1 AND $2 GROUP BY apparaat ORDER BY 2 DESC`, [van, tot]),
    db.query(`SELECT count(*)::int AS n FROM boekingen WHERE aangemaakt >= ($1::date)::timestamp AT TIME ZONE 'Europe/Brussels'`, [van]),
    db.query(`SELECT count(DISTINCT dag || bezoeker)::int AS bezoekers FROM bezoeken`),
  ]);
  const map = new Map(perDag.rows.map(r => [r.dag, r]));
  const reeks = [];
  for (let i = 0; i < dagen; i++) {
    const dag = plusDagen(van, i), r = map.get(dag);
    reeks.push({ dag, bezoekers: r?.bezoekers || 0, weergaven: r?.weergaven || 0 });
  }
  res.set('Cache-Control', 'no-store').json({
    vandaag: tot, dagen: reeks, paginas: paginas.rows, bronnen: bronnen.rows,
    apparaten: apparaten.rows, boekingen: boekingen.rows[0].n, ooit: totaal.rows[0].bezoekers,
  });
});

// ---------- Inkomsten ----------
app.get('/api/beheer/inkomsten', async (req, res) => {
  const { rows } = await db.query(
    `SELECT i.id, i.datum, i.omschrijving, i.bedrag_cent, i.boeking_id, b.naam AS boeking_naam
       FROM inkomsten i LEFT JOIN boekingen b ON b.id = i.boeking_id
      ORDER BY i.datum DESC, i.id DESC LIMIT 2000`);
  res.set('Cache-Control', 'no-store').json({ vandaag: nu().datum, inkomsten: rows });
});

app.post('/api/beheer/inkomsten', async (req, res) => {
  const b = req.body || {};
  const omschrijving = tekst(b.omschrijving, 120), datum = tekst(b.datum, 10);
  const cent = Number(b.bedrag_cent);
  if (omschrijving.length < 2) return res.status(400).json({ fout: 'Vul een omschrijving in.' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || datum > plusDagen(nu().datum, 1)) return res.status(400).json({ fout: 'Kies een geldige datum.' });
  if (!Number.isInteger(cent) || cent < 1 || cent > 100_000_000) return res.status(400).json({ fout: 'Vul een geldig bedrag in.' });
  const boekingId = /^\d+$/.test(String(b.boeking_id ?? '')) ? String(b.boeking_id) : null;
  try {
    const { rows } = await db.query(
      'INSERT INTO inkomsten (datum, omschrijving, bedrag_cent, boeking_id) VALUES ($1, $2, $3, $4) RETURNING id',
      [datum, omschrijving, cent, boekingId]);
    res.status(201).json({ ok: true, id: rows[0].id });
  } catch (err) {
    if (err.code === '23503') return res.status(400).json({ fout: 'Die boeking bestaat niet meer.' });
    throw err;
  }
});

app.delete('/api/beheer/inkomsten/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldige inkomst.' });
  await db.query('DELETE FROM inkomsten WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// Meldingen: de sleutel waarmee een toestel zich aanmeldt, en hoeveel toestellen er aangemeld zijn.
app.get('/api/beheer/push', async (req, res) => {
  const { rows } = await db.query('SELECT count(*)::int AS n FROM push_abonnementen');
  res.set('Cache-Control', 'no-store').json({ sleutel: VAPID_PUBLIC_KEY, toestellen: rows[0].n });
});

app.post('/api/beheer/push', async (req, res) => {
  if (!PUSH_AAN) return res.status(503).json({ fout: 'Meldingen zijn op de server nog niet ingesteld.' });
  const a = req.body?.abonnement;
  if (!geldigAbonnement(a)) return res.status(400).json({ fout: 'Dit toestel kon niet aangemeld worden.' });
  await db.query(
    `INSERT INTO push_abonnementen (endpoint, sleutels) VALUES ($1, $2)
     ON CONFLICT (endpoint) DO UPDATE SET sleutels = EXCLUDED.sleutels`,
    [a.endpoint, { p256dh: a.keys.p256dh, auth: a.keys.auth }]);
  res.json({ ok: true });
});

app.delete('/api/beheer/push', async (req, res) => {
  await db.query('DELETE FROM push_abonnementen WHERE endpoint = $1', [tekst(req.body?.endpoint, 1000)]);
  res.json({ ok: true });
});

app.post('/api/beheer/testmelding', async (req, res) => {
  const n = await stuurMelding('Testmelding van Digital Direct', 'Als je dit ziet, werken de meldingen.');
  if (!n) return res.status(502).json({ fout: 'De testmelding kwam op geen enkel toestel aan. Zet de meldingen op dit toestel uit en weer aan.' });
  res.json({ ok: true, toestellen: n });
});

// ---------- SEO en Google ----------
const SITE_URL_V2 = (SITE_URL || toegestaan[0] || 'https://digitaldirect.be').replace(/\/+$/, '');
const ZOEKMACHINES = ['Google', 'Bing', 'DuckDuckGo'];
const CHECKLIST = ['search-console', 'sitemap', 'bing', 'profiel', 'profiel-geverifieerd', 'profiel-foto', 'reviews-5', 'reviews-20', 'domein', 'socials'];

// Hoe je site scoort, per pagina. Een volledige controle duurt enkele seconden,
// dus het resultaat blijft 15 minuten bewaard (tenzij je opnieuw laat controleren).
let scanCache = null, scanBezig = null;

const ontsnapt = t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ');
function metaInhoud(html, naam) {
  for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
    const tag = m[0];
    const n = /(?:name|property)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    if (n === naam) return ontsnapt(/content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] || '').trim();
  }
  return null;
}

/** Controleert één pagina en geeft per punt aan of het goed zit. */
function controleerPagina(url, html, status, ms) {
  const titel = ontsnapt(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '').trim();
  const beschrijving = metaInhoud(html, 'description');
  const robots = (metaInhoud(html, 'robots') || '').toLowerCase();
  const canonical = /<link\s[^>]*rel=["']canonical["'][^>]*>/i.test(html);
  const h1 = (html.match(/<h1[\s>]/gi) || []).length;
  const lang = /<html[^>]*\slang=["'][a-z]{2}/i.test(html);
  const ogBeeld = !!metaInhoud(html, 'og:image');
  const blokken = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const ldGoed = blokken.length > 0 && blokken.every(b => { try { JSON.parse(b); return true; } catch { return false; } });
  const beelden = [...html.matchAll(/<img\s[^>]*>/gi)].map(m => m[0]);
  const zonderAlt = beelden.filter(t => !/\salt\s*=/i.test(t)).length;
  const zichtbaar = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const woorden = ontsnapt(zichtbaar).split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  const kb = Math.round(Buffer.byteLength(html) / 1024);
  const punten = [
    { id: 'status', gewicht: 3, ok: status === 200, tekst: status === 200 ? 'Pagina is bereikbaar' : `Pagina geeft fout ${status}` },
    { id: 'titel', gewicht: 3, ok: titel.length >= 25 && titel.length <= 65,
      tekst: !titel ? 'Geen titel' : `Titel van ${titel.length} tekens` + (titel.length > 65 ? ' (te lang, Google kapt af na ±60)' : titel.length < 25 ? ' (te kort)' : '') },
    { id: 'beschrijving', gewicht: 2, ok: !!beschrijving && beschrijving.length >= 70 && beschrijving.length <= 165,
      tekst: !beschrijving ? 'Geen beschrijving voor Google' : `Beschrijving van ${beschrijving.length} tekens` + (beschrijving.length > 165 ? ' (te lang)' : beschrijving.length < 70 ? ' (te kort)' : '') },
    { id: 'h1', gewicht: 2, ok: h1 === 1, tekst: h1 === 1 ? 'Eén hoofdtitel (h1)' : h1 === 0 ? 'Geen hoofdtitel (h1)' : `${h1} hoofdtitels (h1), beter één` },
    { id: 'index', gewicht: 3, ok: !robots.includes('noindex'), tekst: robots.includes('noindex') ? 'Verborgen voor Google (noindex)' : 'Zichtbaar voor Google' },
    { id: 'canonical', gewicht: 1, ok: canonical, tekst: canonical ? 'Vaste link (canonical) ingesteld' : 'Geen vaste link (canonical)' },
    { id: 'ld', gewicht: 1, ok: ldGoed, tekst: ldGoed ? 'Gestructureerde gegevens voor Google' : blokken.length ? 'Fout in de gestructureerde gegevens' : 'Geen gestructureerde gegevens' },
    { id: 'og', gewicht: 1, ok: ogBeeld, tekst: ogBeeld ? 'Deelafbeelding voor WhatsApp en sociale media' : 'Geen deelafbeelding (og:image)' },
    { id: 'alt', gewicht: 1, ok: zonderAlt === 0, tekst: zonderAlt ? `${zonderAlt} afbeelding(en) zonder omschrijving (alt)` : 'Alle afbeeldingen hebben een omschrijving' },
    { id: 'woorden', gewicht: 1, ok: woorden >= 300, tekst: `${woorden} woorden tekst` + (woorden < 300 ? ' (weinig, mik op 300+)' : '') },
    { id: 'taal', gewicht: 1, ok: lang, tekst: lang ? 'Taal van de pagina ingesteld' : 'Taal van de pagina ontbreekt' },
    { id: 'snel', gewicht: 1, ok: ms < 1500 && kb < 250, tekst: `Geladen in ${ms} ms, ${kb} kB` + (ms >= 1500 ? ' (traag)' : kb >= 250 ? ' (zwaar)' : '') },
  ];
  const totaal = punten.reduce((a, p) => a + p.gewicht, 0);
  const score = Math.round((punten.filter(p => p.ok).reduce((a, p) => a + p.gewicht, 0) / totaal) * 100);
  return { url, pad: url.replace(SITE_URL_V2, '') || '/', titel, score, punten };
}

async function haal(url, ms = 15_000) {
  const begin = Date.now();
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'DigitalDirectSeoControle/1.0' } });
  const tekstInhoud = await r.text();
  return { status: r.status, tekst: tekstInhoud, ms: Date.now() - begin };
}

async function scanSite() {
  const site = [];
  let urls = [];
  try {
    const sm = await haal(SITE_URL_V2 + '/sitemap.xml');
    urls = [...sm.tekst.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]).filter(u => u.startsWith(SITE_URL_V2)).slice(0, 60);
    site.push({ id: 'sitemap', ok: sm.status === 200 && urls.length > 0, tekst: sm.status === 200 ? `Sitemap gevonden met ${urls.length} pagina's` : `Sitemap geeft fout ${sm.status}` });
  } catch (err) {
    site.push({ id: 'sitemap', ok: false, tekst: 'Sitemap niet bereikbaar: ' + err.message });
  }
  try {
    const rb = await haal(SITE_URL_V2 + '/robots.txt');
    const blokkeert = /^\s*disallow:\s*\/\s*$/im.test(rb.tekst);
    site.push({ id: 'robots', ok: rb.status === 200 && !blokkeert && /sitemap:/i.test(rb.tekst),
      tekst: rb.status !== 200 ? 'Geen robots.txt' : blokkeert ? 'robots.txt blokkeert de hele site!' : /sitemap:/i.test(rb.tekst) ? 'robots.txt wijst Google naar je sitemap' : 'robots.txt noemt de sitemap niet' });
  } catch { site.push({ id: 'robots', ok: false, tekst: 'robots.txt niet bereikbaar' }); }
  site.push({ id: 'https', ok: SITE_URL_V2.startsWith('https://'), tekst: SITE_URL_V2.startsWith('https://') ? 'Beveiligde verbinding (https)' : 'Geen https' });
  const eigenDomein = !/\.onrender\.com$|\.netlify\.app$|\.github\.io$|\.vercel\.app$/.test(new URL(SITE_URL_V2).hostname);
  site.push({ id: 'domein', ok: eigenDomein, tekst: eigenDomein ? 'Eigen domeinnaam' : 'Nog geen eigen domeinnaam (bv. digitaldirect.be): Google en klanten vertrouwen een eigen domein meer' });

  if (!urls.length) urls = [SITE_URL_V2 + '/'];
  const paginas = [];
  for (let i = 0; i < urls.length; i += 4) {
    const groep = await Promise.all(urls.slice(i, i + 4).map(async url => {
      try { const r = await haal(url); return controleerPagina(url, r.tekst, r.status, r.ms); }
      catch (err) { return { url, pad: url.replace(SITE_URL_V2, '') || '/', titel: '', score: 0, punten: [{ id: 'status', gewicht: 3, ok: false, tekst: 'Niet bereikbaar: ' + err.message }] }; }
    }));
    paginas.push(...groep);
  }
  // Dezelfde titel op meerdere pagina's verwart Google.
  const titels = new Map();
  for (const p of paginas) if (p.titel) titels.set(p.titel, (titels.get(p.titel) || 0) + 1);
  for (const p of paginas) {
    const dubbel = p.titel && titels.get(p.titel) > 1;
    p.punten.push({ id: 'uniek', gewicht: 0, ok: !dubbel, tekst: dubbel ? 'Dezelfde titel staat ook op een andere pagina' : 'Unieke titel' });
    if (dubbel) p.score = Math.max(0, p.score - 5);
  }
  const score = paginas.length ? Math.round(paginas.reduce((a, p) => a + p.score, 0) / paginas.length) : 0;
  return { gecontroleerd: new Date().toISOString(), site: SITE_URL_V2, score, siteChecks: site, paginas: paginas.sort((a, b) => a.score - b.score || a.pad.localeCompare(b.pad)) };
}

app.get('/api/beheer/seo/scan', async (req, res) => {
  const vers = req.query.vers === '1';
  if (vers || !scanCache || Date.now() - Date.parse(scanCache.gecontroleerd) > 15 * 60_000) {
    scanBezig ??= scanSite().finally(() => { scanBezig = null; });
    scanCache = await scanBezig;
  }
  res.set('Cache-Control', 'no-store').json(scanCache);
});

app.get('/api/beheer/seo', async (req, res) => {
  const dagen = [7, 30, 90].includes(Number(req.query.dagen)) ? Number(req.query.dagen) : 30;
  const tot = nu().datum, van = plusDagen(tot, -(dagen - 1)), vorigeVan = plusDagen(van, -dagen), vorigeTot = plusDagen(van, -1);
  const [perDag, landing, machines, vorige, allen, woorden, checklist, reviews] = await Promise.all([
    db.query(`SELECT dag, count(DISTINCT bezoeker)::int AS bezoekers FROM bezoeken
               WHERE dag BETWEEN $1 AND $2 AND bron = 'Google' GROUP BY dag`, [van, tot]),
    db.query(`SELECT pad, count(DISTINCT dag || bezoeker)::int AS bezoekers FROM bezoeken
               WHERE dag BETWEEN $1 AND $2 AND bron = ANY($3) GROUP BY pad ORDER BY 2 DESC LIMIT 10`, [van, tot, ZOEKMACHINES]),
    db.query(`SELECT bron, count(DISTINCT dag || bezoeker)::int AS bezoekers FROM bezoeken
               WHERE dag BETWEEN $1 AND $2 AND bron = ANY($3) GROUP BY bron ORDER BY 2 DESC`, [van, tot, ZOEKMACHINES]),
    db.query(`SELECT count(DISTINCT dag || bezoeker)::int AS n FROM bezoeken
               WHERE dag BETWEEN $1 AND $2 AND bron = 'Google'`, [vorigeVan, vorigeTot]),
    db.query(`SELECT count(DISTINCT dag || bezoeker)::int AS n FROM bezoeken WHERE dag BETWEEN $1 AND $2`, [van, tot]),
    db.query('SELECT id, woord, positie, vorige, beste, gemeten FROM seo_woorden ORDER BY positie NULLS LAST, woord'),
    db.query('SELECT sleutel, klaar, datum FROM seo_checklist'),
    db.query('SELECT dag, aantal, score::float AS score FROM seo_reviews ORDER BY dag DESC LIMIT 60'),
  ]);
  const map = new Map(perDag.rows.map(r => [r.dag, r.bezoekers]));
  const reeks = [];
  for (let i = 0; i < dagen; i++) { const dag = plusDagen(van, i); reeks.push({ dag, bezoekers: map.get(dag) || 0 }); }
  res.set('Cache-Control', 'no-store').json({
    vandaag: tot, site: SITE_URL_V2, dagen: reeks, landing: landing.rows, machines: machines.rows,
    vorige: vorige.rows[0].n, alleBezoekers: allen.rows[0].n,
    woorden: woorden.rows, checklist: Object.fromEntries(checklist.rows.map(r => [r.sleutel, { klaar: r.klaar, datum: r.datum }])),
    reviews: reviews.rows,
  });
});

app.put('/api/beheer/seo/checklist/:sleutel', async (req, res) => {
  const sleutel = req.params.sleutel;
  if (!CHECKLIST.includes(sleutel)) return res.status(400).json({ fout: 'Onbekende stap.' });
  const klaar = req.body?.klaar === true;
  await db.query(`INSERT INTO seo_checklist (sleutel, klaar, datum) VALUES ($1, $2, $3)
                  ON CONFLICT (sleutel) DO UPDATE SET klaar = EXCLUDED.klaar, datum = EXCLUDED.datum`,
    [sleutel, klaar, klaar ? nu().datum : null]);
  res.json({ ok: true });
});

app.post('/api/beheer/seo/woorden', async (req, res) => {
  const woord = tekst(req.body?.woord, 80).toLowerCase().replace(/\s+/g, ' ');
  if (woord.length < 2) return res.status(400).json({ fout: 'Vul een zoekwoord in.' });
  const { rows: [{ n }] } = await db.query('SELECT count(*)::int AS n FROM seo_woorden');
  if (n >= 50) return res.status(400).json({ fout: 'Je volgt al 50 zoekwoorden. Verwijder er eerst een.' });
  const { rows } = await db.query('INSERT INTO seo_woorden (woord) VALUES ($1) ON CONFLICT (woord) DO NOTHING RETURNING id', [woord]);
  if (!rows.length) return res.status(400).json({ fout: 'Dat zoekwoord volg je al.' });
  res.status(201).json({ ok: true, id: rows[0].id });
});

// ---------- GEO-meting ----------
const GEO_PLATFORMS = ['ChatGPT', 'Perplexity', 'Google AI-overzicht', 'Gemini', 'Copilot', 'Claude'];
app.get('/api/beheer/geo', async (req, res) => {
  const { rows } = await db.query('SELECT id, datum, platform, vraag, genoemd, bron, notitie FROM geo_metingen ORDER BY datum DESC, id DESC LIMIT 1000');
  res.set('Cache-Control', 'no-store').json({ platforms: GEO_PLATFORMS, vandaag: nu().datum, metingen: rows });
});
app.post('/api/beheer/geo', async (req, res) => {
  const b = req.body || {}, vraag = tekst(b.vraag, 300), platform = tekst(b.platform, 40), datum = tekst(b.datum, 10), bron = tekst(b.bron, 500);
  if (!GEO_PLATFORMS.includes(platform)) return res.status(400).json({ fout: 'Kies een platform.' });
  if (vraag.length < 5) return res.status(400).json({ fout: 'Vul de vraag in die je stelde.' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return res.status(400).json({ fout: 'Ongeldige datum.' });
  if (typeof b.genoemd !== 'boolean') return res.status(400).json({ fout: 'Duid aan of DigitalDirect genoemd werd.' });
  if (bron && !/^https?:\/\/\S+$/.test(bron)) return res.status(400).json({ fout: 'De bronlink moet met http(s):// beginnen.' });
  const { rows } = await db.query('INSERT INTO geo_metingen (datum, platform, vraag, genoemd, bron, notitie) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
    [datum, platform, vraag, b.genoemd, bron, tekst(b.notitie, 500)]);
  res.status(201).json({ ok: true, id: rows[0].id });
});
app.delete('/api/beheer/geo/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldige meting.' });
  await db.query('DELETE FROM geo_metingen WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

// ---------- Zoekwoordenplan ----------
const ZW_STATUS = ['idee', 'gekoppeld', 'verbeteren', 'klaar'];
const zwDoel = v => { const d = tekst(v, 200); return d === '' || /^\/[a-z0-9\-/#]*$/i.test(d) ? d : null; };
app.get('/api/beheer/zoekwoorden', async (req, res) => {
  const [plan, blog, gevolgd] = await Promise.all([
    db.query('SELECT id, woord, taal, cluster, doel, prioriteit, status, notitie, bron, bijgewerkt FROM zoekwoord_plan ORDER BY prioriteit, cluster, woord'),
    db.query('SELECT taal, slug, status FROM blog'),
    db.query('SELECT woord FROM seo_woorden'),
  ]);
  // Doel is een blogartikel: toon of dat al online staat of nog in concept.
  const blogStatus = new Map(blog.rows.map(b => [(b.taal === 'nl' ? '' : '/' + b.taal) + '/blog/' + b.slug + '/', b.status]));
  const volg = new Set(gevolgd.rows.map(r => r.woord));
  res.set('Cache-Control', 'no-store').json({
    statussen: ZW_STATUS, siteUrl: process.env.SITE_URL || 'https://digitaldirect.be',
    woorden: plan.rows.map(r => ({ ...r, blog: blogStatus.get(r.doel) || null, gevolgd: volg.has(r.woord.toLowerCase()) })),
  });
});
app.post('/api/beheer/zoekwoorden', async (req, res) => {
  const b = req.body || {}, woord = tekst(b.woord, 100), taal = ['nl', 'en', 'fr'].includes(b.taal) ? b.taal : 'nl', doel = zwDoel(b.doel);
  if (woord.length < 2) return res.status(400).json({ fout: 'Vul een zoekwoord in.' });
  if (doel === null) return res.status(400).json({ fout: 'De doelpagina moet beginnen met / (bv. /prijzen/).' });
  try {
    const { rows } = await db.query(`INSERT INTO zoekwoord_plan (woord, taal, cluster, doel, prioriteit, status, bron) VALUES ($1,$2,$3,$4,2,$5,'Zelf toegevoegd') RETURNING id`,
      [woord, taal, tekst(b.cluster, 60), doel, doel ? 'gekoppeld' : 'idee']);
    res.status(201).json({ ok: true, id: rows[0].id });
  } catch (err) { if (err.code === '23505') return res.status(409).json({ fout: 'Dat zoekwoord staat al in het plan.' }); throw err; }
});
app.patch('/api/beheer/zoekwoorden/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldig zoekwoord.' });
  const b = req.body || {}, zet = [], w = [];
  if ('status' in b) { if (!ZW_STATUS.includes(b.status)) return res.status(400).json({ fout: 'Ongeldige status.' }); w.push(b.status); zet.push(`status = $${w.length}`); }
  if ('prioriteit' in b) { const p = Number(b.prioriteit); if (![1, 2, 3].includes(p)) return res.status(400).json({ fout: 'Prioriteit is 1, 2 of 3.' }); w.push(p); zet.push(`prioriteit = $${w.length}`); }
  if ('doel' in b) { const d = zwDoel(b.doel); if (d === null) return res.status(400).json({ fout: 'De doelpagina moet beginnen met / (bv. /prijzen/).' }); w.push(d); zet.push(`doel = $${w.length}`); }
  if ('notitie' in b) { w.push(tekst(b.notitie, 500)); zet.push(`notitie = $${w.length}`); }
  if (!zet.length) return res.status(400).json({ fout: 'Niets te wijzigen.' });
  w.push(req.params.id);
  const { rowCount } = await db.query(`UPDATE zoekwoord_plan SET ${zet.join(', ')}, bijgewerkt = now() WHERE id = $${w.length}`, w);
  if (!rowCount) return res.status(404).json({ fout: 'Dat zoekwoord bestaat niet meer.' });
  res.json({ ok: true });
});
app.delete('/api/beheer/zoekwoorden/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldig zoekwoord.' });
  await db.query('DELETE FROM zoekwoord_plan WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

app.put('/api/beheer/seo/woorden/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldig zoekwoord.' });
  const ruw = req.body?.positie;
  const positie = ruw === null || ruw === '' ? null : Number(ruw);
  if (positie !== null && (!Number.isInteger(positie) || positie < 1 || positie > 100)) return res.status(400).json({ fout: 'Vul een plaats van 1 tot 100 in, of laat leeg als je niet gevonden wordt.' });
  const { rowCount } = await db.query(
    `UPDATE seo_woorden SET vorige = positie, positie = $2, gemeten = $3,
            beste = CASE WHEN $2::int IS NULL THEN beste ELSE LEAST(COALESCE(beste, $2::int), $2::int) END
      WHERE id = $1`, [req.params.id, positie, nu().datum]);
  if (!rowCount) return res.status(404).json({ fout: 'Dat zoekwoord bestaat niet meer.' });
  res.json({ ok: true });
});

app.delete('/api/beheer/seo/woorden/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldig zoekwoord.' });
  await db.query('DELETE FROM seo_woorden WHERE id = $1', [req.params.id]);
  res.json({ ok: true });
});

app.post('/api/beheer/seo/reviews', async (req, res) => {
  const aantal = Number(req.body?.aantal);
  const ruw = req.body?.score;
  const score = ruw === null || ruw === '' || ruw === undefined ? null : Number(String(ruw).replace(',', '.'));
  if (!Number.isInteger(aantal) || aantal < 0 || aantal > 100_000) return res.status(400).json({ fout: 'Vul het aantal reviews in.' });
  if (score !== null && (!(score >= 1 && score <= 5))) return res.status(400).json({ fout: 'De score ligt tussen 1 en 5, bv. 4,8.' });
  await db.query(`INSERT INTO seo_reviews (dag, aantal, score) VALUES ($1, $2, $3)
                  ON CONFLICT (dag) DO UPDATE SET aantal = EXCLUDED.aantal, score = EXCLUDED.score`,
    [nu().datum, aantal, score === null ? null : Math.round(score * 10) / 10]);
  res.json({ ok: true });
});

registreerV2(app, { db, tekst, rem, nu, plusDagen, openbaar, stuurMelding, SITE_URL: SITE_URL_V2 });
registreerNfc(app, { db, tekst, rem, openbaar, stuurMelding, SITE_URL: SITE_URL_V2 });
registreerNfcTags(app, { db, tekst, rem, openbaar, SITE_URL: SITE_URL_V2 });

const hier = path.dirname(fileURLToPath(import.meta.url));
app.get('/', (req, res) => res.redirect(302, '/admin/'));
app.use('/admin', (req, res, next) => (req.originalUrl === '/admin' ? res.redirect(301, '/admin/') : next()));
app.use('/admin', express.static(path.join(hier, 'admin'), { index: 'index.html', maxAge: 0 }));
app.use(express.static(path.join(hier, 'public'), { extensions: ['html'] }));

app.use('/api', (req, res) => res.status(404).json({ fout: 'Niet gevonden.' }));

// Vangt alles op wat hierboven misgaat, zodat de bezoeker een nette melding krijgt.
app.use((err, req, res, next) => {
  // Het beheerscherm krijgt een Nederlandse melding, bezoekers een melding in hun eigen taal.
  const beheer = req.path.startsWith('/api/beheer') || req.path === '/api/login';
  const taal = beheer ? 'nl' : taalVan(req.body);
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return res.status(400).json({ fout: MELDINGEN.ongeldig[taal] });
  console.error(err);
  res.status(500).json({ fout: beheer ? 'Er ging iets mis. Probeer het opnieuw.' : MELDINGEN.fout[taal] });
});

await maakTabellen(db);
await laadConfig(db, sessieSleutel);
app.listen(PORT, () => console.log(`Digital Direct-beheer draait op poort ${PORT}`));

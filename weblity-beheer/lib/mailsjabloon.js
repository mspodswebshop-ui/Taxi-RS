// Bevestigingsmail voor wie een gratis gesprek boekt op de website (NL/EN/FR),
// met een .ics-bijlage zodat de afspraak met één klik in de agenda staat.
// Alleen tabellen en inline stijlen: zo ziet de mail er ook in Outlook en Gmail goed uit.

const SITE = 'https://digitaldirect.be';
const TEL = '+32469226035', TEL_TEKST = '+32 469 22 60 35';
const ZONE = 'Europe/Brussels';

const DIENST = {
  'Web Development': { nl: 'Website of webshop', en: 'Website or webshop', fr: 'Site web ou boutique en ligne' },
  'AI Solutions': { nl: 'AI-oplossingen', en: 'AI solutions', fr: 'Solutions IA' },
  'Data Analytics': { nl: 'Data en dashboards', en: 'Data and dashboards', fr: 'Données et tableaux de bord' },
  'Business Automation': { nl: 'Automatisering', en: 'Automation', fr: 'Automatisation' },
  'Something else': { nl: 'Iets anders', en: 'Something else', fr: 'Autre chose' },
};

const T = {
  nl: {
    intl: 'nl-BE', projecten: '/projecten/', bevestigd: 'Boeking bevestigd',
    onderwerp: (d, u) => `Je gesprek is ingepland: ${d} om ${u}`,
    voorkop: 'Bedankt voor je boeking, we kijken ernaar uit.',
    hallo: n => `Hallo ${n},`,
    intro: 'Bedankt voor je boeking! Je gratis kennismakingsgesprek met DigitalDirect staat vast. Hieronder vind je alle details.',
    datum: 'Datum', uur: 'Uur', over: 'Onderwerp', hoe: 'Hoe',
    hoeTekst: t => `We nemen op dat moment contact met je op via ${t}.`,
    voorbereiden: 'Om het gesprek zo nuttig mogelijk te maken',
    tips: [
      'Denk even na over wat je website of project moet opleveren: meer klanten, online boekingen, minder werk…',
      'Heb je voorbeelden van websites die je mooi vindt? Hou de links bij de hand.',
      'Een logo of foto\'s zijn handig, maar zeker niet nodig.',
    ],
    knop: 'Bekijk ons werk',
    agenda: 'In de bijlage zit een agenda-uitnodiging: open ze om het gesprek in je agenda te zetten.',
    verzetten: 'Past het toch niet? Antwoord gewoon op deze mail of bel ons op',
    groet: 'Tot binnenkort,',
    voet: 'Je krijgt deze mail omdat je een gesprek boekte op digitaldirect.be.',
    icsTitel: 'Gratis gesprek met DigitalDirect',
    icsTekst: t => `Kennismakingsgesprek met DigitalDirect. We nemen contact met je op via ${t}. Verzetten? Bel ${TEL_TEKST}.`,
  },
  en: {
    intl: 'en-GB', projecten: '/en/projects/', bevestigd: 'Booking confirmed',
    onderwerp: (d, u) => `Your call is booked: ${d} at ${u}`,
    voorkop: 'Thank you for booking, we look forward to talking to you.',
    hallo: n => `Hi ${n},`,
    intro: 'Thank you for your booking! Your free introductory call with DigitalDirect is confirmed. You will find all the details below.',
    datum: 'Date', uur: 'Time', over: 'Topic', hoe: 'How',
    hoeTekst: t => `We will contact you at that time on ${t}.`,
    voorbereiden: 'To make the most of our call',
    tips: [
      'Think about what your website or project should achieve: more customers, online bookings, less manual work…',
      'Do you have examples of websites you like? Keep the links at hand.',
      'A logo or photos are useful, but certainly not required.',
    ],
    knop: 'See our work',
    agenda: 'A calendar invitation is attached: open it to add the call to your calendar.',
    verzetten: 'Can\'t make it after all? Simply reply to this email or call us on',
    groet: 'Talk soon,',
    voet: 'You are receiving this email because you booked a call on digitaldirect.be.',
    icsTitel: 'Free call with DigitalDirect',
    icsTekst: t => `Introductory call with DigitalDirect. We will contact you on ${t}. Need to reschedule? Call ${TEL_TEKST}.`,
  },
  fr: {
    intl: 'fr-BE', projecten: '/fr/projets/', bevestigd: 'Réservation confirmée',
    onderwerp: (d, u) => `Votre entretien est planifié : ${d} à ${u}`,
    voorkop: 'Merci pour votre réservation, nous avons hâte de vous parler.',
    hallo: n => `Bonjour ${n},`,
    intro: 'Merci pour votre réservation ! Votre entretien découverte gratuit avec DigitalDirect est confirmé. Vous trouverez tous les détails ci-dessous.',
    datum: 'Date', uur: 'Heure', over: 'Sujet', hoe: 'Comment',
    hoeTekst: t => `Nous vous contacterons à ce moment-là au ${t}.`,
    voorbereiden: 'Pour tirer le meilleur parti de l\'entretien',
    tips: [
      'Réfléchissez à ce que votre site ou projet doit apporter : plus de clients, des réservations en ligne, moins de travail…',
      'Vous avez des exemples de sites que vous aimez ? Gardez les liens sous la main.',
      'Un logo ou des photos sont utiles, mais pas obligatoires.',
    ],
    knop: 'Voir nos réalisations',
    agenda: 'Une invitation d\'agenda est jointe : ouvrez-la pour ajouter l\'entretien à votre agenda.',
    verzetten: 'Finalement indisponible ? Répondez simplement à cet e-mail ou appelez-nous au',
    groet: 'À bientôt,',
    voet: 'Vous recevez cet e-mail parce que vous avez réservé un entretien sur digitaldirect.be.',
    icsTitel: 'Entretien gratuit avec DigitalDirect',
    icsTekst: t => `Entretien découverte avec DigitalDirect. Nous vous contacterons au ${t}. Besoin de déplacer ? Appelez le ${TEL_TEKST}.`,
  },
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Hoeveel minuten Brussel op een gegeven moment voor ligt op UTC (zomer- en wintertijd).
function zoneVerschil(utcMs) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(utcMs)).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - utcMs) / 60000;
}
function naarUtc(datum, tijd) {
  const [j, m, d] = datum.split('-').map(Number), [u, mi] = tijd.split(':').map(Number);
  const gok = Date.UTC(j, m - 1, d, u, mi);
  return new Date(gok - zoneVerschil(gok) * 60000);
}
const icsTijd = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsTekst = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Regels langer dan 75 tekens worden volgens de agenda-standaard (RFC 5545) gevouwen.
function vouw(regel) {
  const delen = []; let rest = regel;
  while (Buffer.byteLength(rest) > 75) { let n = 74; while (Buffer.byteLength(rest.slice(0, n)) > 74) n--; delen.push(rest.slice(0, n)); rest = rest.slice(n); }
  delen.push(rest); return delen.join('\r\n ');
}

function maakIcs({ id, datum, tijd, telefoon, t }) {
  const start = naarUtc(datum, tijd), eind = new Date(start.getTime() + 60 * 60000);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DigitalDirect//Boekingen//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:boeking-${id}@digitaldirect.be`, `DTSTAMP:${icsTijd(new Date())}`,
    `DTSTART:${icsTijd(start)}`, `DTEND:${icsTijd(eind)}`,
    `SUMMARY:${icsTekst(t.icsTitel)}`, `DESCRIPTION:${icsTekst(t.icsTekst(telefoon))}`, `URL:${SITE}`,
    'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', `DESCRIPTION:${icsTekst(t.icsTitel)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].map(vouw).join('\r\n') + '\r\n';
}

export function boekingBevestiging({ id, naam, datum, tijd, dienst, telefoon, taal }) {
  const t = T[taal] || T.nl, lang = T[taal] ? taal : 'nl';
  const dagTekst = new Intl.DateTimeFormat(t.intl, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(datum + 'T12:00:00Z'));
  const onderwerp = t.onderwerp(dagTekst, tijd);
  const voornaam = String(naam).trim().split(/\s+/)[0] || naam;
  const over = DIENST[dienst]?.[lang] || dienst;
  const link = SITE + t.projecten;

  const rij = (label, waarde) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e3ebf6;color:#5b6b82;font-size:14px;width:110px;vertical-align:top">${esc(label)}</td><td style="padding:10px 0;border-bottom:1px solid #e3ebf6;color:#0a2540;font-size:16px;font-weight:600">${esc(waarde)}</td></tr>`;

  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(onderwerp)}</title></head>
<body style="margin:0;padding:0;background:#eef3f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(t.voorkop)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:#0a2540;padding:28px 32px">
    <div style="font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.3px">Digital<span style="color:#3b82f6">Direct</span></div>
  </td></tr>
  <tr><td style="background:#0a2540;padding:0 32px 32px">
    <div style="display:inline-block;background:#1d5fe0;color:#ffffff;font-size:13px;font-weight:600;padding:6px 12px;border-radius:99px">&#10003; ${esc(t.bevestigd)}</div>
    <h1 style="margin:16px 0 0;font-size:28px;line-height:1.2;color:#ffffff;font-weight:700">${esc(dagTekst)}<br><span style="color:#8fd3ff">${esc(tijd)}</span></h1>
  </td></tr>
  <tr><td style="padding:32px">
    <p style="margin:0 0 12px;font-size:17px;color:#0a2540;font-weight:600">${esc(t.hallo(voornaam))}</p>
    <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#334155">${esc(t.intro)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3ebf6;margin-bottom:24px">
      ${rij(t.datum, dagTekst)}${rij(t.uur, tijd)}${rij(t.over, over)}${rij(t.hoe, t.hoeTekst(telefoon))}
    </table>
    <div style="background:#f3f7fd;border-radius:12px;padding:20px 22px;margin-bottom:28px">
      <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#0a2540">${esc(t.voorbereiden)}</p>
      ${t.tips.map(x => `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;color:#334155"><span style="color:#1d5fe0;font-weight:700">&#8226;</span>&nbsp; ${esc(x)}</p>`).join('')}
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 28px"><tr><td style="background:#1d5fe0;border-radius:10px">
      <a href="${link}" style="display:inline-block;padding:14px 26px;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">${esc(t.knop)} &rarr;</a>
    </td></tr></table>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#5b6b82">&#128197; ${esc(t.agenda)}</p>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#5b6b82">${esc(t.verzetten)} <a href="tel:${TEL}" style="color:#1d5fe0;text-decoration:none;font-weight:600;white-space:nowrap">${TEL_TEKST}</a>.</p>
    <p style="margin:0;font-size:16px;color:#0a2540">${esc(t.groet)}<br><strong>DigitalDirect</strong></p>
  </td></tr>
  <tr><td style="background:#f3f7fd;padding:20px 32px;text-align:center">
    <p style="margin:0 0 6px;font-size:13px;color:#5b6b82"><a href="${SITE}" style="color:#1d5fe0;text-decoration:none;font-weight:600">digitaldirect.be</a> &nbsp;·&nbsp; <a href="tel:${TEL}" style="color:#5b6b82;text-decoration:none">${TEL_TEKST}</a></p>
    <p style="margin:0;font-size:12px;color:#8a97a8">${esc(t.voet)}</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const tekst = [
    t.hallo(voornaam), '', t.intro, '',
    `${t.datum}: ${dagTekst}`, `${t.uur}: ${tijd}`, `${t.over}: ${over}`, `${t.hoe}: ${t.hoeTekst(telefoon)}`, '',
    t.voorbereiden + ':', ...t.tips.map(x => '- ' + x), '',
    `${t.knop}: ${link}`, '', t.agenda, `${t.verzetten} ${TEL_TEKST}.`, '', t.groet, 'DigitalDirect', SITE,
  ].join('\n');

  return {
    onderwerp, html, tekst,
    bijlagen: [{ filename: 'gesprek-digitaldirect.ics', content: Buffer.from(maakIcs({ id, datum, tijd, telefoon, t })).toString('base64'), content_type: 'text/calendar; charset=utf-8; method=PUBLISH' }],
  };
}

// ---------------------------------------------------------------------------
// Bevestiging voor wie een offerte, gratis audit of contactbericht stuurt.
const A = {
  nl: {
    intl: 'nl-BE', projecten: '/projecten/', ontvangen: 'Aanvraag ontvangen',
    kop: { offerte: 'We hebben je offerteaanvraag ontvangen', audit: 'We hebben je audit-aanvraag ontvangen', contact: 'We hebben je bericht ontvangen', reviewkaart: 'We hebben je bestelling ontvangen' },
    onderwerp: { offerte: 'Je offerteaanvraag bij DigitalDirect', audit: 'Je gratis website-audit bij DigitalDirect', contact: 'Je bericht aan DigitalDirect', reviewkaart: 'Je bestelling Google-reviewkaart' },
    voorkop: 'Bedankt! We antwoorden binnen één werkdag.',
    hallo: n => `Hallo ${n},`,
    intro: { offerte: 'Bedankt voor je offerteaanvraag! We bekijken je project en sturen je binnen één werkdag een antwoord, zonder verplichtingen.',
      audit: 'Bedankt voor je aanvraag! We bekijken je website en sturen je binnen één werkdag onze bevindingen, gratis en zonder verplichtingen.',
      contact: 'Bedankt voor je bericht! We antwoorden binnen één werkdag.',
      reviewkaart: 'Bedankt voor je bestelling! We stellen je kaart in op jouw Google-bedrijfsprofiel en sturen je binnen één werkdag de prijs en betaalgegevens.' },
    nr: 'Referentie', dienst: 'Dienst', site: 'Website',
    stappenKop: 'Wat gebeurt er nu?',
    stappen: { offerte: ['We lezen je aanvraag en stellen eventueel een paar korte vragen.', 'Je krijgt een duidelijke offerte met een vaste prijs.', 'Pas als jij akkoord gaat, beginnen we.'],
      audit: ['We controleren snelheid, mobiel gebruik en vindbaarheid in Google.', 'Je krijgt een overzicht met concrete verbeterpunten.', 'Je beslist zelf wat je ermee doet.'],
      contact: ['We lezen je bericht.', 'Je krijgt binnen één werkdag antwoord per e-mail of telefoon.'],
      reviewkaart: ['We zoeken de reviewlink van je Google-bedrijfsprofiel op.', 'Je krijgt een bevestiging met prijs en betaalgegevens.', 'Na betaling stellen we je kaart in en versturen we ze.'] },
    knop: 'Bekijk ons werk', dringend: 'Dringend? Bel of stuur een WhatsApp naar', antwoord: 'Je kan ook gewoon op deze e-mail antwoorden.',
    groet: 'Tot snel,', voet: 'Je ontvangt deze e-mail omdat je een formulier invulde op digitaldirect.be.',
  },
  en: {
    intl: 'en-BE', projecten: '/en/projects/', ontvangen: 'Request received',
    kop: { offerte: 'We received your quote request', audit: 'We received your audit request', contact: 'We received your message', reviewkaart: 'We received your order' },
    onderwerp: { offerte: 'Your quote request at DigitalDirect', audit: 'Your free website audit at DigitalDirect', contact: 'Your message to DigitalDirect', reviewkaart: 'Your Google review card order' },
    voorkop: 'Thank you! We reply within one business day.',
    hallo: n => `Hi ${n},`,
    intro: { offerte: 'Thank you for your quote request! We will review your project and reply within one business day, with no obligation.',
      audit: 'Thank you for your request! We will review your website and send our findings within one business day, free and with no obligation.',
      contact: 'Thank you for your message! We reply within one business day.',
      reviewkaart: 'Thank you for your order! We will set up your card for your Google Business Profile and send you the price and payment details within one business day.' },
    nr: 'Reference', dienst: 'Service', site: 'Website',
    stappenKop: 'What happens next?',
    stappen: { offerte: ['We read your request and may ask a few short questions.', 'You receive a clear quote with a fixed price.', 'We only start once you agree.'],
      audit: ['We check speed, mobile usability and visibility in Google.', 'You receive an overview with concrete improvements.', 'You decide what to do with it.'],
      contact: ['We read your message.', 'You get a reply by email or phone within one business day.'],
      reviewkaart: ['We look up the review link of your Google Business Profile.', 'You receive a confirmation with price and payment details.', 'After payment we set up your card and ship it.'] },
    knop: 'See our work', dringend: 'Urgent? Call or WhatsApp', antwoord: 'You can also simply reply to this email.',
    groet: 'Talk soon,', voet: 'You receive this email because you filled in a form on digitaldirect.be.',
  },
  fr: {
    intl: 'fr-BE', projecten: '/fr/projets/', ontvangen: 'Demande reçue',
    kop: { offerte: 'Nous avons bien reçu votre demande de devis', audit: 'Nous avons bien reçu votre demande d’audit', contact: 'Nous avons bien reçu votre message', reviewkaart: 'Nous avons bien reçu votre commande' },
    onderwerp: { offerte: 'Votre demande de devis chez DigitalDirect', audit: 'Votre audit gratuit chez DigitalDirect', contact: 'Votre message à DigitalDirect', reviewkaart: 'Votre commande de carte d’avis Google' },
    voorkop: 'Merci ! Nous répondons dans un jour ouvrable.',
    hallo: n => `Bonjour ${n},`,
    intro: { offerte: 'Merci pour votre demande de devis ! Nous étudions votre projet et vous répondons dans un jour ouvrable, sans engagement.',
      audit: 'Merci pour votre demande ! Nous analysons votre site et vous envoyons nos conclusions dans un jour ouvrable, gratuitement et sans engagement.',
      contact: 'Merci pour votre message ! Nous répondons dans un jour ouvrable.',
      reviewkaart: 'Merci pour votre commande ! Nous configurons votre carte pour votre fiche Google et vous envoyons le prix et les informations de paiement dans un jour ouvrable.' },
    nr: 'Référence', dienst: 'Service', site: 'Site web',
    stappenKop: 'Et maintenant ?',
    stappen: { offerte: ['Nous lisons votre demande et posons éventuellement quelques questions.', 'Vous recevez un devis clair à prix fixe.', 'Nous ne commençons qu’avec votre accord.'],
      audit: ['Nous vérifions la vitesse, l’usage mobile et la visibilité sur Google.', 'Vous recevez un aperçu avec des améliorations concrètes.', 'Vous décidez de la suite.'],
      contact: ['Nous lisons votre message.', 'Vous recevez une réponse par e-mail ou téléphone dans un jour ouvrable.'],
      reviewkaart: ['Nous cherchons le lien d’avis de votre fiche Google.', 'Vous recevez une confirmation avec le prix et le paiement.', 'Après paiement, nous configurons et envoyons votre carte.'] },
    knop: 'Voir nos réalisations', dringend: 'Urgent ? Appelez ou envoyez un WhatsApp au', antwoord: 'Vous pouvez aussi simplement répondre à cet e-mail.',
    groet: 'À bientôt,', voet: 'Vous recevez cet e-mail car vous avez rempli un formulaire sur digitaldirect.be.',
  },
};

export function aanvraagBevestiging({ id, naam, soort, dienstNaam, website, taal }) {
  const t = A[taal] || A.nl, lang = A[taal] ? taal : 'nl';
  const s = ['offerte', 'audit', 'contact', 'reviewkaart'].includes(soort) ? soort : 'contact';
  const voornaam = String(naam).trim().split(/\s+/)[0] || naam;
  const link = SITE + t.projecten;
  const onderwerp = t.onderwerp[s];
  const rijen = [[t.nr, '#' + id], dienstNaam ? [t.dienst, dienstNaam] : null, website ? [t.site, website] : null].filter(Boolean);
  const rij = (label, waarde) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e3ebf6;color:#5b6b82;font-size:14px;width:110px;vertical-align:top">${esc(label)}</td><td style="padding:10px 0;border-bottom:1px solid #e3ebf6;color:#0a2540;font-size:16px;font-weight:600;word-break:break-word">${esc(waarde)}</td></tr>`;

  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(onderwerp)}</title></head>
<body style="margin:0;padding:0;background:#eef3f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(t.voorkop)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:#0a2540;padding:28px 32px">
    <div style="font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.3px">Digital<span style="color:#3b82f6">Direct</span></div>
  </td></tr>
  <tr><td style="background:#0a2540;padding:0 32px 32px">
    <div style="display:inline-block;background:#1d5fe0;color:#ffffff;font-size:13px;font-weight:600;padding:6px 12px;border-radius:99px">&#10003; ${esc(t.ontvangen)}</div>
    <h1 style="margin:16px 0 0;font-size:26px;line-height:1.25;color:#ffffff;font-weight:700">${esc(t.kop[s])}</h1>
  </td></tr>
  <tr><td style="padding:32px">
    <p style="margin:0 0 12px;font-size:17px;color:#0a2540;font-weight:600">${esc(t.hallo(voornaam))}</p>
    <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#334155">${esc(t.intro[s])}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3ebf6;margin-bottom:24px">${rijen.map(([a, b]) => rij(a, b)).join('')}</table>
    <div style="background:#f3f7fd;border-radius:12px;padding:20px 22px;margin-bottom:28px">
      <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#0a2540">${esc(t.stappenKop)}</p>
      ${t.stappen[s].map((x, i) => `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;color:#334155"><span style="color:#1d5fe0;font-weight:700">${i + 1}.</span>&nbsp; ${esc(x)}</p>`).join('')}
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 28px"><tr><td style="background:#1d5fe0;border-radius:10px">
      <a href="${link}" style="display:inline-block;padding:14px 26px;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">${esc(t.knop)} &rarr;</a>
    </td></tr></table>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#5b6b82">${esc(t.dringend)} <a href="tel:${TEL}" style="color:#1d5fe0;text-decoration:none;font-weight:600;white-space:nowrap">${TEL_TEKST}</a>. ${esc(t.antwoord)}</p>
    <p style="margin:24px 0 0;font-size:16px;color:#0a2540">${esc(t.groet)}<br><strong>DigitalDirect</strong></p>
  </td></tr>
  <tr><td style="background:#f3f7fd;padding:20px 32px;text-align:center">
    <p style="margin:0 0 6px;font-size:13px;color:#5b6b82"><a href="${SITE}" style="color:#1d5fe0;text-decoration:none;font-weight:600">digitaldirect.be</a> &nbsp;·&nbsp; <a href="tel:${TEL}" style="color:#5b6b82;text-decoration:none">${TEL_TEKST}</a></p>
    <p style="margin:0;font-size:12px;color:#8a97a8">${esc(t.voet)}</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const tekst = [t.hallo(voornaam), '', t.intro[s], '', ...rijen.map(([a, b]) => `${a}: ${b}`), '', t.stappenKop, ...t.stappen[s].map((x, i) => `${i + 1}. ${x}`), '',
    `${t.knop}: ${link}`, '', `${t.dringend} ${TEL_TEKST}. ${t.antwoord}`, '', t.groet, 'DigitalDirect', SITE].join('\n');
  return { onderwerp, html, tekst };
}

// ---------- Bevestiging van een Google Review NFC-bestelling (NL/EN/FR) ----------
const N = {
  nl: {
    onderwerp: id => `Je bestelling NFC-stickers is ontvangen (#${id})`, voorkop: 'We hebben je bestelling goed ontvangen.', ontvangen: 'Bestelling ontvangen',
    kop: 'Bedankt voor je bestelling!', hallo: n => `Hallo ${n},`,
    intro: 'We hebben je bestelling van Google Review NFC-stickers goed ontvangen. Je hoeft nu nog niets te betalen: we controleren eerst je gegevens en sturen je dan de betaalgegevens.',
    nr: 'Bestelling', bedrijf: 'Bedrijf', aantal: 'Stickers', pakketten: 'Pakketten', bedrag: 'Totaal', verzend: 'waarvan verzending', adres: 'Levering', google: 'Google-profiel', geenGoogle: 'Zoeken we zelf op',
    stappenKop: 'Zo gaat het verder',
    stappen: ['We zoeken de juiste reviewlink van je Google Bedrijfsprofiel op en bevestigen je bestelling.', 'Je ontvangt de betaalgegevens. Na betaling testen we je stickers.', 'We versturen de stickers met een persoonlijke activatiecode. Daarmee koppel je ze zelf aan je reviewlink en volg je de openingen in je dashboard.'],
    betaaldIntro: 'Je betaling is ontvangen. Bedankt! We maken je stickers klaar.', betaaldLabel: 'Betaling ontvangen',
    stappenBetaald: ['We testen je stickers en maken ze klaar voor verzending.', 'Je ontvangt de stickers met een persoonlijke activatiecode.', 'Activeer ze op digitaldirect.be/nfc/activate/ en volg de openingen in je dashboard. De reviewlink kan je altijd zelf wijzigen.'],
    levertijd: t => `Verwachte levertijd: ${t}.`,
    onafh: 'DigitalDirect is een onafhankelijk bedrijf en niet verbonden aan Google. Vraag je klanten altijd om een eerlijke review, positief of negatief.',
    dringend: 'Vragen? Bel of WhatsApp', antwoord: 'Je kan ook gewoon op deze mail antwoorden.', groet: 'Tot snel,',
    voet: 'Je krijgt deze mail omdat je NFC-stickers bestelde op digitaldirect.be.', intl: 'nl-BE',
  },
  en: {
    onderwerp: id => `Your NFC sticker order has been received (#${id})`, voorkop: 'We have received your order.', ontvangen: 'Order received',
    kop: 'Thank you for your order!', hallo: n => `Hi ${n},`,
    intro: 'We have received your order for Google Review NFC stickers. You don’t need to pay anything yet: we first check your details and then send you the payment details.',
    nr: 'Order', bedrijf: 'Business', aantal: 'Stickers', pakketten: 'Packs', bedrag: 'Total', verzend: 'incl. shipping', adres: 'Delivery', google: 'Google profile', geenGoogle: 'We’ll look it up',
    stappenKop: 'What happens next',
    stappen: ['We look up the correct review link of your Google Business Profile and confirm your order.', 'You receive the payment details. After payment we test your stickers.', 'We ship the stickers with a personal activation code. With it you link them to your review link yourself and follow the opens in your dashboard.'],
    betaaldIntro: 'Your payment has been received. Thank you! We are preparing your stickers.', betaaldLabel: 'Payment received',
    stappenBetaald: ['We test your stickers and get them ready for shipping.', 'You receive the stickers with a personal activation code.', 'Activate them at digitaldirect.be/en/nfc/activate/ and follow the opens in your dashboard. You can change the review link yourself at any time.'],
    levertijd: t => `Expected delivery time: ${t}.`,
    onafh: 'DigitalDirect is an independent company and is not affiliated with Google. Always ask your customers for an honest review, positive or negative.',
    dringend: 'Questions? Call or WhatsApp', antwoord: 'You can also simply reply to this email.', groet: 'Speak soon,',
    voet: 'You receive this email because you ordered NFC stickers on digitaldirect.be.', intl: 'en-GB',
  },
  fr: {
    onderwerp: id => `Votre commande d’autocollants NFC est bien reçue (#${id})`, voorkop: 'Nous avons bien reçu votre commande.', ontvangen: 'Commande reçue',
    kop: 'Merci pour votre commande !', hallo: n => `Bonjour ${n},`,
    intro: 'Nous avons bien reçu votre commande d’autocollants Google Review NFC. Vous n’avez rien à payer pour l’instant : nous vérifions d’abord vos données, puis nous vous envoyons les informations de paiement.',
    nr: 'Commande', bedrijf: 'Entreprise', aantal: 'Autocollants', pakketten: 'Packs', bedrag: 'Total', verzend: 'dont livraison', adres: 'Livraison', google: 'Fiche Google', geenGoogle: 'Nous la cherchons',
    stappenKop: 'La suite',
    stappen: ['Nous cherchons le bon lien d’avis de votre fiche d’établissement Google et confirmons votre commande.', 'Vous recevez les informations de paiement. Après paiement, nous testons vos autocollants.', 'Nous envoyons les autocollants avec un code d’activation personnel. Vous les reliez vous-même à votre lien d’avis et suivez les ouvertures dans votre tableau de bord.'],
    betaaldIntro: 'Votre paiement a bien été reçu. Merci ! Nous préparons vos autocollants.', betaaldLabel: 'Paiement reçu',
    stappenBetaald: ['Nous testons vos autocollants et les préparons pour l’envoi.', 'Vous recevez les autocollants avec un code d’activation personnel.', 'Activez-les sur digitaldirect.be/fr/nfc/activate/ et suivez les ouvertures dans votre tableau de bord. Vous pouvez modifier le lien d’avis à tout moment.'],
    levertijd: t => `Délai de livraison prévu : ${t}.`,
    onafh: 'DigitalDirect est une entreprise indépendante, sans lien avec Google. Demandez toujours à vos clients un avis honnête, positif ou négatif.',
    dringend: 'Des questions ? Appelez ou envoyez un WhatsApp au', antwoord: 'Vous pouvez aussi répondre à cet e-mail.', groet: 'À bientôt,',
    voet: 'Vous recevez cet e-mail car vous avez commandé des autocollants NFC sur digitaldirect.be.', intl: 'fr-BE',
  },
};

export function nfcBevestiging({ id, naam, bedrijf, aantal, pakTekst, bedrag, verzend, adres, google, levertijd, taal, betaald = false }) {
  const t0 = N[taal] || N.nl, lang = N[taal] ? taal : 'nl';
  const t = betaald ? { ...t0, intro: t0.betaaldIntro, ontvangen: t0.betaaldLabel, stappen: t0.stappenBetaald } : t0;
  const euro = c => '€ ' + (c / 100).toLocaleString(t.intl, { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const voornaam = String(naam).trim().split(/\s+/)[0] || naam;
  const onderwerp = t.onderwerp(id);
  const rijen = [[t.nr, '#' + id], [t.bedrijf, bedrijf], [t.aantal, String(aantal)], [t.pakketten, pakTekst],
    [t.bedrag, euro(bedrag) + (verzend ? ` (${t.verzend} ${euro(verzend)})` : '')], [t.adres, adres.join(', ')], [t.google, google || t.geenGoogle]];
  const rij = (label, waarde) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e3ebf6;color:#5b6b82;font-size:14px;width:120px;vertical-align:top">${esc(label)}</td><td style="padding:10px 0;border-bottom:1px solid #e3ebf6;color:#0a2540;font-size:16px;font-weight:600;word-break:break-word">${esc(waarde)}</td></tr>`;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(onderwerp)}</title></head>
<body style="margin:0;padding:0;background:#eef3f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(t.voorkop)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:#0a2540;padding:28px 32px"><div style="font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.3px">Digital<span style="color:#3b82f6">Direct</span></div></td></tr>
  <tr><td style="background:#0a2540;padding:0 32px 32px">
    <div style="display:inline-block;background:#1d5fe0;color:#ffffff;font-size:13px;font-weight:600;padding:6px 12px;border-radius:99px">&#10003; ${esc(t.ontvangen)}</div>
    <h1 style="margin:16px 0 0;font-size:26px;line-height:1.25;color:#ffffff;font-weight:700">${esc(t.kop)}</h1>
  </td></tr>
  <tr><td style="padding:32px">
    <p style="margin:0 0 12px;font-size:17px;color:#0a2540;font-weight:600">${esc(t.hallo(voornaam))}</p>
    <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#334155">${esc(t.intro)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3ebf6;margin-bottom:24px">${rijen.map(([a, b]) => rij(a, b)).join('')}</table>
    <div style="background:#f3f7fd;border-radius:12px;padding:20px 22px;margin-bottom:24px">
      <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#0a2540">${esc(t.stappenKop)}</p>
      ${t.stappen.map((x, i) => `<p style="margin:0 0 8px;font-size:15px;line-height:1.5;color:#334155"><span style="color:#1d5fe0;font-weight:700">${i + 1}.</span>&nbsp; ${esc(x)}</p>`).join('')}
      ${levertijd ? `<p style="margin:8px 0 0;font-size:15px;color:#334155">${esc(t.levertijd(levertijd))}</p>` : ''}
    </div>
    <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#5b6b82">${esc(t.onafh)}</p>
    <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#5b6b82">${esc(t.dringend)} <a href="tel:${TEL}" style="color:#1d5fe0;text-decoration:none;font-weight:600;white-space:nowrap">${TEL_TEKST}</a>. ${esc(t.antwoord)}</p>
    <p style="margin:24px 0 0;font-size:16px;color:#0a2540">${esc(t.groet)}<br><strong>DigitalDirect</strong></p>
  </td></tr>
  <tr><td style="background:#f3f7fd;padding:20px 32px;text-align:center">
    <p style="margin:0 0 6px;font-size:13px;color:#5b6b82"><a href="${SITE}" style="color:#1d5fe0;text-decoration:none;font-weight:600">digitaldirect.be</a> &nbsp;·&nbsp; <a href="tel:${TEL}" style="color:#5b6b82;text-decoration:none">${TEL_TEKST}</a></p>
    <p style="margin:0;font-size:12px;color:#8a97a8">${esc(t.voet)}</p>
  </td></tr>
</table></td></tr></table></body></html>`;
  const tekst = [t.hallo(voornaam), '', t.intro, '', ...rijen.map(([a, b]) => `${a}: ${b}`), '', t.stappenKop, ...t.stappen.map((x, i) => `${i + 1}. ${x}`),
    levertijd ? t.levertijd(levertijd) : null, '', t.onafh, '', `${t.dringend} ${TEL_TEKST}. ${t.antwoord}`, '', t.groet, 'DigitalDirect', SITE].filter(x => x !== null).join('\n');
  return { onderwerp, html, tekst };
}

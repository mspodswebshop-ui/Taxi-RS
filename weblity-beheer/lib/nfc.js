// Google Review NFC: bestellingen via digitaldirect.be/google-nfc, voorraad en cijfers in het beheer.
// Openbaar: POST /api/nfc/bestelling (formulier). Beheer: /api/beheer/nfc/* (achter de login, zie server.js).
import { PRIJZEN_STANDAARD } from '../../digitaldirect-site/data/prijzen.mjs';
import { nfcPrijs, NFC_MAX, NFC_STATUSSEN, NFC_PAKKETTEN } from '../../digitaldirect-site/data/nfc.mjs';
import { stuurMail, stuurKlantMail } from './mail.js';
import { nfcBevestiging } from './mailsjabloon.js';
import { emailProbleem } from './emailcheck.js';
import { stripeActief, maakCheckout, controleerWebhook } from './stripe.js';

const TALEN = ['nl', 'en', 'fr'];
const LANDEN = ['België', 'Nederland', 'Luxemburg', 'Frankrijk', 'Duitsland'];
const M = {
  teVeel: { nl: 'Te veel bestellingen vanaf je verbinding. Probeer het later opnieuw of stuur een WhatsApp.', en: 'Too many orders from your connection. Please try again later or send a WhatsApp message.', fr: 'Trop de commandes depuis votre connexion. Réessayez plus tard ou envoyez un WhatsApp.' },
  bedrijf: { nl: 'Vul de naam van je bedrijf in.', en: 'Please enter your business name.', fr: 'Veuillez indiquer le nom de votre entreprise.' },
  naam: { nl: 'Vul de naam van de contactpersoon in.', en: 'Please enter the contact person’s name.', fr: 'Veuillez indiquer le nom de la personne de contact.' },
  email: { nl: 'Vul een geldig e-mailadres in.', en: 'Please enter a valid email address.', fr: 'Veuillez indiquer une adresse e-mail valide.' },
  emailDomein: { nl: 'Dit e-mailadres kan geen e-mail ontvangen. Controleer het even', en: 'This email address cannot receive email. Please check it', fr: 'Cette adresse ne peut pas recevoir d’e-mails. Veuillez la vérifier' },
  bedoel: { nl: 'Bedoel je', en: 'Did you mean', fr: 'Vouliez-vous dire' },
  telefoon: { nl: 'Vul een geldig telefoonnummer in.', en: 'Please enter a valid phone number.', fr: 'Veuillez indiquer un numéro de téléphone valide.' },
  google: { nl: 'Plak de link naar je Google Bedrijfsprofiel (of laat het veld leeg als je hem niet hebt).', en: 'Paste the link to your Google Business Profile (or leave it empty if you don’t have it).', fr: 'Collez le lien de votre fiche d’établissement Google (ou laissez vide si vous ne l’avez pas).' },
  aantal: { nl: `Kies hoeveel stickers je wil (1 tot ${NFC_MAX}).`, en: `Choose how many stickers you want (1 to ${NFC_MAX}).`, fr: `Choisissez le nombre d’autocollants (1 à ${NFC_MAX}).` },
  straat: { nl: 'Vul straat en huisnummer in.', en: 'Please enter street and number.', fr: 'Veuillez indiquer la rue et le numéro.' },
  postcode: { nl: 'Vul een geldige postcode in.', en: 'Please enter a valid postcode.', fr: 'Veuillez indiquer un code postal valide.' },
  gemeente: { nl: 'Vul de gemeente in.', en: 'Please enter the town or city.', fr: 'Veuillez indiquer la commune.' },
  land: { nl: 'Kies een land.', en: 'Please choose a country.', fr: 'Veuillez choisir un pays.' },
  akkoord: { nl: 'Geef toestemming om je gegevens te gebruiken voor deze bestelling.', en: 'Please agree to the use of your details for this order.', fr: 'Veuillez accepter l’utilisation de vos données pour cette commande.' },
  prijs: { nl: 'De prijs kon niet berekend worden. Neem even contact op.', en: 'The price could not be calculated. Please contact us.', fr: 'Le prix n’a pas pu être calculé. Veuillez nous contacter.' },
};

export const NFC_STANDAARD = { inkoop_cent: 0, verzend_cent: 0, levertijd: '', foto: '', foto_alt: '' };
// Wat de website mag zien (geen inkoopprijs).
export const nfcPubliek = v => ({ levertijd: v?.levertijd || '', foto: v?.foto || '', foto_alt: v?.foto_alt || '', verzend_cent: Number(v?.verzend_cent) || 0 });

export function registreerNfc(app, { db, tekst, rem, openbaar, stuurMelding, SITE_URL = 'https://digitaldirect.be' }) {
  const SITE = String(SITE_URL).replace(/\/+$/, '');
  const pogingRem = rem(20, 60 * 60_000);  // pogingen (ook met typfouten)
  const bestelRem = rem(5, 60 * 60_000);   // geslaagde bestellingen
  const geldigeEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  const isId = v => /^\d{1,15}$/.test(String(v));
  const datumOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  const beheerUrl = () => (process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '') + '/admin/#nfc';

  async function instelling(sleutel, standaard) {
    const { rows } = await db.query('SELECT waarde FROM instellingen WHERE sleutel = $1', [sleutel]);
    return rows[0] ? rows[0].waarde : standaard;
  }
  const prijzen = async () => ({ ...PRIJZEN_STANDAARD, ...((await instelling('prijzen', {})) || {}) });
  const nfcInst = async () => ({ ...NFC_STANDAARD, ...((await instelling('nfc', {})) || {}) });
  const googleOk = u => !u || (/^https:\/\/[^\s<>"']+$/i.test(u) && /(^|\.)((google\.[a-z.]{2,6})|goo\.gl|g\.page|g\.co|maps\.app\.goo\.gl)(\/|$)/i.test(new URL(u).hostname + '/'));

  // ======================================================== OPENBAAR: prijzen voor de calculator (live, na een prijswijziging)
  app.use('/api/publiek/nfc', openbaar);
  app.get('/api/publiek/nfc', async (req, res) => {
    const p = await prijzen(), i = await nfcInst();
    res.set('Cache-Control', 'public, max-age=300').json({
      pakketten: NFC_PAKKETTEN.map(x => ({ sleutel: x.sleutel, aantal: x.aantal, prijs: Number(p[x.sleutel]) || 0 })), max: NFC_MAX, verzend_cent: Number(i.verzend_cent) || 0,
    });
  });

  // ======================================================== OPENBAAR: bestelling
  app.use('/api/nfc/bestelling', openbaar);
  app.post('/api/nfc/bestelling', async (req, res) => {
    const b = req.body || {};
    const taal = TALEN.includes(b.taal) ? b.taal : 'nl';
    const fout = (k, veld) => res.status(400).json({ fout: M[k][taal], veld });
    // Spam: honingpot of te snel verstuurd → doen alsof het lukt, niets opslaan.
    if (tekst(b.fax, 100) || Number(b.ms) < 3000) return res.status(201).json({ ok: true });
    if (!pogingRem(req.ip)) return res.status(429).json({ fout: M.teVeel[taal] });

    const bedrijf = tekst(b.bedrijf, 120), naam = tekst(b.naam, 80), email = tekst(b.email, 120).toLowerCase(), telefoon = tekst(b.telefoon, 30);
    let google = tekst(b.google_link, 300);
    const aantal = Number(b.aantal);
    const straat = tekst(b.straat, 150), postcode = tekst(b.postcode, 12).toUpperCase(), gemeente = tekst(b.gemeente, 80);
    const land = LANDEN.includes(b.land) ? b.land : '';
    const opmerking = tekst(b.opmerking, 2000);

    if (bedrijf.length < 2) return fout('bedrijf', 'bedrijf');
    if (naam.length < 2) return fout('naam', 'naam');
    if (!geldigeEmail(email)) return fout('email', 'email');
    const probleem = await emailProbleem(email);
    if (probleem) return res.status(400).json({ fout: M.emailDomein[taal] + (probleem.suggestie ? ` (${M.bedoel[taal]} ${probleem.suggestie}?)` : '.'), veld: 'email' });
    if ((telefoon.match(/\d/g) || []).length < 8 || !/^[+\d][\d\s./()-]+$/.test(telefoon)) return fout('telefoon', 'telefoon');
    if (google && !/^https?:\/\//i.test(google)) google = 'https://' + google;
    try { if (!googleOk(google)) return fout('google', 'google_link'); } catch { return fout('google', 'google_link'); }
    if (!(Number.isInteger(aantal) && aantal >= 1 && aantal <= NFC_MAX)) return fout('aantal', 'aantal');
    if (straat.length < 3 || !/\d/.test(straat)) return fout('straat', 'straat');
    if (!/^[A-Z0-9][A-Z0-9 -]{2,10}$/.test(postcode)) return fout('postcode', 'postcode');
    if (gemeente.length < 2) return fout('gemeente', 'gemeente');
    if (!land) return fout('land', 'land');
    if (b.akkoord !== true) return fout('akkoord', 'akkoord');
    if (/<a\s|\[url=|https?:\/\/\S+.*https?:\/\/\S+/is.test(opmerking)) return res.status(201).json({ ok: true }); // linkspam

    if (!bestelRem(req.ip)) return res.status(429).json({ fout: M.teVeel[taal] });
    // De prijs wordt altijd hier berekend, nooit overgenomen uit de browser.
    const p = await prijzen(), inst = await nfcInst();
    const berekend = nfcPrijs(aantal, p);
    if (!berekend) return res.status(400).json({ fout: M.prijs[taal] });
    const verzend = Math.max(0, Number(inst.verzend_cent) || 0);
    const bedrag = berekend.totaal * 100 + verzend;
    const inkoop = Math.max(0, Number(inst.inkoop_cent) || 0) * aantal;
    const h = typeof b.herkomst === 'object' && b.herkomst ? b.herkomst : {};

    const { rows } = await db.query(
      `INSERT INTO nfc_bestellingen (bedrijf, naam, email, telefoon, google_link, aantal, pakketten, bedrag_cent, inkoop_cent, verzend_cent,
         straat, postcode, gemeente, land, opmerking, taal, bron, medium, campagne)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
      [bedrijf, naam, email, telefoon, google, aantal, JSON.stringify(berekend.pakketten), bedrag, inkoop, verzend,
        straat, postcode, gemeente, land, opmerking, taal, tekst(h.bron, 80), tekst(h.medium, 40), tekst(h.campagne, 80)]);
    const id = rows[0].id;
    for (const [k, n] of Object.entries(berekend.pakketten)) {
      const pk = NFC_PAKKETTEN.find(x => x.sleutel === k);
      await db.query('INSERT INTO nfc_bestelregels (bestelling_id, pakket, aantal, stickers, prijs_cent) VALUES ($1, $2, $3, $4, $5)',
        [id, k, n, pk.aantal * n, Math.round(Number(p[k]) * 100)]);
    }

    // Online betalen via Stripe Checkout (alleen als de sleutels ingesteld zijn). Lukt dat niet → gewone flow met overschrijving.
    let checkout = null;
    if (stripeActief()) {
      try {
        const woord = { nl: 'stickers', en: 'stickers', fr: 'autocollants' }[taal];
        const regels = Object.entries(berekend.pakketten).map(([k, n]) => {
          const pk = NFC_PAKKETTEN.find(x => x.sleutel === k);
          return { naam: `Google Review NFC – ${pk.aantal} ${pk.aantal === 1 ? woord.replace(/s$/, '') : woord}`, bedrag_cent: Math.round(Number(p[k]) * 100), aantal: n };
        });
        if (verzend) regels.push({ naam: { nl: 'Verzending', en: 'Shipping', fr: 'Livraison' }[taal], bedrag_cent: verzend, aantal: 1 });
        const voor = taal === 'nl' ? '' : taal + '/';
        const sessie = await maakCheckout({
          bestellingId: id, email, taal, regels, totaal_cent: bedrag,
          succesUrl: `${SITE}/${voor}google-nfc/?betaling=ok&sessie={CHECKOUT_SESSION_ID}#bestellen`,
          annuleerUrl: `${SITE}/${voor}google-nfc/?betaling=geannuleerd&bestelling=${id}#bestellen`,
        });
        await db.query(`UPDATE nfc_bestellingen SET stripe_sessie = $2, betaling = 'stripe' WHERE id = $1`, [id, sessie.id]);
        checkout = sessie.url;
      } catch (err) { console.error('Stripe Checkout mislukt (bestelling blijft manueel):', err.message); }
    }

    stuurMelding('Nieuwe NFC-bestelling', `${bedrijf} · ${aantal} stickers · ${euroTekst(bedrag)}${checkout ? ' · wacht op online betaling' : ''}`).catch(() => {});
    const best = { id, bedrijf, naam, email, telefoon, google_link: google, aantal, pakketten: berekend.pakketten, bedrag_cent: bedrag, verzend_cent: verzend,
      straat, postcode, gemeente, land, opmerking, taal, bron: tekst(h.bron, 80), medium: tekst(h.medium, 40) };
    mailEigenaar(best, checkout ? 'Wacht op online betaling (Stripe). Je krijgt een tweede mail zodra de betaling bevestigd is.' : 'Betaling via overschrijving: stuur de klant de betaalgegevens.');
    // Bij online betalen krijgt de klant pas een bevestiging na de echte betaling (webhook).
    if (!checkout) mailKlant(best, inst, false);
    res.status(201).json({ ok: true, id, bedrag_cent: bedrag, ...(checkout ? { checkout_url: checkout } : {}) });
  });

  const euroTekst = c => '€ ' + (c / 100).toLocaleString('nl-BE', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const pakIn = (pakketten, woord) => Object.entries(pakketten || {}).map(([k, n]) => `${n} × ${NFC_PAKKETTEN.find(x => x.sleutel === k)?.aantal ?? '?'} ${woord}`).join(' + ');
  function mailEigenaar(b, betaalregel, onderwerpVoor = 'NFC-bestelling') {
    stuurMail({
      onderwerp: `${onderwerpVoor} #${b.id}: ${b.aantal} stickers voor ${b.bedrijf}`,
      antwoordAan: b.email,
      tekst: [
        `${onderwerpVoor} Google Review NFC #${b.id} via digitaldirect.be (${String(b.taal).toUpperCase()})`, '',
        betaalregel, '',
        `Bedrijf: ${b.bedrijf}`, `Contactpersoon: ${b.naam}`, `E-mail: ${b.email}`, `Telefoon: ${b.telefoon}`,
        `Google Bedrijfsprofiel: ${b.google_link || '(niet ingevuld — zelf opzoeken)'}`, '',
        `Aantal stickers: ${b.aantal} (${pakIn(b.pakketten, 'sticker(s)')})`, `Bedrag: ${euroTekst(b.bedrag_cent)}${b.verzend_cent ? ` (waarvan verzending ${euroTekst(b.verzend_cent)})` : ''}`, '',
        'Leveringsadres:', b.straat, `${b.postcode} ${b.gemeente}`, b.land, '',
        b.opmerking ? `Opmerking:\n${b.opmerking}\n` : null,
        b.bron ? `Bron: ${b.bron}${b.medium ? ' / ' + b.medium : ''}` : null,
        `Open in het beheer: ${beheerUrl()}`,
      ].filter(x => x !== null).join('\n'),
    }).catch(err => console.error('E-mail mislukt:', err.message));
  }
  function mailKlant(b, inst, betaald) {
    stuurKlantMail({ aan: b.email, ...nfcBevestiging({ id: b.id, naam: b.naam, bedrijf: b.bedrijf, aantal: b.aantal, pakTekst: pakIn(b.pakketten, b.taal === 'fr' ? 'autocollant(s)' : 'sticker(s)'),
      bedrag: b.bedrag_cent, verzend: b.verzend_cent, adres: [b.straat, `${b.postcode} ${b.gemeente}`, b.land], google: b.google_link, levertijd: inst.levertijd, taal: b.taal, betaald }) })
      .catch(err => console.error('Bevestigingsmail mislukt:', err.message));
  }

  // ======================================================== STRIPE: webhook (ruwe body, handtekening verplicht)
  app.post('/api/stripe/webhook', async (req, res) => {
    const ev = controleerWebhook(req.body, req.headers['stripe-signature']);
    if (!ev) return res.status(400).send('Ongeldige handtekening');
    if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type)) return res.json({ ontvangen: true });
    const s = ev.data?.object || {};
    const id = Number(s.metadata?.bestelling_id || s.client_reference_id);
    if (s.payment_status !== 'paid' || !Number.isInteger(id)) return res.json({ ontvangen: true });
    // Alles opnieuw controleren tegen onze eigen database: sessie, bedrag en munt. Idempotent dankzij "betaald_op IS NULL".
    const { rows: [b] } = await db.query(
      `UPDATE nfc_bestellingen SET status = CASE WHEN status IN ('nieuw', 'bevestigd') THEN 'betaald' ELSE status END, betaald_op = (now() AT TIME ZONE 'Europe/Brussels')::date, bijgewerkt = now()
        WHERE id = $1 AND stripe_sessie = $2 AND bedrag_cent = $3 AND $4 = 'eur' AND betaald_op IS NULL AND status <> 'geannuleerd' RETURNING *`,
      [id, String(s.id || ''), Number(s.amount_total), String(s.currency || '')]);
    if (!b) {
      const { rows: [bestaat] } = await db.query('SELECT betaald_op, stripe_sessie, bedrag_cent FROM nfc_bestellingen WHERE id = $1', [id]);
      if (!bestaat?.betaald_op) console.error(`Stripe-webhook voor bestelling ${id} komt niet overeen (sessie/bedrag/status) — niet als betaald gemarkeerd.`);
      return res.json({ ontvangen: true });
    }
    stuurMelding('NFC-betaling ontvangen', `${b.bedrijf} · ${euroTekst(b.bedrag_cent)}`).catch(() => {});
    mailEigenaar(b, `Online betaald via Stripe (${s.id}). Bestelling staat nu op "betaald".`, 'Betaald: NFC-bestelling');
    mailKlant(b, await nfcInst(), true);
    res.json({ ontvangen: true });
  });

  // Status voor de bedankpagina na Stripe (de sessie-ID is lang en onvoorspelbaar; er komt geen persoonsgegeven terug).
  app.use('/api/nfc/betaling', openbaar);
  app.get('/api/nfc/betaling/:sessie', async (req, res) => {
    const sessie = String(req.params.sessie);
    if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sessie)) return res.status(400).json({ fout: 'Ongeldig.' });
    const { rows: [b] } = await db.query('SELECT id, betaald_op FROM nfc_bestellingen WHERE stripe_sessie = $1', [sessie]);
    res.set('Cache-Control', 'no-store').json(b ? { id: b.id, betaald: Boolean(b.betaald_op) } : { betaald: false });
  });

  // ======================================================== BEHEER
  const VELDEN = `id, aangemaakt, bijgewerkt, status, bedrijf, naam, email, telefoon, google_link, aantal, pakketten, bedrag_cent, inkoop_cent, verzend_cent,
    straat, postcode, gemeente, land, opmerking, notitie, taal, geprogrammeerd, betaald_op, verzonden_op, track, afgeboekt, bron, medium, campagne, betaling, stripe_sessie`;
  const voorraad = async (c = db) => (await c.query('SELECT COALESCE(sum(aantal),0)::int AS n FROM nfc_voorraad')).rows[0].n;

  app.get('/api/beheer/nfc', async (req, res) => {
    const [best, mut, inst, maanden] = await Promise.all([
      db.query(`SELECT ${VELDEN} FROM nfc_bestellingen ORDER BY aangemaakt DESC LIMIT 1000`),
      db.query('SELECT id, tijd, aantal, reden, kost_cent, bestelling_id FROM nfc_voorraad ORDER BY tijd DESC LIMIT 200'),
      nfcInst(),
      // Verkopen per maand: alleen bestellingen die betaald zijn (of verder), op datum van betaling.
      db.query(`SELECT to_char(date_trunc('month', COALESCE(betaald_op::timestamptz, aangemaakt)), 'YYYY-MM') AS maand,
                  count(*)::int AS bestellingen, sum(aantal)::int AS stickers, sum(bedrag_cent)::int AS omzet, sum(inkoop_cent)::int AS kost
                FROM nfc_bestellingen WHERE status IN ('betaald','geprogrammeerd','verzonden','afgerond')
                  AND COALESCE(betaald_op::timestamptz, aangemaakt) >= date_trunc('month', now()) - interval '11 months'
                GROUP BY 1 ORDER BY 1`),
    ]);
    const betaald = best.rows.filter(r => ['betaald', 'geprogrammeerd', 'verzonden', 'afgerond'].includes(r.status));
    const som = (a, k) => a.reduce((t, r) => t + (Number(r[k]) || 0), 0);
    const inkoopVoorraad = (await db.query('SELECT COALESCE(sum(kost_cent),0)::int AS k FROM nfc_voorraad WHERE aantal > 0')).rows[0].k;
    res.json({
      bestellingen: best.rows, mutaties: mut.rows, instellingen: inst, statussen: NFC_STATUSSEN, voorraad: await voorraad(),
      maanden: maanden.rows,
      totaal: {
        omzet_cent: som(betaald, 'bedrag_cent'), kost_cent: som(betaald, 'inkoop_cent'), winst_cent: som(betaald, 'bedrag_cent') - som(betaald, 'inkoop_cent'),
        open_cent: som(best.rows.filter(r => ['nieuw', 'bevestigd'].includes(r.status)), 'bedrag_cent'),
        stickers: som(betaald, 'aantal'), bestellingen: betaald.length, inkoop_voorraad_cent: inkoopVoorraad,
        te_programmeren: best.rows.filter(r => ['bevestigd', 'betaald'].includes(r.status) && !r.geprogrammeerd).length,
      },
    });
  });

  app.patch('/api/beheer/nfc/:id', async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig nummer.' });
    const b = req.body || {};
    const c = await db.connect();
    try {
      await c.query('BEGIN');
      const { rows: [oud] } = await c.query('SELECT * FROM nfc_bestellingen WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!oud) { await c.query('ROLLBACK'); return res.status(404).json({ fout: 'Bestelling niet gevonden.' }); }
      const n = { ...oud };
      if (b.status !== undefined) { if (!NFC_STATUSSEN.includes(b.status)) throw new Error('Onbekende status.'); n.status = b.status; }
      for (const [k, max] of [['notitie', 4000], ['track', 200], ['google_link', 300], ['telefoon', 30], ['straat', 150], ['postcode', 12], ['gemeente', 80]]) {
        if (b[k] !== undefined) n[k] = tekst(b[k], max);
      }
      if (n.google_link && n.google_link !== oud.google_link && !/^https:\/\/\S+$/.test(n.google_link)) throw new Error('De Google-link moet met https:// beginnen.');
      for (const k of ['bedrag_cent', 'inkoop_cent']) {
        if (b[k] !== undefined) { const g = Number(b[k]); if (!Number.isInteger(g) || g < 0 || g > 1e9) throw new Error('Ongeldig bedrag.'); n[k] = g; }
      }
      if (b.geprogrammeerd !== undefined) n.geprogrammeerd = b.geprogrammeerd === true;
      const vandaag = new Date().toISOString().slice(0, 10);
      for (const k of ['betaald_op', 'verzonden_op']) {
        if (b[k] !== undefined) { if (b[k] && !datumOk(b[k])) throw new Error('Ongeldige datum.'); n[k] = b[k] || null; }
      }
      // Statusstappen vullen de bijhorende velden in als die nog leeg zijn.
      const stap = s => NFC_STATUSSEN.indexOf(s);
      if (n.status !== 'geannuleerd') {
        if (stap(n.status) >= stap('betaald') && !n.betaald_op) n.betaald_op = vandaag;
        if (stap(n.status) >= stap('geprogrammeerd')) n.geprogrammeerd = true;
        if (stap(n.status) >= stap('verzonden') && !n.verzonden_op) n.verzonden_op = vandaag;
      }
      // Voorraad: één keer afboeken zodra de stickers geprogrammeerd zijn; terugboeken bij annulering.
      if (n.geprogrammeerd && !oud.afgeboekt && n.status !== 'geannuleerd') {
        // Nog geen inkoopkost bekend (bv. besteld voor je de inkoopprijs invulde): nu invullen met de huidige prijs per sticker.
        if (!n.inkoop_cent) n.inkoop_cent = Math.max(0, Number((await nfcInst()).inkoop_cent) || 0) * oud.aantal;
        await c.query('INSERT INTO nfc_voorraad (aantal, reden, bestelling_id) VALUES ($1, $2, $3)', [-oud.aantal, `Bestelling #${oud.id} (${oud.bedrijf})`, oud.id]);
        n.afgeboekt = true;
      } else if (n.status === 'geannuleerd' && oud.afgeboekt) {
        await c.query('INSERT INTO nfc_voorraad (aantal, reden, bestelling_id) VALUES ($1, $2, $3)', [oud.aantal, `Terug: bestelling #${oud.id} geannuleerd`, oud.id]);
        n.afgeboekt = false;
      }
      await c.query(`UPDATE nfc_bestellingen SET status=$2, notitie=$3, track=$4, google_link=$5, telefoon=$6, straat=$7, postcode=$8, gemeente=$9,
          bedrag_cent=$10, inkoop_cent=$11, geprogrammeerd=$12, betaald_op=$13, verzonden_op=$14, afgeboekt=$15, bijgewerkt=now() WHERE id=$1`,
        [oud.id, n.status, n.notitie, n.track, n.google_link, n.telefoon, n.straat, n.postcode, n.gemeente, n.bedrag_cent, n.inkoop_cent,
          n.geprogrammeerd, n.betaald_op, n.verzonden_op, n.afgeboekt]);
      await c.query('COMMIT');
      res.json({ ok: true, voorraad: await voorraad() });
    } catch (err) {
      await c.query('ROLLBACK').catch(() => {});
      res.status(400).json({ fout: err.message });
    } finally { c.release(); }
  });

  app.delete('/api/beheer/nfc/:id', async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig nummer.' });
    const { rows: [r] } = await db.query('SELECT afgeboekt, aantal FROM nfc_bestellingen WHERE id = $1', [req.params.id]);
    if (!r) return res.status(404).json({ fout: 'Bestelling niet gevonden.' });
    if (r.afgeboekt) await db.query('INSERT INTO nfc_voorraad (aantal, reden) VALUES ($1, $2)', [r.aantal, `Terug: bestelling #${req.params.id} verwijderd`]);
    await db.query('DELETE FROM nfc_bestellingen WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  });

  // Voorraad aanpassen: inkoop (+), correctie (+/−). Kost is wat je voor die stickers betaalde.
  app.post('/api/beheer/nfc/voorraad', async (req, res) => {
    const b = req.body || {};
    const aantal = Number(b.aantal), kost = b.kost_cent === undefined || b.kost_cent === '' ? 0 : Number(b.kost_cent);
    if (!Number.isInteger(aantal) || aantal === 0 || Math.abs(aantal) > 100_000) return res.status(400).json({ fout: 'Vul een aantal in (bv. 50 of -2).' });
    if (!Number.isInteger(kost) || kost < 0 || kost > 1e9) return res.status(400).json({ fout: 'Ongeldige kostprijs.' });
    await db.query('INSERT INTO nfc_voorraad (aantal, reden, kost_cent) VALUES ($1, $2, $3)', [aantal, tekst(b.reden, 200) || (aantal > 0 ? 'Inkoop' : 'Correctie'), kost]);
    res.json({ ok: true, voorraad: await voorraad() });
  });

  app.put('/api/beheer/nfc/instellingen', async (req, res) => {
    const b = req.body || {};
    const inkoop = Number(b.inkoop_cent), verzend = Number(b.verzend_cent);
    if (!Number.isInteger(inkoop) || inkoop < 0 || inkoop > 100_000) return res.status(400).json({ fout: 'Ongeldige inkoopprijs per sticker.' });
    if (!Number.isInteger(verzend) || verzend < 0 || verzend > 100_000) return res.status(400).json({ fout: 'Ongeldige verzendkost.' });
    const foto = tekst(b.foto, 300);
    if (foto && !/^https:\/\/[^\s<>"']+\.(jpe?g|png|webp|avif)(\?\S*)?$/i.test(foto)) return res.status(400).json({ fout: 'De foto moet een https-link naar een .jpg, .png, .webp of .avif zijn.' });
    const waarde = { inkoop_cent: inkoop, verzend_cent: verzend, levertijd: tekst(b.levertijd, 120), foto, foto_alt: tekst(b.foto_alt, 160) };
    await db.query(`INSERT INTO instellingen (sleutel, waarde, bijgewerkt) VALUES ('nfc', $1, now())
      ON CONFLICT (sleutel) DO UPDATE SET waarde = EXCLUDED.waarde, bijgewerkt = now()`, [JSON.stringify(waarde)]);
    res.json({ ok: true, waarde });
  });
}

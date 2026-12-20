// DigitalDirect v2: leads & CRM, CMS, maandrapport, SEO-dashboard en publiceren.
// Alle /api/beheer/*-routes zitten achter de login (alleenBeheerder in server.js).
import express from 'express';
import { DIENSTEN } from '../../digitaldirect-site/data/diensten.mjs';
import { PRIJZEN_STANDAARD, PRIJS_LABELS } from '../../digitaldirect-site/data/prijzen.mjs';
import * as google from './google.js';
import { stuurMail, mailStatus, stuurKlantMail, klantMailMogelijk } from './mail.js';
import { boekingBevestiging, aanvraagBevestiging } from './mailsjabloon.js';
import { cfg, zetKoppeling, wisKoppeling, koppelingOverzicht } from './config.js';
import { audit, aanbevelingen } from './audit.js';
import { emailProbleem } from './emailcheck.js';
import { nfcPubliek } from './nfc.js';
import { publiekeTags } from './nfc-tags.js';

export const LEAD_STATUSSEN = ['nieuw', 'gecontacteerd', 'offerte', 'aanvaard', 'afgerond', 'verloren'];
const LEAD_SOORTEN = ['offerte', 'audit', 'contact', 'gesprek', 'handmatig'];
const DIENST_IDS = [...DIENSTEN.map(d => d.id), 'anders'];
const DIENST_NAAM = Object.fromEntries([...DIENSTEN.map(d => [d.id, d.nl.naam]), ['anders', 'Nog niet zeker']]);
const BUDGETTEN = ['Minder dan € 250', '€ 250 – € 500', '€ 500 – € 1.000', '€ 1.000 – € 2.500', 'Meer dan € 2.500', 'Nog niet zeker'];
const TIJDLIJNEN = ['Zo snel mogelijk', 'Binnen 1 maand', 'Binnen 3 maanden', 'Nog niet zeker'];
const ZOEKMACHINES = ['Google', 'Bing', 'DuckDuckGo'];
const TALEN = ['nl', 'en', 'fr'];

const M = {
  teVeel: { nl: 'Te veel aanvragen vanaf je verbinding. Probeer het later opnieuw of stuur een WhatsApp.', en: 'Too many requests from your connection. Please try again later or send a WhatsApp message.', fr: 'Trop de demandes depuis votre connexion. Réessayez plus tard ou envoyez un WhatsApp.' },
  naam: { nl: 'Vul je naam in.', en: 'Please enter your name.', fr: 'Veuillez indiquer votre nom.' },
  email: { nl: 'Vul een geldig e-mailadres in.', en: 'Please enter a valid email address.', fr: 'Veuillez indiquer une adresse e-mail valide.' },
  emailDomein: { nl: 'Dit e-mailadres kan geen e-mail ontvangen. Controleer het even', en: 'This email address cannot receive email. Please check it', fr: 'Cette adresse ne peut pas recevoir d’e-mails. Veuillez la vérifier' },
  bedoel: { nl: 'Bedoel je', en: 'Did you mean', fr: 'Vouliez-vous dire' },
  telefoon: { nl: 'Dat telefoonnummer lijkt niet te kloppen.', en: 'That phone number does not look right.', fr: 'Ce numéro de téléphone ne semble pas correct.' },
  dienst: { nl: 'Kies een dienst.', en: 'Please choose a service.', fr: 'Veuillez choisir un service.' },
  budget: { nl: 'Kies een budget.', en: 'Please choose a budget.', fr: 'Veuillez choisir un budget.' },
  website: { nl: 'Vul het adres van je website in.', en: 'Please enter your website address.', fr: 'Veuillez indiquer l’adresse de votre site.' },
  bericht: { nl: 'Beschrijf je vraag in minstens 20 tekens.', en: 'Please describe your request in at least 20 characters.', fr: 'Veuillez décrire votre demande en au moins 20 caractères.' },
  bedrijf: { nl: 'Vul de naam van je bedrijf in.', en: 'Please enter your business name.', fr: 'Veuillez indiquer le nom de votre entreprise.' },
  aantal: { nl: 'Kies hoeveel kaarten je wil (1 tot 100).', en: 'Choose how many cards you want (1 to 100).', fr: 'Choisissez le nombre de cartes (1 à 100).' },
  akkoord: { nl: 'Geef toestemming om je gegevens te gebruiken voor dit antwoord.', en: 'Please agree to the use of your details for this reply.', fr: 'Veuillez accepter l’utilisation de vos données pour cette réponse.' },
};

export function registreerV2(app, { db, tekst, rem, nu, plusDagen, openbaar, stuurMelding, SITE_URL }) {
  google.gebruikDb(db);
  const leadRem = rem(5, 60 * 60_000);
  const publiceerRem = rem(6, 10 * 60_000);
  const isId = v => /^\d{1,15}$/.test(String(v));
  const geldigeEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  const datumOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

  async function instelling(sleutel, standaard) {
    const { rows } = await db.query('SELECT waarde FROM instellingen WHERE sleutel = $1', [sleutel]);
    return rows[0] ? rows[0].waarde : standaard;
  }

  // ======================================================== OPENBAAR: leads
  app.use('/api/leads', openbaar);
  app.post('/api/leads', async (req, res) => {
    const b = req.body || {};
    const taal = TALEN.includes(b.taal) ? b.taal : 'nl';
    const fout = (k, veld) => res.status(400).json({ fout: M[k][taal], veld });
    // Spam: honingpot ingevuld of formulier in minder dan 3 seconden verstuurd → doen alsof het lukt.
    if (tekst(b.fax, 100) || Number(b.ms) < 3000) return res.status(201).json({ ok: true });
    if (!leadRem(req.ip)) return res.status(429).json({ fout: M.teVeel[taal] });
    const soort = ['offerte', 'audit', 'contact', 'reviewkaart'].includes(b.soort) ? b.soort : 'contact';
    const naam = tekst(b.naam, 80), email = tekst(b.email, 120).toLowerCase(), telefoon = tekst(b.telefoon, 30);
    const bedrijf = tekst(b.bedrijf, 120), website = tekst(b.website, 200);
    const aantal = Number(b.aantal);
    let bericht = tekst(b.bericht, 4000);
    const dienst = tekst(b.dienst, 30), budgetI = Number(b.budget), tijdlijnI = b.tijdlijn === '' || b.tijdlijn == null ? -1 : Number(b.tijdlijn);
    if (naam.length < 2) return fout('naam', 'naam');
    if (!geldigeEmail(email)) return fout('email', 'email');
    const probleem = await emailProbleem(email);
    if (probleem) return res.status(400).json({ fout: M.emailDomein[taal] + (probleem.suggestie ? ` (${M.bedoel[taal]} ${probleem.suggestie}?)` : '.'), veld: 'email' });
    if (telefoon && ((telefoon.match(/\d/g) || []).length < 8 || !/^[+\d][\d\s./()-]+$/.test(telefoon))) return fout('telefoon', 'telefoon');
    if (soort === 'offerte') {
      if (!DIENST_IDS.includes(dienst)) return fout('dienst', 'dienst');
      if (!(Number.isInteger(budgetI) && budgetI >= 0 && budgetI < BUDGETTEN.length)) return fout('budget', 'budget');
    }
    if (soort === 'audit' && !/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(website)) return fout('website', 'website');
    if (soort === 'reviewkaart') {
      if (bedrijf.length < 2) return fout('bedrijf', 'bedrijf');
      if (!(Number.isInteger(aantal) && aantal >= 1 && aantal <= 100)) return fout('aantal', 'aantal');
      bericht = `Aantal kaarten: ${aantal}${bericht ? '\n\n' + bericht : ''}`;
    }
    if (soort !== 'audit' && soort !== 'reviewkaart' && bericht.length < 20) return fout('bericht', 'bericht');
    if (b.akkoord !== true) return fout('akkoord', 'akkoord');
    if (/<a\s|\[url=|https?:\/\/\S+.*https?:\/\/\S+.*https?:\/\//is.test(bericht)) return res.status(201).json({ ok: true }); // linkspam

    const h = typeof b.herkomst === 'object' && b.herkomst ? b.herkomst : {};
    const raming = Number.isFinite(Number(b.raming)) && Number(b.raming) > 0 ? String(Math.round(Number(b.raming))) : '';
    const { rows } = await db.query(
      `INSERT INTO leads (soort, naam, email, telefoon, bedrijf, website, dienst, budget, tijdlijn, bericht, taal, pagina, bron, medium, campagne, landing, raming)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
      [soort, naam, email, telefoon, bedrijf, website, soort === 'offerte' ? dienst : '', soort === 'offerte' ? BUDGETTEN[budgetI] : '',
        TIJDLIJNEN[tijdlijnI] || '', bericht, taal, tekst(b.pagina, 200), tekst(h.bron, 80), tekst(h.medium, 40), tekst(h.campagne, 80), tekst(h.landing, 200), raming]);
    const id = rows[0].id;
    const soortNaam = { offerte: 'Offerteaanvraag', audit: 'Gratis audit', contact: 'Contactbericht', reviewkaart: 'Bestelling reviewkaart' }[soort];
    // Pushmelding zonder persoonsgegevens; de e-mail gaat alleen naar jezelf.
    stuurMelding(`Nieuwe ${soortNaam.toLowerCase()}`, `${naam}${bedrijf ? ' · ' + bedrijf : ''} · ${taal.toUpperCase()}${dienst ? '\n' + (DIENST_NAAM[dienst] || dienst) : ''}`).catch(() => {});
    stuurMail({
      onderwerp: `${soortNaam}: ${naam}${bedrijf ? ' (' + bedrijf + ')' : ''}`,
      antwoordAan: email,
      tekst: [
        `${soortNaam} #${id} via ${soort === 'reviewkaart' ? 'de reviewkaart-site' : 'de website'} (${taal.toUpperCase()})`, '',
        `Naam: ${naam}`, `E-mail: ${email}`, telefoon ? `Telefoon: ${telefoon}` : null, bedrijf ? `Bedrijf: ${bedrijf}` : null, website ? `Website: ${website}` : null,
        dienst ? `Dienst: ${DIENST_NAAM[dienst] || dienst}` : null, soort === 'offerte' ? `Budget: ${BUDGETTEN[budgetI]}` : null, TIJDLIJNEN[tijdlijnI] ? `Timing: ${TIJDLIJNEN[tijdlijnI]}` : null,
        raming ? `Raming calculator: € ${raming}` : null, h.bron ? `Bron: ${tekst(h.bron, 80)}${h.medium ? ' / ' + tekst(h.medium, 40) : ''}` : null, '',
        bericht, '', `Open in het beheer: ${(process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '')}/admin/#leads/${id}`,
      ].filter(x => x !== null).join('\n'),
    }).catch(err => console.error('E-mail mislukt:', err.message));
    // Bevestiging naar de klant zelf, in de taal van het formulier.
    const dienstNaamT = soort === 'offerte' && dienst ? (DIENSTEN.find(d => d.id === dienst)?.[taal]?.naam || DIENST_NAAM[dienst] || dienst) : '';
    stuurKlantMail({ aan: email, ...aanvraagBevestiging({ id, naam, soort, dienstNaam: dienstNaamT, website: soort === 'audit' || soort === 'reviewkaart' ? website : '', taal }) })
      .catch(err => console.error('Bevestigingsmail mislukt:', err.message));
    res.status(201).json({ ok: true });
  });

  // ======================================================== OPENBAAR: prijs van de reviewkaart (aparte site)
  app.use('/api/publiek/reviewkaart', openbaar);
  app.get('/api/publiek/reviewkaart', async (req, res) => {
    const eigen = (await instelling('prijzen', {})) || {};
    const p = Number(eigen.reviewkaart ?? PRIJZEN_STANDAARD.reviewkaart);
    res.set('Cache-Control', 'public, max-age=300').json({ prijs: Number.isFinite(p) && p > 0 ? Math.round(p) : 0 });
  });

  // ======================================================== OPENBAAR: CMS voor de bouw van de site
  app.get('/api/publiek/cms', async (req, res) => {
    const [inst, paginas, alts, blog, landings, redirects, reviews, nfcTags] = await Promise.all([
      db.query("SELECT sleutel, waarde FROM instellingen WHERE sleutel IN ('prijzen','ga4_id','google_verificatie','bedrijf','nfc')"),
      db.query('SELECT pad, titel, beschrijving, focus, links FROM cms_paginas'),
      db.query('SELECT sleutel, alt FROM cms_alts'),
      db.query(`SELECT taal, slug, titel, seo_titel, beschrijving, inhoud, afbeelding, afbeelding_alt, focus, groep, gepubliceerd_op, bijgewerkt AS bijgewerkt_op
                  FROM blog WHERE status = 'gepubliceerd' AND gepubliceerd_op <= now() ORDER BY gepubliceerd_op DESC`),
      db.query(`SELECT taal, slug, titel, beschrijving, h1, intro, inhoud, dienst, focus FROM landings WHERE status = 'gepubliceerd'`),
      db.query('SELECT van, naar FROM redirects ORDER BY van'),
      db.query('SELECT naam, bedrijf, tekst, taal FROM reviews WHERE zichtbaar AND toestemming ORDER BY aangemaakt DESC'),
      publiekeTags(db),
    ]);
    const leeg = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && !(Array.isArray(v) && !v.length)));
    res.set('Cache-Control', 'no-store').json({
      versie: 2,
      instellingen: Object.fromEntries(inst.rows.map(r => [r.sleutel, r.sleutel === 'nfc' ? nfcPubliek(r.waarde) : r.waarde])),
      paginas: Object.fromEntries(paginas.rows.map(r => [r.pad, leeg({ titel: r.titel, beschrijving: r.beschrijving, focus: r.focus, links: r.links })])),
      alts: Object.fromEntries(alts.rows.map(r => [r.sleutel, r.alt])),
      blog: blog.rows, landings: landings.rows, redirects: redirects.rows, reviews: reviews.rows, nfcTags,
    });
  });

  // ======================================================== BEHEER: leads & CRM
  const LEAD_VELDEN = `l.id, l.aangemaakt, l.bijgewerkt, l.soort, l.status, l.naam, l.email, l.telefoon, l.bedrijf, l.website, l.dienst, l.budget, l.tijdlijn,
    l.bericht, l.taal, l.pagina, l.bron, l.medium, l.campagne, l.landing, l.raming, l.offerte_cent, l.opvolgen, l.gewonnen_op, l.afgerond_op, l.verloren_reden, l.boeking_id,
    COALESCE((SELECT sum(i.bedrag_cent) FROM inkomsten i WHERE i.lead_id = l.id), 0)::int AS omzet_cent`;

  app.get('/api/beheer/leads', async (req, res) => {
    const { rows } = await db.query(`SELECT ${LEAD_VELDEN} FROM leads l ORDER BY l.aangemaakt DESC LIMIT 2000`);
    res.set('Cache-Control', 'no-store').json({ vandaag: nu().datum, leads: rows, statussen: LEAD_STATUSSEN, diensten: DIENST_NAAM, budgetten: BUDGETTEN });
  });

  app.get('/api/beheer/leads/:id', async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldige lead.' });
    const [{ rows: [lead] }, notities, inkomsten] = await Promise.all([
      db.query(`SELECT ${LEAD_VELDEN} FROM leads l WHERE l.id = $1`, [req.params.id]),
      db.query('SELECT id, tijd, tekst FROM lead_notities WHERE lead_id = $1 ORDER BY tijd DESC', [req.params.id]),
      db.query('SELECT id, datum, omschrijving, bedrag_cent FROM inkomsten WHERE lead_id = $1 ORDER BY datum DESC', [req.params.id]),
    ]);
    if (!lead) return res.status(404).json({ fout: 'Lead niet gevonden.' });
    res.set('Cache-Control', 'no-store').json({ lead, notities: notities.rows, inkomsten: inkomsten.rows });
  });

  app.post('/api/beheer/leads', async (req, res) => {
    const b = req.body || {};
    const naam = tekst(b.naam, 80), email = tekst(b.email, 120).toLowerCase();
    if (naam.length < 2) return res.status(400).json({ fout: 'Vul een naam in.' });
    if (email && !geldigeEmail(email)) return res.status(400).json({ fout: 'Dat e-mailadres klopt niet.' });
    const { rows } = await db.query(
      `INSERT INTO leads (soort, naam, email, telefoon, bedrijf, dienst, bericht, bron, taal) VALUES ('handmatig', $1, $2, $3, $4, $5, $6, $7, 'nl') RETURNING id`,
      [naam, email, tekst(b.telefoon, 30), tekst(b.bedrijf, 120), DIENST_IDS.includes(b.dienst) ? b.dienst : '', tekst(b.bericht, 4000), tekst(b.bron, 80)]);
    res.status(201).json({ ok: true, id: rows[0].id });
  });

  app.patch('/api/beheer/leads/:id', async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldige lead.' });
    const b = req.body || {}, zet = [], waarden = [];
    const veld = (kolom, waarde) => { waarden.push(waarde); zet.push(`${kolom} = $${waarden.length}`); };
    if (b.status !== undefined) {
      if (!LEAD_STATUSSEN.includes(b.status)) return res.status(400).json({ fout: 'Onbekende status.' });
      veld('status', b.status);
      const vandaag = nu().datum;
      if (b.status === 'aanvaard' || b.status === 'afgerond') zet.push(`gewonnen_op = COALESCE(gewonnen_op, '${vandaag}'::date)`);
      if (b.status === 'afgerond') zet.push(`afgerond_op = COALESCE(afgerond_op, '${vandaag}'::date)`);
      if (['nieuw', 'gecontacteerd', 'offerte', 'verloren'].includes(b.status)) zet.push('gewonnen_op = NULL, afgerond_op = NULL');
    }
    for (const [k, max] of [['naam', 80], ['telefoon', 30], ['bedrijf', 120], ['website', 200], ['verloren_reden', 300]]) if (b[k] !== undefined) veld(k, tekst(b[k], max));
    if (b.email !== undefined) { const e = tekst(b.email, 120).toLowerCase(); if (e && !geldigeEmail(e)) return res.status(400).json({ fout: 'Dat e-mailadres klopt niet.' }); veld('email', e); }
    if (b.dienst !== undefined) { if (b.dienst && !DIENST_IDS.includes(b.dienst)) return res.status(400).json({ fout: 'Onbekende dienst.' }); veld('dienst', b.dienst || ''); }
    if (b.opvolgen !== undefined) { if (b.opvolgen && !datumOk(b.opvolgen)) return res.status(400).json({ fout: 'Ongeldige datum.' }); veld('opvolgen', b.opvolgen || null); }
    if (b.gewonnen_op !== undefined) { if (b.gewonnen_op && !datumOk(b.gewonnen_op)) return res.status(400).json({ fout: 'Ongeldige datum.' }); veld('gewonnen_op', b.gewonnen_op || null); }
    if (b.offerte_cent !== undefined) {
      const c = b.offerte_cent === null || b.offerte_cent === '' ? null : Number(b.offerte_cent);
      if (c !== null && (!Number.isInteger(c) || c < 0 || c > 100_000_000)) return res.status(400).json({ fout: 'Ongeldig bedrag.' });
      veld('offerte_cent', c);
    }
    if (!zet.length) return res.status(400).json({ fout: 'Niets om te wijzigen.' });
    waarden.push(req.params.id);
    const { rowCount } = await db.query(`UPDATE leads SET ${zet.join(', ')}, bijgewerkt = now() WHERE id = $${waarden.length}`, waarden);
    if (!rowCount) return res.status(404).json({ fout: 'Lead niet gevonden.' });
    res.json({ ok: true });
  });

  app.delete('/api/beheer/leads/:id', async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldige lead.' });
    await db.query('DELETE FROM leads WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  });

  app.post('/api/beheer/leads/:id/notities', async (req, res) => {
    const t = tekst(req.body?.tekst, 4000);
    if (!isId(req.params.id) || t.length < 1) return res.status(400).json({ fout: 'Schrijf een notitie.' });
    try {
      await db.query('INSERT INTO lead_notities (lead_id, tekst) VALUES ($1, $2)', [req.params.id, t]);
      await db.query('UPDATE leads SET bijgewerkt = now() WHERE id = $1', [req.params.id]);
    } catch (err) { if (err.code === '23503') return res.status(404).json({ fout: 'Lead niet gevonden.' }); throw err; }
    res.status(201).json({ ok: true });
  });
  app.delete('/api/beheer/notities/:id', async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldige notitie.' });
    await db.query('DELETE FROM lead_notities WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  });

  app.post('/api/beheer/leads/:id/inkomst', async (req, res) => {
    const b = req.body || {}, cent = Number(b.bedrag_cent), datum = tekst(b.datum, 10), oms = tekst(b.omschrijving, 120);
    if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldige lead.' });
    if (!Number.isInteger(cent) || cent < 1 || cent > 100_000_000) return res.status(400).json({ fout: 'Vul een geldig bedrag in.' });
    if (!datumOk(datum) || datum > plusDagen(nu().datum, 1)) return res.status(400).json({ fout: 'Kies een geldige datum.' });
    const { rows: [lead] } = await db.query('SELECT naam FROM leads WHERE id = $1', [req.params.id]);
    if (!lead) return res.status(404).json({ fout: 'Lead niet gevonden.' });
    await db.query('INSERT INTO inkomsten (datum, omschrijving, bedrag_cent, lead_id) VALUES ($1, $2, $3, $4)', [datum, oms || `Betaling ${lead.naam}`, cent, req.params.id]);
    res.status(201).json({ ok: true });
  });

  // ======================================================== BEHEER: maandrapport
  app.get('/api/beheer/rapport', async (req, res) => {
    const periode = [7, 30, 90, 365].includes(Number(req.query.periode)) ? Number(req.query.periode) : 30;
    const vandaag = nu().datum;
    const perMaand = periode === 365;
    const [jj, mm] = vandaag.split('-').map(Number);
    const van = perMaand ? new Date(Date.UTC(jj, mm - 1 - 11, 1)).toISOString().slice(0, 10) : plusDagen(vandaag, -(periode - 1));
    const groep = perMaand ? "to_char(%s, 'YYYY-MM')" : "to_char(%s, 'YYYY-MM-DD')";
    const g = kol => groep.replace('%s', kol);
    const lokaal = "(aangemaakt AT TIME ZONE 'Europe/Brussels')::date";
    const doel = await instelling('doel', { klanten: 5, omzet_cent: 0 });
    const [bez, org, leads, offertes, klanten, omzet, bronnen, soorten, statussen] = await Promise.all([
      db.query(`SELECT ${g('dag')} AS k, count(DISTINCT dag || bezoeker)::int AS n FROM bezoeken WHERE dag >= $1 GROUP BY 1`, [van]),
      db.query(`SELECT ${g('dag')} AS k, count(DISTINCT dag || bezoeker)::int AS n FROM bezoeken WHERE dag >= $1 AND bron = ANY($2) GROUP BY 1`, [van, ZOEKMACHINES]),
      db.query(`SELECT ${g(lokaal)} AS k, count(*)::int AS n FROM leads WHERE ${lokaal} >= $1 AND soort <> 'handmatig' GROUP BY 1`, [van]),
      db.query(`SELECT ${g(lokaal)} AS k, count(*)::int AS n FROM leads WHERE ${lokaal} >= $1 AND soort = 'offerte' GROUP BY 1`, [van]),
      db.query(`SELECT ${g('gewonnen_op')} AS k, count(*)::int AS n FROM leads WHERE gewonnen_op >= $1 GROUP BY 1`, [van]),
      db.query(`SELECT ${g('datum')} AS k, sum(bedrag_cent)::int AS n FROM inkomsten WHERE datum >= $1 GROUP BY 1`, [van]),
      db.query(`SELECT COALESCE(NULLIF(bron, ''), 'Direct / onbekend') AS bron, count(*)::int AS leads, count(gewonnen_op)::int AS klanten
                  FROM leads WHERE ${lokaal} >= $1 GROUP BY 1 ORDER BY 2 DESC LIMIT 10`, [van]),
      db.query(`SELECT soort, count(*)::int AS n FROM leads WHERE ${lokaal} >= $1 GROUP BY 1`, [van]),
      db.query('SELECT status, count(*)::int AS n, COALESCE(sum(offerte_cent), 0)::bigint AS waarde FROM leads GROUP BY 1'),
    ]);
    // Reeks met alle dagen/maanden, ook die zonder data (= 0, dat is echt 0).
    const sleutels = [];
    if (perMaand) { for (let i = 0; i < 12; i++) { const d = new Date(Date.UTC(+van.slice(0, 4), +van.slice(5, 7) - 1 + i, 1)); sleutels.push(d.toISOString().slice(0, 7)); } }
    else for (let i = 0; i < periode; i++) sleutels.push(plusDagen(van, i));
    const kaart = r => new Map(r.rows.map(x => [x.k, x.n]));
    const [mB, mO, mL, mOf, mK, mR] = [bez, org, leads, offertes, klanten, omzet].map(kaart);
    const reeks = sleutels.map(k => ({ k, bezoekers: mB.get(k) || 0, organisch: mO.get(k) || 0, aanvragen: mL.get(k) || 0, offertes: mOf.get(k) || 0, klanten: mK.get(k) || 0, omzet_cent: mR.get(k) || 0 }));
    const som = veld => reeks.reduce((a, r) => a + r[veld], 0);
    const totaal = { bezoekers: som('bezoekers'), organisch: som('organisch'), aanvragen: som('aanvragen'), offertes: som('offertes'), klanten: som('klanten'), omzet_cent: som('omzet_cent') };
    totaal.conversie_bezoek = totaal.bezoekers ? totaal.aanvragen / totaal.bezoekers : null;
    totaal.conversie_klant = totaal.aanvragen ? totaal.klanten / totaal.aanvragen : null;

    // Deze maand: echte stand tegenover het doel, plus een LINEAIRE projectie (geen echte data).
    const maand = vandaag.slice(0, 7);
    const dagNr = Number(vandaag.slice(8, 10));
    const dagenInMaand = new Date(Date.UTC(+maand.slice(0, 4), +maand.slice(5, 7), 0)).getUTCDate();
    const { rows: [dm] } = await db.query(`SELECT
        (SELECT count(*) FROM leads WHERE to_char(gewonnen_op, 'YYYY-MM') = $1)::int AS klanten,
        (SELECT count(*) FROM leads WHERE to_char(${lokaal}, 'YYYY-MM') = $1 AND soort <> 'handmatig')::int AS aanvragen,
        (SELECT COALESCE(sum(bedrag_cent), 0) FROM inkomsten WHERE to_char(datum, 'YYYY-MM') = $1)::int AS omzet_cent`, [maand]);
    const opvolgen = await db.query(`SELECT id, naam, bedrijf, status, opvolgen FROM leads WHERE opvolgen IS NOT NULL AND opvolgen <= $1 AND status NOT IN ('afgerond', 'verloren') ORDER BY opvolgen LIMIT 20`, [plusDagen(vandaag, 7)]);
    res.set('Cache-Control', 'no-store').json({
      periode, perMaand, van, vandaag, reeks, totaal, doel,
      dezeMaand: { maand, dag: dagNr, dagen: dagenInMaand, ...dm,
        projectie_klanten: dagNr >= 3 ? Math.round(dm.klanten / dagNr * dagenInMaand * 10) / 10 : null,
        nodig_per_week: Math.max(0, doel.klanten - dm.klanten) / Math.max(1, (dagenInMaand - dagNr + 1) / 7) },
      bronnen: bronnen.rows, soorten: soorten.rows, pipeline: statussen.rows, opvolgen: opvolgen.rows,
    });
  });

  // ======================================================== BEHEER: instellingen & CMS
  const SITE = SITE_URL.replace(/\/+$/, '');
  let manifestCache = null;
  async function manifest(vers = false) {
    if (!vers && manifestCache && Date.now() - manifestCache.t < 5 * 60_000) return manifestCache.data;
    try {
      const r = await fetch(SITE + '/cms-manifest.json', { signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error('status ' + r.status);
      manifestCache = { t: Date.now(), data: await r.json() };
    } catch (err) { if (!manifestCache) return { fout: 'Manifest van de site niet bereikbaar: ' + err.message, paginas: [] }; }
    return manifestCache.data;
  }

  app.get('/api/beheer/cms', async (req, res) => {
    const [inst, paginas, alts, blog, landings, redirects, reviews, publicaties, man] = await Promise.all([
      db.query('SELECT sleutel, waarde, bijgewerkt FROM instellingen'),
      db.query('SELECT pad, titel, beschrijving, focus, links, bijgewerkt FROM cms_paginas ORDER BY pad'),
      db.query('SELECT sleutel, alt FROM cms_alts'),
      db.query('SELECT id, taal, slug, titel, seo_titel, beschrijving, inhoud, afbeelding, afbeelding_alt, focus, groep, status, gepubliceerd_op, bijgewerkt FROM blog ORDER BY bijgewerkt DESC'),
      db.query('SELECT id, taal, slug, titel, beschrijving, h1, intro, inhoud, dienst, focus, status, bijgewerkt FROM landings ORDER BY bijgewerkt DESC'),
      db.query('SELECT id, van, naar, aangemaakt FROM redirects ORDER BY van'),
      db.query('SELECT id, naam, bedrijf, tekst, taal, toestemming, zichtbaar, aangemaakt FROM reviews ORDER BY aangemaakt DESC'),
      db.query('SELECT tijd, ok, bericht FROM publicaties ORDER BY tijd DESC LIMIT 10'),
      manifest(req.query.vers === '1'),
    ]);
    const laatsteWijziging = [...inst.rows, ...paginas.rows, ...blog.rows, ...landings.rows].map(r => r.bijgewerkt).concat(redirects.rows.map(r => r.aangemaakt)).sort().at(-1) || null;
    res.set('Cache-Control', 'no-store').json({
      site: SITE, manifest: man,
      instellingen: Object.fromEntries(inst.rows.map(r => [r.sleutel, r.waarde])),
      prijzenStandaard: PRIJZEN_STANDAARD, prijsLabels: PRIJS_LABELS, diensten: DIENST_NAAM,
      paginas: paginas.rows, alts: Object.fromEntries(alts.rows.map(r => [r.sleutel, r.alt])),
      blog: blog.rows, landings: landings.rows, redirects: redirects.rows, reviews: reviews.rows,
      publicaties: publicaties.rows, laatsteWijziging, deployHook: Boolean(cfg('SITE_DEPLOY_HOOK')),
    });
  });

  const INSTELLINGEN = {
    prijzen(v) {
      if (!v || typeof v !== 'object') throw new Error('Ongeldige prijzen.');
      const uit = {};
      for (const [k, n] of Object.entries(v)) {
        if (!(k in PRIJZEN_STANDAARD)) continue;
        const g = Number(n);
        if (!Number.isInteger(g) || g < 0 || g > 1_000_000) throw new Error(`Ongeldige prijs voor ${PRIJS_LABELS[k] || k}.`);
        uit[k] = g;
      }
      return uit;
    },
    ga4_id(v) { const s = tekst(v, 20).toUpperCase(); if (s && !/^G-[A-Z0-9]{4,15}$/.test(s)) throw new Error('Een GA4-meet-ID ziet eruit als G-XXXXXXXXXX.'); return s; },
    google_verificatie(v) {
      let s = tekst(v, 200);
      const m = /content=["']([^"']+)["']/.exec(s); if (m) s = m[1]; // hele <meta>-tag geplakt
      if (s && !/^[A-Za-z0-9_-]{10,100}$/.test(s)) throw new Error('Plak de code uit Search Console (de waarde van content="…").');
      return s;
    },
    bedrijf(v) {
      const b = v || {};
      const uit = { naam: tekst(b.naam, 120), adres: tekst(b.adres, 200), kbo: tekst(b.kbo, 30), btw: tekst(b.btw, 30), email: tekst(b.email, 120).toLowerCase() };
      if (uit.email && !geldigeEmail(uit.email)) throw new Error('Ongeldig e-mailadres.');
      if (uit.kbo && !/^(BE\s?)?0?\d{3}[.\s]?\d{3}[.\s]?\d{3}$/i.test(uit.kbo)) throw new Error('Een ondernemingsnummer ziet eruit als 0123.456.789.');
      return uit;
    },
    doel(v) {
      const k = Number(v?.klanten), o = Number(v?.omzet_cent ?? 0);
      if (!Number.isInteger(k) || k < 1 || k > 1000) throw new Error('Kies een doel van minstens 1 klant per maand.');
      if (!Number.isInteger(o) || o < 0 || o > 1e10) throw new Error('Ongeldig omzetdoel.');
      return { klanten: k, omzet_cent: o };
    },
  };
  app.put('/api/beheer/instellingen/:sleutel', async (req, res) => {
    const f = INSTELLINGEN[req.params.sleutel];
    if (!f) return res.status(400).json({ fout: 'Onbekende instelling.' });
    let waarde;
    try { waarde = f(req.body?.waarde); } catch (err) { return res.status(400).json({ fout: err.message }); }
    await db.query(`INSERT INTO instellingen (sleutel, waarde, bijgewerkt) VALUES ($1, $2, now())
      ON CONFLICT (sleutel) DO UPDATE SET waarde = EXCLUDED.waarde, bijgewerkt = now()`, [req.params.sleutel, JSON.stringify(waarde)]);
    res.json({ ok: true, waarde });
  });

  const padOk = p => typeof p === 'string' && /^\/([a-z0-9-]+\/)*$/.test(p) && p.length <= 200;
  const urlOk = u => typeof u === 'string' && u.length <= 300 && (/^\/[^\s<>"']*$/.test(u) || /^https:\/\/[^\s<>"']+$/.test(u));
  const slugOk = (s, meer = false) => typeof s === 'string' && s.length <= 100 && (meer ? /^[a-z0-9-]+(\/[a-z0-9-]+)*$/ : /^[a-z0-9-]{2,80}$/).test(s);

  app.put('/api/beheer/cms/pagina', async (req, res) => {
    const b = req.body || {};
    if (!padOk(b.pad)) return res.status(400).json({ fout: 'Ongeldig pad.' });
    const titel = tekst(b.titel, 120), beschrijving = tekst(b.beschrijving, 320), focus = tekst(b.focus, 80).toLowerCase();
    const links = Array.isArray(b.links) ? b.links.slice(0, 12).map(l => ({ tekst: tekst(l?.tekst, 80), url: tekst(l?.url, 300) })).filter(l => l.tekst && urlOk(l.url)) : [];
    if (!titel && !beschrijving && !focus && !links.length) { await db.query('DELETE FROM cms_paginas WHERE pad = $1', [b.pad]); return res.json({ ok: true, verwijderd: true }); }
    await db.query(`INSERT INTO cms_paginas (pad, titel, beschrijving, focus, links, bijgewerkt) VALUES ($1,$2,$3,$4,$5,now())
      ON CONFLICT (pad) DO UPDATE SET titel = EXCLUDED.titel, beschrijving = EXCLUDED.beschrijving, focus = EXCLUDED.focus, links = EXCLUDED.links, bijgewerkt = now()`,
    [b.pad, titel, beschrijving, focus, JSON.stringify(links)]);
    res.json({ ok: true });
  });

  app.put('/api/beheer/cms/alt', async (req, res) => {
    const sleutel = tekst(req.body?.sleutel, 220), alt = tekst(req.body?.alt, 200);
    if (!/^(nl|en|fr)\|\/[a-z0-9/._-]+$/i.test(sleutel)) return res.status(400).json({ fout: 'Ongeldige afbeelding.' });
    if (!alt) await db.query('DELETE FROM cms_alts WHERE sleutel = $1', [sleutel]);
    else await db.query(`INSERT INTO cms_alts (sleutel, alt) VALUES ($1, $2) ON CONFLICT (sleutel) DO UPDATE SET alt = EXCLUDED.alt, bijgewerkt = now()`, [sleutel, alt]);
    res.json({ ok: true });
  });

  // Blog
  function blogVelden(b) {
    const v = { taal: b.taal, slug: tekst(b.slug, 80).toLowerCase(), titel: tekst(b.titel, 140), seo_titel: tekst(b.seo_titel, 70), beschrijving: tekst(b.beschrijving, 320),
      inhoud: typeof b.inhoud === 'string' ? b.inhoud.slice(0, 60_000) : '', afbeelding: tekst(b.afbeelding, 300), afbeelding_alt: tekst(b.afbeelding_alt, 200),
      focus: tekst(b.focus, 80).toLowerCase(), groep: tekst(b.groep, 60).toLowerCase(), status: b.status === 'gepubliceerd' ? 'gepubliceerd' : 'concept' };
    if (!TALEN.includes(v.taal)) throw new Error('Kies een taal.');
    if (!slugOk(v.slug)) throw new Error('De URL mag alleen kleine letters, cijfers en streepjes bevatten.');
    if (v.titel.length < 3) throw new Error('Vul een titel in.');
    if (v.afbeelding && !urlOk(v.afbeelding)) throw new Error('De afbeelding moet een pad (/img/…) of https-adres zijn.');
    if (v.afbeelding && !v.afbeelding_alt) throw new Error('Geef de afbeelding een ALT-tekst.');
    if (v.status === 'gepubliceerd' && v.inhoud.trim().split(/\s+/).length < 150) throw new Error('Een artikel heeft minstens 150 woorden nodig om te publiceren.');
    return v;
  }
  async function opslaan(tabel, velden, id, res, extra = '') {
    const k = Object.keys(velden), w = Object.values(velden);
    try {
      if (id) {
        const { rowCount } = await db.query(`UPDATE ${tabel} SET ${k.map((x, i) => `${x} = $${i + 1}`).join(', ')}${extra}, bijgewerkt = now() WHERE id = $${k.length + 1}`, [...w, id]);
        if (!rowCount) return res.status(404).json({ fout: 'Niet gevonden.' });
        return res.json({ ok: true, id });
      }
      const { rows } = await db.query(`INSERT INTO ${tabel} (${k.join(', ')}) VALUES (${k.map((_, i) => '$' + (i + 1)).join(', ')}) RETURNING id`, w);
      if (extra) await db.query(`UPDATE ${tabel} SET ${extra.replace(/^,\s*/, '')} WHERE id = $1`, [rows[0].id]);
      res.status(201).json({ ok: true, id: rows[0].id });
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ fout: 'Die URL bestaat al in deze taal.' });
      throw err;
    }
  }
  app.post('/api/beheer/blog', async (req, res) => { let v; try { v = blogVelden(req.body || {}); } catch (e) { return res.status(400).json({ fout: e.message }); } await opslaan('blog', v, null, res, v.status === 'gepubliceerd' ? ', gepubliceerd_op = COALESCE(gepubliceerd_op, now())' : ''); });
  app.put('/api/beheer/blog/:id', async (req, res) => { if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig.' }); let v; try { v = blogVelden(req.body || {}); } catch (e) { return res.status(400).json({ fout: e.message }); } await opslaan('blog', v, req.params.id, res, v.status === 'gepubliceerd' ? ', gepubliceerd_op = COALESCE(gepubliceerd_op, now())' : ''); });
  app.delete('/api/beheer/blog/:id', async (req, res) => { if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig.' }); await db.query('DELETE FROM blog WHERE id = $1', [req.params.id]); res.json({ ok: true }); });

  // Landingspagina's
  const GERESERVEERD = /^(diensten|services|prijzen|pricing|tarifs|projecten|projects|projets|werkwijze|process|methode|contact|offerte|quote|devis|blog|privacy|confidentialite|cookies|admin|assets|img|en|fr|gratis-website-audit|free-website-audit|audit-gratuit|gratis-gesprek|free-consultation|consultation-gratuite)(\/|$)/;
  function landingVelden(b) {
    const v = { taal: b.taal, slug: tekst(b.slug, 100).toLowerCase(), titel: tekst(b.titel, 120), beschrijving: tekst(b.beschrijving, 320), h1: tekst(b.h1, 140),
      intro: tekst(b.intro, 600), inhoud: typeof b.inhoud === 'string' ? b.inhoud.slice(0, 60_000) : '', dienst: DIENST_IDS.includes(b.dienst) ? b.dienst : '',
      focus: tekst(b.focus, 80).toLowerCase(), status: b.status === 'gepubliceerd' ? 'gepubliceerd' : 'concept' };
    if (!TALEN.includes(v.taal)) throw new Error('Kies een taal.');
    if (!slugOk(v.slug, true) || GERESERVEERD.test(v.slug)) throw new Error('Kies een vrije URL (kleine letters, cijfers, streepjes) die niet al door de site gebruikt wordt.');
    if (v.titel.length < 10) throw new Error('Vul een SEO-titel in (minstens 10 tekens).');
    // Tegen doorway pages: een landingspagina moet echte, unieke inhoud hebben.
    if (v.status === 'gepubliceerd' && v.inhoud.trim().split(/\s+/).length < 300) throw new Error('Een landingspagina heeft minstens 300 woorden unieke inhoud nodig om te publiceren (tegen dunne "doorway pages").');
    return v;
  }
  app.post('/api/beheer/landings', async (req, res) => { let v; try { v = landingVelden(req.body || {}); } catch (e) { return res.status(400).json({ fout: e.message }); } await opslaan('landings', v, null, res); });
  app.put('/api/beheer/landings/:id', async (req, res) => { if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig.' }); let v; try { v = landingVelden(req.body || {}); } catch (e) { return res.status(400).json({ fout: e.message }); } await opslaan('landings', v, req.params.id, res); });
  app.delete('/api/beheer/landings/:id', async (req, res) => { if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig.' }); await db.query('DELETE FROM landings WHERE id = $1', [req.params.id]); res.json({ ok: true }); });

  // Redirects (permanent)
  app.post('/api/beheer/redirects', async (req, res) => {
    let van = tekst(req.body?.van, 200), naar = tekst(req.body?.naar, 300);
    try { if (/^https?:\/\//.test(van)) van = new URL(van).pathname; } catch { /* */ }
    if (!/^\/[^\s?#<>"']*$/.test(van) || van === '/') return res.status(400).json({ fout: 'Het oude pad begint met / (bv. /oude-pagina/).' });
    if (!urlOk(naar)) return res.status(400).json({ fout: 'Het doel is een pad (/nieuw/) of een https-adres.' });
    if (van.replace(/\/$/, '') === naar.replace(/\/$/, '')) return res.status(400).json({ fout: 'Oud en nieuw zijn hetzelfde.' });
    const { rows: lus } = await db.query('SELECT 1 FROM redirects WHERE van = $1 AND naar = $2', [naar, van]);
    if (lus.length) return res.status(400).json({ fout: 'Dat zou een redirect-lus maken.' });
    try { await db.query('INSERT INTO redirects (van, naar) VALUES ($1, $2)', [van, naar]); }
    catch (err) { if (err.code === '23505') return res.status(409).json({ fout: 'Voor dat pad bestaat al een redirect.' }); throw err; }
    res.status(201).json({ ok: true });
  });
  app.delete('/api/beheer/redirects/:id', async (req, res) => { if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig.' }); await db.query('DELETE FROM redirects WHERE id = $1', [req.params.id]); res.json({ ok: true }); });

  // Reviews: alleen echte, met toestemming van de klant.
  app.post('/api/beheer/reviews', async (req, res) => {
    const b = req.body || {};
    const naam = tekst(b.naam, 80), t = tekst(b.tekst, 800);
    if (naam.length < 2 || t.length < 10) return res.status(400).json({ fout: 'Vul de naam en de echte reviewtekst in.' });
    if (b.toestemming !== true) return res.status(400).json({ fout: 'Publiceer alleen reviews waarvoor de klant toestemming gaf.' });
    await db.query('INSERT INTO reviews (naam, bedrijf, tekst, taal, toestemming, zichtbaar) VALUES ($1, $2, $3, $4, true, $5)',
      [naam, tekst(b.bedrijf, 120), t, TALEN.includes(b.taal) ? b.taal : '', b.zichtbaar === true]);
    res.status(201).json({ ok: true });
  });
  app.patch('/api/beheer/reviews/:id', async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig.' });
    await db.query('UPDATE reviews SET zichtbaar = $1 WHERE id = $2 AND toestemming', [req.body?.zichtbaar === true, req.params.id]);
    res.json({ ok: true });
  });
  app.delete('/api/beheer/reviews/:id', async (req, res) => { if (!isId(req.params.id)) return res.status(400).json({ fout: 'Ongeldig.' }); await db.query('DELETE FROM reviews WHERE id = $1', [req.params.id]); res.json({ ok: true }); });

  // Publiceren: start een nieuwe build van de statische site via de Render deploy hook.
  app.post('/api/beheer/publiceer', async (req, res) => {
    const hook = cfg('SITE_DEPLOY_HOOK');
    if (!hook) return res.status(503).json({ fout: 'De Deploy Hook is nog niet ingesteld. Ga naar Instellingen → Koppelingen en plak daar de Deploy Hook van de website uit Render.' });
    if (!/^https:\/\/api\.render\.com\/deploy\//.test(hook)) return res.status(500).json({ fout: 'SITE_DEPLOY_HOOK is geen Render deploy hook.' });
    if (!publiceerRem('publiceer')) return res.status(429).json({ fout: 'Even geduld: je publiceerde net nog. Probeer over enkele minuten.' });
    let ok = false, bericht = '';
    try { const r = await fetch(hook, { method: 'POST', signal: AbortSignal.timeout(20_000) }); ok = r.ok; bericht = ok ? 'Build gestart' : 'Render gaf status ' + r.status; }
    catch (err) { bericht = err.message; }
    await db.query('INSERT INTO publicaties (ok, bericht) VALUES ($1, $2)', [ok, bericht]);
    manifestCache = null;
    if (!ok) return res.status(502).json({ fout: 'Publiceren mislukt: ' + bericht });
    res.json({ ok: true, bericht: 'De site wordt opnieuw gebouwd. Over 1 à 3 minuten staan je wijzigingen online.' });
  });

  // ======================================================== BEHEER: SEO-dashboard
  let auditBezig = null;
  async function laatsteAudit() {
    const { rows } = await db.query("SELECT data, tijd FROM google_cache WHERE sleutel = 'audit'");
    return rows[0]?.data || null;
  }
  app.post('/api/beheer/seo2/audit', async (req, res) => {
    auditBezig ??= audit(SITE).then(async a => {
      await db.query(`INSERT INTO google_cache (sleutel, data, tijd) VALUES ('audit', $1, now()) ON CONFLICT (sleutel) DO UPDATE SET data = EXCLUDED.data, tijd = now()`, [a]);
      await db.query('INSERT INTO seo_scans (score, paginas, kapotte_links, zonder_beschrijving, zonder_alt) VALUES ($1,$2,$3,$4,$5)',
        [a.score, a.paginas.length, a.kapot.length, a.zonderBeschrijving.length, a.zonderAlt.length]);
      return a;
    }).finally(() => { auditBezig = null; });
    res.json(await auditBezig);
  });
  app.get('/api/beheer/seo2/audit', async (req, res) => res.set('Cache-Control', 'no-store').json((await laatsteAudit()) || { leeg: true }));

  app.get('/api/beheer/seo2/overzicht', async (req, res) => {
    const dagen = [7, 30, 90, 365].includes(Number(req.query.dagen)) ? Number(req.query.dagen) : 30;
    // Search Console-data loopt 2–3 dagen achter.
    const tot = plusDagen(nu().datum, -2), van = plusDagen(tot, -(dagen - 1));
    const [sc, ga, sm, scans, a, man] = await Promise.all([
      google.searchConsole(van, tot), google.analytics(plusDagen(nu().datum, -(dagen - 1)), nu().datum), google.sitemaps(),
      db.query('SELECT tijd, score, paginas, kapotte_links, zonder_beschrijving, zonder_alt FROM seo_scans ORDER BY tijd DESC LIMIT 60'),
      laatsteAudit(), manifest(),
    ]);
    const { rows: psiRij } = await db.query("SELECT data FROM google_cache WHERE sleutel = $1", [`psi:mobile:${SITE}/`]);
    const integraties = { ...google.status(), mail: mailStatus(), deployHook: { gekoppeld: Boolean(cfg('SITE_DEPLOY_HOOK')) } };
    res.set('Cache-Control', 'no-store').json({
      site: SITE, van, tot, dagen, integraties, searchConsole: sc, analytics: ga, sitemaps: sm,
      scans: scans.rows.reverse(), audit: a ? { gecontroleerd: a.gecontroleerd, score: a.score, siteChecks: a.siteChecks, kapot: a.kapot, zonderBeschrijving: a.zonderBeschrijving, zonderAlt: a.zonderAlt, paginas: a.paginas.length } : null,
      aanbevelingen: a ? aanbevelingen(a, { searchConsole: sc, analytics: ga, psi: psiRij[0]?.data }) : [],
      manifestPaginas: man.paginas?.length || 0,
    });
  });

  app.get('/api/beheer/seo2/index', async (req, res) => {
    if (req.query.vers === '1') await db.query("DELETE FROM google_cache WHERE sleutel = 'gsc:index'");
    const man = await manifest();
    const urls = (man.paginas || []).map(p => SITE + p.pad);
    res.set('Cache-Control', 'no-store').json(await google.indexering(urls));
  });

  app.get('/api/beheer/seo2/psi', async (req, res) => {
    const pad = tekst(req.query.pad, 200) || '/';
    if (!padOk(pad)) return res.status(400).json({ fout: 'Ongeldig pad.' });
    const strategie = req.query.strategie === 'desktop' ? 'desktop' : 'mobile';
    res.set('Cache-Control', 'no-store').json(await google.pagespeed(SITE + pad, strategie, req.query.vers === '1'));
  });

  // ======================================================== BEHEER: koppelingen (API-sleutels)
  app.get('/api/beheer/koppelingen', (req, res) => res.set('Cache-Control', 'no-store').json({
    koppelingen: koppelingOverzicht(), status: { ...google.status(), mail: mailStatus(), deployHook: { gekoppeld: Boolean(cfg('SITE_DEPLOY_HOOK')) } } }));
  app.put('/api/beheer/koppelingen/:naam', async (req, res) => {
    try { await zetKoppeling(req.params.naam, req.body?.waarde); } catch (err) { return res.status(400).json({ fout: err.message }); }
    await google.wisCache();
    res.json({ ok: true });
  });
  app.delete('/api/beheer/koppelingen/:naam', async (req, res) => {
    try { await wisKoppeling(req.params.naam); } catch (err) { return res.status(400).json({ fout: err.message }); }
    await google.wisCache();
    res.json({ ok: true });
  });
  app.post('/api/beheer/koppelingen/test-google', async (req, res) => {
    try { res.json({ ok: true, ...await google.test() }); } catch (err) { res.status(400).json({ fout: err.message }); }
  });
  app.post('/api/beheer/koppelingen/test-mail', async (req, res) => {
    try {
      const ok = await stuurMail({ onderwerp: 'Testmail van DigitalDirect beheer', tekst: 'Als je dit leest, werken de e-mailmeldingen voor nieuwe aanvragen.' });
      if (!ok) return res.status(400).json({ fout: 'Stel eerst de Resend-sleutel, afzender en ontvanger in.' });
      // Voorbeeld van de bevestigingsmail die klanten krijgen na een boeking, naar je eigen adres.
      const morgen = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      const voorbeeld = boekingBevestiging({ id: 'voorbeeld', naam: 'Voorbeeld Klant', datum: morgen, tijd: '14:00', dienst: 'Web Development', telefoon: '+32 470 00 00 00', taal: 'nl' });
      const eigen = cfg('MAIL_TO').split(',').map(x => x.trim()).filter(Boolean)[0];
      await stuurKlantMail({ aan: eigen, ...voorbeeld, onderwerp: '[Voorbeeld] ' + voorbeeld.onderwerp, voorbeeld: true }).catch(err => console.error('Voorbeeldmail mislukt:', err.message));
      res.json({ ok: true, klantmails: klantMailMogelijk() });
    } catch (err) { res.status(502).json({ fout: err.message }); }
  });

  app.post('/api/beheer/seo2/vernieuw', async (req, res) => { await google.wisCache(); manifestCache = null; res.json({ ok: true }); });
}

// Wordt door server.js gebruikt om een boeking ook als lead in het CRM te zetten.
export async function boekingAlsLead(db, { id, naam, telefoon, email, bericht, taal, dienst }) {
  const map = { 'Web Development': 'website', 'AI Solutions': 'ai', 'Data Analytics': 'data', 'Business Automation': 'automatisering' };
  await db.query(`INSERT INTO leads (soort, naam, email, telefoon, dienst, bericht, taal, boeking_id) VALUES ('gesprek', $1, $2, $3, $4, $5, $6, $7)`,
    [naam, email || '', telefoon || '', map[dienst] || '', bericht || '', TALEN.includes(taal) ? taal : 'nl', id]);
}

// Dynamische NFC-stickers: elke sticker heeft een vaste link (digitaldirect.be/nfc/DD001) waarvan de bestemming
// achteraf kan veranderen. Ondernemers activeren hun sticker met een geheime eenmalige code en beheren hem in hun dashboard.
//
// Openbaar (website):   GET  /api/nfc/tag/:id           status + bestemming (voor de stickerpagina)
//                       POST /api/nfc/scan/:id          anonieme opening registreren (sendBeacon)
//                       GET  /nfc/r/:id                 echte 302-doorverwijzing (alternatieve route via de server)
//                       GET  /api/nfc/qr/:id.svg|.png   QR-code met dezelfde vaste link
//                       POST /api/nfc/activeer          sticker activeren (+ account aanmaken of inloggen)
//                       POST /api/nfc/login | /logout | /wachtwoord-vergeten | /wachtwoord-reset
//                       GET  /api/nfc/mijn, PATCH /api/nfc/mijn/:id, GET /api/nfc/mijn/:id/stats   (Bearer-token)
// Beheer (login):       /api/beheer/nfc-tags/*
//
// Privacy: van wie een sticker scant bewaren we alleen sticker, tijdstip en bron (nfc/qr). Geen IP, geen toestel, geen cookies.
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { cfg } from './config.js';
import { stuurKlantMail, klantMailMogelijk } from './mail.js';
import { emailProbleem } from './emailcheck.js';

const TALEN = ['nl', 'en', 'fr'];
export const TAG_STATUSSEN = ['voorraad', 'verkocht', 'geactiveerd', 'geblokkeerd', 'gedeactiveerd'];
const ID_RE = /^DD\d{3,7}$/;
const ROBOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|pingdom|uptime|curl|wget|python|axios|node-fetch/i;
const ALFABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // zonder I, O, 0 en 1 (verwarring bij overtypen)

/** Alleen echte Google-links (reviewpagina, Maps, Bedrijfsprofiel). Bescherming tegen open redirects. */
export function googleLink(invoer) {
  let s = String(invoer || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password || u.port) return null;
  const h = u.hostname.toLowerCase();
  const ok = /^((www|search|maps|business)\.)?google\.(com|be|nl|fr|de|lu|co\.uk|[a-z]{2,3}|com\.[a-z]{2})$/.test(h) || ['g.page', 'goo.gl', 'maps.app.goo.gl', 'g.co'].includes(h);
  if (!ok) return null;
  u.protocol = 'https:';
  const uit = u.toString();
  return uit.length <= 600 ? uit : null;
}

// ---------- hashing ----------
const scrypt = (wachtwoord, zout) => new Promise((ok, nok) => crypto.scrypt(wachtwoord, zout, 32, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? nok(e) : ok(k))));
export async function maakHash(geheim) {
  const zout = crypto.randomBytes(16);
  return `s1$${zout.toString('base64')}$${(await scrypt(geheim, zout)).toString('base64')}`;
}
export async function klopt(geheim, opslag) {
  const [v, z, k] = String(opslag || '').split('$');
  if (v !== 's1' || !z || !k) { await scrypt('x', 'nep-zout-0000000'); return false; }
  const a = await scrypt(geheim, Buffer.from(z, 'base64')), b = Buffer.from(k, 'base64');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
export function nieuweCode() {
  const b = crypto.randomBytes(12);
  const c = [...b].map(x => ALFABET[x % 32]).join(''); // 12 × 5 bits = 60 bits willekeur
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}`;
}
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const M = {
  teVeel: { nl: 'Te veel pogingen. Probeer het over een kwartier opnieuw.', en: 'Too many attempts. Please try again in 15 minutes.', fr: 'Trop de tentatives. Réessayez dans un quart d’heure.' },
  id: { nl: 'Vul de sticker-ID in, bv. DD001.', en: 'Enter the sticker ID, e.g. DD001.', fr: 'Indiquez l’ID de l’autocollant, p. ex. DD001.' },
  code: { nl: 'De sticker-ID of activatiecode klopt niet.', en: 'The sticker ID or activation code is incorrect.', fr: 'L’ID de l’autocollant ou le code d’activation est incorrect.' },
  gebruikt: { nl: 'Deze sticker is al geactiveerd. Log in op je dashboard om hem te beheren.', en: 'This sticker has already been activated. Log in to your dashboard to manage it.', fr: 'Cet autocollant est déjà activé. Connectez-vous à votre tableau de bord pour le gérer.' },
  geblokkeerd: { nl: 'Deze sticker is geblokkeerd. Neem contact op met DigitalDirect.', en: 'This sticker is blocked. Please contact DigitalDirect.', fr: 'Cet autocollant est bloqué. Contactez DigitalDirect.' },
  vergrendeld: { nl: 'Te veel foute codes voor deze sticker. Neem contact op met DigitalDirect.', en: 'Too many wrong codes for this sticker. Please contact DigitalDirect.', fr: 'Trop de codes erronés pour cet autocollant. Contactez DigitalDirect.' },
  bedrijf: { nl: 'Vul de naam van je bedrijf in.', en: 'Please enter your business name.', fr: 'Veuillez indiquer le nom de votre entreprise.' },
  email: { nl: 'Vul een geldig e-mailadres in.', en: 'Please enter a valid email address.', fr: 'Veuillez indiquer une adresse e-mail valide.' },
  emailDomein: { nl: 'Dit e-mailadres kan geen e-mail ontvangen. Controleer het even.', en: 'This email address cannot receive email. Please check it.', fr: 'Cette adresse ne peut pas recevoir d’e-mails. Veuillez la vérifier.' },
  wachtwoord: { nl: 'Kies een wachtwoord van minstens 10 tekens.', en: 'Choose a password of at least 10 characters.', fr: 'Choisissez un mot de passe d’au moins 10 caractères.' },
  bestaat: { nl: 'Er bestaat al een account met dit e-mailadres. Vul het wachtwoord van dat account in.', en: 'An account with this email already exists. Enter the password of that account.', fr: 'Un compte existe déjà avec cette adresse. Indiquez le mot de passe de ce compte.' },
  login: { nl: 'E-mailadres of wachtwoord klopt niet.', en: 'Incorrect email or password.', fr: 'Adresse e-mail ou mot de passe incorrect.' },
  google: { nl: 'Gebruik een link van Google (bv. je reviewlink uit je Google Bedrijfsprofiel: g.page/r/… of search.google.com/local/writereview…).', en: 'Use a Google link (e.g. the review link from your Google Business Profile: g.page/r/… or search.google.com/local/writereview…).', fr: 'Utilisez un lien Google (p. ex. le lien d’avis de votre fiche Google : g.page/r/… ou search.google.com/local/writereview…).' },
  akkoord: { nl: 'Geef toestemming om je gegevens te gebruiken voor je account.', en: 'Please agree to the use of your details for your account.', fr: 'Veuillez accepter l’utilisation de vos données pour votre compte.' },
  sessie: { nl: 'Je bent uitgelogd. Log opnieuw in.', en: 'You have been logged out. Please log in again.', fr: 'Vous êtes déconnecté. Reconnectez-vous.' },
  reset: { nl: 'Deze link is verlopen of al gebruikt. Vraag een nieuwe aan.', en: 'This link has expired or has already been used. Please request a new one.', fr: 'Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.' },
};

export function registreerNfcTags(app, { db, tekst, rem, openbaar, SITE_URL }) {
  const SITE = (SITE_URL || 'https://digitaldirect.be').replace(/\/+$/, '');
  const activeerRem = rem(10, 15 * 60_000), loginRem = rem(10, 15 * 60_000), resetRem = rem(5, 60 * 60_000), scanRem = rem(120, 60_000), qrRem = rem(60, 60_000);
  const taalVan = t => (TALEN.includes(t) ? t : 'nl');
  const geldigeEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
  const tagUrl = id => `${SITE}/nfc/${id}`;
  const prefix = t => (t === 'nl' ? '' : t + '/');

  // Na een activatie of een nieuwe bestemming: de website opnieuw laten bouwen (als de Deploy Hook is ingesteld),
  // zodat de stickerpagina de nieuwe bestemming meteen kent. Max. één keer per 2 minuten.
  let publicatieTimer = null;
  function vraagPublicatie() {
    const hook = cfg('SITE_DEPLOY_HOOK');
    if (!hook || !/^https:\/\/api\.render\.com\/deploy\//.test(hook) || publicatieTimer) return;
    publicatieTimer = setTimeout(async () => {
      publicatieTimer = null;
      let ok = false, bericht = '';
      try { const r = await fetch(hook, { method: 'POST', signal: AbortSignal.timeout(20_000) }); ok = r.ok; bericht = ok ? 'Build gestart (NFC-wijziging)' : 'Render gaf status ' + r.status; }
      catch (err) { bericht = err.message; }
      await db.query('INSERT INTO publicaties (ok, bericht) VALUES ($1, $2)', [ok, bericht]).catch(() => {});
    }, 60_000);
    publicatieTimer.unref?.();
  }

  // ---------- sessies van klanten (Bearer-token, niet in een cookie: werkt ook tussen digitaldirect.be en de API) ----------
  async function nieuweSessie(klantId) {
    const token = crypto.randomBytes(32).toString('base64url');
    await db.query(`INSERT INTO nfc_sessies (token_hash, klant_id, verloopt) VALUES ($1, $2, now() + interval '30 days')`, [sha(token), klantId]);
    await db.query('UPDATE nfc_klanten SET laatst_ingelogd = now() WHERE id = $1', [klantId]);
    await db.query('DELETE FROM nfc_sessies WHERE verloopt < now()').catch(() => {});
    return token;
  }
  async function klantVan(req) {
    const m = /^Bearer ([A-Za-z0-9_-]{40,60})$/.exec(req.headers.authorization || '');
    if (!m) return null;
    const { rows } = await db.query(`SELECT k.id, k.email, k.bedrijf, k.taal FROM nfc_sessies s JOIN nfc_klanten k ON k.id = s.klant_id
      WHERE s.token_hash = $1 AND s.verloopt > now() AND k.actief`, [sha(m[1])]);
    return rows[0] || null;
  }
  const alleenKlant = async (req, res, next) => {
    const k = await klantVan(req);
    if (!k) return res.status(401).json({ fout: M.sessie[taalVan(req.query.taal)] });
    req.klant = k; next();
  };

  // ======================================================== OPENBAAR: sticker opzoeken en openingen
  async function registreerOpening(id, bron, ua) {
    if (ROBOT.test(ua || '')) return;
    const { rowCount } = await db.query(`UPDATE nfc_tags SET openingen = openingen + 1 WHERE id = $1 AND status = 'geactiveerd'`, [id]);
    if (rowCount) await db.query('INSERT INTO nfc_scans (tag_id, bron) VALUES ($1, $2)', [id, bron === 'qr' ? 'qr' : 'nfc']);
  }
  const publiekeStatus = t => (!t ? 'onbekend' : t.status === 'geactiveerd' && t.bestemming ? 'actief' : t.status === 'geblokkeerd' || t.status === 'gedeactiveerd' ? 'geblokkeerd' : 'niet-geactiveerd');

  app.use('/api/nfc', openbaar);
  app.get('/api/nfc/tag/:id', async (req, res) => {
    const id = String(req.params.id).toUpperCase();
    if (!ID_RE.test(id)) return res.status(404).json({ status: 'onbekend' });
    const { rows: [t] } = await db.query('SELECT id, status, bestemming FROM nfc_tags WHERE id = $1', [id]);
    const status = publiekeStatus(t);
    if (status === 'actief' && req.query.log === '1' && scanRem(req.ip)) await registreerOpening(id, req.query.bron, req.headers['user-agent']);
    res.set('Cache-Control', 'no-store').json({ id, status, ...(status === 'actief' ? { bestemming: t.bestemming } : {}) });
  });
  app.post('/api/nfc/scan/:id', async (req, res) => {
    const id = String(req.params.id).toUpperCase();
    if (ID_RE.test(id) && scanRem(req.ip)) await registreerOpening(id, req.query.bron, req.headers['user-agent']).catch(() => {});
    res.status(204).end();
  });
  // Echte HTTP-doorverwijzing (302, dus nooit door de browser onthouden): wijzigingen werken meteen.
  app.get('/nfc/r/:id', async (req, res) => {
    const id = String(req.params.id).toUpperCase();
    const { rows: [t] } = ID_RE.test(id) ? await db.query('SELECT id, status, bestemming FROM nfc_tags WHERE id = $1', [id]) : { rows: [] };
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    if (publiekeStatus(t) === 'actief' && googleLink(t.bestemming)) {
      if (scanRem(req.ip)) await registreerOpening(id, req.query.bron, req.headers['user-agent']).catch(() => {});
      return res.redirect(302, googleLink(t.bestemming));
    }
    res.redirect(302, `${SITE}/nfc/${ID_RE.test(id) ? id : ''}`);
  });
  app.get(/^\/api\/nfc\/qr\/(DD\d{3,7})\.(svg|png)$/, async (req, res) => {
    if (!qrRem(req.ip)) return res.status(429).end();
    const [id, soort] = [req.params[0], req.params[1]];
    const { rowCount } = await db.query('SELECT 1 FROM nfc_tags WHERE id = $1', [id]);
    if (!rowCount) return res.status(404).end();
    const doel = tagUrl(id) + '?bron=qr';
    res.set({ 'Cache-Control': 'public, max-age=86400', 'Content-Disposition': `attachment; filename="digitaldirect-${id}.${soort}"` });
    if (soort === 'svg') return res.type('image/svg+xml').send(await QRCode.toString(doel, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#050914', light: '#ffffff' } }));
    res.type('image/png').send(await QRCode.toBuffer(doel, { type: 'png', margin: 2, width: 1024, errorCorrectionLevel: 'M', color: { dark: '#050914', light: '#ffffff' } }));
  });

  // ======================================================== OPENBAAR: activeren
  app.post('/api/nfc/activeer', async (req, res) => {
    const b = req.body || {};
    const taal = taalVan(b.taal);
    const fout = (k, veld, status = 400) => res.status(status).json({ fout: M[k][taal], veld });
    if (tekst(b.fax, 100)) return res.status(201).json({ ok: true });
    if (!activeerRem(req.ip)) return fout('teVeel', null, 429);
    const id = tekst(b.id, 12).toUpperCase().replace(/\s/g, '');
    const code = normCode(b.code);
    if (!ID_RE.test(id)) return fout('id', 'id');
    const bestemming = googleLink(b.google_link);
    if (!bestemming) return fout('google', 'google_link');
    let klant = await klantVan(req);
    const ingelogd = Boolean(klant);
    const bedrijf = tekst(b.bedrijf, 120);
    if (!klant) {
      const email = tekst(b.email, 120).toLowerCase();
      if (bedrijf.length < 2) return fout('bedrijf', 'bedrijf');
      if (!geldigeEmail(email)) return fout('email', 'email');
      if (typeof b.wachtwoord !== 'string' || b.wachtwoord.length < 10 || b.wachtwoord.length > 200) return fout('wachtwoord', 'wachtwoord');
      if (b.akkoord !== true) return fout('akkoord', 'akkoord');
    }

    const c = await db.connect();
    try {
      await c.query('BEGIN');
      const { rows: [t] } = await c.query(`SELECT t.id, t.status, a.code_hash, a.gebruikt_op, a.mislukt FROM nfc_tags t LEFT JOIN nfc_activatiecodes a ON a.tag_id = t.id WHERE t.id = $1 FOR UPDATE OF t`, [id]);
      // Altijd dezelfde melding bij een onbekende sticker of foute code: de ID alleen verraadt niets.
      if (!t || !t.code_hash) { await klopt(code || 'x', ''); await c.query('ROLLBACK'); return fout('code', 'code'); }
      if (t.status === 'geblokkeerd') { await c.query('ROLLBACK'); return fout('geblokkeerd', 'id'); }
      if (t.gebruikt_op || t.status === 'geactiveerd') { await c.query('ROLLBACK'); return fout('gebruikt', 'id'); }
      if (t.mislukt >= 10) { await c.query('ROLLBACK'); return fout('vergrendeld', 'code'); }
      if (code.length !== 12 || !(await klopt(code, t.code_hash))) {
        await c.query('UPDATE nfc_activatiecodes SET mislukt = mislukt + 1 WHERE tag_id = $1', [id]);
        await c.query('COMMIT');
        return fout('code', 'code');
      }
      if (!klant) {
        const email = tekst(b.email, 120).toLowerCase();
        const { rows: [bestaand] } = await c.query('SELECT id, wachtwoord, actief FROM nfc_klanten WHERE email = $1', [email]);
        if (bestaand) {
          if (!bestaand.actief || !(await klopt(b.wachtwoord, bestaand.wachtwoord))) { await c.query('ROLLBACK'); return fout('bestaat', 'wachtwoord'); }
          klant = { id: bestaand.id };
        } else {
          const probleem = await emailProbleem(email);
          if (probleem) { await c.query('ROLLBACK'); return fout('emailDomein', 'email'); }
          const { rows: [nieuw] } = await c.query('INSERT INTO nfc_klanten (email, wachtwoord, bedrijf, taal) VALUES ($1, $2, $3, $4) RETURNING id', [email, await maakHash(b.wachtwoord), bedrijf, taal]);
          klant = { id: nieuw.id };
        }
      }
      const { rows: [k] } = await c.query('SELECT bedrijf FROM nfc_klanten WHERE id = $1', [klant.id]);
      await c.query(`UPDATE nfc_tags SET status = 'geactiveerd', klant_id = $2, bestemming = $3, bedrijf = $4, geactiveerd_op = now(), bijgewerkt = now() WHERE id = $1`,
        [id, klant.id, bestemming, bedrijf || k.bedrijf]);
      await c.query('UPDATE nfc_activatiecodes SET gebruikt_op = now() WHERE tag_id = $1', [id]);
      await c.query('COMMIT');
      const token = ingelogd ? null : await nieuweSessie(klant.id);
      vraagPublicatie();
      res.status(201).json({ ok: true, id, url: tagUrl(id), ...(token ? { token } : {}) });
    } catch (err) {
      await c.query('ROLLBACK').catch(() => {});
      throw err;
    } finally { c.release(); }
  });

  // ======================================================== OPENBAAR: inloggen, uitloggen, wachtwoord
  app.post('/api/nfc/login', async (req, res) => {
    const b = req.body || {}, taal = taalVan(b.taal);
    if (!loginRem(req.ip)) return res.status(429).json({ fout: M.teVeel[taal] });
    const email = tekst(b.email, 120).toLowerCase();
    const { rows: [k] } = await db.query('SELECT id, wachtwoord, actief FROM nfc_klanten WHERE email = $1', [email]);
    const ok = await klopt(typeof b.wachtwoord === 'string' ? b.wachtwoord.slice(0, 200) : '', k?.wachtwoord);
    if (!k || !k.actief || !ok) return res.status(400).json({ fout: M.login[taal] });
    res.json({ ok: true, token: await nieuweSessie(k.id) });
  });
  app.post('/api/nfc/logout', async (req, res) => {
    const m = /^Bearer ([A-Za-z0-9_-]{40,60})$/.exec(req.headers.authorization || '');
    if (m) await db.query('DELETE FROM nfc_sessies WHERE token_hash = $1', [sha(m[1])]);
    res.json({ ok: true });
  });
  const RESET = {
    nl: { onderwerp: 'Nieuw wachtwoord voor je NFC-dashboard', tekst: 'Klik op de link hieronder om een nieuw wachtwoord te kiezen. De link werkt één uur. Heb je dit niet gevraagd? Dan mag je deze mail negeren.', knop: 'Nieuw wachtwoord kiezen' },
    en: { onderwerp: 'New password for your NFC dashboard', tekst: 'Click the link below to choose a new password. The link works for one hour. Didn’t ask for this? You can ignore this email.', knop: 'Choose a new password' },
    fr: { onderwerp: 'Nouveau mot de passe pour votre tableau de bord NFC', tekst: 'Cliquez sur le lien ci-dessous pour choisir un nouveau mot de passe. Le lien est valable une heure. Vous n’avez rien demandé ? Ignorez cet e-mail.', knop: 'Choisir un nouveau mot de passe' },
  };
  app.post('/api/nfc/wachtwoord-vergeten', async (req, res) => {
    const b = req.body || {}, taal = taalVan(b.taal);
    if (!resetRem(req.ip)) return res.status(429).json({ fout: M.teVeel[taal] });
    const email = tekst(b.email, 120).toLowerCase();
    const { rows: [k] } = await db.query('SELECT id FROM nfc_klanten WHERE email = $1 AND actief', [email]);
    if (k && klantMailMogelijk()) {
      const token = crypto.randomBytes(32).toString('base64url');
      await db.query(`UPDATE nfc_klanten SET reset_hash = $2, reset_tot = now() + interval '1 hour' WHERE id = $1`, [k.id, sha(token)]);
      const link = `${SITE}/${prefix(taal)}nfc/dashboard/#reset=${token}`, t = RESET[taal];
      const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      stuurKlantMail({ aan: email, onderwerp: t.onderwerp, tekst: `${t.tekst}\n\n${link}\n\nDigitalDirect`,
        html: `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#0a2540"><p style="font-size:20px;font-weight:700">Digital<span style="color:#3b82f6">Direct</span></p><p>${esc(t.tekst)}</p><p><a href="${esc(link)}" style="display:inline-block;background:#1d5fe0;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600">${esc(t.knop)}</a></p></div>` })
        .catch(err => console.error('Resetmail mislukt:', err.message));
    }
    res.json({ ok: true }); // altijd hetzelfde antwoord: verraadt niet of een adres een account heeft
  });
  app.post('/api/nfc/wachtwoord-reset', async (req, res) => {
    const b = req.body || {}, taal = taalVan(b.taal);
    if (!resetRem(req.ip)) return res.status(429).json({ fout: M.teVeel[taal] });
    if (typeof b.wachtwoord !== 'string' || b.wachtwoord.length < 10 || b.wachtwoord.length > 200) return res.status(400).json({ fout: M.wachtwoord[taal], veld: 'wachtwoord' });
    const token = typeof b.token === 'string' && /^[A-Za-z0-9_-]{40,60}$/.test(b.token) ? b.token : '';
    const { rows: [k] } = await db.query('SELECT id FROM nfc_klanten WHERE reset_hash = $1 AND reset_tot > now() AND actief', [sha(token || 'x')]);
    if (!k) return res.status(400).json({ fout: M.reset[taal] });
    await db.query('UPDATE nfc_klanten SET wachtwoord = $2, reset_hash = NULL, reset_tot = NULL WHERE id = $1', [k.id, await maakHash(b.wachtwoord)]);
    await db.query('DELETE FROM nfc_sessies WHERE klant_id = $1', [k.id]); // overal uitloggen
    res.json({ ok: true, token: await nieuweSessie(k.id) });
  });

  // ======================================================== KLANT: dashboard
  app.get('/api/nfc/mijn', alleenKlant, async (req, res) => {
    const { rows } = await db.query(`SELECT t.id, t.naam, t.vestiging, t.bestemming, t.status, t.geactiveerd_op, t.openingen,
        (SELECT count(*)::int FROM nfc_scans s WHERE s.tag_id = t.id AND s.tijd > now() - interval '30 days') AS openingen_30
      FROM nfc_tags t WHERE t.klant_id = $1 ORDER BY t.vestiging, t.id`, [req.klant.id]);
    res.set('Cache-Control', 'no-store').json({ klant: { email: req.klant.email, bedrijf: req.klant.bedrijf }, site: SITE,
      tags: rows.map(r => ({ ...r, url: tagUrl(r.id), status: publiekeStatus(r) })) });
  });
  app.patch('/api/nfc/mijn/:id', alleenKlant, async (req, res) => {
    const b = req.body || {}, taal = taalVan(b.taal), id = String(req.params.id).toUpperCase();
    const { rows: [t] } = await db.query('SELECT id, naam, vestiging, bestemming FROM nfc_tags WHERE id = $1 AND klant_id = $2', [id, req.klant.id]);
    if (!t) return res.status(404).json({ fout: 'Niet gevonden.' }); // eigendomscontrole: andermans sticker bestaat voor jou niet
    let bestemming = t.bestemming;
    if (b.bestemming !== undefined) { bestemming = googleLink(b.bestemming); if (!bestemming) return res.status(400).json({ fout: M.google[taal], veld: 'bestemming' }); }
    const naam = b.naam !== undefined ? tekst(b.naam, 60) : t.naam, vestiging = b.vestiging !== undefined ? tekst(b.vestiging, 80) : t.vestiging;
    await db.query('UPDATE nfc_tags SET naam = $2, vestiging = $3, bestemming = $4, bijgewerkt = now() WHERE id = $1', [id, naam, vestiging, bestemming]);
    if (bestemming !== t.bestemming) vraagPublicatie();
    res.json({ ok: true });
  });
  app.get('/api/nfc/mijn/:id/stats', alleenKlant, async (req, res) => {
    const id = String(req.params.id).toUpperCase();
    const { rowCount } = await db.query('SELECT 1 FROM nfc_tags WHERE id = $1 AND klant_id = $2', [id, req.klant.id]);
    if (!rowCount) return res.status(404).json({ fout: 'Niet gevonden.' });
    res.set('Cache-Control', 'no-store').json(await reeks([id], req.query.per));
  });
  app.get('/api/nfc/mijn-stats', alleenKlant, async (req, res) => {
    const { rows } = await db.query('SELECT id FROM nfc_tags WHERE klant_id = $1', [req.klant.id]);
    res.set('Cache-Control', 'no-store').json(await reeks(rows.map(r => r.id), req.query.per));
  });

  /** Openingen per dag (30), week (12) of maand (12), in Belgische tijd, ook periodes met 0. */
  async function reeks(ids, per) {
    const PER = { dag: ['day', '29 days', '1 day'], week: ['week', '11 weeks', '1 week'], maand: ['month', '11 months', '1 month'] };
    const p = PER[per] ? per : 'dag';
    const [eenheid, terug, stap] = PER[p];
    const { rows } = await db.query(`
      WITH periodes AS (SELECT generate_series(date_trunc('${eenheid}', (now() AT TIME ZONE 'Europe/Brussels')) - interval '${terug}', date_trunc('${eenheid}', (now() AT TIME ZONE 'Europe/Brussels')), interval '${stap}') AS start)
      SELECT to_char(pr.start, 'YYYY-MM-DD') AS periode,
        (SELECT count(*)::int FROM nfc_scans s WHERE s.tag_id = ANY($1) AND date_trunc('${eenheid}', s.tijd AT TIME ZONE 'Europe/Brussels') = pr.start) AS openingen,
        (SELECT count(*)::int FROM nfc_scans s WHERE s.tag_id = ANY($1) AND s.bron = 'qr' AND date_trunc('${eenheid}', s.tijd AT TIME ZONE 'Europe/Brussels') = pr.start) AS qr
      FROM periodes pr ORDER BY pr.start`, [ids]);
    return { per: p, reeks: rows };
  }

  // ======================================================== BEHEER (achter de login)
  const VELDEN = `t.id, t.aangemaakt, t.status, t.bedrijf, t.naam, t.vestiging, t.bestemming, t.geactiveerd_op, t.inkoop_cent, t.verkoop_cent,
    t.bestelling_id, t.notitie, t.openingen, k.email AS klant_email, a.gebruikt_op IS NOT NULL AS code_gebruikt, COALESCE(a.mislukt, 0) AS mislukt`;
  app.get('/api/beheer/nfc-tags', async (req, res) => {
    const [tags, per, dagen, klanten] = await Promise.all([
      db.query(`SELECT ${VELDEN} FROM nfc_tags t LEFT JOIN nfc_klanten k ON k.id = t.klant_id LEFT JOIN nfc_activatiecodes a ON a.tag_id = t.id ORDER BY t.aangemaakt DESC, t.id DESC LIMIT 5000`),
      db.query('SELECT status, count(*)::int AS n FROM nfc_tags GROUP BY status'),
      reeks((await db.query('SELECT id FROM nfc_tags')).rows.map(r => r.id), 'dag'),
      db.query(`SELECT k.id, k.email, k.bedrijf, k.aangemaakt, k.laatst_ingelogd, k.actief, count(t.id)::int AS stickers FROM nfc_klanten k LEFT JOIN nfc_tags t ON t.klant_id = k.id GROUP BY k.id ORDER BY k.aangemaakt DESC`),
    ]);
    res.json({ tags: tags.rows, perStatus: Object.fromEntries(per.rows.map(r => [r.status, r.n])), openingen: dagen.reeks, klanten: klanten.rows, statussen: TAG_STATUSSEN, site: SITE });
  });

  // Nieuwe stickers met elk een geheime activatiecode. De codes worden ENKEL nu getoond (daarna staat alleen de hash in de database).
  app.post('/api/beheer/nfc-tags', async (req, res) => {
    const b = req.body || {};
    const aantal = Number(b.aantal), inkoop = Number(b.inkoop_cent || 0), verkoop = Number(b.verkoop_cent || 0);
    if (![1, 10, 50, 100, 1000].includes(aantal)) return res.status(400).json({ fout: 'Kies 1, 10, 50, 100 of 1.000 stickers.' });
    if (![inkoop, verkoop].every(n => Number.isInteger(n) && n >= 0 && n <= 1e7)) return res.status(400).json({ fout: 'Ongeldige prijs.' });
    const codes = Array.from({ length: aantal }, nieuweCode);
    const hashes = await Promise.all(codes.map(c => maakHash(normCode(c))));
    const c = await db.connect(), uit = [];
    try {
      await c.query('BEGIN');
      for (let i = 0; i < aantal; i++) {
        const { rows: [{ n }] } = await c.query("SELECT nextval('nfc_tag_nr')::int AS n");
        const id = 'DD' + String(n).padStart(3, '0');
        await c.query('INSERT INTO nfc_tags (id, inkoop_cent, verkoop_cent, notitie) VALUES ($1, $2, $3, $4)', [id, inkoop, verkoop, tekst(b.notitie, 200)]);
        await c.query('INSERT INTO nfc_activatiecodes (tag_id, code_hash) VALUES ($1, $2)', [id, hashes[i]]);
        uit.push({ id, code: codes[i], url: tagUrl(id) });
      }
      await c.query('COMMIT');
    } catch (err) { await c.query('ROLLBACK').catch(() => {}); throw err; } finally { c.release(); }
    vraagPublicatie(); // nieuwe stickerpagina's op de website
    res.status(201).json({ ok: true, stickers: uit });
  });

  app.post('/api/beheer/nfc-tags/:id/code', async (req, res) => {
    const id = String(req.params.id).toUpperCase();
    const { rows: [t] } = await db.query('SELECT status FROM nfc_tags WHERE id = $1', [id]);
    if (!t) return res.status(404).json({ fout: 'Sticker niet gevonden.' });
    if (t.status === 'geactiveerd') return res.status(400).json({ fout: 'Deze sticker is geactiveerd. Ontkoppel hem eerst als hij een nieuwe eigenaar moet krijgen.' });
    const code = nieuweCode();
    await db.query(`INSERT INTO nfc_activatiecodes (tag_id, code_hash) VALUES ($1, $2)
      ON CONFLICT (tag_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, aangemaakt = now(), gebruikt_op = NULL, mislukt = 0`, [id, await maakHash(normCode(code))]);
    res.json({ ok: true, id, code, url: tagUrl(id) });
  });

  app.patch('/api/beheer/nfc-tags/:id', async (req, res) => {
    const id = String(req.params.id).toUpperCase(), b = req.body || {};
    const { rows: [t] } = await db.query('SELECT * FROM nfc_tags WHERE id = $1', [id]);
    if (!t) return res.status(404).json({ fout: 'Sticker niet gevonden.' });
    const n = { ...t };
    if (b.status !== undefined) { if (!TAG_STATUSSEN.includes(b.status)) return res.status(400).json({ fout: 'Onbekende status.' }); n.status = b.status; }
    if (b.bestemming !== undefined) { n.bestemming = b.bestemming ? googleLink(b.bestemming) : ''; if (n.bestemming === null) return res.status(400).json({ fout: 'Alleen links van Google zijn toegestaan.' }); }
    for (const [k, max] of [['naam', 60], ['vestiging', 80], ['bedrijf', 120], ['notitie', 1000]]) if (b[k] !== undefined) n[k] = tekst(b[k], max);
    for (const k of ['inkoop_cent', 'verkoop_cent']) if (b[k] !== undefined) { const g = Number(b[k]); if (!Number.isInteger(g) || g < 0 || g > 1e7) return res.status(400).json({ fout: 'Ongeldige prijs.' }); n[k] = g; }
    if (b.bestelling_id !== undefined) {
      if (b.bestelling_id === '' || b.bestelling_id === null) n.bestelling_id = null;
      else { const { rowCount } = await db.query('SELECT 1 FROM nfc_bestellingen WHERE id = $1', [Number(b.bestelling_id) || 0]); if (!rowCount) return res.status(400).json({ fout: 'Die bestelling bestaat niet.' }); n.bestelling_id = Number(b.bestelling_id); }
    }
    if (b.klant_email !== undefined) {
      const e = tekst(b.klant_email, 120).toLowerCase();
      if (!e) n.klant_id = null;
      else { const { rows: [k] } = await db.query('SELECT id FROM nfc_klanten WHERE email = $1', [e]); if (!k) return res.status(400).json({ fout: 'Geen klant met dat e-mailadres. De klant maakt een account aan bij het activeren.' }); n.klant_id = k.id; }
    }
    if (b.ontkoppelen === true) { n.klant_id = null; n.bestemming = ''; n.status = 'verkocht'; n.geactiveerd_op = null; await db.query('DELETE FROM nfc_activatiecodes WHERE tag_id = $1', [id]); }
    if (n.status === 'geactiveerd' && (!n.bestemming || !n.klant_id)) return res.status(400).json({ fout: 'Een geactiveerde sticker heeft een eigenaar en een Google-link nodig.' });
    if (n.status === 'geactiveerd' && !n.geactiveerd_op) n.geactiveerd_op = new Date();
    await db.query(`UPDATE nfc_tags SET status=$2, bestemming=$3, naam=$4, vestiging=$5, bedrijf=$6, notitie=$7, inkoop_cent=$8, verkoop_cent=$9, bestelling_id=$10, klant_id=$11, geactiveerd_op=$12, bijgewerkt=now() WHERE id=$1`,
      [id, n.status, n.bestemming, n.naam, n.vestiging, n.bedrijf, n.notitie, n.inkoop_cent, n.verkoop_cent, n.bestelling_id, n.klant_id, n.geactiveerd_op]);
    if (n.status !== t.status || n.bestemming !== t.bestemming) vraagPublicatie();
    res.json({ ok: true });
  });

  app.get('/api/beheer/nfc-tags/export.csv', async (req, res) => {
    const { rows } = await db.query(`SELECT ${VELDEN} FROM nfc_tags t LEFT JOIN nfc_klanten k ON k.id = t.klant_id LEFT JOIN nfc_activatiecodes a ON a.tag_id = t.id ORDER BY t.id`);
    const cel = v => { const s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v); return /^[=+\-@\t\r]/.test(s) ? `"'${s.replace(/"/g, '""')}"` : `"${s.replace(/"/g, '""')}"`; }; // geen formule-injectie in Excel
    const kop = ['id', 'url', 'status', 'bedrijf', 'naam', 'vestiging', 'klant_email', 'google_link', 'geactiveerd_op', 'openingen', 'inkoop_eur', 'verkoop_eur', 'bestelling', 'aangemaakt'];
    const lijnen = rows.map(r => [r.id, tagUrl(r.id), r.status, r.bedrijf, r.naam, r.vestiging, r.klant_email, r.bestemming, r.geactiveerd_op, r.openingen, (r.inkoop_cent / 100).toFixed(2), (r.verkoop_cent / 100).toFixed(2), r.bestelling_id, r.aangemaakt].map(cel).join(';'));
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="nfc-stickers-${new Date().toISOString().slice(0, 10)}.csv"` })
      .send('\uFEFF' + [kop.join(';'), ...lijnen].join('\r\n'));
  });

  app.patch('/api/beheer/nfc-klanten/:id', async (req, res) => {
    if (!/^\d{1,12}$/.test(req.params.id)) return res.status(400).json({ fout: 'Ongeldig.' });
    if (typeof req.body?.actief !== 'boolean') return res.status(400).json({ fout: 'Ongeldig.' });
    await db.query('UPDATE nfc_klanten SET actief = $2 WHERE id = $1', [req.params.id, req.body.actief]);
    if (!req.body.actief) await db.query('DELETE FROM nfc_sessies WHERE klant_id = $1', [req.params.id]);
    res.json({ ok: true });
  });

}

// Voor de bouw van de website: welke stickerpagina's er zijn en waar actieve stickers naartoe gaan (geen persoonsgegevens).
export async function publiekeTags(db) {
  const { rows } = await db.query('SELECT id, status, bestemming FROM nfc_tags ORDER BY id');
  return rows.map(t => {
    const actief = t.status === 'geactiveerd' && googleLink(t.bestemming);
    return actief ? { id: t.id, s: 'actief', b: googleLink(t.bestemming) } : { id: t.id, s: t.status === 'geblokkeerd' || t.status === 'gedeactiveerd' ? 'geblokkeerd' : 'niet-geactiveerd' };
  });
}

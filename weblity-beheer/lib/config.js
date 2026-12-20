// Koppelingen (API-sleutels e.d.) die je vanuit het beheer instelt.
//
// - Waarden worden versleuteld (AES-256-GCM) in de database bewaard; de sleutel is
//   afgeleid van SESSION_SECRET en staat dus nooit in de database zelf.
// - Geheime waarden gaan NOOIT terug naar de browser: het beheer ziet alleen
//   "ingesteld" en de laatste 4 tekens.
// - Een waarde uit het beheer gaat voor op dezelfde omgevingsvariabele in Render.
import crypto from 'node:crypto';

export const KOPPELINGEN = {
  GOOGLE_SERVICE_ACCOUNT_JSON: { geheim: true, label: 'Google serviceaccount (JSON-sleutel)',
    check: v => { const j = JSON.parse(v); if (!j.client_email || !/PRIVATE KEY/.test(j.private_key || '')) throw new Error('Dit is geen sleutel van een serviceaccount (client_email en private_key ontbreken).'); return JSON.stringify(j); } },
  GSC_SITE_URL: { label: 'Search Console-property',
    check: v => { v = v.trim(); if (!/^sc-domain:[a-z0-9.-]+\.[a-z]{2,}$/.test(v) && !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/$/.test(v)) throw new Error('Gebruik "sc-domain:jouwdomein.be" of "https://jouwdomein.be/" (met slash op het einde).'); return v; } },
  GA4_PROPERTY_ID: { label: 'GA4 property-ID (nummer)',
    check: v => { v = v.replace(/^properties\//, '').trim(); if (!/^\d{6,12}$/.test(v)) throw new Error('Het property-ID is een nummer van 6 à 12 cijfers (Beheer → Property-instellingen). Niet de G-code.'); return v; } },
  PAGESPEED_API_KEY: { geheim: true, label: 'PageSpeed API-sleutel (optioneel)',
    check: v => { v = v.trim(); if (!/^[A-Za-z0-9_-]{20,60}$/.test(v)) throw new Error('Dat lijkt geen Google API-sleutel.'); return v; } },
  RESEND_API_KEY: { geheim: true, label: 'Resend API-sleutel',
    check: v => { v = v.trim(); if (!/^re_[A-Za-z0-9_]{10,}$/.test(v)) throw new Error('Een Resend-sleutel begint met re_.'); return v; } },
  MAIL_FROM: { label: 'Afzender e-mail',
    check: v => { v = v.trim(); if (!/^([^<>]{1,60}<)?[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}>?$/i.test(v)) throw new Error('Bv. "DigitalDirect <meldingen@jouwdomein.be>" of "onboarding@resend.dev".'); return v; } },
  MAIL_TO: { label: 'Meldingen naar (jouw e-mail)',
    check: v => { const l = v.split(',').map(s => s.trim()).filter(Boolean); if (!l.length || l.length > 3 || !l.every(e => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e))) throw new Error('Vul één tot drie e-mailadressen in, gescheiden door komma’s.'); return l.join(', '); } },
  STRIPE_SECRET_KEY: { geheim: true, label: 'Stripe geheime sleutel (NFC-betalingen)',
    check: v => { v = v.trim(); if (!/^(sk|rk)_(test|live)_[A-Za-z0-9]{10,}$/.test(v)) throw new Error('Een Stripe-sleutel begint met sk_test_ (testmodus) of sk_live_.'); if (/_live_/.test(v) && process.env.NFC_STRIPE_LIVE !== '1') throw new Error('Live-sleutels worden pas aanvaard als NFC_STRIPE_LIVE=1 in Render staat. Test eerst met een sk_test_-sleutel.'); return v; } },
  STRIPE_WEBHOOK_SECRET: { geheim: true, label: 'Stripe webhook-geheim',
    check: v => { v = v.trim(); if (!/^whsec_[A-Za-z0-9+/=]{10,}$/.test(v)) throw new Error('Het webhook-geheim begint met whsec_.'); return v; } },
  SITE_DEPLOY_HOOK: { geheim: true, label: 'Render Deploy Hook van de website',
    check: v => { v = v.trim(); if (!/^https:\/\/api\.render\.com\/deploy\/srv-[a-z0-9]+\?key=[A-Za-z0-9_-]+$/.test(v)) throw new Error('Kopieer de volledige Deploy Hook-URL uit Render (Settings → Deploy Hook).'); return v; } },
};

let db = null, sleutel = null;
const cache = {};

function versleutel(tekst) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', sleutel, iv);
  const ct = Buffer.concat([c.update(tekst, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), ct].map(b => b.toString('base64')).join('.');
}
function ontsleutel(opslag) {
  const [iv, tag, ct] = opslag.split('.').map(s => Buffer.from(s, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', sleutel, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
}

export async function laadConfig(pool, geheim) {
  db = pool;
  sleutel = crypto.createHash('sha256').update('digitaldirect-koppelingen:' + geheim).digest();
  await db.query(`CREATE TABLE IF NOT EXISTS koppelingen (naam TEXT PRIMARY KEY, waarde TEXT NOT NULL, bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const { rows } = await db.query('SELECT naam, waarde FROM koppelingen');
  for (const r of rows) {
    try { cache[r.naam] = ontsleutel(r.waarde); }
    catch { console.error(`Koppeling ${r.naam} kon niet ontsleuteld worden (is SESSION_SECRET veranderd?). Stel ze opnieuw in via het beheer.`); }
  }
}

/** De huidige waarde: eerst uit het beheer, anders uit de omgevingsvariabelen. */
export const cfg = naam => cache[naam] ?? process.env[naam] ?? '';

export async function zetKoppeling(naam, waarde) {
  const k = KOPPELINGEN[naam];
  if (!k) throw new Error('Onbekende koppeling.');
  let schoon;
  try { schoon = k.check(String(waarde ?? '')); } catch (err) { throw new Error(err instanceof SyntaxError ? 'Dat is geen geldige JSON. Plak de volledige inhoud van het .json-bestand.' : err.message); }
  await db.query(`INSERT INTO koppelingen (naam, waarde, bijgewerkt) VALUES ($1, $2, now())
    ON CONFLICT (naam) DO UPDATE SET waarde = EXCLUDED.waarde, bijgewerkt = now()`, [naam, versleutel(schoon)]);
  cache[naam] = schoon;
}

export async function wisKoppeling(naam) {
  if (!KOPPELINGEN[naam]) throw new Error('Onbekende koppeling.');
  await db.query('DELETE FROM koppelingen WHERE naam = $1', [naam]);
  delete cache[naam];
}

/** Wat het beheer mag zien: nooit de geheime waarde zelf. */
export function koppelingOverzicht() {
  return Object.entries(KOPPELINGEN).map(([naam, k]) => {
    const v = cfg(naam);
    let toon = '';
    if (v) {
      if (naam === 'GOOGLE_SERVICE_ACCOUNT_JSON') { try { toon = JSON.parse(v).client_email; } catch { toon = 'ingesteld'; } }
      else toon = k.geheim ? '••••' + v.slice(-4) : v;
    }
    return { naam, label: k.label, geheim: Boolean(k.geheim), ingesteld: Boolean(v), bron: cache[naam] !== undefined ? 'beheer' : (process.env[naam] ? 'render' : ''), toon };
  });
}

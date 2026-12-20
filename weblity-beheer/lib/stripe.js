// Stripe Checkout zonder extra pakket: rechtstreeks via de REST API van Stripe.
// - De sleutels staan enkel in Render (env) of versleuteld in de tabel `koppelingen`, nooit in de browser.
// - Live-sleutels worden pas aanvaard als NFC_STRIPE_LIVE=1 in Render staat (eerst testen in Test Mode).
// - Een bestelling wordt pas "betaald" na een webhook met geldige handtekening én een gecontroleerd bedrag.
import crypto from 'node:crypto';
import { cfg } from './config.js';

export function stripeSleutel() {
  const k = cfg('STRIPE_SECRET_KEY');
  if (!/^(sk|rk)_(test|live)_[A-Za-z0-9]{10,}$/.test(k)) return '';
  if (/_live_/.test(k) && process.env.NFC_STRIPE_LIVE !== '1') return '';
  return k;
}
export const stripeModus = () => { const k = stripeSleutel(); return !k ? '' : /_live_/.test(k) ? 'live' : 'test'; };
export const stripeActief = () => Boolean(stripeSleutel() && cfg('STRIPE_WEBHOOK_SECRET'));

function formulier(obj, voor = '', uit = []) {
  for (const [k, v] of Object.entries(obj)) {
    const sleutel = voor ? `${voor}[${k}]` : k;
    if (v === undefined || v === null) continue;
    if (typeof v === 'object') formulier(v, sleutel, uit);
    else uit.push(encodeURIComponent(sleutel) + '=' + encodeURIComponent(String(v)));
  }
  return uit.join('&');
}

async function stripe(pad, body, methode = 'POST') {
  const r = await fetch('https://api.stripe.com/v1/' + pad, {
    method: methode,
    headers: { Authorization: 'Bearer ' + stripeSleutel(), 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
    body: body ? formulier(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || 'Stripe antwoordde met ' + r.status);
  return j;
}

/** Maakt een Checkout-sessie. regels: [{ naam, bedrag_cent, aantal }] — som moet gelijk zijn aan totaal_cent. */
export async function maakCheckout({ bestellingId, email, taal, regels, totaal_cent, succesUrl, annuleerUrl }) {
  const som = regels.reduce((s, r) => s + r.bedrag_cent * r.aantal, 0);
  if (som !== totaal_cent) throw new Error('Bedrag klopt niet.');
  const line_items = {};
  regels.forEach((r, i) => {
    line_items[i] = { quantity: r.aantal, price_data: { currency: 'eur', unit_amount: r.bedrag_cent, product_data: { name: r.naam } } };
  });
  return stripe('checkout/sessions', {
    mode: 'payment',
    customer_email: email,
    locale: taal === 'fr' ? 'fr' : taal === 'en' ? 'en' : 'nl',
    client_reference_id: String(bestellingId),
    metadata: { bestelling_id: String(bestellingId) },
    payment_intent_data: { metadata: { bestelling_id: String(bestellingId) } },
    line_items,
    success_url: succesUrl,
    cancel_url: annuleerUrl,
    expires_at: Math.floor(Date.now() / 1000) + 2 * 3600,
  });
}

/** Controleert de Stripe-Signature-header (HMAC-SHA256 over "t.ruwe_body"), max. 5 minuten oud. */
export function controleerWebhook(ruw, header, geheim = cfg('STRIPE_WEBHOOK_SECRET'), nu = Date.now()) {
  if (!geheim || !header || !Buffer.isBuffer(ruw)) return null;
  const delen = String(header).split(',').map(x => x.trim().split('='));
  const t = Number(delen.find(([k]) => k === 't')?.[1]);
  const handtekeningen = delen.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !handtekeningen.length || Math.abs(nu / 1000 - t) > 300) return null;
  const verwacht = crypto.createHmac('sha256', geheim).update(`${t}.`).update(ruw).digest();
  const ok = handtekeningen.some(h => { const b = Buffer.from(h, 'hex'); return b.length === verwacht.length && crypto.timingSafeEqual(b, verwacht); });
  if (!ok) return null;
  try { return JSON.parse(ruw.toString('utf8')); } catch { return null; }
}

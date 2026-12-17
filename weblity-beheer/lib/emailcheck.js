// Vangt e-mailadressen op die geen mail kunnen ontvangen (tikfouten zoals @icloud.be of
// domeinen zonder mailserver), zodat de klant zijn bevestiging echt krijgt.
import { promises as dns } from 'node:dns';

const TIKFOUT = {
  'icloud.be': 'icloud.com', 'icloud.nl': 'icloud.com', 'icloud.fr': 'icloud.com', 'icloud.co': 'icloud.com', 'iclod.com': 'icloud.com', 'icoud.com': 'icloud.com',
  'gmail.be': 'gmail.com', 'gmail.nl': 'gmail.com', 'gmail.fr': 'gmail.com', 'gmail.co': 'gmail.com', 'gmial.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.con': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com',
};

const metTijdslimiet = (p, ms) => Promise.race([p, new Promise((_, nee) => setTimeout(() => nee(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), ms))]);

/** Geeft null als het adres mail kan ontvangen, anders { suggestie } (suggestie kan '' zijn). */
export async function emailProbleem(email) {
  const [lokaal, domein = ''] = String(email).toLowerCase().split('@');
  const d = domein.trim();
  if (!d) return { suggestie: '' };
  // Bekende tikfout (zoals @icloud.be): zeker fout, ook zonder DNS.
  if (TIKFOUT[d]) return { suggestie: `${lokaal}@${TIKFOUT[d]}` };
  try {
    const mx = await metTijdslimiet(dns.resolveMx(d), 3000);
    // Alleen een expliciete "null MX" (RFC 7505) blokkeert: het domein zegt zelf dat het geen e-mail ontvangt.
    if (mx.length && mx.every(r => !r.exchange || r.exchange === '.')) return { suggestie: '' };
  } catch { /* DNS-fouten nooit als reden om een klant te weigeren */ }
  return null;
}

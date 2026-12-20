// Google Review NFC — pakketten en prijsberekening. Gedeeld door de site (bouw) en het beheer (server).
// De prijzen zelf staan in prijzen.mjs (nfc_1, nfc_3, nfc_5, nfc_10) en zijn aan te passen in /admin → Prijzen.

export const NFC_PAKKETTEN = [
  { id: 'starter', sleutel: 'nfc_1', aantal: 1 },
  { id: 'business', sleutel: 'nfc_3', aantal: 3 },
  { id: 'professional', sleutel: 'nfc_5', aantal: 5 },
  { id: 'enterprise', sleutel: 'nfc_10', aantal: 10 },
];
export const NFC_MAX = 250;

/** Goedkoopste combinatie van pakketten voor `n` stickers (exact n). Geeft { totaal, pakketten: {sleutel: aantal} } of null. */
export function nfcPrijs(n, prijzen) {
  n = Number(n);
  if (!Number.isInteger(n) || n < 1 || n > NFC_MAX) return null;
  const pk = NFC_PAKKETTEN.map(p => ({ ...p, prijs: Number(prijzen[p.sleutel]) })).filter(p => Number.isFinite(p.prijs) && p.prijs > 0);
  if (!pk.some(p => p.aantal === 1)) return null;
  const best = [0], keuze = [null];
  for (let i = 1; i <= n; i++) {
    best[i] = Infinity;
    for (const p of pk) if (p.aantal <= i && best[i - p.aantal] + p.prijs < best[i]) { best[i] = best[i - p.aantal] + p.prijs; keuze[i] = p; }
  }
  const pakketten = {};
  for (let i = n; i > 0; i -= keuze[i].aantal) pakketten[keuze[i].sleutel] = (pakketten[keuze[i].sleutel] || 0) + 1;
  return { totaal: best[n], pakketten };
}

export const NFC_STATUSSEN = ['nieuw', 'bevestigd', 'betaald', 'geprogrammeerd', 'verzonden', 'afgerond', 'geannuleerd'];

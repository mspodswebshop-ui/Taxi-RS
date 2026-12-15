// Google-koppelingen: Search Console, Analytics 4 (GA4) en PageSpeed Insights.
//
// Er wordt NOOIT data verzonnen. Is een koppeling niet ingesteld of faalt ze,
// dan krijgt het beheer { gekoppeld: false, reden } en toont het dat eerlijk.
//
// Instellen (zie README.md):
//   GOOGLE_SERVICE_ACCOUNT_JSON  de volledige JSON-sleutel van een serviceaccount
//   GSC_SITE_URL                 bv. "sc-domain:digitaldirect.be" of "https://digitaldirect.be/"
//   GA4_PROPERTY_ID              het nummer van de GA4-property, bv. "456789012"
//   PAGESPEED_API_KEY            optioneel; zonder sleutel werkt PageSpeed ook, met een lagere limiet
import crypto from 'node:crypto';
import { cfg } from './config.js';

// Alles wordt bij elke aanroep opnieuw gelezen, zodat een wijziging in het beheer meteen werkt.
let vorigeJson = null, vorigAccount = null;
function acc() {
  const ruw = cfg('GOOGLE_SERVICE_ACCOUNT_JSON');
  if (ruw !== vorigeJson) {
    vorigeJson = ruw; vorigAccount = null; tokens.clear();
    try { const j = JSON.parse(ruw); if (j.client_email && j.private_key) vorigAccount = { email: j.client_email, sleutel: j.private_key.replace(/\\n/g, '\n') }; } catch { /* leeg of ongeldig */ }
  }
  return vorigAccount;
}
const gscSite = () => cfg('GSC_SITE_URL').trim();
const ga4 = () => cfg('GA4_PROPERTY_ID').replace(/^properties\//, '').trim();

export function status() {
  const account = acc(), GSC_SITE = gscSite(), GA4 = ga4();
  return {
    serviceAccount: account ? { gekoppeld: true, email: account.email } : { gekoppeld: false, reden: 'Nog geen Google-serviceaccount ingesteld' },
    searchConsole: account && GSC_SITE ? { gekoppeld: true, site: GSC_SITE } : { gekoppeld: false, reden: !account ? 'Geen serviceaccount' : 'Search Console-property ontbreekt' },
    analytics: account && GA4 ? { gekoppeld: true, property: GA4 } : { gekoppeld: false, reden: !account ? 'Geen serviceaccount' : 'GA4 property-ID ontbreekt' },
    pagespeed: { gekoppeld: true, metSleutel: Boolean(cfg('PAGESPEED_API_KEY')) },
  };
}

/** Test de Google-koppeling: welke Search Console-sites mag de serviceaccount zien? */
export async function test() {
  const account = acc();
  if (!account) throw new Error('Stel eerst de serviceaccount in.');
  const j = await api(SC_SCOPE, 'https://www.googleapis.com/webmasters/v3/sites');
  const sites = (j.siteEntry || []).map(s => s.siteUrl);
  const uit = { email: account.email, sites, gsc: null, ga4: null };
  if (gscSite()) uit.gsc = sites.includes(gscSite()) ? 'ok' : `De serviceaccount heeft nog geen toegang tot ${gscSite()}. Voeg ${account.email} toe als gebruiker in Search Console.`;
  if (ga4()) {
    try { await api(GA_SCOPE, `https://analyticsdata.googleapis.com/v1beta/properties/${ga4()}:runReport`, { dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }], metrics: [{ name: 'activeUsers' }] }); uit.ga4 = 'ok'; }
    catch (err) { uit.ga4 = err.message; }
  }
  return uit;
}

// ---------- Toegangstoken via een ondertekende JWT (geen extra pakketten nodig) ----------
const tokens = new Map();
const b64 = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
async function token(scope) {
  const account = acc();
  const t = tokens.get(scope);
  if (t && t.tot > Date.now() + 60_000) return t.waarde;
  const nu = Math.floor(Date.now() / 1000);
  const kop = b64({ alg: 'RS256', typ: 'JWT' });
  const lijf = b64({ iss: account.email, scope, aud: 'https://oauth2.googleapis.com/token', iat: nu, exp: nu + 3600 });
  const handtekening = crypto.createSign('RSA-SHA256').update(`${kop}.${lijf}`).sign(account.sleutel).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${kop}.${lijf}.${handtekening}` }),
    signal: AbortSignal.timeout(15_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('Google weigert de serviceaccount: ' + (j.error_description || j.error || r.status));
  tokens.set(scope, { waarde: j.access_token, tot: Date.now() + (j.expires_in || 3600) * 1000 });
  return j.access_token;
}

async function api(scope, url, body) {
  const r = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + await token(scope), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const melding = j.error?.message || r.statusText;
    if (r.status === 403) throw new Error(`Geen toegang (${melding}). Voeg ${acc()?.email} toe als gebruiker.`);
    throw new Error(melding);
  }
  return j;
}

// ---------- Cache in de database, zodat we Google niet bij elke klik aanroepen ----------
let db = null;
export function gebruikDb(pool) { db = pool; }
async function gecachet(sleutel, minuten, maak) {
  if (db) {
    const { rows } = await db.query('SELECT data, tijd FROM google_cache WHERE sleutel = $1', [sleutel]);
    if (rows[0] && Date.now() - new Date(rows[0].tijd).getTime() < minuten * 60_000) return { ...rows[0].data, opgehaald: rows[0].tijd };
  }
  const data = await maak();
  if (db) await db.query(`INSERT INTO google_cache (sleutel, data, tijd) VALUES ($1, $2, now())
    ON CONFLICT (sleutel) DO UPDATE SET data = EXCLUDED.data, tijd = EXCLUDED.tijd`, [sleutel, data]);
  return { ...data, opgehaald: new Date().toISOString() };
}
export async function wisCache() { if (db) await db.query('DELETE FROM google_cache'); }

const SC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const scUrl = pad => `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(gscSite())}${pad}`;

/** Search Console: klikken, vertoningen, CTR, positie, per dag + toppagina's + topzoekwoorden. */
export async function searchConsole(van, tot) {
  if (!acc() || !gscSite()) return { gekoppeld: false, reden: status().searchConsole.reden };
  try {
    return { gekoppeld: true, ...await gecachet(`gsc:${gscSite()}:${van}:${tot}`, 180, async () => {
      const q = (dims, limit = 25) => api(SC_SCOPE, scUrl('/searchAnalytics/query'), { startDate: van, endDate: tot, dimensions: dims, rowLimit: limit, dataState: 'all' });
      const [totaal, dagen, paginas, woorden, landen, apparaten] = await Promise.all([q([]), q(['date'], 500), q(['page'], 25), q(['query'], 50), q(['country'], 10), q(['device'], 5)]);
      const rij = r => ({ klikken: r.clicks, vertoningen: r.impressions, ctr: r.ctr, positie: r.position });
      return {
        totaal: totaal.rows?.[0] ? rij(totaal.rows[0]) : { klikken: 0, vertoningen: 0, ctr: 0, positie: null },
        dagen: (dagen.rows || []).map(r => ({ dag: r.keys[0], ...rij(r) })),
        paginas: (paginas.rows || []).map(r => ({ pagina: r.keys[0], ...rij(r) })),
        woorden: (woorden.rows || []).map(r => ({ woord: r.keys[0], ...rij(r) })),
        landen: (landen.rows || []).map(r => ({ land: r.keys[0], ...rij(r) })),
        apparaten: (apparaten.rows || []).map(r => ({ apparaat: r.keys[0], ...rij(r) })),
      };
    }) };
  } catch (err) { return { gekoppeld: false, fout: true, reden: err.message }; }
}

/** De ingediende sitemaps en hun status volgens Google. */
export async function sitemaps() {
  if (!acc() || !gscSite()) return { gekoppeld: false, reden: status().searchConsole.reden };
  try {
    return { gekoppeld: true, ...await gecachet('gsc:sitemaps', 360, async () => {
      const j = await api(SC_SCOPE, scUrl('/sitemaps'));
      return { sitemaps: (j.sitemap || []).map(s => ({ pad: s.path, laatstGelezen: s.lastDownloaded || null, ingediend: s.lastSubmitted || null,
        fouten: Number(s.errors || 0), waarschuwingen: Number(s.warnings || 0), inBehandeling: !!s.isPending,
        urls: (s.contents || []).reduce((a, c) => a + Number(c.submitted || 0), 0) })) };
    }) };
  } catch (err) { return { gekoppeld: false, fout: true, reden: err.message }; }
}

/**
 * Hoeveel pagina's Google echt geïndexeerd heeft, via de URL Inspection API
 * (limiet: 2.000 controles per dag). Het resultaat blijft 24 uur bewaard.
 */
export async function indexering(urls) {
  if (!acc() || !gscSite()) return { gekoppeld: false, reden: status().searchConsole.reden };
  try {
    return { gekoppeld: true, ...await gecachet('gsc:index', 24 * 60, async () => {
      const lijst = urls.slice(0, 120), uit = [];
      for (let i = 0; i < lijst.length; i += 5) {
        uit.push(...await Promise.all(lijst.slice(i, i + 5).map(async url => {
          try {
            const j = await api(SC_SCOPE, 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: url, siteUrl: gscSite(), languageCode: 'nl-BE' });
            const r = j.inspectionResult?.indexStatusResult || {};
            return { url, verdict: r.verdict || 'ONBEKEND', toestand: r.coverageState || '', laatsteCrawl: r.lastCrawlTime || null };
          } catch (err) { return { url, verdict: 'FOUT', toestand: err.message }; }
        })));
      }
      return { gecontroleerd: uit.length, geindexeerd: uit.filter(u => u.verdict === 'PASS').length, paginas: uit };
    }) };
  } catch (err) { return { gekoppeld: false, fout: true, reden: err.message }; }
}

/** GA4: bezoekers per dag, verkeersbronnen, toppagina's en conversies. */
export async function analytics(van, tot) {
  if (!acc() || !ga4()) return { gekoppeld: false, reden: status().analytics.reden };
  try {
    return { gekoppeld: true, ...await gecachet(`ga4:${ga4()}:${van}:${tot}`, 120, async () => {
      const rapport = body => api(GA_SCOPE, `https://analyticsdata.googleapis.com/v1beta/properties/${ga4()}:runReport`, { dateRanges: [{ startDate: van, endDate: tot }], ...body });
      const getal = (r, i) => Number(r.metricValues?.[i]?.value || 0);
      const [totaal, dagen, bronnen, paginas, events] = await Promise.all([
        rapport({ metrics: [{ name: 'activeUsers' }, { name: 'sessions' }, { name: 'screenPageViews' }, { name: 'engagementRate' }] }),
        rapport({ dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'sessions' }], orderBys: [{ dimension: { dimensionName: 'date' } }], limit: 400 }),
        rapport({ dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }, { name: 'activeUsers' }], limit: 12 }),
        rapport({ dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }], limit: 20 }),
        rapport({ dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }], dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: { values: ['generate_lead', 'whatsapp', 'bellen', 'cta_offerte', 'cta_calculator'] } } } }),
      ]);
      const t = totaal.rows?.[0];
      return {
        totaal: { gebruikers: t ? getal(t, 0) : 0, sessies: t ? getal(t, 1) : 0, weergaven: t ? getal(t, 2) : 0, betrokkenheid: t ? getal(t, 3) : 0 },
        dagen: (dagen.rows || []).map(r => { const d = r.dimensionValues[0].value; return { dag: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, gebruikers: getal(r, 0), sessies: getal(r, 1) }; }),
        bronnen: (bronnen.rows || []).map(r => ({ bron: r.dimensionValues[0].value, sessies: getal(r, 0), gebruikers: getal(r, 1) })),
        paginas: (paginas.rows || []).map(r => ({ pad: r.dimensionValues[0].value, weergaven: getal(r, 0), gebruikers: getal(r, 1) })),
        events: (events.rows || []).map(r => ({ naam: r.dimensionValues[0].value, aantal: getal(r, 0) })),
      };
    }) };
  } catch (err) { return { gekoppeld: false, fout: true, reden: err.message }; }
}

/** PageSpeed Insights (Lighthouse + echte Core Web Vitals van Chrome-gebruikers als die er zijn). */
export async function pagespeed(url, strategie = 'mobile', vers = false) {
  const sleutel = `psi:${strategie}:${url}`;
  try {
    if (vers && db) await db.query('DELETE FROM google_cache WHERE sleutel = $1', [sleutel]);
    return { gekoppeld: true, ...await gecachet(sleutel, 12 * 60, async () => {
      const p = new URLSearchParams({ url, strategy: strategie });
      for (const c of ['performance', 'seo', 'accessibility', 'best-practices']) p.append('category', c);
      if (cfg('PAGESPEED_API_KEY')) p.set('key', cfg('PAGESPEED_API_KEY'));
      const r = await fetch('https://www.googleapis.com/pagespeedonline/v5/runPagespeed?' + p, { signal: AbortSignal.timeout(90_000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error?.message || 'PageSpeed gaf fout ' + r.status);
      const lh = j.lighthouseResult || {}, cat = lh.categories || {}, a = lh.audits || {};
      const score = c => (cat[c]?.score == null ? null : Math.round(cat[c].score * 100));
      const veld = j.loadingExperience?.metrics || null;
      const cwv = m => veld?.[m] ? { waarde: veld[m].percentile, oordeel: veld[m].category } : null;
      return {
        url, strategie,
        scores: { prestaties: score('performance'), seo: score('seo'), toegankelijkheid: score('accessibility'), praktijken: score('best-practices') },
        lab: { lcp: a['largest-contentful-paint']?.displayValue || null, cls: a['cumulative-layout-shift']?.displayValue || null,
          tbt: a['total-blocking-time']?.displayValue || null, fcp: a['first-contentful-paint']?.displayValue || null, si: a['speed-index']?.displayValue || null },
        // Echte gebruikersdata (CrUX). Nieuwe of kleine sites hebben die vaak (nog) niet.
        veld: veld ? { lcp: cwv('LARGEST_CONTENTFUL_PAINT_MS'), inp: cwv('INTERACTION_TO_NEXT_PAINT'), cls: cwv('CUMULATIVE_LAYOUT_SHIFT_SCORE'), oordeel: j.loadingExperience.overall_category || null } : null,
        mobiel: { viewport: a.viewport?.score === 1, tekstLeesbaar: a['font-size'] ? a['font-size'].score === 1 : null, tikdoelen: a['tap-targets'] ? a['tap-targets'].score === 1 : null },
        kansen: Object.values(a).filter(x => x.details?.type === 'opportunity' && x.score !== null && x.score < 0.9).slice(0, 6).map(x => ({ titel: x.title, winst: x.displayValue || '' })),
      };
    }) };
  } catch (err) { return { gekoppeld: false, fout: true, reden: err.message }; }
}

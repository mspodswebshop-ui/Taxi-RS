// Interne SEO-audit van de live website. Dit is ONZE eigen score (0–100) op basis van
// technische controles; het is geen cijfer van Google en zegt niets over je ranking.
//
// Wat er gecontroleerd wordt: bereikbaarheid, titel, beschrijving, h1, noindex,
// canonical, hreflang, gestructureerde gegevens, deelafbeelding, ALT-teksten,
// hoeveelheid tekst, taal, snelheid, kapotte interne links, sitemap en robots.txt.

const ontsnapt = t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ');
function meta(html, naam) {
  for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
    const n = /(?:name|property)\s*=\s*["']([^"']+)["']/i.exec(m[0])?.[1]?.toLowerCase();
    if (n === naam) return ontsnapt(/content\s*=\s*["']([^"']*)["']/i.exec(m[0])?.[1] || '').trim();
  }
  return null;
}

async function haal(url, ms = 20_000, methode = 'GET') {
  const begin = Date.now();
  const r = await fetch(url, { method: methode, redirect: 'manual', signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'DigitalDirectAudit/2.0' } });
  const tekst = methode === 'GET' ? await r.text() : '';
  return { status: r.status, locatie: r.headers.get('location'), tekst, ms: Date.now() - begin };
}

function controleer(url, site, html, status, ms) {
  const titel = ontsnapt(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '').trim();
  const beschrijving = meta(html, 'description');
  const robots = (meta(html, 'robots') || '').toLowerCase();
  const canonical = /<link\s[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i.exec(html)?.[1] || null;
  const hreflang = (html.match(/<link\s[^>]*hreflang=/gi) || []).length;
  const h1 = (html.match(/<h1[\s>]/gi) || []).length;
  const koppen = [...html.matchAll(/<h([1-6])[\s>]/gi)].map(m => Number(m[1]));
  const sprong = koppen.some((k, i) => i > 0 && k - koppen[i - 1] > 1);
  const lang = /<html[^>]*\slang=["'][a-z]{2}/i.test(html);
  const og = !!meta(html, 'og:image');
  const ld = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const ldOk = ld.length > 0 && ld.every(b => { try { JSON.parse(b); return true; } catch { return false; } });
  const beelden = [...html.matchAll(/<img\s[^>]*>/gi)].map(m => m[0]);
  const zonderAlt = beelden.filter(t => !/\salt\s*=\s*["'][^"']+["']/i.test(t) && !/aria-hidden/i.test(t)).map(t => /src=["']([^"']+)/i.exec(t)?.[1] || '?');
  const zonderLazy = beelden.filter(t => !/loading=["']lazy/i.test(t) && !/fetchpriority=["']high/i.test(t)).length;
  const zichtbaar = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const woorden = ontsnapt(zichtbaar).split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  const kb = Math.round(Buffer.byteLength(html) / 1024);
  const noindex = robots.includes('noindex');
  const links = [...html.matchAll(/<a\s[^>]*href=["']([^"'#]+)/gi)].map(m => m[1]);
  const intern = [...new Set(links.map(h => { try { return new URL(h, url).href; } catch { return null; } })
    .filter(h => h && h.startsWith(site + '/')).map(h => h.split('#')[0].split('?')[0]))];

  const punten = [
    { id: 'status', gewicht: 3, ok: status === 200, tekst: status === 200 ? 'Pagina bereikbaar' : `Pagina geeft status ${status}` },
    { id: 'titel', gewicht: 3, ok: titel.length >= 25 && titel.length <= 65, tekst: !titel ? 'Geen titel' : `Titel: ${titel.length} tekens` + (titel.length > 65 ? ' (te lang)' : titel.length < 25 ? ' (te kort)' : '') },
    { id: 'beschrijving', gewicht: 2, ok: !!beschrijving && beschrijving.length >= 70 && beschrijving.length <= 165, tekst: !beschrijving ? 'Geen meta description' : `Meta description: ${beschrijving.length} tekens` + (beschrijving.length > 165 ? ' (te lang)' : beschrijving.length < 70 ? ' (te kort)' : '') },
    { id: 'h1', gewicht: 2, ok: h1 === 1, tekst: h1 === 1 ? 'Eén h1' : h1 === 0 ? 'Geen h1' : `${h1}× h1 (beter één)` },
    { id: 'koppen', gewicht: 1, ok: !sprong, tekst: sprong ? 'Kopstructuur slaat een niveau over' : 'Logische kopstructuur' },
    { id: 'index', gewicht: 3, ok: !noindex, tekst: noindex ? 'noindex: verborgen voor Google' : 'Indexeerbaar' },
    { id: 'canonical', gewicht: 1, ok: !!canonical, tekst: canonical ? 'Canonical aanwezig' : 'Geen canonical' },
    { id: 'hreflang', gewicht: 0, ok: true, tekst: hreflang ? `${hreflang} hreflang-links (vertalingen gekoppeld)` : 'Eén taal, geen hreflang nodig' },
    { id: 'ld', gewicht: 1, ok: ldOk, tekst: ldOk ? 'JSON-LD geldig' : ld.length ? 'Fout in JSON-LD' : 'Geen JSON-LD' },
    { id: 'og', gewicht: 1, ok: og, tekst: og ? 'Open Graph-afbeelding' : 'Geen og:image' },
    { id: 'alt', gewicht: 1, ok: zonderAlt.length === 0, tekst: zonderAlt.length ? `${zonderAlt.length} afbeelding(en) zonder ALT` : 'Alle afbeeldingen hebben ALT' },
    { id: 'lazy', gewicht: 0, ok: zonderLazy <= 1, tekst: zonderLazy <= 1 ? 'Afbeeldingen laden lui' : `${zonderLazy} afbeeldingen zonder lazy loading` },
    { id: 'woorden', gewicht: 1, ok: woorden >= 300, tekst: `${woorden} woorden` + (woorden < 300 ? ' (mik op 300+)' : '') },
    { id: 'taal', gewicht: 1, ok: lang, tekst: lang ? 'Taal ingesteld' : 'Geen lang-attribuut' },
    { id: 'snel', gewicht: 1, ok: ms < 1500 && kb < 250, tekst: `Server-antwoord ${ms} ms, HTML ${kb} kB` },
  ];
  const totaal = punten.reduce((a, p) => a + p.gewicht, 0);
  const score = Math.round(punten.filter(p => p.ok).reduce((a, p) => a + p.gewicht, 0) / totaal * 100);
  return { url, pad: url.replace(site, '') || '/', titel, beschrijving: beschrijving || '', noindex, canonical, score, punten, zonderAlt, intern, woorden };
}

/** Volledige audit. `site` zonder slash op het einde. */
export async function audit(site) {
  const siteChecks = [];
  let urls = [];
  try {
    const sm = await haal(site + '/sitemap.xml');
    urls = [...sm.tekst.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]).filter(u => u.startsWith(site));
    siteChecks.push({ id: 'sitemap', ok: sm.status === 200 && urls.length > 0, tekst: sm.status === 200 ? `sitemap.xml met ${urls.length} URL's` : `sitemap.xml geeft status ${sm.status}` });
  } catch (err) { siteChecks.push({ id: 'sitemap', ok: false, tekst: 'sitemap.xml niet bereikbaar: ' + err.message }); }
  try {
    const rb = await haal(site + '/robots.txt');
    const blok = /^\s*disallow:\s*\/\s*$/im.test(rb.tekst);
    siteChecks.push({ id: 'robots', ok: rb.status === 200 && !blok && /sitemap:/i.test(rb.tekst), tekst: rb.status !== 200 ? 'Geen robots.txt' : blok ? 'robots.txt blokkeert de hele site' : /sitemap:/i.test(rb.tekst) ? 'robots.txt verwijst naar de sitemap' : 'robots.txt noemt de sitemap niet' });
  } catch { siteChecks.push({ id: 'robots', ok: false, tekst: 'robots.txt niet bereikbaar' }); }
  siteChecks.push({ id: 'https', ok: site.startsWith('https://'), tekst: site.startsWith('https://') ? 'HTTPS' : 'Geen HTTPS' });
  const eigen = !/\.onrender\.com$|\.netlify\.app$|\.vercel\.app$|\.github\.io$/.test(new URL(site).hostname);
  siteChecks.push({ id: 'domein', ok: eigen, tekst: eigen ? 'Eigen domeinnaam' : 'Nog op een onrender.com-adres: koppel je eigen .be-domein' });
  try {
    const nf = await haal(site + '/deze-pagina-bestaat-niet-' + Date.now());
    siteChecks.push({ id: '404', ok: nf.status === 404, tekst: nf.status === 404 ? 'Onbekende pagina geeft echte 404' : `Onbekende pagina geeft status ${nf.status} (beter 404)` });
  } catch { /* niet erg */ }

  if (!urls.length) urls = [site + '/'];
  urls = urls.slice(0, 150);
  const paginas = [];
  for (let i = 0; i < urls.length; i += 6) {
    paginas.push(...await Promise.all(urls.slice(i, i + 6).map(async url => {
      try { const r = await haal(url); return controleer(url, site, r.tekst, r.status, r.ms); }
      catch (err) { return { url, pad: url.replace(site, '') || '/', titel: '', beschrijving: '', score: 0, zonderAlt: [], intern: [], punten: [{ id: 'status', gewicht: 3, ok: false, tekst: 'Niet bereikbaar: ' + err.message }] }; }
    })));
  }

  // Kapotte interne links: elke unieke link één keer controleren.
  const bekend = new Map(paginas.map(p => [p.url, p.punten[0].ok ? 200 : 0]));
  const teControleren = [...new Set(paginas.flatMap(p => p.intern))].filter(u => !bekend.has(u)).slice(0, 300);
  for (let i = 0; i < teControleren.length; i += 8) {
    await Promise.all(teControleren.slice(i, i + 8).map(async u => {
      try {
        let r = await haal(u, 15_000, 'HEAD');
        if (r.status >= 300 && r.status < 400 && r.locatie) r = await haal(new URL(r.locatie, u).href, 15_000, 'HEAD');
        bekend.set(u, r.status);
      } catch { bekend.set(u, 0); }
    }));
  }
  const kapot = [];
  for (const p of paginas) for (const u of p.intern) {
    const s = bekend.get(u);
    if (s !== undefined && (s === 0 || s >= 400)) kapot.push({ op: p.pad, naar: u.replace(site, '') || '/', status: s || 'geen antwoord' });
  }
  // Dubbele titels en beschrijvingen.
  const tel = veld => { const m = new Map(); for (const p of paginas) if (p[veld]) m.set(p[veld], (m.get(p[veld]) || 0) + 1); return m; };
  const titels = tel('titel'), beschr = tel('beschrijving');
  for (const p of paginas) {
    const dub = p.titel && titels.get(p.titel) > 1, dubB = p.beschrijving && beschr.get(p.beschrijving) > 1;
    p.punten.push({ id: 'uniek', gewicht: 0, ok: !dub && !dubB, tekst: dub ? 'Titel komt ook op een andere pagina voor' : dubB ? 'Beschrijving komt ook op een andere pagina voor' : 'Unieke titel en beschrijving' });
    if (dub || dubB) p.score = Math.max(0, p.score - 5);
    const k = kapot.filter(x => x.op === p.pad).length;
    p.punten.push({ id: 'links', gewicht: 0, ok: k === 0, tekst: k ? `${k} kapotte interne link(s)` : 'Geen kapotte links' });
    if (k) p.score = Math.max(0, p.score - 5 * Math.min(k, 3));
    delete p.intern;
  }
  const geindexeerd = paginas.filter(p => !p.noindex);
  const paginaScore = geindexeerd.length ? geindexeerd.reduce((a, p) => a + p.score, 0) / geindexeerd.length : 0;
  const siteScore = siteChecks.length ? siteChecks.filter(c => c.ok).length / siteChecks.length * 100 : 0;
  const score = Math.round(paginaScore * 0.85 + siteScore * 0.15);
  return {
    gecontroleerd: new Date().toISOString(), site, score, siteChecks, kapot,
    zonderBeschrijving: paginas.filter(p => !p.beschrijving && !p.noindex).map(p => p.pad),
    zonderAlt: paginas.filter(p => p.zonderAlt.length).map(p => ({ pad: p.pad, beelden: p.zonderAlt })),
    paginas: paginas.sort((a, b) => a.score - b.score || a.pad.localeCompare(b.pad)),
  };
}

/** Aanbevelingen in gewone taal, gesorteerd op impact. */
export function aanbevelingen(a, google = {}) {
  const uit = [];
  const add = (prio, tekst) => uit.push({ prio, tekst });
  for (const c of a.siteChecks) if (!c.ok) add(c.id === 'robots' || c.id === 'sitemap' ? 1 : 2, c.tekst);
  if (a.kapot.length) add(1, `Herstel ${a.kapot.length} kapotte interne link(s).`);
  if (a.zonderBeschrijving.length) add(1, `Schrijf een meta description voor ${a.zonderBeschrijving.length} pagina('s).`);
  if (a.zonderAlt.length) add(2, `Voeg ALT-tekst toe aan afbeeldingen op ${a.zonderAlt.length} pagina('s).`);
  const kort = a.paginas.filter(p => !p.noindex && p.woorden !== undefined && p.woorden < 300);
  if (kort.length) add(3, `${kort.length} pagina('s) hebben minder dan 300 woorden: voeg nuttige uitleg, voorbeelden of FAQ toe.`);
  if (!google.searchConsole?.gekoppeld) add(1, 'Koppel Google Search Console om echte klikken, vertoningen en indexering te zien.');
  if (!google.analytics?.gekoppeld) add(2, 'Koppel Google Analytics 4 om bezoekers en conversies te meten (na cookie-toestemming).');
  if (google.psi?.scores?.prestaties != null && google.psi.scores.prestaties < 90) add(2, `Mobiele prestatiescore is ${google.psi.scores.prestaties}: bekijk de kansen bij Prestaties.`);
  return uit.sort((x, y) => x.prio - y.prio);
}

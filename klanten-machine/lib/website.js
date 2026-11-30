/**
 * Kijkt naar de website van een bedrijf en beantwoordt twee vragen:
 *   1. Kun je er al online boeken of reserveren? (dan is het minder interessant)
 *   2. Staat er een e-mailadres op? (dan kunnen we mailen)
 *
 * De herkenning is bewust pure logica op een stuk HTML, zodat de tests ze
 * kunnen controleren zonder internet.
 */

// Boekings- en reservatiesystemen. Staat een link of script van een van deze
// op de site, dan kun je er al online boeken of reserveren.
export const BOEKINGSPLATFORMS = [
  ["Salonized", /salonized\.com/i],
  ["Treatwell", /treatwell\.(nl|be|com|fr|de|co\.uk)/i],
  ["Booksy", /booksy\.com/i],
  ["Fresha", /fresha\.com|shedul\.com/i],
  ["Planity", /planity\.com/i],
  ["Salonkee", /salonkee\.(be|lu|com)/i],
  ["Setmore", /setmore\.com/i],
  ["Calendly", /calendly\.com/i],
  ["SimplyBook", /simplybook\.(me|it|cc)/i],
  ["Timify", /timify\.com/i],
  ["Square Appointments", /squareup\.com\/appointments|square\.site\/book/i],
  ["Vagaro", /vagaro\.com/i],
  ["Acuity", /acuityscheduling\.com/i],
  ["Phorest", /phorest\.(com|me)/i],
  ["Wix Bookings", /wix-bookings|bookings\.wix|\/book-online/i],
  ["Squarespace Scheduling", /squarespacescheduling\.com|scheduling\.squarespace/i],
  ["Google Reserve", /reserve\.google\.com/i],
  ["Zenoti", /zenoti\.com/i],
  ["Bookla", /bookla\.com/i],
  // Restaurants en cafés
  ["TheFork", /thefork\.|lafourchette\./i],
  ["Resengo", /resengo\.com/i],
  ["Zenchef", /zenchef\.com/i],
  ["OpenTable", /opentable\./i],
  ["Formitable", /formitable\.com/i],
  ["Quandoo", /quandoo\./i],
  ["Tablebooker", /tablebooker\.(be|com)/i],
  ["Guestplan", /guestplan\.com/i],
  ["Resmio", /resmio\.com/i],
  ["SevenRooms", /sevenrooms\.com/i],
  ["Bookingkit", /bookingkit\.(net|de)/i],
  // Zorg
  ["Doctoranytime", /doctoranytime\./i],
  ["Doctena", /doctena\./i],
  ["Rosa", /rosa\.be/i],
  ["Zorgdomein", /zorgdomein\.nl/i],
  // Sport en les
  ["Mindbody", /mindbodyonline\.com|mindbody\.io/i],
  ["Virtuagym", /virtuagym\.com/i],
  ["Glofox", /glofox\.com/i],
  ["Eversports", /eversports\./i],
  ["Momoyoga", /momoyoga\.com/i],
  ["bsport", /bsport\.io/i],
];

// Tekst die duidelijk zegt dat je online kunt boeken.
const ONLINE_TEKST =
  /online\s*(boeken|reserveren|een\s*afspraak|afspraak\s*maken)|reserveer\s*(nu\s*)?online|boek\s*(nu\s*)?online|book\s*(now\s*)?online|r[ée]server\s*en\s*ligne|rendez-vous\s*en\s*ligne/i;

// Tekst die zegt dat je moet bellen. Geen bewijs, wel een sterke aanwijzing.
const BEL_TEKST =
  /bel\s*(ons|gerust|voor\s*een\s*afspraak)|telefonisch\s*(een\s*)?afspraak|afspraak\s*(enkel|alleen)?\s*(via|per)\s*telefoon|call\s*(us\s*)?(to|for)\s*(book|an\s*appointment)|appelez[-\s]nous/i;

// Sites die geen eigen website zijn. Daar kunnen we niet in kijken, maar wie
// alleen een Facebook- of Instagrampagina heeft, boekt bijna altijd per telefoon.
const SOCIAL = /(^|\.)(facebook\.com|fb\.com|instagram\.com|tiktok\.com|linktr\.ee|wa\.me|whatsapp\.com)$/i;

export function isSocialeMedia(url) {
  try {
    return SOCIAL.test(new URL(normaliseerUrl(url)).hostname);
  } catch {
    return false;
  }
}

export function normaliseerUrl(url) {
  const u = String(url || "").trim();
  if (!u) return "";
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

/** Zoekt boekingsplatformen en belzinnen in een stuk HTML. */
export function analyseerHtml(html) {
  const platformen = BOEKINGSPLATFORMS.filter(([, re]) => re.test(html)).map(([naam]) => naam);
  const tekst = htmlNaarTekst(html);
  return {
    platformen,
    onlineTekst: ONLINE_TEKST.test(tekst),
    belTekst: BEL_TEKST.test(tekst),
  };
}

export function htmlNaarTekst(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
}

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const SLECHTE_EMAIL =
  /\.(png|jpe?g|gif|svg|webp|css|js)$|@(example|sentry|wixpress|sentry-next|domain|email|yourdomain|jouwdomein)\.|^(u00|x22)/i;

/** Haalt bruikbare e-mailadressen uit HTML. Adressen op het eigen domein eerst. */
export function vindEmails(html, websiteUrl = "") {
  const ontsluierd = String(html)
    .replace(/\s*\[\s*(at|apenstaartje)\s*\]\s*/gi, "@")
    .replace(/\s*\(\s*(at|apenstaartje)\s*\)\s*/gi, "@")
    .replace(/\s*\[\s*(dot|punt)\s*\]\s*/gi, ".")
    .replace(/&#64;|&commat;/gi, "@")
    .replace(/%40/g, "@");
  const gevonden = new Set();
  for (const m of ontsluierd.matchAll(EMAIL_RE)) {
    const e = m[0].toLowerCase().replace(/^mailto:/, "").replace(/\.$/, "");
    if (!SLECHTE_EMAIL.test(e)) gevonden.add(e);
  }
  let domein = "";
  try {
    domein = new URL(normaliseerUrl(websiteUrl)).hostname.replace(/^www\./, "");
  } catch {}
  return [...gevonden].sort((a, b) => {
    const ea = domein && a.endsWith("@" + domein) ? 0 : 1;
    const eb = domein && b.endsWith("@" + domein) ? 0 : 1;
    return ea - eb;
  });
}

/** Zoekt een link naar een contactpagina op dezelfde site. */
export function vindContactLink(html, basisUrl) {
  for (const m of String(html).matchAll(/href\s*=\s*["']([^"'#]+)["']/gi)) {
    if (!/contact|over-ons|about|info/i.test(m[1])) continue;
    try {
      const u = new URL(m[1], basisUrl);
      if (u.hostname === new URL(basisUrl).hostname) return u.href;
    } catch {}
  }
  return null;
}

/**
 * Beslist op basis van wat we weten hoe het bedrijf werkt.
 *   boeking  "telefoon" (nog niets online), "online" (heeft al iets) of "onbekend"
 *   kenmerk  korte code die het sjabloonbericht gebruikt
 *   eigenSite  heeft het een eigen website (niet enkel Facebook/Instagram)?
 */
export function classificeer({ website, analyse, fout }) {
  if (!website) return { boeking: "telefoon", kenmerk: "geen_website", eigenSite: false, reden: "Geen website" };
  if (isSocialeMedia(website))
    return { boeking: "telefoon", kenmerk: "social", eigenSite: false, reden: "Alleen sociale media" };
  if (fout) return { boeking: "onbekend", kenmerk: "onbekend", eigenSite: true, reden: `Website niet bereikbaar (${fout})` };
  if (analyse.platformen.length)
    return { boeking: "online", kenmerk: "online", eigenSite: true, reden: `Boekt via ${analyse.platformen.join(", ")}` };
  if (analyse.onlineTekst)
    return { boeking: "online", kenmerk: "online", eigenSite: true, reden: "Website noemt online boeken" };
  if (analyse.belTekst)
    return { boeking: "telefoon", kenmerk: "bellen", eigenSite: true, reden: "Website zegt: bel voor een afspraak" };
  return { boeking: "telefoon", kenmerk: "geen_boeking", eigenSite: true, reden: "Website zonder boekingssysteem" };
}

/** Hoort dit bedrijf bij wat je zoekt? (zie DOELEN in sectoren.js) */
export function inDoelgroep(lead, doel) {
  if (doel === "alle") return true;
  if (doel === "website") return lead.eigenSite === false;
  return lead.boeking === "telefoon";
}

const UA = "Mozilla/5.0 (compatible; KlantenMachine/1.0)";

async function haalHtml(url) {
  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "text/html" },
    redirect: "follow",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get("content-type") || "";
  if (type && !type.includes("html")) throw new Error("geen HTML");
  const html = await res.text();
  return { html: html.slice(0, 1_500_000), url: res.url || url };
}

/** Bezoekt de website (en zo nodig de contactpagina) en vult de lead aan. */
export async function controleerWebsite(lead) {
  const website = lead.website ? normaliseerUrl(lead.website) : "";
  if (!website || isSocialeMedia(website)) {
    return { ...classificeer({ website }), emails: [] };
  }
  try {
    const { html, url } = await haalHtml(website);
    const analyse = analyseerHtml(html);
    let emails = vindEmails(html, url);
    if (!emails.length) {
      const contact = vindContactLink(html, url);
      if (contact) {
        try {
          const c = await haalHtml(contact);
          emails = vindEmails(c.html, url);
          const extra = analyseerHtml(c.html);
          analyse.platformen = [...new Set([...analyse.platformen, ...extra.platformen])];
          analyse.belTekst ||= extra.belTekst;
          analyse.onlineTekst ||= extra.onlineTekst;
        } catch {}
      }
    }
    return { ...classificeer({ website, analyse }), emails };
  } catch (e) {
    const fout = e.name === "TimeoutError" ? "time-out" : e.message;
    return { ...classificeer({ website, fout }), emails: [] };
  }
}

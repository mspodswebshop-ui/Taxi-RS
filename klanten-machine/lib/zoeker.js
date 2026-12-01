/**
 * Zoekt bedrijven van één sector in een stad.
 *
 * Bron 1 (altijd, gratis): OpenStreetMap via de Overpass API.
 * Bron 2 (als GOOGLE_PLACES_API_KEY is ingevuld): Google Places. Die kent
 * veel meer zaken, vooral kleine. Kost een paar cent per zoektocht.
 */

// Openbare Overpass-servers. Gedeelde servers zoals die van Render worden er
// soms tijdelijk geweigerd (HTTP 429); dan proberen we de volgende.
const OVERPASS = process.env.OVERPASS_URL
  ? [process.env.OVERPASS_URL]
  : [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.private.coffee/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    ];
const UA = "KlantenMachine/1.0 (lokale bedrijven zoeken; contact via Weblity)";
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));

const regexVeilig = (s) => String(s).replace(/[.*+?^${}()|[\]\\"]/g, "\\$&");
// Voor een exacte naam in de query: alleen aanhalingstekens en backslashes ontsnappen.
const tekstVeilig = (s) => String(s).replace(/[\\"]/g, "\\$&");

export function overpassQuery(stad, sector) {
  const s = tekstVeilig(stad.trim());
  const delen = sector.osm.map((tag) => {
    const [k, v] = tag.split("=");
    return `  nwr["${k}"="${v}"](area.a);`;
  });
  if (sector.naamZoek) delen.push(`  nwr["name"~"${regexVeilig(sector.naamZoek)}",i](area.a);`);
  // admin_level 8 = gemeente (België en Nederland), zodat "Antwerpen" niet de hele provincie wordt.
  // Exacte naam in plaats van een patroon: dat is vele malen sneller op de server.
  return `[out:json][timeout:90];
(
  area["boundary"="administrative"]["admin_level"="8"]["name"="${s}"];
  area["boundary"="administrative"]["admin_level"="8"]["name:nl"="${s}"];
)->.a;
(
${delen.join("\n")}
);
out center tags;`;
}

/** Past dit OSM-element binnen de sector (bv. alleen barbers bij kappers)? */
function pastInSector(tags, sector) {
  if (!sector.naam_filter && !sector.tag_filter) return true;
  if (tags.shop === "barber") return true;
  if (sector.tag_filter && sector.tag_filter.test(tags.hairdresser || "")) return true;
  return Boolean(sector.naam_filter && sector.naam_filter.test(tags.name || ""));
}

/** Zet de ruwe Overpass-uitvoer om naar leads. */
export function leesOverpass(json, stad, sector) {
  return (json.elements || [])
    .filter((el) => el.tags?.name && pastInSector(el.tags, sector))
    .map((el) => {
      const t = el.tags;
      const straat = [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" ");
      const plaats = [t["addr:postcode"], t["addr:city"]].filter(Boolean).join(" ");
      return {
        id: `osm-${el.type}-${el.id}`,
        bron: "OpenStreetMap",
        naam: t.name,
        adres: [straat, plaats].filter(Boolean).join(", "),
        stad,
        sector: sector.naam,
        telefoon: t.phone || t["contact:phone"] || t["contact:mobile"] || "",
        website: t.website || t["contact:website"] || t.url || "",
        email: t.email || t["contact:email"] || "",
        instagram: t["contact:instagram"] || "",
      };
    });
}

async function zoekOverpass(stad, sector) {
  if (!sector.osm.length && !sector.naamZoek) return [];
  const body = "data=" + encodeURIComponent(overpassQuery(stad, sector));
  const fouten = [];
  // Twee rondes langs alle servers, met een pauze ertussen als ze druk zijn.
  for (let ronde = 0; ronde < 2; ronde++) {
    for (const url of OVERPASS) {
      try {
        const res = await fetch(url, {
          method: "POST",
          body,
          headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": UA },
          signal: AbortSignal.timeout(100_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        // Bij een time-out antwoordt Overpass met 200, een lege lijst en een foutmelding.
        if (json.remark && /error|timed out|out of memory/i.test(json.remark)) throw new Error(json.remark.slice(0, 120));
        return leesOverpass(json, stad, sector);
      } catch (e) {
        fouten.push(`${new URL(url).hostname}: ${e.name === "TimeoutError" ? "time-out" : e.message}`);
      }
    }
    if (ronde === 0 && !process.env.OVERPASS_URL) await wacht(30_000);
  }
  throw new Error(`OpenStreetMap niet bereikbaar (${fouten.slice(-OVERPASS.length).join(", ")})`);
}

/** Google Places (New) Text Search, tot 60 resultaten per zoekterm. */
async function zoekGoogle(stad, sector, sleutel) {
  const velden = [
    "places.id",
    "places.displayName",
    "places.formattedAddress",
    "places.internationalPhoneNumber",
    "places.nationalPhoneNumber",
    "places.websiteUri",
    "places.businessStatus",
    "nextPageToken",
  ].join(",");
  const leads = [];
  for (const sjabloon of sector.google) {
    const term = sjabloon.replace("{stad}", stad);
    let pageToken;
    for (let pagina = 0; pagina < 3; pagina++) {
      const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Goog-Api-Key": sleutel,
          "X-Goog-FieldMask": velden,
        },
        body: JSON.stringify({ textQuery: term, pageSize: 20, ...(pageToken && { pageToken }) }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`Google Places gaf HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = await res.json();
      for (const p of data.places || []) {
        if (p.businessStatus && p.businessStatus !== "OPERATIONAL") continue;
        leads.push({
          id: `g-${p.id}`,
          bron: "Google",
          naam: p.displayName?.text || "",
          adres: p.formattedAddress || "",
          stad,
          sector: sector.naam,
          telefoon: p.internationalPhoneNumber || p.nationalPhoneNumber || "",
          website: p.websiteUri || "",
          email: "",
          instagram: "",
        });
      }
      pageToken = data.nextPageToken;
      if (!pageToken) break;
      // Google wil een korte pauze voor de volgende pagina klaarstaat.
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  return leads;
}

/** Sleutel om dezelfde zaak uit twee bronnen samen te voegen. */
export function dubbelSleutel(lead) {
  const cijfers = String(lead.telefoon || "").replace(/\D/g, "");
  // Laatste 8 cijfers: zo matcht "+32 3 123 45 67" met "03 123 45 67".
  if (cijfers.length >= 8) return "tel:" + cijfers.slice(-8);
  return "naam:" + String(lead.naam).toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function voegSamen(lijsten) {
  const per = new Map();
  for (const lead of lijsten.flat()) {
    if (!lead.naam) continue;
    const k = dubbelSleutel(lead);
    const bestaand = per.get(k);
    if (!bestaand) {
      per.set(k, { ...lead });
      continue;
    }
    for (const veld of ["telefoon", "website", "email", "adres", "instagram"]) {
      if (!bestaand[veld] && lead[veld]) bestaand[veld] = lead[veld];
    }
    if (!bestaand.bron.includes(lead.bron)) bestaand.bron += " + " + lead.bron;
  }
  return [...per.values()];
}

/** Zoekt in alle beschikbare bronnen. Geeft ook terug welke bron faalde. */
export async function zoekBedrijven(stad, sector, { googleSleutel } = {}) {
  const taken = [zoekOverpass(stad, sector)];
  if (googleSleutel) taken.push(zoekGoogle(stad, sector, googleSleutel));
  const resultaten = await Promise.allSettled(taken);
  const fouten = resultaten.filter((r) => r.status === "rejected").map((r) => r.reason.message);
  const lijsten = resultaten.filter((r) => r.status === "fulfilled").map((r) => r.value);
  if (!lijsten.length) throw new Error(fouten.join(" / "));
  return { leads: voegSamen(lijsten), fouten };
}

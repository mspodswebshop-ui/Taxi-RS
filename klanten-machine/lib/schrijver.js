/**
 * Schrijft per bedrijf een kort, persoonlijk bericht.
 *
 * Met ANTHROPIC_API_KEY schrijft Claude elk bericht apart. Zonder sleutel
 * gebruikt de machine een sjabloon met de naam, de straat en wat we over het
 * bedrijf weten. In beide gevallen lees en keur jij het bericht goed.
 */
import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

export function standaardInstellingen() {
  return {
    naam: "",
    bedrijf: "",
    telefoon: "",
    demoLink: "",
    prijs: "€200 eenmalig",
    aanbod:
      "Een eigen boekingspagina met jullie naam en prijzen. Klanten kiezen zelf een dienst en een uur, ook 's avonds, en jullie krijgen elke boeking meteen door.",
    taal: "nl",
    landcode: "32",
    // "nee": jij keurt elk bericht goed.
    // "ja": na elke zoekactie die jij start, schrijft en verstuurt de machine zelf.
    // "autopiloot": de machine zoekt ook zelf, elke dag, in de steden en sectoren hieronder.
    automatisch: "nee",
    autoSectoren: "",
    autoSteden: "",
    autoDoel: "boeken",
  };
}

function straatVan(lead) {
  return (lead.adres || "").split(",")[0].trim();
}

// Wat we zagen, per kenmerk uit website.js, als stukje van een zin.
const OBSERVATIE = {
  nl: {
    geen_website: "dat jullie nog geen eigen website hebben",
    social: "dat jullie vooral via Facebook of Instagram te vinden zijn",
    bellen: "dat afspraken bij jullie nog telefonisch gaan",
    geen_boeking: "dat je op jullie website nog niet online kunt boeken",
  },
  en: {
    geen_website: "that you don't have a website of your own yet",
    social: "that people mainly find you through Facebook or Instagram",
    bellen: "that appointments still go by phone",
    geen_boeking: "that your website doesn't take online bookings yet",
  },
};

/** Het sjabloon, voor als er geen Claude-sleutel is of Claude faalt. */
export function sjabloonBericht(lead, ins) {
  const en = ins.taal === "en";
  const straat = straatVan(lead);
  const obs = OBSERVATIE[en ? "en" : "nl"][lead.kenmerk];
  const demo = ins.demoLink ? (en ? `\n\nHere's what it looks like: ${ins.demoLink}` : `\n\nZo ziet het eruit: ${ins.demoLink}`) : "";
  const pijn = !en && lead.pijn && ["bellen", "geen_boeking", "social", "geen_website"].includes(lead.kenmerk) ? ` ${lead.pijn}` : "";
  const handtekening = [ins.naam, ins.bedrijf, ins.telefoon].filter(Boolean).join("\n");
  if (en) {
    return {
      onderwerp: `A quick idea for ${lead.naam}`,
      bericht:
        `Hi,\n\nI came across ${lead.naam}${straat ? ` on ${straat}` : ""}${obs ? ` and noticed ${obs}` : ""}.\n\n` +
        `What I offer: ${ins.aanbod}${demo}\n\nPrice: ${ins.prijs}.\n\n` +
        `Interested? A short reply is enough.\n\nBest,\n${handtekening}`,
    };
  }
  const plek = straat ? ` in de ${straat}` : lead.stad ? ` in ${lead.stad}` : "";
  return {
    onderwerp: `Een idee voor ${lead.naam}`,
    bericht:
      `Hallo,\n\nIk kwam ${lead.naam}${plek} tegen${obs ? ` en zag ${obs}` : ""}.${pijn}\n\n` +
      `Wat ik aanbied: ${ins.aanbod}${demo}\n\nPrijs: ${ins.prijs}.\n\n` +
      `Interesse? Een kort antwoord is genoeg.\n\nGroeten,\n${handtekening}`,
  };
}

const SYSTEEM = `Je schrijft een korte eerste e-mail van een zelfstandige aan een lokaal bedrijf. De afzender verkoopt een dienst of product dat dit bedrijf kan helpen.

Regels:
- Gebruik alleen de feiten die je krijgt. Verzin niets over het bedrijf (geen reviews, geen drukte, geen namen van personen) en niets over het aanbod.
- Hoogstens 110 woorden in het bericht. Gewone, vriendelijke spreektaal, geen marketingtaal, geen uitroeptekens.
- Begin bij wat je echt zag (het veld "watWeZagen"), leg in één zin uit waarom het aanbod dit soort bedrijf helpt, noem het aanbod en de prijs, en eindig met één eenvoudige vraag om te antwoorden.
- Sluit af met de handtekening die je krijgt. Voeg geen afmeldzin toe; die komt er automatisch onder.
- Onderwerpregel van hoogstens 8 woorden, met de naam van het bedrijf.`;

const SCHEMA = {
  type: "object",
  properties: {
    onderwerp: { type: "string" },
    bericht: { type: "string" },
  },
  required: ["onderwerp", "bericht"],
  additionalProperties: false,
};

let client;
function claude() {
  client ??= new Anthropic();
  return client;
}

export function heeftClaude() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

async function claudeBericht(lead, ins, cl) {
  const feiten = {
    taal: ins.taal === "en" ? "Engels" : "Nederlands (Vlaams mag)",
    bedrijf: lead.naam,
    soortBedrijf: lead.sector || null,
    straat: straatVan(lead) || null,
    stad: lead.stad || null,
    watWeZagen: lead.reden,
    mogelijkProbleem: lead.pijn || null,
    aanbod: ins.aanbod,
    prijs: ins.prijs,
    demoLink: ins.demoLink || null,
    handtekening: [ins.naam, ins.bedrijf, ins.telefoon].filter(Boolean).join("\n"),
  };
  const res = await cl.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    system: SYSTEEM,
    output_config: {
      effort: "low",
      format: { type: "json_schema", schema: SCHEMA },
    },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [{ role: "user", content: "Schrijf de e-mail op basis van deze feiten:\n" + JSON.stringify(feiten, null, 2) }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude weigerde dit bericht");
  const tekst = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const data = JSON.parse(tekst);
  if (!data.onderwerp || !data.bericht) throw new Error("Leeg antwoord van Claude");
  return data;
}

/**
 * Geeft {onderwerp, bericht, geschrevenDoor}. Valt terug op het sjabloon.
 * De HTML-versie geeft zelf een client mee (met de sleutel uit de browser).
 */
export async function schrijfBericht(lead, ins, { client: eigenClient } = {}) {
  const cl = eigenClient ?? (heeftClaude() ? claude() : null);
  if (cl) {
    try {
      return { ...(await claudeBericht(lead, ins, cl)), geschrevenDoor: "Claude" };
    } catch (e) {
      console.error(`Claude kon geen bericht schrijven voor ${lead.naam}:`, e.message);
    }
  }
  return { ...sjabloonBericht(lead, ins), geschrevenDoor: "sjabloon" };
}

/** Telefoonnummer naar het formaat dat wa.me verwacht (alleen cijfers, met landcode). */
export function whatsappNummer(telefoon, landcode = "32") {
  let n = String(telefoon || "").replace(/[^\d+]/g, "");
  if (!n) return "";
  if (n.startsWith("+")) return n.slice(1);
  if (n.startsWith("00")) return n.slice(2);
  if (n.startsWith("0")) return landcode + n.slice(1);
  return n;
}

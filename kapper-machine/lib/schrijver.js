/**
 * Schrijft per kapper een kort, persoonlijk bericht.
 *
 * Met ANTHROPIC_API_KEY schrijft Claude elk bericht apart. Zonder sleutel
 * gebruikt de machine een sjabloon dat de naam van de zaak en de straat invult.
 * In beide gevallen lees en keur jij het bericht goed voor het vertrekt.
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
      "Een eigen boekingspagina met de naam en prijzen van de zaak. Klanten kiezen zelf een dienst en een uur, ook 's avonds, en de kapper krijgt elke boeking meteen door.",
    taal: "nl",
    landcode: "32",
  };
}

function straatVan(lead) {
  return (lead.adres || "").split(",")[0].trim();
}

/** Het sjabloon, voor als er geen Claude-sleutel is of Claude faalt. */
export function sjabloonBericht(lead, ins) {
  const straat = straatVan(lead);
  const plek = straat ? ` in de ${straat}` : lead.stad ? ` in ${lead.stad}` : "";
  const demo = ins.demoLink ? `\n\nZo ziet het eruit: ${ins.demoLink}` : "";
  const handtekening = [ins.naam, ins.bedrijf, ins.telefoon].filter(Boolean).join("\n");
  if (ins.taal === "en") {
    return {
      onderwerp: `Online booking for ${lead.naam}?`,
      bericht:
        `Hi,\n\nI came across ${lead.naam}${straat ? ` on ${straat}` : ""} and noticed bookings still go by phone. ` +
        `That means picking up between cuts, and people who call after hours often book somewhere else.\n\n` +
        `What I offer: ${ins.aanbod}${demo}\n\nPrice: ${ins.prijs}.\n\n` +
        `Interested? A short reply to this email is enough.\n\nBest,\n${handtekening}`,
    };
  }
  return {
    onderwerp: `Online boeken bij ${lead.naam}?`,
    bericht:
      `Hallo,\n\nIk kwam ${lead.naam}${plek} tegen en zag dat afspraken bij jullie nog telefonisch gaan. ` +
      `Dat betekent opnemen tussen twee knipbeurten door, en wie na sluitingstijd belt, boekt vaak ergens anders.\n\n` +
      `Wat ik aanbied: ${ins.aanbod}${demo}\n\nPrijs: ${ins.prijs}.\n\n` +
      `Interesse? Een kort antwoord op deze mail is genoeg.\n\nGroeten,\n${handtekening}`,
  };
}

const SYSTEEM = `Je schrijft een korte eerste e-mail van een zelfstandige aan een kapperszaak die afspraken nog telefonisch regelt. De afzender verkoopt een online boekingspagina.

Regels:
- Gebruik alleen de feiten die je krijgt. Verzin niets over de zaak (geen reviews, geen drukte, geen namen van personen) en niets over het aanbod.
- Hoogstens 110 woorden in het bericht. Gewone, vriendelijke spreektaal, geen marketingtaal, geen uitroeptekens.
- Eén concrete reden waarom online boeken de kapper helpt, het aanbod, de prijs, en één eenvoudige vraag om te antwoorden.
- Sluit af met de handtekening die je krijgt. Voeg geen afmeldzin toe; die komt er automatisch onder.
- Onderwerpregel van hoogstens 8 woorden, met de naam van de zaak.`;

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

async function claudeBericht(lead, ins) {
  const feiten = {
    taal: ins.taal === "en" ? "Engels" : "Nederlands (Vlaams mag)",
    zaak: lead.naam,
    straat: straatVan(lead) || null,
    stad: lead.stad || null,
    hoeZeNuBoeken: lead.reden,
    aanbod: ins.aanbod,
    prijs: ins.prijs,
    demoLink: ins.demoLink || null,
    handtekening: [ins.naam, ins.bedrijf, ins.telefoon].filter(Boolean).join("\n"),
  };
  const res = await claude().beta.messages.create({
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

/** Geeft {onderwerp, bericht, geschrevenDoor}. Valt terug op het sjabloon. */
export async function schrijfBericht(lead, ins) {
  if (heeftClaude()) {
    try {
      return { ...(await claudeBericht(lead, ins)), geschrevenDoor: "Claude" };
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

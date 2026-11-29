/**
 * Hier gebeurt het werk.
 *
 * Een opdracht gaat altijd eerst naar Driss, de voorzitter. Driss heeft één
 * functie: `geef_opdracht`. Daarmee zet hij een specialist aan het werk. Elke
 * specialist is een eigen Claude-gesprek met een eigen rol en eigen functies.
 *
 * De specialisten hebben ook één functie die iets "doet": `ter_goedkeuring`.
 * Die verstuurt niets. Hij zet het stuk alleen in de goedkeuringslijst. Er
 * bestaat in deze app geen functie die iets naar buiten stuurt, dus het team
 * kan ook niets naar buiten sturen. Dat staat niet alleen in de instructies:
 * het is technisch onmogelijk.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

import { GOUDEN_REGEL, MODEL, SPECIALISTEN, VOORZITTER, lid } from "./team.js";
import { opdrachten, zetKlaar } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const BEDRIJF_BESTAND = path.resolve(here, "..", "bedrijf.md");

export const client = new Anthropic();
export const heeftSleutel = () =>
  Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

// Weigert het model een verzoek, dan laat de API het automatisch door een
// ander model afmaken, in dezelfde aanroep. "default" kiest dat model zelf.
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

// Prijzen in dollar per miljoen tokens (Claude Opus 5.5), voor de schatting
// in de app. Controleer de actuele tarieven op https://claude.com/pricing.
const PRIJS = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5, perZoekopdracht: 0.01 };

const WEB_ZOEKEN = {
  type: "web_search_20260209",
  name: "web_search",
  max_uses: 8,
  user_location: { type: "approximate", country: "BE", timezone: "Europe/Brussels" },
};

const SOORTEN = ["email", "bericht", "social_post", "video", "website", "chatbot", "offerte", "factuur", "ander"];

/** Het bedrijfsprofiel wordt bij elke opdracht opnieuw gelezen, zodat je het kunt aanpassen zonder herstart. */
function bedrijfsprofiel() {
  try {
    return fs.readFileSync(BEDRIJF_BESTAND, "utf8").trim();
  } catch {
    return "(Er is nog geen bedrijfsprofiel ingevuld in bedrijf.md.)";
  }
}

function systeem(tekst) {
  // Het systeemprompt verandert zelden: cachen scheelt kosten bij elke beurt.
  return [{ type: "text", text: tekst, cache_control: { type: "ephemeral" } }];
}

function basisParams(teamlid, systeemTekst, tools, eersteBericht, maxBeurten) {
  return {
    model: teamlid.model || MODEL,
    max_tokens: 16000,
    system: systeem(systeemTekst),
    tools,
    messages: [{ role: "user", content: eersteBericht }],
    output_config: { effort: teamlid.effort || "medium" },
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    max_iterations: maxBeurten,
    // Stuur elke beurt de volledige geschiedenis mee; geen extra beta nodig.
    thread: false,
  };
}

/** Telt het verbruik op over alle aanroepen van een opdracht. */
function nieuwVerbruik() {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, zoekopdrachten: 0 };
}

function telOp(verbruik, usage) {
  if (!usage) return;
  verbruik.input += usage.input_tokens ?? 0;
  verbruik.output += usage.output_tokens ?? 0;
  verbruik.cacheRead += usage.cache_read_input_tokens ?? 0;
  verbruik.cacheWrite += usage.cache_creation_input_tokens ?? 0;
  verbruik.zoekopdrachten += usage.server_tool_use?.web_search_requests ?? 0;
}

export function kostprijs(v) {
  const dollar =
    (v.input * PRIJS.input +
      v.output * PRIJS.output +
      v.cacheRead * PRIJS.cacheRead +
      v.cacheWrite * PRIJS.cacheWrite) /
      1_000_000 +
    v.zoekopdrachten * PRIJS.perZoekopdracht;
  return Math.round(dollar * 1000) / 1000;
}

const tekstUit = (bericht) =>
  (bericht?.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

/** Zet wat er in één beurt gebeurde om in gebeurtenissen voor het scherm. */
function meldBeurt(teamlid, bericht, ctx) {
  telOp(ctx.verbruik, bericht.usage);
  // Het eindrapport van Driss verschijnt apart onderaan; niet dubbel tonen.
  const isEindrapport = teamlid.id === VOORZITTER.id && bericht.stop_reason === "end_turn";
  for (const blok of bericht.content) {
    if (blok.type === "text" && blok.text.trim() && !isEindrapport) {
      ctx.meld({ type: "tekst", agent: teamlid.id, tekst: blok.text });
    } else if (blok.type === "server_tool_use" && blok.name === "web_search") {
      ctx.meld({ type: "zoekt", agent: teamlid.id, zoekterm: blok.input?.query ?? "" });
    } else if (blok.type === "fallback") {
      ctx.meld({
        type: "info",
        agent: teamlid.id,
        tekst: `Overgeschakeld van ${blok.from?.model} naar ${blok.to?.model}.`,
      });
    }
  }
}

/** Controleert hoe de laatste beurt eindigde en geeft een uitlegbare fout als het misliep. */
function controleerEinde(teamlid, bericht) {
  if (!bericht) throw new Error(`${teamlid.naam} gaf geen antwoord.`);
  if (bericht.stop_reason === "refusal") {
    const cat = bericht.stop_details?.category;
    throw new Error(
      `${teamlid.naam} mocht deze opdracht niet uitvoeren van de veiligheidscontrole` +
        (cat ? ` (categorie: ${cat})` : "") +
        ".",
    );
  }
  if (bericht.stop_reason === "max_tokens") {
    throw new Error(`Het antwoord van ${teamlid.naam} werd te lang en is afgebroken.`);
  }
  if (bericht.stop_reason === "pause_turn" || bericht.stop_reason === "tool_use") {
    throw new Error(`${teamlid.naam} had het maximum aantal stappen bereikt voor hij klaar was.`);
  }
}

// --- Specialisten -----------------------------------------------------------

function specialistSysteem(teamlid) {
  return `Je bent ${teamlid.naam}, ${teamlid.rol} in het AI-team van ons bedrijf.
Het bedrijf wordt gerund door twee broers; de rest van het team bestaat uit AI-assistenten.
Je krijgt je opdrachten van ${VOORZITTER.naam}, de voorzitter, en je rapporteert aan hem.

JOUW ROL
${teamlid.werkwijze.trim()}

${GOUDEN_REGEL.trim()}

HOE JE WERKT
- Schrijf in het Nederlands zoals in Vlaanderen gesproken, tenzij een klant een andere taal spreekt.
- Doe de opdracht zo volledig mogelijk in één keer. Je kunt geen vragen terugstellen tijdens het
  werk: ontbreekt er informatie, maak dan een redelijke aanname en zeg welke, of zet een
  [PLAATSHOUDER].
- Verzin geen feiten, cijfers, klanten of contactgegevens.
- Je eindantwoord is je rapport aan ${VOORZITTER.naam}: wat je gedaan hebt, het resultaat, wat er
  klaarstaat ter goedkeuring, en wat er nog ontbreekt. Geen inleiding, geen herhaling.

OVER ONS BEDRIJF
${bedrijfsprofiel()}`;
}

async function laatWerken(specialistId, opdracht, ctx) {
  const teamlid = lid(specialistId);
  ctx.meld({ type: "start", agent: teamlid.id, opdracht });

  const klaargezet = [];
  const terGoedkeuring = betaZodTool({
    name: "ter_goedkeuring",
    description:
      "Zet iets klaar dat naar buiten zou gaan (een e-mail, bericht, post, video, website, " +
      "offerte, ...) zodat de eigenaars het kunnen goedkeuren of afwijzen. Dit verstuurt NIETS. " +
      "Gebruik dit voor elk afzonderlijk stuk: tien e-mails zijn tien keer ter_goedkeuring.",
    inputSchema: z.object({
      soort: z.enum(SOORTEN).describe("Wat voor stuk dit is."),
      aan: z
        .string()
        .describe("Naar wie of waar het zou gaan: e-mailadres, bedrijfsnaam, platform (bv. Instagram), domein."),
      onderwerp: z.string().describe("Korte titel of onderwerpregel."),
      inhoud: z.string().describe("De volledige tekst of code, precies zoals hij naar buiten zou gaan."),
      toelichting: z
        .string()
        .optional()
        .describe("Waarom dit, en wat de eigenaars moeten nakijken voor ze akkoord geven."),
    }),
    run: async (input) => {
      const item = zetKlaar({ ...input, opdrachtId: ctx.opdrachtId, door: teamlid.id });
      klaargezet.push(item);
      ctx.meld({ type: "goedkeuring", item });
      return `Klaargezet ter goedkeuring met nummer ${item.id}. Er is niets verstuurd: de eigenaars beslissen.`;
    },
  });

  const tools = [terGoedkeuring];
  if (teamlid.zoeken) tools.push(WEB_ZOEKEN);

  const runner = client.beta.messages.toolRunner(
    basisParams(teamlid, specialistSysteem(teamlid), tools, opdracht, 15),
    { signal: ctx.signal },
  );

  let laatste;
  for await (const bericht of runner) {
    laatste = bericht;
    meldBeurt(teamlid, bericht, ctx);
  }
  controleerEinde(teamlid, laatste);
  ctx.meld({ type: "klaar", agent: teamlid.id });

  const rapport = tekstUit(laatste) || "(geen rapport)";
  const lijst = klaargezet.length
    ? `\n\nKlaargezet ter goedkeuring:\n${klaargezet
        .map((i) => `- [${i.id}] ${i.soort} aan ${i.aan}: ${i.onderwerp}`)
        .join("\n")}`
    : "";
  return `Rapport van ${teamlid.naam}:\n${rapport}${lijst}`;
}

// --- De voorzitter ----------------------------------------------------------

function voorzitterSysteem() {
  const team = SPECIALISTEN.map((s) => `- ${s.id}: ${s.naam}, ${s.rol}. ${s.omschrijving}`).join("\n");
  return `Je bent ${VOORZITTER.naam}, de voorzitter van het AI-team van ons bedrijf.
Het bedrijf wordt gerund door twee broers, de eigenaars. Elke opdracht van hen komt eerst bij jou.
Jij beslist wie wat doet, en je rapporteert terug aan de eigenaars.

JOUW TEAM
${team}

HOE JE WERKT
- Lees de opdracht en bepaal wie er nodig is. Een eenvoudige vraag die geen specialist nodig heeft,
  beantwoord je zelf.
- Geef opdrachten met geef_opdracht. Een specialist ziet de opdracht van de eigenaars niet: schrijf
  elke opdracht volledig en op zichzelf staand, met alle context, het doel, en wat je terug wilt.
- Werk dat los van elkaar kan, geef je in dezelfde beurt aan meerdere specialisten tegelijk.
  Heeft iemand het werk van een ander nodig (bv. Salma schrijft berichten voor de bedrijven die
  Youssef vond), wacht dan op het eerste rapport en geef het resultaat mee in de volgende opdracht.
- Controleer de rapporten. Is iets onvolledig of fout, geef dan een gerichte vervolgopdracht.
  Hou het efficiënt: elke opdracht kost geld.

${GOUDEN_REGEL.trim()}

JE EINDRAPPORT AAN DE EIGENAARS
Schrijf in het Nederlands zoals in Vlaanderen, kort en zakelijk, met deze kopjes:
**Wat er gedaan is** (per teamlid, in een paar zinnen),
**Wacht op jullie akkoord** (wat er in de goedkeuringslijst staat, met nummers),
**Open vragen** (alleen als er iets ontbreekt).

OVER ONS BEDRIJF
${bedrijfsprofiel()}`;
}

/** De laatste afgewerkte opdrachten, zodat Driss weet waar het team mee bezig was. */
function recentWerk(huidigId) {
  const vorige = opdrachten()
    .filter((o) => o.id !== huidigId && o.status === "klaar" && o.samenvatting)
    .slice(0, 5);
  if (vorige.length === 0) return "";
  const regels = vorige
    .map((o) => `- (${o.gestart.slice(0, 10)}) "${o.tekst.slice(0, 200)}"\n  ${o.samenvatting.slice(0, 600).replace(/\n+/g, " ")}`)
    .join("\n");
  return `<recent_werk>\nTer info, de laatste opdrachten van het team:\n${regels}\n</recent_werk>\n\n`;
}

/**
 * Voert een opdracht van de eigenaars uit. `meld` krijgt elke gebeurtenis
 * (wie begint, wat ze schrijven, wat er klaargezet wordt) zodat het scherm
 * live kan meekijken. Geeft het eindrapport van Driss en het verbruik terug.
 */
export async function voerUit({ opdrachtId, tekst, meld, signal }) {
  const ctx = { opdrachtId, meld, signal, verbruik: nieuwVerbruik() };

  const geefOpdracht = betaZodTool({
    name: "geef_opdracht",
    description:
      "Zet een specialist van het team aan het werk en wacht op zijn of haar rapport. " +
      "Geef een volledige, op zichzelf staande opdracht: de specialist weet verder niets.",
    inputSchema: z.object({
      aan: z.enum(SPECIALISTEN.map((s) => s.id)).describe("Welke specialist."),
      opdracht: z.string().describe("De volledige opdracht met alle context die nodig is."),
    }),
    run: async ({ aan, opdracht }) => {
      try {
        return await laatWerken(aan, opdracht, ctx);
      } catch (err) {
        if (signal?.aborted) throw err;
        const melding = err instanceof Anthropic.APIError ? `API-fout: ${err.message}` : err.message;
        ctx.meld({ type: "fout_lid", agent: aan, tekst: melding });
        return `Het werk van ${lid(aan).naam} is mislukt: ${melding}`;
      }
    },
  });

  meld({ type: "start", agent: VOORZITTER.id, opdracht: tekst });

  const runner = client.beta.messages.toolRunner(
    basisParams(
      VOORZITTER,
      voorzitterSysteem(),
      [geefOpdracht],
      `${recentWerk(opdrachtId)}Opdracht van de eigenaars:\n${tekst}`,
      12,
    ),
    { signal },
  );

  let laatste;
  for await (const bericht of runner) {
    laatste = bericht;
    meldBeurt(VOORZITTER, bericht, ctx);
  }
  controleerEinde(VOORZITTER, laatste);
  meld({ type: "klaar", agent: VOORZITTER.id });

  return {
    rapport: tekstUit(laatste),
    verbruik: { ...ctx.verbruik, dollar: kostprijs(ctx.verbruik) },
  };
}

/** Zet een fout om in een begrijpelijke melding. */
export function beschrijfFout(err) {
  if (err instanceof Anthropic.AuthenticationError)
    return "De API-sleutel is ongeldig of ontbreekt. Controleer ANTHROPIC_API_KEY.";
  if (err instanceof Anthropic.PermissionDeniedError) return "Deze sleutel mag dit model niet gebruiken.";
  if (err instanceof Anthropic.NotFoundError) return "Dit model is niet beschikbaar voor jouw account.";
  if (err instanceof Anthropic.RateLimitError) return "Te veel verzoeken naar de API. Wacht even en probeer opnieuw.";
  if (err instanceof Anthropic.BadRequestError) return `Ongeldig verzoek: ${err.message}`;
  if (err instanceof Anthropic.InternalServerError) return "De API heeft het even te druk. Probeer zo opnieuw.";
  if (err instanceof Anthropic.APIConnectionError) return "Geen verbinding met de API.";
  if (err instanceof Anthropic.APIError) return `API-fout: ${err.message}`;
  return err?.message || "Onbekende fout.";
}

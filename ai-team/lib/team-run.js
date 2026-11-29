/**
 * Hier gebeurt het werk. Het team draait op Google Gemini (gratis versie).
 *
 * Een opdracht gaat altijd eerst naar Driss, de voorzitter. Driss heeft één
 * functie: `geef_opdracht`. Daarmee zet hij een specialist aan het werk. Elke
 * specialist is een eigen gesprek met Gemini, met een eigen rol en functies.
 *
 * De specialisten hebben één functie die iets "doet": `ter_goedkeuring`.
 * Die verstuurt niets. Hij zet het stuk alleen in de goedkeuringslijst. Er
 * bestaat in deze app geen functie die iets naar buiten stuurt, dus het team
 * kan ook niets naar buiten sturen. Dat staat niet alleen in de instructies:
 * het is technisch onmogelijk.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";

import { GOUDEN_REGEL, MODEL, SPECIALISTEN, VOORZITTER, lid } from "./team.js";
import { opdrachten, zetKlaar } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const BEDRIJF_BESTAND = path.resolve(here, "..", "bedrijf.md");

const sleutel = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
export const heeftSleutel = () => Boolean(sleutel());

let _ai = null;
function ai() {
  _ai ??= new GoogleGenAI({
    apiKey: sleutel(),
    httpOptions: {
      apiVersion: "v1beta",
      // Alleen om te testen tegen een nagebootste API; normaal leeg.
      ...(process.env.GEMINI_BASE_URL ? { baseUrl: process.env.GEMINI_BASE_URL } : {}),
    },
  });
  return _ai;
}

const SOORTEN = ["email", "bericht", "social_post", "video", "website", "chatbot", "offerte", "factuur", "ander"];

/** Het bedrijfsprofiel wordt bij elke opdracht opnieuw gelezen, zodat je het kunt aanpassen zonder herstart. */
function bedrijfsprofiel() {
  try {
    return fs.readFileSync(BEDRIJF_BESTAND, "utf8").trim();
  } catch {
    return "(Er is nog geen bedrijfsprofiel ingevuld in bedrijf.md.)";
  }
}

// --- Omgaan met de limieten van de gratis versie ----------------------------
// De gratis versie laat maar een beperkt aantal aanvragen per minuut toe. We
// sturen er daarom nooit meer dan twee tegelijk, en bij "te veel" wachten we
// even en proberen opnieuw, in plaats van de opdracht te laten mislukken.

const MAX_TEGELIJK = 2;
let bezig = 0;
const wachtrij = [];

async function metPlaats(fn) {
  if (bezig >= MAX_TEGELIJK) await new Promise((r) => wachtrij.push(r));
  bezig++;
  try {
    return await fn();
  } finally {
    bezig--;
    wachtrij.shift()?.();
  }
}

function slaap(ms, signal) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); }, { once: true });
  });
}

/** Hoe lang Google vraagt om te wachten, uit de foutmelding (bv. "retryDelay": "23s"). */
function wachttijd(err, poging) {
  const m = String(err?.message ?? "").match(/retry(?:Delay)?"?\s*[:=]?\s*"?(\d+(?:\.\d+)?)s/i);
  const seconden = m ? Number(m[1]) + 1 : Math.min(60, 5 * 2 ** poging);
  return seconden * 1000;
}

async function vraagGemini(params, teamlid, ctx) {
  for (let poging = 0; ; poging++) {
    try {
      const res = await metPlaats(() =>
        ai().models.generateContent({ ...params, config: { ...params.config, abortSignal: ctx.signal } }),
      );
      ctx.verbruik.aanvragen++;
      ctx.verbruik.tokens += res.usageMetadata?.totalTokenCount ?? 0;
      return res;
    } catch (err) {
      if (ctx.signal?.aborted) throw err;
      const tijdelijk = err instanceof ApiError && (err.status === 429 || err.status === 503 || err.status === 500);
      if (!tijdelijk || poging >= 6) throw err;
      const ms = wachttijd(err, poging);
      ctx.meld({
        type: "info",
        agent: teamlid.id,
        tekst:
          err.status === 429
            ? `Limiet van de gratis versie bereikt. Even ${Math.round(ms / 1000)} seconden wachten...`
            : `Gemini heeft het druk. Opnieuw proberen over ${Math.round(ms / 1000)} seconden...`,
      });
      await slaap(ms, ctx.signal);
    }
  }
}

// --- Het werk van één teamlid -----------------------------------------------

const tekstUit = (content) =>
  (content?.parts ?? [])
    .filter((p) => typeof p.text === "string" && !p.thought)
    .map((p) => p.text)
    .join("")
    .trim();

/** Controleert of Gemini een bruikbaar antwoord gaf, en zo niet waarom. */
function controleer(res, teamlid) {
  const blok = res.promptFeedback?.blockReason;
  if (blok) throw new Error(`Gemini weigerde de opdracht voor ${teamlid.naam} (reden: ${blok}).`);
  const kandidaat = res.candidates?.[0];
  const reden = kandidaat?.finishReason;
  if (!kandidaat?.content?.parts?.length) {
    throw new Error(
      `${teamlid.naam} kreeg geen antwoord van Gemini` + (reden ? ` (reden: ${reden})` : "") + ".",
    );
  }
  if (reden === "MAX_TOKENS") throw new Error(`Het antwoord van ${teamlid.naam} werd te lang en is afgebroken.`);
  if (reden && !["STOP", "FINISH_REASON_UNSPECIFIED"].includes(reden)) {
    throw new Error(`Gemini stopte het werk van ${teamlid.naam} (reden: ${reden}).`);
  }
  return kandidaat.content;
}

/**
 * De werklus van één teamlid: vraag Gemini om een antwoord, voer de functies
 * uit die het model wil gebruiken, geef de resultaten terug, en herhaal tot
 * het model klaar is. Geeft het laatste antwoord terug.
 *
 * `functies` is een object: naam -> { omschrijving, schema (zod), uitvoeren }.
 */
async function werkLus({ teamlid, systeem, functies, eersteBericht, maxBeurten, ctx, toonEind = true }) {
  const declaraties = Object.entries(functies).map(([naam, f]) => {
    // Gemini kent het veld "$schema" niet; de rest van het schema wel.
    const { $schema, ...schema } = z.toJSONSchema(f.schema);
    return { name: naam, description: f.omschrijving, parametersJsonSchema: schema };
  });

  const contents = [{ role: "user", parts: [{ text: eersteBericht }] }];

  for (let beurt = 0; beurt < maxBeurten; beurt++) {
    const res = await vraagGemini(
      {
        model: teamlid.model || MODEL,
        contents,
        config: { systemInstruction: systeem, tools: [{ functionDeclarations: declaraties }] },
      },
      teamlid,
      ctx,
    );
    const content = controleer(res, teamlid);
    // Het antwoord gaat ongewijzigd terug in de geschiedenis: daarin zitten
    // ook de "thought signatures" die Gemini bij de volgende beurt nodig heeft.
    contents.push({ role: "model", parts: content.parts });

    const tekst = tekstUit(content);
    const oproepen = content.parts.filter((p) => p.functionCall).map((p) => p.functionCall);

    if (tekst && (oproepen.length > 0 || toonEind)) {
      ctx.meld({ type: "tekst", agent: teamlid.id, tekst });
    }
    if (oproepen.length === 0) return tekst;

    const antwoorden = await Promise.all(
      oproepen.map(async (oproep) => {
        const f = functies[oproep.name];
        let resultaat;
        if (!f) {
          resultaat = { error: `Onbekende functie ${oproep.name}.` };
        } else {
          const invoer = f.schema.safeParse(oproep.args ?? {});
          if (!invoer.success) {
            resultaat = { error: `Ongeldige invoer: ${invoer.error.message}` };
          } else {
            try {
              resultaat = { output: await f.uitvoeren(invoer.data) };
            } catch (err) {
              if (ctx.signal?.aborted) throw err;
              resultaat = { error: err.message };
            }
          }
        }
        return { functionResponse: { id: oproep.id, name: oproep.name, response: resultaat } };
      }),
    );
    contents.push({ role: "user", parts: antwoorden });
  }
  throw new Error(`${teamlid.naam} had het maximum aantal stappen bereikt voor hij klaar was.`);
}

// --- Zoeken op het web ------------------------------------------------------
// Een aparte, korte vraag aan Gemini met Google Zoeken aan. Zo kan het zoeken
// naast de eigen functies gebruikt worden.

async function zoekOpWeb(zoekvraag, teamlid, ctx) {
  ctx.meld({ type: "zoekt", agent: teamlid.id, zoekterm: zoekvraag });
  const res = await vraagGemini(
    {
      model: teamlid.model || MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text:
                `Zoek dit op met Google en geef een feitelijk, beknopt overzicht. ` +
                `Vermeld bij elk bedrijf of feit de website of bron. Verzin niets.\n\n${zoekvraag}`,
            },
          ],
        },
      ],
      config: { tools: [{ googleSearch: {} }] },
    },
    teamlid,
    ctx,
  );
  const content = controleer(res, teamlid);
  const bronnen = (res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [])
    .map((c) => c.web)
    .filter((w) => w?.uri)
    .map((w) => `- ${w.title || w.uri}: ${w.uri}`);
  return `${tekstUit(content)}${bronnen.length ? `\n\nBronnen:\n${bronnen.join("\n")}` : ""}`;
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
- Verzin geen feiten, cijfers, klanten of contactgegevens.${
    teamlid.zoeken ? "\n- Gebruik zoek_op_web om feiten, bedrijven en contactgegevens op te zoeken." : ""
  }
- Je eindantwoord is je rapport aan ${VOORZITTER.naam}: wat je gedaan hebt, het resultaat, wat er
  klaarstaat ter goedkeuring, en wat er nog ontbreekt. Geen inleiding, geen herhaling.

OVER ONS BEDRIJF
${bedrijfsprofiel()}`;
}

async function laatWerken(specialistId, opdracht, ctx) {
  const teamlid = lid(specialistId);
  ctx.meld({ type: "start", agent: teamlid.id, opdracht });

  const klaargezet = [];
  const functies = {
    ter_goedkeuring: {
      omschrijving:
        "Zet iets klaar dat naar buiten zou gaan (een e-mail, bericht, post, video, website, " +
        "offerte, ...) zodat de eigenaars het kunnen goedkeuren of afwijzen. Dit verstuurt NIETS. " +
        "Gebruik dit voor elk afzonderlijk stuk: tien e-mails zijn tien keer ter_goedkeuring.",
      schema: z.object({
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
      uitvoeren: async (invoer) => {
        const item = zetKlaar({ ...invoer, opdrachtId: ctx.opdrachtId, door: teamlid.id });
        klaargezet.push(item);
        ctx.meld({ type: "goedkeuring", item });
        return `Klaargezet ter goedkeuring met nummer ${item.id}. Er is niets verstuurd: de eigenaars beslissen.`;
      },
    },
  };

  if (teamlid.zoeken) {
    functies.zoek_op_web = {
      omschrijving:
        "Zoek iets op met Google. Geeft een overzicht met bronnen terug. " +
        "Stel een concrete zoekvraag, bv. 'kapsalons in Antwerpen centrum met website en e-mailadres'.",
      schema: z.object({ zoekvraag: z.string().describe("Wat je wilt opzoeken.") }),
      uitvoeren: ({ zoekvraag }) => zoekOpWeb(zoekvraag, teamlid, ctx),
    };
  }

  const rapport =
    (await werkLus({
      teamlid,
      systeem: specialistSysteem(teamlid),
      functies,
      eersteBericht: opdracht,
      maxBeurten: 15,
      ctx,
    })) || "(geen rapport)";

  ctx.meld({ type: "klaar", agent: teamlid.id });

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
  Hou het efficiënt: het team draait op een gratis versie met een beperkt aantal aanvragen.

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
  return `Ter info, de laatste opdrachten van het team:\n${regels}\n\n`;
}

/**
 * Voert een opdracht van de eigenaars uit. `meld` krijgt elke gebeurtenis
 * (wie begint, wat ze schrijven, wat er klaargezet wordt) zodat het scherm
 * live kan meekijken. Geeft het eindrapport van Driss en het verbruik terug.
 */
export async function voerUit({ opdrachtId, tekst, meld, signal }) {
  const ctx = { opdrachtId, meld, signal, verbruik: { aanvragen: 0, tokens: 0 } };

  const functies = {
    geef_opdracht: {
      omschrijving:
        "Zet een specialist van het team aan het werk en wacht op zijn of haar rapport. " +
        "Geef een volledige, op zichzelf staande opdracht: de specialist weet verder niets.",
      schema: z.object({
        aan: z.enum(SPECIALISTEN.map((s) => s.id)).describe("Welke specialist."),
        opdracht: z.string().describe("De volledige opdracht met alle context die nodig is."),
      }),
      uitvoeren: async ({ aan, opdracht }) => {
        try {
          return await laatWerken(aan, opdracht, ctx);
        } catch (err) {
          if (signal?.aborted) throw err;
          const melding = beschrijfFout(err);
          ctx.meld({ type: "fout_lid", agent: aan, tekst: melding });
          return `Het werk van ${lid(aan).naam} is mislukt: ${melding}`;
        }
      },
    },
  };

  meld({ type: "start", agent: VOORZITTER.id, opdracht: tekst });

  const rapport = await werkLus({
    teamlid: VOORZITTER,
    systeem: voorzitterSysteem(),
    functies,
    eersteBericht: `${recentWerk(opdrachtId)}Opdracht van de eigenaars:\n${tekst}`,
    maxBeurten: 12,
    ctx,
    // Het eindrapport van Driss verschijnt apart onderaan; niet dubbel tonen.
    toonEind: false,
  });
  meld({ type: "klaar", agent: VOORZITTER.id });

  return { rapport, verbruik: ctx.verbruik };
}

/** Zet een fout om in een begrijpelijke melding. */
export function beschrijfFout(err) {
  if (err instanceof ApiError) {
    if (err.status === 400 && /api key/i.test(err.message))
      return "De Gemini-sleutel is ongeldig. Controleer GEMINI_API_KEY.";
    if (err.status === 401 || err.status === 403)
      return "De Gemini-sleutel is ongeldig of heeft geen toegang. Controleer GEMINI_API_KEY.";
    if (err.status === 404) return `Het model ${MODEL} bestaat niet (meer). Zet een ander model in GEMINI_MODEL.`;
    if (err.status === 429) return "De dagelijkse limiet van de gratis versie is bereikt. Probeer het later of morgen opnieuw.";
    if (err.status >= 500) return "Gemini heeft het even te druk. Probeer het zo opnieuw.";
    return `Fout van Gemini: ${err.message}`;
  }
  return err?.message || "Onbekende fout.";
}

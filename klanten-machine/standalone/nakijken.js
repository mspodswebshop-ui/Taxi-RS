/**
 * Laat Claude een website nakijken, voor de HTML-versie.
 *
 * Een browser mag de website van een ander bedrijf niet zomaar lezen (CORS).
 * Claude kan dat wel, met zijn web_fetch-tool. Hij geeft terug wat de
 * serverversie zelf uit de HTML haalt: boekingssysteem, e-mailadressen, en
 * of de site zegt dat je moet bellen.
 */
import { classificeer, vindEmails } from "../lib/website.js";

const MODEL = "claude-opus-5-5";

const VRAAG = (url) => `Bekijk de website ${url} (en zo nodig de contactpagina) van dit lokale bedrijf.
Beantwoord met alleen dit JSON-object, zonder uitleg ervoor of erna:
{"bereikbaar": true/false, "systeem": "naam van het online boekings- of reservatiesysteem, of null", "onlineBoeken": true/false, "belVoorAfspraak": true/false, "emails": ["e-mailadressen die op de site staan"]}

- onlineBoeken: true als je op de site zelf een afspraak, les of tafel kunt vastleggen, of als er een knop naar een boekingssysteem staat.
- belVoorAfspraak: true als de site zegt dat je moet bellen of mailen voor een afspraak of reservatie.
- Verzin geen e-mailadressen; neem alleen over wat letterlijk op de site staat.`;

function leesJson(tekst) {
  const m = tekst.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Claude gaf geen JSON terug");
  return JSON.parse(m[0]);
}

export async function claudeKijktNa(lead, client) {
  const url = lead.website;
  const messages = [{ role: "user", content: VRAAG(url) }];
  const params = {
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low" },
    tools: [{ type: "web_fetch_20260209", name: "web_fetch", max_uses: 3 }],
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages,
  };
  let res = await client.beta.messages.create(params);
  // Een lange servertool-beurt kan pauzeren; dan sturen we hem terug om verder te gaan.
  for (let i = 0; res.stop_reason === "pause_turn" && i < 3; i++) {
    res = await client.beta.messages.create({
      ...params,
      messages: [...messages, { role: "assistant", content: res.content }],
    });
  }
  if (res.stop_reason === "refusal") throw new Error("Claude weigerde deze site");
  const tekst = res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const d = leesJson(tekst);
  // E-mailadressen nog eens door dezelfde filter als de serverversie halen.
  const emails = vindEmails((d.emails || []).join(" "), url);
  const analyse = {
    platformen: d.systeem && d.systeem !== "null" ? [String(d.systeem)] : [],
    onlineTekst: Boolean(d.onlineBoeken),
    belTekst: Boolean(d.belVoorAfspraak),
  };
  return { ...classificeer({ website: url, analyse, fout: d.bereikbaar === false ? "niet bereikbaar" : "" }), emails };
}

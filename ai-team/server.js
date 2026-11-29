import "dotenv/config";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";

import { ALLE_LEDEN } from "./lib/team.js";
import { beschrijfFout, heeftSleutel, voerUit } from "./lib/team-run.js";
import {
  beslis,
  goedkeuringen,
  logOpdracht,
  maakOpdracht,
  opdrachten,
  ruimOnderbrokenOp,
  sluitOpdracht,
} from "./lib/store.js";

const [major] = process.versions.node.split(".").map(Number);
if (major < 20) {
  console.error(`Deze app heeft Node.js 20 of nieuwer nodig. Je hebt ${process.versions.node}.`);
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3100);
const WACHTWOORD = process.env.TEAM_WACHTWOORD || "";
const MAX_OPDRACHT_TEKENS = 20_000;

const app = express();
app.use(express.json({ limit: "1mb" }));

/**
 * Toegang met een wachtwoord. Zonder wachtwoord kan iedereen die het adres
 * kent opdrachten geven, en die kosten jullie geld. Online is het dus verplicht.
 */
function veiligGelijk(a, b) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// Voor de gezondheidscontrole van Render; zit bewust voor het wachtwoord.
app.get("/gezond", (_req, res) => res.send("ok"));

app.use((req, res, next) => {
  if (!WACHTWOORD) return next();
  const [soort, waarde] = (req.headers.authorization || "").split(" ");
  if (soort === "Basic" && waarde) {
    const tekst = Buffer.from(waarde, "base64").toString();
    const wachtwoord = tekst.slice(tekst.indexOf(":") + 1);
    if (veiligGelijk(wachtwoord, WACHTWOORD)) return next();
  }
  res.set("WWW-Authenticate", 'Basic realm="AI-team", charset="UTF-8"');
  res.status(401).send("Log in met het teamwachtwoord.");
});

app.use(express.static(path.join(here, "public")));

// --- Lopende opdrachten -----------------------------------------------------
// Een opdracht draait los van de browser: sluit je het tabblad, dan werkt het
// team gewoon verder. De browser luistert alleen mee.

const lopend = new Map(); // id -> { luisteraars: Set<res>, stop: AbortController }

function zend(res, gebeurtenis) {
  res.write(`data: ${JSON.stringify(gebeurtenis)}\n\n`);
}

function meldAan(id, gebeurtenis) {
  const g = { ...gebeurtenis, tijd: new Date().toISOString() };
  logOpdracht(id, g);
  for (const res of lopend.get(id)?.luisteraars ?? []) zend(res, g);
}

async function start(opdracht) {
  const stop = new AbortController();
  lopend.set(opdracht.id, { luisteraars: new Set(), stop });

  try {
    const { rapport, verbruik } = await voerUit({
      opdrachtId: opdracht.id,
      tekst: opdracht.tekst,
      meld: (g) => meldAan(opdracht.id, g),
      signal: stop.signal,
    });
    meldAan(opdracht.id, { type: "einde", rapport, verbruik });
    sluitOpdracht(opdracht.id, "klaar", rapport);
  } catch (err) {
    if (stop.signal.aborted) {
      meldAan(opdracht.id, { type: "gestopt" });
      sluitOpdracht(opdracht.id, "gestopt");
    } else {
      console.error("Opdracht mislukt:", err);
      meldAan(opdracht.id, { type: "fout", tekst: beschrijfFout(err) });
      sluitOpdracht(opdracht.id, "mislukt");
    }
  } finally {
    for (const res of lopend.get(opdracht.id)?.luisteraars ?? []) res.end();
    lopend.delete(opdracht.id);
  }
}

// --- API --------------------------------------------------------------------

app.get("/api/team", (_req, res) => {
  res.json({
    leden: ALLE_LEDEN.map(({ id, naam, rol, kleur, omschrijving }) => ({ id, naam, rol, kleur, omschrijving })),
    heeftSleutel: heeftSleutel(),
  });
});

app.get("/api/opdrachten", (_req, res) => {
  res.json(opdrachten().map(({ log, ...rest }) => rest));
});

app.post("/api/opdrachten", (req, res) => {
  if (!heeftSleutel()) {
    return res.status(400).json({
      error: "Er is geen Gemini-sleutel ingesteld. Zet GEMINI_API_KEY in de instellingen en herstart de server.",
    });
  }
  const tekst = typeof req.body?.tekst === "string" ? req.body.tekst.trim() : "";
  if (!tekst) return res.status(400).json({ error: "Schrijf eerst een opdracht." });
  if (tekst.length > MAX_OPDRACHT_TEKENS) {
    return res.status(400).json({ error: `De opdracht is te lang (max ${MAX_OPDRACHT_TEKENS} tekens).` });
  }
  const opdracht = maakOpdracht(tekst);
  start(opdracht);
  res.status(201).json({ id: opdracht.id });
});

/** Live meekijken: eerst alles wat al gebeurd is, daarna de nieuwe gebeurtenissen. */
app.get("/api/opdrachten/:id/live", (req, res) => {
  const opdracht = opdrachten().find((o) => o.id === req.params.id);
  if (!opdracht) return res.status(404).json({ error: "Deze opdracht bestaat niet." });

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  zend(res, { type: "opdracht", opdracht: { ...opdracht, log: undefined } });
  for (const g of opdracht.log) zend(res, g);

  const job = lopend.get(opdracht.id);
  if (!job) {
    zend(res, { type: "gesloten", status: opdracht.status });
    return res.end();
  }
  job.luisteraars.add(res);
  const hartslag = setInterval(() => res.write(": hartslag\n\n"), 20_000);
  req.on("close", () => {
    clearInterval(hartslag);
    job.luisteraars.delete(res);
  });
});

app.post("/api/opdrachten/:id/stop", (req, res) => {
  const job = lopend.get(req.params.id);
  if (!job) return res.status(404).json({ error: "Deze opdracht loopt niet meer." });
  job.stop.abort();
  res.json({ ok: true });
});

app.get("/api/goedkeuringen", (_req, res) => {
  res.json(goedkeuringen());
});

app.post("/api/goedkeuringen/:id", (req, res) => {
  const { status, inhoud, opmerking } = req.body ?? {};
  if (status !== "goedgekeurd" && status !== "afgewezen" && status !== "wacht") {
    return res.status(400).json({ error: "Status moet goedgekeurd, afgewezen of wacht zijn." });
  }
  const item = beslis(req.params.id, {
    status,
    inhoud: typeof inhoud === "string" ? inhoud : undefined,
    opmerking: typeof opmerking === "string" ? opmerking.slice(0, 2000) : "",
  });
  if (!item) return res.status(404).json({ error: "Dit item bestaat niet." });
  res.json(item);
});

ruimOnderbrokenOp();

app.listen(PORT, () => {
  console.log(`AI-team draait op http://localhost:${PORT}`);
  if (!heeftSleutel()) console.warn("Let op: GEMINI_API_KEY ontbreekt. Maak er gratis een op aistudio.google.com.");
  if (!WACHTWOORD) console.warn("Let op: TEAM_WACHTWOORD is niet ingesteld. Zet er een voor je de app online zet.");
});

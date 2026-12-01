/**
 * Klanten-machine: vindt lokale bedrijven die nog niets online doen, schrijft
 * hen een persoonlijk bericht en verstuurt dat na jouw goedkeuring, rustig.
 *
 * Starten: npm start, daarna http://localhost:3000
 */
import "dotenv/config";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { laad, bewaar, bewaarOpenstaande, opslagSoort } from "./lib/opslag.js";
import { zoekBedrijven } from "./lib/zoeker.js";
import { controleerWebsite, inDoelgroep } from "./lib/website.js";
import { SECTOREN, EIGEN, DOELEN, vindSector, eigenSector } from "./lib/sectoren.js";
import { zoekopdrachten, volgendeOpdracht, binnenVenster } from "./lib/autopiloot.js";
import { schrijfBericht, standaardInstellingen, heeftClaude, whatsappNummer } from "./lib/schrijver.js";
import { verstuur, isTestmodus, verzendWijze, heeftVerzender, magVersturen, controleerToken, volledigeTekst } from "./lib/verzender.js";

const hier = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MAX_PER_DAG = Number(process.env.MAX_PER_DAG || 30);
const VERTRAGING_SEC = Number(process.env.VERTRAGING_SEC || 90);
// Wanneer er gemaild mag worden: dagen (1 = maandag) en uren, Belgische tijd.
const VENSTER = { dagen: process.env.VERZEND_DAGEN || "1-5", uren: process.env.VERZEND_UREN || "8-18" };

const db = await laad({ leads: [], instellingen: standaardInstellingen(), afgemeld: [], log: [] });
db.instellingen = { ...standaardInstellingen(), ...db.instellingen };
// Eenmalig: een eerdere versie telde een time-out van OpenStreetMap als "0 gevonden"
// en markeerde die zoekopdracht als afgewerkt. Opnieuw beginnen is dan juist.
if (db.autopiloot && db.autopiloot.versie !== 2) db.autopiloot = { klaar: [], versie: 2 };

// Wat de machine op dit moment doet; het dashboard toont dit als voortgang.
let taak = { bezig: false, soort: "", stap: "", klaar: 0, totaal: 0, melding: "" };

const app = express();
app.use(express.json({ limit: "1mb" }));

// --- Afmelden: moet zonder wachtwoord werken, want het bedrijf klikt erop. ---
app.get("/afmelden", (req, res) => {
  const lead = db.leads.find((l) => l.id === req.query.id);
  const ok = lead && controleerToken(lead.id, req.query.t);
  if (ok && lead.status !== "afgemeld") {
    lead.status = "afgemeld";
    db.afgemeld.push({ email: lead.email, telefoon: lead.telefoon, naam: lead.naam, op: new Date().toISOString() });
    logboek(`${lead.naam} heeft zich afgemeld`);
    bewaar(db);
  }
  res.type("html").send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Afgemeld</title><body style="font:18px/1.5 system-ui,sans-serif;max-width:520px;margin:15vh auto;padding:0 20px">
<h1 style="font-size:28px">${ok ? "Je bent afgemeld" : "Deze link werkt niet"}</h1>
<p>${ok ? "Je krijgt geen berichten meer van mij. Sorry voor de moeite." : "Misschien is de link onvolledig gekopieerd. Antwoord gewoon op de mail met 'stop' en ik haal je van de lijst."}</p></body>`);
});

app.get("/health", (_req, res) => res.json({ ok: true }));

// Wekker voor de autopiloot. Een gratis dienst (GitHub Actions) roept dit elke
// werkdag 's ochtends aan; dat maakt de app wakker en start de dagelijkse ronde.
// Geen wachtwoord nodig: het doet niets wat de app niet sowieso zou doen.
app.get("/wek", (_req, res) => {
  dagelijkseRonde("wekker").catch((e) => logboek(`Autopiloot mislukt: ${e.message}`));
  planWerker(1000);
  res.json({ ok: true, autopiloot: db.instellingen.automatisch === "autopiloot" });
});

// --- Al de rest zit achter een wachtwoord zodra de app online staat. ---
const WACHTWOORD = process.env.ADMIN_WACHTWOORD || "";
app.use((req, res, next) => {
  if (!WACHTWOORD) {
    if (process.env.NODE_ENV === "production")
      return res.status(503).send("Zet eerst ADMIN_WACHTWOORD in de omgevingsvariabelen.");
    return next();
  }
  const [soort, waarde] = (req.headers.authorization || "").split(" ");
  const pw = soort === "Basic" ? Buffer.from(waarde || "", "base64").toString().split(":").slice(1).join(":") : "";
  const a = crypto.createHash("sha256").update(pw).digest();
  const b = crypto.createHash("sha256").update(WACHTWOORD).digest();
  if (crypto.timingSafeEqual(a, b)) return next();
  res.set("WWW-Authenticate", 'Basic realm="Klanten-machine"').status(401).send("Wachtwoord nodig");
});

app.use(express.static(path.join(hier, "public")));

function logboek(tekst) {
  db.log.unshift({ op: new Date().toISOString(), tekst });
  db.log = db.log.slice(0, 300);
  // Ook in de logs van Render, zodat je kunt volgen wat de machine doet.
  console.log(`[logboek] ${tekst}`);
  bewaar(db);
}

function vandaag() {
  return new Date().toISOString().slice(0, 10);
}

function verstuurdVandaag() {
  return db.leads.filter((l) => l.verstuurdOp?.startsWith(vandaag())).length;
}

function isAfgemeld(lead) {
  const tel = (lead.telefoon || "").replace(/\D/g, "").slice(-8);
  return db.afgemeld.some(
    (a) =>
      (a.email && lead.email && a.email.toLowerCase() === lead.email.toLowerCase()) ||
      (tel && a.telefoon && a.telefoon.replace(/\D/g, "").slice(-8) === tel),
  );
}

/** Een gsm-nummer (België 04.., Nederland 06..)? Alleen daar werkt WhatsApp meestal. */
function isGsm(telefoon) {
  const n = whatsappNummer(telefoon, db.instellingen.landcode);
  return /^(324\d{8}|316\d{8})$/.test(n);
}

/** Klaar om met één tik via WhatsApp te versturen: bericht klaar, gsm-nummer, geen e-mail. */
function whatsappKlaar(l) {
  return l.status === "goedgekeurd" && !l.email && l.bericht && isGsm(l.telefoon);
}

function metLinks(lead) {
  const wa = whatsappNummer(lead.telefoon, db.instellingen.landcode);
  return {
    ...lead,
    whatsapp: wa && lead.bericht ? `https://wa.me/${wa}?text=${encodeURIComponent(lead.bericht)}` : wa ? `https://wa.me/${wa}` : "",
  };
}

app.get("/api/status", (_req, res) => {
  res.json({
    leads: db.leads.map(metLinks),
    instellingen: db.instellingen,
    log: db.log.slice(0, 40),
    taak,
    sectoren: SECTOREN.map(({ id, naam }) => ({ id, naam })),
    doelen: DOELEN,
    config: {
      claude: heeftClaude(),
      google: Boolean(process.env.GOOGLE_PLACES_API_KEY),
      testmodus: isTestmodus(),
      maxPerDag: MAX_PER_DAG,
      vertragingSec: VERTRAGING_SEC,
      verstuurdVandaag: verstuurdVandaag(),
      verzendWijze: verzendWijze(),
      heeftVerzender: heeftVerzender(),
      whatsappKlaar: db.leads.filter(whatsappKlaar).length,
      opslag: opslagSoort(),
      wachtrij: db.leads.filter((l) => l.status === "wachtrij").length,
      verzendVenster: binnenVenster(new Date(), VENSTER),
      autopiloot: {
        totaal: zoekopdrachten(db.instellingen).length,
        gedaan: zoekopdrachten(db.instellingen).filter((z) => (db.autopiloot?.klaar || []).includes(z.sleutel)).length,
        volgende: volgendeOpdracht(db.instellingen, db.autopiloot?.klaar),
      },
    },
  });
});

app.put("/api/instellingen", (req, res) => {
  const toegestaan = Object.keys(standaardInstellingen());
  for (const k of toegestaan) if (typeof req.body[k] === "string") db.instellingen[k] = req.body[k].slice(0, 2000);
  bewaar(db);
  res.json(db.instellingen);
});

// --- Stap 1: zoeken ---
app.post("/api/zoek", (req, res) => {
  const stad = String(req.body.stad || "").trim().slice(0, 100);
  if (!stad) return res.status(400).json({ fout: "Vul een stad of gemeente in." });
  if (taak.bezig) return res.status(409).json({ fout: "De machine is nog bezig." });
  const sector =
    req.body.sector === EIGEN ? eigenSector(String(req.body.eigenTerm || "").slice(0, 60)) : vindSector(req.body.sector);
  if (!sector || !sector.naam) return res.status(400).json({ fout: "Kies een soort bedrijf of typ er zelf een." });
  const doel = DOELEN[req.body.doel] ? req.body.doel : "boeken";
  taak = { bezig: true, soort: "zoeken", stap: `${sector.naam} zoeken in ${stad}`, klaar: 0, totaal: 0, melding: "" };
  res.json({ ok: true });
  zoekEnControleer(stad, sector, doel).catch((e) => {
    taak = { ...taak, bezig: false, melding: e.message };
    logboek(`Zoeken in ${stad} mislukt: ${e.message}`);
  });
});

async function zoekEnControleer(stad, sector, doel) {
  const { leads, fouten } = await zoekBedrijven(stad, sector, { googleSleutel: process.env.GOOGLE_PLACES_API_KEY });
  const bekend = new Set(db.leads.map((l) => l.id));
  const nieuw = leads.filter((l) => !bekend.has(l.id));
  taak = { ...taak, stap: "Websites nakijken: wat doen ze al online?", totaal: nieuw.length };

  // Vier websites tegelijk, zodat het vlot gaat zonder iemand te overbelasten.
  let volgende = 0;
  async function werker() {
    while (volgende < nieuw.length) {
      const lead = nieuw[volgende++];
      const r = await controleerWebsite(lead);
      Object.assign(lead, { boeking: r.boeking, kenmerk: r.kenmerk, eigenSite: r.eigenSite, reden: r.reden });
      lead.pijn = sector.pijn || "";
      lead.doel = doel;
      lead.doelgroep = inDoelgroep(lead, doel);
      lead.emails = [...new Set([lead.email, ...r.emails].filter(Boolean))];
      lead.email = lead.emails[0] || "";
      lead.status = "nieuw";
      lead.gevondenOp = new Date().toISOString();
      if (isAfgemeld(lead)) lead.status = "afgemeld";
      db.leads.push(lead);
      taak.klaar++;
      bewaar(db);
    }
  }
  await Promise.all([werker(), werker(), werker(), werker()]);

  const doelgroep = nieuw.filter((l) => l.doelgroep).length;
  const metMail = nieuw.filter((l) => l.doelgroep && l.email).length;
  const msg =
    `${sector.naam} in ${stad}: ${leads.length} gevonden, ${nieuw.length} nieuw. ${doelgroep} in je doelgroep, ${metMail} daarvan met e-mailadres.` +
    (fouten.length ? ` Let op: ${fouten.join(" / ")}` : "");
  logboek(msg);
  taak = { ...taak, bezig: false, stap: "Klaar", melding: msg };
  if (db.instellingen.automatisch !== "nee") await automatischVersturen(nieuw);
}

/**
 * De automatische stand: schrijf voor elk nieuw bedrijf in de doelgroep met een
 * e-mailadres een bericht en zet het meteen in de wachtrij. De daglimiet, het
 * tempo en de afmeldlink gelden net zo goed.
 */
async function automatischVersturen(nieuw) {
  const ins = db.instellingen;
  if (!ins.naam || !ins.bedrijf || !ins.aanbod) {
    const m = "Automatisch versturen overgeslagen: vul eerst je naam, bedrijfsnaam en aanbod in.";
    logboek(m);
    taak = { ...taak, melding: m };
    return;
  }
  // Met e-mailadres: automatisch mailen. Zonder, maar met gsm: klaarzetten voor WhatsApp.
  const doel = nieuw.filter((l) => l.doelgroep && l.status === "nieuw" && !isAfgemeld(l) && (l.email || isGsm(l.telefoon)));
  if (!doel.length) return;
  await schrijfVoor(doel);
  let mail = 0;
  let wa = 0;
  for (const l of doel) {
    if (!l.bericht) continue;
    l.auto = true;
    // Zonder verzender (nog geen Brevo) blijven mails klaarstaan tot die er is.
    if (l.email && magVersturen()) (l.status = "wachtrij"), mail++;
    else (l.status = "goedgekeurd"), l.email || wa++;
  }
  bewaar(db);
  const klaar = doel.length - mail - wa;
  const m =
    `Automatisch: ${mail} mails in de wachtrij` +
    (klaar ? `, ${klaar} mails klaar tot er een verzender is (Brevo)` : "") +
    (wa ? `, ${wa} berichten klaar voor WhatsApp` : "") + ".";
  logboek(m);
  taak = { ...taak, melding: taak.melding + " " + m };
  planWerker(2000);
}

/** Schrijft berichten, drie tegelijk, en houdt de voortgang bij. */
async function schrijfVoor(doel) {
  taak = { ...taak, bezig: true, soort: "schrijven", stap: "Berichten schrijven", klaar: 0, totaal: doel.length };
  let volgende = 0;
  async function werker() {
    while (volgende < doel.length) {
      const lead = doel[volgende++];
      const b = await schrijfBericht(lead, db.instellingen);
      Object.assign(lead, b, { status: "geschreven" });
      taak.klaar++;
      bewaar(db);
    }
  }
  await Promise.all([werker(), werker(), werker()]);
  logboek(`${doel.length} berichten geschreven`);
  taak = { ...taak, bezig: false, stap: "Klaar" };
}

// --- Stap 2: berichten schrijven ---
app.post("/api/schrijf", (req, res) => {
  if (taak.bezig) return res.status(409).json({ fout: "De machine is nog bezig." });
  const ids = new Set(req.body.ids || []);
  const doel = db.leads.filter((l) => ids.has(l.id) && !["afgemeld", "verstuurd", "wachtrij"].includes(l.status));
  if (!doel.length) return res.status(400).json({ fout: "Geen bedrijven geselecteerd om voor te schrijven." });
  taak = { bezig: true, soort: "schrijven", stap: "Berichten schrijven", klaar: 0, totaal: doel.length, melding: "" };
  res.json({ ok: true });
  (async () => {
    await schrijfVoor(doel);
    taak = { ...taak, melding: `${doel.length} berichten klaar. Lees ze na en keur goed wat mag vertrekken.` };
  })().catch((e) => {
    taak = { ...taak, bezig: false, melding: e.message };
  });
});

// --- Een lead aanpassen: bericht bewerken, goedkeuren, antwoord noteren ---
const STATUSSEN = new Set(["nieuw", "geschreven", "goedgekeurd", "beantwoord", "geen_interesse", "overgeslagen"]);
app.put("/api/leads/:id", (req, res) => {
  const lead = db.leads.find((l) => l.id === req.params.id);
  if (!lead) return res.status(404).json({ fout: "Niet gevonden" });
  if (lead.status === "afgemeld") return res.status(400).json({ fout: "Deze zaak heeft zich afgemeld." });
  for (const k of ["onderwerp", "bericht", "email", "notitie"]) if (typeof req.body[k] === "string") lead[k] = req.body[k];
  if (req.body.status) {
    if (!STATUSSEN.has(req.body.status)) return res.status(400).json({ fout: "Onbekende status" });
    if (req.body.status === "goedgekeurd" && !lead.bericht) return res.status(400).json({ fout: "Schrijf eerst een bericht." });
    lead.status = req.body.status;
  }
  bewaar(db);
  res.json(metLinks(lead));
});

// Jij hebt het bericht zelf verstuurd (via WhatsApp of je eigen mail).
app.post("/api/leads/:id/verstuurd", (req, res) => {
  const lead = db.leads.find((l) => l.id === req.params.id);
  if (!lead) return res.status(404).json({ fout: "Niet gevonden" });
  if (lead.status === "afgemeld") return res.status(400).json({ fout: "Deze zaak wil geen berichten meer." });
  const via = ["WhatsApp", "e-mail", "telefoon"].includes(req.body.via) ? req.body.via : "WhatsApp";
  Object.assign(lead, { status: "verstuurd", verstuurdOp: new Date().toISOString(), via });
  logboek(`Verstuurd naar ${lead.naam} via ${via}`);
  bewaar(db);
  res.json(metLinks(lead));
});

app.post("/api/goedkeuren", (req, res) => {
  const ids = new Set(req.body.ids || []);
  let n = 0;
  for (const l of db.leads) if (ids.has(l.id) && l.status === "geschreven" && l.bericht) (l.status = "goedgekeurd"), n++;
  bewaar(db);
  res.json({ goedgekeurd: n });
});

// --- Stap 3: versturen (alleen goedgekeurde, met e-mail, in een rustig tempo) ---
app.post("/api/verstuur", (req, res) => {
  const ids = new Set(req.body.ids || []);
  let n = 0;
  for (const l of db.leads) {
    if (!ids.has(l.id) || l.status !== "goedgekeurd" || !l.email) continue;
    if (isAfgemeld(l)) {
      l.status = "afgemeld";
      continue;
    }
    l.status = "wachtrij";
    n++;
  }
  bewaar(db);
  if (n) logboek(`${n} berichten in de wachtrij gezet`);
  res.json({ inWachtrij: n });
  planWerker(1000);
});

app.post("/api/wachtrij/stop", (_req, res) => {
  let n = 0;
  for (const l of db.leads) if (l.status === "wachtrij") (l.status = "goedgekeurd"), n++;
  bewaar(db);
  logboek(`Versturen gestopt, ${n} berichten terug naar goedgekeurd`);
  res.json({ gestopt: n });
});

let werkerTimer;
function planWerker(ms) {
  clearTimeout(werkerTimer);
  werkerTimer = setTimeout(verzendVolgende, ms);
}

async function verzendVolgende() {
  if (!magVersturen()) return;
  const lead = db.leads.find((l) => l.status === "wachtrij");
  if (!lead) return;
  if (verstuurdVandaag() >= MAX_PER_DAG || (!isTestmodus() && !binnenVenster(new Date(), VENSTER))) {
    // Daglimiet bereikt of buiten de kantooruren: later verder. Elk kwartier opnieuw kijken.
    return planWerker(15 * 60 * 1000);
  }
  try {
    const r = await verstuur(lead, db.instellingen);
    lead.status = "verstuurd";
    lead.verstuurdOp = new Date().toISOString();
    lead.verzondenTekst = volledigeTekst(lead, db.instellingen.taal);
    lead.fout = "";
    logboek(`${r.test ? "[TEST] " : ""}Verstuurd naar ${lead.naam} (${lead.email})`);
  } catch (e) {
    lead.status = "mislukt";
    lead.fout = e.message;
    logboek(`Versturen naar ${lead.naam} mislukt: ${e.message}`);
  }
  bewaar(db);
  // Wat variatie in het tempo, zodat het niet als een spambot oogt.
  const wacht = VERTRAGING_SEC * 1000 * (0.7 + Math.random() * 0.6);
  planWerker(isTestmodus() ? 1500 : wacht);
}

app.get("/api/export.csv", (_req, res) => {
  const kol = ["naam", "sector", "adres", "telefoon", "email", "website", "boeking", "reden", "doelgroep", "status", "verstuurdOp", "bron"];
  const cel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rijen = [kol.join(";"), ...db.leads.map((l) => kol.map((k) => cel(l[k])).join(";"))];
  res.type("text/csv").attachment("bedrijven.csv").send("﻿" + rijen.join("\n"));
});

app.delete("/api/leads", (req, res) => {
  const ids = new Set(req.body.ids || []);
  const voor = db.leads.length;
  db.leads = db.leads.filter((l) => !ids.has(l.id) || ["verstuurd", "afgemeld"].includes(l.status));
  bewaar(db);
  res.json({ verwijderd: voor - db.leads.length });
});

// Na een herstart gaat de wachtrij gewoon verder.
planWerker(5000);

/*
 * Op het gratis plan van Render valt de app in slaap zonder bezoekers, en dan
 * stopt ook de wachtrij. Zolang er vandaag nog mails moeten vertrekken, roept
 * de app daarom om de 10 minuten zichzelf aan. Is de wachtrij leeg of de
 * daglimiet bereikt, dan stopt dat en mag ze slapen (dat spaart je gratis uren).
 */
const eigenUrl = process.env.RENDER_EXTERNAL_URL;
if (eigenUrl) {
  const wakker = setInterval(() => {
    const bezig =
      db.leads.some((l) => l.status === "wachtrij") && verstuurdVandaag() < MAX_PER_DAG && binnenVenster(new Date(), VENSTER);
    if (bezig) fetch(`${eigenUrl.replace(/\/$/, "")}/health`).catch(() => {});
  }, 10 * 60 * 1000);
  wakker.unref();
}

process.on("SIGTERM", async () => {
  try {
    await bewaarOpenstaande();
  } finally {
    process.exit(0);
  }
});

// --- Autopiloot ---
let rondeBezig = false;
/**
 * Zoekt zolang er vandaag nog plaats is binnen de daglimiet, hoogstens drie
 * zoekopdrachten per ronde. Elke gevonden zaak in de doelgroep met e-mailadres
 * krijgt via automatischVersturen een bericht in de wachtrij.
 */
async function dagelijkseRonde(aanleiding) {
  if (db.instellingen.automatisch !== "autopiloot" || rondeBezig || taak.bezig) return;
  if (process.env.NODE_ENV === "production" && !binnenVenster(new Date(), VENSTER)) return;
  rondeBezig = true;
  try {
    // "klaar" bevat alleen gelukte zoekopdrachten; een mislukte komt later opnieuw.
    db.autopiloot ??= {};
    db.autopiloot.klaar ??= [];
    // Is er intussen een verzender (Brevo)? Dan mogen klaargezette mails nu de wachtrij in.
    if (magVersturen()) for (const l of db.leads) if (l.auto && l.status === "goedgekeurd" && l.email) l.status = "wachtrij";
    for (let i = 0; i < 3; i++) {
      // Alles wat al klaarstaat telt mee, zodat er geen berg onverstuurde berichten groeit.
      const wacht = db.leads.filter((l) => l.status === "wachtrij" || (l.auto && l.status === "goedgekeurd")).length;
      if (MAX_PER_DAG - verstuurdVandaag() - wacht <= 0) break;
      const z = volgendeOpdracht(db.instellingen, db.autopiloot.klaar);
      if (!z) {
        if (db.autopiloot.opMelding !== vandaag()) {
          logboek("Autopiloot: alle steden en sectoren zijn gedaan. Voeg er nieuwe toe om verder te gaan.");
          db.autopiloot.opMelding = vandaag();
        }
        break;
      }
      const sector = vindSector(z.sector);
      logboek(`Autopiloot (${aanleiding}): zoekt ${sector.naam} in ${z.stad}`);
      taak = { bezig: true, soort: "zoeken", stap: `Autopiloot: ${sector.naam} in ${z.stad}`, klaar: 0, totaal: 0, melding: "" };
      try {
        await zoekEnControleer(z.stad, sector, z.doel);
        db.autopiloot.klaar.push(z.sleutel);
        bewaar(db);
      } catch (e) {
        taak = { ...taak, bezig: false, melding: e.message };
        logboek(`Autopiloot: zoeken in ${z.stad} mislukt, volgend uur opnieuw: ${e.message}`);
        break;
      }
    }
  } finally {
    rondeBezig = false;
    bewaar(db);
    planWerker(1000);
  }
}

// Bij het opstarten (ook na het wakker worden) en daarna elk uur een ronde.
setTimeout(() => dagelijkseRonde("start").catch((e) => logboek(`Autopiloot mislukt: ${e.message}`)), 10_000);
setInterval(() => dagelijkseRonde("elk uur").catch(() => {}), 60 * 60 * 1000).unref();

app.listen(PORT, () => {
  console.log(`Klanten-machine draait op http://localhost:${PORT}`);
  console.log(`Claude: ${heeftClaude() ? "aan" : "uit (sjabloon)"} · Google: ${process.env.GOOGLE_PLACES_API_KEY ? "aan" : "uit"} · Mail: ${verzendWijze()} · Opslag: ${opslagSoort()}`);
});

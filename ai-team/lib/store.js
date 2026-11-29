/**
 * Eenvoudige opslag in een JSON-bestand: de opdrachten en alles wat op
 * goedkeuring wacht. Genoeg voor een team van twee mensen; geen database nodig.
 *
 * Het bestand staat in DATA_DIR (standaard ./data). Let op: op een gratis
 * Render-server wordt de schijf gewist bij elke herstart. Zet daar een
 * persistent disk op DATA_DIR als je de geschiedenis wilt bewaren.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DATA_DIR = path.resolve(process.env.DATA_DIR || "data");
const BESTAND = path.join(DATA_DIR, "team.json");
const MAX_OPDRACHTEN = 200;

let staat = laad();

function laad() {
  try {
    const data = JSON.parse(fs.readFileSync(BESTAND, "utf8"));
    return {
      opdrachten: Array.isArray(data.opdrachten) ? data.opdrachten : [],
      goedkeuringen: Array.isArray(data.goedkeuringen) ? data.goedkeuringen : [],
    };
  } catch (err) {
    if (err.code !== "ENOENT") console.error("Kon de opslag niet lezen:", err.message);
    return { opdrachten: [], goedkeuringen: [] };
  }
}

/** Schrijft eerst naar een tijdelijk bestand en hernoemt dan, zodat er nooit een half bestand staat. */
function bewaar() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${BESTAND}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(staat, null, 2));
  fs.renameSync(tmp, BESTAND);
}

const nieuwId = () => crypto.randomUUID().slice(0, 8);
const nu = () => new Date().toISOString();

// --- Opdrachten -------------------------------------------------------------

export function maakOpdracht(tekst) {
  const opdracht = { id: nieuwId(), tekst, status: "bezig", gestart: nu(), log: [] };
  staat.opdrachten.unshift(opdracht);
  staat.opdrachten = staat.opdrachten.slice(0, MAX_OPDRACHTEN);
  bewaar();
  return opdracht;
}

export function logOpdracht(id, gebeurtenis) {
  const opdracht = staat.opdrachten.find((o) => o.id === id);
  if (!opdracht) return;
  opdracht.log.push(gebeurtenis);
  bewaar();
}

export function sluitOpdracht(id, status, samenvatting) {
  const opdracht = staat.opdrachten.find((o) => o.id === id);
  if (!opdracht) return;
  opdracht.status = status;
  opdracht.samenvatting = samenvatting ?? null;
  opdracht.klaar = nu();
  bewaar();
}

export const opdrachten = () => staat.opdrachten;

/** Opdrachten die nog "bezig" stonden toen de server stopte, kunnen niet meer afgemaakt worden. */
export function ruimOnderbrokenOp() {
  let gewijzigd = false;
  for (const o of staat.opdrachten) {
    if (o.status === "bezig") {
      o.status = "onderbroken";
      gewijzigd = true;
    }
  }
  if (gewijzigd) bewaar();
}

// --- Goedkeuringen ----------------------------------------------------------

export function zetKlaar({ opdrachtId, door, soort, aan, onderwerp, inhoud, toelichting }) {
  const item = {
    id: nieuwId(),
    opdrachtId,
    door,
    soort,
    aan,
    onderwerp,
    inhoud,
    toelichting: toelichting || "",
    status: "wacht",
    aangemaakt: nu(),
  };
  staat.goedkeuringen.unshift(item);
  bewaar();
  return item;
}

export const goedkeuringen = () => staat.goedkeuringen;

/**
 * Een eigenaar keurt goed of af. Bij goedkeuren mag de inhoud nog aangepast
 * worden: de aangepaste tekst is dan wat er naar buiten mag.
 */
export function beslis(id, { status, inhoud, opmerking }) {
  const item = staat.goedkeuringen.find((g) => g.id === id);
  if (!item) return null;
  if (typeof inhoud === "string" && inhoud !== item.inhoud) {
    item.origineel ??= item.inhoud;
    item.inhoud = inhoud;
  }
  item.status = status;
  item.opmerking = opmerking || "";
  item.beslist = nu();
  bewaar();
  return item;
}

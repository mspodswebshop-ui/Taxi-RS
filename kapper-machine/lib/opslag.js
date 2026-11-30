/**
 * Bewaart alles in één JSON-bestand (data/db.json). Eenvoudig, en je kunt het
 * openen om te zien wat er in staat. Schrijven gebeurt via een tijdelijk
 * bestand, zodat een crash halverwege het bestand niet kapotmaakt.
 */
import fs from "node:fs";
import path from "node:path";

const MAP = process.env.DATA_DIR || path.resolve("data");
const BESTAND = path.join(MAP, "db.json");

export function laad(standaard) {
  try {
    return { ...standaard, ...JSON.parse(fs.readFileSync(BESTAND, "utf8")) };
  } catch {
    return standaard;
  }
}

let wachtend = null;
/** Bewaart kort na de laatste wijziging, zodat 50 wijzigingen 1 schrijfactie worden. */
export function bewaar(db) {
  clearTimeout(wachtend);
  wachtend = setTimeout(() => bewaarNu(db), 200);
}

export function bewaarNu(db) {
  clearTimeout(wachtend);
  fs.mkdirSync(MAP, { recursive: true });
  const tmp = BESTAND + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, BESTAND);
}

/**
 * Bewaart alles als één JSON-document.
 *
 * - Met DATABASE_URL (bv. een gratis Neon-database) staat het in Postgres.
 *   Nodig op Render: daar verdwijnt de schijf bij elke herstart.
 * - Zonder DATABASE_URL staat het in data/db.json, handig op je eigen computer.
 *
 * Schrijven gebeurt kort na de laatste wijziging, zodat 50 wijzigingen één
 * schrijfactie worden.
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const MAP = process.env.DATA_DIR || path.resolve("data");
const BESTAND = path.join(MAP, "db.json");

let pool = null;

export async function laad(standaard) {
  if (process.env.DATABASE_URL) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
    await pool.query(
      "create table if not exists klanten_machine (id int primary key, data jsonb not null, bijgewerkt timestamptz not null default now())",
    );
    const r = await pool.query("select data from klanten_machine where id = 1");
    return { ...standaard, ...(r.rows[0]?.data || {}) };
  }
  try {
    return { ...standaard, ...JSON.parse(fs.readFileSync(BESTAND, "utf8")) };
  } catch {
    return standaard;
  }
}

export function opslagSoort() {
  return pool ? "database" : "bestand";
}

let wachtend = null;
let laatsteDb = null;
export function bewaar(db) {
  laatsteDb = db;
  clearTimeout(wachtend);
  wachtend = setTimeout(() => {
    wachtend = null;
    bewaarNu(db).catch((e) => console.error("Bewaren mislukt:", e.message));
  }, 300);
}

/**
 * Bij het afsluiten: alleen bewaren wat nog op schrijven wachtte. Zo
 * overschrijft een app die stopt nooit wat intussen rechtstreeks in de
 * database is aangepast.
 */
export async function bewaarOpenstaande() {
  if (wachtend && laatsteDb) await bewaarNu(laatsteDb);
  await ketting;
}

// Schrijfacties na elkaar, zodat een oudere versie nooit een nieuwere overschrijft.
let ketting = Promise.resolve();
export function bewaarNu(db) {
  clearTimeout(wachtend);
  wachtend = null;
  const json = JSON.stringify(db);
  ketting = ketting.then(async () => {
    if (pool) {
      await pool.query(
        "insert into klanten_machine (id, data) values (1, $1) on conflict (id) do update set data = excluded.data, bijgewerkt = now()",
        [json],
      );
      return;
    }
    fs.mkdirSync(MAP, { recursive: true });
    const tmp = BESTAND + ".tmp";
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, BESTAND);
  });
  return ketting;
}

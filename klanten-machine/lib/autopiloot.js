/**
 * De autopiloot: elke dag zelf zoeken, schrijven en versturen.
 *
 * Je geeft één keer op welke sectoren en steden. De machine maakt daar
 * zoekopdrachten van (elke sector in elke stad) en werkt ze af tot de
 * daglimiet vol is. De volgende dag gaat ze verder met de volgende.
 *
 * Alleen pure functies hier; server.js doet het eigenlijke werk.
 */
import { vindSector } from "./sectoren.js";

/** Alle zoekopdrachten uit de instellingen, in een vaste volgorde. */
export function zoekopdrachten(ins) {
  const sectoren = String(ins.autoSectoren || "")
    .split(",")
    .map((s) => s.trim())
    .filter((id) => vindSector(id));
  const steden = String(ins.autoSteden || "")
    .split(/[\n,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const doel = ["boeken", "website", "alle"].includes(ins.autoDoel) ? ins.autoDoel : "boeken";
  const uit = [];
  // Eerst alle sectoren in de eerste stad, dan de volgende stad.
  for (const stad of steden) for (const sector of sectoren) uit.push({ sector, stad, doel, sleutel: `${sector}|${stad.toLowerCase()}|${doel}` });
  return uit;
}

/** De eerste zoekopdracht die nog niet gedaan is, of null. */
export function volgendeOpdracht(ins, gedaan = []) {
  const klaar = new Set(gedaan);
  return zoekopdrachten(ins).find((z) => !klaar.has(z.sleutel)) || null;
}

/**
 * Mag er nu gemaild worden? Standaard alleen op werkdagen tussen 8 en 18 uur,
 * Belgische tijd: zakelijke mails buiten de uren komen slecht over.
 */
export function binnenVenster(nu = new Date(), { dagen = "1-5", uren = "8-18", tijdzone = "Europe/Brussels" } = {}) {
  const delen = new Intl.DateTimeFormat("en-GB", { timeZone: tijdzone, weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(nu);
  const dagNaam = delen.find((d) => d.type === "weekday").value;
  const uur = Number(delen.find((d) => d.type === "hour").value);
  const dag = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(dagNaam) + 1;
  const [d1, d2] = dagen.split("-").map(Number);
  const [u1, u2] = uren.split("-").map(Number);
  return dag >= d1 && dag <= (d2 || d1) && uur >= u1 && uur < u2;
}

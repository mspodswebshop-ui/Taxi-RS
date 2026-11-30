/**
 * Bouwt klanten-machine.html: de hele machine in één bestand, zonder server.
 *
 * Gebruik: npm run build
 *
 * Het script bundelt standalone/app.js (met de Anthropic-SDK en dezelfde
 * bestanden uit lib/ als de serverversie) en plakt dat samen met de opmaak
 * van het dashboard in standalone/pagina.html. Ontbreekt er iets, dan stopt
 * het met een foutmelding in plaats van stilletjes iets halfs te maken.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const hier = path.dirname(fileURLToPath(import.meta.url));
const lees = (...p) => fs.readFileSync(path.join(hier, ...p), "utf8");

function vervang(bron, oud, nieuw, wat) {
  if (!bron.includes(oud)) throw new Error(`Bouwen mislukt: ${wat} niet gevonden.`);
  // Via een functie, zodat $-tekens in de geminificeerde code niets betekenen.
  return bron.replace(oud, () => nieuw);
}

const bundel = await esbuild.build({
  entryPoints: [path.join(hier, "standalone", "app.js")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2020",
  minify: true,
  write: false,
  logLevel: "warning",
  // lib/ leest een paar omgevingsvariabelen; in de browser zijn die er niet.
  define: { "process.env": "{}" },
  // nodemailer en dergelijke horen bij de server en mogen er niet in.
  external: ["nodemailer", "node:*"],
});
const script = bundel.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

const css = lees("public", "index.html").match(/<style>([\s\S]*?)<\/style>/)?.[1];
if (!css) throw new Error("Bouwen mislukt: opmaak in public/index.html niet gevonden.");

let html = lees("standalone", "pagina.html");
html = vervang(html, "/*CSS*/", css.trim(), "plek voor de opmaak");
html = vervang(html, "/*SCRIPT*/", script, "plek voor het script");

const uit = path.join(hier, "klanten-machine.html");
fs.writeFileSync(uit, html);
console.log(`Klaar: ${path.relative(process.cwd(), uit)} (${Math.round(html.length / 1024)} KB)`);

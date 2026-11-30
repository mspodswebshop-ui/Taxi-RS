/**
 * De klanten-machine als los HTML-bestand: alles draait in de browser.
 *
 * Verschil met de serverversie:
 * - Websites nakijken doet Claude (een browser mag andere sites niet lezen).
 * - Versturen gebeurt via Gmail, je mail-app of WhatsApp: het bericht staat
 *   klaar en jij drukt op verzenden. Een browser kan zelf geen mail versturen.
 * - Je lijst en sleutels staan in de opslag van deze browser.
 *
 * Zoeken, sectoren, het herkennen en het schrijven komen uit dezelfde
 * bestanden als de serverversie (../lib), zodat beide hetzelfde doen.
 */
import Anthropic from "@anthropic-ai/sdk";
import { SECTOREN, EIGEN, DOELEN, vindSector, eigenSector } from "../lib/sectoren.js";
import { zoekBedrijven } from "../lib/zoeker.js";
import { classificeer, inDoelgroep, isSocialeMedia } from "../lib/website.js";
import { schrijfBericht, standaardInstellingen, whatsappNummer } from "../lib/schrijver.js";
import { claudeKijktNa } from "./nakijken.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

// --- Opslag in de browser ---
const OPSLAG = "klanten-machine";
const SLEUTELS = "klanten-machine-sleutels";

function lees(sleutel, standaard) {
  try {
    return { ...standaard, ...JSON.parse(localStorage.getItem(sleutel) || "{}") };
  } catch {
    return standaard;
  }
}
function schrijf(sleutel, waarde) {
  try {
    localStorage.setItem(sleutel, JSON.stringify(waarde));
    return true;
  } catch {
    melding("Kon niet bewaren in deze browser. Download zeker een backup.");
    return false;
  }
}

const db = lees(OPSLAG, { leads: [], instellingen: standaardInstellingen(), afgemeld: [] });
db.instellingen = { ...standaardInstellingen(), ...db.instellingen };
let sleutels = lees(SLEUTELS, { claude: "", google: "" });
const bewaar = () => schrijf(OPSLAG, db);

let taak = { bezig: false, stap: "", klaar: 0, totaal: 0 };
let tab = "doel";
const sel = new Set();
let huidig = null;

function claudeClient() {
  if (!sleutels.claude) return null;
  return new Anthropic({ apiKey: sleutels.claude, dangerouslyAllowBrowser: true });
}

function melding(t) {
  $("melding").textContent = t;
}

const KLAAR = ["verstuurd", "beantwoord", "geen_interesse", "overgeslagen", "afgemeld"];
const STATUS = { nieuw: "Nieuw", geschreven: "Bericht klaar", goedgekeurd: "Goedgekeurd", verstuurd: "Verstuurd", beantwoord: "Geantwoord", geen_interesse: "Geen interesse", overgeslagen: "Overgeslagen", afgemeld: "Wil niets meer" };
const TABS = [
  ["doel", "Doelgroep", (l) => l.doelgroep && !KLAAR.includes(l.status)],
  ["nakijk", "Na te kijken", (l) => l.boeking === "onbekend" && !KLAAR.includes(l.status)],
  ["mail", "Met e-mail", (l) => l.doelgroep && l.email && !KLAAR.includes(l.status)],
  ["geenmail", "Geen e-mail", (l) => l.doelgroep && !l.email && !KLAAR.includes(l.status)],
  ["weg", "Verstuurd", (l) => l.status === "verstuurd"],
  ["ant", "Antwoorden", (l) => l.status === "beantwoord"],
  ["alle", "Alle", () => true],
];

function isAfgemeld(lead) {
  const tel = (lead.telefoon || "").replace(/\D/g, "").slice(-8);
  return db.afgemeld.some(
    (a) =>
      (a.email && lead.email && a.email.toLowerCase() === lead.email.toLowerCase()) ||
      (tel && a.telefoon && a.telefoon.replace(/\D/g, "").slice(-8) === tel),
  );
}

/** Voert fn uit voor elk item, met hoogstens n tegelijk, en toont voortgang. */
async function parallel(items, n, stap, fn) {
  taak = { bezig: true, stap, klaar: 0, totaal: items.length };
  render();
  let volgende = 0;
  const werker = async () => {
    while (volgende < items.length) {
      const item = items[volgende++];
      try {
        await fn(item);
      } catch (e) {
        console.error(e);
      }
      taak.klaar++;
      bewaar();
      render();
    }
  };
  await Promise.all(Array.from({ length: n }, werker));
  taak = { bezig: false, stap: "", klaar: 0, totaal: 0 };
  render();
}

function zetKlasse(lead, r) {
  Object.assign(lead, { boeking: r.boeking, kenmerk: r.kenmerk, eigenSite: r.eigenSite, reden: r.reden });
  lead.doelgroep = inDoelgroep(lead, lead.doel);
}

// --- Stap 1: zoeken ---
async function zoek(stad, sector, doel) {
  taak = { bezig: true, stap: `${sector.naam} zoeken in ${stad}`, klaar: 0, totaal: 0 };
  render();
  const { leads, fouten } = await zoekBedrijven(stad, sector, { googleSleutel: sleutels.google });
  const bekend = new Set(db.leads.map((l) => l.id));
  const nieuw = leads.filter((l) => !bekend.has(l.id));
  for (const lead of nieuw) {
    lead.doel = doel;
    lead.pijn = sector.pijn || "";
    lead.status = "nieuw";
    lead.gevondenOp = new Date().toISOString();
    if (!lead.website || isSocialeMedia(lead.website)) zetKlasse(lead, classificeer({ website: lead.website }));
    else zetKlasse(lead, { boeking: "onbekend", kenmerk: "onbekend", eigenSite: true, reden: "Website nog niet nagekeken" });
    if (isAfgemeld(lead)) lead.status = "afgemeld";
    db.leads.push(lead);
  }
  bewaar();
  taak.bezig = false;
  const tekort = fouten.length ? ` Let op: ${fouten.join(" / ")}` : "";
  melding(`${sector.naam} in ${stad}: ${leads.length} gevonden, ${nieuw.length} nieuw.${tekort}`);
  const naTeKijken = nieuw.filter((l) => l.boeking === "onbekend");
  if (naTeKijken.length && claudeClient()) await kijkNa(naTeKijken);
  const n = nieuw.filter((l) => l.doelgroep).length;
  melding(`${sector.naam} in ${stad}: ${leads.length} gevonden, ${nieuw.length} nieuw, ${n} in je doelgroep.${tekort}`);
}

// --- Websites nakijken met Claude ---
async function kijkNa(leads) {
  const client = claudeClient();
  if (!client) return melding("Vul eerst een Claude API-sleutel in, of kijk de websites zelf na via 'Open'.");
  let fouten = 0;
  await parallel(leads, 3, "Claude kijkt de websites na", async (lead) => {
    try {
      const r = await claudeKijktNa(lead, client);
      zetKlasse(lead, r);
      lead.emails = [...new Set([lead.email, ...r.emails].filter(Boolean))];
      lead.email = lead.emails[0] || "";
    } catch (e) {
      fouten++;
      lead.reden = `Nakijken mislukt: ${e.message}`.slice(0, 160);
      throw e;
    }
  });
  if (fouten) melding(`${fouten} websites konden niet worden nagekeken. Kijk ze zelf na via 'Open'.`);
}

// --- Stap 2: schrijven ---
async function schrijfVoor(leads) {
  const client = claudeClient();
  await parallel(leads, 3, client ? "Claude schrijft de berichten" : "Berichten schrijven", async (lead) => {
    Object.assign(lead, await schrijfBericht(lead, db.instellingen, { client }), { status: "geschreven" });
  });
  melding(`${leads.length} berichten klaar. Lees ze na en keur goed wat mag vertrekken.`);
}

// --- Stap 3: versturen (jij drukt op verzenden) ---
function volledigeTekst(lead) {
  const onder =
    db.instellingen.taal === "en"
      ? "\n\n--\nRather not hear from me again? Just reply 'stop'."
      : "\n\n--\nLiever geen berichten meer? Antwoord gewoon 'stop'.";
  return (lead.bericht || "") + onder;
}

function verstuurLinks(lead) {
  const enc = encodeURIComponent;
  const tekst = volledigeTekst(lead);
  const wa = whatsappNummer(lead.telefoon, db.instellingen.landcode);
  return {
    gmail: lead.email ? `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(lead.email)}&su=${enc(lead.onderwerp || "")}&body=${enc(tekst)}` : "",
    mail: lead.email ? `mailto:${enc(lead.email)}?subject=${enc(lead.onderwerp || "")}&body=${enc(tekst)}` : "",
    wa: wa ? `https://wa.me/${wa}?text=${enc(lead.bericht || "")}` : "",
  };
}

// --- Tekenen ---
function render() {
  const L = db.leads;
  const doel = L.filter((l) => l.doelgroep);
  const vandaag = new Date().toISOString().slice(0, 10);
  $("stats").innerHTML = [
    [L.length, "gevonden"], [doel.length, "in doelgroep"], [doel.filter((l) => l.email).length, "met e-mail"],
    [L.filter((l) => l.verstuurdOp?.startsWith(vandaag)).length, "vandaag verstuurd"], [L.filter((l) => l.status === "beantwoord").length, "antwoorden"],
  ].map(([b, s]) => `<div class="stat"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join("");

  const w = [];
  if (!sleutels.claude) w.push("Zonder Claude-sleutel kijkt de machine websites niet zelf na en komen berichten uit een sjabloon.");
  if (!db.instellingen.naam || !db.instellingen.bedrijf) w.push("Vul eerst je naam en bedrijfsnaam in.");
  $("waarschuwingen").innerHTML = w.map((t) => `<div class="warn">${esc(t)}</div>`).join("");

  $("taak").hidden = !taak.bezig;
  $("taakTekst").textContent = `${taak.stap}${taak.totaal ? ` (${taak.klaar}/${taak.totaal})` : ""}`;
  $("taakBar").style.width = taak.totaal ? (100 * taak.klaar) / taak.totaal + "%" : "15%";
  for (const id of ["zoekKnop", "bSchrijf", "bNakijken"]) $(id).disabled = taak.bezig;

  $("tabs").innerHTML = TABS.map(([k, n, f]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${n} (${L.filter(f).length})</button>`).join("");
  const rijen = L.filter(TABS.find((x) => x[0] === tab)[2]);
  $("rijen").innerHTML = rijen.length
    ? rijen.map((l) => {
        const wa = whatsappNummer(l.telefoon, db.instellingen.landcode);
        return `<tr>
    <td><input type="checkbox" data-sel="${esc(l.id)}" ${sel.has(l.id) ? "checked" : ""} aria-label="Selecteer ${esc(l.naam)}"></td>
    <td><b>${esc(l.naam)}</b><small>${esc(l.adres || l.stad)}</small>${l.sector ? `<small>${esc(l.sector)}</small>` : ""}</td>
    <td><span class="pill p-${esc(l.boeking)}">${l.boeking === "telefoon" ? "Nog niet" : l.boeking === "online" ? "Al online" : "Na te kijken"}</span><small>${esc(l.reden)}</small></td>
    <td>${l.email ? esc(l.email) : "<small>geen e-mail</small>"}${l.telefoon ? `<small>${esc(l.telefoon)}${wa ? ` · <a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</small>` : ""}${l.website ? `<small><a href="${esc(l.website)}" target="_blank" rel="noopener">website</a></small>` : ""}</td>
    <td><span class="pill s-${esc(l.status)}">${esc(STATUS[l.status] || l.status)}</span>${l.verstuurdOp ? `<small>${esc(new Date(l.verstuurdOp).toLocaleString("nl-BE"))}${l.via ? ` via ${esc(l.via)}` : ""}</small>` : ""}</td>
    <td><button type="button" data-open="${esc(l.id)}">${l.bericht ? "Bekijk" : "Open"}</button></td></tr>`;
      }).join("")
    : `<tr><td colspan="6" class="empty">${L.length ? "Niets in deze lijst." : "Nog geen bedrijven. Zoek hierboven in een stad."}</td></tr>`;
  $("alles").checked = rijen.length > 0 && rijen.every((l) => sel.has(l.id));
  $("selTekst").textContent = `${sel.size} geselecteerd`;
}

// --- Invoer ---
function vulFormulieren() {
  for (const [k, v] of Object.entries(db.instellingen)) if ($("i-" + k)) $("i-" + k).value = v;
  $("k-claude").value = sleutels.claude;
  $("k-google").value = sleutels.google;
  if (!db.instellingen.naam) $("insCard").open = true;
  $("sector").innerHTML = SECTOREN.map((x) => `<option value="${esc(x.id)}">${esc(x.naam)}</option>`).join("") + `<option value="${EIGEN}">Iets anders, zelf typen</option>`;
  $("doel").innerHTML = Object.entries(DOELEN).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join("");
}

$("sector").onchange = () => {
  const eigen = $("sector").value === EIGEN;
  $("eigenWrap").hidden = !eigen;
  $("eigenTerm").required = eigen;
};

$("insForm").onsubmit = (e) => {
  e.preventDefault();
  for (const k of Object.keys(standaardInstellingen())) if ($("i-" + k)) db.instellingen[k] = $("i-" + k).value;
  sleutels = { claude: $("k-claude").value.trim(), google: $("k-google").value.trim() };
  schrijf(SLEUTELS, sleutels);
  if (bewaar()) {
    $("insOk").textContent = "Bewaard";
    setTimeout(() => ($("insOk").textContent = ""), 2000);
  }
  render();
};

$("zoekForm").onsubmit = async (e) => {
  e.preventDefault();
  const sector = $("sector").value === EIGEN ? eigenSector($("eigenTerm").value) : vindSector($("sector").value);
  if (!sector?.naam) return melding("Kies een soort bedrijf of typ er zelf een.");
  melding("");
  try {
    await zoek($("stad").value.trim(), sector, $("doel").value);
  } catch (err) {
    melding(err.message);
  }
  taak.bezig = false;
  render();
};

$("tabs").onclick = (e) => {
  if (e.target.dataset.tab) (tab = e.target.dataset.tab), render();
};
$("rijen").onclick = (e) => {
  const s = e.target.dataset.sel;
  if (s) e.target.checked ? sel.add(s) : sel.delete(s), render();
  if (e.target.dataset.open) open(e.target.dataset.open);
};
$("alles").onchange = (e) => {
  for (const l of db.leads.filter(TABS.find((x) => x[0] === tab)[2])) e.target.checked ? sel.add(l.id) : sel.delete(l.id);
  render();
};

const geselecteerd = () => db.leads.filter((l) => sel.has(l.id));
$("bNakijken").onclick = () => {
  const doel = geselecteerd().filter((l) => l.website && !isSocialeMedia(l.website));
  if (!doel.length) return melding("Selecteer bedrijven met een website om na te kijken.");
  kijkNa(doel);
};
$("bSchrijf").onclick = () => {
  const doel = geselecteerd().filter((l) => !KLAAR.includes(l.status));
  if (!doel.length) return melding("Selecteer eerst bedrijven in de lijst.");
  schrijfVoor(doel);
};
$("bKeur").onclick = () => {
  let n = 0;
  for (const l of geselecteerd()) if (l.status === "geschreven" && l.bericht) (l.status = "goedgekeurd"), n++;
  bewaar();
  melding(`${n} berichten goedgekeurd. Klik op "Verstuur volgende" om ze één voor één te versturen.`);
  render();
};
$("bVolgende").onclick = () => {
  const l = db.leads.find((x) => x.status === "goedgekeurd" && (x.email || x.telefoon));
  if (!l) return melding("Er staan geen goedgekeurde berichten klaar.");
  open(l.id);
};

// --- Het venster per bedrijf ---
function open(id) {
  huidig = db.leads.find((l) => l.id === id);
  $("dNaam").textContent = huidig.naam;
  $("dInfo").textContent = [huidig.adres, huidig.telefoon, huidig.reden, huidig.geschrevenDoor && `geschreven door ${huidig.geschrevenDoor}`].filter(Boolean).join(" · ");
  $("dKlasse").hidden = !huidig.eigenSite;
  $("dEmail").value = huidig.email || "";
  $("dOnderwerp").value = huidig.onderwerp || "";
  $("dBericht").value = huidig.bericht || "";
  $("dNotitie").value = huidig.notitie || "";
  zetLinks();
  $("dlg").showModal();
}

function neemOver() {
  Object.assign(huidig, {
    email: $("dEmail").value.trim(),
    onderwerp: $("dOnderwerp").value,
    bericht: $("dBericht").value,
    notitie: $("dNotitie").value,
  });
}

function zetLinks() {
  const tmp = { ...huidig, email: $("dEmail").value.trim(), onderwerp: $("dOnderwerp").value, bericht: $("dBericht").value };
  const k = verstuurLinks(tmp);
  $("dVerstuur").hidden = !tmp.bericht || (!k.gmail && !k.wa);
  for (const [id, url] of [["dGmail", k.gmail], ["dMail", k.mail], ["dWa", k.wa]]) {
    $(id).hidden = !url;
    $(id).href = url || "#";
  }
}
for (const id of ["dEmail", "dOnderwerp", "dBericht"]) $(id).addEventListener("input", zetLinks);

for (const [id, via] of [["dGmail", "Gmail"], ["dMail", "mail-app"], ["dWa", "WhatsApp"]]) {
  $(id).addEventListener("click", () => {
    neemOver();
    Object.assign(huidig, { status: "verstuurd", verstuurdOp: new Date().toISOString(), via });
    bewaar();
    // Even wachten zodat de link nog opent, dan het venster sluiten.
    setTimeout(() => $("dlg").close("klaar"), 300);
  });
}

$("dlg").addEventListener("close", () => {
  const v = $("dlg").returnValue;
  if (!huidig || !v || v === "annuleer" || v === "klaar") return render();
  neemOver();
  if (v === "isOnline" || v === "nietOnline") {
    const analyse = { platformen: [], onlineTekst: v === "isOnline", belTekst: false };
    zetKlasse(huidig, { ...classificeer({ website: huidig.website, analyse }), reden: v === "isOnline" ? "Zelf nagekeken: boekt al online" : "Zelf nagekeken: nog niet online" });
  } else if (v === "goedgekeurd") {
    if (!huidig.bericht) melding("Schrijf eerst een bericht.");
    else huidig.status = "goedgekeurd";
  } else if (v === "afgemeld") {
    huidig.status = "afgemeld";
    db.afgemeld.push({ email: huidig.email, telefoon: huidig.telefoon, naam: huidig.naam, op: new Date().toISOString() });
  } else if (v !== "opslaan") {
    huidig.status = v;
  } else if (huidig.status === "nieuw" && huidig.bericht) {
    huidig.status = "geschreven";
  }
  bewaar();
  render();
});

// --- Backup en export ---
function download(naam, inhoud, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([inhoud], { type }));
  a.download = naam;
  document.body.append(a);
  a.click();
  setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000);
}
$("bBackup").onclick = () => download(`klanten-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(db, null, 2), "application/json");
$("bCsv").onclick = () => {
  const kol = ["naam", "sector", "adres", "telefoon", "email", "website", "boeking", "reden", "doelgroep", "status", "verstuurdOp", "notitie"];
  const cel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  download("bedrijven.csv", "﻿" + [kol.join(";"), ...db.leads.map((l) => kol.map((k) => cel(l[k])).join(";"))].join("\n"), "text/csv");
};
$("bTerug").onclick = () => $("terugBestand").click();
$("terugBestand").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.leads)) throw new Error("Dit is geen backup van de klanten-machine.");
    Object.assign(db, { leads: d.leads, instellingen: { ...standaardInstellingen(), ...d.instellingen }, afgemeld: d.afgemeld || [] });
    bewaar();
    vulFormulieren();
    melding(`Backup teruggezet: ${db.leads.length} bedrijven.`);
  } catch (err) {
    melding(err.message);
  }
  e.target.value = "";
  render();
};

vulFormulieren();
render();

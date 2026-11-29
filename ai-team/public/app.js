// De interface van het AI-team. Gewoon JavaScript, geen buildstap.

const $ = (sel) => document.querySelector(sel);

const VOORBEELDEN = [
  "Zoek 5 kapsalons in Antwerpen zonder goede website en schrijf voor elk een eerste bericht.",
  "Maak een script voor een Instagram-reel van 30 seconden over waarom een chatbot een zaak tijd bespaart.",
  "Een klant mailt: 'Mijn contactformulier werkt niet meer sinds gisteren.' Zoek uit wat er kan mislopen en schrijf een antwoord.",
  "Maak een prijsvoorstel voor een website met chatbot voor een frituur, met maandelijks onderhoud.",
];

const SOORT_LABEL = {
  email: "E-mail", bericht: "Bericht", social_post: "Social post", video: "Video",
  website: "Website", chatbot: "Chatbot", offerte: "Offerte", factuur: "Factuur", ander: "Ander",
};

const STATUS_LABEL = {
  bezig: "Bezig", klaar: "Klaar", mislukt: "Mislukt", gestopt: "Gestopt", onderbroken: "Onderbroken",
};

let leden = new Map();
let huidige = null; // { id, bron: EventSource }
let kosten = null;

// --- Hulpjes ----------------------------------------------------------------

function escape(tekst) {
  return String(tekst)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Kleine, veilige markdown: eerst alles escapen, dan pas eigen opmaak toevoegen. */
function markdown(bron) {
  const blokken = [];
  let tekst = escape(bron).replace(/```[\w-]*\n([\s\S]*?)```/g, (_m, code) => {
    blokken.push(`<pre><code>${code.replace(/\n$/, "")}</code></pre>`);
    return `\u0000${blokken.length - 1}\u0000`;
  });

  const inline = (s) =>
    s
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  const html = [];
  let lijst = null;
  const sluitLijst = () => { if (lijst) { html.push(`<ul>${lijst.join("")}</ul>`); lijst = null; } };

  for (const regel of tekst.split("\n")) {
    const blok = regel.match(/^\u0000(\d+)\u0000$/);
    const kop = regel.match(/^#{1,4}\s+(.*)$/);
    const punt = regel.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
    if (blok) { sluitLijst(); html.push(blokken[Number(blok[1])]); }
    else if (kop) { sluitLijst(); html.push(`<h3>${inline(kop[1])}</h3>`); }
    else if (punt) { (lijst ??= []).push(`<li>${inline(punt[1])}</li>`); }
    else if (regel.trim() === "") { sluitLijst(); }
    else { sluitLijst(); html.push(`<p>${inline(regel)}</p>`); }
  }
  sluitLijst();
  return html.join("");
}

function avatar(id, el = document.createElement("span")) {
  const l = leden.get(id) ?? { naam: "?", kleur: "#888" };
  el.className = "avatar";
  el.style.background = l.kleur;
  el.textContent = l.naam[0];
  el.title = `${l.naam}, ${l.rol ?? ""}`;
  return el;
}

function toonMelding(tekst) {
  const el = $("#melding");
  el.textContent = tekst;
  el.hidden = !tekst;
}

async function api(pad, opties = {}) {
  const res = await fetch(pad, {
    ...opties,
    headers: { "Content-Type": "application/json", ...(opties.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Fout ${res.status}`);
  return data;
}

const tijd = (iso) =>
  new Date(iso).toLocaleString("nl-BE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// --- Tabs -------------------------------------------------------------------

for (const tab of document.querySelectorAll(".tab")) {
  tab.addEventListener("click", () => {
    for (const t of document.querySelectorAll(".tab")) t.classList.toggle("actief", t === tab);
    for (const p of document.querySelectorAll(".paneel")) p.hidden = p.id !== `tab-${tab.dataset.tab}`;
    if (tab.dataset.tab !== "werk") laadGoedkeuringen();
  });
}

// --- Team -------------------------------------------------------------------

async function laadTeam() {
  const { leden: lijst, heeftSleutel } = await api("/api/team");
  leden = new Map(lijst.map((l) => [l.id, l]));
  const ul = $("#leden");
  ul.innerHTML = "";
  for (const l of lijst) {
    const li = document.createElement("li");
    li.className = "lid";
    li.dataset.id = l.id;
    li.title = l.omschrijving;
    li.append(avatar(l.id));
    const tekst = document.createElement("div");
    tekst.innerHTML = `<div class="lid-naam">${escape(l.naam)}</div><div class="lid-rol">${escape(l.rol)}</div>`;
    const status = document.createElement("span");
    status.className = "status";
    li.append(tekst, status);
    ul.append(li);
  }
  if (!heeftSleutel) toonMelding("Er is nog geen API-sleutel ingesteld. Zet ANTHROPIC_API_KEY in .env en herstart de server.");
}

function zetBezig(id, bezig) {
  document.querySelector(`.lid[data-id="${id}"]`)?.classList.toggle("bezig", bezig);
}

function allesRust() {
  for (const el of document.querySelectorAll(".lid.bezig")) el.classList.remove("bezig");
}

// --- Opdracht geven ---------------------------------------------------------

const voorbeeldenEl = $("#voorbeelden");
for (const v of VOORBEELDEN) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "chip";
  b.textContent = v.length > 60 ? `${v.slice(0, 57)}…` : v;
  b.title = v;
  b.addEventListener("click", () => { $("#opdracht").value = v; $("#opdracht").focus(); });
  voorbeeldenEl.append(b);
}

$("#opdracht").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) $("#opdracht-form").requestSubmit();
});

$("#opdracht-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const tekst = $("#opdracht").value.trim();
  if (!tekst) return;
  toonMelding("");
  $("#start").disabled = true;
  try {
    const { id } = await api("/api/opdrachten", { method: "POST", body: JSON.stringify({ tekst }) });
    $("#opdracht").value = "";
    volg(id);
    laadHistorie();
  } catch (err) {
    toonMelding(err.message);
    $("#start").disabled = false;
  }
});

$("#stop").addEventListener("click", async () => {
  if (!huidige) return;
  $("#stop").disabled = true;
  try { await api(`/api/opdrachten/${huidige.id}/stop`, { method: "POST" }); }
  catch (err) { toonMelding(err.message); }
});

// --- Live meekijken ---------------------------------------------------------

function stap(agentId, kopHtml, inhoudHtml, klein = false) {
  const li = document.createElement("li");
  li.className = `stap${klein ? " klein" : ""}`;
  li.append(avatar(agentId));
  const div = document.createElement("div");
  div.innerHTML = `<div class="stap-kop">${kopHtml}</div><div class="stap-tekst">${inhoudHtml}</div>`;
  li.append(div);
  $("#feed").append(li);

  // Lange stukken (code, lijsten) inklappen zodat de feed leesbaar blijft.
  const t = div.querySelector(".stap-tekst");
  if (!klein && t.scrollHeight > 260) {
    t.classList.add("ingeklapt");
    const meer = document.createElement("button");
    meer.className = "meer";
    meer.textContent = "Toon alles";
    meer.addEventListener("click", () => {
      const dicht = t.classList.toggle("ingeklapt");
      meer.textContent = dicht ? "Toon alles" : "Minder tonen";
    });
    div.append(meer);
  }
  li.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

const naam = (id) => `<b>${escape(leden.get(id)?.naam ?? id)}</b>`;

function verwerk(g) {
  switch (g.type) {
    case "opdracht":
      $("#live-titel").textContent = g.opdracht.tekst;
      $("#live-status").textContent = STATUS_LABEL[g.opdracht.status] ?? g.opdracht.status;
      break;
    case "start":
      zetBezig(g.agent, true);
      if (g.agent === "driss") stap(g.agent, `${naam(g.agent)} neemt de opdracht aan`, "", true);
      else stap(g.agent, `${naam(g.agent)} krijgt een opdracht van Driss`, markdown(g.opdracht));
      break;
    case "tekst":
      stap(g.agent, naam(g.agent), markdown(g.tekst));
      break;
    case "zoekt":
      stap(g.agent, `${naam(g.agent)} zoekt op het web`, escape(g.zoekterm), true);
      break;
    case "goedkeuring":
      stap(
        g.agent ?? g.item.door,
        `${naam(g.item.door)} zet iets klaar`,
        `<span class="badge-goed">${escape(SOORT_LABEL[g.item.soort] ?? g.item.soort)} aan ${escape(g.item.aan)}: ${escape(g.item.onderwerp)}</span>`,
        true,
      );
      laadGoedkeuringen();
      break;
    case "info":
      stap(g.agent, naam(g.agent), escape(g.tekst), true);
      break;
    case "fout_lid":
      zetBezig(g.agent, false);
      stap(g.agent, `${naam(g.agent)} liep vast`, escape(g.tekst), true);
      break;
    case "klaar":
      zetBezig(g.agent, false);
      break;
    case "einde": {
      const r = $("#rapport");
      r.innerHTML = `<h2>Rapport van Driss</h2>${markdown(g.rapport || "(geen rapport)")}`;
      r.hidden = false;
      kosten = g.verbruik;
      $("#live-kosten").textContent = `Geschatte kost: $${g.verbruik.dollar.toFixed(2)}`;
      $("#live-status").textContent = "Klaar";
      break;
    }
    case "gestopt":
      $("#live-status").textContent = "Gestopt";
      break;
    case "fout":
      $("#live-status").textContent = "Mislukt";
      stap("driss", "Er ging iets mis", escape(g.tekst), true);
      break;
    case "gesloten":
      if (!$("#rapport").hidden) break;
      $("#live-status").textContent = STATUS_LABEL[g.status] ?? g.status;
      break;
  }
}

function volg(id) {
  huidige?.bron.close();
  allesRust();
  kosten = null;
  $("#feed").innerHTML = "";
  $("#rapport").hidden = true;
  $("#live-kosten").textContent = "";
  $("#live").hidden = false;
  $("#stop").hidden = false;
  $("#stop").disabled = false;
  $("#start").disabled = true;

  const bron = new EventSource(`/api/opdrachten/${id}/live`);
  huidige = { id, bron };
  bron.onmessage = (e) => verwerk(JSON.parse(e.data));
  bron.onerror = () => {
    // De server sluit de stroom als de opdracht klaar is; dan niet opnieuw verbinden.
    bron.close();
    if (huidige?.bron === bron) {
      $("#stop").hidden = true;
      $("#start").disabled = false;
      allesRust();
      laadHistorie();
    }
  };
}

// --- Geschiedenis -----------------------------------------------------------

async function laadHistorie() {
  const lijst = await api("/api/opdrachten").catch(() => []);
  const ul = $("#historie");
  ul.innerHTML = "";
  if (lijst.length === 0) {
    ul.innerHTML = '<li class="leeg">Nog geen opdrachten. Geef het team hierboven zijn eerste opdracht.</li>';
    return;
  }
  for (const o of lijst.slice(0, 30)) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.innerHTML = `<span class="h-tekst">${escape(o.tekst)}</span><span class="h-status">${escape(STATUS_LABEL[o.status] ?? o.status)} · ${tijd(o.gestart)}</span>`;
    b.addEventListener("click", () => { volg(o.id); window.scrollTo({ top: 0, behavior: "smooth" }); });
    li.append(b);
    ul.append(li);
  }
  // Loopt er nog een opdracht en kijken we nergens naar? Dan meteen meekijken.
  const bezig = lijst.find((o) => o.status === "bezig");
  if (bezig && !huidige) volg(bezig.id);
}

// --- Goedkeuringen ----------------------------------------------------------

async function laadGoedkeuringen() {
  let lijst;
  try { lijst = await api("/api/goedkeuringen"); }
  catch (err) { toonMelding(err.message); return; }

  const wacht = lijst.filter((g) => g.status === "wacht");
  const beslist = lijst.filter((g) => g.status !== "wacht");
  const teller = $("#teller");
  teller.textContent = wacht.length;
  teller.hidden = wacht.length === 0;

  vulKaarten($("#akkoord-lijst"), wacht, "Er wacht niets op jullie akkoord.");
  vulKaarten($("#beslist-lijst"), beslist.slice(0, 100), "Nog niets beslist.");
}

function vulKaarten(container, items, leegTekst) {
  container.innerHTML = "";
  if (items.length === 0) {
    container.innerHTML = `<p class="leeg">${leegTekst}</p>`;
    return;
  }
  for (const item of items) container.append(kaart(item));
}

function kaart(item) {
  const el = $("#kaart-sjabloon").content.firstElementChild.cloneNode(true);
  el.classList.add(item.status);
  avatar(item.door, el.querySelector(".avatar"));
  el.querySelector(".kaart-titel").textContent = item.onderwerp;
  const wie = leden.get(item.door)?.naam ?? item.door;
  const status =
    item.status === "goedgekeurd" ? " · goedgekeurd: verstuur het nu zelf"
    : item.status === "afgewezen" ? " · afgewezen" : "";
  el.querySelector(".kaart-sub").textContent = `Aan ${item.aan} · van ${wie} · ${tijd(item.aangemaakt)}${status}`;
  el.querySelector(".soort").textContent = SOORT_LABEL[item.soort] ?? item.soort;
  el.querySelector(".toelichting").textContent = item.toelichting || "";

  const inhoud = el.querySelector(".inhoud");
  inhoud.value = item.inhoud;
  inhoud.rows = Math.min(20, Math.max(6, item.inhoud.split("\n").length + 1));
  const opmerking = el.querySelector(".opmerking");
  opmerking.value = item.opmerking || "";

  const besloten = item.status !== "wacht";
  inhoud.readOnly = besloten;
  opmerking.hidden = besloten && !item.opmerking;
  opmerking.readOnly = besloten;
  el.querySelector(".goed").hidden = besloten;
  el.querySelector(".af").hidden = besloten;
  el.querySelector(".terug").hidden = !besloten;

  const beslis = async (status) => {
    for (const b of el.querySelectorAll("button")) b.disabled = true;
    try {
      await api(`/api/goedkeuringen/${item.id}`, {
        method: "POST",
        body: JSON.stringify({ status, inhoud: inhoud.value, opmerking: opmerking.value }),
      });
      await laadGoedkeuringen();
    } catch (err) {
      toonMelding(err.message);
      for (const b of el.querySelectorAll("button")) b.disabled = false;
    }
  };
  el.querySelector(".goed").addEventListener("click", () => beslis("goedgekeurd"));
  el.querySelector(".af").addEventListener("click", () => beslis("afgewezen"));
  el.querySelector(".terug").addEventListener("click", () => beslis("wacht"));
  el.querySelector(".kopieer").addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(inhoud.value);
      e.target.textContent = "Gekopieerd";
      setTimeout(() => (e.target.textContent = "Kopieer"), 1500);
    } catch {
      inhoud.select();
    }
  });
  return el;
}

// --- Start ------------------------------------------------------------------

await laadTeam().catch((err) => toonMelding(err.message));
await Promise.all([laadHistorie(), laadGoedkeuringen()]);

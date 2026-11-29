# Ons AI-team

Een team van AI-assistenten voor twee broers met een eigen zaak. Je geeft een
opdracht, de voorzitter verdeelt het werk, en de specialisten gaan aan de slag.
**Niets gaat naar buiten zonder jullie akkoord.**

| Wie | Rol | Wat hij of zij doet |
| --- | --- | --- |
| **Driss** | Voorzitter | Krijgt elke opdracht als eerste, verdeelt het werk en rapporteert terug. |
| **Youssef** | Sales & Outreach | Zoekt op het web naar nieuwe bedrijven en schrijft de eerste berichten. |
| **Salma** | Marketing & Social media | Schrijft videoscripts, montageplannen en posts. |
| **Karim** | Strategie & Financiën | Rekent prijzen, helpt bij de boekhouding, analyseert posts. |
| **Amine** | Websites & Chatbots | Bouwt websites en chatbots voor klanten. |
| **Mehdi** | Support & Onderhoud | Zoekt uit wat een klant vraagt en schrijft het antwoord. |

Namen, rollen en werkwijze pas je aan in [`lib/team.js`](lib/team.js).

---

## De gouden regel: hoe "niets naar buiten" gegarandeerd is

Dat staat niet alleen in de instructies van het team: het is **technisch
onmogelijk** dat het team iets verstuurt. In deze app bestaat geen functie om
te mailen, te posten, te publiceren of te betalen. Het enige wat een
teamlid kan doen met iets voor de buitenwereld, is het klaarzetten met
`ter_goedkeuring`. Dan komt het in de lijst **Wacht op akkoord**.

Daar kunnen jullie:

- de tekst nog aanpassen,
- **Goedkeuren**: dan versturen jullie het zelf (met de knop Kopieer),
- **Afwijzen**, eventueel met een opmerking.

Het enige wat het team naar buiten doet, is **lezen**: Youssef en Mehdi mogen
op het web zoeken.

---

## Starten

Je hebt [Node.js 20 of nieuwer](https://nodejs.org) nodig.

```bash
cd ai-team
npm install
cp .env.example .env
```

Vul in `.env` je API-sleutel in (van [console.anthropic.com](https://console.anthropic.com)):

```
ANTHROPIC_API_KEY=sk-ant-...
TEAM_WACHTWOORD=kies-een-sterk-wachtwoord
```

Vul daarna **`bedrijf.md`** in: wie jullie zijn, wat jullie verkopen, prijzen en
toon. Het hele team leest dat bij elke opdracht. Hoe concreter, hoe beter het
werk.

```bash
npm start
```

Open **http://localhost:3100**. Staat er een wachtwoord in `.env`? Dan vraagt de
browser erom. De gebruikersnaam maakt niet uit.

---

## Hoe een opdracht verloopt

1. Jullie typen een opdracht, bv. *"Zoek 5 kapsalons in Antwerpen zonder goede
   website en schrijf voor elk een eerste bericht."*
2. Driss beslist wie er nodig is en geeft elk teamlid een volledige opdracht.
   Werk dat los van elkaar kan, gebeurt tegelijk.
3. Je ziet live wie bezig is, wat ze zoeken en wat ze klaarzetten.
4. Driss controleert de rapporten en schrijft een eindrapport: wat er gedaan
   is, wat er op jullie akkoord wacht, en welke vragen er nog open staan.

Een opdracht draait op de server. Sluit je het tabblad, dan werkt het team
verder. Open je de app opnieuw, dan zie je het resultaat bij *Eerdere
opdrachten*. Driss ziet ook de samenvatting van de laatste vijf opdrachten, zodat
hij weet waar het team mee bezig was.

---

## Kosten

Het team draait op **Claude Opus 5.5** ($4 per miljoen tokens erin, $20 per
miljoen eruit, plus $10 per 1000 webzoekopdrachten). Een opdracht waar
meerdere teamleden aan werken, kost doorgaans enkele tientallen
dollarcent. Onder elke opdracht staat een schatting.

Goedkoper maken kan in `lib/team.js`:

- zet `effort` van een teamlid lager (`low` of `medium`),
- of geef een teamlid een eigen goedkoper model, bv. `model: "claude-sonnet-5-5"`.

Weigert het model een verzoek om veiligheidsredenen, dan laat de API het
automatisch afmaken door een ander model (server-side fallback). In het
verloop zie je dan een melding.

---

## Online zetten op Render

Er staat een blok voor deze app in [`render.yaml`](../render.yaml). Kies op
[render.com](https://render.com) *New → Blueprint* en wijs deze repository aan.
Vul daarna `ANTHROPIC_API_KEY` en `TEAM_WACHTWOORD` in.

Let op: op het gratis plan wordt de schijf gewist bij elke herstart, en dan zijn
de opdrachten en de goedkeuringslijst weg. Wil je die bewaren, neem dan een
betaald plan met een *persistent disk* en zet `DATA_DIR` op het pad van die
disk.

Netlify is hier niet geschikt: een opdracht duurt vaak meerdere minuten, en
serverless functies mogen maar een paar seconden draaien.

---

## Bestanden

- **`lib/team.js`**: wie er in het team zit, met rol en werkwijze.
- **`lib/team-run.js`**: het werk. Driss delegeert met `geef_opdracht`, de
  specialisten zetten klaar met `ter_goedkeuring`.
- **`lib/store.js`**: opslag van opdrachten en goedkeuringen in `data/team.json`.
- **`server.js`**: de webserver, met wachtwoord en live meekijken.
- **`public/`**: de interface.
- **`bedrijf.md`**: jullie bedrijfsprofiel. Vul dit in.

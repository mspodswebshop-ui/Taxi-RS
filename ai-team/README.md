# Ons AI-team

Een team van AI-assistenten voor twee broers met een eigen zaak. Je geeft een
opdracht, de voorzitter verdeelt het werk, en de specialisten gaan aan de slag.
**Niets gaat naar buiten zonder jullie akkoord.**

Het team draait **gratis**, op de gratis versie van Google Gemini.

| Wie | Rol | Wat hij of zij doet |
| --- | --- | --- |
| **Driss** | Voorzitter | Krijgt elke opdracht als eerste, verdeelt het werk en rapporteert terug. |
| **Youssef** | Sales & Outreach | Zoekt via Google naar nieuwe bedrijven en schrijft de eerste berichten. |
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
via Google zoeken.

---

## Een gratis Gemini-sleutel

1. Ga naar **https://aistudio.google.com** en log in met een Google-account.
2. Klik op **Get API key** en dan op **Create API key**.
3. Kopieer de sleutel. Je hoeft geen bankkaart in te geven.

Goed om te weten over de gratis versie:

- **Limieten:** er mag maar een beperkt aantal aanvragen per minuut en per dag.
  Raakt het team de limiet, dan wacht het even en gaat dan verder. Dat zie je in
  het verloop. Is de daglimiet op, dan moet je tot de volgende dag wachten.
- **Privacy:** Google mag wat je in de gratis versie invoert gebruiken om zijn
  producten te verbeteren. Zet er dus geen gevoelige gegevens in, zoals
  wachtwoorden, rekeningnummers of persoonlijke klantdossiers.

---

## Lokaal starten

Je hebt [Node.js 20 of nieuwer](https://nodejs.org) nodig.

```bash
cd ai-team
npm install
cp .env.example .env
```

Vul in `.env` je sleutel en een wachtwoord in:

```
GEMINI_API_KEY=je-sleutel
TEAM_WACHTWOORD=kies-een-sterk-wachtwoord
```

Vul daarna **`bedrijf.md`** in: wie jullie zijn, wat jullie verkopen, prijzen en
toon. Het hele team leest dat bij elke opdracht.

```bash
npm start
```

Open **http://localhost:3100**. De browser vraagt het wachtwoord; de
gebruikersnaam maakt niet uit.

---

## Hoe een opdracht verloopt

1. Jullie typen een opdracht, bv. *"Zoek 5 kapsalons in Antwerpen zonder goede
   website en schrijf voor elk een eerste bericht."*
2. Driss beslist wie er nodig is en geeft elk teamlid een volledige opdracht.
3. Je ziet live wie bezig is, wat ze opzoeken en wat ze klaarzetten.
4. Driss schrijft een eindrapport: wat er gedaan is, wat er op jullie akkoord
   wacht, en welke vragen er nog open staan.

Een opdracht draait op de server. Sluit je het tabblad, dan werkt het team
verder. Driss ziet ook de samenvatting van de laatste vijf opdrachten.

---

## Online op Render

De app staat op Render (gratis plan). In het dashboard van de service, onder
**Environment**, staan:

- `GEMINI_API_KEY`: je gratis Gemini-sleutel
- `TEAM_WACHTWOORD`: het wachtwoord om de app te openen
- optioneel `GEMINI_MODEL`: een ander Gemini-model (standaard `gemini-flash-latest`)

Let op bij het gratis plan van Render:

- Na 15 minuten zonder bezoek valt de app in slaap; de eerste keer openen duurt
  dan ongeveer een minuut.
- Bij elke herstart worden de opdrachten en de goedkeuringslijst gewist. Wil je
  die bewaren, dan heb je een betaald plan met een *persistent disk* nodig (zet
  `DATA_DIR` op het pad van die disk).

---

## Bestanden

- **`lib/team.js`**: wie er in het team zit, met rol en werkwijze.
- **`lib/team-run.js`**: het werk. Driss delegeert met `geef_opdracht`, de
  specialisten zetten klaar met `ter_goedkeuring` en zoeken met `zoek_op_web`.
- **`lib/store.js`**: opslag van opdrachten en goedkeuringen in `data/team.json`.
- **`server.js`**: de webserver, met wachtwoord en live meekijken.
- **`public/`**: de interface.
- **`bedrijf.md`**: jullie bedrijfsprofiel. Vul dit in.

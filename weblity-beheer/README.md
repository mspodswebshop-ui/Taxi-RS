# Weblity — boekingen

De website van Weblity staat in de map `weblity/` (gewone HTML-pagina's in het
Engels, Nederlands en Frans, gebouwd met `node weblity-bouw/bouw.mjs`).
Deze map is het stuk erachter:

- de **boekingsserver**: de website vraagt hier de vrije uren op en stuurt
  boekingen in;
- het **beheerscherm**: op hetzelfde adres log je in en zie je wie er geboekt
  heeft. Je kan er bevestigen, annuleren, de klant bellen of een WhatsApp sturen.

Bij elke nieuwe boeking gaat er een pushmelding naar elk toestel waarop je de
meldingen hebt aangezet. Dat doe je in het beheerscherm zelf, onder "Meldingen
op dit toestel". Op een iPhone moet je het beheerscherm eerst op je beginscherm
zetten (deelknop > Zet op beginscherm); pas dan laat Apple meldingen toe.

Het beheerscherm heeft vier tabbladen:

- **Boekingen**: wie er geboekt heeft.
- **Aanvragen**: projectaanvragen via het formulier op `contact.html` (naam,
  zakelijk e-mailadres, bedrijf, land, dienst, budget en omschrijving). Je kan
  meteen antwoorden per mail, en een aanvraag op beantwoord of gearchiveerd
  zetten. Bij elke nieuwe aanvraag gaat er ook een pushmelding uit (zonder
  e-mailadres). De bezoeker krijgt alleen een bevestiging als de aanvraag echt
  in de database staat. Elke aanvraag toont de taal van de klant (EN, NL of FR);
  "Antwoorden per mail" opent een mail in die taal. Ook de WhatsApp-bevestiging
  van een boeking volgt de taal waarin de klant boekte.
- **Bezoekers**: hoeveel mensen de website bekeken, per dag, met bron (Instagram,
  Google ...), meest bekeken pagina's en toestel. Er worden geen cookies gebruikt
  en geen IP-adressen bewaard; elke bezoeker telt één keer per dag. Zet `?ref=instagram`
  achter een link om die bron te herkennen. Met `?niet-tellen` (één keer openen per
  toestel) tellen je eigen bezoeken niet mee; `?wel-tellen` zet het terug.
- **Verdiend**: betalingen die je zelf invoert, los of gekoppeld aan een boeking,
  met totalen per maand en per jaar.

## AI-assistent op de website

Rechtsonder op elke pagina (boven de WhatsApp-knop) staat een AI-assistent: de
motor van Mijn AI, ingezet als hulp voor bezoekers. Hij beantwoordt vragen over
de diensten, de werkwijze en hoe je een project start, in het Engels,
Nederlands of Frans, en verwijst door naar het projectformulier of de
boekpagina.

- Hij weet alleen wat in `kennis.md` staat. Dat bestand maakt
  `node weblity-bouw/bouw.mjs` uit de teksten van de website; pas dus de
  website aan, niet `kennis.md`.
- Hij verzint geen prijzen, klanten of resultaten en zegt eerlijk wanneer hij
  iets niet weet.
- Model: Claude Opus 5.5 op lage denkkracht (snel en zuinig). Weigert het model
  een vraag, dan probeert de API het automatisch met een ander model.
- Kosten in de hand: hoogstens 40 berichten per uur per bezoeker en
  `ASSISTENT_DAGLIMIET` berichten per dag voor alle bezoekers samen
  (standaard 300). De vaste instructies worden gecachet, zodat volgende vragen
  goedkoper zijn.
- Zonder `ANTHROPIC_API_KEY` staat de assistent uit en verdwijnt de knop
  vanzelf van de website.
- Gesprekken worden niet bewaard op de server; de browser onthoudt het gesprek
  alleen zolang het tabblad openstaat.

## Instellingen (omgevingsvariabelen)

| Naam | Waarvoor |
|---|---|
| `DATABASE_URL` | Verbindingsregel van de Postgres-database (Neon). Verplicht. |
| `ADMIN_PASSWORD` | Het wachtwoord van het beheerscherm. Verplicht. |
| `SESSION_SECRET` | Lange willekeurige tekst waarmee het inloggen beveiligd wordt. Verplicht. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Sleutelpaar waarmee de server pushmeldingen mag versturen. Maak het één keer aan met `npx web-push generate-vapid-keys`. Leeg = geen meldingen. Verander je het, dan moet elk toestel de meldingen opnieuw aanzetten. |
| `ANTHROPIC_API_KEY` | Sleutel voor de Claude API (console.anthropic.com > API keys). Nodig voor de AI-assistent; leeg = assistent uit. |
| `ASSISTENT_DAGLIMIET` | Optioneel: hoeveel vragen de assistent per dag mag beantwoorden, alle bezoekers samen. Standaard 300. |
| `PUBLIC_ORIGINS` | Adres(sen) van de website die mogen boeken, gescheiden door komma's. Standaard `https://weblity.onrender.com`. |

Zet nooit een van deze waarden in de code of in git.

**Een eigen domeinnaam voor de website?** Zet dat adres dan bij
`PUBLIC_ORIGINS` (bv. `https://weblity.be,https://www.weblity.be`), anders
weigert de server de boekingen van daar.

## Openingsuren aanpassen

Bovenaan `server.js` staat `OPENINGSUREN`: per weekdag de blokken waarin je
gesprekken aanneemt. Elk gesprek duurt een uur, dus "16 tot 18" geeft de uren
16:00 en 17:00. Met `DAGEN_VOORUIT` stel je in hoeveel dagen vooruit er geboekt
kan worden.

## Lokaal uitproberen

```bash
cd weblity-beheer
npm install
DATABASE_URL=postgresql://... ADMIN_PASSWORD=test npm start   # http://localhost:4200
```

Open in een tweede venster de website (`cd weblity && python3 -m http.server 8080`).
Op `localhost` praat de boekpagina vanzelf met de lokale server.

## Goed om te weten

- Op het gratis Render-plan valt de server na een kwartier zonder bezoek in
  slaap. De boekpagina wekt hem zodra iemand ze opent; dat duurt tot een minuut.
  In die tijd kan de bezoeker altijd via WhatsApp of telefoon boeken.
- Eén boeking per uur: een uur dat geboekt is, verdwijnt van de website. Een
  geannuleerde boeking geeft het uur weer vrij.
- De pushmelding bevat alleen naam, dienst en tijdstip. Telefoonnummer en
  e-mailadres staan er bewust niet in.
- De meldingen gaan rechtstreeks naar de pushdienst van Apple, Google of
  Mozilla. De app ntfy bleek vanaf Render niet bereikbaar en wordt niet gebruikt.

# Klanten-machine

Vindt lokale bedrijven die nog niets online doen, schrijft elk van hen een
persoonlijk bericht en verstuurt dat, na jouw goedkeuring, rustig één voor één.

Werkt voor 17 soorten bedrijven (barbers, kapsalons, schoonheidssalons,
massage, tattooshops, restaurants, cafés, garages, fietsenmakers,
kinesitherapeuten, tandartsen, dierenartsen, fitness en yoga, rijscholen,
vaklui, fotografen, buurtwinkels) en voor alles wat je zelf intypt. Een sector
toevoegen doe je met één regel in `lib/sectoren.js`.

## Wat de machine doet

1. **Zoeken.** Je kiest een soort bedrijf en een stad. De machine haalt ze op
   uit OpenStreetMap (gratis) en, als je een sleutel invult, uit Google Maps.
2. **Uitzoeken wat ze al online doen.** Ze bezoekt de website van elk bedrijf
   en kijkt of er een boekings- of reservatiesysteem op staat (Salonized,
   Treatwell, Booksy, Fresha, Calendly, TheFork, Resengo, Zenchef,
   Doctoranytime, Mindbody en nog een twintigtal). Je kiest wie je zoekt:
   - **Boekt nog per telefoon:** geen website, alleen Facebook of Instagram,
     of een site zonder boekingssysteem. Wie al online boekt, valt af.
   - **Heeft geen website:** alleen wie geen eigen site heeft.
   - **Alle bedrijven:** iedereen, bijvoorbeeld als je iets anders verkoopt.
3. **E-mailadres zoeken** op de website en de contactpagina.
4. **Schrijven.** Per bedrijf een kort bericht met hun naam en straat, wat je
   zag (bv. "nog geen eigen website"), jouw aanbod en je prijs. Met een `ANTHROPIC_API_KEY` schrijft Claude elk bericht apart,
   zonder sleutel gebruikt de machine een sjabloon.
5. **Jij keurt goed.** Je leest de berichten, past aan wat je wil en keurt goed.
   Er vertrekt niets zonder jouw klik.
6. **Versturen.** Goedgekeurde mails gaan één voor één weg, standaard om de
   1 à 2 minuten en hoogstens 30 per dag. Bedrijven zonder e-mailadres krijgen
   een WhatsApp-knop: die opent WhatsApp met het bericht al ingevuld, jij drukt
   zelf op verzenden.
7. **Opvolgen.** Antwoorden komen gewoon in je Gmail. In het dashboard zet je een
   bedrijf op "Heeft geantwoord" of "Geen interesse".

## Als één HTML-bestand (geen installatie)

`klanten-machine.html` is de hele machine in één bestand. Dubbelklik erop en
hij opent in je browser. Je kunt hem ook op Netlify of je eigen webruimte zetten.

Verschillen met de serverversie hieronder:

- **Websites nakijken doet Claude.** Een browser mag de website van een ander
  bedrijf niet lezen, dus vul je Claude API-sleutel in. Zonder sleutel kijk je
  ze zelf na: open de website en klik "Kan al online boeken" of "Kan nog niet".
- **Versturen doe jij.** Een browser kan zelf geen mail versturen. Klik
  "Verstuur via Gmail", "Via mail-app" of "Via WhatsApp": het bericht staat
  klaar, jij drukt op verzenden. Met "Verstuur volgende" ga je zo snel de hele
  lijst door.
- **Afmelden:** onder elke mail staat "Antwoord gewoon 'stop'". Doet iemand dat,
  klik dan "Wil niets meer"; die komt nooit meer in je lijst.
- **Alles staat in je browser,** ook je sleutels. Download af en toe een backup.

Na een wijziging in de code maak je het bestand opnieuw met `npm run build`.

## Starten op je eigen computer (het eenvoudigst)

Je hebt [Node.js](https://nodejs.org) 20 of nieuwer nodig.

```bash
cd klanten-machine
npm install
cp .env.voorbeeld .env     # en vul .env in
npm start
```

Open daarna http://localhost:3000. Vul eerst bij "Jouw gegevens en aanbod" je
naam, bedrijfsnaam, prijs en wat je precies verkoopt in.

Zolang `SMTP_USER` leeg is, staat de machine in **testmodus**: alles werkt,
maar er gaat geen mail echt weg. Probeer zo eerst een stad uit.

Pas "Wat je verkoopt" aan als je van sector wisselt: een restaurant wil iets
anders horen dan een garage.

## Automatisch versturen

Zet in het dashboard bij "Jouw gegevens en aanbod" **Automatisch versturen** op
aan. Na elke zoekactie schrijft de machine dan zelf een bericht voor elk bedrijf
in je doelgroep met een e-mailadres en verstuurt het, zonder dat jij elk bericht
eerst leest. De daglimiet (`MAX_PER_DAG`), het tempo (`VERTRAGING_SEC`) en de
afmeldlink blijven gelden. Lees de eerste berichten toch na in "Verstuurd".

## Autopiloot: helemaal vanzelf

Zet **Automatisch versturen** op **Autopiloot**, vink de sectoren aan en zet je
steden onder elkaar. Vanaf dan doet de machine elke werkdag zelf:

1. de volgende zoekopdracht nemen (elke sector in elke stad, van boven naar onder),
2. bedrijven zoeken en hun websites nakijken,
3. een bericht schrijven voor elk bedrijf in je doelgroep met een e-mailadres,
4. versturen tot de daglimiet vol is; wat overblijft gaat de volgende werkdag.

Ze mailt alleen op werkdagen tussen 8 en 18 uur Belgische tijd
(`VERZEND_DAGEN=1-5`, `VERZEND_UREN=8-18`). Zijn alle steden gedaan, dan stopt ze
en meldt ze dat in het logboek.

Op het gratis plan van Render maakt `.github/workflows/klanten-wekker.yml` de app
elke werkdag om 8:13 en 13:13 wakker via `/wek`. Dat bestand moet op de
branch `main` staan, anders voert GitHub het niet uit.

## Online zetten op Render (gratis)

Het gratis plan van Render heeft drie beperkingen, en de machine houdt er
rekening mee:

- **De schijf wordt gewist bij elke herstart.** Zet je lijst daarom in een
  gratis Postgres-database van [Neon](https://neon.tech) via `DATABASE_URL`.
- **Mailen via Gmail (SMTP) is er waarschijnlijk geblokkeerd.** Verstuur via
  [Brevo](https://brevo.com) (gratis tot 300 mails per dag) met `BREVO_API_KEY`
  en `AFZENDER_EMAIL`. Verifieer dat afzenderadres eerst bij Brevo. Een adres op
  je eigen domein komt beter aan dan een gmail-adres.
- **De app slaapt na 15 minuten zonder bezoek.** Zolang er vandaag nog mails in
  de wachtrij staan, houdt de machine zichzelf wakker. Is de daglimiet bereikt,
  dan slaapt ze; open de volgende dag het dashboard en ze gaat verder.

Instellen: New > Web Service, deze repository, Build `cd klanten-machine && npm
install`, Start `cd klanten-machine && npm start`, en deze omgevingsvariabelen:
`NODE_ENV=production`, `ADMIN_WACHTWOORD`, `DATABASE_URL`, `BREVO_API_KEY`,
`AFZENDER_EMAIL`, en eventueel `ANTHROPIC_API_KEY` en `GOOGLE_PLACES_API_KEY`.
`BASE_URL` hoeft niet: Render geeft zelf het adres door.

## Spelregels (belangrijk)

Ongevraagde reclame per e-mail is in België en Nederland aan regels gebonden.
De machine is daarom zo gebouwd:

- Elke mail is persoonlijk, met je naam en bedrijfsnaam, en vertrekt pas na
  jouw goedkeuring.
- Onder elke mail staat een afmeldlink. Wie klikt, komt op een zwarte lijst en
  krijgt nooit meer iets, ook niet als je die stad later opnieuw zoekt.
- Laag tempo en een daglimiet, zodat je Gmail-account niet als spam wordt
  aangemerkt.

Waar je zelf op let, ruwweg:

- **België:** mailen naar algemene zakelijke adressen (info@, hallo@) van een
  zaak mag, met afmeldlink. Een persoonlijk adres van de eigenaar (jan@...,
  of een gmail op naam) is beter niet.
- **Nederland:** de meeste kleine zaken zijn eenmanszaak of vof. Die mag je zonder
  toestemming vooraf niet mailen. Bel ze of stuur zelf een WhatsApp.
- Stuur hoogstens één opvolgbericht, en reageer meteen op wie "stop" zegt.

Dit is geen juridisch advies. Twijfel je, vraag het na bij UNIZO, Voka of de KvK.

## Tests

```bash
npm test
```

## Bestanden

- `server.js`: de server, de wachtrij en het afmelden
- `lib/sectoren.js`: de soorten bedrijven en hoe je ze vindt
- `lib/zoeker.js`: OpenStreetMap en Google Places
- `lib/website.js`: herkent boekings- en reservatiesystemen en zoekt e-mailadressen
- `lib/schrijver.js`: Claude of het sjabloon
- `lib/verzender.js`: e-mail via SMTP, met afmeldlink
- `public/index.html`: het dashboard
- `standalone/`: de HTML-versie; `npm run build` maakt er `klanten-machine.html` van
- `data/db.json`: je lijst (wordt niet mee in git gezet)

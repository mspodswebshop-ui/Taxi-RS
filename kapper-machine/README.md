# Kapper-machine

Vindt kappers die nog telefonisch boeken, schrijft elk van hen een persoonlijk
bericht en verstuurt dat, na jouw goedkeuring, rustig één voor één.

## Wat de machine doet

1. **Zoeken.** Je typt een stad. De machine haalt alle kappers op uit
   OpenStreetMap (gratis) en, als je een sleutel invult, uit Google Maps.
2. **Uitzoeken wie nog per telefoon boekt.** Ze bezoekt de website van elke zaak
   en kijkt of er een boekingssysteem op staat (Salonized, Treatwell, Booksy,
   Fresha, Planity, Salonkee en nog een tiental). Geen website, alleen
   Instagram of Facebook, of een site zonder boekingssysteem: dan is het jouw
   doelgroep. Zaken die al online boeken vallen af.
3. **E-mailadres zoeken** op de website en de contactpagina.
4. **Schrijven.** Per zaak een kort bericht met hun naam en straat, jouw aanbod
   en je prijs. Met een `ANTHROPIC_API_KEY` schrijft Claude elk bericht apart,
   zonder sleutel gebruikt de machine een sjabloon.
5. **Jij keurt goed.** Je leest de berichten, past aan wat je wil en keurt goed.
   Er vertrekt niets zonder jouw klik.
6. **Versturen.** Goedgekeurde mails gaan één voor één weg, standaard om de
   1 à 2 minuten en hoogstens 30 per dag. Kappers zonder e-mailadres krijgen
   een WhatsApp-knop: die opent WhatsApp met het bericht al ingevuld, jij drukt
   zelf op verzenden.
7. **Opvolgen.** Antwoorden komen gewoon in je Gmail. In het dashboard zet je een
   zaak op "Heeft geantwoord" of "Geen interesse".

## Starten op je eigen computer (het eenvoudigst)

Je hebt [Node.js](https://nodejs.org) 20 of nieuwer nodig.

```bash
cd kapper-machine
npm install
cp .env.voorbeeld .env     # en vul .env in
npm start
```

Open daarna http://localhost:3000. Vul eerst bij "Jouw gegevens en aanbod" je
naam, bedrijfsnaam, prijs en wat je precies verkoopt in.

Zolang `SMTP_USER` leeg is, staat de machine in **testmodus**: alles werkt,
maar er gaat geen mail echt weg. Probeer zo eerst een stad uit.

## Online zetten op Render

Kan, maar let op: op het gratis plan van Render valt de app in slaap en verdwijnt
je lijst bij elke herstart. Kies dus het betaalde Starter-plan met een schijf:

- New > Web Service, deze repository, Root Directory `kapper-machine`
- Build `npm install`, Start `npm start`
- Disks: voeg een schijf toe op `/var/data` en zet `DATA_DIR=/var/data`
- Vul `ADMIN_WACHTWOORD`, `BASE_URL` (het adres dat Render je geeft) en de
  andere sleutels uit `.env.voorbeeld` in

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
- **Nederland:** de meeste kappers zijn eenmanszaak of vof. Die mag je zonder
  toestemming vooraf niet mailen. Bel ze of stuur zelf een WhatsApp.
- Stuur hoogstens één opvolgbericht, en reageer meteen op wie "stop" zegt.

Dit is geen juridisch advies. Twijfel je, vraag het na bij UNIZO, Voka of de KvK.

## Tests

```bash
npm test
```

## Bestanden

- `server.js`: de server, de wachtrij en het afmelden
- `lib/zoeker.js`: OpenStreetMap en Google Places
- `lib/website.js`: herkent boekingssystemen en zoekt e-mailadressen
- `lib/schrijver.js`: Claude of het sjabloon
- `lib/verzender.js`: e-mail via SMTP, met afmeldlink
- `public/index.html`: het dashboard
- `data/db.json`: je lijst (wordt niet mee in git gezet)

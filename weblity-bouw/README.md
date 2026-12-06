# Weblity — pagina's bouwen

De pagina's van `weblity/` worden gemaakt uit herbruikbare stukken (kop, menu,
voet, dienstkaarten, oproep onderaan ...). Zo staat het menu maar op één plek.

De site bestaat in drie talen: **Engels** (hoofdtaal, in de hoofdmap),
**Nederlands** (`nl/`) en **Frans** (`fr/`). Elke pagina heeft een taalkiezer
(EN · NL · FR) en `hreflang`-links voor zoekmachines.

```bash
node weblity-bouw/bouw.mjs
```

- **Tekst aanpassen** (diensten, projecten, werkwijze, veelgestelde vragen,
  knoppen, foutmeldingen): `inhoud.mjs`, daarna opnieuw bouwen. Elke taal heeft
  daar haar eigen blok (`en`, `nl`, `fr`); pas een tekst in alle drie aan.
- **Opmaak**: `weblity/styles.css`. **Gedrag**: `weblity/main.js` (alle
  pagina's), `contact.js` (projectformulier), `boeken.js` (boekpagina),
  `projects.js` (filter op de projectenpagina), `assistent.js` (de
  automatische assistent rechtsonder).
- De gebouwde HTML staat mee in git. Render publiceert de map `weblity/` zonder
  buildstap, dus vergeet niet te bouwen vóór je commit.

Het bouwen maakt ook `weblity/assistent-en.json`, `assistent-nl.json` en
`assistent-fr.json`: de antwoorden van de assistent, gehaald uit dezelfde
teksten als de site (diensten, veelgestelde vragen, werkwijze ...). Commit ze mee.

De assistent werkt volledig in de browser van de bezoeker: geen API-sleutel,
geen server, geen kosten. Hij herkent de vraag aan trefwoorden (in het Engels,
Nederlands en Frans) en antwoordt in de taal van de vraag. Kent hij de vraag
niet, dan verwijst hij naar het projectformulier of WhatsApp. Trefwoorden
toevoegen doe je in `weblity/assistent.js` (lijst `ONDERWERPEN`); de antwoorden
zelf pas je aan in `inhoud.mjs` (blok `ai`).

Wat er gebouwd wordt: `index`, `services`, de vier dienstpagina's,
`projects`, `process`, `contact`, `book`, `404`, plus `sitemap.xml` en
`robots.txt`, in elke taal. De oude Nederlandse adressen (`boeken.html`,
`diensten.html`, `projecten.html`, `werkwijze.html`) sturen door naar de
Nederlandse pagina's in `nl/`, met behoud van `?ref=...`, zodat links op
Instagram blijven werken.

De diensten en budgetten in het formulier moeten gelijk blijven aan de lijsten
in `weblity-beheer/server.js` (`DIENSTEN`, `AANVRAAG_DIENSTEN`, `BUDGETTEN`).
Wat naar de server gaat is altijd de Engelse naam; de bezoeker ziet die in zijn
eigen taal. Het formulier en de boekpagina sturen ook de taal mee, zodat de
server in die taal antwoordt en jij in het beheerscherm ziet in welke taal je
moet antwoorden.

Schermafbeeldingen van projecten staan in `weblity/img/projects/` als WebP
(volle breedte en een versie van 800 px voor gsm's).

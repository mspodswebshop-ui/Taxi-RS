# Weblity — pagina's bouwen

De pagina's van `weblity/` worden gemaakt uit herbruikbare stukken (kop, menu,
voet, dienstkaarten, oproep onderaan ...). Zo staat het menu maar op één plek.

```bash
node weblity-bouw/bouw.mjs
```

- **Tekst aanpassen** (diensten, projecten, werkwijze, veelgestelde vragen):
  `inhoud.mjs`, daarna opnieuw bouwen.
- **Opmaak**: `weblity/styles.css`. **Gedrag**: `weblity/main.js` (alle
  pagina's), `contact.js` (projectformulier), `boeken.js` (boekpagina),
  `projects.js` (filter op de projectenpagina).
- De gebouwde HTML staat mee in git. Render publiceert de map `weblity/` zonder
  buildstap, dus vergeet niet te bouwen vóór je commit.

Wat er gebouwd wordt: `index`, `services`, de vier dienstpagina's,
`projects`, `process`, `contact`, `book`, `404`, plus `sitemap.xml` en
`robots.txt`. De oude Nederlandse adressen (`boeken.html`, `diensten.html`,
`projecten.html`, `werkwijze.html`) sturen door naar de nieuwe pagina's, met
behoud van `?ref=...`, zodat links op Instagram blijven werken.

De diensten en budgetten in het formulier moeten gelijk blijven aan de lijsten
in `weblity-beheer/server.js` (`DIENSTEN`, `AANVRAAG_DIENSTEN`, `BUDGETTEN`).

Schermafbeeldingen van projecten staan in `weblity/img/projects/` als WebP
(volle breedte en een versie van 800 px voor gsm's).

# Go Bikes – website

Website voor Go Bikes, verkoop van fatbikes. Eén HTML-bestand (`index.html`) plus de map `img/`.
Geen buildstap nodig: open `index.html` in een browser om het te bekijken.

## Wat je nog moet aanpassen

Zoek in `index.html` naar deze plekken (er staat een opmerking bij):

- **Contact**: adres (`Straatnaam 1`), telefoonnummer (`+31 6 00 00 00 00`) en e-mail (`info@gobikes.nl`).
- **WhatsApp**: vervang `31600000000` (komt 2x voor) door jullie nummer.
- **Openingstijden**: de tabel onder het adres.
- **Fatbike V8**: prijs (nu "Prijs op aanvraag") en eventueel extra specificaties.
- **Meer modellen**: kopieer het hele `<article class="model">`-blok en zet een nieuwe foto in `img/`.
- **Kleuren**: bovenaan in `:root` (`--accent`, `--ink`).

## Online zetten

Sleep de map `go-bikes` naar https://app.netlify.com/drop. Het contactformulier werkt
op Netlify direct (Netlify Forms); berichten verschijnen in het Netlify-dashboard onder *Forms*.

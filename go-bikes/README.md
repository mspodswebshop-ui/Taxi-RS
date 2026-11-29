# Go Bikes – website

Website voor Go Bikes, verkoop van fatbikes. Eén HTML-bestand (`index.html`) plus de map `img/`.
Geen buildstap nodig: open `index.html` in een browser om het te bekijken.

## Wat je nog moet aanpassen

Zoek in `index.html` naar deze plekken (er staat een opmerking bij):

- **Contact**: adres (`Straatnaam 1`) en e-mail (`info@gobikes.nl`). Telefoon en WhatsApp: +32 469 22 60 35.
- **Fatbike V8**: prijs € 750; eventueel extra specificaties toevoegen.
- **Meer modellen**: kopieer het hele `<article class="model">`-blok en zet een nieuwe foto in `img/`.
- **Kleuren**: bovenaan in `:root` (`--accent`, `--ink`).

## Online zetten

Sleep de map `go-bikes` naar https://app.netlify.com/drop. Het contactformulier werkt
op Netlify direct (Netlify Forms); berichten verschijnen in het Netlify-dashboard onder *Forms*.

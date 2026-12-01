# Website Taxi Antwerpen Direct

`index.html` is een verbeterde versie van de homepagina van taxiantwerpendirect.be.
HTML, CSS en JavaScript zitten in dat ene bestand. Alle afbeeldingen van de oude site
staan in de map `afbeeldingen/`: het logo, de hero-foto, de 6 dienstfoto's, de foto bij
"Hoe werkt het?", het kaartpatroon en het icoontje voor het browsertabblad. Ze zijn
verkleind en omgezet naar WebP: samen ongeveer 0,7 MB in plaats van ruim 2 MB.

Alle informatie van de huidige site staat erin, met de oorspronkelijke teksten:
de 6 diensten, de 6 voordelen, de werkwijze in 3 stappen, alle 7 Google-reviews,
de 8 vragen uit de FAQ, de contactgegevens en de footerlijsten (navigatie,
diensten en werkgebied).

## Wat is er verbeterd

**Meer boekingen**
- Boekingsformulier bovenaan (van, naar, datum, uur, personen). Bij versturen opent
  WhatsApp met een kant-en-klaar bericht. De oude FAQ sprak over een
  "boekingsformulier", maar dat bestond niet.
- WhatsApp-links openen met een vooraf ingevuld bericht.
- Vaste knoppen "Bellen" en "WhatsApp" onderaan op de gsm. Ze bedekken de inhoud niet meer.
- Volledig menu op de gsm. Vroeger stond daar alleen "Contact".

**Beter gevonden worden op Google (SEO)**
- Echte paginatitel en meta-omschrijving met "taxi Antwerpen" en "luchthavenvervoer".
- Gestructureerde gegevens: `TaxiService` (adres, telefoon, 24/7, 5,0 uit 22 reviews) en
  `FAQPage`. Daarmee kan Google sterren en vragen in de zoekresultaten tonen.
- Correcte kopstructuur: één H1, H2 per sectie en H3 voor de onderdelen. Vroeger
  waren de zes voordelen allemaal H2.
- Alt-teksten op alle foto's. Die ontbraken overal.
- Open Graph-gegevens, zodat een gedeelde link er netjes uitziet op WhatsApp en Facebook.

**Fouten opgelost**
- Footerlinks `#Werkwijze`, `#FAQ` enz. werkten niet door de hoofdletters.
- De twee FAQ-blokken gebruikten dezelfde ID's, waardoor openklappen misliep.
- In twee FAQ-antwoorden zat code van een gekopieerd ChatGPT-gesprek en lege koppen.
- Kapotte telefoonlink `tel:+32%20484...` in de CTA.
- Een knop "Taxi Antwerpen Direct" in de hero zonder link.
- De naam stond er afwisselend als "Taxi Antwerpen Direct" en "Taxi Direct Antwerpen".
  Nu overal "Taxi Antwerpen Direct".

**Sneller**
- Eén lettertype (Poppins, 3 gewichten) in plaats van 6 lettertypes met elk 18 varianten.
- Geen jQuery, Elementor-scripts of slider-plugin meer nodig.
- Foto's laden pas wanneer je ernaartoe scrolt. Ze hebben vaste afmetingen,
  zodat de pagina niet verspringt.

**Toegankelijkheid**
- Toetsenbordbediening, zichtbare focus, "Ga naar de inhoud"-link, en animaties
  uit voor wie dat op het toestel heeft ingesteld.

## Nog na te kijken

- **Logo:** het eigen logo met witte tekst (`afbeeldingen/logo.png`), zoals in de oude footer.
- **Reviews:** de zeven getoonde reviews zijn letterlijk overgenomen van de huidige site.
  Pas het aantal (22) aan wanneer er nieuwe reviews bijkomen, zowel in de tekst als
  in het `aggregateRating`-blok bovenaan.

## Gebruiken

- **Los hosten** (Netlify, Render static site, enz.): zet `index.html` en de map
  `afbeeldingen/` samen online. De pagina werkt dan zonder de WordPress-site.
- **In WordPress/Elementor:** maak een pagina met de template "Elementor Canvas"
  (zonder header en footer van het thema). Upload de bestanden uit `afbeeldingen/` naar
  de mediabibliotheek. Vervang in `index.html` `afbeeldingen/` door het adres van de map,
  bijvoorbeeld `/wp-content/uploads/2026/12/`. Plak daarna alles in één HTML-widget.

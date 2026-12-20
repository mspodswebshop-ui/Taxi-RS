# DigitalDirect V2 — projectstatus

_Laatst bijgewerkt: 15 december 2026_

> Dit bestand wordt tijdens de bouw regelmatig bijgewerkt. Er staan bewust **geen wachtwoorden of API-sleutels** in.

## Doel

DigitalDirect, voorheen "Weblity", wordt een professioneel agency-platform met drie delen:

- een snelle meertalige website (NL/EN/FR);
- een beveiligd beheer met CRM, SEO-dashboard en CMS;
- een maandrapport dat stuurt op **minstens 5 nieuwe klanten per maand**.

## Spelregels van de eigenaar

- De bestaande site (https://weblity.onrender.com) **blijft online** tot V2 volledig getest en goedgekeurd is. Er komen geen redirects van de oude site voordat de eigenaar akkoord geeft.
- Klantgegevens staan in **Neon Postgres** (project "weblity", id `royal-base-07107103`). Ze overleven dus een herstart van Render; er wordt niets op de Render-schijf bewaard.
- Het hele beheer is beveiligd.
- Alleen echte statistieken. Er wordt nooit data verzonnen; een ontbrekende koppeling wordt als "niet gekoppeld" getoond.
- Geen fictieve bedrijfsgegevens, reviews, klanten of medewerkers.
- API-koppelingen moeten instelbaar zijn vanuit het beheer.
- **Geen betaalde diensten** zonder toestemming. Alleen gratis plannen: Render Free, Neon Free, Resend Free, Google API's.
- Pushen alleen naar branch `claude/trusting-allen-2mhmul` van GitHub mspodswebshop-ui/Taxi-RS. Render deployt automatisch vanaf die branch.

## Architectuur

| Deel | Map | Render-dienst | Status |
|---|---|---|---|
| Oude site | `weblity/` | static site "weblity" `srv-dbsti6psrm7s73aihf3g` | live, blijft ongewijzigd |
| Nieuwe site V2 | generator `digitaldirect-site/` → uitvoer `digitaldirect/` (niet in git) | nieuw aan te maken: static site "digitaldirect" | lokaal getest |
| Backend en beheer | `weblity-beheer/` | web service "weblity-beheer" `srv-dbstsf8ae00c7392t2gg` | lokaal getest, nog niet gepusht |

### Nieuwe site

- `node digitaldirect-site/bouw.mjs` genereert statische HTML: 98 pagina's plus CMS-blog en landingspagina's.
- Bij de build haalt de generator gepubliceerde inhoud op via `GET {CMS_URL}/api/publiek/cms`. Hij probeert dat 12 keer met 15 s ertussen. Lukt het niet, dan stopt de build met exit 1 en blijft de vorige versie online.
- De knop **Publiceren** in het beheer roept de Render Deploy Hook aan, die in het beheer is ingesteld.
- **Redirects** zijn meta-refresh-pagina's met canonical en noindex. Een echte 301 kan alleen via de Redirect/Rewrite-regels in het Render-dashboard.
- CMS-landingspagina's en -redirects kunnen **nooit** een bestaande pagina overschrijven.

### Backend (Express 5 + pg)

| Bestand | Inhoud |
|---|---|
| `server.js` | boekingen, push, bezoekersteller, inkomsten, oude SEO-routes, login |
| `lib/db.js` | volledig schema; idempotente migraties bij het opstarten |
| `lib/v2.js` | leads/CRM, rapport, CMS, publiceren, SEO-audit en -overzicht, koppelingen |
| `lib/google.js` | Search Console, URL Inspection, sitemaps, GA4 Data API, PageSpeed (JWT-serviceaccount, zonder extra pakketten) |
| `lib/mail.js` | Resend |
| `lib/audit.js` | interne SEO-crawler |
| `lib/config.js` | koppelingen, versleuteld in de database |
| `admin/` | nieuw beheerscherm op `/admin/` (`index.html`, `admin.css`, `grafiek.js`, `admin.js`, `admin-2.js`) |
| `public/` | alleen nog sw.js, manifest en iconen; het oude beheerscherm is verwijderd |

### Database (Neon)

**Bestaande tabellen:** boekingen, push_abonnementen, bezoeken, inkomsten, aanvragen, seo_woorden, seo_checklist, seo_reviews.

**Nieuwe tabellen:**

| Tabel | Inhoud |
|---|---|
| leads | CRM |
| lead_notities | notities per lead |
| instellingen | prijzen, ga4_id, google_verificatie, bedrijf, doel |
| cms_paginas | eigen titel, beschrijving, focus-zoekwoord en links per pagina |
| cms_alts | ALT-teksten |
| blog | artikels |
| landings | landingspagina's |
| redirects | redirects |
| reviews | alleen met toestemming van de klant |
| publicaties | geschiedenis van publicaties |
| seo_scans | scoregeschiedenis |
| google_cache | cache van Google-data en de laatste audit |
| koppelingen | API-sleutels, AES-256-GCM-versleuteld |

**Kolom toegevoegd:** `inkomsten.lead_id`.

**Migratie:** bestaande `aanvragen` worden eenmalig overgezet naar `leads` (via `oud_aanvraag_id`, dus nooit dubbel). Nieuwe aanvragen van de oude site komen nu rechtstreeks in `leads`. Een geboekt gesprek maakt ook een lead aan (soort "gesprek").

### Beveiliging

- Login met `ADMIN_PASSWORD` en een HMAC-sessiecookie (HttpOnly, Secure, SameSite=Lax).
- Rate limit op inloggen (8 per 15 min), leads (5 per uur), boekingen en publiceren.
- CSRF: de Origin-header moet gelijk zijn aan de host bij alle beheer-mutaties.
- Strikte CSP zonder inline scripts of stijlen; noindex en X-Frame-Options DENY.
- Server-side validatie van alle invoer.
- Spamfilters: honeypot `fax`, tijdval (formulier verstuurd in minder dan 3 s wordt genegeerd) en linkspam-filter.
- Geheime koppelingen worden nooit naar de browser gestuurd, alleen `••••` en de laatste 4 tekens. De sleutel is afgeleid van `SESSION_SECRET`. **Verandert SESSION_SECRET, dan moeten de koppelingen opnieuw ingesteld worden.**
- GDPR: GA4 laadt pas na toestemming via de cookiebanner. Die banner verschijnt alleen als er een GA4-ID is ingesteld. De eigen bezoekersteller gebruikt geen cookies: alleen een hash die elke dag wisselt.

## Voltooid en getest (lokaal, met een Postgres 16-testdatabase)

### Website

- 98 pagina's: 9 diensten, 38 lokale/sector/thematische pagina's (13 steden, 13 sectoren, 5 FR-pagina's, NL- en FR-overzicht in data/lokaal.mjs en lokaal-extra.mjs), prijzen met calculator, projecten, werkwijze, contact, offerte, audit, gesprek, blog, privacy en cookies, in 3 talen. Allemaal met hreflang, JSON-LD, sitemap, robots en breadcrumbs.
- Interne audit: **score 97/100**. Gecorrigeerd:
  - te korte en dubbele contacttitels;
  - te lange Franse titels;
  - kopstructuur op de overzichtspagina's (de kaarten gebruiken daar nu h2).
- Geen JS-fouten en geen horizontale overflow op 1280 px en 390 px breed.
- Het offerteformulier schrijft een echte lead weg, met de juiste dienst, het budget en de pagina.

### Beheer

- Getest op 1366 px en 390 px: geen JS-fouten, geen overflow.
- Werkend getest:
  - login, ook met een fout wachtwoord;
  - lead-status, offertebedrag en opvolgdatum;
  - notities en betalingen;
  - een lead handmatig toevoegen;
  - SEO-titel en -beschrijving met snippet-preview en checklist per pagina;
  - een blogartikel aanmaken (slug wordt automatisch gemaakt; publiceren vraagt minstens 150 woorden);
  - het tabblad Redirects (redirect-lussen worden geweigerd);
  - prijzen, reviews (alleen met toestemming) en ALT-teksten;
  - koppelingen: validatie en versleutelde opslag;
  - Publiceren zonder deploy hook geeft een duidelijke melding;
  - validatie van het KBO-nummer.
- Een build met CMS-inhoud past titel, beschrijving, verificatiecode, GA4-ID, blog en redirect toe.

### Beveiligingstests

| Test | Resultaat |
|---|---|
| Beheer zonder login | 401 |
| Vervalste cookie | 401 |
| Beheer-mutatie vanaf een andere origin | 403 |
| Login-rate-limit | 429 na 8 pogingen |
| Geheime sleutels in API-antwoorden | geen |

### Lighthouse (mobiel, lokaal)

| Pagina | Perf | A11y | BP | SEO |
|---|---|---|---|---|
| / | 99 | 96 | 100 | 100 |
| /prijzen/ | 100 | 96 | 100 | 100 |
| /diensten/website-laten-maken/ | 100 | 100 | 100 | 100 |
| /website-laten-maken-antwerpen/ | 100 | 100 | 100 | 100 |
| /en/services/ai-chatbots/ | 100 | 100 | 100 | 92 |
| /offerte/ | 100 | 100 | 100 | 100 |

Daarna opgelost: contrast van de laag-knop en de header-CTA, linktekst "More info" (nu beschrijvend). LCP ~1,5 s, CLS 0.

### Recente fixes
- Login-rate-limit telt alleen **foute** pogingen (8 per 15 min per IP).
- site.js gebruikt `DD.api` (de API-URL uit de build) in plaats van een hardgecodeerd adres.
- Kopstructuur van de overzichtspagina's (h2-kaarten).

## Documentatie (klaar)
- `INSTALLATIE.md`: Render, env vars, koppelingen, GSC/GA4/serviceaccount, Resend, eigen domein, 301's, overschakelen, beheerhandleiding, beveiliging, lokaal testen.
- `weblity-beheer/.env.example`, `weblity-beheer/README.md`.
- `digitaldirect-site/render-digitaldirect.yaml` (referentie; de root-render.yaml is van een andere app en blijft ongewijzigd).

## Live (15-12-2026)
- Commit 8da01b2 gepusht naar `claude/trusting-allen-2mhmul`.
- Nieuwe Render static site **digitaldirect** (srv-dcg8gb4ipgvc73eo8oj0, gratis): https://digitaldirect.onrender.com. Build: "CMS: opgehaald (poging 1)", "Klaar: 70 pagina's".
- Beheer (weblity-beheer): `PUBLIC_ORIGINS` = nieuwe + oude site, `SITE_URL` = nieuwe site. Draait; beheer op https://weblity-beheer.onrender.com/admin/.
- Neon: 21 tabellen; bestaande aanvraag naar leads gemigreerd; boekingen bewaard.
- Oude site https://weblity.onrender.com ongewijzigd.
- Lokale testprocessen gestopt.

## Update 15-12-2026: nieuwe prijzen + mobiel menu
- **Prijzen** (standaard in `digitaldirect-site/data/prijzen.mjs`, aanpasbaar in Beheer → Prijzen):
  - opgegeven door de eigenaar: Website Starter 200 / Business 350 / Premium 700; Webshop Starter 399 / Business 699 / Premium 999; AI-chatbot 199; AI-oplossingen 249; Automatisering 199; Data-analyse 149; Dashboard 299; SEO 99; Onderhoud 19/maand.
  - afgeleid (voorstel, nog door de eigenaar te bevestigen): chatbot 29/maand, AI proof of concept vanaf 799, procesautomatisering vanaf 499, data 79/maand, dashboard 19/maand, SEO 79/maand, onderhoud Plus 39 en Pro 79, calculator-bouwstenen (extra pagina 35, taal 99, teksten 25/pagina, boekingen 99, blog 79, beheer 99, SEO-opstart 99, logo 149, per 50 producten 49, koppeling 99).
- Pakketten heten nu Starter/Business/Premium. Premium-website: tot 12 pagina's. Webshop: Starter tot 50, Business tot 250, Premium tot 1.000 producten met 1 koppeling.
- `{prijssleutel}` werkt nu ook in titels en beschrijvingen (ook in CMS-overrides): SEO-titels tonen "vanaf € …" en volgen automatisch een prijswijziging.
- Calculator: nieuwe types AI, data en SEO; pakketgrenzen zoals hierboven; raming = prijs tot +20%.
- Offertebudgetten: < 250, 250–500, 500–1.000, 1.000–2.500, > 2.500, nog niet zeker.
- "Indicatief" overal vervangen door vaste prijzen excl. btw. Positionering: professioneel en betaalbaar.
- **Mobiel menu** (≤ 980 px): schuift van rechts in, met backdrop, uitklapbare categorieën (Websites & webshops / AI & automatisering / Data, dashboards & SEO), Home, Prijzen, Portfolio, Over ons (→ werkwijze#over), Blog, Contact, NL/EN/FR en de knop "Gratis offerte". Sluit bij een paginakeuze, met Escape of de backdrop; focus blijft in het menu; scroll is geblokkeerd. Het desktopmenu is ongewijzigd.
- Tests: Playwright (iPhone 13, iPad Mini, desktop 1366) op 7 pagina's in 3 talen, alles OK; alle interne links op 77 bestanden OK; geen oude bedragen of placeholders; calculator 14 gevallen OK; Lighthouse mobiel 100/100/100/100 op /, /prijzen/, /fr/, /en/services/website-development/.

## Update 15-12-2026 (2): portfolio, blog, domein
- Portfolio: 8 projecten (nieuw: Taxi Antwerpen Direct, Taxi Antwerp, Enamour Decoration, Zetlive) in NL/EN/FR; home toont er 4.
- Blog: 3 gepubliceerde NL-artikels in Neon (wat-kost-een-website, google-bedrijfsprofiel-aanmaken, waarom-levert-mijn-website-geen-klanten-op). Prijzen in de tekst via {placeholders}, die automatisch meeveranderen met Inhoud → Prijzen. Geen verzonnen cijfers.
- Domein digitaldirect.be gekocht bij Hostinger; in registrar-verificatie. PUBLIC_ORIGINS van het beheer bevat al https://digitaldirect.be en https://www.digitaldirect.be.
- 16-12-2026: domein actief (https OK, www → digitaldirect.be). SITE_URL op de static site en het beheer staat op https://digitaldirect.be; canonical, sitemap en hreflang wijzen naar het domein; bezoekers op onrender.com worden doorgestuurd. Google-verificatiebestand googlea695576bef8708a2.html staat in de root.
- Admin-wachtwoord gewijzigd op vraag van de eigenaar (Render-env ADMIN_PASSWORD).

## Nog te doen
1. Eigenaar: V2 bekijken en een echte test-aanvraag via /offerte/ sturen (de sandbox kan onrender.com niet bereiken).
2. Eigenaar: deploy hook kopiëren naar Beheer → Koppelingen (zonder hook werkt "Publiceren" niet).
3. Eigenaar: Google (GSC/GA4/serviceaccount) en Resend koppelen, bedrijfsgegevens invullen, prijzen nakijken.
4. Daarna in het beheer: SEO-audit en PageSpeed tegen de live site.
5. Pas na akkoord: oude weblity-site laten doorverwijzen.

## Wat de eigenaar zelf moet doen of aanleveren

- **Bedrijfsgegevens:** juridische naam, adres, KBO en btw. Invullen via Beheer → Instellingen; ze zijn nodig voor de privacyverklaring.
- **Prijzen:** de standaardprijzen zijn indicatieve voorstellen. Controleren via Inhoud → Prijzen.
- **Deploy Hook:** van de nieuwe Render-site kopiëren naar Instellingen → Koppelingen.
- **Google (gratis):** serviceaccount aanmaken, Search Console-property instellen, GA4 property-ID en meet-ID instellen.
- **Resend (gratis):** sleutel aanmaken en instellen.
- **Toestemming** van alle klanten in de portfolio (Prestige Taxi, Layali, Taxi Antwerpen Direct, Taxi Antwerp, Enamour) om ze in de portfolio te tonen.
- **Domein:** digitaldirect.be is actief. Search Console verifiëren en de sitemap https://digitaldirect.be/sitemap.xml indienen.
- Het `ADMIN_PASSWORD` staat in Render → weblity-beheer → Environment.

## Bekende beperkingen

- Bezoeken van headless browsers en bots worden bewust niet geteld.
- Search Console-data loopt ±2 dagen achter. De URL Inspection API laat 2.000 controles per dag toe; het resultaat wordt 24 uur gecachet.
- Het Google-rapport "Bruikbaarheid op mobiel" bestaat niet meer. Mobiel gebruik wordt gemeten via Lighthouse-audits (viewport, lettergrootte, tikdoelen).
- De gratis Render-service slaapt na 15 minuten zonder verkeer. Het eerste verzoek duurt dan ±50 s; de site toont intussen een "server wordt gewekt"-melding.

## SEO- en GEO-contentplan (17-12-2026)
- 5 blogs gepubliceerd (3 NL, 2 FR) en 10 blogconcepten (ids 9 tot 18) uit het contentplan klaargezet in Beheer → Blog, status *concept*.
  - Planning: 2 per week, telkens na goedkeuring door de eigenaar.
  - Plan-onderwerpen 01 en 06 zijn overgeslagen, omdat er al een artikel of pagina over bestaat. In de plaats kwamen onderwerpen 11 en 12.
- Links naar blogartikels die nog niet gepubliceerd zijn, worden bij de bouw gewone tekst. Er komen dus nooit dode links.
- Formulieren weigeren bekende tikfouten in e-maildomeinen (zoals @icloud.be) en domeinen met een *null MX*, en stellen een correct adres voor.
- Klanten krijgen een bevestigingsmail bij een offerte, audit of contactbericht (lib/mailsjabloon.js → aanvraagBevestiging).
- GEO:
  - Elke dienstpagina (NL/EN/FR) heeft een blok "In het kort" met de prijs, voor wie, het basispakket en het verloop. Het blok wordt automatisch gemaakt uit de prijzen en pakketten.
  - Nieuw beheerscherm "GEO-meting": een maandelijkse steekproef die bijhoudt of AI-zoekmachines DigitalDirect noemen.
  - Nieuw beheerscherm "Zoekwoorden": de 300 zoekwoordideeën uit het contentplan, elk met een doelpagina.

## Lokale-SEO-check (19-12-2026)
- Google-index: robots.txt laat alles toe behalve /admin/, sitemap met 111 URL's, geen noindex op publieke pagina's. Of Google ze echt heeft opgenomen, zie je alleen in Search Console (eigenaar).
- Schema: ProfessionalService, Service, Offer, FAQPage, BreadcrumbList en City/Country staan op home, dienst- en lokale pagina's.
- H1 = dienst + plaats: lokale pagina's hadden dit al ("Website laten maken in Antwerpen"). Dienstpagina's nu ook ("Website laten maken in België" / "in Belgium" / "en Belgique"); de oude slogan staat eronder als subkop.
- 1 dienst = 1 pagina: 9 diensten × 3 talen.
- Lokale inhoud: 38 stads-, sector- en themapagina's.
- Tap to call: blauwe belknop (tel:) zwevend boven de WhatsApp-knop op schermen tot 760px; klik wordt gemeten als "bellen".
- Fix: `.sectie` overschreef de zijmarge van `.wrap`, waardoor op gsm tekst tegen de schermrand stond (o.a. prijscalculator). Nu alleen padding-top.
- Google-bedrijfsprofiel: aangemaakt, verificatie nog bezig. Na verificatie de profiellink toevoegen aan `sameAs` in de schema.

## Reviewkaart-site (19-12-2026)
- Aparte site voor de Google-reviewkaart (NFC + QR): https://reviewkaart.onrender.com (Render static site `reviewkaart`, srv-dcjduos0916s73aepbt0, bouw `node reviewkaart-site/bouw.mjs`, publiceert `reviewkaart/`).
- One-page: uitleg, voordelen, voor wie, prijs, bestelformulier, FAQ. Schema: Product (met Offer zodra er een prijs is), FAQPage, Organization. Geen reviews of klantnamen (er zijn er nog geen).
- Bestellingen: POST naar het beheer `/api/leads` met soort `reviewkaart` (naam, zaak, e-mail, aantal 1–100, link Google-profiel, opmerking). Komt in /admin → Leads met badge "Reviewkaart"; eigenaar krijgt een mail, klant een bevestiging.
- Prijs: /admin → Prijzen → "Google-reviewkaart" (0 = prijs op aanvraag). De pagina haalt de prijs live op via `/api/publiek/reviewkaart`; Schema-prijs pas na een nieuwe bouw.
- Betalen: nog niet online (geen Stripe/Mollie). Eigenaar stuurt zelf prijs en betaalgegevens.
- CORS: reviewkaart.onrender.com staat vast in server.js toegelaten, naast PUBLIC_ORIGINS.

## Google Review NFC (20-12-2026)

- **Productpagina** `/google-nfc/` (ook `/en/google-nfc/` en `/fr/google-nfc/`). Bevat: hero, uitleg, animatie in 3 stappen, 4 pakketten (Starter €20, Business €50, Professional €80, Enterprise €150), een calculator die de goedkoopste combinatie uitrekent, 10 sectoren met plaatsingstips, bestelformulier, 10 FAQ's, cross-sell naar de websitepakketten en een disclaimer dat DigitalDirect onafhankelijk is van Google.
- **SEO**: eigen title/meta (aanpasbaar in Inhoud → Pagina's), canonical, hreflang, OG, schema voor Product + AggregateOffer + 4 Offers, FAQPage en BreadcrumbList, opgenomen in de sitemap. De pagina staat in het hoofdmenu, het mobiele menu, de footer en heeft een blok op de homepage. Het menu wordt nu al onder 1120px een hamburgermenu (was 980px), omdat het er anders niet meer op paste.
- **Bestellen**: `POST /api/nfc/bestelling`. De server controleert alles, rekent zelf de prijs uit (wat de browser stuurt wordt genegeerd) en heeft spambescherming: honingpot, minimale invultijd, 20 pogingen of 5 bestellingen per uur per IP-adres, controle van het e-maildomein en van de Google-link. Daarna volgt een melding en e-mail naar de eigenaar en een bevestigingsmail naar de klant (NL/EN/FR).
- **Nog geen online betaling.** De klant betaalt na bevestiging. Pas een betaalprovider toevoegen als de officiële bedrijfsgegevens in orde zijn.
- **Beheer → Google NFC**:
  - bestellingen met status Nieuw → Bevestigd → Betaald → Geprogrammeerd → Verzonden → Afgerond (of Geannuleerd);
  - Google-reviewlink, programmeerstatus, betaald- en verzenddatum, track & trace en notities per bestelling;
  - omzet, inkoopkost, winst en een grafiek per maand (alleen betaalde bestellingen);
  - voorraad: inkoop en correcties. Bij "geprogrammeerd" gaat de voorraad automatisch omlaag, bij annuleren weer omhoog;
  - instellingen: inkoopprijs per sticker, verzendkost, levertijd, productfoto en ALT-tekst.
- **Prijzen** van de pakketten staan in Inhoud → Prijzen (sleutels `nfc_1`, `nfc_3`, `nfc_5`, `nfc_10`).
- **Nieuwe tabellen**: `nfc_bestellingen` en `nfc_voorraad`. Ze worden automatisch aangemaakt bij het opstarten.
- **Formulieren algemeen**: een foutmelding verdwijnt nu al tijdens het typen. Vroeger verdween ze pas bij het verlaten van het veld; daardoor schoof de verzendknop weg en ging de klik verloren.
- **Nog in te vullen door de eigenaar**: inkoopprijs per sticker, beginvoorraad en eventueel levertijd en productfoto. Er is nog geen echte productfoto: de pagina toont een illustratie.

## Smart NFC-platform: dynamische stickers (20-12-2026)

Elke sticker heeft nu een **vaste, unieke link** (`https://digitaldirect.be/nfc/DD001`). Waar die naartoe stuurt, kan achteraf veranderen zonder de sticker opnieuw te programmeren.

- **Routes**
  - `/google-nfc/`: productpagina (bestaand).
  - `/nfc/activate/`: activeren (ook `/en/…` en `/fr/…`).
  - `/nfc/DD001`: de stickerlink.
  - `/nfc/dashboard/`: klantendashboard.
  - `/admin/nfc/` → Beheer → **NFC-stickers**.
  - Backend:
    - `/api/nfc/*`
    - `/nfc/r/:id`: echte 302, als alternatief.
    - `/api/nfc/qr/:id.svg|png`
    - `/api/beheer/nfc-tags*`
    - `/api/stripe/webhook`
- **Doorsturen**
  - Elke stickerpagina is een kleine statische pagina met de bestemming al ingebakken: snel, en werkt ook als de gratis server slaapt.
  - Is de API wakker, dan controleert de pagina de link (max. 1,2 s). Daardoor werkt een gewijzigde link meteen.
  - Is de server koud, dan gebruikt de pagina de ingebakken link. Die is pas na een nieuwe build bijgewerkt (automatisch als de Deploy Hook ingesteld is).
  - Stickers zonder eigen pagina (net aangemaakt) gaan via de 404-pagina naar `/nfc/?id=…` en vragen de status live op.
  - Niet-geactiveerd: nette melding met een knop "activeren". Geblokkeerd of gedeactiveerd: neutrale melding.
- **Openingen**
  - Anoniem: alleen sticker, tijdstip en bron (nfc/qr).
  - Geen IP, geen cookies, geen toestel.
  - Bots en linkvoorbeelden (WhatsApp, curl …) tellen niet mee.
  - Dashboard en beheer zeggen er duidelijk bij: openingen ≠ reviews.
- **Activatie**
  - Sticker-ID plus geheime eenmalige code van 12 tekens (60 bits, gehasht met scrypt).
  - Een ID alleen is nooit genoeg.
  - Na 10 foute codes wordt de sticker vergrendeld, en er geldt een rate limit per IP.
  - Een onbekende sticker en een foute code geven dezelfde melding.
  - Alleen gevalideerde Google-links (https, Google-domeinen, g.page, goo.gl), zodat de stickers niet als open redirect te misbruiken zijn.
- **Klantaccounts**
  - E-mail plus wachtwoord (scrypt), sessietoken van 30 dagen (alleen de hash staat in de DB) via de Authorization-header, dus geen CSRF.
  - Wachtwoord vergeten via een maillink van 1 uur.
  - Eigenaarscontrole: andermans sticker geeft 404.
  - Dashboard: naam en vestiging per sticker, link wijzigen en testen, QR (SVG/PNG, dezelfde vaste link), link kopiëren, grafiek per dag/week/maand met tabelweergave, en meerdere stickers per account.
- **Beheer → NFC-stickers**
  - KPI's: voorraad, verkocht/geactiveerd, omzet en brutowinst (verkoop − inkoop per sticker), openingen; plus een grafiek over 30 dagen.
  - Aanmaken per 1/10/50/100/1000. De codes verschijnen één keer en worden meteen als CSV gedownload.
  - Zoeken en filteren; link kopiëren; QR; CSV-export (zonder codes).
  - Per sticker: status (Op voorraad → Verkocht → Geactiveerd → Geblokkeerd/Gedeactiveerd), eigenaar, link, prijzen, bestelling, nieuwe code, ontkoppelen.
  - Klantaccounts (de)activeren.
- **Stripe**: Checkout plus webhook, standaard uit.
  - Zodra `STRIPE_SECRET_KEY` (sk_test_…) en `STRIPE_WEBHOOK_SECRET` ingesteld zijn (Instellingen → Koppelingen of Render), gaat de klant na het bestelformulier naar Stripe.
  - Een bestelling wordt pas "betaald" na een webhook met geldige handtekening (≤ 5 min oud) en als sessie, bedrag en munt kloppen met de database. Dit verloopt idempotent.
  - De klant krijgt pas dan de bevestigingsmail "betaling ontvangen".
  - Live-sleutels worden geweigerd tot `NFC_STRIPE_LIVE=1` in Render staat.
  - Zonder sleutels blijft alles werken zoals voorheen (betaling via overschrijving).
- **Nieuwe tabellen**: `nfc_klanten`, `nfc_sessies`, `nfc_tags`, `nfc_activatiecodes` (gehasht), `nfc_scans`, `nfc_bestelregels`. Er is ook een extra kolom `stripe_sessie` en `betaling` in `nfc_bestellingen`. Alles wordt automatisch aangemaakt.
- **Getest (lokaal, Postgres en browser)**:
  - Activatie: fout, juist, dubbel, ingelogd, bestaand e-mailadres met fout wachtwoord.
  - Redirects: actief, QR, niet-geactiveerd, geblokkeerd, onbekend, kleine letters via 404.
  - Openingen tellen; QR SVG/PNG.
  - Dashboard: login, fout wachtwoord, logout, vergeten, bewerken, slechte link geweigerd, 404 op andermans sticker, statistieken dag/week/maand.
  - Beheer: aanmaken plus CSV, blokkeren en terug activeren, 401 zonder login.
  - Stripe-webhook: foute handtekening, te oud, fout bedrag, foute sessie, geldig, herhaling.
  - Geen horizontaal scrollen op mobiel.
- **Niet getest**: een echte Stripe-betaling. Daarvoor is een Stripe-account nodig, en api.stripe.com is niet bereikbaar vanaf de testomgeving.
- **Beperking**: het gratis Render-plan slaapt na 15 min. Actieve stickers sturen toch meteen door (ingebakken link). Alleen nieuw geactiveerde stickers en het dashboard kunnen tot ~1 min wachten bij de eerste opening. Oplossing zonder kosten: een gratis externe pinger. Met kosten: het Starter-plan ($7/maand), alleen met toestemming.

## Reviewkaart → Google NFC (20-12-2026)

- `reviewkaart.onrender.com` stuurt nu door naar `https://digitaldirect.be/google-nfc/`. Dat geldt voor elke pagina, en de query blijft behouden (bv. UTM-tags).
- Hoe: de reviewkaart-build maakt nu alleen doorstuurpagina's (meta refresh + JavaScript + canonical).
- De oude site is niet verwijderd. Met `REVIEWKAART_SITE=1` in Render → reviewkaart → Environment wordt ze weer gebouwd.
- Een echte 301 is mogelijk in Render → reviewkaart → Redirects/Rewrites: bron `/*`, bestemming `https://digitaldirect.be/google-nfc/`, actie Redirect.

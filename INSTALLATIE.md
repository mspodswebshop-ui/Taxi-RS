# DigitalDirect V2 — installatie- en beheerhandleiding

Alles in deze handleiding gebruikt **gratis** plannen: Render Free, Neon Free, Resend Free en de Google API's. Een eigen domeinnaam is het enige wat geld kost, en dat koop je zelf bij een registrar naar keuze.

---

## 1. Hoe het in elkaar zit

```
Bezoeker ──► digitaldirect (statische site op Render)
                │  formulieren, boekingen, bezoekersteller
                ▼
            weblity-beheer (Node-server op Render) ──► Neon Postgres (alle gegevens)
                │  /admin = beheer (login)            ▲
                │                                     │
                └─ Publiceren ─► Render Deploy Hook ──┘  (de site wordt opnieuw gebouwd
                                                          met de inhoud uit de database)
```

- **De website** bestaat uit statische HTML-pagina's. Die zijn snel en veilig: er draait geen code op de webserver.
  - De generator staat in `digitaldirect-site/bouw.mjs`.
  - Bij elke build haalt die de gepubliceerde inhoud op uit het beheer: titels, blog, prijzen, ALT-teksten, redirects en reviews.
- **Het beheer** (`weblity-beheer/`) is de backend. Het regelt formulieren, CRM, SEO-dashboard, CMS en de Google-koppelingen. Het beheerscherm staat op `https://<beheer-adres>/admin/`.
- **Alle gegevens** staan in Neon Postgres en niet op de server. Een herstart of nieuwe deploy van Render wist dus niets.
- **De oude site** (`weblity/`) blijft online tot jij beslist over te schakelen (zie stap 9).

---

## 2. De nieuwe site op Render zetten (gratis static site)

1. Ga naar Render → **New → Static Site** en kies de repository **Taxi-RS**, branch `claude/trusting-allen-2mhmul`.
2. Vul de velden in:

   | Veld | Waarde |
   |---|---|
   | Name | `digitaldirect` |
   | Build Command | `node digitaldirect-site/bouw.mjs` |
   | Publish Directory | `digitaldirect` |

3. Voeg de environment variables toe:

   | Naam | Waarde |
   |---|---|
   | `CMS_URL` | `https://weblity-beheer.onrender.com` |
   | `API_URL` | `https://weblity-beheer.onrender.com` |
   | `SITE_URL` | het adres van deze site, bv. `https://digitaldirect.onrender.com` (later je eigen domein) |
   | `NODE_VERSION` | `20` |

4. Na de eerste deploy: open **Settings → Deploy Hook** en kopieer de URL. Je plakt die in stap 4.
5. Aanbevolen: open **Settings → Headers** en voeg twee regels toe:

   | Path | Header | Waarde |
   |---|---|---|
   | `/assets/*` | `Cache-Control` | `public, max-age=604800` |
   | `/img/*` | `Cache-Control` | `public, max-age=2592000` |

> De build vraagt de inhoud op bij het beheer. Slaapt de gratis beheerserver, dan wacht de build tot die wakker is: maximaal 3 minuten. Lukt het niet, dan **stopt de build en blijft de vorige versie online**. Er kan dus nooit een lege site verschijnen.

## 3. Het beheer (bestaande Render-service `weblity-beheer`)

Open Render → `weblity-beheer` → **Environment** en controleer deze variabelen:

| Variabele | Waarde |
|---|---|
| `DATABASE_URL` | de verbindingsregel van Neon (staat er al) |
| `ADMIN_PASSWORD` | je wachtwoord voor `/admin` (staat er al; wijzig het hier gerust) |
| `SESSION_SECRET` | een lange willekeurige tekst (staat er al). **Niet meer wijzigen**: de API-sleutels in het beheer worden hiermee versleuteld. |
| `PUBLIC_ORIGINS` | alle websites die formulieren mogen versturen, gescheiden door komma's, bv. `https://digitaldirect.onrender.com,https://weblity.onrender.com`. Voeg later je eigen domein toe. |
| `SITE_URL` | het adres van de **nieuwe** site, bv. `https://digitaldirect.onrender.com` |
| `NODE_ENV` | `production` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | voor pushmeldingen (staan er al) |

Alle andere sleutels stel je in via het beheer, zie stap 4. Een overzicht van alle variabelen staat in `weblity-beheer/.env.example`.

## 4. Koppelingen instellen in het beheer

Open **/admin → Instellingen → Koppelingen**. Elke waarde wordt **versleuteld** in de database bewaard. Na het opslaan toont het beheer de waarde nooit meer volledig.

| Koppeling | Waarvoor | Hoe |
|---|---|---|
| Render Deploy Hook | de knop **Publiceren** | plak de URL uit stap 2.4 |
| Resend API-sleutel + afzender + ontvanger | e-mail bij elke nieuwe aanvraag | stap 6 |
| Google-serviceaccount, Search Console-property, GA4 property-ID | echte SEO- en bezoekerscijfers | stap 5 |
| PageSpeed API-sleutel | optioneel: hogere limiet voor snelheidsmetingen | Google Cloud → PageSpeed Insights API → API-sleutel |

Na het instellen klik je op **Test Google-koppeling** en **Stuur testmail**.

## 5. Google Search Console en Google Analytics 4 (gratis)

### 5a. Search Console: je site laten indexeren

1. Ga naar <https://search.google.com/search-console> en kies **Property toevoegen**.
   - Heb je een eigen domein? Kies **Domein** en verifieer via een DNS-record bij je registrar.
   - Anders kies je **URL-voorvoegsel** met `https://digitaldirect.be/` en de verificatiemethode **HTML-tag**.
2. Kopieer de hele `<meta name="google-site-verification" …>`-tag.
3. Plak die in **/admin → Instellingen → Google-instellingen → Search Console-verificatiecode**.
4. Klik **Inhoud → Publiceren**, wacht 2 minuten en klik in Search Console op **Verifiëren**.
5. Ga in Search Console naar **Sitemaps** en dien `sitemap.xml` in.

### 5b. GA4: bezoekers meten, alleen na cookietoestemming

1. Ga naar <https://analytics.google.com> → **Beheer → Property maken**, en daarna **Gegevensstreams → Web**.
2. Kopieer de **meet-ID** (`G-XXXXXXXXXX`) en vul die in bij **/admin → Instellingen → Google-instellingen**. Klik daarna op Publiceren.
3. Vanaf dan verschijnt de cookiebanner. GA4 laadt pas als de bezoeker op "Statistieken toestaan" klikt (GDPR). Zonder meet-ID is er geen banner en geen GA4. Je eigen cookieloze teller werkt altijd.

### 5c. Serviceaccount: zo leest het beheer echte cijfers uit Google

1. Ga naar <https://console.cloud.google.com> en maak een nieuw project aan, bv. "digitaldirect".
2. Open **API's en services → Bibliotheek** en schakel deze API's in:
   - **Google Search Console API**
   - **Google Analytics Data API**
   - optioneel: **PageSpeed Insights API**
3. Open **IAM en beheer → Serviceaccounts → Serviceaccount maken**. Rollen zijn niet nodig.
4. Kies **Sleutels → Sleutel toevoegen → JSON**. Er wordt een bestand gedownload.
5. Ga in het beheer naar **Koppelingen → Google-serviceaccount → Instellen** en kies dat .json-bestand.
6. Kopieer het e-mailadres van de serviceaccount (`…@….iam.gserviceaccount.com`) en geef het toegang:
   - **Search Console** → Instellingen → Gebruikers en rechten → Gebruiker toevoegen → rol **Beperkt**.
   - **GA4** → Beheer → Property-toegangsbeheer → **+** → rol **Kijker**.
7. Vul in het beheer nog twee koppelingen in:
   - **Search Console-property**: precies zoals in Search Console, bv. `sc-domain:digitaldirect.be` of `https://digitaldirect.be/`.
   - **GA4 property-ID**: het nummer onder Beheer → Property-instellingen (dus niet de G-code).
8. Klik **Test Google-koppeling**.

## 6. E-mailmeldingen via Resend (gratis tot 3.000 mails per maand)

1. Maak een account op <https://resend.com> en kies **API Keys → Create API Key** (permissie "Sending access").
2. Vul in het beheer de drie koppelingen in:

   | Koppeling | Waarde |
   |---|---|
   | Resend API-sleutel | `re_…` |
   | Afzender | zonder eigen domein: `onboarding@resend.dev` (Resend stuurt dan alleen naar het adres van je Resend-account). Met eigen domein: verifieer het in Resend → Domains, daarna bv. `DigitalDirect <meldingen@digitaldirect.be>`. |
   | Ontvanger | je eigen e-mailadres |

3. Klik **Stuur testmail**.

## 7. Eigen .be-domein koppelen (betaald, alleen als jij het koopt)

1. Koop het domein, bv. `digitaldirect.be`, bij een registrar naar keuze.
2. Ga in Render → `digitaldirect` → **Settings → Custom Domains** en voeg `digitaldirect.be` en `www.digitaldirect.be` toe. Render toont welke DNS-records je bij je registrar moet zetten; HTTPS komt er automatisch bij.
3. Wijzig daarna:
   - in de **site** de variabele `SITE_URL` naar `https://digitaldirect.be`;
   - in het **beheer**: `SITE_URL` naar hetzelfde adres en `https://digitaldirect.be` toevoegen aan `PUBLIC_ORIGINS`.
4. Klik **Publiceren**. Canonical-links, sitemap en hreflang wijzen nu allemaal naar het nieuwe domein. Wie de site nog via onrender.com opent, wordt automatisch doorgestuurd.
5. Voeg in Search Console een **Domein-property** toe voor `digitaldirect.be`. Gebruik **Adreswijziging** als je van een andere geverifieerde site komt.

## 8. Permanente (301-)redirects

- **Binnen de site:** gebruik **/admin → Inhoud → Redirects**. Dat maakt doorverwijspagina's met een canonical, die Google als permanent behandelt. Een redirect kan nooit een bestaande pagina overschrijven.
- **Echte HTTP 301:** stel die in via Render → de site → **Redirects/Rewrites** (Source `/oud/*`, Destination `https://digitaldirect.be/nieuw/`, Action **Redirect**). Gebruik dit bij een domeinwissel.

## 9. Overschakelen van de oude naar de nieuwe site

Doe dit **pas als je V2 goedgekeurd hebt**.

1. Ga in Render naar de oude static site `weblity` → **Redirects/Rewrites** en voeg toe: `/*` → `https://<nieuwe-site>/:splat`, Action **Redirect (301)**. Specifieke oude pagina's kun je eerst naar hun nieuwe tegenhanger laten wijzen. De oude formulieren blijven werken: hun aanvragen komen ook in het nieuwe CRM.
2. Ga in Search Console bij de oude property naar **Instellingen → Adreswijziging**.

---

## 10. Het beheer gebruiken

| Onderdeel | Wat je er doet |
|---|---|
| **Overzicht** | Je maanddoel (standaard 5 nieuwe klanten), aanvragen, omzet en conversie. De **projectie** is een lineaire inschatting en geen echte data; daarom staat ze apart gemarkeerd. Filters: 7, 30 of 90 dagen of 12 maanden. |
| **Leads & CRM** | Elke aanvraag van de site komt hier binnen: offerte, gratis audit, contact of geboekt gesprek. Je krijgt een pushmelding en, als Resend is ingesteld, een e-mail. Open een lead en zet de status: Nieuw → Gecontacteerd → Offerte verstuurd → Aanvaard → Afgerond (of Verloren). **Aanvaard** telt als nieuwe klant in je maanddoel. Vul het offertebedrag en een opvolgdatum in, schrijf notities en registreer betalingen: die vormen de omzet in het rapport. |
| **SEO-dashboard** | Zie de tabel hieronder. |
| **Inhoud & SEO-CMS** | Pagina's (titel, beschrijving, focus-zoekwoord, extra interne links, Google-voorbeeld), Blog, Landingspagina's (minstens 300 woorden unieke inhoud), ALT-teksten, Redirects, Prijzen en Reviews (alleen echte, met toestemming). Klik daarna op **Publiceren**: na 1 à 3 minuten staat alles online. |
| **Gesprekken** | Geboekte kennismakingsgesprekken. |
| **Instellingen** | Maanddoel, pushmeldingen, koppelingen, Google-instellingen en **bedrijfsgegevens** (juridische naam, adres, KBO en btw: wettelijk verplicht, vul ze in en publiceer). |

**Het SEO-dashboard:**

- **Interne SEO-score:** onze eigen technische controle van alle pagina's. Dit is **geen Google-cijfer**. Klik "Nieuwe audit" na elke grote wijziging; de score wordt bewaard zodat je de vooruitgang ziet.
- **Search Console:** klikken, vertoningen, CTR, gemiddelde positie, topzoekwoorden en toppagina's. "Controleer nu" kijkt per pagina of Google ze geïndexeerd heeft.
- **GA4:** bezoekers, bronnen, pagina's en acties zoals formulieren en WhatsApp-kliks.
- **Snelheid en Core Web Vitals:** meting via PageSpeed per pagina.
- **Problemen en aanbevelingen:** kapotte links, ontbrekende beschrijvingen en ALT-teksten.
- **Gevolgde zoekwoorden** en de **stappen buiten de site** (Bedrijfsprofiel, reviews …).

Zolang een koppeling ontbreekt, staat er "niet gekoppeld". Er worden nooit cijfers verzonnen.

**Tip om aan 5 klanten per maand te raken:** volg elke lead binnen 24 uur op (zet een opvolgdatum) en vraag elke tevreden klant om een Google-review. Publiceer elke maand een paar blogartikels rond je lokale zoekwoorden, bv. "website laten maken Antwerpen".

## 11. Beveiliging in het kort

- Login met wachtwoord. Na 8 foute pogingen volgt een slot van 15 minuten. De sessiecookie is HttpOnly, Secure en SameSite.
- Elke wijziging moet van het beheer zelf komen (controle op de Origin-header tegen CSRF).
- Strikte Content-Security-Policy; het beheer wordt niet geïndexeerd.
- Formulieren hebben serverside validatie, een honeypot, een tijdval, een linkspamfilter en een limiet per IP.
- API-sleutels staan alleen versleuteld in de database of in de Render-environment, nooit in de frontend of in git.

## 12. Lokaal testen (voor ontwikkelaars)

```bash
cd weblity-beheer
npm install
```

```bash
DATABASE_URL=postgres://... ADMIN_PASSWORD=test SESSION_SECRET=lang-geheim SITE_URL=http://localhost:8780 PUBLIC_ORIGINS=http://localhost:8780 PORT=4300 node server.js
```

Start in een tweede terminal de site:

```bash
CMS_URL=http://localhost:4300 API_URL=http://localhost:4300 SITE_URL=http://localhost:8780 node digitaldirect-site/bouw.mjs
```

```bash
cd digitaldirect && python3 -m http.server 8780
```

Het databaseschema staat in `weblity-beheer/lib/db.js` en wordt bij het opstarten automatisch aangemaakt of bijgewerkt.

## 13. Dynamische NFC-stickers en Stripe (optioneel)

1. **Stickers aanmaken**:
   1. Beheer → NFC-stickers → kies een aantal → Aanmaken.
   2. Er wordt meteen een CSV met `id;activatiecode;link;qr` gedownload. Bewaar die veilig: de codes zijn later niet meer te zien.
2. **Stickers programmeren** (één keer, met een gratis app zoals NFC Tools): schrijf per sticker een URL-record met de link uit de CSV, bv. `https://digitaldirect.be/nfc/DD001`. Stop het kaartje met ID en activatiecode bij de sticker.
3. **De klant activeert** op `digitaldirect.be/nfc/activate/` en beheert alles in `digitaldirect.be/nfc/dashboard/`.
4. **Snellere bijwerking van de stickerpagina's**: stel bij Instellingen → Koppelingen de *Render Deploy Hook van de website* in. Na een activatie of linkwijziging bouwt de site zich dan na ± 1 minuut opnieuw op.
5. **Stripe** (pas wanneer het bedrijf officieel in orde is; laat een ouder het account op naam van het bedrijf aanmaken):
   1. stripe.com → account → zet **Test mode** aan.
   2. Developers → API keys → kopieer de *Secret key* (`sk_test_…`) → Beheer → Instellingen → Koppelingen → *Stripe geheime sleutel*.
   3. Developers → Webhooks → *Add endpoint*: `https://weblity-beheer.onrender.com/api/stripe/webhook`, events `checkout.session.completed` en `checkout.session.async_payment_succeeded` → kopieer het *Signing secret* (`whsec_…`) → Koppelingen → *Stripe webhook-geheim*.
   4. Test een bestelling met testkaart `4242 4242 4242 4242`. In Beheer → Google NFC moet de bestelling op "Betaald" komen.
   5. Pas daarna live: zet `NFC_STRIPE_LIVE=1` in Render → weblity-beheer → Environment en vervang de sleutels door de live-versies. Bespreek eerst met je boekhouder of de prijzen incl. of excl. btw zijn.

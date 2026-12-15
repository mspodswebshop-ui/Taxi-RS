# DigitalDirect — beheer & backend

Deze map is de server achter de DigitalDirect-website (`digitaldirect-site/`) én
achter de oude site (`weblity/`, blijft werken tot de overschakeling).

- **`/admin/`** — het beveiligde beheer: Overzicht (maanddoel 5 klanten, grafieken),
  Leads & CRM, SEO-dashboard (Search Console, GA4, PageSpeed — alleen echte data),
  Inhoud & SEO-CMS (pagina's, blog, landings, ALT, redirects, prijzen, reviews,
  Publiceren), Gesprekken en Instellingen (koppelingen, versleuteld bewaard).
- **Publieke API** — formulieren (`POST /api/leads`), boekingen, cookieloze
  bezoekersteller en `GET /api/publiek/cms` (inhoud voor de site-build).
- **Database** — Neon Postgres; schema en migraties in `lib/db.js` (automatisch
  bij het opstarten). Niets wordt op de server zelf bewaard.

| Bestand | Rol |
|---|---|
| `server.js` | Express-app, sessies, CSP, boekingen, bezoekers, push |
| `lib/db.js` | tabellen en migraties |
| `lib/v2.js` | leads/CRM, rapport, CMS, publiceren, SEO-routes, koppelingen |
| `lib/config.js` | configureerbare API-sleutels (AES-256-GCM in de DB, of env) |
| `lib/google.js` | Search Console, GA4, URL-inspectie, PageSpeed |
| `lib/audit.js` | interne technische SEO-audit van de live site |
| `lib/mail.js` | e-mailmeldingen via Resend |
| `admin/` | beheer-frontend (geen frameworks, strikte CSP) |

Installatie, alle omgevingsvariabelen en de Google/Resend/domein-stappen staan in
[`../INSTALLATIE.md`](../INSTALLATIE.md). Voorbeeldwaarden: [`.env.example`](.env.example).

// DigitalDirect — database (Postgres) en het volledige schema.
// Tabellen worden bij het opstarten aangemaakt of bijgewerkt (idempotent).
import pg from 'pg';

pg.types.setTypeParser(1082, v => v); // DATE als tekst "2026-11-20"
pg.types.setTypeParser(20, v => Number(v)); // BIGINT (count, id) als getal

export function maakDb(url) {
  const db = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 30_000 });
  db.on('error', err => console.error('Databasefout:', err.message));
  return db;
}

export async function maakTabellen(db) {
  const q = s => db.query(s);
  // ---------- Bestaande tabellen (v1) ----------
  await q(`CREATE TABLE IF NOT EXISTS boekingen (
    id BIGSERIAL PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), dienst TEXT NOT NULL, datum DATE NOT NULL, tijd TEXT NOT NULL,
    naam TEXT NOT NULL, telefoon TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', bericht TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'nieuw')`);
  await q(`CREATE UNIQUE INDEX IF NOT EXISTS boekingen_uur ON boekingen (datum, tijd) WHERE status <> 'geannuleerd'`);
  await q(`CREATE TABLE IF NOT EXISTS push_abonnementen (endpoint TEXT PRIMARY KEY, sleutels JSONB NOT NULL, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS bezoeken (
    id BIGSERIAL PRIMARY KEY, tijd TIMESTAMPTZ NOT NULL DEFAULT now(), dag DATE NOT NULL, pad TEXT NOT NULL,
    bron TEXT NOT NULL DEFAULT '', apparaat TEXT NOT NULL DEFAULT '', bezoeker TEXT NOT NULL)`);
  await q('CREATE INDEX IF NOT EXISTS bezoeken_dag ON bezoeken (dag)');
  await q(`CREATE TABLE IF NOT EXISTS inkomsten (
    id BIGSERIAL PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), datum DATE NOT NULL, omschrijving TEXT NOT NULL,
    bedrag_cent INTEGER NOT NULL CHECK (bedrag_cent > 0), boeking_id BIGINT REFERENCES boekingen (id) ON DELETE SET NULL)`);
  await q('CREATE INDEX IF NOT EXISTS inkomsten_datum ON inkomsten (datum)');
  await q(`CREATE TABLE IF NOT EXISTS aanvragen (
    id BIGSERIAL PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), naam TEXT NOT NULL, email TEXT NOT NULL, bedrijf TEXT NOT NULL,
    land TEXT NOT NULL, dienst TEXT NOT NULL, budget TEXT NOT NULL, beschrijving TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'nieuw')`);
  await q("ALTER TABLE boekingen ADD COLUMN IF NOT EXISTS taal TEXT NOT NULL DEFAULT 'en'");
  await q("ALTER TABLE aanvragen ADD COLUMN IF NOT EXISTS taal TEXT NOT NULL DEFAULT 'en'");
  await q(`CREATE TABLE IF NOT EXISTS seo_woorden (id BIGSERIAL PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), woord TEXT NOT NULL UNIQUE,
    positie INTEGER, vorige INTEGER, beste INTEGER, gemeten DATE)`);
  await q(`CREATE TABLE IF NOT EXISTS seo_checklist (sleutel TEXT PRIMARY KEY, klaar BOOLEAN NOT NULL DEFAULT false, datum DATE)`);
  await q(`CREATE TABLE IF NOT EXISTS seo_reviews (dag DATE PRIMARY KEY, aantal INTEGER NOT NULL CHECK (aantal >= 0),
    score NUMERIC(2,1) CHECK (score IS NULL OR (score >= 1 AND score <= 5)))`);

  // ---------- CRM (v2) ----------
  await q(`CREATE TABLE IF NOT EXISTS leads (
    id BIGSERIAL PRIMARY KEY,
    aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(),
    bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now(),
    soort TEXT NOT NULL DEFAULT 'offerte',          -- offerte | audit | contact | gesprek | handmatig
    status TEXT NOT NULL DEFAULT 'nieuw',           -- nieuw | gecontacteerd | offerte | aanvaard | afgerond | verloren
    naam TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', telefoon TEXT NOT NULL DEFAULT '', bedrijf TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '', dienst TEXT NOT NULL DEFAULT '', budget TEXT NOT NULL DEFAULT '', tijdlijn TEXT NOT NULL DEFAULT '',
    bericht TEXT NOT NULL DEFAULT '', taal TEXT NOT NULL DEFAULT 'nl', pagina TEXT NOT NULL DEFAULT '',
    bron TEXT NOT NULL DEFAULT '', medium TEXT NOT NULL DEFAULT '', campagne TEXT NOT NULL DEFAULT '', landing TEXT NOT NULL DEFAULT '',
    raming TEXT NOT NULL DEFAULT '',
    offerte_cent INTEGER CHECK (offerte_cent IS NULL OR offerte_cent >= 0),
    opvolgen DATE,
    gewonnen_op DATE,
    afgerond_op DATE,
    verloren_reden TEXT NOT NULL DEFAULT '',
    boeking_id BIGINT REFERENCES boekingen (id) ON DELETE SET NULL,
    oud_aanvraag_id BIGINT UNIQUE)`);
  await q('CREATE INDEX IF NOT EXISTS leads_status ON leads (status)');
  await q('CREATE INDEX IF NOT EXISTS leads_aangemaakt ON leads (aangemaakt)');
  await q(`CREATE TABLE IF NOT EXISTS lead_notities (
    id BIGSERIAL PRIMARY KEY, lead_id BIGINT NOT NULL REFERENCES leads (id) ON DELETE CASCADE, tijd TIMESTAMPTZ NOT NULL DEFAULT now(), tekst TEXT NOT NULL)`);
  await q('ALTER TABLE inkomsten ADD COLUMN IF NOT EXISTS lead_id BIGINT REFERENCES leads (id) ON DELETE SET NULL');
  // Oude projectaanvragen eenmalig overzetten naar het CRM.
  await q(`INSERT INTO leads (aangemaakt, bijgewerkt, soort, status, naam, email, bedrijf, dienst, budget, bericht, taal, oud_aanvraag_id)
    SELECT a.aangemaakt, a.aangemaakt, 'offerte',
           CASE a.status WHEN 'beantwoord' THEN 'gecontacteerd' WHEN 'gearchiveerd' THEN 'verloren' ELSE 'nieuw' END,
           a.naam, a.email, a.bedrijf, a.dienst, a.budget, a.beschrijving || CASE WHEN a.land <> '' THEN E'\n\nLand: ' || a.land ELSE '' END, a.taal, a.id
      FROM aanvragen a ON CONFLICT (oud_aanvraag_id) DO NOTHING`);

  // ---------- Instellingen & CMS ----------
  await q(`CREATE TABLE IF NOT EXISTS instellingen (sleutel TEXT PRIMARY KEY, waarde JSONB NOT NULL, bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS cms_paginas (pad TEXT PRIMARY KEY, titel TEXT NOT NULL DEFAULT '', beschrijving TEXT NOT NULL DEFAULT '',
    focus TEXT NOT NULL DEFAULT '', links JSONB NOT NULL DEFAULT '[]', bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS cms_alts (sleutel TEXT PRIMARY KEY, alt TEXT NOT NULL, bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS blog (
    id BIGSERIAL PRIMARY KEY, taal TEXT NOT NULL, slug TEXT NOT NULL, titel TEXT NOT NULL, seo_titel TEXT NOT NULL DEFAULT '',
    beschrijving TEXT NOT NULL DEFAULT '', inhoud TEXT NOT NULL DEFAULT '', afbeelding TEXT NOT NULL DEFAULT '', afbeelding_alt TEXT NOT NULL DEFAULT '',
    focus TEXT NOT NULL DEFAULT '', groep TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'concept',
    gepubliceerd_op TIMESTAMPTZ, bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (taal, slug))`);
  await q(`CREATE TABLE IF NOT EXISTS landings (
    id BIGSERIAL PRIMARY KEY, taal TEXT NOT NULL, slug TEXT NOT NULL, titel TEXT NOT NULL, beschrijving TEXT NOT NULL DEFAULT '',
    h1 TEXT NOT NULL DEFAULT '', intro TEXT NOT NULL DEFAULT '', inhoud TEXT NOT NULL DEFAULT '', dienst TEXT NOT NULL DEFAULT '',
    focus TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'concept', bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (taal, slug))`);
  await q(`CREATE TABLE IF NOT EXISTS redirects (id BIGSERIAL PRIMARY KEY, van TEXT NOT NULL UNIQUE, naar TEXT NOT NULL, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS reviews (
    id BIGSERIAL PRIMARY KEY, naam TEXT NOT NULL, bedrijf TEXT NOT NULL DEFAULT '', tekst TEXT NOT NULL, taal TEXT NOT NULL DEFAULT '',
    toestemming BOOLEAN NOT NULL DEFAULT false, zichtbaar BOOLEAN NOT NULL DEFAULT false, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS publicaties (id BIGSERIAL PRIMARY KEY, tijd TIMESTAMPTZ NOT NULL DEFAULT now(), ok BOOLEAN NOT NULL, bericht TEXT NOT NULL DEFAULT '')`);

  // ---------- SEO-geschiedenis & cache van Google ----------
  await q(`CREATE TABLE IF NOT EXISTS seo_scans (id BIGSERIAL PRIMARY KEY, tijd TIMESTAMPTZ NOT NULL DEFAULT now(), score INTEGER NOT NULL,
    paginas INTEGER NOT NULL, kapotte_links INTEGER NOT NULL DEFAULT 0, zonder_beschrijving INTEGER NOT NULL DEFAULT 0, zonder_alt INTEGER NOT NULL DEFAULT 0)`);
  await q(`CREATE TABLE IF NOT EXISTS google_cache (sleutel TEXT PRIMARY KEY, data JSONB NOT NULL, tijd TIMESTAMPTZ NOT NULL DEFAULT now())`);

  // ---------- GEO-meting: wordt DigitalDirect genoemd door AI-zoekmachines? (handmatige steekproef)
  await q(`CREATE TABLE IF NOT EXISTS geo_metingen (id BIGSERIAL PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), datum DATE NOT NULL,
    platform TEXT NOT NULL, vraag TEXT NOT NULL, genoemd BOOLEAN NOT NULL, bron TEXT NOT NULL DEFAULT '', notitie TEXT NOT NULL DEFAULT '')`);
  // ---------- Zoekwoordenplan (ideeën uit het contentplan, gekoppeld aan pagina's) ----------
  await q(`CREATE TABLE IF NOT EXISTS zoekwoord_plan (id BIGSERIAL PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(),
    woord TEXT NOT NULL, taal TEXT NOT NULL DEFAULT 'nl', cluster TEXT NOT NULL DEFAULT '', doel TEXT NOT NULL DEFAULT '',
    prioriteit SMALLINT NOT NULL DEFAULT 2 CHECK (prioriteit BETWEEN 1 AND 3), status TEXT NOT NULL DEFAULT 'idee',
    notitie TEXT NOT NULL DEFAULT '', bron TEXT NOT NULL DEFAULT '', bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (taal, woord))`);
  // ---------- Google Review NFC: bestellingen en voorraad ----------
  await q(`CREATE TABLE IF NOT EXISTS nfc_bestellingen (id BIGSERIAL PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now(),
    status TEXT NOT NULL DEFAULT 'nieuw', bedrijf TEXT NOT NULL, naam TEXT NOT NULL, email TEXT NOT NULL, telefoon TEXT NOT NULL DEFAULT '',
    google_link TEXT NOT NULL DEFAULT '', aantal INTEGER NOT NULL CHECK (aantal > 0), pakketten JSONB NOT NULL DEFAULT '{}',
    bedrag_cent INTEGER NOT NULL DEFAULT 0, inkoop_cent INTEGER NOT NULL DEFAULT 0, verzend_cent INTEGER NOT NULL DEFAULT 0,
    straat TEXT NOT NULL DEFAULT '', postcode TEXT NOT NULL DEFAULT '', gemeente TEXT NOT NULL DEFAULT '', land TEXT NOT NULL DEFAULT 'België',
    opmerking TEXT NOT NULL DEFAULT '', notitie TEXT NOT NULL DEFAULT '', taal TEXT NOT NULL DEFAULT 'nl',
    geprogrammeerd BOOLEAN NOT NULL DEFAULT false, betaald_op DATE, verzonden_op DATE, track TEXT NOT NULL DEFAULT '', afgeboekt BOOLEAN NOT NULL DEFAULT false,
    bron TEXT NOT NULL DEFAULT '', medium TEXT NOT NULL DEFAULT '', campagne TEXT NOT NULL DEFAULT '')`);
  await q(`CREATE TABLE IF NOT EXISTS nfc_voorraad (id BIGSERIAL PRIMARY KEY, tijd TIMESTAMPTZ NOT NULL DEFAULT now(), aantal INTEGER NOT NULL,
    reden TEXT NOT NULL DEFAULT '', kost_cent INTEGER NOT NULL DEFAULT 0, bestelling_id BIGINT REFERENCES nfc_bestellingen(id) ON DELETE SET NULL)`);

  // ---------- Dynamische NFC-stickers: klanten, stickers, activatiecodes, openingen, bestelregels ----------
  await q(`ALTER TABLE nfc_bestellingen ADD COLUMN IF NOT EXISTS stripe_sessie TEXT NOT NULL DEFAULT ''`);
  await q(`ALTER TABLE nfc_bestellingen ADD COLUMN IF NOT EXISTS betaling TEXT NOT NULL DEFAULT 'manueel'`);
  await q(`CREATE TABLE IF NOT EXISTS nfc_bestelregels (id BIGSERIAL PRIMARY KEY, bestelling_id BIGINT NOT NULL REFERENCES nfc_bestellingen(id) ON DELETE CASCADE,
    pakket TEXT NOT NULL, aantal INTEGER NOT NULL, stickers INTEGER NOT NULL, prijs_cent INTEGER NOT NULL)`);
  await q(`CREATE TABLE IF NOT EXISTS nfc_klanten (id BIGSERIAL PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), email TEXT NOT NULL UNIQUE,
    wachtwoord TEXT NOT NULL, bedrijf TEXT NOT NULL DEFAULT '', taal TEXT NOT NULL DEFAULT 'nl', actief BOOLEAN NOT NULL DEFAULT true,
    laatst_ingelogd TIMESTAMPTZ, reset_hash TEXT, reset_tot TIMESTAMPTZ)`);
  await q(`CREATE TABLE IF NOT EXISTS nfc_sessies (token_hash TEXT PRIMARY KEY, klant_id BIGINT NOT NULL REFERENCES nfc_klanten(id) ON DELETE CASCADE,
    aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), verloopt TIMESTAMPTZ NOT NULL)`);
  await q(`CREATE SEQUENCE IF NOT EXISTS nfc_tag_nr START 1`);
  await q(`CREATE TABLE IF NOT EXISTS nfc_tags (id TEXT PRIMARY KEY, aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), bijgewerkt TIMESTAMPTZ NOT NULL DEFAULT now(),
    status TEXT NOT NULL DEFAULT 'voorraad', klant_id BIGINT REFERENCES nfc_klanten(id) ON DELETE SET NULL, bedrijf TEXT NOT NULL DEFAULT '',
    naam TEXT NOT NULL DEFAULT '', vestiging TEXT NOT NULL DEFAULT '', bestemming TEXT NOT NULL DEFAULT '', geactiveerd_op TIMESTAMPTZ,
    inkoop_cent INTEGER NOT NULL DEFAULT 0, verkoop_cent INTEGER NOT NULL DEFAULT 0, bestelling_id BIGINT REFERENCES nfc_bestellingen(id) ON DELETE SET NULL,
    notitie TEXT NOT NULL DEFAULT '', openingen INTEGER NOT NULL DEFAULT 0)`);
  await q(`CREATE TABLE IF NOT EXISTS nfc_activatiecodes (tag_id TEXT PRIMARY KEY REFERENCES nfc_tags(id) ON DELETE CASCADE, code_hash TEXT NOT NULL,
    aangemaakt TIMESTAMPTZ NOT NULL DEFAULT now(), gebruikt_op TIMESTAMPTZ, mislukt INTEGER NOT NULL DEFAULT 0)`);
  // Openingen: alleen sticker, tijdstip en bron (nfc/qr). Geen IP-adres, geen toestel, geen cookies.
  await q(`CREATE TABLE IF NOT EXISTS nfc_scans (id BIGSERIAL PRIMARY KEY, tag_id TEXT NOT NULL REFERENCES nfc_tags(id) ON DELETE CASCADE,
    tijd TIMESTAMPTZ NOT NULL DEFAULT now(), bron TEXT NOT NULL DEFAULT 'nfc')`);
  await q(`CREATE INDEX IF NOT EXISTS nfc_scans_tag_tijd ON nfc_scans (tag_id, tijd)`);
  await q(`CREATE INDEX IF NOT EXISTS nfc_tags_klant ON nfc_tags (klant_id)`);

  // Alleen de allereerste keer vullen: wat je later verwijdert, komt niet terug.
  const { rows: [{ n }] } = await db.query('SELECT count(*)::int AS n FROM zoekwoord_plan');
  if (!n) {
    const { ZOEKWOORDPLAN } = await import('./zoekwoordplan.js');
    for (const z of ZOEKWOORDPLAN) {
      await db.query(`INSERT INTO zoekwoord_plan (woord, taal, cluster, doel, prioriteit, status, bron) VALUES ($1,$2,$3,$4,$5,$6,'Contentplan 17-12-2026') ON CONFLICT DO NOTHING`,
        [z.woord, z.taal, z.cluster, z.doel, z.prioriteit, z.doel ? 'gekoppeld' : 'idee']);
    }
  }
}

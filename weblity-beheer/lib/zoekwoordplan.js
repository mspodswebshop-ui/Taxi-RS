// De 300 zoekwoordideeën uit het SEO- & GEO-contentplan (17-12-2026), elk gekoppeld aan de
// best passende pagina. Zoekvolume, concurrentie en posities zijn NIET gecontroleerd:
// dit zijn ideeën. Echte cijfers komen alleen uit Search Console.
// Formaat per groep: [cluster, taal, standaard-doel, prioriteit, [woord | [woord, doel, prioriteit?]]]

const W = '/diensten/website-laten-maken/', SHOP = '/diensten/webshop-laten-maken/', BOT = '/diensten/ai-chatbot/', AI = '/diensten/ai-oplossingen/';
const AUTO = '/diensten/bedrijfsautomatisering/', DATA = '/diensten/data-analyse/', DASH = '/diensten/dashboards/', SEO = '/diensten/seo-optimalisatie/', OND = '/diensten/website-onderhoud/';

const GROEPEN = [
  ['Website & prijs', 'nl', W, 1, [
    'website laten maken', 'website laten bouwen', 'professionele website', ['betaalbare website', '/goedkope-website-laten-maken/'],
    ['website op maat', '/blog/website-op-maat-of-template/', 2], 'bedrijfswebsite laten maken', ['website voor zelfstandigen', '/website-laten-maken-zelfstandige/'],
    ['website voor KMO', '/blog/welke-paginas-heeft-een-bedrijfswebsite-nodig/', 2], ['website voor starters', '/website-laten-maken-zelfstandige/'],
    ['website laten maken prijs', '/prijzen/'], ['website laten maken offerte', '/offerte/'], ['website kosten', '/blog/wat-kost-een-website/'],
    ['webdesign tarieven', '/prijzen/'], ['website prijs berekenen', '/prijzen/'], ['webdesign bureau', '/webdesign-belgie/', 2],
    ['website ontwerper', W, 2], ['mobielvriendelijke website', '/blog/waarom-mobielvriendelijke-website-belangrijk-is/', 2], ['responsive webdesign', '/blog/waarom-mobielvriendelijke-website-belangrijk-is/', 2],
    ['landing page laten maken', W, 2], ['one page website', '/blog/wat-zit-er-in-een-website-van-200/'], ['meertalige website', '/website-laten-maken-belgie/', 2],
    ['website met boekingssysteem', W, 2], ['website met contactformulier', W, 3], ['website met CMS', '/blog/wat-maakt-een-premium-website-anders/', 2],
    ['website met offerteformulier', W, 3], ['website redesign', '/blog/website-vernieuwen-of-opnieuw-bouwen/', 2], ['website vernieuwen', '/blog/website-vernieuwen-of-opnieuw-bouwen/'],
    ['website ontwikkelaar', W, 2], ['snelle website laten maken', W, 2], ['zakelijke website', '/blog/welke-paginas-heeft-een-bedrijfswebsite-nodig/', 2],
  ]],
  ['Lokaal', 'nl', '/website-laten-maken-belgie/', 1, [
    'website laten maken België', ['website laten maken Antwerpen', '/website-laten-maken-antwerpen/'], ['website laten maken Boom', '/website-laten-maken-boom/'],
    ['website laten maken Rumst', '/website-laten-maken-boom/', 2], ['website laten maken Niel', '/website-laten-maken-boom/', 2], ['website laten maken Aartselaar', '/website-laten-maken-antwerpen/', 2],
    ['website laten maken Kontich', '/website-laten-maken-antwerpen/', 2], ['website laten maken Mechelen', '/website-laten-maken-mechelen/'], ['website laten maken Brussel', '/website-laten-maken-brussel/'],
    ['website laten maken Gent', '/website-laten-maken-gent/'], ['website laten maken Leuven', '/website-laten-maken-leuven/'], ['website laten maken Brugge', '/website-laten-maken-brugge/'],
    ['website laten maken Hasselt', '/website-laten-maken-hasselt/'], ['website laten maken Lier', '/website-laten-maken-lier/'], ['website laten maken Mortsel', '/website-laten-maken-antwerpen/', 2],
    ['website laten maken Turnhout', '/website-laten-maken-turnhout/'], ['website laten maken Willebroek', '/website-laten-maken-boom/', 2], ['website laten maken Kortrijk', '/website-laten-maken-kortrijk/'],
    ['website laten maken Aalst', '/website-laten-maken-aalst/'], ['website laten maken Sint-Niklaas', '/website-laten-maken-sint-niklaas/'], ['webdesign Antwerpen', '/website-laten-maken-antwerpen/'],
    ['webdesign Boom', '/website-laten-maken-boom/', 2], ['webdesign Mechelen', '/website-laten-maken-mechelen/', 2], ['webdesign Gent', '/website-laten-maken-gent/', 2],
    ['webdesign Brussel', '/website-laten-maken-brussel/', 2], ['webdesign België', '/webdesign-belgie/'], ['webshop laten maken Antwerpen', '/webshop-laten-maken-belgie/'],
    ['webshop laten maken België', '/webshop-laten-maken-belgie/'], ['AI chatbot Antwerpen', BOT, 2], ['SEO Antwerpen', SEO, 2],
  ]],
  ['Webshop', 'nl', SHOP, 2, [
    ['webshop laten maken', SHOP, 1], 'webshop bouwen', 'webshop op maat', 'professionele webshop', 'betaalbare webshop',
    ['webshop prijs', '/blog/wat-kost-een-eenvoudige-webshop/', 1], ['webshop offerte', '/offerte/', 1], 'webshop voor KMO', 'e-commerce website', 'online winkel maken',
    ['webshop met Bancontact', '/webshop-laten-maken-belgie/'], ['webshop met Mollie', '/webshop-laten-maken-belgie/', 3], ['webshop met Stripe', '/webshop-laten-maken-belgie/', 3],
    'webshop met voorraadbeheer', ['productpagina optimaliseren', SHOP, 3], ['webshop onderhoud', OND], 'webshop redesign', ['webshop migratie', SHOP, 3],
    ['webshop SEO', SEO], 'webshop koppelingen', 'webshop mobielvriendelijk', 'webshop met CMS', 'webshop met betaalmodule', 'webshop met verzendopties',
    ['webshop voor kleding', SHOP, 3], ['webshop voor accessoires', SHOP, 3], ['webshop voor zelfstandigen', '/webshop-laten-maken-belgie/'],
    ['webshop lanceren', '/blog/webshop-laten-maken-waar-begin-je/'], ['webshop platform vergelijken', '/blog/webshop-laten-maken-waar-begin-je/', 3], 'e-commerce ontwikkeling',
  ]],
  ['AI & chatbots', 'nl', BOT, 2, [
    'AI chatbot laten maken', 'AI chatbot website', 'AI chatbot webshop', 'AI chatbot kosten', ['AI chatbot België', '/ai-automatisering-belgie/'],
    'chatbot voor bedrijven', 'chatbot klantenservice', 'chatbot met kennisbank', 'meertalige chatbot', 'chatbot integratie', ['chatbot onderhoud', BOT, 3],
    ['AI assistent bedrijven', AI], ['AI oplossingen België', '/ai-automatisering-belgie/'], ['AI voor KMO', AI], ['AI consultant', AI, 3],
    ['AI implementatie', AI], ['AI maatwerk', AI, 3], ['AI software bedrijven', AI, 3], 'AI klantenservice', ['AI agent voor bedrijven', AI, 3],
    ['digitale assistent', BOT, 3], 'AI FAQ chatbot', ['chatbot met contactformulier', BOT, 3], ['AI rapportage', DATA, 3], ['AI voor administratie', AUTO],
    ['AI voor verkoop', AI, 3], ['AI voor websites', BOT, 3], ['AI project op maat', AI, 3], ['AI integratie', AI], ['chatbot abonnement', BOT, 3],
  ]],
  ['Automatisering', 'nl', AUTO, 2, [
    'bedrijfsautomatisering', 'processen automatiseren', 'workflow automatisering', 'administratie automatiseren', 'offertes automatiseren', 'e-mail automatisering',
    'CRM automatisering', 'klantenservice automatiseren', ['rapportages automatiseren', DATA], 'verkoopproces automatiseren', 'automatisering KMO',
    ['automatisering België', '/ai-automatisering-belgie/'], 'API integratie', 'software koppelen', 'formulieren automatiseren', 'leadbeheer automatiseren',
    ['digitale bedrijfsprocessen', AUTO, 3], ['no-code automatisering', AUTO, 3], ['AI workflow', AUTO, 3], 'bestellingen automatiseren', 'voorraad automatiseren',
    'agenda automatiseren', 'afspraken automatiseren', 'documenten automatiseren', ['gegevens synchroniseren', AUTO, 3], 'facturatie automatiseren',
    'automatische herinneringen', ['workflow op maat', AUTO, 3], ['automatisering advies', AUTO, 3], ['business automation', AUTO, 3],
  ]],
  ['Data & dashboards', 'nl', DASH, 2, [
    ['data analyse bedrijven', DATA], ['data analytics België', '/data-analytics-belgie/'], 'dashboard laten maken', 'bedrijfsdashboard', 'verkoopdashboard',
    'KPI dashboard', 'marketing dashboard', 'financieel dashboard', ['data visualisatie', DATA, 3], ['business intelligence', DATA, 3], ['automatische rapportage', DATA],
    'interactief dashboard', ['realtime dashboard', DASH, 3], ['data integratie', DATA, 3], ['Google Analytics dashboard', DASH, 3], ['SEO dashboard', SEO, 3],
    ['klantenservice dashboard', DASH, 3], 'webshop dashboard', 'omzet dashboard', 'CRM dashboard', 'dashboard voor KMO', ['data consultant', DATA, 3],
    ['data rapportage', DATA], ['data kwaliteit', DATA, 3], ['data-analyse op maat', DATA], 'dashboard ontwikkelen', ['dashboard ontwerpen', DASH, 3],
    ['data koppelingen', DATA, 3], ['analytics rapport', DATA, 3], ['bedrijfsrapportage', DATA, 3],
  ]],
  ['SEO, GEO & onderhoud', 'nl', SEO, 2, [
    'SEO optimalisatie', ['SEO audit', '/gratis-website-audit/'], ['SEO bureau België', SEO], 'SEO specialist', ['Google vindbaarheid', '/blog/hoger-in-google-lokaal/'],
    ['lokale SEO', '/blog/hoger-in-google-lokaal/'], 'technische SEO', ['zoekwoorden onderzoek', SEO, 3], 'SEO voor KMO', ['SEO voor zelfstandigen', '/blog/hoger-in-google-lokaal/'],
    'SEO voor webshops', ['SEO beheer', SEO, 3], 'SEO prijs', 'SEO abonnement', ['Google Search Console', '/blog/hoger-in-google-lokaal/', 3],
    ['website indexeren', SEO, 3], ['sitemap optimaliseren', SEO, 3], ['Core Web Vitals', '/gratis-website-audit/', 3], ['website snelheid verbeteren', '/gratis-website-audit/'],
    ['GEO optimalisatie', SEO, 3], ['AI zoekmachines', SEO, 3], ['vindbaar in ChatGPT', SEO, 3], ['vindbaar in AI zoekresultaten', SEO, 3],
    ['website onderhoud', OND], ['website updates', OND], ['website beheer', OND], ['website beveiliging', OND], ['website migratie', OND, 3], ['website monitoring', OND, 3], ['website back-up', OND, 3],
  ]],
  ['Sectoren & informatief', 'nl', '', 2, [
    ['website voor garage', '/website-voor-garage/'], ['website voor autohandel', '/website-voor-autohandel/'], ['website voor taxibedrijf', '/website-voor-taxibedrijf/', 1], ['website voor restaurant', '/website-voor-restaurant/'],
    ['website voor kapper', '/website-voor-kapper/'], ['website voor bouwbedrijf', '/website-voor-aannemer/'], ['website voor elektricien', '/website-voor-aannemer/'],
    ['website voor loodgieter', '/website-voor-aannemer/'], ['website voor schoonmaakbedrijf', '/website-voor-schoonmaakbedrijf/'], ['website voor fotograaf', '/website-voor-fotograaf/', 3], ['website voor evenementenbedrijf', '/website-voor-evenementenbedrijf/', 3],
    ['website voor sportschool', '/website-voor-sportschool/', 3], ['website voor vastgoedmakelaar', '/website-voor-vastgoedmakelaar/', 3], ['website voor kledingwinkel', SHOP, 3], ['website voor transportbedrijf', '/website-voor-transportbedrijf/', 3],
    ['wat kost een website', '/blog/wat-kost-een-website/', 1], ['wat kost een webshop', '/blog/wat-kost-een-eenvoudige-webshop/', 1], ['hoe werkt SEO', SEO, 3],
    ['wat is GEO', SEO, 3], ['hoe werkt een chatbot', BOT, 3], ['wat is bedrijfsautomatisering', AUTO, 3], ['wat is business intelligence', DATA, 3],
    ['hoe werkt een dashboard', DASH, 3], ['waarom website onderhoud', OND, 3], ['hoe kies ik webdesign', '/blog/website-op-maat-of-template/', 3],
    ['hoe werkt een domeinnaam', '/blog/hoe-werkt-een-domeinnaam/', 3], ['hoe werkt een offerte', '/offerte/', 3], ['website of webshop', '/blog/website-of-webshop/'],
    ['hoe verbeter ik website snelheid', '/gratis-website-audit/', 3], ['waarom meertalige website', '/website-laten-maken-belgie/', 3],
  ]],
  ['Engels', 'en', '/en/services/website-development/', 3, [
    'web design Belgium', 'web design Antwerp', 'website development Belgium', 'affordable website design', 'professional website design', 'small business website',
    'custom website development', 'business website design', ['website cost Belgium', '/en/pricing/'], 'business website redesign', 'responsive website design',
    'multilingual website design', ['ecommerce website development', '/en/services/ecommerce-development/'], ['online store development', '/en/services/ecommerce-development/'],
    ['AI chatbot development', '/en/services/ai-chatbots/'], ['AI chatbot for business', '/en/services/ai-chatbots/'], ['AI solutions Belgium', '/en/services/ai-solutions/'],
    ['AI automation services', '/en/services/business-automation/'], ['business process automation', '/en/services/business-automation/'], ['workflow automation', '/en/services/business-automation/'],
    ['API integration services', '/en/services/business-automation/'], ['data analytics services', '/en/services/data-analytics/'], ['dashboard development', '/en/services/business-dashboards/'],
    ['business intelligence services', '/en/services/data-analytics/'], ['SEO services Belgium', '/en/services/seo-optimisation/'], ['technical SEO audit', '/en/free-website-audit/'],
    ['local SEO Belgium', '/en/services/seo-optimisation/'], ['website maintenance', '/en/services/website-maintenance/'], ['website performance', '/en/free-website-audit/'], ['digital agency Antwerp', '/en/'],
  ]],
  ['Frans', 'fr', '/fr/creation-site-internet-belgique/', 2, [
    ['création site internet Belgique', '/fr/creation-site-internet-belgique/', 1], ['création site web Bruxelles', '/fr/creation-site-web-bruxelles/', 1], 'agence web Belgique',
    ['agence web Anvers', '/fr/services/creation-site-web/'], ['site internet professionnel', '/fr/services/creation-site-web/'], ['site web abordable', '/fr/site-internet-pas-cher/'],
    ['site web sur mesure', '/fr/services/creation-site-web/'], ['prix création site web', '/fr/blog/prix-site-internet-belgique/', 1], ['devis site internet', '/fr/devis/'],
    ['site web pour indépendants', '/fr/site-internet-pas-cher/'], 'site web multilingue', ['refonte site internet', '/fr/services/creation-site-web/', 3],
    ['création boutique en ligne', '/fr/creation-boutique-en-ligne-belgique/', 1], ['création site e-commerce', '/fr/services/creation-boutique-en-ligne/'], ['prix boutique en ligne', '/fr/creation-boutique-en-ligne-belgique/'],
    ['chatbot IA entreprise', '/fr/services/chatbots-ia/'], ['création chatbot IA', '/fr/services/chatbots-ia/'], ['chatbot site internet', '/fr/services/chatbots-ia/', 3],
    ['solutions IA Belgique', '/fr/services/solutions-ia/'], ['assistant IA entreprise', '/fr/services/solutions-ia/', 3], ['automatisation entreprise', '/fr/services/automatisation/'],
    ['automatisation des processus', '/fr/services/automatisation/', 3], ['intégration API', '/fr/services/automatisation/', 3], ['analyse de données', '/fr/services/analyse-de-donnees/'],
    ['création tableau de bord', '/fr/services/tableaux-de-bord/'], ['business intelligence Belgique', '/fr/services/analyse-de-donnees/', 3], ['agence SEO Belgique', '/fr/services/referencement-seo/'],
    ['référencement naturel', '/fr/services/referencement-seo/'], ['audit SEO technique', '/fr/audit-gratuit/'], ['maintenance site internet', '/fr/services/maintenance-site-web/'],
  ]],
];

export const ZOEKWOORDPLAN = GROEPEN.flatMap(([cluster, taal, standaard, prio, lijst]) => lijst.map(x => {
  const [woord, doel = standaard, p = prio] = Array.isArray(x) ? x : [x];
  return { woord, taal, cluster, doel, prioriteit: p };
}));

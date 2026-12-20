// DigitalDirect — vaste gegevens, paginapaden en projecten.

export const SITE = {
  naam: 'DigitalDirect',
  // Het publieke adres. Zet SITE_URL op Render (bv. https://digitaldirect.be) zodra je eigen domein actief is.
  url: (process.env.SITE_URL || 'https://digitaldirect.be').replace(/\/+$/, ''),
  // De API (beheer). Formulieren, boekingen en statistieken gaan hierheen.
  api: (process.env.API_URL || 'https://weblity-beheer.onrender.com').replace(/\/+$/, ''),
  telefoon: '+32469226035',
  telefoonTekst: '+32 469 22 60 35',
  whatsapp: '32469226035',
};

export const TALEN = ['nl', 'en', 'fr'];
export const LOCALE = { nl: 'nl_BE', en: 'en_GB', fr: 'fr_BE' };
export const INTL = { nl: 'nl-BE', en: 'en-GB', fr: 'fr-BE' };
// Voorvoegsel van elke taal in de URL. Nederlands staat in de hoofdmap.
export const PREFIX = { nl: '', en: 'en/', fr: 'fr/' };

// Vaste pagina's per taal (map-URL's, zonder .html).
export const PAGINAS = {
  home: { nl: '', en: '', fr: '' },
  diensten: { nl: 'diensten/', en: 'services/', fr: 'services/' },
  prijzen: { nl: 'prijzen/', en: 'pricing/', fr: 'tarifs/' },
  nfc: { nl: 'google-nfc/', en: 'google-nfc/', fr: 'google-nfc/' },
  projecten: { nl: 'projecten/', en: 'projects/', fr: 'projets/' },
  werkwijze: { nl: 'werkwijze/', en: 'process/', fr: 'methode/' },
  contact: { nl: 'contact/', en: 'contact/', fr: 'contact/' },
  offerte: { nl: 'offerte/', en: 'quote/', fr: 'devis/' },
  audit: { nl: 'gratis-website-audit/', en: 'free-website-audit/', fr: 'audit-gratuit/' },
  gesprek: { nl: 'gratis-gesprek/', en: 'free-consultation/', fr: 'consultation-gratuite/' },
  blog: { nl: 'blog/', en: 'blog/', fr: 'blog/' },
  privacy: { nl: 'privacy/', en: 'privacy/', fr: 'confidentialite/' },
  cookies: { nl: 'cookies/', en: 'cookies/', fr: 'cookies/' },
};

export const ICOON = {
  web: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01M8 13l-2 2 2 2M16 13l2 2-2 2M13 12l-2 6"/>',
  shop: '<path d="M4 7h16l-1.5 9.5a2 2 0 0 1-2 1.5H7.5a2 2 0 0 1-2-1.5z"/><path d="M8 7a4 4 0 0 1 8 0"/><circle cx="9" cy="21" r=".5"/><circle cx="15" cy="21" r=".5"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
  ai: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  auto: '<rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/><path d="M6.5 10v3a2 2 0 0 0 2 2H14M17.5 14v-3a2 2 0 0 0-2-2H10"/><path d="M12 13l2 2-2 2"/>',
  data: '<path d="M4 19V5M4 19h16M8 16v-5M12 16V8M16 16v-3M20 16V6"/>',
  dash: '<rect x="3" y="3" width="8" height="10" rx="1.5"/><rect x="13" y="3" width="8" height="6" rx="1.5"/><rect x="13" y="11" width="8" height="10" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/>',
  seo: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8M7.5 12l2-2 1.5 1.5 2.5-3"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  pijl: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  wa: '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/><path d="M9 8.5c-.3 1 .2 2.6 1.7 4.1s3.1 2 4.1 1.7l.7-1.4-1.8-1-.8.8c-.6-.2-1.9-1.5-2.1-2.1l.8-.8-1-1.8L9 8.5z"/>',
  tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
};

// Echte projecten. Beelden staan in /img/projects (WebP, 800px en volle breedte).
// Externe projecten zijn live sites met "Made by DigitalDirect" in de footer.
export const PROJECTEN = [
  {
    id: 'paylity', titel: 'Paylity', url: 'https://paylity.onrender.com', diensten: ['website', 'automatisering'],
    tech: ['Next.js', 'TypeScript', 'PostgreSQL', 'REST API', 'Webhooks'],
    beeld: { src: 'img/projects/paylity-dashboard', w: 1600, h: 1000 },
    nl: { soort: 'Betaalplatform (eigen product)', kort: 'Betaallinks, een checkout met Bancontact en kaart, een dashboard en een API voor webshops.', status: 'Versie 1, testmodus',
      alt: 'Dashboard van Paylity met omzet, geslaagde en mislukte betalingen en een omzetgrafiek over 30 dagen' },
    en: { soort: 'Payment platform (own product)', kort: 'Payment links, a checkout with Bancontact and card, a dashboard and an API for online stores.', status: 'Version 1, test mode',
      alt: 'Paylity dashboard showing revenue, successful and failed payments and a 30-day revenue chart' },
    fr: { soort: 'Plateforme de paiement (produit maison)', kort: 'Liens de paiement, un checkout Bancontact et carte, un tableau de bord et une API pour boutiques en ligne.', status: 'Version 1, mode test',
      alt: 'Tableau de bord Paylity avec chiffre d’affaires, paiements réussis et échoués et graphique sur 30 jours' },
  },
  {
    id: 'mijn-ai', titel: 'Mijn AI', url: '', diensten: ['ai', 'chatbot'],
    tech: ['Claude API', 'Node.js', 'Express', 'Streaming', 'Stripe'],
    beeld: { src: 'img/projects/mijn-ai-chat', w: 1600, h: 1000 },
    nl: { soort: 'AI-chatapp (eigen product)', kort: 'Een volledige chat-app op een groot taalmodel, met live antwoorden, meerdere gesprekken en abonnementen.', status: 'Werkende applicatie',
      alt: 'Chatscherm van Mijn AI met links een lijst gesprekken en rechts een antwoord' },
    en: { soort: 'AI chat app (own product)', kort: 'A complete chat app on a large language model, with streaming answers, multiple conversations and subscriptions.', status: 'Working application',
      alt: 'Mijn AI chat interface with a conversation list and a streamed answer' },
    fr: { soort: 'App de chat IA (produit maison)', kort: 'Une application de chat complète sur un grand modèle de langage, avec réponses en direct, conversations multiples et abonnements.', status: 'Application fonctionnelle',
      alt: 'Interface de chat Mijn AI avec une liste de conversations et une réponse' },
  },
  {
    id: 'prestige-taxi', titel: 'Prestige Taxi Antwerpen', url: 'https://prestige-taxi-antwerpen.be', diensten: ['website', 'seo'],
    tech: ['HTML', 'CSS', 'JavaScript', 'Lokale SEO'],
    beeld: { src: 'img/projects/prestige-taxi', w: 1600, h: 1000 },
    nl: { soort: 'Website voor een taxibedrijf', kort: 'Een snelle, meertalige website voor een taxibedrijf in Antwerpen, met diensten, luchthavenvervoer en contact.', status: 'Live',
      alt: 'Startpagina van de website van Prestige Taxi Antwerpen' },
    en: { soort: 'Website for a taxi company', kort: 'A fast website for a taxi company in Antwerp, with services, airport transfers and contact.', status: 'Live',
      alt: 'Home page of the Prestige Taxi Antwerpen website' },
    fr: { soort: 'Site pour une société de taxi', kort: 'Un site rapide pour une société de taxi à Anvers, avec services, transferts aéroport et contact.', status: 'En ligne',
      alt: 'Page d’accueil du site de Prestige Taxi Antwerpen' },
  },
  {
    id: 'layali', titel: 'Layali Events × Nouhayla Photography', url: 'https://layaliventsxnouhaylaphotography.be', diensten: ['website'],
    tech: ['HTML', 'CSS', 'JavaScript', 'WebP'],
    beeld: { src: 'img/projects/layali', w: 1600, h: 1000 },
    nl: { soort: 'Website voor events en fotografie', kort: 'Een visuele website voor een eventbureau en fotografe, met portfolio en aanvraagmogelijkheid.', status: 'Live',
      alt: 'Startpagina van de website van Layali Events en Nouhayla Photography' },
    en: { soort: 'Website for events and photography', kort: 'A visual website for an event agency and photographer, with portfolio and enquiries.', status: 'Live',
      alt: 'Home page of the Layali Events and Nouhayla Photography website' },
    fr: { soort: 'Site pour événements et photographie', kort: 'Un site visuel pour une agence événementielle et une photographe, avec portfolio et demandes.', status: 'En ligne',
      alt: 'Page d’accueil du site Layali Events et Nouhayla Photography' },
  },
  {
    id: 'taxi-antwerpen-direct', titel: 'Taxi Antwerpen Direct', url: 'https://taxi-antwerpen-direct-site.onrender.com', diensten: ['website', 'seo'],
    tech: ['Node.js', 'Express', 'PostgreSQL', 'Lokale SEO', 'Structured data'],
    beeld: { src: 'img/projects/taxi-antwerpen-direct', w: 1600, h: 1000 },
    nl: { soort: 'Website + beheer voor een taxibedrijf', kort: 'Een snelle website met zeven lokale SEO-pagina’s, WhatsApp-boeken en een eigen beheer met cookieloze bezoekersteller en SEO-instellingen.', status: 'Live',
      alt: 'Startpagina van Taxi Antwerpen Direct met een zwarte taxi en knoppen om te reserveren of te bellen' },
    en: { soort: 'Website + back office for a taxi company', kort: 'A fast website with seven local SEO pages, WhatsApp booking and its own back office with a cookie-free visitor counter and SEO settings.', status: 'Live',
      alt: 'Taxi Antwerpen Direct home page with a black taxi and buttons to book or call' },
    fr: { soort: 'Site + gestion pour une société de taxi', kort: 'Un site rapide avec sept pages SEO locales, réservation via WhatsApp et une gestion propre avec compteur de visiteurs sans cookies et réglages SEO.', status: 'En ligne',
      alt: 'Page d’accueil de Taxi Antwerpen Direct avec un taxi noir et des boutons pour réserver ou appeler' },
  },
  {
    id: 'taxi-antwerp', titel: 'Taxi Antwerp', url: 'https://taxi-antwerpp.onrender.com', diensten: ['website'],
    tech: ['HTML', 'CSS', 'JavaScript', 'Node.js', 'Beheer'],
    beeld: { src: 'img/projects/taxi-antwerp', w: 1600, h: 1000 },
    nl: { soort: 'Website + beheer voor een taxidienst', kort: 'Een donkere, moderne taxisite met boeken via WhatsApp in drie stappen, tarieven en luchthaventransfers. De inhoud is aan te passen via een beheerscherm.', status: 'Live',
      alt: 'Startpagina van Taxi Antwerp met een boekingskaart in drie stappen en een WhatsApp-knop' },
    en: { soort: 'Website + back office for a taxi service', kort: 'A dark, modern taxi website with three-step WhatsApp booking, fares and airport transfers. The content can be edited in a back office.', status: 'Live',
      alt: 'Taxi Antwerp home page with a three-step booking card and a WhatsApp button' },
    fr: { soort: 'Site + gestion pour un service de taxi', kort: 'Un site de taxi moderne et sombre avec réservation WhatsApp en trois étapes, tarifs et transferts aéroport. Le contenu se modifie via une interface de gestion.', status: 'En ligne',
      alt: 'Page d’accueil de Taxi Antwerp avec une carte de réservation en trois étapes et un bouton WhatsApp' },
  },
  {
    id: 'enamour', titel: 'Enamour Decoration', url: 'https://enamour-decoration.onrender.com', diensten: ['website', 'seo'],
    tech: ['Node.js', 'Express', 'PostgreSQL', 'Web Push', 'WebP'],
    beeld: { src: 'img/projects/enamour', w: 1600, h: 1000 },
    nl: { soort: 'Website + beheer voor tafeldecoratie', kort: 'Een elegante website voor tafelstyling bij henna-avonden, bruiloften en feesten in Antwerpen, met galerij, offerteaanvragen, bezoekers- en klikteller en pushmeldingen op de gsm.', status: 'Live',
      alt: 'Startpagina van Enamour Decoration met gedekte feesttafels en een knop om een offerte aan te vragen' },
    en: { soort: 'Website + back office for table decoration', kort: 'An elegant website for table styling at henna nights, weddings and parties in Antwerp, with a gallery, quote requests, visitor and click tracking and phone notifications.', status: 'Live',
      alt: 'Enamour Decoration home page with decorated party tables and a quote request button' },
    fr: { soort: 'Site + gestion pour décoration de tables', kort: 'Un site élégant pour la décoration de tables lors de soirées henné, mariages et fêtes à Anvers, avec galerie, demandes de devis, statistiques de visites et de clics et notifications sur mobile.', status: 'En ligne',
      alt: 'Page d’accueil d’Enamour Decoration avec des tables de fête décorées et un bouton pour demander un devis' },
  },
  {
    id: 'zetlive', titel: 'Zetlive', url: 'https://zetlive.onrender.com', diensten: ['website', 'automatisering'],
    tech: ['Node.js', 'PostgreSQL', 'Visuele editor', 'Eigen domeinen'],
    beeld: { src: 'img/projects/zetlive', w: 1600, h: 1000 },
    nl: { soort: 'Websiteplatform (eigen product)', kort: 'Upload je website en pas teksten, kleuren, knoppen en afbeeldingen aan door erop te klikken. Met versiegeschiedenis, voorbeeld per toestel en een eigen domein.', status: 'Werkende applicatie',
      alt: 'De editor van Zetlive met een voorbeeldwebsite en een zijpaneel om elementen aan te passen' },
    en: { soort: 'Website platform (own product)', kort: 'Upload your website and edit texts, colours, buttons and images by clicking on them. With version history, per-device preview and a custom domain.', status: 'Working application',
      alt: 'The Zetlive editor with a sample website and a side panel to edit elements' },
    fr: { soort: 'Plateforme de sites (produit maison)', kort: 'Mettez votre site en ligne et modifiez textes, couleurs, boutons et images d’un simple clic. Avec historique des versions, aperçu par appareil et domaine personnalisé.', status: 'Application fonctionnelle',
      alt: 'L’éditeur Zetlive avec un site d’exemple et un panneau latéral pour modifier les éléments' },
  },
];

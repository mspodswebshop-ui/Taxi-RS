// Weblity — de inhoud van de site: diensten, projecten en werkwijze.
// De pagina's zelf worden gebouwd door bouw.mjs. Pas hier tekst aan en draai
// daarna `node weblity-bouw/bouw.mjs`.

export const SITE = {
  naam: 'Weblity',
  url: 'https://weblity.onrender.com',
  slogan: 'Build. Automate. Analyze.',
  intro: 'We help businesses grow through modern web development, artificial intelligence, data analytics and intelligent business automation.',
  telefoon: '+32469226035',
  telefoonTekst: '+32 469 22 60 35',
  whatsapp: '32469226035',
};

export const waLink = (tekst = 'Hi Weblity, I have a question about a project.') =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(tekst)}`;

// Iconen (24×24, lijnstijl), gedeeld door alle pagina's.
export const ICOON = {
  web: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01M8 13l-2 2 2 2M16 13l2 2-2 2M13 12l-2 6"/>',
  ai: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16z"/>',
  data: '<path d="M4 19V5M4 19h16M8 16v-5M12 16V8M16 16v-3M20 16V6"/>',
  auto: '<rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/><path d="M6.5 10v3a2 2 0 0 0 2 2H14M17.5 14v-3a2 2 0 0 0-2-2H10"/><path d="M12 13l2 2-2 2"/>',
  pijlRechts: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};

export const DIENSTEN = [
  {
    slug: 'web-development', icoon: 'web', nr: '01',
    titel: 'Web Development', kort: 'Web',
    tagline: 'Fast, modern websites and web applications built around your business goals.',
    kaart: 'Business websites, online stores and custom web applications that load fast and work on every screen.',
    seo: 'Business websites, e-commerce stores, custom web applications and responsive web design by Weblity. Fast, accessible and built to convert.',
    intro: [
      'Your website is often the first conversation a customer has with your business. We design and build websites and web applications that explain what you do in seconds, load quickly on any device and guide visitors to the next step: a call, a booking or a purchase.',
      'Every project is built with clean, maintainable code and modern web standards, so it stays fast, secure and easy to extend as your business grows.',
    ],
    aanbod: [
      { t: 'Business websites', d: 'A clear, credible online presence: from a focused one-page site to a multi-page website with services, team and contact pages.' },
      { t: 'E-commerce websites', d: 'Online stores with product pages, a smooth checkout and integrated online payments through a licensed payment provider.' },
      { t: 'Custom web applications', d: 'Booking systems, client portals, internal tools and dashboards built for the way your team actually works.' },
      { t: 'Responsive web design', d: 'Layouts designed mobile-first and tested on phones, tablets and desktops, so nothing breaks or falls off the screen.' },
    ],
    voordelen: [
      { t: 'More enquiries and sales', d: 'Clear structure and calls to action turn visitors into leads and customers.' },
      { t: 'Speed that keeps visitors', d: 'Lightweight pages without unnecessary scripts load fast, even on mobile networks.' },
      { t: 'Found on search engines', d: 'Semantic HTML, metadata and performance give search engines what they need.' },
      { t: 'Built to grow', d: 'A solid technical foundation makes it easy to add pages, features and integrations later.' },
    ],
    gevallen: [
      { t: 'A local service business', d: 'A website with service pages, clear pricing information and an online booking calendar connected to an admin panel.' },
      { t: 'A growing online shop', d: 'A product catalogue with a checkout that supports local payment methods and an overview of orders and revenue.' },
      { t: 'An internal tool', d: 'A browser-based app that replaces spreadsheets and email threads for planning, approvals or client follow-up.' },
    ],
  },
  {
    slug: 'ai-solutions', icoon: 'ai', nr: '02',
    titel: 'AI Solutions', kort: 'AI',
    tagline: 'Practical AI that answers questions, assists your team and works with your own data.',
    kaart: 'AI chatbots, assistants and integrations that support your customers and your team around the clock.',
    seo: 'AI chatbots, AI assistants, AI integrations and intelligent customer support built on leading language models. Practical AI solutions by Weblity.',
    intro: [
      'Artificial intelligence is most valuable when it solves a concrete problem: answering the same customer questions for the hundredth time, drafting texts, or finding information buried in documents. We build AI solutions that do exactly that, under your own brand.',
      'We work with leading large language models such as Claude, keep API keys and sensitive data safely on the server, and design every assistant with clear boundaries and a human hand-off when it matters.',
    ],
    aanbod: [
      { t: 'AI chatbots', d: 'A chat assistant on your website that answers questions about your products, services and policies in natural language.' },
      { t: 'AI assistants', d: 'Your own assistant app for your team, for writing, summarising, analysing documents and preparing quotes or reports.' },
      { t: 'AI integrations', d: 'Language models connected to your existing tools, forms and databases, so AI becomes part of your workflow instead of a separate tab.' },
      { t: 'Intelligent customer support', d: 'Triage, suggested replies and summaries that help your support team answer faster, with a person always in control.' },
    ],
    voordelen: [
      { t: 'Available 24/7', d: 'Customers get an immediate answer to common questions, also outside office hours.' },
      { t: 'Time back for your team', d: 'Repetitive writing and answering work is handled in seconds instead of hours.' },
      { t: 'Consistent answers', d: 'The assistant follows your instructions and tone of voice every time.' },
      { t: 'Secure by design', d: 'Keys stay on the server, and the assistant only has access to what it needs.' },
    ],
    gevallen: [
      { t: 'Website FAQ assistant', d: 'A chatbot that answers questions about opening hours, pricing and services, and hands over to a person for anything else.' },
      { t: 'Quote and email drafting', d: 'An assistant that turns short notes into a professional quote or customer email in your house style.' },
      { t: 'Support inbox triage', d: 'Incoming messages are categorised and summarised, with a suggested reply ready for your team to review.' },
    ],
  },
  {
    slug: 'data-analytics', icoon: 'data', nr: '03',
    titel: 'Data Analytics', kort: 'Data',
    tagline: 'Turn spreadsheets and raw data into clear insights, dashboards and reports.',
    kaart: 'Excel and CSV analysis, interactive dashboards and automated reports that turn your data into decisions.',
    seo: 'Excel and CSV data analysis, interactive dashboards, business intelligence, automated reporting and data visualisation by Weblity.',
    intro: [
      'Most businesses already collect plenty of data: sales exports, spreadsheets, web shop orders, visitor statistics. The value is in seeing what it tells you. We clean, combine and analyse your data and present it in a form you can act on.',
      'From a one-off analysis of an Excel file to a live dashboard that updates itself, the goal is always the same: fewer hours spent on reporting and better-informed decisions.',
    ],
    aanbod: [
      { t: 'Excel and CSV data analysis', d: 'Cleaning, combining and analysing spreadsheets and exports to answer concrete business questions.' },
      { t: 'Interactive dashboards', d: 'Browser-based dashboards with filters and charts that show your key figures at a glance.' },
      { t: 'Business intelligence', d: 'Connecting data from different sources into one reliable view of revenue, customers and operations.' },
      { t: 'Automated reporting', d: 'Weekly or monthly reports that are generated automatically instead of rebuilt by hand.' },
      { t: 'Data visualization', d: 'Clear, accessible charts designed to make trends and outliers easy to spot.' },
    ],
    voordelen: [
      { t: 'Decisions based on facts', d: 'See what actually drives revenue, costs and customer behaviour.' },
      { t: 'Hours saved on reporting', d: 'Stop copying numbers between spreadsheets every week.' },
      { t: 'One source of truth', d: 'Everyone in the team looks at the same, up-to-date figures.' },
      { t: 'Spot problems early', d: 'Trends and anomalies become visible before they become expensive.' },
    ],
    gevallen: [
      { t: 'Sales overview', d: 'Monthly sales exports combined into a dashboard showing revenue per product, region and period.' },
      { t: 'Website and booking insights', d: 'Visitor statistics and bookings in one view, showing which channels bring in real enquiries.' },
      { t: 'Automated monthly report', d: 'A PDF or web report with the key figures, generated automatically at the start of every month.' },
    ],
  },
  {
    slug: 'business-automation', icoon: 'auto', nr: '04',
    titel: 'Business Automation', kort: 'Automation',
    tagline: 'Automate repetitive work and connect your tools, so your team can focus on what matters.',
    kaart: 'Workflow automation, data processing and API integrations that remove manual, repetitive work.',
    seo: 'Workflow automation, data processing, form automation, API integrations and business process optimisation by Weblity.',
    intro: [
      'Copying data from emails into spreadsheets, re-typing form submissions, sending the same reminders every week: manual work like this costs time and causes mistakes. We map out your processes and automate the repetitive steps.',
      'We connect the tools you already use through their APIs and build reliable automations with logging and notifications, so you always know what happened and nothing silently fails.',
    ],
    aanbod: [
      { t: 'Workflow automation', d: 'Multi-step processes such as onboarding, approvals and follow-ups that run automatically from start to finish.' },
      { t: 'Data processing', d: 'Importing, cleaning, converting and moving data between files, systems and databases.' },
      { t: 'Form automation', d: 'Form submissions that are validated, stored and routed to the right person or system, with instant notifications.' },
      { t: 'API integrations', d: 'Connections between your website, payment provider, CRM, accounting software and other tools.' },
      { t: 'Business process optimization', d: 'An analysis of how work flows through your business today, and where automation saves the most time.' },
    ],
    voordelen: [
      { t: 'Fewer manual hours', d: 'Repetitive tasks run in the background without anyone having to start them.' },
      { t: 'Fewer errors', d: 'No more copy-paste mistakes or forgotten follow-ups.' },
      { t: 'Faster response times', d: 'Customers and colleagues get an answer or confirmation immediately.' },
      { t: 'Scales with you', d: 'Handle more customers and orders without adding the same amount of admin work.' },
    ],
    gevallen: [
      { t: 'Lead handling', d: 'A website enquiry is stored, the team gets a push notification and the lead is added to a follow-up list automatically.' },
      { t: 'Invoice and payment flow', d: 'Payments from a payment provider are matched to orders and recorded without manual entry.' },
      { t: 'Recurring data imports', d: 'A supplier price list or stock export is imported and updated every night.' },
    ],
  },
];

// Dezelfde namen gebruikt de boekingsserver (weblity-beheer/server.js).
export const DIENST_KEUZES = [...DIENSTEN.map(d => d.titel), 'Not sure yet'];
export const BUDGETTEN = ['Under €2,500', '€2,500 – €5,000', '€5,000 – €10,000', '€10,000 – €25,000', 'Over €25,000', 'Not sure yet'];

export const WERKWIJZE = [
  { t: 'Discovery', d: 'We start with a free call about your business, your goals and your audience, and agree on what success looks like.' },
  { t: 'Proposal & design', d: 'You receive a clear proposal and quotation. For design work you see the screens before anything is built.' },
  { t: 'Build & integrate', d: 'We build, connect and test. You can follow progress along the way and give feedback at every milestone.' },
  { t: 'Launch & support', d: 'We launch on your own domain and stay available for improvements, extensions and support.' },
];

export const VRAGEN = [
  { v: 'What does a project cost?', a: 'It depends on the scope: a business website is different from a custom web application or an AI integration. After a short call you receive a clear quotation, so you know the cost upfront.' },
  { v: 'How long does a project take?', a: 'That depends on the size and complexity of the project. We agree on a realistic timeline before we start.' },
  { v: 'Do you work with clients outside Belgium?', a: 'Yes. We work remotely, hold calls by video and communicate in English or Dutch.' },
  { v: 'Do I need to provide texts and images?', a: 'We use whatever you already have. Anything that is missing, we discuss together during the project.' },
  { v: 'What happens after I submit the project form?', a: 'Your request reaches us immediately. We review it and reply by email with questions or a proposal for a first call.' },
];

// Bestaande projecten. Geen verzonnen klanten of resultaten: alleen wat er gebouwd is.
export const PROJECTEN = [
  {
    id: 'paylity', titel: 'Paylity', kleur: '#6f9dff',
    soort: 'Payment platform', lead: 'Payments made simple.',
    categorieen: ['Web Development', 'Business Automation'],
    tekst: 'A payment platform for online stores. Merchants create a payment link with an amount and description, share it, and follow everything in one dashboard. Developers can integrate through a REST API and receive signed webhooks.',
    punten: [
      'Payment links and a checkout with Bancontact and card',
      'Dashboard with revenue, customers, invoices and analytics',
      'AI assistant that explains in plain language what came in',
      'Version 1 runs in test mode, ready to connect a licensed payment provider',
    ],
    tech: ['Next.js', 'TypeScript', 'PostgreSQL', 'Prisma', 'REST API', 'Webhooks'],
    status: 'Version 1, test mode',
    beelden: [
      { src: 'img/projects/paylity-dashboard', w: 1600, h: 1000, alt: 'Paylity dashboard showing revenue, successful and failed payments, a 30-day revenue chart and recent payments' },
      { src: 'img/projects/paylity-checkout', w: 900, h: 1382, alt: 'Paylity checkout page with Bancontact and card as payment methods, in test mode', smal: true },
    ],
  },
  {
    id: 'mijn-ai', titel: 'Mijn AI', kleur: '#e58a66',
    soort: 'AI chat application', lead: 'Your own assistant, under your own name.',
    categorieen: ['AI Solutions', 'Web Development'],
    tekst: 'A complete chat application built on the Claude API. Answers stream in live, users keep multiple conversations and choose the model and personality of the assistant themselves.',
    punten: [
      'Streaming answers with clean formatting',
      'Multiple conversations, light and dark theme',
      'Subscriptions through Stripe',
      'The API key stays on the server and never reaches the browser',
    ],
    tech: ['Claude API', 'Node.js', 'Express', 'Streaming', 'Stripe'],
    status: 'Working application',
    beelden: [
      { src: 'img/projects/mijn-ai-chat', w: 1600, h: 1000, alt: 'Mijn AI chat interface with a conversation list on the left and a streamed answer on the right' },
    ],
  },
];

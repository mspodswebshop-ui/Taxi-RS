// Indicatieve prijzen in euro, exclusief btw. Dit zijn de standaardwaarden;
// in /admin → Prijzen kan je elk bedrag aanpassen. Bij de volgende publicatie
// worden de dienstpagina's, de FAQ en de prijscalculator automatisch bijgewerkt.

export const PRIJZEN_STANDAARD = {
  website_start: 990,
  website_business: 1950,
  website_maatwerk: 3900,
  webshop_start: 2900,
  webshop_groei: 4900,
  webshop_maatwerk: 7500,
  chatbot_setup: 1250,
  chatbot_maand: 39,
  ai_workshop: 450,
  ai_poc: 1900,
  auto_flow: 650,
  auto_proces: 1800,
  data_analyse: 950,
  data_maand: 290,
  dashboard: 1650,
  dashboard_maand: 49,
  seo_eenmalig: 590,
  seo_maand: 290,
  onderhoud_basis: 29,
  onderhoud_plus: 79,
  onderhoud_pro: 149,
  // Prijscalculator: bouwstenen
  calc_extra_pagina: 140,
  calc_extra_taal: 350,
  calc_teksten_per_pagina: 60,
  calc_boekingen: 450,
  calc_blog: 250,
  calc_beheer: 300,
  calc_seo_setup: 390,
  calc_logo: 450,
  calc_product_per_50: 300,
  calc_koppeling: 400,
};

// Omschrijving per sleutel, voor het prijzenscherm in /admin.
export const PRIJS_LABELS = {
  website_start: 'Website — Start (one-page)', website_business: 'Website — Business (tot 6 pagina’s)', website_maatwerk: 'Website — Maatwerk (vanaf)',
  webshop_start: 'Webshop — Starter', webshop_groei: 'Webshop — Groei', webshop_maatwerk: 'Webshop — Maatwerk (vanaf)',
  chatbot_setup: 'AI-chatbot — opzet', chatbot_maand: 'AI-chatbot — per maand',
  ai_workshop: 'AI — workshop', ai_poc: 'AI — proof of concept (vanaf)',
  auto_flow: 'Automatisering — workflow (vanaf)', auto_proces: 'Automatisering — proces (vanaf)',
  data_analyse: 'Data — analyse-opdracht (vanaf)', data_maand: 'Data — per maand',
  dashboard: 'Dashboard (vanaf)', dashboard_maand: 'Dashboard — per maand',
  seo_eenmalig: 'SEO — eenmalig (vanaf)', seo_maand: 'SEO — per maand (vanaf)',
  onderhoud_basis: 'Onderhoud Basis / maand', onderhoud_plus: 'Onderhoud Plus / maand', onderhoud_pro: 'Onderhoud Pro / maand',
  calc_extra_pagina: 'Calculator — per extra pagina', calc_extra_taal: 'Calculator — per extra taal', calc_teksten_per_pagina: 'Calculator — teksten per pagina',
  calc_boekingen: 'Calculator — online boekingen', calc_blog: 'Calculator — blog', calc_beheer: 'Calculator — zelf teksten beheren',
  calc_seo_setup: 'Calculator — SEO-opstart', calc_logo: 'Calculator — logo & huisstijl', calc_product_per_50: 'Calculator — per 50 extra producten', calc_koppeling: 'Calculator — per koppeling',
};

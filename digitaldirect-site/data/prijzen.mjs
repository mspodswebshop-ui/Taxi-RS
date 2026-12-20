// Prijzen in euro, exclusief btw (tarieven van december 2026). Dit zijn de standaardwaarden;
// in /admin → Prijzen kan je elk bedrag aanpassen. Bij de volgende publicatie
// worden de dienstpagina's, de FAQ en de prijscalculator automatisch bijgewerkt.

export const PRIJZEN_STANDAARD = {
  website_start: 200,
  website_business: 350,
  website_maatwerk: 700,
  webshop_start: 399,
  webshop_groei: 699,
  webshop_maatwerk: 999,
  chatbot_setup: 199,
  chatbot_maand: 29,
  ai_workshop: 249,
  ai_poc: 799,
  auto_flow: 199,
  auto_proces: 499,
  data_analyse: 149,
  data_maand: 79,
  dashboard: 299,
  dashboard_maand: 19,
  seo_eenmalig: 99,
  seo_maand: 79,
  onderhoud_basis: 19,
  onderhoud_plus: 39,
  onderhoud_pro: 79,
  // Prijscalculator: bouwstenen
  calc_extra_pagina: 35,
  calc_extra_taal: 99,
  calc_teksten_per_pagina: 25,
  calc_boekingen: 99,
  calc_blog: 79,
  calc_beheer: 99,
  calc_seo_setup: 99,
  calc_logo: 149,
  calc_product_per_50: 49,
  calc_koppeling: 99,
  // Google-reviewkaart (aparte site). 0 = nog geen prijs: de site toont dan "prijs op aanvraag".
  reviewkaart: 0,
  // Google Review NFC-stickers (digitaldirect.be/google-nfc): prijs per pakket, eenmalig.
  nfc_1: 20,
  nfc_3: 50,
  nfc_5: 80,
  nfc_10: 150,
};

// Omschrijving per sleutel, voor het prijzenscherm in /admin.
export const PRIJS_LABELS = {
  reviewkaart: 'Google-reviewkaart — per kaart (0 = prijs op aanvraag)',
  nfc_1: 'Google NFC — Starter (1 sticker)', nfc_3: 'Google NFC — Business (3 stickers)', nfc_5: 'Google NFC — Professional (5 stickers)', nfc_10: 'Google NFC — Enterprise (10 stickers)',
  website_start: 'Website — Starter (one-page)', website_business: 'Website — Business (tot 6 pagina’s)', website_maatwerk: 'Website — Premium (tot 12 pagina’s)',
  webshop_start: 'Webshop — Starter', webshop_groei: 'Webshop — Business', webshop_maatwerk: 'Webshop — Premium',
  chatbot_setup: 'AI-chatbot — opzet', chatbot_maand: 'AI-chatbot — per maand',
  ai_workshop: 'AI-oplossingen — workshop', ai_poc: 'AI-oplossingen — proof of concept (vanaf)',
  auto_flow: 'Automatisering — workflow (vanaf)', auto_proces: 'Automatisering — proces (vanaf)',
  data_analyse: 'Data — analyse-opdracht (vanaf)', data_maand: 'Data — per maand',
  dashboard: 'Dashboard (vanaf)', dashboard_maand: 'Dashboard — per maand',
  seo_eenmalig: 'SEO — eenmalig (vanaf)', seo_maand: 'SEO — per maand (vanaf)',
  onderhoud_basis: 'Onderhoud Basis / maand', onderhoud_plus: 'Onderhoud Plus / maand', onderhoud_pro: 'Onderhoud Pro / maand',
  calc_extra_pagina: 'Calculator — per extra pagina', calc_extra_taal: 'Calculator — per extra taal', calc_teksten_per_pagina: 'Calculator — teksten per pagina',
  calc_boekingen: 'Calculator — online boekingen', calc_blog: 'Calculator — blog', calc_beheer: 'Calculator — zelf teksten beheren',
  calc_seo_setup: 'Calculator — SEO-opstart', calc_logo: 'Calculator — logo & huisstijl', calc_product_per_50: 'Calculator — per 50 extra producten', calc_koppeling: 'Calculator — per koppeling',
};

// Extra landingspagina's: steden, sectoren, thema's en Franstalige zoekopdrachten.
// Zelfde regels als lokaal.mjs: elke pagina eigen inhoud, geen verzonnen kantoren,
// klanten, cijfers of reviews. Prijzen via {plaatshouders} uit het beheer.

export const EXTRA = [
  // ---------- Overzicht België (hub)
  {
    slug: 'website-laten-maken-belgie', stad: null, hub: true, kort: 'Heel België', zoekwoord: 'website laten maken België',
    diensten: ['website', 'webshop', 'seo'],
    titel: 'Website laten maken in België vanaf {website_start} | DigitalDirect',
    beschrijving: 'Website laten maken in België? Professionele, snelle websites vanaf {website_start} voor zelfstandigen en kmo’s in Vlaanderen, Brussel en Wallonië. Vaste prijs, gratis gesprek.',
    h1: 'Website laten maken in België',
    intro: 'Een professionele website hoeft geen fortuin te kosten. DigitalDirect bouwt snelle, mobielvriendelijke websites voor zelfstandigen en kleine bedrijven in heel België, vanaf {website_start} exclusief btw, met een vaste prijs vooraf.',
    secties: [
      { h2: 'Wat je krijgt bij DigitalDirect', lijst: [
        'Een website die snel laadt en perfect werkt op gsm, tablet en computer.',
        'Gebouwd om gevonden te worden in Google: correcte titels, structuur en technische SEO.',
        'In het Nederlands, Frans en/of Engels, met aparte pagina’s per taal.',
        'Een vaste prijs vooraf: Starter {website_start}, Business {website_business}, Premium {website_maatwerk} (excl. btw).',
        'Onderhoud vanaf {onderhoud_basis} per maand als je dat wilt, maandelijks opzegbaar.',
      ] },
      { h2: 'Zo verloopt het', p: [
        'Je start met een gratis gesprek of een offerteaanvraag. We bespreken wat je website moet opleveren: meer telefoontjes, aanvragen, boekingen of verkoop. Daarna krijg je een duidelijke offerte met wat wel en niet inbegrepen is.',
        'Tijdens het bouwen zie je tussentijdse versies en geef je feedback. Pas als je tevreden bent, gaat de site online en zorgen we dat Google ze kent via Search Console en je Google Bedrijfsprofiel.',
      ] },
      { h2: 'Waarom een eigen website nog altijd belangrijk is', p: [
        'Sociale media zijn handig, maar je hebt er geen controle over en ze verschijnen zelden bovenaan als iemand een dienst zoekt in Google. Je eigen website is de plek waar je zelf bepaalt wat klanten zien, en die jaren meegaat.',
      ] },
    ],
    faq: [
      { v: 'Hoeveel kost een website laten maken in België?', a: 'Bij DigitalDirect betaal je {website_start} voor een one-page website, {website_business} voor een bedrijfswebsite tot 6 pagina’s en {website_maatwerk} voor een uitgebreide site tot 12 pagina’s, telkens exclusief btw.' },
      { v: 'Werken jullie in heel België?', a: 'Ja. We werken online voor klanten in Vlaanderen, Brussel en Wallonië, via telefoon, e-mail, WhatsApp of video.' },
      { v: 'Hoe lang duurt het voor mijn website online staat?', a: 'Een eenvoudige website staat meestal binnen één tot twee weken online, afhankelijk van hoe snel teksten en foto’s klaar zijn.' },
    ],
    buren: ['goedkope-website-laten-maken', 'website-laten-maken-zelfstandige', 'webshop-laten-maken-belgie'],
  },

  // ---------- Steden
  {
    slug: 'website-laten-maken-brugge', stad: 'Brugge', zoekwoord: 'website laten maken Brugge',
    diensten: ['website', 'seo', 'onderhoud'],
    titel: 'Website laten maken in Brugge | DigitalDirect',
    beschrijving: 'Website laten maken in Brugge? Meertalige, snelle websites voor Brugse handelaars, horeca en zelfstandigen. Vaste prijs vanaf {website_start}, gratis eerste gesprek.',
    h1: 'Website laten maken in Brugge',
    intro: 'Brugge trekt het hele jaar bezoekers uit binnen- en buitenland, en heeft daarnaast een stevige lokale economie van winkels, vakmensen en dienstverleners. Voor veel Brugse zaken is de website de eerste kennismaking: vaak nog voor de bezoeker in de stad is.',
    secties: [
      { h2: 'Meertalig is in Brugge geen luxe', p: [
        'Werk je met toeristen, dan zoeken je klanten in het Engels, Frans of Duits. Een website met aparte taalversies en correcte hreflang-tags zorgt dat Google elke bezoeker de juiste taal toont. Voor horeca en logies zijn duidelijke openingsuren, een menukaart en een reservatieknop het belangrijkst.',
      ] },
      { h2: 'Ook gevonden door de Bruggelingen zelf', p: [
        'Bedien je vooral inwoners van Brugge, Sint-Kruis, Assebroek of Sint-Andries, dan draait het om lokale zichtbaarheid: een volledig Google Bedrijfsprofiel, reviews en een website die duidelijk zegt waar je actief bent.',
      ] },
    ],
    faq: [
      { v: 'Kunnen jullie een website in meerdere talen maken?', a: 'Ja, in het Nederlands, Frans en Engels, met aparte URL’s per taal zodat elke versie in Google kan verschijnen.' },
      { v: 'Komen jullie naar Brugge?', a: 'We werken vooral online. Een afspraak ter plaatse kan in overleg.' },
      { v: 'Wat kost een website voor een Brugse zaak?', a: 'De prijs hangt af van de omvang, niet van de stad: vanaf {website_start} voor een one-page site en {website_business} voor een bedrijfswebsite, exclusief btw.' },
    ],
    buren: ['website-laten-maken-gent', 'website-laten-maken-kortrijk', 'website-voor-restaurant'],
  },
  {
    slug: 'website-laten-maken-hasselt', stad: 'Hasselt', zoekwoord: 'website laten maken Hasselt',
    diensten: ['website', 'webshop', 'seo'],
    titel: 'Website laten maken in Hasselt & Limburg | DigitalDirect',
    beschrijving: 'Website of webshop laten maken in Hasselt of Limburg? Snelle, vindbare websites voor Limburgse ondernemers. Vaste prijs vanaf {website_start}, gratis gesprek.',
    h1: 'Website laten maken in Hasselt en Limburg',
    intro: 'Hasselt staat bekend als winkelstad, en heel Limburg heeft een sterk netwerk van familiebedrijven, vakmensen en kmo’s. Klanten zoeken hier steeds vaker eerst online: welke zaak is open, wat kost het, en wat zeggen anderen erover?',
    secties: [
      { h2: 'Van winkel naar online zichtbaar', p: [
        'Heb je een winkel, dan helpt een website met je aanbod, openingsuren en routebeschrijving om bezoekers naar je deur te krijgen. Wil je ook online verkopen, dan kan een webshop met afhalen in de winkel een goede eerste stap zijn: webshops starten vanaf {webshop_start} exclusief btw.',
      ] },
      { h2: 'Vindbaar in heel Limburg', p: [
        'Werk je in een ruimere regio, zoals Genk, Sint-Truiden, Diepenbeek of Zonhoven, dan beschrijven we op je website duidelijk je werkgebied. Zo begrijpt Google voor welke gemeenten je relevant bent.',
      ] },
    ],
    faq: [
      { v: 'Maken jullie ook webshops voor Limburgse winkels?', a: 'Ja, met Bancontact, correcte btw, verzending of afhalen in de winkel.' },
      { v: 'Werken jullie in heel Limburg?', a: 'Ja, we werken online voor heel Limburg en de rest van België.' },
      { v: 'Kan ik mijn website zelf aanpassen?', a: 'Ja, als je kiest voor een beheersysteem. Of je laat het ons doen via een onderhoudsabonnement vanaf {onderhoud_basis} per maand.' },
    ],
    buren: ['website-laten-maken-leuven', 'webshop-laten-maken-belgie', 'website-laten-maken-belgie'],
  },
  {
    slug: 'website-laten-maken-kortrijk', stad: 'Kortrijk', zoekwoord: 'website laten maken Kortrijk',
    diensten: ['website', 'webshop', 'seo'],
    titel: 'Website laten maken in Kortrijk | DigitalDirect',
    beschrijving: 'Website laten maken in Kortrijk of Zuid-West-Vlaanderen? Professionele websites in het Nederlands en Frans, vanaf {website_start}. Gratis eerste gesprek.',
    h1: 'Website laten maken in Kortrijk',
    intro: 'Kortrijk en Zuid-West-Vlaanderen zijn een regio van ondernemers, met veel familiebedrijven en een sterke maakindustrie. Door de ligging vlak bij Wallonië en Frankrijk werken veel bedrijven ook met Franstalige klanten.',
    secties: [
      { h2: 'Nederlands én Frans', p: [
        'Heb je klanten in Moeskroen, Doornik of Rijsel, dan is een volwaardige Franse versie van je website vaak de moeite waard. Niet automatisch vertaald, maar met eigen pagina’s en zoekwoorden, zodat Franstalige klanten je ook in Google vinden.',
      ] },
      { h2: 'Een website die aanvragen oplevert', p: [
        'Voor vakmensen en b2b-bedrijven is het doel meestal niet “mooi online staan”, maar aanvragen krijgen. Daarom bouwen we duidelijke dienstpagina’s, foto’s van echt werk en een eenvoudig offerteformulier.',
      ] },
    ],
    faq: [
      { v: 'Kunnen jullie mijn website in het Frans maken?', a: 'Ja, we bouwen sites in het Nederlands, Frans en Engels.' },
      { v: 'Hoeveel kost een bedrijfswebsite?', a: 'Een bedrijfswebsite tot 6 pagina’s kost {website_business}, exclusief btw.' },
      { v: 'Werken jullie ook voor b2b-bedrijven?', a: 'Ja. Naast websites maken we ook dashboards en automatiseringen voor bedrijven.' },
    ],
    buren: ['website-laten-maken-brugge', 'website-laten-maken-gent', 'website-voor-aannemer'],
  },
  {
    slug: 'website-laten-maken-aalst', stad: 'Aalst', zoekwoord: 'website laten maken Aalst',
    diensten: ['website', 'seo', 'onderhoud'],
    titel: 'Website laten maken in Aalst | DigitalDirect',
    beschrijving: 'Website laten maken in Aalst of de Denderstreek? Betaalbare, snelle websites voor lokale zaken en zelfstandigen. Vanaf {website_start}, gratis gesprek.',
    h1: 'Website laten maken in Aalst',
    intro: 'Aalst ligt centraal tussen Gent en Brussel, en veel zelfstandigen uit de Denderstreek werken voor klanten in beide richtingen. Een website die duidelijk zegt wat je doet en waar je actief bent, helpt om in die hele regio gevonden te worden.',
    secties: [
      { h2: 'Lokaal vindbaar in de Denderstreek', p: [
        'Mensen zoeken op hun eigen gemeente: Erembodegem, Hofstade, Lede, Denderleeuw of Ninove. Een duidelijke pagina over je werkgebied en een goed ingevuld Google Bedrijfsprofiel zorgen dat je daar opduikt.',
      ] },
      { h2: 'Betaalbaar starten', p: [
        'Je hoeft niet meteen een grote website te hebben. Een sterke one-page website vanaf {website_start} met je diensten, foto’s en contactgegevens is voor veel starters een goed begin. Later kan je uitbreiden.',
      ] },
    ],
    faq: [
      { v: 'Is een one-page website genoeg?', a: 'Voor veel starters wel. Wil je voor meerdere diensten gevonden worden, dan zijn aparte pagina’s per dienst beter.' },
      { v: 'Werken jullie ook in Ninove en Denderleeuw?', a: 'Ja, we werken online voor de hele regio en de rest van België.' },
      { v: 'Wat als ik later meer pagina’s wil?', a: 'Je kan altijd uitbreiden. We bouwen je site zo dat nieuwe pagina’s eenvoudig toe te voegen zijn.' },
    ],
    buren: ['website-laten-maken-gent', 'website-laten-maken-brussel', 'goedkope-website-laten-maken'],
  },
  {
    slug: 'website-laten-maken-sint-niklaas', stad: 'Sint-Niklaas', zoekwoord: 'website laten maken Sint-Niklaas',
    diensten: ['website', 'webshop', 'seo'],
    titel: 'Website laten maken in Sint-Niklaas & het Waasland | DigitalDirect',
    beschrijving: 'Website laten maken in Sint-Niklaas of het Waasland? Snelle, lokaal vindbare websites vanaf {website_start}. Vaste prijs en gratis eerste gesprek.',
    h1: 'Website laten maken in Sint-Niklaas en het Waasland',
    intro: 'Sint-Niklaas heeft een van de grootste marktpleinen van België en een levendig centrum met winkels en horeca. In het Waasland — Beveren, Temse, Lokeren, Stekene — werken veel zelfstandigen voor een regionale klantenkring die eerst online kijkt.',
    secties: [
      { h2: 'Voor winkels en horeca in het centrum', p: [
        'Bezoekers willen weten wanneer je open bent, wat je aanbiedt en hoe ze je bereiken. Een website met die basis, een klikbaar telefoonnummer en een link naar Google Maps maakt het verschil tussen een bezoek en een gemiste klant.',
      ] },
      { h2: 'Voor vakmensen in het hele Waasland', p: [
        'Werk je bij klanten thuis, dan wil je gevonden worden in alle gemeenten waar je werkt. We bouwen een duidelijke werkgebiedpagina en koppelen je site aan je Google Bedrijfsprofiel.',
      ] },
    ],
    faq: [
      { v: 'Kunnen klanten via mijn website een afspraak boeken?', a: 'Ja, we kunnen een boekingssysteem toevoegen zodat klanten zelf een moment kiezen.' },
      { v: 'Werken jullie in Lokeren en Beveren?', a: 'Ja, in het hele Waasland en de rest van België, online of in overleg ter plaatse.' },
      { v: 'Wat kost een website?', a: 'Vanaf {website_start} voor een one-page site en {website_business} voor een bedrijfswebsite, exclusief btw.' },
    ],
    buren: ['website-laten-maken-antwerpen', 'website-laten-maken-gent', 'website-voor-kapper'],
  },
  {
    slug: 'website-laten-maken-lier', stad: 'Lier', zoekwoord: 'website laten maken Lier',
    diensten: ['website', 'seo', 'onderhoud'],
    titel: 'Website laten maken in Lier | DigitalDirect',
    beschrijving: 'Website laten maken in Lier, Duffel of Nijlen? Betaalbare, mobielvriendelijke websites voor lokale zaken, vanaf {website_start}. Gratis eerste gesprek.',
    h1: 'Website laten maken in Lier',
    intro: 'Lier is een gezellige stad met veel kleine zaken, horeca en vakmensen, en ligt vlak bij Antwerpen en Mechelen. Juist daardoor is de concurrentie in Google groter dan je denkt: klanten vergelijken jou met zaken uit de hele regio.',
    secties: [
      { h2: 'Opvallen tussen Antwerpen en Mechelen', p: [
        'Een duidelijke, snelle website met echte foto’s van je zaak en een volledig Google Bedrijfsprofiel helpt om lokaal boven grotere spelers uit te komen. Mensen kiezen graag voor een zaak in hun eigen buurt, als ze die tenminste vinden.',
      ] },
      { h2: 'Wat je concreet krijgt', lijst: [
        'Een mobielvriendelijke website met je diensten, openingsuren en contact.',
        'Een klikbaar telefoonnummer en WhatsApp-knop.',
        'Basis-SEO en koppeling met Google Search Console.',
        'Een vaste prijs vooraf, vanaf {website_start} exclusief btw.',
      ] },
    ],
    faq: [
      { v: 'Werken jullie ook in Duffel, Nijlen en Kessel?', a: 'Ja, in de hele regio en de rest van België.' },
      { v: 'Hoe snel staat mijn website online?', a: 'Een eenvoudige website meestal binnen één tot twee weken, zodra teksten en foto’s klaar zijn.' },
      { v: 'Kan ik later een webshop toevoegen?', a: 'Ja, webshops starten vanaf {webshop_start} exclusief btw.' },
    ],
    buren: ['website-laten-maken-antwerpen', 'website-laten-maken-mechelen', 'website-laten-maken-turnhout'],
  },
  {
    slug: 'website-laten-maken-turnhout', stad: 'Turnhout', zoekwoord: 'website laten maken Turnhout',
    diensten: ['website', 'webshop', 'seo'],
    titel: 'Website laten maken in Turnhout & de Kempen | DigitalDirect',
    beschrijving: 'Website laten maken in Turnhout of de Kempen? Snelle, vindbare websites voor Kempense ondernemers, vanaf {website_start}. Vaste prijs, gratis gesprek.',
    h1: 'Website laten maken in Turnhout en de Kempen',
    intro: 'Turnhout, de speelkaartenstad, is het centrum van de Noorderkempen. Veel bedrijven hier bedienen klanten in een groot gebied, van Geel en Mol tot Herentals en over de grens met Nederland.',
    secties: [
      { h2: 'Gevonden in een uitgestrekte regio', p: [
        'In de Kempen rijden klanten vaak verder voor een goede vakman of zaak. Dat betekent ook dat ze vergelijken. Een website met duidelijke diensten, je werkgebied en echte foto’s van je werk geeft vertrouwen voor ze bellen.',
      ] },
      { h2: 'Klanten uit Nederland?', p: [
        'Werk je ook voor Nederlandse klanten, dan houden we rekening met hun zoekgedrag en woordgebruik, en vermelden we duidelijk of je over de grens werkt.',
      ] },
    ],
    faq: [
      { v: 'Werken jullie in de hele Kempen?', a: 'Ja, online voor de hele Kempen en de rest van België.' },
      { v: 'Kunnen jullie ook een webshop maken?', a: 'Ja, met Bancontact en correcte btw, vanaf {webshop_start} exclusief btw.' },
      { v: 'Wat kost onderhoud?', a: 'Onderhoud start vanaf {onderhoud_basis} per maand, maandelijks opzegbaar.' },
    ],
    buren: ['website-laten-maken-lier', 'website-laten-maken-antwerpen', 'website-laten-maken-belgie'],
  },

  // ---------- Sectoren
  {
    slug: 'website-voor-taxibedrijf', stad: null, sector: true, kort: 'Website voor een taxibedrijf', zoekwoord: 'website taxibedrijf',
    diensten: ['website', 'seo', 'automatisering'],
    titel: 'Website voor je taxibedrijf met online ritten boeken | DigitalDirect',
    beschrijving: 'Website voor een taxibedrijf laten maken? Met online ritaanvraag, luchthavenvervoer, WhatsApp-knop en lokale SEO. We bouwden al meerdere taxisites. Vanaf {website_start}.',
    h1: 'Website voor je taxibedrijf',
    intro: 'Taxi’s zijn een van de sectoren die we het best kennen: we bouwden al websites voor meerdere taxibedrijven in de regio Antwerpen. Je ziet ze op onze projectenpagina. Een goede taxisite moet vooral één ding doen: van een zoekopdracht zo snel mogelijk een rit maken.',
    secties: [
      { h2: 'Wat een taxiwebsite nodig heeft', lijst: [
        'Een grote belknop en WhatsApp-knop, bovenaan en altijd zichtbaar op de gsm.',
        'Een eenvoudig formulier om een rit vooraf aan te vragen, ook voor de luchthaven.',
        'Duidelijke informatie over prijzen of hoe de prijs berekend wordt.',
        'Pagina’s voor je belangrijkste ritten, zoals Zaventem of Schiphol, en je werkgebied.',
        'Meertalig voor toeristen en zakenreizigers.',
      ] },
      { h2: 'Gevonden worden als mensen “taxi” zoeken', p: [
        'Wie een taxi zoekt, zoekt meestal op de gsm en wil meteen bellen. Daarom zijn snelheid, je Google Bedrijfsprofiel met reviews en lokale pagina’s het belangrijkst. We zorgen dat je naam, nummer en werkgebied overal hetzelfde zijn.',
      ] },
    ],
    faq: [
      { v: 'Kunnen klanten online een rit boeken?', a: 'Ja, via een ritaanvraagformulier dat bij jou binnenkomt per e-mail of melding. Een volledig boekingssysteem met betaling kan ook.' },
      { v: 'Hebben jullie al taxisites gemaakt?', a: 'Ja, meerdere. Je vindt ze op onze projectenpagina.' },
      { v: 'Wat kost een taxiwebsite?', a: 'Een one-page site kost {website_start}, een site met aparte pagina’s voor ritten en regio’s {website_business}, exclusief btw.' },
    ],
    buren: ['website-laten-maken-antwerpen', 'website-voor-restaurant', 'website-laten-maken-belgie'],
  },
  {
    slug: 'website-voor-kapper', stad: null, sector: true, kort: 'Website voor een kapper', zoekwoord: 'website kapper',
    diensten: ['website', 'seo', 'onderhoud'],
    titel: 'Website voor je kapsalon met online afspraken | DigitalDirect',
    beschrijving: 'Website voor je kapsalon of barbershop laten maken? Met online afspraken, prijslijst, foto’s en lokale vindbaarheid. Vanaf {website_start}, gratis gesprek.',
    h1: 'Website voor je kapsalon of barbershop',
    intro: 'Klanten kiezen een kapper op basis van foto’s, reviews en hoe makkelijk ze een afspraak kunnen maken. Een website die dat goed toont, werkt dag en nacht voor je, ook als je met je handen in het haar van een klant zit.',
    secties: [
      { h2: 'Wat je kapperswebsite moet tonen', lijst: [
        'Je behandelingen met duidelijke prijzen.',
        'Echte foto’s van je salon en je werk (geen stockfoto’s).',
        'Online een afspraak maken, of een directe link naar je boekingsapp.',
        'Openingsuren, adres, parkeren en een klikbare route.',
        'Een link naar je Instagram, waar je nieuwste werk staat.',
      ] },
      { h2: 'Minder telefoon, meer knippen', p: [
        'Met online afspraken krijg je minder telefoontjes tijdens het werk en kunnen klanten ook ’s avonds boeken. Je krijgt een melding van elke nieuwe afspraak.',
      ] },
    ],
    faq: [
      { v: 'Kan ik mijn bestaande boekingsapp gebruiken?', a: 'Ja, we koppelen je website aan je huidige boekingsapp, of we voorzien een eigen boekingsformulier.' },
      { v: 'Moet ik zelf foto’s maken?', a: 'Echte foto’s werken het best. Met een goede gsm en daglicht kom je al ver; we geven je tips.' },
      { v: 'Wat kost een kapperswebsite?', a: 'Vanaf {website_start} voor een one-page site, exclusief btw.' },
    ],
    buren: ['website-voor-schoonheidssalon', 'website-laten-maken-antwerpen', 'goedkope-website-laten-maken'],
  },
  {
    slug: 'website-voor-schoonheidssalon', stad: null, sector: true, kort: 'Website voor een schoonheidssalon', zoekwoord: 'website schoonheidssalon',
    diensten: ['website', 'seo', 'onderhoud'],
    titel: 'Website voor je schoonheidssalon of nagelstudio | DigitalDirect',
    beschrijving: 'Website voor je schoonheidssalon, nagelstudio of massagepraktijk? Met behandelingen, prijzen, online boeken en lokale SEO. Vanaf {website_start}.',
    h1: 'Website voor je schoonheidssalon of nagelstudio',
    intro: 'In de schoonheidssector kiezen klanten met hun ogen. Een rustige, verzorgde website met je behandelingen, prijzen en echte foto’s straalt dezelfde kwaliteit uit als je salon.',
    secties: [
      { h2: 'Wat klanten willen weten voor ze boeken', lijst: [
        'Welke behandelingen je aanbiedt, hoe lang ze duren en wat ze kosten.',
        'Wie je bent en welke producten je gebruikt.',
        'Of ze online kunnen boeken, en wat je annuleringsbeleid is.',
        'Waar je zit en hoe ze er geraken.',
      ] },
      { h2: 'Cadeaubonnen en terugkerende klanten', p: [
        'Met een eenvoudige webshop kan je cadeaubonnen online verkopen, wat rond feestdagen extra omzet kan opleveren. En met een nieuwsbrief houd je vaste klanten op de hoogte van nieuwe behandelingen.',
      ] },
    ],
    faq: [
      { v: 'Kan ik cadeaubonnen online verkopen?', a: 'Ja, met een kleine webshop met Bancontact.' },
      { v: 'Kunnen klanten online boeken?', a: 'Ja, via je bestaande boekingsapp of een eigen boekingsformulier.' },
      { v: 'Wat kost het?', a: 'Vanaf {website_start} voor een one-page site en {website_business} voor een site met aparte pagina’s per behandeling, exclusief btw.' },
    ],
    buren: ['website-voor-kapper', 'goedkope-website-laten-maken', 'website-laten-maken-belgie'],
  },
  {
    slug: 'website-voor-restaurant', stad: null, sector: true, kort: 'Website voor horeca', zoekwoord: 'website restaurant',
    diensten: ['website', 'seo', 'onderhoud'],
    titel: 'Website voor je restaurant, frituur of café | DigitalDirect',
    beschrijving: 'Website voor je restaurant, frituur, snackbar of café? Met menukaart, openingsuren, reservaties of bestellen en lokale vindbaarheid. Vanaf {website_start}.',
    h1: 'Website voor je restaurant, frituur of café',
    intro: 'Mensen die uit eten gaan of iets willen bestellen, beslissen snel. Ze willen op hun gsm meteen je menukaart, openingsuren en een manier om te reserveren of te bellen. Een trage of verouderde site kost je dan gasten.',
    secties: [
      { h2: 'De basis voor elke horecazaak', lijst: [
        'Een menukaart als gewone tekst (geen pdf), zodat Google ze kan lezen.',
        'Openingsuren die je eenvoudig zelf aanpast, ook bij vakantie.',
        'Reserveren of bestellen, of een duidelijke link naar je bestelplatform.',
        'Mooie foto’s van je gerechten en je zaak.',
        'Adres, parkeren en een klikbare route.',
      ] },
      { h2: 'Minder afhankelijk van bestelplatformen', p: [
        'Bestelplatformen rekenen per bestelling een commissie aan. Met eigen online bestellen via je website hou je meer over van elke bestelling, terwijl je het platform kan blijven gebruiken voor nieuwe klanten.',
      ] },
    ],
    faq: [
      { v: 'Kan ik mijn menukaart zelf aanpassen?', a: 'Ja, als je kiest voor een beheersysteem. Of we doen het voor je via onderhoud vanaf {onderhoud_basis} per maand.' },
      { v: 'Kunnen klanten online bestellen?', a: 'Ja, met een eenvoudige webshop voor afhalen of levering, vanaf {webshop_start} exclusief btw.' },
      { v: 'Maken jullie ook meertalige menukaarten?', a: 'Ja, in het Nederlands, Frans en Engels.' },
    ],
    buren: ['website-laten-maken-brugge', 'website-voor-taxibedrijf', 'website-laten-maken-belgie'],
  },
  {
    slug: 'website-voor-aannemer', stad: null, sector: true, kort: 'Website voor een aannemer', zoekwoord: 'website aannemer',
    diensten: ['website', 'seo', 'onderhoud'],
    titel: 'Website voor aannemers en vakmensen | DigitalDirect',
    beschrijving: 'Website voor je bouwbedrijf, schilder, loodgieter of elektricien? Met realisaties, werkgebied en offerteformulier, zodat je aanvragen krijgt. Vanaf {website_start}.',
    h1: 'Website voor aannemers en vakmensen',
    intro: 'Als vakman sta je op de werf, niet achter de computer. Je website moet dus voor je werken: tonen wat je kan, waar je werkt en het makkelijk maken om een offerte te vragen.',
    secties: [
      { h2: 'Wat een vakmanwebsite aanvragen oplevert', lijst: [
        'Foto’s van echte realisaties, liefst voor en na.',
        'Een aparte pagina per dienst, bijvoorbeeld badkamers, renovatie of dakwerken.',
        'Je werkgebied: in welke gemeenten je werkt.',
        'Een offerteformulier waar klanten foto’s en een omschrijving kunnen meesturen.',
        'Je erkenningen en verzekeringen, als je die hebt.',
      ] },
      { h2: 'Gevonden in je eigen regio', p: [
        'Klanten zoeken op “dakwerker + gemeente” of “badkamerrenovatie in de buurt”. Met pagina’s per dienst en een duidelijk werkgebied, plus een sterk Google Bedrijfsprofiel met reviews, kom je daar in beeld.',
      ] },
    ],
    faq: [
      { v: 'Ik heb weinig tijd. Wat moet ik zelf aanleveren?', a: 'Vooral foto’s van je werk en een lijst van je diensten. Teksten kunnen we voor je schrijven.' },
      { v: 'Krijg ik een melding bij een offerteaanvraag?', a: 'Ja, je krijgt elke aanvraag per e-mail, met alle details en foto’s.' },
      { v: 'Wat kost een website voor een aannemer?', a: 'Een bedrijfswebsite met pagina’s per dienst kost {website_business}, exclusief btw.' },
    ],
    buren: ['website-laten-maken-kortrijk', 'website-laten-maken-zelfstandige', 'website-laten-maken-belgie'],
  },

  // ---------- Thema’s
  {
    slug: 'goedkope-website-laten-maken', stad: null, kort: 'Goedkope website laten maken', zoekwoord: 'goedkope website laten maken',
    diensten: ['website', 'onderhoud', 'seo'],
    titel: 'Goedkope website laten maken vanaf {website_start} | DigitalDirect',
    beschrijving: 'Goedkope maar professionele website laten maken? Vanaf {website_start} excl. btw, met vaste prijs, snel en goed vindbaar in Google. Zonder verborgen kosten.',
    h1: 'Goedkope website laten maken, zonder dat het goedkoop oogt',
    intro: 'Een website laten maken hoeft geen duizenden euro’s te kosten. Bij DigitalDirect start je vanaf {website_start} exclusief btw voor een professionele one-page website. Goedkoop betekent bij ons: geen overbodige extra’s, wel goed gebouwd.',
    secties: [
      { h2: 'Hoe we de prijs laag houden', lijst: [
        'We bouwen efficiënt met vaste werkwijzen, in plaats van alles van nul te ontwerpen.',
        'Je betaalt alleen voor wat je nodig hebt: begin klein en breid later uit.',
        'Geen dure paginabouwers of plugins met jaarlijkse licenties.',
        'Een vaste prijs vooraf, zodat je nooit verrast wordt.',
      ] },
      { h2: 'Waar je bij een goedkope website op moet letten', p: [
        'Let bij elke goedkope aanbieder op wat er níet inbegrepen is: hosting, een eigen domeinnaam, aanpassingen achteraf, of de vraag of de website echt van jou is. Bij ons staat dat allemaal duidelijk in de offerte.',
        'Een goedkope website die traag is of niet werkt op de gsm, kost je uiteindelijk klanten. Daarom bouwen we elke website snel en mobielvriendelijk, ook de goedkoopste.',
      ] },
    ],
    faq: [
      { v: 'Wat is de goedkoopste website die jullie maken?', a: 'Een one-page website vanaf {website_start}, exclusief btw: één pagina met je diensten, foto’s en contactgegevens.' },
      { v: 'Zijn er nog andere kosten?', a: 'Je domeinnaam en hosting zijn kleine jaarlijkse kosten. Onderhoud is optioneel, vanaf {onderhoud_basis} per maand.' },
      { v: 'Is de website daarna van mij?', a: 'Ja, je website en je domeinnaam zijn van jou.' },
    ],
    buren: ['website-laten-maken-zelfstandige', 'website-laten-maken-belgie', 'website-voor-kapper'],
  },
  {
    slug: 'website-laten-maken-zelfstandige', stad: null, kort: 'Website voor zelfstandigen en starters', zoekwoord: 'website laten maken zelfstandige',
    diensten: ['website', 'seo', 'onderhoud'],
    titel: 'Website laten maken als zelfstandige of starter | DigitalDirect',
    beschrijving: 'Start je als zelfstandige of in bijberoep? Laat een professionele website maken vanaf {website_start}, met vaste prijs en hulp bij Google. Gratis eerste gesprek.',
    h1: 'Website voor zelfstandigen en starters',
    intro: 'Als starter heb je veel te doen en een beperkt budget. Een professionele website is dan een van de beste investeringen: het is de plek waar klanten je controleren voor ze je bellen.',
    secties: [
      { h2: 'Wat een starter echt nodig heeft', lijst: [
        'Een duidelijke pagina over wat je doet en voor wie.',
        'Je contactgegevens, een klikbaar telefoonnummer en een contactformulier.',
        'De wettelijke gegevens: je naam, adres en ondernemingsnummer.',
        'Een Google Bedrijfsprofiel dat naar je site linkt.',
      ] },
      { h2: 'Klein beginnen, later groeien', p: [
        'Begin met een one-page website vanaf {website_start}. Groeit je zaak, dan breiden we uit met aparte dienstpagina’s, een blog of een webshop. Je hoeft dus niet alles in één keer te betalen.',
      ] },
    ],
    faq: [
      { v: 'Ik start in bijberoep. Heb ik al een website nodig?', a: 'Een eenvoudige website helpt meteen om vertrouwen te wekken en gevonden te worden. Een one-page site is daarvoor vaak genoeg.' },
      { v: 'Moet mijn ondernemingsnummer op mijn website?', a: 'Ja, voor de meeste ondernemingen is dat verplicht, samen met je naam en adres.' },
      { v: 'Helpen jullie ook met Google?', a: 'Ja, we koppelen je site aan Google Search Console en helpen met je Google Bedrijfsprofiel.' },
    ],
    buren: ['goedkope-website-laten-maken', 'website-laten-maken-belgie', 'website-voor-aannemer'],
  },

  // ---------- Frans
  {
    slug: 'creation-site-internet-belgique', taal: 'fr', stad: null, hub: true, kort: 'Toute la Belgique', zoekwoord: 'création site internet Belgique',
    diensten: ['website', 'webshop', 'seo'],
    titel: 'Création de site internet en Belgique dès {website_start} | DigitalDirect',
    beschrijving: 'Création de site internet professionnel en Belgique dès {website_start} HTVA. Sites rapides, bien référencés sur Google, en français, néerlandais et anglais. Premier entretien gratuit.',
    h1: 'Création de site internet en Belgique',
    intro: 'Un site professionnel ne doit pas coûter une fortune. DigitalDirect crée des sites rapides et adaptés au mobile pour les indépendants et PME de toute la Belgique, dès {website_start} HTVA, avec un prix fixe annoncé à l’avance.',
    secties: [
      { h2: 'Ce que vous obtenez', lijst: [
        'Un site rapide qui fonctionne parfaitement sur smartphone, tablette et ordinateur.',
        'Une structure pensée pour Google : titres, contenu et référencement technique.',
        'En français, néerlandais et/ou anglais, avec des pages séparées par langue.',
        'Un prix fixe : Starter {website_start}, Business {website_business}, Premium {website_maatwerk} (HTVA).',
        'Maintenance dès {onderhoud_basis} par mois si vous le souhaitez, résiliable chaque mois.',
      ] },
      { h2: 'Comment ça se passe', p: [
        'Tout commence par un entretien gratuit ou une demande de devis. Nous définissons ce que votre site doit apporter : des appels, des demandes, des réservations ou des ventes. Vous recevez ensuite un devis clair.',
        'Pendant la création, vous voyez les versions intermédiaires et donnez votre avis. Le site est mis en ligne quand vous êtes satisfait, et nous le connectons à Google Search Console et à votre fiche Google.',
      ] },
    ],
    faq: [
      { v: 'Combien coûte la création d’un site internet ?', a: 'Chez DigitalDirect : {website_start} pour un site d’une page, {website_business} pour un site d’entreprise jusqu’à 6 pages et {website_maatwerk} pour un site jusqu’à 12 pages, HTVA.' },
      { v: 'Travaillez-vous en Wallonie et à Bruxelles ?', a: 'Oui, nous travaillons en ligne pour des clients en Wallonie, à Bruxelles et en Flandre.' },
      { v: 'Combien de temps faut-il ?', a: 'Un site simple est généralement en ligne en une à deux semaines, selon la disponibilité des textes et photos.' },
    ],
    buren: ['creation-site-web-bruxelles', 'creation-site-internet-liege', 'site-internet-pas-cher'],
  },
  {
    slug: 'creation-site-web-bruxelles', taal: 'fr', stad: 'Bruxelles', zoekwoord: 'création site web Bruxelles',
    diensten: ['website', 'webshop', 'seo'],
    titel: 'Création de site web à Bruxelles | DigitalDirect',
    beschrijving: 'Création de site web à Bruxelles : sites multilingues FR/NL/EN, rapides et bien référencés, dès {website_start} HTVA. Premier entretien gratuit.',
    h1: 'Création de site web à Bruxelles',
    intro: 'À Bruxelles, vos clients parlent français, néerlandais, anglais et bien d’autres langues. Un site multilingue bien construit vous permet de toucher tout ce public, avec une version dédiée pour chaque langue.',
    secties: [
      { h2: 'Un site vraiment multilingue', p: [
        'Nous créons chaque langue comme une version à part entière, avec ses propres URL, ses titres et ses descriptions pour Google. Les balises hreflang indiquent à Google quelle version montrer à quel visiteur.',
      ] },
      { h2: 'Visible dans votre commune', p: [
        'Les Bruxellois cherchent souvent par commune : Ixelles, Schaerbeek, Anderlecht, Uccle ou Etterbeek. Une fiche Google complète et une page claire sur votre zone d’activité vous aident à apparaître dans ces recherches locales.',
      ] },
    ],
    faq: [
      { v: 'Pouvez-vous créer un site en trois langues ?', a: 'Oui, en français, néerlandais et anglais.' },
      { v: 'Combien coûte un site web à Bruxelles ?', a: 'Le prix dépend de la taille du site : dès {website_start} pour un site d’une page, HTVA.' },
      { v: 'Vous déplacez-vous à Bruxelles ?', a: 'Nous travaillons surtout en ligne. Un rendez-vous sur place est possible selon les disponibilités.' },
    ],
    buren: ['creation-site-internet-belgique', 'site-internet-pas-cher', 'creation-site-internet-liege'],
  },
  {
    slug: 'creation-site-internet-liege', taal: 'fr', stad: 'Liège', zoekwoord: 'création site internet Liège',
    diensten: ['website', 'webshop', 'seo'],
    titel: 'Création de site internet à Liège | DigitalDirect',
    beschrijving: 'Création de site internet à Liège et en province de Liège : sites rapides et bien référencés pour indépendants et PME, dès {website_start} HTVA.',
    h1: 'Création de site internet à Liège',
    intro: 'Liège est la grande ville de l’est de la Wallonie, avec un tissu dense de commerces, d’artisans et de PME. Vos clients comparent en ligne avant d’appeler : votre site doit leur donner confiance en quelques secondes.',
    secties: [
      { h2: 'Un site qui apporte des demandes', p: [
        'Pour un artisan ou un prestataire de services, l’objectif est simple : recevoir des appels et des demandes de devis. Nous créons des pages claires par service, avec des photos de vos réalisations et un formulaire simple.',
      ] },
      { h2: 'Visible dans toute la province', p: [
        'Vous travaillez à Seraing, Herstal, Ans, Verviers ou plus loin ? Nous indiquons clairement votre zone d’activité pour que Google comprenne où vous êtes pertinent.',
      ] },
    ],
    faq: [
      { v: 'Travaillez-vous dans toute la province de Liège ?', a: 'Oui, en ligne, pour toute la province et le reste de la Belgique.' },
      { v: 'Créez-vous aussi des boutiques en ligne ?', a: 'Oui, avec Bancontact et une TVA correcte, dès {webshop_start} HTVA.' },
      { v: 'Combien coûte la maintenance ?', a: 'Dès {onderhoud_basis} par mois, résiliable chaque mois.' },
    ],
    buren: ['creation-site-internet-belgique', 'creation-site-web-bruxelles', 'site-internet-pas-cher'],
  },
  {
    slug: 'site-internet-pas-cher', taal: 'fr', stad: null, kort: 'Site internet pas cher', zoekwoord: 'site internet pas cher Belgique',
    diensten: ['website', 'onderhoud', 'seo'],
    titel: 'Site internet pas cher dès {website_start} en Belgique | DigitalDirect',
    beschrijving: 'Un site internet pas cher mais professionnel ? Dès {website_start} HTVA, prix fixe, rapide et bien référencé. Sans frais cachés.',
    h1: 'Un site internet pas cher, mais professionnel',
    intro: 'Créer un site ne doit pas coûter des milliers d’euros. Chez DigitalDirect, un site professionnel d’une page commence à {website_start} HTVA. Pas cher, chez nous, veut dire sans options inutiles, mais bien construit.',
    secties: [
      { h2: 'Comment nous gardons des prix bas', lijst: [
        'Nous travaillons avec des méthodes éprouvées au lieu de tout recréer de zéro.',
        'Vous ne payez que ce dont vous avez besoin : commencez petit et agrandissez ensuite.',
        'Pas de constructeurs de pages ou de plugins avec licences annuelles coûteuses.',
        'Un prix fixe annoncé à l’avance, sans surprise.',
      ] },
      { h2: 'À quoi faire attention', p: [
        'Chez tout prestataire bon marché, vérifiez ce qui n’est pas compris : l’hébergement, le nom de domaine, les modifications ou la propriété du site. Chez nous, tout est clairement indiqué dans le devis.',
      ] },
    ],
    faq: [
      { v: 'Quel est votre site le moins cher ?', a: 'Un site d’une page dès {website_start} HTVA, avec vos services, vos photos et vos coordonnées.' },
      { v: 'Y a-t-il d’autres frais ?', a: 'Le nom de domaine et l’hébergement sont de petits frais annuels. La maintenance est optionnelle, dès {onderhoud_basis} par mois.' },
      { v: 'Le site m’appartient-il ?', a: 'Oui, votre site et votre nom de domaine vous appartiennent.' },
    ],
    buren: ['creation-site-internet-belgique', 'creation-site-web-bruxelles', 'creation-boutique-en-ligne-belgique'],
  },
  {
    slug: 'creation-boutique-en-ligne-belgique', taal: 'fr', stad: null, kort: 'Boutique en ligne en Belgique', zoekwoord: 'création boutique en ligne Belgique',
    diensten: ['webshop', 'automatisering', 'seo'],
    titel: 'Création de boutique en ligne en Belgique dès {webshop_start} | DigitalDirect',
    beschrijving: 'Création de boutique en ligne pour la Belgique : Bancontact, TVA correcte, livraison bpost et droit de rétractation. Dès {webshop_start} HTVA.',
    h1: 'Création de boutique en ligne en Belgique',
    intro: 'Vendre en ligne en Belgique a ses particularités : Bancontact comme moyen de paiement, une TVA correcte, la livraison et le droit de rétractation de 14 jours. Nous créons des boutiques qui en tiennent compte dès le départ.',
    secties: [
      { h2: 'Ce qui est inclus', lijst: [
        'Paiement par Bancontact, carte et autres méthodes courantes.',
        'TVA belge correcte et factures conformes.',
        'Options de livraison et de retrait en magasin.',
        'Conditions générales et droit de rétractation clairement présentés.',
        'Starter jusqu’à 50 produits {webshop_start}, Business jusqu’à 250 produits {webshop_groei}, Premium jusqu’à 1 000 produits {webshop_maatwerk} (HTVA).',
      ] },
      { h2: 'Bilingue pour toute la Belgique', p: [
        'Pour vendre dans tout le pays, une boutique en français et en néerlandais est souvent un atout. Chaque langue a ses propres pages produits, référencées séparément sur Google.',
      ] },
    ],
    faq: [
      { v: 'Combien coûte une boutique en ligne ?', a: 'Dès {webshop_start} HTVA jusqu’à 50 produits.' },
      { v: 'Puis-je accepter Bancontact ?', a: 'Oui, Bancontact est intégré par défaut.' },
      { v: 'Puis-je gérer mes produits moi-même ?', a: 'Oui, vous gérez vos produits, stocks et commandes depuis un tableau de bord simple.' },
    ],
    buren: ['creation-site-internet-belgique', 'site-internet-pas-cher', 'creation-site-web-bruxelles'],
  },
];

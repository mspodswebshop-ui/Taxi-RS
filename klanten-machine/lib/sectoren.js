/**
 * De soorten bedrijven die de machine kan zoeken.
 *
 *   osm     OpenStreetMap-labels (sleutel=waarde) waarmee zulke zaken op de kaart staan
 *   google  zoektermen voor Google Maps; {stad} wordt vervangen door de stad
 *   naam    (optioneel) alleen zaken waarvan de naam of het label hierop past
 *   pijn    één zin over waarom telefonisch werken dit soort zaak tijd kost,
 *           voor het sjabloonbericht
 *
 * Een sector toevoegen = hier een regel bijschrijven.
 */
export const SECTOREN = [
  {
    id: "barber", naam: "Barbers en herenkappers",
    osm: ["shop=hairdresser", "shop=barber", "craft=hairdresser"],
    google: ["barber in {stad}", "herenkapper in {stad}"],
    naam_filter: /barb|fade|cuts?\b|heren|men'?s|gentle|blade|razor|trim|homme|scheer/i,
    tag_filter: /barber|male/i,
    pijn: "Dat betekent opnemen tussen twee knipbeurten door, en wie na sluitingstijd belt, boekt vaak ergens anders.",
  },
  {
    id: "kapper", naam: "Kapsalons",
    osm: ["shop=hairdresser", "craft=hairdresser"],
    google: ["kapsalon in {stad}", "kapper in {stad}"],
    pijn: "Dat betekent opnemen met de schaar in de hand, en wie na sluitingstijd belt, boekt vaak ergens anders.",
  },
  {
    id: "beauty", naam: "Schoonheidssalons en nagelstudio's",
    osm: ["shop=beauty", "shop=nails"],
    google: ["schoonheidssalon in {stad}", "nagelstudio in {stad}"],
    pijn: "Tijdens een behandeling kun je de telefoon niet opnemen, en een gemiste oproep is vaak een gemiste klant.",
  },
  {
    id: "massage", naam: "Massage en wellness",
    osm: ["shop=massage", "leisure=sauna", "amenity=spa"],
    google: ["massagesalon in {stad}", "wellness in {stad}"],
    pijn: "Tijdens een massage neem je niet op, en wie geen gehoor krijgt, belt meestal de volgende.",
  },
  {
    id: "tattoo", naam: "Tattoo- en piercingshops",
    osm: ["shop=tattoo", "shop=piercing"],
    google: ["tattooshop in {stad}"],
    pijn: "Wie aan het tatoeëren is, kan geen telefoon of DM's beantwoorden, en aanvragen blijven liggen.",
  },
  {
    id: "restaurant", naam: "Restaurants",
    osm: ["amenity=restaurant"],
    google: ["restaurant in {stad}"],
    pijn: "Tijdens de service rinkelt de telefoon voor reservaties, en wie 's avonds laat wil reserveren, kan niet.",
  },
  {
    id: "cafe", naam: "Cafés en brunchzaken",
    osm: ["amenity=cafe"],
    google: ["brunch in {stad}", "koffiebar in {stad}"],
    pijn: "Reservaties en vragen per telefoon kosten tijd achter de toog, net op de drukste momenten.",
  },
  {
    id: "garage", naam: "Garages en bandencentrales",
    osm: ["shop=car_repair", "shop=tyres"],
    google: ["garage in {stad}", "autogarage in {stad}"],
    pijn: "Elke afspraak voor een onderhoud of bandenwissel is een telefoontje terwijl je onder een auto ligt.",
  },
  {
    id: "fiets", naam: "Fietsenmakers",
    osm: ["shop=bicycle"],
    google: ["fietsenmaker in {stad}"],
    pijn: "Herstellingen inplannen per telefoon houdt je weg van de werkbank.",
  },
  {
    id: "fysio", naam: "Kinesitherapeuten en fysiotherapeuten",
    osm: ["healthcare=physiotherapist", "amenity=physiotherapist"],
    google: ["kinesitherapeut in {stad}", "fysiotherapeut in {stad}"],
    pijn: "Tijdens een behandeling neem je niet op, en patiënten moeten terugbellen tot ze iemand te pakken krijgen.",
  },
  {
    id: "tandarts", naam: "Tandartsen",
    osm: ["amenity=dentist", "healthcare=dentist"],
    google: ["tandarts in {stad}"],
    pijn: "Afspraken per telefoon betekenen een volle lijn 's ochtends en wachtende patiënten aan de balie.",
  },
  {
    id: "dierenarts", naam: "Dierenartsen",
    osm: ["amenity=veterinary"],
    google: ["dierenarts in {stad}"],
    pijn: "Routineafspraken per telefoon houden de lijn bezet voor wie echt dringend moet bellen.",
  },
  {
    id: "fitness", naam: "Fitness, yoga en personal trainers",
    osm: ["leisure=fitness_centre", "sport=yoga"],
    google: ["personal trainer in {stad}", "yoga in {stad}"],
    pijn: "Lessen en sessies inplannen via berichtjes en telefoontjes kost elke week uren.",
  },
  {
    id: "rijschool", naam: "Rijscholen",
    osm: ["amenity=driving_school"],
    google: ["rijschool in {stad}"],
    pijn: "Rijlessen inplannen per telefoon terwijl je zelf in de wagen zit, lukt maar half.",
  },
  {
    id: "vakman", naam: "Loodgieters, elektriciens en schilders",
    osm: ["craft=plumber", "craft=electrician", "craft=painter", "craft=hvac"],
    google: ["loodgieter in {stad}", "elektricien in {stad}"],
    pijn: "Aanvragen komen binnen terwijl je op een werf staat, en wie niet meteen antwoord krijgt, belt een ander.",
  },
  {
    id: "fotograaf", naam: "Fotografen",
    osm: ["craft=photographer", "shop=photo"],
    google: ["fotograaf in {stad}"],
    pijn: "Shoots inplannen via heen-en-weer mailen en bellen kost meer tijd dan nodig.",
  },
  {
    id: "winkel", naam: "Bakkers, bloemisten en buurtwinkels",
    osm: ["shop=bakery", "shop=florist", "shop=butcher", "shop=deli"],
    google: ["bakker in {stad}", "bloemist in {stad}"],
    pijn: "Bestellingen per telefoon opnemen terwijl er klanten in de winkel staan, gaat ten koste van beiden.",
  },
];

export const EIGEN = "eigen";

export function vindSector(id) {
  return SECTOREN.find((s) => s.id === id);
}

/**
 * Bouwt een sector uit een zelf getypte zoekterm, bv. "hondentrimsalon".
 * OpenStreetMap zoekt dan op de naam van de zaak; Google Maps op de term zelf.
 */
export function eigenSector(term) {
  const t = String(term || "").trim();
  return { id: EIGEN, naam: t, osm: [], naamZoek: t, google: [`${t} in {stad}`], pijn: "" };
}

/** Wat de machine zoekt binnen een sector. */
export const DOELEN = {
  boeken: "Boekt nog per telefoon",
  website: "Heeft geen website",
  alle: "Alle bedrijven",
};

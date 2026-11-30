import { test } from "node:test";
import assert from "node:assert/strict";
import { leesOverpass, voegSamen, overpassQuery } from "../lib/zoeker.js";
import { SECTOREN, vindSector, eigenSector } from "../lib/sectoren.js";

const els = { elements: [
  { type: "node", id: 1, tags: { shop: "hairdresser", hairdresser: "barber", name: "Fade Lab", "addr:street": "Kerkstraat", "addr:housenumber": "5", "addr:postcode": "2000", "addr:city": "Antwerpen", phone: "+32 3 123 45 67" } },
  { type: "way", id: 2, tags: { shop: "hairdresser", name: "Salon Lisa" } },
  { type: "node", id: 3, tags: { shop: "hairdresser" } },
] };

test("barbers: alleen herenkappers blijven over", () => {
  const leads = leesOverpass(els, "Antwerpen", vindSector("barber"));
  assert.deepEqual(leads.map((l) => l.naam), ["Fade Lab"]);
  assert.equal(leads[0].adres, "Kerkstraat 5, 2000 Antwerpen");
  assert.equal(leads[0].sector, "Barbers en herenkappers");
});

test("kapsalons: alle kappers met een naam", () => {
  assert.equal(leesOverpass(els, "Antwerpen", vindSector("kapper")).length, 2);
});

test("elke sector maakt een geldige query met zijn labels", () => {
  for (const s of SECTOREN) {
    const q = overpassQuery("Gent", s);
    for (const tag of s.osm) assert.ok(q.includes(`["${tag.split("=")[0]}"="${tag.split("=")[1]}"]`), `${s.id} ${tag}`);
    assert.ok(s.google.every((g) => g.includes("{stad}")), s.id);
  }
});

test("zelf getypte sector zoekt op naam", () => {
  const q = overpassQuery("Gent", eigenSector('honden"trim'));
  assert.match(q, /nwr\["name"~"honden\\"trim",i\]/);
});

test("voegt hetzelfde bedrijf uit twee bronnen samen op telefoonnummer", () => {
  const r = voegSamen([
    [{ id: "a", bron: "OpenStreetMap", naam: "Fade Lab", telefoon: "+32 3 123 45 67", website: "", email: "" }],
    [{ id: "b", bron: "Google", naam: "FADE LAB Antwerpen", telefoon: "03 123 45 67", website: "https://fadelab.be", email: "" }],
  ]);
  assert.equal(r.length, 1);
  assert.equal(r[0].website, "https://fadelab.be");
  assert.equal(r[0].bron, "OpenStreetMap + Google");
});

test("de query ontsnapt rare tekens in de stadsnaam", () => {
  assert.match(overpassQuery('Sint-Niklaas"', vindSector("garage")), /Sint-Niklaas\\"/);
});

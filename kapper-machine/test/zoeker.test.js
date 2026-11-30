import { test } from "node:test";
import assert from "node:assert/strict";
import { leesOverpass, voegSamen, overpassQuery } from "../lib/zoeker.js";

test("leest Overpass-uitvoer", () => {
  const leads = leesOverpass({ elements: [
    { type: "node", id: 1, tags: { shop: "hairdresser", hairdresser: "barber", name: "Fade Lab", "addr:street": "Kerkstraat", "addr:housenumber": "5", "addr:postcode": "2000", "addr:city": "Antwerpen", phone: "+32 3 123 45 67" } },
    { type: "way", id: 2, tags: { shop: "hairdresser", name: "Salon Lisa" } },
    { type: "node", id: 3, tags: { shop: "hairdresser" } },
  ] }, "Antwerpen");
  assert.equal(leads.length, 2);
  assert.equal(leads[0].adres, "Kerkstraat 5, 2000 Antwerpen");
  assert.equal(leads[0].barber, true);
  assert.equal(leads[1].barber, false);
});

test("voegt dezelfde zaak uit twee bronnen samen op telefoonnummer", () => {
  const r = voegSamen([
    [{ id: "a", bron: "OpenStreetMap", naam: "Fade Lab", telefoon: "+32 3 123 45 67", website: "", email: "" }],
    [{ id: "b", bron: "Google", naam: "FADE LAB Antwerpen", telefoon: "03 123 45 67", website: "https://fadelab.be", email: "" }],
  ]);
  assert.equal(r.length, 1);
  assert.equal(r[0].website, "https://fadelab.be");
  assert.equal(r[0].bron, "OpenStreetMap + Google");
});

test("de query ontsnapt rare tekens in de stadsnaam", () => {
  assert.match(overpassQuery('Sint-Niklaas"'), /Sint-Niklaas\\"/);
});

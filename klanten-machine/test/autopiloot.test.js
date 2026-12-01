import { test } from "node:test";
import assert from "node:assert/strict";
import { zoekopdrachten, volgendeOpdracht, binnenVenster } from "../lib/autopiloot.js";

const ins = { autoSectoren: "barber,restaurant,bestaat-niet", autoSteden: "Antwerpen\n\n Mechelen ", autoDoel: "boeken" };

test("maakt elke sector in elke stad, eerst stad per stad", () => {
  const z = zoekopdrachten(ins);
  assert.deepEqual(z.map((x) => `${x.sector}@${x.stad}`), ["barber@Antwerpen", "restaurant@Antwerpen", "barber@Mechelen", "restaurant@Mechelen"]);
});

test("gaat verder waar hij gebleven was, en stopt als alles gedaan is", () => {
  const alle = zoekopdrachten(ins).map((x) => x.sleutel);
  assert.equal(volgendeOpdracht(ins, alle.slice(0, 1)).stad, "Antwerpen");
  assert.equal(volgendeOpdracht(ins, alle.slice(0, 2)).stad, "Mechelen");
  assert.equal(volgendeOpdracht(ins, alle), null);
  assert.equal(volgendeOpdracht({}, []), null);
});

test("verzendt alleen op werkdagen tijdens de kantooruren in België", () => {
  assert.equal(binnenVenster(new Date("2026-12-01T09:00:00Z")), true); // dinsdag 10:00
  assert.equal(binnenVenster(new Date("2026-12-01T05:00:00Z")), false); // dinsdag 06:00
  assert.equal(binnenVenster(new Date("2026-12-01T17:30:00Z")), false); // dinsdag 18:30
  assert.equal(binnenVenster(new Date("2026-12-05T10:00:00Z")), false); // zaterdag
  assert.equal(binnenVenster(new Date("2026-12-05T10:00:00Z"), { dagen: "1-6" }), true);
  assert.equal(binnenVenster(new Date("2026-07-01T16:30:00Z")), false); // zomertijd: 18:30
});

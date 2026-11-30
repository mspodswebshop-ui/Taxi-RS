import { test } from "node:test";
import assert from "node:assert/strict";
import { sjabloonBericht, standaardInstellingen, whatsappNummer } from "../lib/schrijver.js";
import { volledigeTekst, afmeldToken, controleerToken } from "../lib/verzender.js";

const ins = { ...standaardInstellingen(), naam: "Mo", bedrijf: "Boekbaar", demoLink: "https://demo.be" };
const lead = { id: "osm-node-1", naam: "Fade Lab", adres: "Kerkstraat 5, 2000 Antwerpen", stad: "Antwerpen", kenmerk: "bellen", pijn: "Opnemen tussen twee knipbeurten door." };

test("sjabloon vult bedrijf, straat, wat we zagen, prijs en demo in", () => {
  const b = sjabloonBericht(lead, ins);
  assert.match(b.bericht, /afspraken bij jullie nog telefonisch gaan\. Opnemen tussen/);
  assert.match(b.onderwerp, /Fade Lab/);
  assert.match(b.bericht, /in de Kerkstraat 5/);
  assert.match(b.bericht, /€200/);
  assert.match(b.bericht, /https:\/\/demo\.be/);
  assert.match(b.bericht, /Mo\nBoekbaar/);
});

test("elke mail krijgt een werkende afmeldlink", () => {
  const t = volledigeTekst({ ...lead, bericht: "Hallo" });
  const m = t.match(/afmelden\?id=([^&]+)&t=(\w+)/);
  assert.ok(m);
  assert.ok(controleerToken(decodeURIComponent(m[1]), m[2]));
  assert.ok(!controleerToken("ander-id", m[2]));
  assert.equal(afmeldToken("x").length, 24);
});

test("telefoonnummers voor WhatsApp", () => {
  assert.equal(whatsappNummer("03 123 45 67"), "3231234567");
  assert.equal(whatsappNummer("+32 470 12 34 56"), "32470123456");
  assert.equal(whatsappNummer("0031 6 1234 5678"), "31612345678");
  assert.equal(whatsappNummer("06 1234 5678", "31"), "31612345678");
  assert.equal(whatsappNummer(""), "");
});

test("sjabloon zonder iets bijzonders blijft een nette zin", () => {
  const b = sjabloonBericht({ naam: "Garage Peeters", stad: "Gent", kenmerk: "online" }, ins);
  assert.match(b.bericht, /Ik kwam Garage Peeters in Gent tegen\.\n/);
});

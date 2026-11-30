import { test } from "node:test";
import assert from "node:assert/strict";
import { analyseerHtml, vindEmails, classificeer, isSocialeMedia, vindContactLink, inDoelgroep } from "../lib/website.js";

test("herkent een boekingsplatform", () => {
  const a = analyseerHtml('<a href="https://widget.salonized.com/xyz">Afspraak</a>');
  assert.deepEqual(a.platformen, ["Salonized"]);
  assert.equal(classificeer({ website: "https://x.be", analyse: a }).boeking, "online");
});

test("herkent 'boek online' als tekst", () => {
  const a = analyseerHtml("<button>Boek nu online</button>");
  assert.equal(classificeer({ website: "https://x.be", analyse: a }).boeking, "online");
});

test("website die zegt 'bel ons' is doelgroep", () => {
  const a = analyseerHtml("<p>Bel ons voor een afspraak: 03 123 45 67</p>");
  const r = classificeer({ website: "https://x.be", analyse: a });
  assert.equal(r.boeking, "telefoon");
  assert.match(r.reden, /bel/i);
});

test("geen website of alleen Instagram is doelgroep", () => {
  assert.equal(classificeer({ website: "" }).boeking, "telefoon");
  assert.equal(classificeer({ website: "https://www.instagram.com/fadelab" }).boeking, "telefoon");
  assert.ok(isSocialeMedia("facebook.com/kapper"));
  assert.ok(!isSocialeMedia("https://kapper.be"));
});

test("onbereikbare website is onbekend, niet doelgroep", () => {
  assert.equal(classificeer({ website: "https://x.be", fout: "time-out" }).boeking, "onbekend");
});

test("vindt e-mailadressen, ook verstopt, en zet het eigen domein eerst", () => {
  const html = 'info@gmail.com <a href="mailto:Hallo@Kapper.be">mail</a> logo@2x.png  jan [at] kapper [dot] be  x@sentry.io';
  const e = vindEmails(html, "https://www.kapper.be");
  assert.equal(e[0].endsWith("@kapper.be"), true);
  assert.ok(e.includes("info@gmail.com"));
  assert.ok(e.includes("jan@kapper.be"));
  assert.ok(!e.some((x) => x.includes("png") || x.includes("sentry")));
});

test("vindt de contactpagina op dezelfde site", () => {
  const html = '<a href="https://facebook.com/contact">fb</a><a href="/contact">Contact</a>';
  assert.equal(vindContactLink(html, "https://kapper.be/"), "https://kapper.be/contact");
});

test("herkent reservatiesystemen van restaurants", () => {
  const a = analyseerHtml('<iframe src="https://www.resengo.com/widget"></iframe>');
  assert.deepEqual(a.platformen, ["Resengo"]);
  assert.equal(analyseerHtml("<a>Reserveer online</a>").onlineTekst, true);
});

test("doelgroep hangt af van wat je zoekt", () => {
  const zonderSite = classificeer({ website: "" });
  const siteZonderBoeking = classificeer({ website: "https://x.be", analyse: analyseerHtml("<p>Welkom</p>") });
  const online = classificeer({ website: "https://x.be", analyse: analyseerHtml("calendly.com/x") });
  assert.equal(inDoelgroep(zonderSite, "website"), true);
  assert.equal(inDoelgroep(siteZonderBoeking, "website"), false);
  assert.equal(inDoelgroep(siteZonderBoeking, "boeken"), true);
  assert.equal(inDoelgroep(online, "boeken"), false);
  assert.equal(inDoelgroep(online, "alle"), true);
});

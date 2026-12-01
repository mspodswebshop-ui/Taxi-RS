import { test } from "node:test";
import assert from "node:assert/strict";
import { verstuur, verzendWijze } from "../lib/verzender.js";

test("verstuurt via Brevo met afmeldlink, zonder SMTP", async () => {
  process.env.BREVO_API_KEY = "test-sleutel";
  process.env.AFZENDER_EMAIL = "mo@boekbaar.be";
  process.env.RENDER_EXTERNAL_URL = "https://klanten.onrender.com";
  const echt = globalThis.fetch;
  let verzoek;
  globalThis.fetch = async (url, opts) => {
    verzoek = { url, opts, body: JSON.parse(opts.body) };
    return new Response(JSON.stringify({ messageId: "<abc@brevo>" }), { status: 201 });
  };
  try {
    assert.equal(verzendWijze(), "Brevo");
    const r = await verstuur({ id: "osm-node-1", email: "info@zaak.be", onderwerp: "Hallo", bericht: "Tekst" }, { naam: "Mo", taal: "nl" });
    assert.equal(r.messageId, "<abc@brevo>");
    assert.equal(verzoek.url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(verzoek.opts.headers["api-key"], "test-sleutel");
    assert.deepEqual(verzoek.body.sender, { email: "mo@boekbaar.be", name: "Mo" });
    assert.deepEqual(verzoek.body.to, [{ email: "info@zaak.be" }]);
    assert.match(verzoek.body.textContent, /^Tekst\n\n--\nLiever geen berichten meer\?.*https:\/\/klanten\.onrender\.com\/afmelden\?id=osm-node-1&t=\w+$/s);

    globalThis.fetch = async () => new Response(JSON.stringify({ message: "sender not valid" }), { status: 400 });
    await assert.rejects(verstuur({ id: "x", email: "a@b.be", onderwerp: "o", bericht: "b" }, {}), /Brevo: sender not valid/);
  } finally {
    globalThis.fetch = echt;
    delete process.env.BREVO_API_KEY;
  }
});

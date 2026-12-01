import { test } from "node:test";
import assert from "node:assert/strict";

process.env.OVERPASS_URL = "https://overpass.test/api/interpreter";
const { zoekBedrijven } = await import("../lib/zoeker.js");
const { vindSector } = await import("../lib/sectoren.js");

test("een time-out van Overpass is een fout, geen '0 gevonden'", async () => {
  const echt = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ elements: [], remark: "runtime error: Query timed out in \"query\" at line 3 after 91 seconds." }), { status: 200 });
  try {
    await assert.rejects(zoekBedrijven("Antwerpen", vindSector("barber")), /timed out/);
  } finally {
    globalThis.fetch = echt;
  }
});

test("stuurt een herkenbare User-Agent mee en leest de resultaten", async () => {
  const echt = globalThis.fetch;
  let headers;
  globalThis.fetch = async (_url, opts) => {
    headers = opts.headers;
    return new Response(JSON.stringify({ elements: [{ type: "node", id: 1, tags: { shop: "barber", name: "Fade Lab" } }] }), { status: 200 });
  };
  try {
    const r = await zoekBedrijven("Antwerpen", vindSector("barber"));
    assert.equal(r.leads.length, 1);
    assert.match(headers["user-agent"], /KlantenMachine/);
  } finally {
    globalThis.fetch = echt;
  }
});

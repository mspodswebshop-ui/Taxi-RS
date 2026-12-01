/**
 * Verstuurt e-mails op een van twee manieren:
 *
 * - Brevo (BREVO_API_KEY): via HTTPS. Werkt ook op het gratis plan van Render,
 *   dat uitgaande SMTP kan blokkeren. Gratis tot 300 mails per dag.
 * - SMTP (SMTP_USER + SMTP_PASS): bijvoorbeeld Gmail met een app-wachtwoord.
 *
 * Zonder een van beide, of met VERZEND_TEST=1, gaat er niets echt weg: de mail
 * wordt alleen opgebouwd en in het logboek gezet.
 */
import crypto from "node:crypto";
import nodemailer from "nodemailer";

export function isTestmodus() {
  return process.env.VERZEND_TEST === "1" || (!process.env.SMTP_USER && !process.env.BREVO_API_KEY);
}

/** Is er een echte manier om te mailen ingesteld (Brevo of SMTP)? */
export function heeftVerzender() {
  return process.env.VERZEND_TEST !== "1" && Boolean(process.env.BREVO_API_KEY || process.env.SMTP_USER);
}

/**
 * Mag de wachtrij mails afhandelen? Online (productie) alleen met een echte
 * verzender: anders zou de machine bedrijven als "verstuurd" markeren zonder
 * dat er iets vertrok. Op je eigen computer mag het in testmodus.
 */
export function magVersturen() {
  return heeftVerzender() || process.env.VERZEND_TEST === "1" || process.env.NODE_ENV !== "production";
}

export function verzendWijze() {
  if (isTestmodus()) return "test";
  return process.env.BREVO_API_KEY ? "Brevo" : "SMTP";
}

function afzenderAdres() {
  return process.env.AFZENDER_EMAIL || process.env.SMTP_FROM || process.env.SMTP_USER || "test@localhost";
}

let transport;
function maakTransport() {
  if (isTestmodus()) return nodemailer.createTransport({ jsonTransport: true });
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

function geheim() {
  return process.env.AFMELD_GEHEIM || process.env.ADMIN_WACHTWOORD || "lokaal-geheim";
}

export function afmeldToken(id) {
  return crypto.createHmac("sha256", geheim()).update(String(id)).digest("hex").slice(0, 24);
}

export function controleerToken(id, token) {
  const juist = Buffer.from(afmeldToken(id));
  const gekregen = Buffer.from(String(token || ""));
  return juist.length === gekregen.length && crypto.timingSafeEqual(juist, gekregen);
}

export function afmeldLink(lead) {
  // Op Render zet Render zelf RENDER_EXTERNAL_URL; dan hoef je BASE_URL niet in te vullen.
  const basis = (process.env.BASE_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${basis}/afmelden?id=${encodeURIComponent(lead.id)}&t=${afmeldToken(lead.id)}`;
}

/** Volledige tekst zoals het bedrijf hem krijgt, met afmeldregel eronder. */
export function volledigeTekst(lead, taal = "nl") {
  const onder =
    taal === "en"
      ? `\n\n--\nRather not hear from me again? One click and you're off the list: ${afmeldLink(lead)}`
      : `\n\n--\nLiever geen berichten meer? Eén klik en je hoort niets meer van me: ${afmeldLink(lead)}`;
  return lead.bericht + onder;
}

async function verstuurBrevo(lead, ins) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: afzenderAdres(), ...(ins.naam && { name: ins.naam }) },
      to: [{ email: lead.email }],
      subject: lead.onderwerp,
      textContent: volledigeTekst(lead, ins.taal),
      headers: { "List-Unsubscribe": `<${afmeldLink(lead)}>` },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Brevo: ${data.message || "HTTP " + res.status}`);
  return { messageId: data.messageId, test: false };
}

export async function verstuur(lead, ins) {
  if (!isTestmodus() && process.env.BREVO_API_KEY) return verstuurBrevo(lead, ins);
  transport ??= maakTransport();
  const van = afzenderAdres();
  const info = await transport.sendMail({
    from: ins.naam ? `"${ins.naam.replace(/"/g, "")}" <${van}>` : van,
    to: lead.email,
    subject: lead.onderwerp,
    text: volledigeTekst(lead, ins.taal),
    headers: { "List-Unsubscribe": `<${afmeldLink(lead)}>` },
  });
  return { messageId: info.messageId, test: isTestmodus() };
}

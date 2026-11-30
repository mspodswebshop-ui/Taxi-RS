/**
 * Verstuurt e-mails via SMTP (bijvoorbeeld Gmail met een app-wachtwoord).
 * Met VERZEND_TEST=1 gaat er niets echt weg: de mail wordt alleen opgebouwd
 * en in het logboek gezet. Handig om alles eerst droog te testen.
 */
import crypto from "node:crypto";
import nodemailer from "nodemailer";

export function isTestmodus() {
  return process.env.VERZEND_TEST === "1" || !process.env.SMTP_USER;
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
  const basis = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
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

export async function verstuur(lead, ins) {
  transport ??= maakTransport();
  const van = process.env.SMTP_FROM || process.env.SMTP_USER || "test@localhost";
  const info = await transport.sendMail({
    from: ins.naam ? `"${ins.naam.replace(/"/g, "")}" <${van}>` : van,
    to: lead.email,
    subject: lead.onderwerp,
    text: volledigeTekst(lead, ins.taal),
    headers: { "List-Unsubscribe": `<${afmeldLink(lead)}>` },
  });
  return { messageId: info.messageId, test: isTestmodus() };
}

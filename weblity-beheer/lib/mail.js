// E-mail bij een nieuwe aanvraag, via Resend (https://resend.com, gratis tot 3.000 mails/maand).
// In te stellen via Beheer → Instellingen → Koppelingen (of als omgevingsvariabelen):
// RESEND_API_KEY, MAIL_FROM (bv. "DigitalDirect <meldingen@jouwdomein.be>"), MAIL_TO (jouw adres).
// Zonder sleutel wordt er niets verstuurd; de pushmelding werkt dan nog wel.
import { cfg } from './config.js';

export const mailAan = () => Boolean(cfg('RESEND_API_KEY') && cfg('MAIL_FROM') && cfg('MAIL_TO'));
export const mailStatus = () => mailAan()
  ? { gekoppeld: true, naar: cfg('MAIL_TO').replace(/(^.)[^@]*(@)/, '$1…$2') }
  : { gekoppeld: false, reden: 'Resend-sleutel, afzender of ontvanger ontbreekt' };

export async function stuurMail({ onderwerp, tekst, antwoordAan }) {
  if (!mailAan()) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: cfg('MAIL_FROM'), to: cfg('MAIL_TO').split(',').map(s => s.trim()).filter(Boolean),
      subject: onderwerp.slice(0, 180), text: tekst,
      ...(antwoordAan ? { reply_to: antwoordAan } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error('Resend gaf fout ' + r.status + ': ' + (await r.text()).slice(0, 200));
  return true;
}

// Mail naar een klant (bv. de bevestiging van een boeking). Resend laat met de testafzender
// "onboarding@resend.dev" alleen mails naar je eigen adres toe; daarvoor moet je eigen domein
// eerst in Resend geverifieerd zijn en als afzender ingesteld staan.
export const klantMailMogelijk = () => Boolean(cfg('RESEND_API_KEY') && cfg('MAIL_FROM') && !/@resend\.dev>?$/i.test(cfg('MAIL_FROM').trim()));

export async function stuurKlantMail({ aan, onderwerp, html, tekst, bijlagen, voorbeeld = false }) {
  // Een voorbeeld gaat naar je eigen adres en mag dus ook met de testafzender.
  if (!aan || !(voorbeeld ? mailAan() : klantMailMogelijk())) return false;
  const antwoord = cfg('MAIL_TO').split(',').map(s => s.trim()).filter(Boolean)[0];
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: cfg('MAIL_FROM'), to: [aan], subject: onderwerp.slice(0, 180), html, text: tekst,
      ...(antwoord ? { reply_to: antwoord } : {}), ...(bijlagen?.length ? { attachments: bijlagen } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error('Resend gaf fout ' + r.status + ': ' + (await r.text()).slice(0, 200));
  return true;
}

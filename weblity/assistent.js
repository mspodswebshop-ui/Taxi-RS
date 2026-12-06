// Weblity — de AI-assistent rechtsonder (alle pagina's).
// Praat met /api/assistent op de server van weblity-beheer, die de Claude API
// aanroept. Het antwoord stroomt woord per woord binnen. Staat de assistent op
// de server uit (geen API-sleutel), dan verdwijnt de knop vanzelf.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const doos = $('ai');
  if (!doos) return;

  const lokaal = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = (lokaal ? 'http://localhost:4200' : 'https://weblity-beheer.onrender.com') + '/api/assistent';
  const TAAL = doos.dataset.taal || 'en';
  const T = JSON.parse($('aiTeksten').textContent);
  const knop = $('aiKnop'), paneel = $('aiPaneel'), gesprek = $('aiGesprek'), form = $('aiForm'), vraag = $('aiVraag'), verstuur = $('aiVerstuur');
  const OPSLAG = 'weblity-assistent';

  // Het gesprek blijft bewaard zolang het tabblad openstaat, ook op andere pagina's.
  let berichten = [];
  try { berichten = JSON.parse(sessionStorage.getItem(OPSLAG) || '[]'); } catch { /* geen opslag */ }
  const bewaar = () => { try { sessionStorage.setItem(OPSLAG, JSON.stringify(berichten.slice(-20))); } catch { /* geen opslag */ } };
  let bezig = null; // AbortController van het lopende antwoord

  // Is de assistent aangezet op de server? Zo niet: knop weg. Lukt de vraag niet
  // (server slaapt nog), dan blijft de knop staan en wekt dit de server alvast.
  fetch(API, { signal: AbortSignal.timeout(60_000) })
    .then(r => r.json()).then(d => { if (d.aan === false) doos.hidden = true; })
    .catch(() => {});

  // ---------- Tekst veilig tonen, met **vet**, links en regeleinden ----------
  function opmaak(tekst) {
    const frag = document.createDocumentFragment();
    const deel = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s)]+)/g;
    let plek = 0, m;
    const tekstMet = s => s.split('\n').forEach((r, i) => { if (i) frag.append(document.createElement('br')); if (r) frag.append(r); });
    while ((m = deel.exec(tekst))) {
      tekstMet(tekst.slice(plek, m.index));
      if (m[1]) { const b = document.createElement('strong'); b.textContent = m[1]; frag.append(b); }
      else {
        const href = m[3] || m[4], a = document.createElement('a');
        // Alleen gewone links (geen javascript: en dergelijke).
        if (/^(https?:\/\/|[a-z0-9-]+\.html|#)/i.test(href)) {
          a.href = href; a.textContent = m[2] || href;
          if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
          frag.append(a);
        } else frag.append(m[2] || href);
      }
      plek = deel.lastIndex;
    }
    tekstMet(tekst.slice(plek));
    return frag;
  }

  function ballon(rol, tekst = '') {
    const el = document.createElement('div');
    el.className = 'ai-bericht ai-bericht--' + (rol === 'user' ? 'ik' : 'bot');
    if (tekst) el.append(rol === 'user' ? tekst : opmaak(tekst));
    gesprek.append(el);
    gesprek.scrollTop = gesprek.scrollHeight;
    return el;
  }
  function toonOud() {
    gesprek.querySelectorAll('.ai-bericht:not(:first-child)').forEach(e => e.remove());
    berichten.forEach(b => ballon(b.role, b.content));
    $('aiVoorbeelden').hidden = berichten.length > 0;
  }

  // ---------- Openen en sluiten ----------
  function zet(open) {
    paneel.hidden = !open;
    knop.setAttribute('aria-expanded', open);
    doos.classList.toggle('open', open);
    if (open) { gesprek.scrollTop = gesprek.scrollHeight; vraag.focus(); }
  }
  knop.addEventListener('click', () => zet(paneel.hidden));
  $('aiSluit').addEventListener('click', () => { zet(false); knop.focus(); });
  paneel.addEventListener('keydown', e => { if (e.key === 'Escape') { zet(false); knop.focus(); } });
  $('aiNieuw').addEventListener('click', () => {
    bezig?.abort();
    berichten = []; bewaar(); toonOud(); vraag.focus();
  });
  $('aiVoorbeelden').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) { vraag.value = b.textContent; form.requestSubmit(); }
  });

  // Het invoerveld groeit mee; Enter verstuurt, Shift+Enter is een nieuwe regel.
  const groei = () => { vraag.style.height = 'auto'; vraag.style.height = Math.min(vraag.scrollHeight, 120) + 'px'; };
  vraag.addEventListener('input', groei);
  vraag.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });

  // ---------- Vraag stellen en het antwoord laten binnenstromen ----------
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const tekst = vraag.value.trim();
    if (!tekst || bezig) return;
    vraag.value = ''; groei();
    $('aiVoorbeelden').hidden = true;
    ballon('user', tekst);
    berichten.push({ role: 'user', content: tekst });
    bewaar();

    const el = ballon('bot');
    el.classList.add('ai-bericht--typt');
    let antwoord = '', fout = '';
    const traag = setTimeout(() => { if (!antwoord) el.textContent = T.wakker; }, 4000);
    bezig = new AbortController();
    verstuur.disabled = true;

    try {
      const r = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ berichten, taal: TAAL }),
        signal: AbortSignal.any([bezig.signal, AbortSignal.timeout(120_000)]),
      });
      if (!r.ok || !r.body) {
        fout = (await r.json().catch(() => ({}))).fout || T.geenVerbinding;
      } else {
        // Server-Sent Events lezen: elke gebeurtenis is "data: {...}".
        const lezer = r.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = '';
        for (;;) {
          const { value, done } = await lezer.read();
          if (done) break;
          buffer += value;
          const delen = buffer.split('\n\n');
          buffer = delen.pop();
          for (const d of delen) {
            if (!d.startsWith('data: ')) continue;
            const g = JSON.parse(d.slice(6));
            if (g.t === 'tekst') {
              antwoord += g.d;
              el.classList.remove('ai-bericht--typt');
              el.replaceChildren(opmaak(antwoord));
              gesprek.scrollTop = gesprek.scrollHeight;
            } else if (g.t === 'fout') fout = g.d;
          }
        }
        if (!antwoord && !fout) fout = T.geenVerbinding;
      }
    } catch {
      if (bezig?.signal.aborted) { el.remove(); return; }
      fout = T.geenVerbinding;
    } finally {
      clearTimeout(traag);
      bezig = null;
      verstuur.disabled = false;
    }

    el.classList.remove('ai-bericht--typt');
    if (fout) {
      // De vraag is niet beantwoord: haal ze uit het gesprek, zodat opnieuw proberen kan.
      if (!antwoord) berichten.pop();
      const f = antwoord ? ballon('bot') : el;
      f.classList.add('ai-bericht--fout');
      f.replaceChildren(fout + ' ');
      const a = document.createElement('a');
      a.href = T.wa; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'WhatsApp';
      f.append(a);
      if (!antwoord) vraag.value = tekst;
    }
    if (antwoord) berichten.push({ role: 'assistant', content: antwoord });
    bewaar();
  });

  toonOud();
})();

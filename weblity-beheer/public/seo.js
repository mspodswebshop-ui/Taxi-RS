// Beheerscherm: tabblad "SEO & Google".
// Gebruikt de grafiek- en hulpfuncties uit statistiek.js (window.weblityHulp).
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const H = window.weblityHulp;
  if (!H) return;
  const { api, staafGrafiek, meters, getal, dagKort, dagLang, alsDatum } = H;

  const el = (tag, attr = {}, ...kinderen) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attr)) {
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v);
    }
    e.append(...kinderen.filter(k => k !== null && k !== undefined));
    return e;
  };

  // ---------- De stappen voor Google ----------
  const STAPPEN = [
    { id: 'search-console', t: 'Website toevoegen aan Google Search Console',
      d: 'Kies "URL-voorvoegsel", vul je website in en kies als controle "HTML-tag". Stuur de code die tussen content="…" staat door, dan zet die in je site.',
      link: ['https://search.google.com/search-console', 'Search Console openen'] },
    { id: 'sitemap', t: 'Sitemap indienen in Search Console',
      d: 'In Search Console > Sitemaps vul je in: sitemap.xml. Google vindt dan meteen al je pagina\'s.' },
    { id: 'bing', t: 'Ook aanmelden bij Bing',
      d: 'In Bing Webmaster Tools kan je je site met één klik overnemen uit Search Console. Bing voedt ook ChatGPT en DuckDuckGo.',
      link: ['https://www.bing.com/webmasters', 'Bing Webmaster openen'] },
    { id: 'profiel', t: 'Google Bedrijfsprofiel aanmaken',
      d: 'Zo verschijn je in Google Maps en rechts in de zoekresultaten. Gebruik de teksten onderaan deze pagina.',
      link: ['https://business.google.com/create', 'Profiel aanmaken'] },
    { id: 'profiel-geverifieerd', t: 'Bedrijfsprofiel laten verifiëren',
      d: 'Google vraagt een video, telefoontje of code. Pas daarna is je profiel zichtbaar voor iedereen.' },
    { id: 'profiel-foto', t: 'Logo, omslagfoto en minstens 5 foto\'s van je werk toevoegen',
      d: 'Screenshots van websites die je maakte doen het goed. Profielen met foto\'s krijgen veel meer klikken.' },
    { id: 'reviews-5', t: 'Eerste 5 Google-reviews',
      d: 'Vraag elke tevreden klant om een review. Je vindt een deelbare reviewlink in je Bedrijfsprofiel ("Vraag om reviews").' },
    { id: 'reviews-20', t: '20 Google-reviews',
      d: 'Vanaf een twintigtal goede reviews scoor je merkbaar beter in Google Maps.' },
    { id: 'domein', t: 'Eigen domeinnaam (bv. digitaldirect.be)',
      d: 'Een eigen domein ziet er professioneler uit en klanten onthouden het makkelijker. Koop hem bij bv. Combell, One.com of Cloudflare en koppel hem in Render.' },
    { id: 'socials', t: 'Link naar je website op Instagram, TikTok, Facebook en LinkedIn',
      d: 'Zet in elke bio je link met ?ref=, bv. ?ref=instagram, zodat je bij Bezoekers ziet waar mensen vandaan komen.' },
  ];

  // ---------- Teksten voor het Google Bedrijfsprofiel ----------
  const TEKSTEN = [
    { t: 'Bedrijfsnaam', w: 'Digital Direct' },
    { t: 'Hoofdcategorie', w: 'Websiteontwerper' },
    { t: 'Extra categorieën', w: 'Internetmarketingservice, Softwarebedrijf, Bureau voor zoekmachineoptimalisatie' },
    { t: 'Beschrijving (max. 750 tekens)', w: 'Digital Direct maakt snelle, moderne websites, webshops en webapplicaties voor zelfstandigen en kmo’s in Antwerpen en heel België. Elke website is gebouwd om gevonden te worden in Google en om bezoekers te laten bellen, boeken of bestellen. Daarnaast helpen we met AI-oplossingen zoals chatbots en assistenten, data-analyse met overzichtelijke dashboards en het automatiseren van repetitief werk. We werken in het Nederlands, Frans en Engels. Je krijgt een duidelijk voorstel en prijs vooraf, en als je wilt een eenvoudig beheer om zelf je teksten, prijzen en foto’s aan te passen. Boek een gratis kennismakingsgesprek via onze website of stuur ons een bericht op WhatsApp.' },
    { t: 'Diensten', w: 'Website laten maken\nWebshop laten maken\nWebapplicatie op maat\nZoekmachineoptimalisatie (SEO)\nAI-chatbot voor je website\nData-analyse en dashboards\nBedrijfsautomatisering\nOnderhoud en hosting van websites' },
    { t: 'Servicegebied', w: 'Antwerpen, Mechelen, Lier, Brasschaat, Schoten, Mortsel, Edegem, Kontich, Gent, Brussel, België' },
    { t: 'Eerste bericht (post)', w: 'Nieuw bij Digital Direct: laat je website maken die echt gevonden wordt in Google. Snel op elke gsm, met knoppen om te bellen, WhatsAppen of te boeken. Boek vandaag nog een gratis kennismakingsgesprek!' },
    { t: 'Vraag om een review (WhatsApp)', w: 'Hoi! Bedankt om met Digital Direct te werken. Zou je ons willen helpen met een korte Google-review? Het duurt maar een minuutje en helpt ons enorm: [plak hier je reviewlink]' },
  ];

  let dagen = 30, data = null, scan = null, laden = false;

  // ---------- Laden ----------
  async function laad() {
    if (laden) return;
    laden = true;
    try {
      data = await api('/api/beheer/seo?dagen=' + dagen);
      teken();
    } catch (err) {
      $('sGoogleUitleg').textContent = err.message;
    } finally { laden = false; }
    if (!scan) laadScan(false);
  }

  async function laadScan(vers) {
    $('sScan').disabled = true;
    $('sScanTekst').textContent = 'Je website wordt gecontroleerd… dit duurt een paar seconden.';
    try {
      scan = await api('/api/beheer/seo/scan' + (vers ? '?vers=1' : ''));
      tekenScan();
    } catch (err) {
      $('sScanTekst').textContent = err.message;
    } finally { $('sScan').disabled = false; }
  }

  // ---------- Tekenen ----------
  function teken() {
    if (!data || $('tabSeo').hidden) return;
    const totaal = data.dagen.reduce((a, r) => a + r.bezoekers, 0);
    $('sGoogle').textContent = getal.format(totaal);
    $('sGoogleTekst').textContent = `via Google (${dagen} d)`;
    const verschil = totaal - data.vorige;
    const aandeel = data.alleBezoekers ? Math.round((totaal / data.alleBezoekers) * 100) : 0;
    $('sGoogleUitleg').textContent = data.alleBezoekers
      ? `${aandeel}% van al je bezoekers kwam via Google. Vorige ${dagen} dagen: ${getal.format(data.vorige)} (${verschil >= 0 ? '+' : ''}${getal.format(verschil)}).`
      : 'Nog geen bezoekers geteld in deze periode.';
    staafGrafiek($('sGrafiek'), data.dagen.map(r => ({
      waarde: r.bezoekers, kort: dagKort.format(alsDatum(r.dag)).replace('.', ''), lang: dagLang.format(alsDatum(r.dag)),
    })), {
      waardeTekst: v => `${getal.format(v)} via Google`,
      labelOm: dagen <= 7 ? 1 : dagen <= 30 ? 7 : 15,
      leeg: 'Nog geen bezoekers via Google. Dat komt zodra Google je pagina\'s toont.',
    });
    meters($('sLanding'), data.landing.map(r => ({ naam: r.pad, waarde: r.bezoekers })), 'Nog niemand via een zoekmachine in deze periode.');
    meters($('sMachines'), data.machines.map(r => ({ naam: r.bron, waarde: r.bezoekers })), 'Nog geen bezoekers via zoekmachines.');

    tekenWoorden();
    tekenReviews();
    tekenStappen();
  }

  function scoreKleur(s) { return s >= 90 ? 'goed' : s >= 70 ? 'matig' : 'slecht'; }

  function tekenScan() {
    if (!scan) return;
    $('sScore').textContent = scan.score;
    const tijd = new Date(scan.gecontroleerd).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' });
    const slecht = scan.paginas.filter(p => p.score < 90).length;
    $('sScanTekst').textContent = `${scan.paginas.length} pagina's gecontroleerd om ${tijd}. Gemiddelde score ${scan.score}/100. ` +
      (slecht ? `${slecht} pagina('s) kunnen beter: tik erop voor de details.` : 'Alle pagina\'s scoren goed.');
    $('sSite').replaceChildren(...scan.siteChecks.map(c => el('li', { class: c.ok ? 'ok' : 'nok' }, el('span', { 'aria-hidden': 'true', text: c.ok ? '✓' : '!' }), ' ' + c.tekst)));
    const rijen = scan.paginas.map(p => {
      const fouten = p.punten.filter(x => !x.ok);
      return el('details', { class: 'seo-pagina' },
        el('summary', {},
          el('b', { class: 'score score--' + scoreKleur(p.score), text: String(p.score) }),
          el('span', { class: 'seo-pagina__naam' }, el('span', { text: p.pad }), el('small', { text: p.titel || '(geen titel)' })),
          el('span', { class: 'pil', text: fouten.length ? `${fouten.length} tip${fouten.length > 1 ? 's' : ''}` : 'ok' })),
        el('ul', {}, ...p.punten.map(x => el('li', { class: x.ok ? 'ok' : 'nok' }, el('span', { 'aria-hidden': 'true', text: x.ok ? '✓' : '!' }), ' ' + x.tekst))),
        el('a', { class: 'link', href: p.url, target: '_blank', rel: 'noopener', text: 'Pagina openen ↗' }));
    });
    // Alles in orde? Dan de lijst inklappen, zodat de rest van het tabblad bovenaan blijft.
    const alle = el('details', { class: 'seo-alle' }, el('summary', { text: `Alle ${scan.paginas.length} pagina's bekijken` }), el('div', { class: 'seo-paginas' }, ...rijen));
    alle.open = slecht > 0;
    $('sPaginas').replaceChildren(alle);
  }

  function tekenWoorden() {
    const lijst = data.woorden;
    if (!lijst.length) {
      $('sWoorden').replaceChildren(el('p', { class: 'leeg-tekst', text: 'Nog geen zoekwoorden. Begin met de woorden waarop klanten jou zouden zoeken, bv. "website laten maken antwerpen" of "webdesigner antwerpen".' }));
      return;
    }
    $('sWoorden').replaceChildren(...lijst.map(w => {
      const invoer = el('input', { inputmode: 'numeric', 'aria-label': `Plaats in Google voor ${w.woord}`, placeholder: '–', value: w.positie ?? '' });
      const bewaar = async () => {
        const v = invoer.value.trim();
        if (v === String(w.positie ?? '')) return;
        try { await api(`/api/beheer/seo/woorden/${w.id}`, { method: 'PUT', body: { positie: v === '' ? null : Number(v) } }); laad(); }
        catch (err) { $('sWoordFout').textContent = err.message; invoer.value = w.positie ?? ''; }
      };
      invoer.addEventListener('change', bewaar);
      invoer.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); invoer.blur(); } });
      let pijl = null;
      if (w.positie && w.vorige) {
        const d = w.vorige - w.positie;
        pijl = el('span', { class: 'trend ' + (d > 0 ? 'op' : d < 0 ? 'neer' : ''), text: d > 0 ? `▲ ${d}` : d < 0 ? `▼ ${-d}` : '=' });
      }
      const info = [w.beste ? `beste: ${w.beste}` : null, w.gemeten ? `gemeten ${dagKort.format(alsDatum(w.gemeten)).replace('.', '')}` : 'nog niet gemeten'].filter(Boolean).join(' · ');
      const zoek = el('a', { class: 'knop knop--mini', href: 'https://www.google.be/search?hl=nl&gl=be&pws=0&num=100&q=' + encodeURIComponent(w.woord), target: '_blank', rel: 'noopener', text: 'Zoek' });
      const weg = el('button', { type: 'button', class: 'weg', 'aria-label': `${w.woord} niet meer volgen`, text: '×' });
      weg.addEventListener('click', async () => {
        if (!confirm(`"${w.woord}" niet meer volgen?`)) return;
        try { await api(`/api/beheer/seo/woorden/${w.id}`, { method: 'DELETE' }); laad(); }
        catch (err) { $('sWoordFout').textContent = err.message; }
      });
      return el('div', { class: 'seo-woord' },
        el('div', { class: 'seo-woord__tekst' }, el('b', { text: w.woord }), el('small', { text: info })),
        pijl, invoer, zoek, weg);
    }));
  }

  function tekenReviews() {
    const r = data.reviews;
    if (r.length) {
      const laatste = r[0];
      $('sReviews').textContent = getal.format(laatste.aantal) + (laatste.score ? ` · ${String(laatste.score).replace('.', ',')}★` : '');
      if (!$('sRevAantal').value) $('sRevAantal').value = laatste.aantal;
      if (!$('sRevScore').value && laatste.score) $('sRevScore').value = String(laatste.score).replace('.', ',');
    } else $('sReviews').textContent = '–';
    const reeks = [...r].reverse();
    staafGrafiek($('sRevGrafiek'), reeks.map(x => ({
      waarde: x.aantal, kort: dagKort.format(alsDatum(x.dag)).replace('.', ''), lang: dagLang.format(alsDatum(x.dag)) + (x.score ? ` · score ${String(x.score).replace('.', ',')}` : ''),
    })), { waardeTekst: v => `${getal.format(v)} reviews`, labelOm: Math.max(1, Math.ceil(reeks.length / 6)), leeg: 'Nog niets ingevuld.' });
  }

  function tekenStappen() {
    const klaar = STAPPEN.filter(s => data.checklist[s.id]?.klaar).length;
    $('sStappen').textContent = `${klaar}/${STAPPEN.length}`;
    $('sVoortgang').style.width = (klaar / STAPPEN.length) * 100 + '%';
    $('sStappenLijst').replaceChildren(...STAPPEN.map(s => {
      const st = data.checklist[s.id];
      const vak = el('input', { type: 'checkbox', id: 'stap-' + s.id });
      vak.checked = !!st?.klaar;
      vak.addEventListener('change', async () => {
        try { await api('/api/beheer/seo/checklist/' + s.id, { method: 'PUT', body: { klaar: vak.checked } }); laad(); }
        catch (err) { vak.checked = !vak.checked; alert(err.message); }
      });
      const extra = s.id === 'sitemap' && data ? el('code', { text: data.site + '/sitemap.xml' }) : null;
      return el('li', { class: st?.klaar ? 'klaar' : '' },
        vak,
        el('label', { for: 'stap-' + s.id },
          el('b', { text: s.t }),
          el('small', { text: s.d + (st?.klaar && st.datum ? ` (klaar op ${dagKort.format(alsDatum(st.datum)).replace('.', '')})` : '') }),
          extra,
          s.link ? el('a', { class: 'link', href: s.link[0], target: '_blank', rel: 'noopener', text: s.link[1] + ' ↗' }) : null));
    }));
  }

  // De teksten voor het Bedrijfsprofiel: tik om te kopiëren.
  $('sTeksten').replaceChildren(...TEKSTEN.map(x => {
    const knop = el('button', { type: 'button', class: 'seo-tekst' }, el('small', { text: x.t }), el('span', { text: x.w }), el('i', { text: 'Tik om te kopiëren' }));
    knop.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(x.w); knop.querySelector('i').textContent = 'Gekopieerd ✓'; }
      catch { knop.querySelector('i').textContent = 'Kopiëren lukt niet: selecteer de tekst'; }
      setTimeout(() => { knop.querySelector('i').textContent = 'Tik om te kopiëren'; }, 2000);
    });
    return knop;
  }));

  // ---------- Bediening ----------
  $('sPeriode').addEventListener('click', e => {
    const b = e.target.closest('button[data-dagen]');
    if (!b) return;
    dagen = Number(b.dataset.dagen);
    document.querySelectorAll('#sPeriode button').forEach(k => k.classList.toggle('aan', k === b));
    laad();
  });
  $('sScan').addEventListener('click', () => laadScan(true));

  $('sWoordForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('sWoordFout').textContent = '';
    try {
      await api('/api/beheer/seo/woorden', { method: 'POST', body: { woord: $('sWoord').value } });
      $('sWoord').value = '';
      laad();
    } catch (err) { $('sWoordFout').textContent = err.message; }
  });

  $('sReviewForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('sRevFout').textContent = '';
    const aantal = Number($('sRevAantal').value.trim());
    const score = $('sRevScore').value.trim();
    try {
      await api('/api/beheer/seo/reviews', { method: 'POST', body: { aantal, score: score || null } });
      laad();
    } catch (err) { $('sRevFout').textContent = err.message; }
  });

  addEventListener('weblity:seo', laad);
  let wacht;
  addEventListener('resize', () => { clearTimeout(wacht); wacht = setTimeout(teken, 150); });
})();

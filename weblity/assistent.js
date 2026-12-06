// Weblity — de assistent rechtsonder (alle pagina's).
//
// Werkt helemaal in de browser: geen AI-dienst, geen API-sleutel, geen kosten.
// Hij herkent aan trefwoorden waarover een vraag gaat (in het Engels,
// Nederlands of Frans) en antwoordt met tekst van de website zelf. Die
// antwoorden staan in assistent-en.json / -nl / -fr, gemaakt door
// weblity-bouw/bouw.mjs. Herkent hij een vraag niet, dan zegt hij dat eerlijk
// en verwijst hij naar het projectformulier of WhatsApp.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const doos = $('ai');
  if (!doos) return;

  const PAGINATAAL = doos.dataset.taal || 'en';
  const BASIS = document.currentScript?.src || location.href;
  const knop = $('aiKnop'), paneel = $('aiPaneel'), gesprek = $('aiGesprek'), form = $('aiForm'), vraag = $('aiVraag'), verstuur = $('aiVerstuur');
  const OPSLAG = 'weblity-assistent';

  // ---------- Onderwerpen en trefwoorden (alle talen door elkaar) ----------
  // Een trefwoord van 4+ letters telt ook als begin van een woord ("automat" -> automatisering).
  // Woordgroepen (met spatie) tellen dubbel.
  const ONDERWERPEN = {
    web: ['website', 'websites', 'site', 'webshop', 'web shop', 'webwinkel', 'e-commerce', 'ecommerce', 'online store', 'online shop', 'boutique en ligne', 'winkel', 'landing', 'wordpress', 'webdesign', 'web design', 'webapp', 'web app', 'webapplicat', 'application web', 'responsive', 'portaal', 'portal', 'portail', 'homepage', 'onepager', 'internet', 'seo', 'google', 'vitrine', 'webontwikkel', 'web development', 'developpement web', 'boekingssysteem', 'booking system'],
    ai: ['ai', 'ia', 'chatbot', 'chatbots', 'bot', 'gpt', 'chatgpt', 'claude', 'kunstmatig', 'artificie', 'intelligence artificielle', 'intelligentie', 'assistent', 'assistant ia', 'ai assistant', 'taalmodel', 'llm', 'klantenservice', 'service client', 'customer support', 'customer service', 'automatische antwoorden'],
    data: ['data', 'donnees', 'excel', 'csv', 'spreadsheet', 'dashboard', 'tableau de bord', 'tableaux de bord', 'rapport', 'report', 'reporting', 'rapportage', 'analyse', 'analytics', 'analysis', 'statistie', 'statistique', 'cijfers', 'chiffres', 'business intelligence', 'grafiek', 'graphique', 'chart', 'visualis', 'kpi', 'omzet', 'verkoopcijfers', 'sales figures'],
    auto: ['automat', 'automatis', 'workflow', 'koppel', 'koppeling', 'api', 'integratie', 'integration', 'facture', 'factuur', 'facturen', 'invoice', 'crm', 'boekhoud', 'accounting', 'comptab', 'zapier', 'repetitie', 'repetitive', 'repetitif', 'handwerk', 'manueel', 'manual work', 'travail manuel', 'overtypen', 'gegevensverwerking', 'data processing', 'traitement'],
    prijs: ['prijs', 'prijzen', 'price', 'prices', 'pricing', 'prix', 'tarif', 'tarief', 'kost', 'kosten', 'cost', 'costs', 'cout', 'couts', 'budget', 'offerte', 'quote', 'quotation', 'devis', 'euro', 'goedkoop', 'cheap', 'duur', 'expensive', 'cher', 'hoeveel kost', 'how much', 'combien coute', 'combien ca coute', 'betalen', 'payer'],
    duur: ['hoe lang', 'how long', 'combien de temps', 'timeline', 'deadline', 'planning', 'delai', 'delais', 'levertijd', 'wanneer klaar', 'when ready', 'weken', 'weeks', 'semaines', 'maanden', 'months', 'mois', 'urgent'],
    werkwijze: ['werkwijze', 'how do you work', 'how does it work', 'how does a project', 'hoe werken', 'hoe verloopt', 'hoe gaat', 'comment travaillez', 'comment se deroule', 'comment ca marche', 'stappen', 'steps', 'etapes', 'methode', 'method', 'aanpak', 'approach', 'demarche', 'proces', 'processus', 'process'],
    buitenland: ['buitenland', 'abroad', 'etranger', 'international', 'internationaal', 'belgie', 'belgium', 'belgique', 'nederland', 'netherlands', 'pays-bas', 'frankrijk', 'france', 'country', 'pays', 'taal', 'talen', 'language', 'languages', 'langue', 'langues', 'engels', 'english', 'anglais', 'frans', 'french', 'nederlands', 'dutch', 'neerlandais', 'germany', 'duitsland', 'allemagne', 'spain', 'spanje', 'espagne', 'luxemb', 'switzerland', 'zwitserland', 'suisse', 'morocco', 'marokko', 'maroc', 'united kingdom', 'uk', 'usa', 'canada', 'dubai', 'outside belgium', 'buiten belgie', 'hors de belgique', 'clients in', 'klanten in', 'remote', 'op afstand', 'a distance', 'waar zitten', 'where are you', 'ou etes'],
    teksten: ['tekst', 'teksten', 'text', 'texts', 'texte', 'textes', 'foto', 'fotos', 'photo', 'photos', 'beeld', 'beelden', 'image', 'images', 'logo', 'content', 'contenu', 'aanleveren', 'fournir', 'provide'],
    naFormulier: ['na het formulier', 'after the form', 'after i submit', 'apres le formulaire', 'apres avoir envoye', 'wanneer hoor ik', 'when will i hear', 'antwoord krijgen', 'get a reply', 'reponse'],
    contact: ['contact', 'contacteren', 'contacter', 'telefoon', 'telefoonnummer', 'phone', 'telephone', 'nummer', 'number', 'numero', 'whatsapp', 'mail', 'e-mail', 'email', 'adres', 'address', 'adresse', 'bereiken', 'reach', 'joindre', 'bellen'],
    gesprek: ['afspraak', 'appointment', 'rendez-vous', 'rendez vous', 'meeting', 'gesprek', 'call', 'appel', 'boeken', 'book', 'reserver', 'reservation', 'kennismaking', 'videogesprek', 'video call', 'visio', 'zoom', 'teams', 'langskomen'],
    projecten: ['projecten', 'portfolio', 'voorbeeld', 'voorbeelden', 'example', 'examples', 'exemple', 'exemples', 'realisat', 'gemaakt', 'built', 'paylity', 'mijn ai', 'referentie', 'reference', 'references', 'cases', 'eerder werk', 'previous work', 'vos travaux', 'jullie werk', 'your work'],
    starten: ['starten', 'beginnen', 'start a project', 'start een project', 'commencer', 'lancer', 'samenwerken', 'work with you', 'work together', 'travailler avec', 'collaborer', 'ik wil een', 'i want a', 'i need a', 'je veux', 'j ai besoin', 'nodig', 'interesse', 'interested', 'interesse par'],
    diensten: ['dienst', 'diensten', 'service', 'services', 'aanbod', 'offer', 'offre', 'wat doen jullie', 'what do you do', 'que faites', 'wat bieden', 'what do you offer', 'que proposez', 'expertise'],
    groet: ['hallo', 'hello', 'hi', 'hey', 'hoi', 'dag', 'goeiedag', 'goedendag', 'goedemorgen', 'goedemiddag', 'good morning', 'good afternoon', 'bonjour', 'salut', 'bonsoir', 'yo'],
    bedankt: ['bedankt', 'dank', 'dankjewel', 'merci', 'thanks', 'thank', 'thx', 'top', 'super', 'perfect', 'parfait', 'great'],
    wie: ['wie ben', 'who are you', 'qui etes', 'qui es', 'robot', 'human', 'humain', 'echt persoon', 'real person', 'vraie personne', 'are you ai', 'ben je ai', 'etes-vous'],
  };
  // Bij gelijke score wint het meest specifieke onderwerp.
  const VOORRANG = ['naFormulier', 'duur', 'prijs', 'teksten', 'buitenland', 'wie', 'ai', 'data', 'auto', 'web', 'projecten', 'gesprek', 'contact', 'werkwijze', 'starten', 'diensten', 'bedankt', 'groet'];
  const KLEINE_WOORDEN = {
    en: ['the', 'what', 'how', 'do', 'does', 'you', 'can', 'my', 'i', 'for', 'with', 'much', 'need', 'want', 'your', 'a', 'an', 'is', 'are', 'and', 'of', 'to', 'it'],
    nl: ['de', 'het', 'een', 'wat', 'hoe', 'jullie', 'kunnen', 'kan', 'mijn', 'ik', 'voor', 'met', 'kost', 'wil', 'nodig', 'je', 'zijn', 'en', 'van', 'welke', 'ook', 'niet', 'is'],
    fr: ['le', 'la', 'les', 'un', 'une', 'est', 'quoi', 'comment', 'vous', 'pouvez', 'mon', 'ma', 'je', 'pour', 'avec', 'combien', 'des', 'du', 'besoin', 'et', 'que', 'quel', 'quelle', 'votre', 'pas'],
  };

  const normaal = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, ' ').replace(/[^a-z0-9€\s-]/g, ' ').replace(/\s+/g, ' ').trim();

  function herken(tekst) {
    const n = ' ' + normaal(tekst) + ' ';
    const woorden = n.trim().split(' ');
    const scores = {};
    for (const [onderwerp, lijst] of Object.entries(ONDERWERPEN)) {
      let s = 0;
      for (const kw of lijst) {
        if (kw.includes(' ')) { if (n.includes(' ' + kw + ' ') || n.includes(' ' + kw)) s += 2; }
        else if (woorden.some(w => w === kw || (kw.length >= 4 && w.startsWith(kw)))) s += 1;
      }
      if (s) scores[onderwerp] = s;
    }
    const beste = Object.keys(scores).sort((a, b) => scores[b] - scores[a] || VOORRANG.indexOf(a) - VOORRANG.indexOf(b));
    // "Ik wil een website" of "Wat doen jullie rond AI?": de concrete dienst gaat voor.
    const dienst = beste.find(o => ['web', 'ai', 'data', 'auto'].includes(o));
    if (dienst && ['starten', 'diensten', 'gesprek', 'contact', 'groet', 'bedankt'].includes(beste[0])) return dienst;
    // Een groet of bedankje naast een echte vraag: beantwoord de vraag.
    const vraagOnderwerp = beste.find(o => o !== 'groet' && o !== 'bedankt');
    return vraagOnderwerp || beste[0] || 'weetNiet';
  }

  // In welke taal schrijft de bezoeker? Alleen wisselen als het duidelijk is.
  function taalVan(tekst) {
    const w = normaal(tekst).split(' ');
    const tel = t => w.filter(x => KLEINE_WOORDEN[t].includes(x)).length;
    const s = { en: tel('en'), nl: tel('nl'), fr: tel('fr') };
    const beste = Object.keys(s).sort((a, b) => s[b] - s[a])[0];
    return s[beste] >= 2 && s[beste] > s[PAGINATAAL] ? beste : PAGINATAAL;
  }

  // ---------- Kennis laden (alleen de talen die nodig zijn) ----------
  const kennis = {};
  const laad = taal => (kennis[taal] ||= fetch(new URL(`assistent-${taal}.json`, BASIS)).then(r => { if (!r.ok) throw new Error(); return r.json(); }));

  // ---------- Gesprek bewaren zolang het tabblad openstaat ----------
  let geschiedenis = [];
  try { geschiedenis = JSON.parse(sessionStorage.getItem(OPSLAG) || '[]'); } catch { /* geen opslag */ }
  const bewaar = () => { try { sessionStorage.setItem(OPSLAG, JSON.stringify(geschiedenis.slice(-30))); } catch { /* geen opslag */ } };

  // ---------- Tekst veilig tonen: **vet**, [links](pagina.html), opsommingen ----------
  function opmaak(tekst) {
    const frag = document.createDocumentFragment();
    const deel = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
    let plek = 0, m;
    const tekstMet = s => s.split('\n').forEach((r, i) => { if (i) frag.append(document.createElement('br')); if (r) frag.append(r); });
    while ((m = deel.exec(tekst))) {
      tekstMet(tekst.slice(plek, m.index));
      if (m[1]) { const b = document.createElement('strong'); b.textContent = m[1]; frag.append(b); }
      else { const a = document.createElement('a'); a.href = m[3]; a.textContent = m[2]; frag.append(a); }
      plek = deel.lastIndex;
    }
    tekstMet(tekst.slice(plek));
    return frag;
  }

  function ballon(rol, inhoud) {
    const el = document.createElement('div');
    el.className = 'ai-bericht ai-bericht--' + (rol === 'ik' ? 'ik' : 'bot');
    if (inhoud) el.append(inhoud);
    gesprek.append(el);
    gesprek.scrollTop = gesprek.scrollHeight;
    return el;
  }

  // Een antwoord tonen: tekst, knoppen naar pagina's en vervolgvragen.
  function toonAntwoord(k, onderwerp) {
    const a = k.antwoorden[onderwerp] || k.antwoorden.weetNiet;
    ballon('bot', opmaak(a.tekst));
    if (a.knoppen?.length) {
      const rij = document.createElement('div');
      rij.className = 'ai-knoppen';
      for (const kn of a.knoppen) {
        const l = document.createElement('a');
        l.href = kn.href; l.textContent = kn.t;
        if (/^https?:/.test(kn.href)) { l.target = '_blank'; l.rel = 'noopener'; }
        rij.append(l);
      }
      gesprek.append(rij);
    }
    if (a.suggesties?.length) {
      const rij = document.createElement('div');
      rij.className = 'ai-voorbeelden ai-voorbeelden--rij';
      for (const s of a.suggesties) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = k.labels[s] || s; b.dataset.onderwerp = s;
        rij.append(b);
      }
      gesprek.append(rij);
    }
    gesprek.scrollTop = gesprek.scrollHeight;
  }

  async function beantwoord({ tekst, onderwerp, taal }, direct = false) {
    gesprek.querySelectorAll('.ai-voorbeelden--rij').forEach(r => r.remove());
    ballon('ik', tekst);
    let k;
    try { k = await laad(taal); } catch { try { k = await laad(PAGINATAAL); } catch { ballon('bot', 'WhatsApp: +32 469 22 60 35'); return; } }
    if (!direct) {
      // Even "typen", zodat het antwoord niet abrupt verschijnt.
      const typt = ballon('bot');
      typt.classList.add('ai-bericht--typt');
      await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450));
      typt.remove();
    }
    toonAntwoord(k, onderwerp);
  }

  function vraagStellen(tekst, onderwerp) {
    const item = { tekst, onderwerp: onderwerp || herken(tekst), taal: onderwerp ? PAGINATAAL : taalVan(tekst) };
    geschiedenis.push(item);
    bewaar();
    $('aiVoorbeelden').hidden = true;
    return beantwoord(item);
  }

  async function toonOud() {
    gesprek.querySelectorAll(':scope > :not(:first-child):not(#aiVoorbeelden)').forEach(e => e.remove());
    $('aiVoorbeelden').hidden = geschiedenis.length > 0;
    for (const item of geschiedenis) await beantwoord(item, true);
  }

  // ---------- Openen en sluiten ----------
  let geladen = false;
  function zet(open) {
    paneel.hidden = !open;
    knop.setAttribute('aria-expanded', open);
    doos.classList.toggle('open', open);
    if (open) {
      if (!geladen) { geladen = true; laad(PAGINATAAL).catch(() => {}); toonOud(); }
      gesprek.scrollTop = gesprek.scrollHeight;
      vraag.focus();
    }
  }
  knop.addEventListener('click', () => zet(paneel.hidden));
  $('aiSluit').addEventListener('click', () => { zet(false); knop.focus(); });
  paneel.addEventListener('keydown', e => { if (e.key === 'Escape') { zet(false); knop.focus(); } });
  $('aiNieuw').addEventListener('click', () => { geschiedenis = []; bewaar(); toonOud(); vraag.focus(); });

  // Voorbeeldvragen en vervolgknoppen.
  gesprek.addEventListener('click', e => {
    const b = e.target.closest('.ai-voorbeelden button');
    if (!b) return;
    vraagStellen(b.textContent, b.dataset.onderwerp);
  });

  // Het invoerveld groeit mee; Enter verstuurt, Shift+Enter is een nieuwe regel.
  const groei = () => { vraag.style.height = 'auto'; vraag.style.height = Math.min(vraag.scrollHeight, 120) + 'px'; };
  vraag.addEventListener('input', groei);
  vraag.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const tekst = vraag.value.trim().slice(0, 500);
    if (!tekst) return;
    vraag.value = ''; groei();
    verstuur.disabled = true;
    await vraagStellen(tekst);
    verstuur.disabled = false;
    vraag.focus();
  });
})();

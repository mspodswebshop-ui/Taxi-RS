// Beheerscherm: tabblad "Aanvragen" — projectaanvragen via het formulier op de website.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const VERVERS_MS = 30_000;
  let aanvragen = [], filter = 'open', bekend = null, timer = null;

  async function api(pad, opties = {}) {
    const r = await fetch(pad, {
      ...opties,
      headers: opties.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opties.body ? JSON.stringify(opties.body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.fout || 'Er ging iets mis.');
    return data;
  }
  const toast = tekst => dispatchEvent(new CustomEvent('weblity:toast', { detail: tekst }));
  const ontvangen = new Intl.DateTimeFormat('nl-BE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const filters = {
    open: a => a.status === 'nieuw' || a.status === 'beantwoord',
    nieuw: a => a.status === 'nieuw',
    beantwoord: a => a.status === 'beantwoord',
    gearchiveerd: a => a.status === 'gearchiveerd',
    alle: () => true,
  };

  async function laad() {
    try {
      aanvragen = (await api('/api/beheer/aanvragen')).aanvragen;
    } catch { return; }
    const ids = new Set(aanvragen.map(a => a.id));
    if (bekend) {
      const nieuw = aanvragen.filter(a => !bekend.has(a.id));
      if (nieuw.length) toast(nieuw.length === 1 ? `Nieuwe projectaanvraag: ${nieuw[0].naam}` : `${nieuw.length} nieuwe projectaanvragen`);
    }
    bekend = ids;
    teken();
  }

  function teken() {
    const n = aanvragen.filter(filters.nieuw).length;
    $('aTeller').textContent = n;
    $('aTeller').hidden = !n;
    $('aNieuw').textContent = n;
    $('aBeantwoord').textContent = aanvragen.filter(filters.beantwoord).length;
    $('aTotaal').textContent = aanvragen.length;
    const lijst = aanvragen.filter(filters[filter]);
    $('aLijst').replaceChildren(...lijst.map(kaart));
    $('aLeeg').hidden = lijst.length > 0;
    $('aLeeg').textContent = aanvragen.length ? 'Geen aanvragen in deze lijst.' : 'Er zijn nog geen projectaanvragen. Zodra iemand het formulier op de website invult, verschijnt die hier.';
  }

  function kaart(a) {
    const el = $('aanvraagKaart').content.firstElementChild.cloneNode(true);
    const k = s => el.querySelector(s);
    el.classList.toggle('is-nieuw', a.status === 'nieuw');
    el.classList.toggle('is-oud', a.status === 'gearchiveerd');
    k('.js-naam').textContent = a.naam;
    k('.js-status').textContent = a.status;
    k('.js-status').classList.add('pil--' + ({ nieuw: 'nieuw', beantwoord: 'bevestigd', gearchiveerd: 'afgerond' }[a.status] || 'nieuw'));
    k('.js-bedrijf').textContent = `${a.bedrijf} · ${a.land}`;
    k('.js-dienst').textContent = a.dienst;
    k('.js-taal').textContent = (a.taal || 'en').toUpperCase();
    k('.js-budget').textContent = a.budget;
    k('.js-beschrijving').textContent = a.beschrijving;
    k('.js-mail').textContent = '✉ ' + a.email;
    k('.js-mail').href = 'mailto:' + a.email;
    k('.js-meta').textContent = `#${a.id} · ontvangen ${ontvangen.format(new Date(a.aangemaakt))}`;

    const voornaam = a.naam.split(' ')[0];
    // Een antwoord in de taal waarin de klant het formulier invulde.
    const taal = ['nl', 'fr'].includes(a.taal) ? a.taal : 'en';
    const onderwerp = { en: `Your project request at Digital Direct (#${a.id})`, nl: `Je projectaanvraag bij Digital Direct (#${a.id})`, fr: `Votre demande de projet chez Digital Direct (#${a.id})` }[taal];
    const tekst = {
      en: `Hi ${voornaam},\n\nThank you for your project request for ${a.dienst}.\n\n\n\nKind regards,\nDigital Direct`,
      nl: `Dag ${voornaam},\n\nBedankt voor je projectaanvraag voor ${a.dienst}.\n\n\n\nMet vriendelijke groeten,\nDigital Direct`,
      fr: `Bonjour ${voornaam},\n\nMerci pour votre demande de projet concernant ${a.dienst}.\n\n\n\nCordialement,\nDigital Direct`,
    }[taal];
    k('.js-antwoord').href = `mailto:${a.email}?subject=${encodeURIComponent(onderwerp)}&body=${encodeURIComponent(tekst)}`;

    const toon = (s, aan) => { k(s).hidden = !aan; };
    toon('.js-beantwoord', a.status === 'nieuw');
    toon('.js-archiveer', a.status !== 'gearchiveerd');
    toon('.js-herstel', a.status === 'gearchiveerd');
    toon('.js-verwijder', a.status === 'gearchiveerd');
    k('.js-beantwoord').onclick = () => zet(a, 'beantwoord', 'Gemarkeerd als beantwoord.');
    k('.js-archiveer').onclick = () => zet(a, 'gearchiveerd', 'Gearchiveerd.');
    k('.js-herstel').onclick = () => zet(a, 'nieuw', 'Teruggezet.');
    k('.js-verwijder').onclick = async () => {
      if (!confirm(`De aanvraag van ${a.naam} definitief verwijderen? Dit kan je niet ongedaan maken.`)) return;
      try { await api(`/api/beheer/aanvragen/${a.id}`, { method: 'DELETE' }); toast('Verwijderd.'); laad(); }
      catch (err) { toast(err.message); }
    };
    return el;
  }

  async function zet(a, status, melding) {
    try {
      await api(`/api/beheer/aanvragen/${a.id}`, { method: 'PATCH', body: { status } });
      toast(melding);
      laad();
    } catch (err) { toast(err.message); }
  }

  $('aFilters').addEventListener('click', e => {
    const knop = e.target.closest('button[data-filter]');
    if (!knop) return;
    filter = knop.dataset.filter;
    document.querySelectorAll('#aFilters button').forEach(b => b.classList.toggle('aan', b === knop));
    teken();
  });

  addEventListener('weblity:aanvragen', laad);
  addEventListener('weblity:start', () => {
    laad();
    clearInterval(timer);
    timer = setInterval(() => { if (!document.hidden && !$('app').hidden) laad(); }, VERVERS_MS);
  });
})();

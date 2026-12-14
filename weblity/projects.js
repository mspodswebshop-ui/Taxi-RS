// Digital Direct — projecten filteren op categorie (projects.html).
(() => {
  'use strict';
  const knoppen = [...document.querySelectorAll('.filter button')];
  const projecten = [...document.querySelectorAll('.project')];
  const leeg = document.getElementById('filterLeeg');
  if (!knoppen.length) return;

  function kies(cat) {
    knoppen.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
    let zichtbaar = 0;
    projecten.forEach(p => {
      const ok = !cat || p.dataset.cat.split('|').includes(cat);
      p.hidden = !ok;
      if (ok) zichtbaar++;
    });
    leeg.hidden = zichtbaar > 0;
  }
  knoppen.forEach(b => b.addEventListener('click', () => kies(b.dataset.cat)));
})();

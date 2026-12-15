// Kleine, afhankelijkheidsvrije SVG-grafieken voor het beheer.
// Kleuren: gevalideerd voor de donkere achtergrond (#0f1729): blauw, oranje, aqua.
// Doel en projectie zijn altijd gestippeld grijs, zodat ze nooit met echte data verward worden.
(() => {
  const KLEUR = { s1: '#338ced', s2: '#e76624', s3: '#00a888', doel: '#9fb0cf' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let tip = null;
  function toonTip(e, html) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.appendChild(tip); }
    tip.innerHTML = html; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = e.clientX + 14, y = e.clientY - h - 10;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y < 8) y = e.clientY + 16;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  const verbergTip = () => { if (tip) tip.hidden = true; };

  /** Mooie asstappen: 0 tot een rond maximum. */
  function schaal(max) {
    if (!(max > 0)) return { max: 4, stappen: [0, 1, 2, 3, 4] };
    const ruw = max / 4, macht = 10 ** Math.floor(Math.log10(ruw));
    const stap = [1, 2, 2.5, 5, 10].map(m => m * macht).find(s => s >= ruw);
    const top = Math.ceil(max / stap) * stap;
    const stappen = []; for (let v = 0; v <= top + 1e-9; v += stap) stappen.push(+v.toFixed(6));
    return { max: top, stappen };
  }

  function legenda(reeksen, doel) {
    const items = reeksen.filter(r => !r.verberg).map(r => `<span><i data-c="${r.kleur}"></i>${esc(r.naam)}</span>`);
    if (doel) items.push(`<span><i class="stippel"></i>${esc(doel.naam)}</span>`);
    return items.length > 1 ? `<div class="legenda">${items.join('')}</div>` : '';
  }
  function tabel(labels, reeksen, fmt, doel) {
    return `<details class="tabelweergave"><summary>Toon als tabel</summary><div class="tabel-wrap"><table><thead><tr><th></th>${reeksen.map(r => `<th class="num">${esc(r.naam)}</th>`).join('')}${doel ? `<th class="num">${esc(doel.naam)}</th>` : ''}</tr></thead><tbody>
      ${labels.map((l, i) => `<tr><td>${esc(l)}</td>${reeksen.map(r => `<td class="num">${esc(fmt(r.waarden[i]))}</td>`).join('')}${doel ? `<td class="num">${esc(fmt(doel.waarde))}</td>` : ''}</tr>`).join('')}</tbody></table></div></details>`;
  }

  function teken(el, opts, soort) {
    const { labels, reeksen, fmt = v => String(v), doel = null, hoogte = 220 } = opts;
    const W = Math.max(320, el.clientWidth || 640), H = hoogte;
    const m = { l: 44, r: 12, t: 10, b: 26 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = labels.length;
    const max = Math.max(doel ? doel.waarde : 0, ...reeksen.flatMap(r => r.waarden.filter(v => v != null)));
    const sc = schaal(max);
    const y = v => m.t + ih - (v / sc.max) * ih;
    const kol = iw / Math.max(1, n);
    const x = i => soort === 'lijn' ? m.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw) : m.l + kol * i + kol / 2;
    const stapLabel = Math.ceil(n / Math.max(2, Math.floor(iw / 70)));
    const opas = labels.map((l, i) => (i % stapLabel === 0 || i === n - 1) && !(i === n - 1 && i % stapLabel !== 0 && i % stapLabel < stapLabel * 0.6)
      ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(opts.kort ? opts.kort(l) : l)}</text>` : '').join('');
    const rooster = sc.stappen.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"${v === 0 ? ' class="nul"' : ''}/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${esc(opts.asFmt ? opts.asFmt(v) : fmt(v))}</text>`).join('');
    let marks = '';
    if (soort === 'lijn') {
      for (const r of reeksen) {
        const pts = r.waarden.map((v, i) => v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
        const d = pts.reduce((a, p, i) => p ? a + (a && pts[i - 1] ? ' L' : ' M') + p : a, '');
        marks += `<path d="${d}" fill="none" stroke="${r.kleur}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"${r.stippel ? ' stroke-dasharray="5 4"' : ''}/>`;
        if (n <= 31) marks += r.waarden.map((v, i) => v == null || n > 14 ? '' : `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${r.kleur}" stroke="#0f1729" stroke-width="2"/>`).join('');
      }
    } else {
      const k = reeksen.length, gap = 2, bw = Math.max(2, Math.min(28, (kol * 0.7 - gap * (k - 1)) / k));
      reeksen.forEach((r, j) => {
        r.waarden.forEach((v, i) => {
          if (!v) return;
          const bx = x(i) - (k * bw + (k - 1) * gap) / 2 + j * (bw + gap), by = y(v), bh = y(0) - by, rr = Math.min(4, bw / 2, bh);
          marks += `<path d="M${bx},${y(0)} V${by + rr} Q${bx},${by} ${bx + rr},${by} H${bx + bw - rr} Q${bx + bw},${by} ${bx + bw},${by + rr} V${y(0)} Z" fill="${r.kleur}"/>`;
        });
      });
    }
    if (doel) marks += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(doel.waarde)}" y2="${y(doel.waarde)}" stroke="${KLEUR.doel}" stroke-width="1.5" stroke-dasharray="5 4"/><text class="eind-label" x="${W - m.r}" y="${y(doel.waarde) - 5}" text-anchor="end">${esc(doel.naam)}</text>`;
    const hover = labels.map((l, i) => `<g class="hover-kol" data-i="${i}"><line x1="${x(i)}" x2="${x(i)}" y1="${m.t}" y2="${m.t + ih}"/><rect x="${soort === 'lijn' ? x(i) - (n > 1 ? iw / (n - 1) / 2 : iw / 2) : m.l + kol * i}" y="${m.t}" width="${soort === 'lijn' ? (n > 1 ? iw / (n - 1) : iw) : kol}" height="${ih}"/></g>`).join('');
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.titel || 'Grafiek')}"><g class="rooster as">${rooster}</g><g class="as">${opas}</g>${marks}<g>${hover}</g></svg>`;
    el.innerHTML = legenda(reeksen, doel) + `<div class="grafiek">${svg}</div>` + tabel(labels, reeksen, fmt, doel);
    el.querySelectorAll('.hover-kol').forEach(g => {
      const i = +g.dataset.i;
      const html = `<b>${esc(opts.lang ? opts.lang(labels[i]) : labels[i])}</b>` + reeksen.map(r => `<div class="r"><span><i data-c="${r.kleur}"></i>${esc(r.naam)}</span><b>${esc(fmt(r.waarden[i]))}</b></div>`).join('')
        + (doel ? `<div class="r"><span>${esc(doel.naam)}</span><b>${esc(fmt(doel.waarde))}</b></div>` : '');
      g.addEventListener('mousemove', e => toonTip(e, html));
      g.addEventListener('mouseleave', verbergTip);
    });
  }

  // De CSP blokkeert inline style-attributen in HTML. Daarom zetten we kleuren achteraf via CSSOM.
  function kleurFix(el) {
    el.querySelectorAll('[data-c]').forEach(n => { n.style.background = n.dataset.c; });
  }

  function maak(soort) {
    return (el, opts) => {
      const run = () => { teken(el, opts, soort); kleurFix(el); };
      run();
      if (!el._ro) { let w = el.clientWidth; el._ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) > 20) { w = el.clientWidth; run(); } }); el._ro.observe(el); }
    };
  }
  window.Grafiek = { lijn: maak('lijn'), staaf: maak('staaf'), KLEUR, schaal };
  // Tooltip-kleurtjes: ook daar CSSOM in plaats van style-attribuut.
  const orig = toonTip;
  toonTip = (e, html) => { orig(e, html); kleurFix(tip); };
})();

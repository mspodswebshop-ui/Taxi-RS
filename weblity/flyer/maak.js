// Maakt van flyer.html een drukklare PDF (A5 + 3 mm afloop) en twee PNG's.
// Gebruik: node weblity/flyer/maak.js
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const map = __dirname;
  const browser = await chromium.launch();
  const pagina = await browser.newPage({ deviceScaleFactor: 3 });
  await pagina.goto('file://' + path.join(map, 'flyer.html'));
  await pagina.evaluate(() => document.fonts.ready);
  await pagina.waitForTimeout(500);

  await pagina.pdf({ path: path.join(map, 'weblity-flyer-a5.pdf'), width: '154mm', height: '216mm', printBackground: true, preferCSSPageSize: true });

  const bladen = await pagina.$$('.blad');
  const namen = ['weblity-flyer-voorkant.png', 'weblity-flyer-achterkant.png'];
  for (let i = 0; i < bladen.length; i++) await bladen[i].screenshot({ path: path.join(map, namen[i]) });

  await browser.close();
  console.log('Klaar: weblity-flyer-a5.pdf, ' + namen.join(', '));
})();

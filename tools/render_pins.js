// Render the pin HTML made by tools/build_pins.py into 1000x1500 PNGs.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const list = JSON.parse(fs.readFileSync('/tmp/pins-html/manifest.json', 'utf8'));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 1500 } });
  for (const { html, png } of list) {
    await p.goto('file://' + html, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: png });
  }
  await b.close();
  console.log('rendered', list.length);
})();

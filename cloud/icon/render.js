const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await pg.goto('file://' + __dirname + '/icon.html');
  await pg.locator('#icon').screenshot({ path: __dirname + '/icon-1024.png' });
  // Downscale with the browser for crisp small sizes
  for (const s of [180, 512, 192]) {
    const p2 = await b.newPage({ viewport: { width: s, height: s } });
    await p2.setContent(`<body style="margin:0"><img src="data:image/png;base64,${require('fs').readFileSync(__dirname + '/icon-1024.png').toString('base64')}" style="width:${s}px;height:${s}px;display:block">`);
    await p2.screenshot({ path: `${__dirname}/icon-${s}.png`, omitBackground: true });
  }
  // Home-screen preview: rounded icons on an iPhone-like wallpaper, at real size (60pt @3x) and larger
  const b64 = require('fs').readFileSync(__dirname + '/icon-180.png').toString('base64');
  const p3 = await b.newPage({ viewport: { width: 600, height: 330 }, deviceScaleFactor: 2 });
  await p3.setContent(`<body style="margin:0;height:330px;display:flex;gap:46px;align-items:center;justify-content:center;font:13px -apple-system,system-ui;color:#fff;
    background:linear-gradient(135deg,#3a4a6b,#7a5c8e 55%,#c0786b)">
    ${[60, 120, 180].map((s) => `<div style="text-align:center"><img src="data:image/png;base64,${b64}" style="width:${s}px;height:${s}px;border-radius:${s * 0.225}px;display:block;margin-bottom:8px;box-shadow:0 2px 8px rgba(0,0,0,.25)">${s === 60 ? 'Roster Radar' : ''}</div>`).join('')}
  </body>`);
  await p3.screenshot({ path: __dirname + '/preview.png' });
  await b.close();
})();

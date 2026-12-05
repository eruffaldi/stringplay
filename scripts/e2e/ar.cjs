const { chromium } = require('playwright');
const http = require('http'), fs = require('fs');
const path = require('path'); const S = __dirname + '/'; const OUT = process.env.OUT || '/tmp/';
const srv = http.createServer((q, r) => { r.setHeader('content-type','text/html'); r.end(fs.readFileSync(path.join(S, '../../dist/index.html'))); }).listen(8765);
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  await ctx.route(/cdn\.jsdelivr\.net/, route => route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(S + 'fake_mediapipe.mjs') }));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(300);
  await p.click('#closeHelp');
  await p.keyboard.press('2');
  await p.click('#trackBtn');
  await p.waitForFunction(() => document.getElementById('trackBtn').classList.contains('live'), null, { timeout: 8000 });
  await p.keyboard.press('r');
  // aspetta fine disegno (~55 frame video) poi passa a Suona
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('corde-aeree.v1')||'{}').scene?.strings?.length >= 1, null, { timeout: 15000 });
  await p.keyboard.press('1');
  await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + 'ar.png' });
  await p.keyboard.press('r'); await p.waitForTimeout(400);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('corde-aeree.v1')));
  console.log('strings', st.scene.strings.map(s => [Math.round(s.a.x), Math.round(s.a.y), Math.round(s.b.x), Math.round(s.b.y)]), 'plucks', st.rec.events.length);
  console.log('errors', errs);
  await b.close(); srv.close();
})();

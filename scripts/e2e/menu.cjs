// E2E: menu sul palmo (mano sinistra), scelta con la destra, corda con due pinch, pizzico.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const S = __dirname + '/', OUT = process.env.OUT || '/tmp/';
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(path.join(S, '../../dist/index.html'))); }).listen(8766);
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'], locale: 'it-IT' });
  await ctx.route(/cdn\.jsdelivr\.net/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(S + 'fake_mediapipe_live.mjs') }));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8766/?debug'); await p.waitForTimeout(300);
  await p.click('#closeHelp');
  await p.click('#trackBtn');
  await p.waitForFunction(() => document.getElementById('trackBtn').classList.contains('live'), null, { timeout: 8000 });
  const set = hs => p.evaluate(h => { window.__fakeHands = h; }, hs);
  // la mano sinistra reale ha etichetta "Right" con la camera frontale
  const LEFT_OPEN = { label: 'Right', cx: 0.78, cy: 0.62, mode: 'open', right: false };
  const pointAt = async (i, mode = 'point') => {
    const n = await p.evaluate(i => window.__sp.toNorm(window.__sp.menu.slots[i]), i);
    return { label: 'Left', cx: n.x - 0.03, cy: n.y + 0.07, mode, right: true };
  };
  await set([LEFT_OPEN]); await p.waitForTimeout(700);
  ok(await p.evaluate(() => window.__sp.menu.open), 'il palmo sinistro apre il menu');
  await set([LEFT_OPEN, await pointAt(1)]); await p.waitForTimeout(1100);
  ok(await p.evaluate(() => window.__sp.inter.tool) === 'draw', 'indice fermo su «Disegna» seleziona lo strumento');
  await p.screenshot({ path: OUT + 'menu.png' });
  // dorso della mano sinistra (forma specchiata): niente menu
  await set([{ ...LEFT_OPEN, right: true }]); await p.waitForTimeout(800);
  ok(!(await p.evaluate(() => window.__sp.menu.open)), 'il dorso della mano non apre il menu');
  // un solo pinch: nessuna corda
  await set([{ label: 'Left', cx: 0.4, cy: 0.5, mode: 'pinch', right: true }]); await p.waitForTimeout(300);
  await set([{ label: 'Left', cx: 0.3, cy: 0.5, mode: 'pinch', right: true }]); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + 'pending.png' });
  await set([]); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__sp.store.strings.length) === 0, 'pinch con una mano sola non crea corde');
  // due pinch: corda tra le mani
  await set([{ label: 'Right', cx: 0.62, cy: 0.45, mode: 'pinch' }, { label: 'Left', cx: 0.42, cy: 0.5, mode: 'pinch', right: true }]); await p.waitForTimeout(300);
  await set([{ label: 'Right', cx: 0.72, cy: 0.3, mode: 'pinch' }, { label: 'Left', cx: 0.36, cy: 0.72, mode: 'pinch', right: true }]); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + 'pair.png' });
  await set([{ label: 'Right', cx: 0.72, cy: 0.3, mode: 'open' }, { label: 'Left', cx: 0.36, cy: 0.72, mode: 'open', right: true }]); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.__sp.store.strings.length) === 1, 'due pinch creano una corda');
  // menu → «Suona», poi l'indice destro attraversa la corda
  await set([LEFT_OPEN]); await p.waitForTimeout(700);
  await set([LEFT_OPEN, await pointAt(0)]); await p.waitForTimeout(1100);
  ok(await p.evaluate(() => window.__sp.inter.tool) === 'play', 'menu → «Suona»');
  await set([]); await p.waitForTimeout(400);
  await p.waitForFunction(() => !window.__sp.menu.open);
  await p.keyboard.press('r');
  for (let i = 0; i <= 12; i++) { await set([{ label: 'Left', cx: 0.75 - i * 0.04, cy: 0.55, mode: 'point', right: true }]); await p.waitForTimeout(60); }
  await p.keyboard.press('r'); await p.waitForTimeout(300);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('corde-aeree.v1')));
  ok(st.rec.events.length >= 1, `l'indice pizzica la corda (${st.rec.events.length} note)`);
  ok(errs.length === 0, 'nessun errore console ' + JSON.stringify(errs));
  await b.close(); srv.close();
})();

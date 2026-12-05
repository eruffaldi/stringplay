// Caos: più persone che si alternano davanti alla camera. Mani che compaiono/spariscono, etichette duplicate o
// scambiate tra fotogrammi, pinch/pugni/palmi in tutti gli strumenti. Alla fine, senza mani, nessuna operazione
// deve restare appesa e menu, disegno e pizzico devono funzionare ancora.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const S = __dirname + '/', DUR = Number(process.env.DUR || 30000);
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(path.join(S, '../../dist/index.html'))); }).listen(8769);
let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  await ctx.route(/cdn\.jsdelivr\.net/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(S + 'fake_mediapipe_live.mjs') }));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && errs.push(m.text()));
  await p.addInitScript(() => { window.__frames = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(t => { window.__frames++; cb(t); }); });
  await p.goto('http://localhost:8769/?debug'); await p.waitForTimeout(300);
  await p.click('#closeHelp');
  await p.evaluate(() => document.getElementById('demoBtn').click());
  await p.click('#trackBtn');
  await p.waitForFunction(() => document.getElementById('trackBtn').classList.contains('live'), null, { timeout: 8000 });
  const set = hs => p.evaluate(h => { window.__fakeHands = h; }, hs);
  const modes = ['open', 'point', 'pinch', 'pinch', 'fist'];
  const tools = ['1', '2', '3', '4', '5'];
  let people = [{ x: 0.35, y: 0.55 }, { x: 0.65, y: 0.55 }];
  const t0 = Date.now(); let k = 0, maxOps = 0;
  while (Date.now() - t0 < DUR) {
    k++;
    if (k % 40 === 0) await p.keyboard.press(tools[Math.floor(rnd() * 5)]);
    if (k % 25 === 0) people = people.map(() => ({ x: 0.2 + rnd() * 0.6, y: 0.35 + rnd() * 0.4 })); // cambio persona: salto
    const n = Math.floor(rnd() * 5); // da 0 a 4 mani (MediaPipe ne restituisce al più 2, ma il test esagera)
    const hs = [];
    for (let i = 0; i < Math.min(n, 2 + (k % 3 === 0 ? 1 : 0)); i++) {
      const pp = people[i % people.length];
      const label = rnd() < 0.3 ? 'Right' : rnd() < 0.5 ? 'Left' : (i % 2 ? 'Left' : 'Right'); // duplicate/scambiate
      hs.push({ label, cx: pp.x + (rnd() - 0.5) * 0.06, cy: pp.y + (rnd() - 0.5) * 0.06, mode: modes[Math.floor(rnd() * modes.length)], right: rnd() < 0.5 });
    }
    await set(hs);
    await p.waitForTimeout(20 + Math.floor(rnd() * 60));
    if (k % 20 === 0) maxOps = Math.max(maxOps, await p.evaluate(() => window.__sp.inter.ops.size));
  }
  // nessuno davanti alla camera
  await set([]); await p.waitForTimeout(1500);
  const st = await p.evaluate(() => ({ ops: [...window.__sp.inter.ops.entries()].map(([k, o]) => k + ':' + o.kind + (o.frozenAt != null ? '*' : '')), hands: window.__sp.hands.size, menu: window.__sp.menu.open, frames: window.__frames, strings: window.__sp.store.strings.length }));
  console.log('stato finale', JSON.stringify({ ...st, maxOps, iterations: k }));
  ok(st.ops.length === 0, 'senza mani non resta nessuna operazione appesa');
  ok(st.hands === 0, 'senza mani lo stato delle mani si svuota');
  ok(!st.menu, 'il menu è chiuso');
  // funziona ancora? menu con la sinistra
  const LEFT_OPEN = { label: 'Left', cx: 0.78, cy: 0.62, mode: 'open', right: true };
  await set([LEFT_OPEN]); await p.waitForTimeout(700);
  ok(await p.evaluate(() => window.__sp.menu.open), 'il menu si apre ancora');
  await set([]); await p.waitForTimeout(600);
  await p.keyboard.press('2');
  const before = await p.evaluate(() => window.__sp.store.strings.length);
  const R = (cx, cy, mode) => ({ label: 'Right', cx, cy, mode, right: false }), L = (cx, cy, mode) => ({ label: 'Left', cx, cy, mode, right: true });
  await set([R(0.62, 0.3, 'pinch'), L(0.42, 0.35, 'pinch')]); await p.waitForTimeout(300);
  await set([R(0.72, 0.2, 'pinch'), L(0.3, 0.4, 'pinch')]); await p.waitForTimeout(300);
  await set([R(0.72, 0.2, 'open'), L(0.3, 0.4, 'pinch')]); await p.waitForTimeout(1000);
  await set([]); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__sp.store.strings.length) === before + 1, 'la corda a due mani si crea ancora');
  const f0 = await p.evaluate(() => window.__frames); await p.waitForTimeout(1000);
  ok((await p.evaluate(() => window.__frames)) - f0 > 40, 'il disegno gira a >40 fps');
  // mano fantasma: landmark identici per 2 s → azzeramento del tracking
  const r0 = await p.evaluate(() => window.__sp.tracker.resets);
  await set([{ label: 'Right', cx: 0.5, cy: 0.5, mode: 'point', right: false }]); await p.waitForTimeout(2500);
  ok((await p.evaluate(() => window.__sp.tracker.resets)) > r0, 'una mano congelata fa azzerare il tracking');
  await set([]);
  // errori ripetuti del riconoscitore (es. GPU) → ricostruzione automatica, poi il tracking riprende
  const c0 = await p.evaluate(() => window.__fakeCreates);
  await p.evaluate(() => { window.__fakeThrow = 8; });
  await p.waitForTimeout(1500);
  ok((await p.evaluate(() => window.__fakeCreates)) > c0, 'dopo errori ripetuti il riconoscitore viene ricreato');
  await set([{ label: 'Left', cx: 0.78, cy: 0.62, mode: 'open', right: true }]); await p.waitForTimeout(700);
  ok(await p.evaluate(() => window.__sp.menu.open), 'dopo la ricostruzione le mani funzionano');
  await set([]); await p.waitForTimeout(500);
  const warn = errs.filter(e => !/detectForVideo|contesto GPU perso/.test(e));
  ok(warn.length === 0, 'nessun errore console inatteso ' + JSON.stringify(warn.slice(0, 3)));
  await b.close(); srv.close();
})();

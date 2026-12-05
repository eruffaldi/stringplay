// E2E AR (Playwright): camera finta, mani simulate pilotate dal test tramite fake_mediapipe_live.mjs.
// Uso: npm run build && node scripts/e2e/menu.cjs   (OUT=cartella per gli screenshot)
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
  const ev = f => p.evaluate(f);
  // mano sinistra reale: etichetta "Left"; nel fotogramma grezzo della camera frontale ha la geometria specchiata
  const LEFT_OPEN = { label: 'Left', cx: 0.78, cy: 0.62, mode: 'open', right: true };
  const R = (cx, cy, mode) => ({ label: 'Right', cx, cy, mode, right: false });
  const L = (cx, cy, mode) => ({ label: 'Left', cx, cy, mode, right: true });
  const pointAt = async i => {
    const n = await p.evaluate(i => window.__sp.toNorm(window.__sp.menu.slots[i]), i);
    return R(n.x + 0.03, n.y + 0.07, 'point');
  };
  const pick = async (name, hold = 1100) => {
    await set([LEFT_OPEN]); await p.waitForTimeout(700);
    const i = await p.evaluate(n => window.__sp.MENU_ITEMS.indexOf(n), name);
    await set([LEFT_OPEN, await pointAt(i)]); await p.waitForTimeout(hold);
    await set([]); await p.waitForFunction(() => !window.__sp.menu.open);
  };
  const nStr = () => ev(() => window.__sp.store.strings.length);

  await set([LEFT_OPEN]); await p.waitForTimeout(700);
  ok(await ev(() => window.__sp.menu.open), 'il palmo della mano sinistra apre il menu');
  ok(await ev(() => window.__sp.menu.slots.every(p => p.x > innerWidth / 2)), 'il menu compare sul lato opposto (destro) dello schermo');
  ok(!(await ev(() => document.getElementById('oFace').checked || document.getElementById('oFaceMarks').checked)), 'viso disattivato di default');
  await set([R(0.3, 0.6, 'open')]); await p.waitForTimeout(800);
  ok(!(await ev(() => window.__sp.menu.open)), 'il palmo della mano destra non apre il menu');
  await set([{ ...LEFT_OPEN, right: false }]); await p.waitForTimeout(800);
  ok(!(await ev(() => window.__sp.menu.open)), 'il dorso della mano sinistra non apre il menu');

  await pick('draw');
  ok(await ev(() => window.__sp.inter.tool) === 'draw', 'menu → «Disegna»');
  await set([LEFT_OPEN]); await p.waitForTimeout(700);
  await p.screenshot({ path: OUT + 'menu.png' });
  await set([]); await p.waitForTimeout(500);

  // corda: due pinch, si apre una mano, conto alla rovescia, corda fissata
  await set([R(0.62, 0.45, 'pinch'), L(0.42, 0.5, 'pinch')]); await p.waitForTimeout(300);
  await set([R(0.72, 0.3, 'pinch'), L(0.36, 0.72, 'pinch')]); await p.waitForTimeout(300);
  await set([R(0.72, 0.3, 'open'), L(0.36, 0.72, 'pinch')]); await p.waitForTimeout(350);
  await p.screenshot({ path: OUT + 'commit.png' });
  ok(await nStr() === 0, 'durante il conto alla rovescia la corda non è ancora fissata');
  await p.waitForTimeout(600);
  ok(await nStr() === 1, 'scaduto il tempo la corda è fissata');
  await set([R(0.72, 0.3, 'open'), L(0.36, 0.72, 'open')]); await p.waitForTimeout(300);
  ok(await nStr() === 1, 'aprire la seconda mano dopo la conferma non cambia nulla');

  // annullamento: si aprono entrambe entro il tempo
  await set([R(0.6, 0.2, 'pinch'), L(0.3, 0.25, 'pinch')]); await p.waitForTimeout(300);
  await set([R(0.7, 0.2, 'pinch'), L(0.25, 0.25, 'pinch')]); await p.waitForTimeout(250);
  await set([R(0.7, 0.2, 'open'), L(0.25, 0.25, 'pinch')]); await p.waitForTimeout(250);
  await set([R(0.7, 0.2, 'open'), L(0.25, 0.25, 'open')]); await p.waitForTimeout(900);
  ok(await nStr() === 1, 'aprire tutte e due le mani entro il tempo annulla la corda');

  // un solo pinch: nessuna corda
  await set([R(0.4, 0.5, 'pinch')]); await p.waitForTimeout(300);
  await set([R(0.3, 0.5, 'pinch')]); await p.waitForTimeout(300);
  await set([]); await p.waitForTimeout(400);
  ok(await nStr() === 1, 'pinch con una mano sola non crea corde');

  // «Suona»: le mani non creano, spostano o raggruppano
  await pick('play');
  ok(await ev(() => window.__sp.inter.tool) === 'play', 'menu → «Suona»');
  await set([R(0.62, 0.45, 'pinch'), L(0.42, 0.5, 'pinch')]); await p.waitForTimeout(300);
  ok(await ev(() => window.__sp.inter.ops.size) === 0, 'in «Suona» il pinch non apre operazioni');
  await set([R(0.55, 0.5, 'fist')]); await p.waitForTimeout(500);
  ok(await ev(() => window.__sp.inter.ops.size) === 0, 'in «Suona» il pugno non raccoglie corde');
  await set([]); await p.waitForTimeout(300);
  await p.keyboard.press('r');
  await set([]); await p.waitForTimeout(500);
  // passi piccoli: un salto >400 px tra due fotogrammi viene scartato come perdita di tracking
  const trace = [];
  for (let i = 0; i <= 48; i++) { const k = i <= 24 ? i : 48 - i; await set([R(0.25 + k * 0.02, 0.55, 'point')]); await p.waitForTimeout(45); trace.push(await ev(() => [...window.__sp.hands.values()].map(h => h.pose + ':' + Math.round(h.tipP.x) + ':' + h.fistOp).join(',') + '|' + window.__sp.recorder.recording)); }
  await p.keyboard.press('r'); await p.waitForTimeout(300);
  const st = await ev(() => JSON.parse(localStorage.getItem('corde-aeree.v1')));
  if (!st.rec.events.length) console.log('trace', trace.join(' ')), console.log('diag', JSON.stringify(st.scene.strings.map(c => [c.a, c.b])), await ev(() => [window.__sp.inter.tool, window.__sp.inter.ops.size]));
  ok(st.rec.events.length >= 1, `in «Suona» l'indice pizzica (${st.rec.events.length} note)`);

  // riordino e pulizia dal menu
  await set([]);
  await p.keyboard.press('2');
  await p.evaluate(() => { const s = window.__sp.store; s.add({ x: 100, y: 100 }, { x: 160, y: 300 }); s.add({ x: 900, y: 200 }, { x: 1000, y: 230 }); });
  await pick('arrange');
  await p.waitForTimeout(600);
  const xs = await ev(() => window.__sp.store.strings.map(c => [c.a.x === c.b.x, c.freq, c.a.x]));
  ok(xs.every(v => v[0]) && xs.map(v => v[1]).join() === [...xs].sort((a, b) => a[2] - b[2]).map(v => v[1]).join(), 'Riordina mette le corde in verticale dal grave all\'acuto');
  await p.screenshot({ path: OUT + 'arranged.png' });
  await pick('clear', 800);
  ok(await nStr() === 3, 'Pulisci non scatta con una permanenza breve');
  await pick('clear', 1800);
  ok(await nStr() === 0, 'Pulisci con permanenza lunga cancella tutto');

  ok(errs.length === 0, 'nessun errore console ' + JSON.stringify(errs));
  await b.close(); srv.close();
})();

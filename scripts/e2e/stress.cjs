// Stress: molte corde, due mani che strimpellano a caso, registrazione e loop, salto di tempo (tab in background).
// Misura i long task e verifica che il ciclo di disegno resti vivo.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const S = __dirname + '/';
const DUR = Number(process.env.DUR || 20000);
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(path.join(S, '../../dist/index.html'))); }).listen(8767);
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  await ctx.route(/cdn\.jsdelivr\.net/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(S + 'fake_mediapipe_live.mjs') }));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__long = []; window.__frames = 0;
    new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] });
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => raf(t => { window.__frames++; cb(t); });
  });
  await p.goto('http://localhost:8767/?debug'); await p.waitForTimeout(300);
  await p.click('#closeHelp');
  await p.evaluate(() => { for (let i = 0; i < 4; i++) document.getElementById('demoBtn').click(); });
  await p.evaluate(() => { const s = window.__sp.store; for (let i = 0; i < 20; i++) s.add({ x: 100 + i * 50, y: 120 + (i % 5) * 20 }, { x: 140 + i * 50, y: 560 - (i % 7) * 25 }); });
  await p.click('#trackBtn');
  await p.waitForFunction(() => document.getElementById('trackBtn').classList.contains('live'), null, { timeout: 8000 });
  await p.keyboard.press('r');
  const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < DUR) {
    k++;
    const a = 0.5 + 0.35 * Math.sin(k / 3), c = 0.5 + 0.35 * Math.cos(k / 4);
    await p.evaluate(h => { window.__fakeHands = h; }, [
      { label: 'Right', cx: a, cy: 0.55 + 0.1 * Math.sin(k), mode: k % 9 < 6 ? 'open' : 'point', right: false },
      { label: 'Left', cx: c, cy: 0.5 + 0.1 * Math.cos(k), mode: k % 7 < 5 ? 'open' : 'point', right: true },
    ]);
    await p.waitForTimeout(30);
    if (k === 150) { await p.keyboard.press('r'); await p.keyboard.press(' '); }
  }
  const st = await p.evaluate(() => ({ frames: window.__frames, long: window.__long, ev: window.__sp.recorder.events.length, len: window.__sp.recorder.length, playing: window.__sp.player.playing }));
  const f0 = st.frames; await p.waitForTimeout(1000);
  const f1 = await p.evaluate(() => window.__frames);
  const long = st.long.sort((x, y) => y - x);
  console.log(JSON.stringify({ secs: DUR / 1000, fps: Math.round(f0 / (DUR / 1000 + 2)), framesLastSecond: f1 - f0, recEvents: st.ev, loopMs: Math.round(st.len), playing: st.playing, longTasks: long.length, worst: long.slice(0, 8), errors: errs }));
  // salto di tempo come una scheda tornata dal background durante il loop
  const t = Date.now();
  await p.evaluate(() => { const pl = window.__sp.player; pl.startMs -= 10 * 60 * 1000; });
  await p.waitForTimeout(500);
  const f2 = await p.evaluate(() => window.__frames);
  await p.waitForTimeout(1000);
  const f3 = await p.evaluate(() => window.__frames);
  console.log('dopo salto di 10 min:', { ms: Date.now() - t, framesIn1s: f3 - f2, longest: (await p.evaluate(() => window.__long.slice(-5))) });
  await b.close(); srv.close();
})();

// #34: the chat box stays on screen when the side panels are long
const { chromium } = require('playwright');
const wait = ms => new Promise(r => setTimeout(r, ms));
const fails = []; const check = (n, ok, i) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' :: ' + String(JSON.stringify(i)).slice(0, 300)); };
(async () => {
  const b = await chromium.launch(), errs = [];
  for (const [who, url] of [['DM', 'http://localhost:3999/?dm=k1'], ['player', 'http://localhost:3999/?name=Ann']]) {
    const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(url); await p.waitForFunction(() => window.tabletopReady === true, null, { timeout: 15000 }).catch(() => {}); await wait(700);
    // make the panels above the chat very long
    await p.evaluate(() => { const s = document.querySelector('aside .scroll'); const d = document.createElement('div'); d.style.height = '3000px'; d.id = 'filler34'; s.appendChild(d); });
    await wait(200);
    const r = await p.evaluate(() => { const f = document.querySelector('#chatForm').getBoundingClientRect(); const t = document.querySelector('#chatText').getBoundingClientRect(); const s = document.querySelector('aside .scroll'); return { formBottom: f.bottom, textBottom: t.bottom, h: innerHeight, scrolls: s.scrollHeight > s.clientHeight }; });
    check(who + ': the chat box is inside the window', r.formBottom <= r.h + 1 && r.textBottom <= r.h, r);
    check(who + ': the panels above scroll', r.scrolls, r);
    await p.screenshot({ path: '/home/runner/work/VTT/VTT/.build/chat34-' + who + '.png' });
  }
  check('no page errors', !errs.length, errs);
  await b.close();
  console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS'); process.exit(0);
})();

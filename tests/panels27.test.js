// 1.25.2: every panel can be hidden, the DM's own too (#28); the Combat panel says what it is, the list says when panels show (#27)
const { chromium } = require('playwright');
const wait = ms => new Promise(r => setTimeout(r, ms));
const fails = []; const check = (n, ok, i) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' :: ' + String(JSON.stringify(i)).slice(0, 300)); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:3999/?dm=k1'); await p.waitForFunction(() => window.tabletopReady === true, null, { timeout: 15000 }).catch(() => {}); await wait(800);
  const vis = (id) => p.evaluate((id) => { const s = document.getElementById(id); return !!s && getComputedStyle(s).display !== 'none' && s.getBoundingClientRect().height > 0; }, id);
  const open = () => p.evaluate(() => { const pop = document.getElementById('panelsPop'); if (pop.hidden) document.getElementById('panelsBtn').click(); });
  const tick = (name, on) => p.evaluate(([name, on]) => { const row = [...document.querySelectorAll('#panelsList .prow')].find(r => r.textContent.trim().startsWith(name)); const cb = row.querySelector('input'); if (cb.checked !== on) cb.click(); }, [name, on]);
  // the Combat panel says what it is
  const comb = await p.evaluate(() => { const s = document.getElementById('startSec'); return [s.querySelector('h2') && s.querySelector('h2').textContent, s.querySelector('.hint') && s.querySelector('.hint').textContent]; });
  check('the Combat panel has a heading and says what it is for', comb[0] === 'Combat' && /Start a fight/.test(comb[1]) && /Initiative/.test(comb[1]), comb);
  // every DM panel hides when unticked, and comes back
  for (const [id, name] of [['itemSec', 'Items'], ['startSec', 'Combat'], ['addSec', 'Add tokens'], ['massSec', 'Mass attack'], ['handoutSec', 'Handouts'], ['diceSec', 'Dice']]) {
    const before = await vis(id); await open(); await tick(name, false); await wait(150); const gone = !(await vis(id));
    await tick(name, true); await wait(150); const back = await vis(id);
    check(`${name}: hides when unticked and comes back`, before && gone && back, [before, gone, back]);
  }
  // the list says when panels show; 👁 only for panels showing now
  await open();
  const rows = await p.evaluate(() => [...document.querySelectorAll('#panelsList .prow')].map(r => [r.textContent.trim(), r.querySelector('.pgo').disabled, (r.nextElementSibling && r.nextElementSibling.classList.contains('pwhen')) ? r.nextElementSibling.textContent : '']));
  const row = (n) => rows.find(r => r[0].startsWith(n)) || [];
  check('Initiative: "shows during a fight", and no 👁 outside one', /during a fight/.test(row('Initiative')[2]) && row('Initiative')[1] === true, row('Initiative'));
  check('Combat: "shows outside a fight", 👁 works', /outside a fight/.test(row('Combat')[2]) && row('Combat')[1] === false, row('Combat'));
  check('Selected token: "when a token is selected"', /token is selected/.test(row('Selected token')[2]), row('Selected token'));
  await p.locator('#panelsPop').screenshot({ path: '/tmp/panels-list.png' });
  await p.evaluate(() => { const r = [...document.querySelectorAll('#panelsList .prow')].find(r => r.textContent.trim().startsWith('Items')); r.querySelector('.pgo').click(); }); await wait(200);
  check('👁 outlines the panel', await p.evaluate(() => document.getElementById('itemSec').classList.contains('pflash')), null);
  // a floating DM panel hides too
  await p.evaluate(() => document.querySelector('#itemSec .panbtns button[title^="Pop out"]').click()); await wait(300);
  await open(); await tick('Items', false); await wait(200);
  const fw = await p.evaluate(() => [...document.querySelectorAll('.floatwin')].filter(w => w.contains(document.getElementById('itemSec'))).map(w => w.hidden || getComputedStyle(w).display === 'none'));
  check('a floating Items window hides too', !(await vis('itemSec')) && fw.length > 0 && fw.every(Boolean), fw);
  await tick('Items', true); await wait(200);
  check('…and comes back floating', await vis('itemSec'), null);
  // after a reload it's remembered
  await tick('Add tokens', false); await p.reload(); await p.waitForFunction(() => window.tabletopReady === true, null, { timeout: 15000 }).catch(() => {}); await wait(800);
  check('a hidden DM panel stays hidden after a restart', !(await vis('addSec')), null);
  await p.screenshot({ path: '/tmp/panels-dm.png' });
  await p.locator('#startSec').screenshot({ path: '/tmp/combat-panel.png' }).catch(() => {});
  check('no page errors', !errs.length, errs);
  await b.close();
  console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS'); process.exit(0);
})();

// #31: how long a ping lasts, 1 to 10 seconds, chosen with the Ping tool
const { chromium } = require('playwright');
const wait = ms => new Promise(r => setTimeout(r, ms));
const fails = []; const check = (n, ok, i) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' :: ' + String(JSON.stringify(i)).slice(0, 300)); };
const ready = (p) => p.waitForFunction(() => window.tabletopReady === true, null, { timeout: 15000 }).catch(() => {});
(async () => {
  const b = await chromium.launch(), errs = [];
  const page = async (url) => { const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await ready(p); await wait(700); return p; };
  const dm = await page('http://localhost:3999/?dm=k1');
  await dm.click('#showPlayers').catch(() => {}); // the map players are on
  const ann = await page('http://localhost:3999/?name=Ann');
  const got = []; ann.on('websocket', (ws) => ws.on('framereceived', (f) => { try { const m = JSON.parse(f.payload); if (m.type === 'ping') got.push(m); } catch { /* binary */ } }));
  await ann.reload(); await ready(ann); await wait(700);
  check('the ping setting is hidden until the Ping tool is on', !(await ann.isVisible('#pingPop')), null);
  await ann.click('#tableBar [data-tt="ping"]');
  check('the Ping tool shows how long pings last', await ann.isVisible('#pingPop') && (await ann.textContent('#pingSecsOut')).trim() === '2 s', await ann.textContent('#pingSecsOut'));
  await ann.locator('#pingSecs').fill('8'); await wait(100);
  check('the slider shows 8 s', (await ann.textContent('#pingSecsOut')).trim() === '8 s', await ann.textContent('#pingSecsOut'));
  const cv = await ann.locator('#c').boundingBox(); await ann.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 2); await wait(600);
  check('the ping goes out with 8 seconds', got.length === 1 && got[0].secs === 8, got);
  await ann.screenshot({ path: '/tmp/ping-pop.png', clip: { x: 0, y: cv.y + cv.height - 120, width: 600, height: 120 } });
  await ann.reload(); await ready(ann); await wait(500); await ann.click('#tableBar [data-tt="ping"]');
  check('it is remembered', (await ann.textContent('#pingSecsOut')).trim() === '8 s', await ann.textContent('#pingSecsOut'));
  check('the server keeps it between 1 and 10', await dm.evaluate(() => new Promise((res) => { const ws = new WebSocket(location.origin.replace('http', 'ws')); ws.onopen = () => ws.send(JSON.stringify({ type: 'join', name: 'Zed' })); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === 'welcome') ws.send(JSON.stringify({ type: 'ping', x: 1, y: 1, secs: 99 })); if (m.type === 'ping') { res(m.secs); ws.close(); } }; setTimeout(() => res('none'), 3000); })) === 10, null);
  check('no page errors', !errs.length, errs);
  await b.close();
  console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS'); process.exit(0);
})();

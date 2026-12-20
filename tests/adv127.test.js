// 1.27.0: importing an adventure PDF as a new campaign, and the Adventure panel.
// Uses tests/fixtures/sample-adventure.pdf (made by tests/fixtures/make-adventure-pdf.py); ADV_PDF=path tries another PDF's first steps.
const { chromium } = require('playwright');
const path = require('path');
const wait = ms => new Promise(r => setTimeout(r, ms));
const fails = []; const check = (n, ok, i) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' :: ' + String(JSON.stringify(i)).slice(0, 300)); };
const ready = (p) => p.waitForFunction(() => window.tabletopReady === true, null, { timeout: 15000 }).catch(() => {});
const PDF = process.env.ADV_PDF || path.join(__dirname, 'fixtures', 'sample-adventure.pdf');
(async () => {
  const b = await chromium.launch(), errs = [];
  const page = async (url) => { const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await ready(p); await wait(700); return p; };
  const dm = await page('http://localhost:3999/?dm=k1');
  const ann = await page('http://localhost:3999/?name=Ann');
  await dm.click('#modeBuild'); await wait(200);
  check('the DM has the Import adventure button', await dm.isVisible('#advImport'), null);
  await dm.click('#modePlay'); await wait(200);
  check('no Adventure panel before an import', !(await dm.isVisible('#advSec')), null);
  // 1. read the PDF
  await dm.setInputFiles('#advIn', PDF);
  await dm.waitForFunction(() => /Step 1/.test(document.getElementById('advStep').textContent), null, { timeout: 60000 });
  const chaps = await dm.$$eval('#advBody .advcols > div:first-child .advchap', (rows) => rows.map((r) => ({ t: r.querySelector('b').textContent, on: r.querySelector('input').checked })));
  check('it found the chapters', chaps.length >= 2, chaps);
  if (process.env.ADV_PDF) { await dm.locator('#advModal .dialog').screenshot({ path: '/tmp/adv-step1.png' }); console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS'); await b.close(); process.exit(0); }
  check('the adventure chapter is ticked, the intro without areas is not', chaps.some((c) => c.t === 'Chapter 1: The Lighthouse' && c.on) && chaps.some((c) => c.t === 'Running the Adventure' && !c.on), chaps);
  check('the campaign is named after the book', (await dm.inputValue('#advBody input[maxlength="40"]')) === 'The Sunken Lantern', await dm.inputValue('#advBody input[maxlength="40"]'));
  const also = await dm.textContent('#advBody .advcols > div:last-child');
  check('it lists the map, the book creature and the magic item', /The Lighthouse/.test(also) && /Bog Lurker/.test(also) && /Potion of Healing/.test(also), also);
  await dm.locator('#advModal .dialog').screenshot({ path: '/tmp/adv-step1.png' });
  // 2. the map: the box, then the grid
  await dm.click('#advNext');
  await dm.waitForFunction(() => /Step 2/.test(document.getElementById('advStep').textContent), null, { timeout: 15000 }); await wait(800);
  const box = await dm.evaluate(() => { const b = document.querySelector('.advcrop .box'), c = document.querySelector('.advcrop canvas'); const r = b.getBoundingClientRect(), rc = c.getBoundingClientRect(); return { w: r.width / rc.width, h: r.height / rc.height, top: (r.top - rc.top) / rc.height }; });
  check('the crop box starts around the map, above its caption', box.w > 0.8 && box.h > 0.45 && box.h < 0.75 && box.top < 0.1, box);
  await dm.locator('#advModal .dialog').screenshot({ path: '/tmp/adv-crop.png' });
  // drag the bottom edge up a little and back: the box follows
  const hb = await dm.locator('.advcrop .h[data-k="s"]').boundingBox();
  await dm.mouse.move(hb.x + 7, hb.y + 7); await dm.mouse.down(); await dm.mouse.move(hb.x + 7, hb.y - 30, { steps: 4 }); await dm.mouse.up();
  const box2 = await dm.evaluate(() => { const b = document.querySelector('.advcrop .box'), c = document.querySelector('.advcrop canvas'); return b.getBoundingClientRect().height / c.getBoundingClientRect().height; });
  check('dragging an edge resizes the box', box2 < box.h - 0.02, { before: box.h, after: box2 });
  await dm.mouse.move(hb.x + 7, hb.y - 23); await dm.mouse.down(); await dm.mouse.move(hb.x + 7, hb.y + 7, { steps: 4 }); await dm.mouse.up();
  await dm.click('#advNext');
  await dm.waitForSelector('#gridModal:not([hidden])', { timeout: 15000 }); await wait(300);
  const cols = +(await dm.inputValue('#gmCols'));
  check('the grid dialog opens for the cut-out map', cols >= 10 && cols <= 40, cols);
  await dm.click('#gmOk');
  await dm.waitForFunction(() => /Ready/.test(document.getElementById('advStep').textContent), null, { timeout: 15000 });
  check('the last step says what will come in', /The Lighthouse/.test(await dm.textContent('#advBody')) && /1 creature/.test(await dm.textContent('#advBody')), await dm.textContent('#advBody'));
  // 3. import: everyone's screen opens the new campaign
  await dm.click('#advNext');
  await wait(2500); await ready(dm); await ready(ann); await wait(1200);
  check('the DM is in the new campaign', (await dm.textContent('#campBtnName')) === 'The Sunken Lantern', await dm.textContent('#campBtnName'));
  check('the players followed', /The Sunken Lantern/.test(await ann.textContent('#campLabel')), await ann.textContent('#campLabel'));
  const sc = await dm.evaluate(() => { const s = window.tabletop.scene(); return s && { name: s.name, cols: s.cols, bg: !!s.bg }; });
  check('the map is there with its picture', sc && sc.name === 'The Lighthouse' && sc.bg && sc.cols === cols, sc);
  check('the Adventure panel shows the chapter', await dm.isVisible('#advSec') && /Chapter 1: The Lighthouse/.test(await dm.textContent('#advChap')), await dm.textContent('#advChap'));
  check('players have no Adventure panel', !(await ann.isVisible('#advSec')), null);
  const keys = await dm.$$eval('#advList .adve .k', (e) => e.map((x) => x.textContent));
  check('the areas are listed by key', keys.join() === 'L1,L2,L3,L4', keys);
  check('the chapter\'s map has a button', /The Lighthouse/.test(await dm.textContent('#advMaps')), await dm.textContent('#advMaps'));
  check('the magic item is in the Items list', /Potion of Healing/.test(await dm.textContent('#itemList')), await dm.textContent('#itemList'));
  // read aloud
  await dm.click('#advList .adve:has(.k:text("L3")) .ah .t'); await wait(200);
  check('an area opens with its read-aloud box and creatures', /green-glowing lantern/.test(await dm.textContent('#advList')) && /Bog Lurker/.test(await dm.textContent('#advList')) && /Zombie \(level 2\+\)/.test(await dm.textContent('#advList')), await dm.textContent('#advList'));
  await dm.click('#advList button:has-text("Read to players")'); await wait(600);
  check('the players see it read out', /green-glowing lantern/.test(await ann.textContent('#log')), (await ann.textContent('#log')).slice(-200));
  // creatures, hidden
  await dm.click('#advList button:has-text("Bog Lurker")'); await wait(600);
  const tok = await dm.evaluate(() => Object.values(window.tabletop.scene().tokens).map((t) => ({ l: t.label, srd: t.srd, hidden: t.hidden, hp: t.hp })));
  check('the book creature goes on the map, hidden', tok.length === 1 && tok[0].srd === 'book-bog-lurker' && tok[0].hidden && tok[0].hp === 26, tok);
  check('the players don\'t see it', (await ann.evaluate(() => Object.keys((window.tabletop.scene() || {}).tokens || {}).length)) === 0, null);
  // the stat block from the book
  await dm.click('#advList button:has-text("Bog Lurker")', { button: 'right' }); await wait(300);
  check('right-click shows its stat block', /Swamp Stench/.test(await dm.textContent('#sbBody')), (await dm.textContent('#sbBody')).slice(0, 200));
  await dm.keyboard.press('Escape'); await dm.evaluate(() => { const m = document.getElementById('statModal'); if (m) m.hidden = true; });
  // a pin (the read-aloud text on the DM's screen goes away with a click first)
  if (await dm.isVisible('#narration')) { await dm.click('#narration'); await wait(800); }
  await dm.click('#advList .adve:has(.k:text("L1")) .ah button'); await wait(200);
  check('marking asks for a square', await dm.isVisible('#aimBar') && /L1/.test(await dm.textContent('#aimTitle')), await dm.textContent('#aimTitle'));
  const cv = await dm.locator('#c').boundingBox();
  await dm.mouse.click(cv.x + cv.width / 2, cv.y + cv.height / 2); await wait(600);

  const labs = await dm.evaluate(() => Object.values(window.tabletop.scene().labels || {}).map((l) => ({ t: l.text, dm: l.dmOnly })));
  check('the area gets a DM-only label', labs.length === 1 && labs[0].t === 'L1' && labs[0].dm, labs);
  check('players don\'t see the label', (await ann.evaluate(() => Object.keys((window.tabletop.scene() || {}).labels || {}).length)) === 0, null);
  check('the area shows it\'s marked', (await dm.textContent('#advList .adve:has(.k:text("L1")) .ah button')) === '📍', await dm.textContent('#advList .adve:has(.k:text("L1")) .ah button'));
  // tick it off, fix a name
  await dm.click('#advList .adve:has(.k:text("L2")) input[type=checkbox]'); await wait(400);
  check('ticking an area off sticks', await dm.evaluate(() => document.querySelector('#advList .adve:nth-child(3)').classList.contains('done') || [...document.querySelectorAll('#advList .adve.done .k')].some((k) => k.textContent === 'L2')), null);
  await dm.click('#advList .adve:has(.k:text("L2")) .ah .t'); await dm.click('#advList button:has-text("Fix the text")');
  await dm.fill('#advList .adve:has(.k:text("L2")) input[maxlength="80"]', 'Store Room'); await dm.click('#advList .adve:has(.k:text("L2")) button:has-text("Save")'); await wait(500);
  check('a section\'s name can be fixed', /Store Room/.test(await dm.textContent('#advList .adve:has(.k:text("L2")) .t')), await dm.textContent('#advList .adve:has(.k:text("L2")) .t'));
  await dm.fill('#advFind', 'lurker'); await wait(100);
  check('finding by creature', (await dm.$$eval('#advList .adve .k', (e) => e.map((x) => x.textContent))).join() === 'L3', null);
  await dm.fill('#advFind', '');
  await dm.locator('#advSec').screenshot({ path: '/tmp/adv-panel.png' });
  // the old campaign is still there
  await dm.click('#campBtn'); await wait(400);
  check('the old campaign is kept', /My campaign/.test(await dm.textContent('#campList')), await dm.textContent('#campList'));
  check('no page errors', !errs.length, errs);
  await b.close();
  console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS'); process.exit(0);
})();

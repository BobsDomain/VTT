// 1.26.0: the campaigns popup (#30) and the Notes panel (#29) on screen
const { chromium } = require('playwright');
const wait = ms => new Promise(r => setTimeout(r, ms));
const fails = []; const check = (n, ok, i) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' :: ' + String(JSON.stringify(i)).slice(0, 300)); };
const ready = (p) => p.waitForFunction(() => window.tabletopReady === true, null, { timeout: 15000 }).catch(() => {});
(async () => {
  const b = await chromium.launch(), errs = [];
  const page = async (url) => { const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await ready(p); await wait(700); return p; };
  const dm = await page('http://localhost:3999/?dm=k1');
  const ann = await page('http://localhost:3999/?name=Ann'), bo = await page('http://localhost:3999/?name=Bo');
  // players with no character: get past any join box
  check('the DM sees 📜 My campaign', (await dm.textContent('#campBtnName')) === 'My campaign', await dm.textContent('#campBtnName'));
  check('players see the campaign name', /My campaign/.test(await ann.textContent('#campLabel')) && await ann.isVisible('#campLabel'), await ann.textContent('#campLabel'));
  check('players have no campaign button', !(await ann.isVisible('#campBtn')), null);
  // notes from the panel
  check('everyone has a Notes panel', await ann.isVisible('#notesSec') && await dm.isVisible('#notesSec'), null);
  await ann.click('#ntNew'); await ann.fill('#ntTitle', 'Lord Varrick'); await ann.selectOption('#ntKind', 'person'); await ann.fill('#ntText', 'Owns the mill.\nLied about the wolves.'); await ann.click('#ntSave'); await wait(500);
  await ann.click('#ntNew'); await ann.fill('#ntTitle', 'Old well'); await ann.selectOption('#ntKind', 'place'); await ann.uncheck('#ntShared'); await ann.click('#ntSave'); await wait(500);
  const boCards = await bo.$$eval('.ntcard .nttitle', e => e.map(x => x.textContent));
  check("Bo sees Ann's shared note, not her private one", boCards.length === 1 && boCards[0] === 'Lord Varrick', boCards);
  check('Bo is told about it', await bo.evaluate(() => [...document.querySelectorAll('.toast, #toast, [class*="toast"]')].some(t => /Ann added a note: Lord Varrick/.test(t.textContent))), null);
  const annCards = await ann.$$eval('.ntcard', e => e.map(x => x.textContent));
  check('Ann sees both, marked Party and Only me', annCards.length === 2 && annCards.some(t => /Old well.*Only me/.test(t)) && annCards.some(t => /Lord Varrick.*Party/.test(t)), annCards);
  // filter and search
  await ann.click('.ntchip[data-kind="place"]'); await wait(100);
  check('the Places filter shows only places', (await ann.$$eval('.ntcard .nttitle', e => e.map(x => x.textContent))).join() === 'Old well', null);
  await ann.click('.ntchip[data-kind=""]'); await ann.fill('#ntSearch', 'wolves'); await wait(100);
  check('searching finds words in the text', (await ann.$$eval('.ntcard .nttitle', e => e.map(x => x.textContent))).join() === 'Lord Varrick', null);
  await ann.fill('#ntSearch', '');
  // Bo adds to it
  await bo.click('.ntcard .nthead'); await bo.click('.ntcard button:has-text("Edit")');
  check("Bo can't make Ann's note private", !(await bo.isVisible('#ntSharedRow')), null);
  await bo.fill('#ntText', 'Owns the mill.\nLied about the wolves.\nHas a fresh scar.'); await bo.click('#ntSave'); await wait(500);
  await ann.click('.ntcard:has-text("Lord Varrick") .nthead'); await wait(100);
  const annV = await ann.textContent('.ntcard:has-text("Lord Varrick")');
  check('Ann sees what Bo added, and that he changed it', /fresh scar/.test(annV) && /changed by Bo/.test(annV), annV);
  await ann.locator('#notesSec').screenshot({ path: '/tmp/notes-panel.png' });
  // the DM starts a new campaign from the popup
  await dm.click('#campBtn'); await wait(300);
  check('the popup lists the campaign being played', /My campaign/.test(await dm.textContent('#campList')) && /Playing now/.test(await dm.textContent('#campList')), await dm.textContent('#campList'));
  await dm.fill('#campNewName', 'Curse of Strahd'); await dm.click('#campNewBtn');
  await wait(2500); await ready(dm); await ready(ann); await wait(1200);
  check('the DM\'s screen opened the new campaign', (await dm.textContent('#campBtnName')) === 'Curse of Strahd', await dm.textContent('#campBtnName'));
  check("Ann's screen followed, with no notes", /Curse of Strahd/.test(await ann.textContent('#campLabel')) && (await ann.$$('.ntcard')).length === 0, await ann.textContent('#campLabel'));
  await dm.click('#campBtn'); await wait(500);
  await dm.locator('#campPop').screenshot({ path: '/tmp/camp-pop.png' });
  // switch back
  await dm.click('#campList button[data-camp]'); await wait(2500); await ready(dm); await ready(ann); await wait(1200);
  check('back to My campaign, notes and all', (await dm.textContent('#campBtnName')) === 'My campaign' && (await ann.$$('.ntcard')).length === 2, await dm.textContent('#campBtnName'));
  check('no page errors', !errs.length, errs);
  await b.close();
  console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS'); process.exit(0);
})();

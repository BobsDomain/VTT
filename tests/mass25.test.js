// 1.25.0: mass attacks (#25)
const WebSocket = require('ws');
const { chromium } = require('playwright');
const wait = ms => new Promise(r => setTimeout(r, ms));
const client = (name, key) => new Promise(r => { const w = new WebSocket('ws://localhost:3999'); w.msgs = []; w.on('message', d => w.msgs.push(JSON.parse(d))); w.on('open', () => { w.send(JSON.stringify({ type: 'join', name, key })); setTimeout(() => r(w), 300); }); });
const fails = []; const check = (n, ok, i) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' :: ' + String(JSON.stringify(i)).slice(0, 300)); };
(async () => {
  const dm = await client('DM', 'k1'), pl = await client('Ann'), J = (w, o) => w.send(JSON.stringify(o));
  const tiles = {}; for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) tiles[x + ',' + y] = 'stone';
  J(dm, { type: 'sceneCreate', name: 'Field', cols: 30, rows: 20, content: { tiles, props: [] } }); await wait(500);
  const id = dm.msgs.filter(m => m.type === 'sceneAdded').pop().scene.id; J(dm, { type: 'sceneActivate', sceneId: id }); await wait(300);
  const toks = () => Object.values(dm.msgs.filter(m => m.type === 'token').reduce((a, m) => (a[m.token.id] = m.token, a), {}));
  const by = (l) => toks().find(t => t.label === l);
  for (let i = 1; i <= 6; i++) J(dm, { type: 'addToken', sceneId: id, label: 'Gob' + i, x: 3 + i, y: 3, srd: 'goblin', hp: 7, maxHp: 7 });
  J(dm, { type: 'addToken', sceneId: id, label: 'Ann', x: 10, y: 12, owner: 'Ann', hp: 200, maxHp: 200, ac: 1 });
  J(dm, { type: 'addToken', sceneId: id, label: 'Bo', x: 12, y: 12, owner: 'Bo', hp: 200, maxHp: 200, ac: 40 });
  J(dm, { type: 'addToken', sceneId: id, label: 'Ogre', x: 16, y: 12, srd: 'ogre', hp: 59, maxHp: 59 });
  await wait(500);
  // --- the server: 6 × 2 at a token's AC
  dm.msgs = dm.msgs.filter(m => m.type !== 'massResult');
  J(dm, { type: 'massAttack', sceneId: id, count: 6, each: 2, bonus: 4, damage: '1d6+2', dtype: 'piercing', target: by('Ann').id, label: 'Goblin archers' }); await wait(400);
  let R = dm.msgs.filter(m => m.type === 'massResult').pop();
  check('12 rolls come back to the DM', R && R.rolls.length === 12, R && R.rolls.length);
  check('the AC is the target token\'s', R && R.ac === 1, R && R.ac);
  check('against AC 1 everything but a natural 1 hits', R && R.rolls.every(r => r.hit === (r.nat !== 1)), R && R.rolls.map(r => [r.nat, r.hit]));
  check('damage is in range, crits doubled', R && R.rolls.every(r => r.crit ? r.dmg >= 4 && r.dmg <= 14 : r.dmg >= 3 && r.dmg <= 8), R && R.rolls.map(r => [r.nat, r.dmg]));
  check('players see nothing of it', !pl.msgs.some(m => m.type === 'massResult' || (m.type === 'chat' && /Goblin archers/.test(m.entry.text))), null);
  check('the DM gets a summary in chat', dm.msgs.some(m => m.type === 'chat' && /Goblin archers: 6 × 2 attacks at \+4 vs AC 1 \(Ann\)/.test(m.entry.text)), dm.msgs.filter(m => m.type === 'chat').map(m => m.entry.text).pop());
  J(dm, { type: 'massAttack', sceneId: id, count: 4, each: 1, bonus: 4, damage: '1d6', ac: 40 }); await wait(300); R = dm.msgs.filter(m => m.type === 'massResult').pop();
  check('vs AC 40 only natural 20s hit', R.rolls.every(r => r.hit === (r.nat === 20)), R.rolls.map(r => [r.nat, r.hit]));
  J(dm, { type: 'massAttack', sceneId: id, count: 3, each: 1, bonus: 2, damage: '1d4', ac: null }); await wait(300); R = dm.msgs.filter(m => m.type === 'massResult').pop();
  check('with no AC the hits are left to the DM (except 20s and 1s)', R.ac == null && R.rolls.every(r => r.hit === (r.nat === 20 ? true : r.nat === 1 ? false : null)), R.rolls.map(r => [r.nat, r.hit]));
  J(dm, { type: 'massAttack', sceneId: id, count: 2, damage: 'banana' }); await wait(300);
  check('bad damage is refused', /isn't a dice roll/.test((dm.msgs.filter(m => m.type === 'error').pop() || {}).message || ''), (dm.msgs.filter(m => m.type === 'error').pop() || {}).message);
  // player can't use it
  pl.msgs = []; J(pl, { type: 'massAttack', sceneId: id, count: 2, damage: '1d6', ac: 1 }); J(pl, { type: 'massApply', sceneId: id, hits: [{ target: by('Bo').id, amount: 50 }] }); await wait(300);
  check('players can\'t roll or apply them', !pl.msgs.some(m => m.type === 'massResult') && by('Bo').hp === 200, by('Bo').hp);
  // apply: resistances per damage type (ogre: none; use two types and check sums), several targets
  J(dm, { type: 'massApply', sceneId: id, label: 'Volley', dtype: 'piercing', dtype2: 'fire', hits: [{ target: by('Ann').id, amount: 5, amount2: 2 }, { target: by('Ann').id, amount: 4 }, { target: by('Bo').id, amount: 6 }] }); await wait(400);
  check('each hit lands on its own target', by('Ann').hp === 189 && by('Bo').hp === 194, [by('Ann').hp, by('Bo').hp]);
  const line = pl.msgs.filter(m => m.type === 'chat').map(m => m.entry.text).filter(t => /Volley/.test(t)).pop();
  check('the table sees who was hit and for how much', line && /Ann: 2 hits, 11 piercing \+ fire damage \(189\/200\)/.test(line) && /Bo: 1 hit, 6/.test(line), line);
  J(dm, { type: 'massApply', sceneId: id, label: 'Quiet', dtype: 'piercing', secret: true, hits: [{ target: by('Ann').id, amount: 1 }] }); await wait(300);
  check('"keep it to myself" keeps the line from players', !pl.msgs.some(m => m.type === 'chat' && /Quiet/.test(m.entry.text)) && dm.msgs.some(m => m.type === 'chat' && /Quiet/.test(m.entry.text)), null);

  // --- the DM's panel
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1400, height: 950 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:3999/?dm=k1'); await p.waitForFunction(() => window.tabletopReady === true, null, { timeout: 15000 }).catch(() => {}); await wait(800);
  check('the Mass attack panel is there for the DM', await p.evaluate(() => { const s = document.getElementById('massSec'); return !!s && getComputedStyle(s).display !== 'none'; }), null);
  check('it is in the Panels list', await p.evaluate(() => { document.getElementById('panelsBtn').click(); const t = document.getElementById('panelsList').innerText; document.getElementById('panelsBtn').click(); return /Mass attack/.test(t); }), null);
  // select a goblin: fill from its Shortbow
  await p.evaluate(() => { const v = window.tabletop.view; v.zoom = 0.6; v.x = 20; v.y = 20; }); await wait(200);
  const pt = await p.evaluate(() => window.tabletop.cellToScreen(4, 3)); await p.mouse.click(pt[0], pt[1]); await wait(600);
  const opts = await p.evaluate(() => [...document.querySelectorAll('#msFrom option')].map(o => o.textContent));
  check('a selected goblin offers its attacks to fill in', !(await p.evaluate(() => document.getElementById('msFill').hidden)) && opts.some(o => /Shortbow/.test(o)), opts);
  await p.evaluate(() => { const s = document.getElementById('msFrom'); const o = [...s.options].find(x => /Shortbow/.test(x.textContent)); s.value = o.value; s.dispatchEvent(new Event('change')); });
  const form = await p.evaluate(() => ['msCount', 'msBonus', 'msDmg', 'msType', 'msLabel'].map(i => document.getElementById(i).value));
  check('filled: 6 goblins, +4, 1d6+2 piercing', form[0] === '6' && form[1] === '4' && /1d6 ?\+ ?2/.test(form[2]) && form[3] === 'piercing' && /Goblin: Shortbow/.test(form[4]), form);
  await p.fill('#msEach', '2');
  await p.evaluate((ann) => { const s = document.getElementById('msTarget'); s.dispatchEvent(new Event('focus')); s.value = ann; s.dispatchEvent(new Event('change')); }, by('Ann').id);
  await p.click('#msRoll'); await wait(600);
  const sum = await p.evaluate(() => [document.querySelector('.msSum') && document.querySelector('.msSum').textContent, document.querySelectorAll('.msDie').length]);
  check('all together: a summary and 12 dice', sum[0] && /of 12 hit/.test(sum[0]) && sum[1] === 12, sum);
  await p.screenshot({ path: '/tmp/mass-all.png' });
  await p.locator('#massSec').screenshot({ path: '/tmp/mass-panel.png' });
  const before = by('Ann').hp, sumDmg = await p.evaluate(() => +/· (\d+) piercing/.exec(document.querySelector('.msSum').textContent)[1]);
  await p.click('#msApply'); await wait(500);
  check('Apply lands it all on Ann', by('Ann').hp === before - sumDmg, [before, sumDmg, by('Ann').hp]);
  // one by one: send every hit to Bo, then move one to the Ogre
  await p.selectOption('#msView', 'each');
  await p.evaluate(() => { const s = document.getElementById('msTarget'); s.value = ''; s.dispatchEvent(new Event('change')); });
  await p.fill('#msAc', '1'); await p.click('#msRoll'); await wait(600);
  const rows = await p.evaluate(() => document.querySelectorAll('.msRow').length);
  check('one by one: a row per attack', rows === 12, rows);
  await p.evaluate((bo) => { const s = document.querySelector('#msOut .row select'); s.dispatchEvent(new Event('focus')); s.value = bo; s.dispatchEvent(new Event('change')); }, by('Bo').id);
  const hitRows = await p.evaluate(() => [...document.querySelectorAll('.msRow')].map((r, i) => [i, r.classList.contains('hit')]).filter(x => x[1]).map(x => x[0]));
  await p.evaluate(([i, og]) => { const s = document.querySelectorAll('.msRow select')[i]; s.dispatchEvent(new Event('focus')); s.value = og; s.dispatchEvent(new Event('change')); }, [hitRows[0], by('Ogre').id]);
  await p.screenshot({ path: '/tmp/mass-each.png' }); await p.locator('#massSec').screenshot({ path: '/tmp/mass-each-panel.png' });
  const boB = by('Bo').hp, ogB = by('Ogre').hp;
  await p.click('#msApply'); await wait(500);
  check('the hits are shared out as assigned', by('Bo').hp < boB && by('Ogre').hp < ogB, [boB, by('Bo').hp, ogB, by('Ogre').hp]);
  check('no page errors', !errs.length, errs);
  await b.close();
  console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS'); process.exit(0);
})();

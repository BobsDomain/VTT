// 1.26.0: campaigns (#30) and notes (#29)
const WebSocket = require('ws');
const fs = require('fs');
const wait = ms => new Promise(r => setTimeout(r, ms));
const client = (name, key) => new Promise(r => { const w = new WebSocket('ws://localhost:3999'); w.msgs = []; w.on('message', d => w.msgs.push(JSON.parse(d))); w.on('open', () => { w.send(JSON.stringify({ type: 'join', name, key })); setTimeout(() => r(w), 400); }); });
const fails = []; const check = (n, ok, i) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' :: ' + String(JSON.stringify(i)).slice(0, 300)); };
const last = (w, t) => w.msgs.filter(m => m.type === t).pop();
const J = (w, o) => w.send(JSON.stringify(o));
(async () => {
  let dm = await client('DM', 'k1'), ann = await client('Ann'), bo = await client('Bo');
  let W = last(dm, 'welcome');
  check('the table starts as one campaign, "My campaign"', W.state.campaign === 'My campaign' && W.state.campaigns.length === 1 && W.state.campaigns[0].active, W.state.campaigns);
  check('players are told the campaign name', last(ann, 'welcome').state.campaign === 'My campaign', null);
  // notes
  J(ann, { type: 'noteSave', title: 'Lord Varrick', text: 'Owns the mill. Lied about the wolves.', kind: 'person', shared: true });
  J(ann, { type: 'noteSave', title: 'My secret', text: 'I stole his ring', kind: 'thing', shared: false });
  J(dm, { type: 'noteSave', title: 'Varrick is the werewolf', text: '', kind: 'person', shared: false });
  await wait(400);
  const nA = last(ann, 'notes').notes, nB = last(bo, 'notes').notes, nD = last(dm, 'notes').notes;
  check('Ann sees her shared and private notes', nA.length === 2 && nA.find(n => n.title === 'My secret').mine, nA.map(n => n.title));
  check('Bo sees only the shared one', nB.length === 1 && nB[0].title === 'Lord Varrick' && !nB[0].mine, nB.map(n => n.title));
  check("the DM sees the shared one and their own, not Ann's private note", nD.length === 2 && !nD.some(n => n.title === 'My secret') && nD.some(n => n.title === 'Varrick is the werewolf'), nD.map(n => n.title));
  check('nobody sees whose key a note has', !JSON.stringify(nA).includes('owner'), null);
  const varrick = nB[0].id, secret = nA.find(n => n.title === 'My secret').id;
  J(bo, { type: 'noteSave', id: varrick, title: 'Lord Varrick', text: 'Owns the mill. Lied about the wolves. Has a scar.', kind: 'person', shared: false }); await wait(300);
  let v = last(ann, 'notes').notes.find(n => n.id === varrick);
  check('anyone can add to a shared note, but only its writer can make it private', v.text.includes('scar') && v.shared === true && v.editedBy === 'Bo', v);
  J(bo, { type: 'noteDelete', id: varrick }); J(bo, { type: 'noteSave', id: secret, title: 'hacked', text: 'x' }); J(bo, { type: 'noteDelete', id: secret }); await wait(300);
  const nA2 = last(ann, 'notes').notes;
  check("Bo can't delete Ann's note, or touch her private one", nA2.length === 2 && nA2.find(n => n.id === secret).title === 'My secret', nA2.map(n => n.title));
  J(dm, { type: 'noteSave', title: '', text: '   ' }); await wait(200);
  check('an empty note is refused', /needs a title/.test((last(dm, 'error') || {}).message || ''), last(dm, 'error'));
  // a map and a passcode in the first campaign
  J(dm, { type: 'sceneCreate', name: 'Phandalin', cols: 20, rows: 20 }); await wait(300);
  J(dm, { type: 'setPasscode', passcode: '' }); await wait(200);
  // a new campaign
  J(dm, { type: 'campaignNew', name: 'Curse of Strahd' }); await wait(600);
  check('everyone is told the campaign changed', !!last(ann, 'campaignChanged') && last(dm, 'campaignChanged').name === 'Curse of Strahd', last(ann, 'campaignChanged'));
  check('the first campaign was put away in data/campaigns', fs.readdirSync((process.env.TT_DATA || '/tmp/tt-data') + '/campaigns').length === 1, fs.readdirSync((process.env.TT_DATA || '/tmp/tt-data') + '/campaigns'));
  dm.close(); ann.close(); bo.close();
  dm = await client('DM', 'k1'); ann = await client('Ann');
  W = last(dm, 'welcome');
  check('the new campaign: its name, one fresh map, no notes', W.state.campaign === 'Curse of Strahd' && Object.keys(W.state.scenes).length === 1 && !W.state.notes.length && Object.values(W.state.scenes)[0].name === 'First map', [W.state.campaign, Object.values(W.state.scenes).map(s => s.name), W.state.notes.length]);
  check('both campaigns are listed, the new one playing', W.state.campaigns.length === 2 && W.state.campaigns[0].name === 'Curse of Strahd' && W.state.campaigns[0].active && W.state.campaigns[1].maps === 2, W.state.campaigns);
  check('Ann sees no notes here', !last(ann, 'welcome').state.notes.length, null);
  J(ann, { type: 'noteSave', title: 'Ireena', kind: 'person', shared: true, text: 'Burgomaster\'s daughter' }); await wait(300);
  // rename the old one, then switch back
  const first = W.state.campaigns[1].id;
  J(dm, { type: 'campaignRename', id: first, name: 'Lost Mine' }); await wait(300);
  check('renaming a campaign that is put away', last(dm, 'campaigns').list.find(c => c.id === first).name === 'Lost Mine', last(dm, 'campaigns').list);
  J(dm, { type: 'campaignSwitch', id: first }); await wait(600);
  dm.close(); ann.close();
  dm = await client('DM', 'k1'); ann = await client('Ann');
  W = last(dm, 'welcome');
  check('back in Lost Mine: its maps and notes are all there', W.state.campaign === 'Lost Mine' && Object.values(W.state.scenes).some(s => s.name === 'Phandalin') && W.state.notes.some(n => n.title === 'Lord Varrick') && !W.state.notes.some(n => n.title === 'Ireena'), [W.state.campaign, Object.values(W.state.scenes).map(s => s.name), W.state.notes.map(n => n.title)]);
  check("Ann's private note came back too", last(ann, 'welcome').state.notes.some(n => n.title === 'My secret'), null);
  // deleting: not the one being played
  const strahd = W.state.campaigns.find(c => !c.active).id;
  J(dm, { type: 'campaignDelete', id: W.state.campaigns.find(c => c.active).id }); await wait(200);
  J(dm, { type: 'campaignDelete', id: strahd }); await wait(300);
  const L = last(dm, 'campaigns').list;
  check("the campaign being played can't be deleted; another can", L.length === 1 && L[0].name === 'Lost Mine', L);
  check('a deleted campaign is kept in campaigns/deleted', fs.readdirSync((process.env.TT_DATA || '/tmp/tt-data') + '/campaigns/deleted').length === 1, null);
  // players can't do any of it
  J(ann, { type: 'campaignNew', name: 'Hack' }); J(ann, { type: 'campaigns' }); await wait(300);
  check("players can't start or list campaigns", !last(ann, 'campaignChanged') && !last(ann, 'campaigns'), null);
  // new campaign bringing characters: the characters object goes along (none imported here, so just check it doesn't break)
  J(dm, { type: 'campaignNew', name: 'Same party', characters: true }); await wait(600);
  dm.close(); dm = await client('DM', 'k1');
  check('a new campaign with the party brought along opens', last(dm, 'welcome').state.campaign === 'Same party', null);
  console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS'); process.exit(0);
})();

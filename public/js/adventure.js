// The Adventure panel (1.27): an adventure imported from a PDF, chapter by chapter. Each area or section shows its
// read-aloud boxes (one click reads them to the table), the DM's notes, and its creatures (one click puts them on the
// map, hidden). 📍 marks where an area is on a map (a label only the DM sees); clicking a marked area goes there.
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const CHAP_KEY = 'tt-adv-chapter';

// **Bold.** run-in labels, kept as bold
function para(t) {
  const p = el('p'); const m = /^\*\*(.+?)\*\*\s*(.*)$/s.exec(t);
  if (m) { p.append(el('b', '', m[1] + ' '), m[2]); } else p.textContent = t;
  return p;
}

export function createAdventure(api) {
  let adv = null, open = new Set(), editing = null, chap = 0;
  try { chap = +localStorage.getItem(CHAP_KEY) || 0; } catch { /* no storage */ }
  const sec = $('advSec');

  function set(a) {
    adv = a && Array.isArray(a.chapters) ? a : null;
    sec.hidden = !adv || !api.isDM();
    if (!adv) return;
    if (chap >= adv.chapters.length) chap = 0;
    const sel = $('advChap'); sel.innerHTML = '';
    adv.chapters.forEach((c, i) => { const o = el('option', '', c.title); o.value = i; sel.append(o); });
    sel.value = chap;
    render(); setTimeout(render, 0); // again once the maps have arrived, for their names
  }
  $('advChap').onchange = () => { chap = +$('advChap').value || 0; try { localStorage.setItem(CHAP_KEY, chap); } catch { /* no storage */ } open.clear(); render(); };
  $('advFind').oninput = () => render();

  const find = (id) => { for (const c of adv.chapters) for (const e of c.entries) if (e.id === id) return e; return null; };
  const creaturesText = (cs) => cs.map((c) => `${c.n > 1 ? c.n + '× ' : ''}${c.name}${c.level ? ` (level ${c.level}+)` : ''}`).join(', ');

  function render() {
    if (!adv) return;
    const q = $('advFind').value.trim().toLowerCase();
    const list = $('advList'); list.innerHTML = '';
    // searching looks through every chapter; otherwise the chosen one
    const chs = q ? adv.chapters : [adv.chapters[chap]].filter(Boolean);
    const maps = $('advMaps'); maps.innerHTML = '';
    if (!q) for (const id of (adv.chapters[chap] || {}).maps || []) {
      const b = el('button', '', '🗺 ' + (api.sceneName(id) || 'Map')); b.title = 'Open this chapter\'s map';
      b.onclick = () => { if (!api.openScene(id)) api.toast('That map has been deleted'); };
      maps.append(b);
    }
    maps.hidden = !maps.children.length;
    let shown = 0;
    for (const c of chs) for (const e of c.entries) {
      if (q && !(`${e.key || ''} ${e.title} ${e.creatures.map((x) => x.name).join(' ')}`.toLowerCase().includes(q))) continue;
      shown++;
      list.append(entryEl(e, q ? c : null));
    }
    $('advHint').textContent = !shown ? (q ? 'Nothing matches.' : 'Nothing in this chapter.') : q ? '' : 'Click an area to open it. 📍 marks it on the map (only you see the mark); ✓ ticks it off.';
  }

  function entryEl(e, chapter) {
    const box = el('div', 'adve' + (e.done ? ' done' : '') + (e.level === 1 && !e.key ? ' lvl1' : ''));
    const head = el('div', 'ah');
    const tick = el('input'); tick.type = 'checkbox'; tick.checked = !!e.done; tick.title = 'Done: the party has been here';
    tick.onclick = (ev) => { ev.stopPropagation(); api.send({ type: 'advDone', entry: e.id, done: tick.checked }); };
    head.append(tick);
    if (e.key) head.append(el('span', 'k', e.key));
    const t = el('span', 't', e.title); t.title = chapter ? `${chapter.title}: ${e.title}` : e.title; head.append(t);
    if (e.creatures.length) { const i = el('span', '', '⚔'); i.title = creaturesText(e.creatures); head.append(i); }
    if (e.read.length) { const i = el('span', '', '📖'); i.title = 'Has read-aloud text'; head.append(i); }
    const pin = el('button', 'fixed', e.pin ? '📍' : '＋📍');
    pin.title = e.pin ? `Marked on ${api.sceneName(e.pin.scene) || 'a map'}: click to go there (Shift+click to mark it again)` : 'Mark where this is: click it, then click the map';
    pin.style.cssText = 'padding:1px 6px;font-size:12px;' + (e.pin ? '' : 'opacity:.6');
    pin.onclick = (ev) => { ev.stopPropagation(); if (e.pin && !ev.shiftKey) goTo(e); else markPin(e); };
    head.append(pin);
    head.onclick = () => { if (open.has(e.id)) open.delete(e.id); else open.add(e.id); render(); };
    box.append(head);
    if (open.has(e.id)) box.append(editing === e.id ? editEl(e) : bodyEl(e));
    return box;
  }

  function bodyEl(e) {
    const b = el('div', 'ab'); b.style.userSelect = 'text';
    e.read.forEach((r, i) => {
      const rd = el('div', 'read', r); b.append(rd);
      const row = el('div', 'row'), go = el('button', 'primary', '📖 Read to players');
      go.title = 'Shows this text to everyone at the table, as narration';
      go.onclick = () => { api.send({ type: 'chat', text: r, narrate: true }); api.toast('Read to the table'); };
      row.append(go); if (e.read.length > 1) row.append(el('span', 'hint', `box ${i + 1} of ${e.read.length}`)); b.append(row);
    });
    if (e.creatures.length) {
      const cr = el('div', 'cr');
      const main = e.creatures.filter((c) => !c.level), extra = e.creatures.filter((c) => c.level);
      const btn = (c) => {
        const bt = el('button', '', `⚔ ${c.n > 1 ? c.n + '× ' : ''}${c.name}${c.level ? ` (level ${c.level}+)` : ''}`);
        bt.title = 'Put on the map, hidden from players: near the 📍 mark if it\'s on this map, else the middle of your view. Right-click for the stat block.';
        bt.onclick = async () => { await api.loadMonsters(); if (!api.monster(c.id)) return api.toast(`No stat block for ${c.name}`); place([{ id: c.id, n: c.n }], e); };
        bt.oncontextmenu = async (ev) => { ev.preventDefault(); await api.loadMonsters(); const m = api.monster(c.id); if (m) api.statBlock(m); };
        return bt;
      };
      main.forEach((c) => cr.append(btn(c)));
      if (main.length > 1) { const all = el('button', 'primary', '⚔ All of them'); all.onclick = async () => { await api.loadMonsters(); place(main.filter((c) => api.monster(c.id)).map((c) => ({ id: c.id, n: c.n })), e); }; cr.append(all); }
      extra.forEach((c) => cr.append(btn(c)));
      b.append(cr);
    }
    if (e.text) { const tx = el('div', 'txt'); for (const p of e.text.split(/\n{2,}/)) if (p.trim()) tx.append(para(p.trim())); b.append(tx); }
    const row = el('div', 'row'), ed = el('button', '', '✏ Fix the text'); ed.title = 'The PDF reading isn\'t perfect: change the name, the read-aloud text or the notes';
    ed.onclick = () => { editing = e.id; render(); };
    row.append(ed);
    if (e.pin) { const un = el('button', '', 'Remove the 📍'); un.onclick = () => api.send({ type: 'advPin', entry: e.id, clear: true, sceneId: e.pin.scene }); row.append(un); }
    b.append(row);
    return b;
  }

  function editEl(e) {
    const b = el('div', 'ab');
    const ti = el('input'); ti.value = e.title; ti.maxLength = 80;
    const rd = el('textarea'); rd.rows = 6; rd.value = e.read.join('\n\n---\n\n'); rd.placeholder = 'Read-aloud text (separate boxes with a line of ---)';
    const tx = el('textarea'); tx.rows = 8; tx.value = e.text; tx.placeholder = 'Notes';
    const row = el('div', 'row'), ok = el('button', 'primary', 'Save'), no = el('button', '', 'Cancel');
    ok.onclick = () => { api.send({ type: 'advEdit', entry: e.id, title: ti.value, read: rd.value.split(/\n\s*---\s*\n/).map((s) => s.trim()).filter(Boolean), text: tx.value }); editing = null; };
    no.onclick = () => { editing = null; render(); };
    row.append(ok, no);
    b.append(el('div', 'hint', 'Name'), ti, el('div', 'hint', 'Read-aloud'), rd, el('div', 'hint', 'Notes (a paragraph starting **Label.** shows the label in bold)'), tx, row);
    return b;
  }

  function place(picked, e) {
    const here = e.pin && e.pin.scene === api.sceneId() ? { x: e.pin.x, y: e.pin.y } : null;
    const n = api.place(picked, here);
    if (n) api.toast(`Placed ${n} creature${n === 1 ? '' : 's'}, hidden from players. Reveal them when the party sees them.`, 5000);
    else api.toast('Open a map first');
  }
  async function markPin(e) {
    const c = await api.pick(`Click where ${e.key || e.title} is on this map`);
    if (!c) return;
    api.send({ type: 'advPin', entry: e.id, sceneId: api.sceneId(), x: c.x + 0.5, y: c.y + 0.5 });
  }
  function goTo(e) {
    if (!api.openScene(e.pin.scene)) return api.toast('That map has been deleted');
    setTimeout(() => api.centre(e.pin.x, e.pin.y), 60);
  }

  return { set, get: () => adv };
}

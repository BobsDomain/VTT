// Notes (1.26.0, request #29): the names, places, things and quests worth remembering, kept with the campaign.
// A note is shared with the whole party (anyone can add to it) or private to whoever wrote it.
const KINDS = [['person', '👤', 'People'], ['place', '📍', 'Places'], ['thing', '🗝️', 'Things'], ['quest', '📜', 'Quests'], ['other', '📝', 'Other']];
const ICON = Object.fromEntries(KINDS.map(([k, i]) => [k, i]));
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? 'yesterday' : new Date(t).toLocaleDateString();
};

export function createNotes(api) {
  // api: { send(msg), isDM(), myName(), toast(text) }
  let notes = [], loaded = false, kind = '', editing = null, open = new Set();
  const sec = $('notesSec'); if (!sec) return { set() {} };

  // kind filter: All + one chip per kind, with how many there are
  function chips() {
    const box = $('ntKinds'); box.innerHTML = '';
    const mk = (k, label) => {
      const n = k ? notes.filter((x) => x.kind === k).length : notes.length;
      const b = el('button', 'ntchip' + (kind === k ? ' on' : ''), `${label}${n ? ' ' + n : ''}`); b.dataset.kind = k;
      b.onclick = () => { kind = kind === k && k ? '' : k; render(); }; box.append(b);
    };
    mk('', 'All');
    for (const [k, i, label] of KINDS) mk(k, `${i} ${label}`);
  }
  function render() {
    chips();
    const q = $('ntSearch').value.trim().toLowerCase(), box = $('ntList'); box.innerHTML = '';
    const list = notes.filter((n) => (!kind || n.kind === kind) && (!q || (n.title + '\n' + n.text).toLowerCase().includes(q)))
      .sort((a, b) => (b.edited || b.at) - (a.edited || a.at));
    for (const n of list) {
      const card = el('div', 'ntcard' + (open.has(n.id) ? ' open' : '')); card.dataset.id = n.id;
      const head = el('div', 'nthead');
      head.append(el('span', 'nticon', ICON[n.kind] || '📝'), el('b', 'nttitle', n.title || '(no title)'), el('span', 'badge ' + (n.shared ? 'ntparty' : 'ntme'), n.shared ? 'Party' : 'Only me'));
      head.onclick = () => { open.has(n.id) ? open.delete(n.id) : open.add(n.id); render(); };
      card.append(head);
      if (n.text) card.append(el('div', 'nttext', open.has(n.id) ? n.text : n.text.length > 110 ? n.text.slice(0, 110).trimEnd() + '…' : n.text));
      if (open.has(n.id)) {
        const foot = el('div', 'ntfoot', `${n.by}, ${ago(n.at)}${n.edited ? ` · changed by ${n.editedBy}, ${ago(n.edited)}` : ''}`);
        const acts = el('div', 'row');
        if (n.shared || n.mine) { const ed = el('button', '', 'Edit'); ed.onclick = () => edit(n); acts.append(ed); }
        if (n.mine || (api.isDM() && n.shared)) {
          const del = el('button', '', 'Delete');
          del.onclick = () => {
            if (del.dataset.sure) { api.send({ type: 'noteDelete', id: n.id }); return; }
            del.dataset.sure = '1'; del.textContent = 'Delete it?'; del.classList.add('danger'); setTimeout(() => { if (del.isConnected) { delete del.dataset.sure; del.textContent = 'Delete'; del.classList.remove('danger'); } }, 3000);
          };
          acts.append(del);
        }
        card.append(foot, acts);
      }
      box.append(card);
    }
    $('ntHint').textContent = !notes.length ? 'Nothing written down yet. + Note keeps a name, a place or a clue for later; share it with the party or keep it to yourself.'
      : !list.length ? 'No notes match.' : '';
  }
  // the editor: a new note, or changing one
  function edit(n) {
    editing = n ? n.id : 'new';
    $('ntEdit').hidden = false;
    $('ntTitle').value = n ? n.title : '';
    $('ntKind').value = n ? n.kind : kind || 'person';
    $('ntText').value = n ? n.text : '';
    $('ntShared').checked = n ? !!n.shared : true;
    $('ntSharedRow').style.display = n && !n.mine ? 'none' : ''; // only whoever wrote it decides who sees it
    $('ntTitle').focus();
  }
  const close = () => { editing = null; $('ntEdit').hidden = true; };
  $('ntNew').onclick = () => edit(null);
  $('ntCancel').onclick = close;
  $('ntSave').onclick = () => {
    const title = $('ntTitle').value.trim(), text = $('ntText').value;
    if (!title && !text.trim()) { $('ntTitle').focus(); return; }
    api.send({ type: 'noteSave', id: editing === 'new' ? null : editing, title, text, kind: $('ntKind').value, shared: $('ntShared').checked });
    close();
  };
  $('ntTitle').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('ntText').focus(); } if (e.key === 'Escape') close(); };
  $('ntText').onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('ntSave').click(); if (e.key === 'Escape') close(); };
  $('ntSearch').oninput = () => render();
  const ONE = { person: 'Person', place: 'Place', thing: 'Thing', quest: 'Quest', other: 'Other' };
  for (const [k, i] of KINDS) { const o = el('option', '', `${i} ${ONE[k]}`); o.value = k; $('ntKind').append(o); }

  return {
    set(list) {
      const before = new Map(notes.map((n) => [n.id, n.edited || n.at]));
      notes = Array.isArray(list) ? list : [];
      // someone else wrote something for the party: say so
      if (loaded) for (const n of notes) {
        const was = before.get(n.id), now = n.edited || n.at, who = n.edited ? n.editedBy : n.by;
        if (n.shared && was !== now && who && who !== (api.isDM() ? 'DM' : api.myName())) api.toast(`📝 ${who} ${was ? 'changed' : 'added'} a note: ${n.title}`);
      }
      loaded = true;
      if (editing && editing !== 'new' && !notes.some((n) => n.id === editing)) close();
      render();
    }
  };
}

// Campaigns (1.26.0, request #30): the DM keeps several games apart (each with its own maps, characters, items,
// handouts, notes and chat) and picks which one the table plays. The 📜 button in the DM's top bar opens the list.
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ago = (t) => {
  if (!t) return '';
  const d = Math.round((Date.now() - t) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : new Date(t).toLocaleDateString();
};

export function createCampaigns(api) {
  // api: { send(msg), isDM() }
  let list = [], name = '', confirmDel = null, renaming = null;
  const pop = $('campPop');

  function setName(n) {
    name = n || '';
    $('campBtnName').textContent = name || 'Campaign';
    const lab = $('campLabel'); lab.textContent = name ? '📜 ' + name : ''; lab.hidden = api.isDM() || !name;
    document.title = name ? `${name} · Tabletop` : 'Tabletop';
  }
  function render() {
    if (pop.hidden) return;
    const box = $('campList'); box.innerHTML = '';
    for (const c of list) {
      const row = el('div', 'camp' + (c.active ? ' on' : ''));
      const head = el('div', 'camphead');
      if (renaming === c.id) {
        const inp = el('input'); inp.value = c.name; inp.maxLength = 40; inp.id = 'campRenameInput';
        const ok = el('button', 'primary', 'Save'), no = el('button', '', 'Cancel');
        const go = () => { const v = inp.value.trim(); if (v) api.send({ type: 'campaignRename', id: c.id, name: v }); renaming = null; render(); };
        ok.onclick = go; no.onclick = () => { renaming = null; render(); }; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); if (e.key === 'Escape') no.onclick(); };
        head.append(inp, ok, no); row.append(head); box.append(row); setTimeout(() => inp.focus(), 0);
        continue;
      }
      head.append(el('b', '', c.name));
      if (c.active) head.append(el('span', 'badge', 'Playing now'));
      row.append(head);
      const info = [`${c.maps} map${c.maps === 1 ? '' : 's'}`];
      if (c.characters.length) info.push(c.characters.join(', '));
      if (!c.active && c.played) info.push('played ' + ago(c.played));
      row.append(el('div', 'hint', info.join(' · ')));
      const acts = el('div', 'row');
      if (confirmDel === c.id) {
        acts.append(el('span', 'hint', `Delete "${c.name}"?`));
        const yes = el('button', 'danger', 'Delete'), no = el('button', '', 'Keep it');
        yes.onclick = () => { api.send({ type: 'campaignDelete', id: c.id }); confirmDel = null; };
        no.onclick = () => { confirmDel = null; render(); };
        acts.append(yes, no);
      } else {
        if (!c.active) { const play = el('button', 'primary', '▶ Play this one'); play.dataset.camp = c.id; play.onclick = () => switchTo(c); acts.append(play); }
        const ren = el('button', '', 'Rename'); ren.onclick = () => { renaming = c.id; render(); }; acts.append(ren);
        if (!c.active) { const del = el('button', '', 'Delete'); del.onclick = () => { confirmDel = c.id; render(); }; acts.append(del); }
      }
      row.append(acts); box.append(row);
    }
  }
  function switchTo(c) {
    $('campNote').textContent = `Opening "${c.name}"…`;
    api.send({ type: 'campaignSwitch', id: c.id });
  }
  $('campBtn').onclick = () => {
    pop.hidden = !pop.hidden;
    if (!pop.hidden) { confirmDel = renaming = null; $('campNote').textContent = ''; api.send({ type: 'campaigns' }); render(); }
  };
  $('campClose').onclick = () => { pop.hidden = true; };
  $('campNewBtn').onclick = () => {
    const n = $('campNewName').value.trim();
    if (!n) { $('campNote').textContent = 'Give the new campaign a name first.'; $('campNewName').focus(); return; }
    $('campNote').textContent = `Starting "${n}"…`;
    api.send({ type: 'campaignNew', name: n, characters: $('campNewChars').checked });
  };
  $('campNewName').onkeydown = (e) => { if (e.key === 'Enter') $('campNewBtn').click(); };

  // the table moved to another campaign: every screen opens it afresh
  function changed(n) {
    const ld = $('loading');
    if (ld) { ld.hidden = false; ld.classList.remove('done'); const s = $('ldStatus'); if (s) s.textContent = `Opening ${n ? '"' + n + '"' : 'the campaign'}…`; }
    setTimeout(() => location.reload(), 350);
  }
  return {
    welcome(st) { setName(st.campaign); if (st.campaigns) list = st.campaigns; },
    list(l) { list = l || []; const a = list.find((c) => c.active); if (a) setName(a.name); render(); },
    name: setName,
    changed
  };
}

// Mass attacks (1.25.0, request #25): the DM rolls a whole group's attacks at once — six archers shooting twice is
// twelve attack rolls and their damage in one click. Against an AC (typed in, or a token's) the hits are worked out;
// with no AC you get the totals and tick the hits yourself. Then land them all on one target, or each hit on its own.
// Only the DM sees the rolls; damage is dealt only when the DM clicks Apply.
const TYPES = ['', 'piercing', 'slashing', 'bludgeoning', 'fire', 'cold', 'lightning', 'thunder', 'acid', 'poison', 'necrotic', 'radiant', 'force', 'psychic'];
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function createMass(api) {
  // api: { send(msg), scene(), sceneId(), selected(), monsterOf(t), monsters(), fx() }
  let last = null; // the last roll: { label, ac, target, dtype, dtype2, rolls }
  const sec = $('massSec'); if (!sec) return { show() {}, refresh() {} };
  for (const id of ['msType', 'msType2']) for (const t of TYPES) { const o = el('option', '', t || (id === 'msType' ? 'type…' : 'type…')); o.value = t; $(id).append(o); }

  // the tokens on this map that can be hurt, the party first
  function targets() {
    const s = api.scene(); if (!s) return [];
    return Object.values(s.tokens).filter((t) => t.hp != null || t.maxHp != null)
      .sort((a, b) => (b.owner ? 1 : 0) - (a.owner ? 1 : 0) || String(a.label || '').localeCompare(String(b.label || '')));
  }
  function fillTargets(sel, first) {
    const keep = sel.value; sel.innerHTML = '';
    const o0 = el('option', '', first); o0.value = ''; sel.append(o0);
    for (const t of targets()) { const o = el('option', '', `${t.label || '?'}${t.ac != null ? ` (AC ${t.ac})` : ''}`); o.value = t.id; sel.append(o); }
    sel.value = [...sel.options].some((o) => o.value === keep) ? keep : '';
  }
  const live = (sel, first) => { fillTargets(sel, first); sel.addEventListener('pointerdown', () => fillTargets(sel, first)); sel.addEventListener('focus', () => fillTargets(sel, first)); };
  live($('msTarget'), 'An AC I type in →');
  $('msTarget').addEventListener('change', () => { $('msAc').disabled = !!$('msTarget').value; });

  // the selected monster's attacks, to fill the form from (and how many of that monster are on the map)
  function refresh() {
    const t = api.selected(), m = t && api.monsterOf(t), FX = api.fx(), box = $('msFill'), sel = $('msFrom');
    sel.innerHTML = ''; box.hidden = true;
    if (!m || !FX) return;
    const list = [];
    for (const [kind, acts] of [['actions', m.actions], ['bonus', m.bonus]]) (acts || []).forEach((a) => { const P = FX.parse(a.d, m.name, kind); if (P && P.attack != null && P.hit && P.hit.length) list.push({ n: a.n, P }); });
    if (!list.length) return;
    const o0 = el('option', '', `Fill in from ${t.label || m.name}'s attacks…`); o0.value = ''; sel.append(o0);
    list.forEach((x, i) => { const o = el('option', '', `${x.n} (${x.P.attack >= 0 ? '+' : ''}${x.P.attack}, ${x.P.hit.map((d) => d.dice + ' ' + (d.type || '')).join(' + ')})`); o.value = String(i); sel.append(o); });
    sel.onchange = () => {
      const x = list[+sel.value]; if (!x) return; sel.value = '';
      $('msBonus').value = x.P.attack;
      $('msDmg').value = x.P.hit[0].dice; $('msType').value = TYPES.includes(x.P.hit[0].type) ? x.P.hit[0].type : '';
      const d2 = x.P.hit[1]; $('msDmg2').value = d2 ? d2.dice : ''; $('msType2').value = d2 && TYPES.includes(d2.type) ? d2.type : '';
      const same = Object.values(api.scene().tokens).filter((y) => api.monsterOf(y) === m && (y.hp == null || y.hp > 0)).length;
      $('msCount').value = Math.max(1, Math.min(50, same || 1));
      $('msLabel').value = `${m.name}: ${x.n.replace(/\s*\(.*?\)\s*$/, '')}`.slice(0, 40);
    };
    box.hidden = false;
  }

  $('msRoll').onclick = () => {
    const tid = $('msTarget').value, acv = $('msAc').value.trim();
    api.send({ type: 'massAttack', sceneId: api.sceneId(), count: +$('msCount').value || 1, each: +$('msEach').value || 1, bonus: +$('msBonus').value || 0,
      mode: $('msMode').value, target: tid || null, ac: tid ? null : acv === '' ? null : +acv, damage: $('msDmg').value.trim(), dtype: $('msType').value,
      damage2: $('msDmg2').value.trim(), dtype2: $('msType2').value, label: $('msLabel').value.trim() });
  };
  $('msView').onchange = () => render();

  const dmgOf = (r) => r.dmg + (r.dmg2 || 0);
  const kinds = () => [last.dtype, last.dmg2Used ? last.dtype2 : ''].filter(Boolean);
  function render() {
    const out = $('msOut'); out.innerHTML = ''; if (!last) { out.hidden = true; return; }
    out.hidden = false;
    const L = last, hits = L.rolls.filter((r) => r.on), crits = hits.filter((r) => r.crit).length, total = hits.reduce((s, r) => s + dmgOf(r), 0);
    const words = kinds().join(' + ');
    out.append(el('div', 'msSum', `${hits.length} of ${L.rolls.length} hit${crits ? ` · ${crits} critical` : ''} · ${total}${words ? ' ' + words : ''} damage` + (L.ac == null ? ' (no AC: tick the hits)' : ` (vs AC ${L.ac})`)));
    const one = $('msView').value === 'each';
    if (!one) {
      const row = el('div', 'row'), sel = el('select'); live(sel, 'Land them all on…'); sel.value = L.target || '';
      sel.onchange = () => { for (const r of L.rolls) r.to = sel.value; };
      if (L.target) for (const r of L.rolls) r.to = r.to || L.target;
      row.append(sel); out.append(row);
      const list = el('div', 'msDice'); // every attack roll at a glance: hits bright, crits gold
      for (const r of L.rolls) { const b = el('span', 'msDie' + (r.on ? ' hit' : '') + (r.crit ? ' crit' : '') + (r.fumble ? ' fumble' : ''), String(r.total)); b.title = `Attacker ${r.a}, attack ${r.k}: d20 ${r.nat} → ${r.total}${r.on ? `, ${dmgOf(r)} damage` : ''}. Click to count it as a ${r.on ? 'miss' : 'hit'}.`; b.onclick = () => { r.on = !r.on; render(); }; list.append(b); }
      out.append(list);
    } else {
      const all = el('div', 'row'), setAll = el('select'); live(setAll, 'Send every hit to…');
      setAll.onchange = () => { for (const r of L.rolls) if (r.on) r.to = setAll.value; render(); };
      all.append(setAll); out.append(all);
      const tbl = el('div', 'msRows');
      for (const r of L.rolls) {
        const row = el('div', 'msRow' + (r.on ? ' hit' : '') + (r.crit ? ' crit' : ''));
        const cb = el('input'); cb.type = 'checkbox'; cb.checked = r.on; cb.title = 'Counts as a hit'; cb.onchange = () => { r.on = cb.checked; render(); };
        const who = el('span', 'msWho', `#${r.a}${L.each > 1 ? '·' + r.k : ''}`);
        const roll = el('span', 'msRoll', `${r.nat === 20 ? '20!' : r.nat === 1 ? '1 ✗' : r.nat} → ${r.total}`); roll.title = 'The d20, then the total with the bonus';
        const dmg = el('span', 'msDmg', r.on ? String(dmgOf(r)) : '—'); dmg.title = r.on ? 'Damage' + (r.crit ? ' (critical: dice doubled)' : '') : 'A miss';
        const sel = el('select'); live(sel, '—'); sel.value = r.to || ''; sel.disabled = !r.on; sel.onchange = () => { r.to = sel.value; };
        row.append(cb, who, roll, dmg, sel); tbl.append(row);
      }
      out.append(tbl);
    }
    const act = el('div', 'row'), sec2 = el('label', 'check'), sc2 = el('input'); sc2.type = 'checkbox'; sc2.id = 'msSecret'; sec2.append(sc2, document.createTextNode(' Keep the result to myself'));
    const ap = el('button', 'primary', '⚔ Apply the damage'); ap.id = 'msApply';
    ap.onclick = () => {
      const hits2 = L.rolls.filter((r) => r.on && r.to).map((r) => ({ target: r.to, amount: r.dmg, amount2: r.dmg2 || 0, crit: r.crit }));
      const left = L.rolls.filter((r) => r.on && !r.to).length;
      if (!hits2.length) { $('msNote').textContent = 'Pick who the hits land on first.'; return; }
      api.send({ type: 'massApply', sceneId: api.sceneId(), label: L.label, dtype: L.dtype, dtype2: L.dtype2, hits: hits2, secret: sc2.checked });
      $('msNote').textContent = left ? `Applied. ${left} hit${left === 1 ? ' has' : 's have'} no target and ${left === 1 ? 'was' : 'were'} left out.` : 'Applied.';
      last = null; setTimeout(() => render(), 0);
    };
    act.append(ap); out.append(sec2, act);
  }
  function show(msg) {
    last = { ...msg, each: Math.max(...msg.rolls.map((r) => r.k)), dmg2Used: msg.rolls.some((r) => r.dmg2) || !!msg.dtype2 && !!$('msDmg2').value.trim() };
    for (const r of last.rolls) { r.on = r.hit === true; r.to = msg.target || ''; }
    $('msNote').textContent = '';
    render();
  }
  return { show, refresh };
}

// Importing an adventure from a PDF (1.27): the DM picks a PDF (a D&D Beyond download, a DMs Guild book…),
// Tabletop reads its text with PDF.js, works out its chapters, areas (A1, B3…), read-aloud boxes, creatures,
// magic items and maps (advparse.js), and the DM checks it step by step: what to bring in, then each map's
// edges and grid. It all becomes a new campaign; the one being played is kept in the 📜 list.
import { parseAdventure } from './advparse.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let pdfjs = null;
async function loadPdfJs() {
  if (pdfjs) return pdfjs;
  pdfjs = await import(new URL('../vendor/pdfjs/pdf.min.mjs', import.meta.url).href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return pdfjs;
}

// every page's words with where they sit and their font (the parser's input)
export async function readPages(doc, onPage) {
  const out = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p), tc = await page.getTextContent(), [x0, y0, x1, y1] = page.view;
    out.push({ n: p, w: x1 - x0, h: y1 - y0, items: tc.items.filter((it) => it.str && it.str.trim()).map((it) => ({ s: it.str, x: +(it.transform[4] - x0).toFixed(1), y: +(y1 - it.transform[5]).toFixed(1), w: +it.width.toFixed(1), size: +it.height.toFixed(1), f: it.fontName })) });
    page.cleanup();
    if (onPage) onPage(p, doc.numPages);
  }
  return out;
}

// a book monster gets the token picture of the SRD creature most like it (same name, else same kind)
function tokenFor(m, known) {
  const same = known.find((k) => k.name.toLowerCase() === m.name.toLowerCase());
  if (same) return { ...same.token, size: m.token.size };
  const kind = (m.type || '').split(' ')[0].toLowerCase();
  const like = known.filter((k) => (k.type || '').toLowerCase().startsWith(kind)).sort((a, b) => Math.abs(a.cr - m.cr) - Math.abs(b.cr - m.cr))[0];
  return like ? { ...like.token, size: m.token.size, init: m.token.init } : m.token;
}

export async function runImport(file, api) {
  const modal = $('advModal'), body = $('advBody'), next = $('advNext'), back = $('advBack'), step = $('advStep');
  let cancelled = false, doc = null;
  const close = () => { cancelled = true; modal.hidden = true; if (doc) doc.destroy().catch(() => {}); };
  $('advClose').onclick = close;
  const show = (title, stepText) => { $('advTitle').textContent = title; step.textContent = stepText || ''; body.innerHTML = ''; modal.hidden = false; };
  const buttons = (nextText, onNext, onBack) => {
    next.hidden = !onNext; next.textContent = nextText || 'Next'; next.disabled = false; next.onclick = onNext || null;
    back.hidden = !onBack; back.onclick = onBack || null;
  };

  // ---- 1. reading ----
  show('Reading ' + file.name.replace(/\.pdf$/i, ''), '');
  buttons(null, null, null);
  const msg = el('div', 'hint', 'Opening the PDF…'), bar = el('div', 'advbar'), fill = el('i');
  bar.append(fill); body.append(bar, msg);
  const lib = await loadPdfJs();
  try { doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 }).promise; }
  catch (e) { msg.textContent = /password/i.test(e.message) ? 'This PDF is locked with a password. Open it in a PDF reader, save an unlocked copy and import that.' : `This file can't be read as a PDF (${e.message}).`; buttons('Close', close); return; }
  const pages = await readPages(doc, (p, n) => { if (cancelled) throw new Error('cancelled'); fill.style.width = `${Math.round((p / n) * 80)}%`; msg.textContent = `Reading page ${p} of ${n}…`; }).catch((e) => { if (e.message !== 'cancelled') throw e; return null; });
  if (!pages || cancelled) return;
  const words = pages.reduce((n, p) => n + p.items.length, 0);
  if (words < pages.length * 5) { msg.textContent = 'This PDF has (almost) no text in it: it\'s pictures of pages. Tabletop needs a PDF with text it can read (most bought adventure PDFs have it).'; buttons('Close', close); return; }
  msg.textContent = 'Finding chapters, areas, creatures and maps…'; fill.style.width = '85%';
  await new Promise((r) => setTimeout(r, 30));
  const known = await api.known();
  const adv = parseAdventure(pages, known.map((m) => ({ id: m.id, name: m.name })));
  // the book's name: the PDF's own title if it has one, a file name of a few words ("Dragons of Stormwreck Isle.pdf"), else its first big heading
  const meta = await doc.getMetadata().catch(() => null), mt = String((meta && meta.info && meta.info.Title) || '').trim();
  const fromFile = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').replace(/\b(compress(ed)?|final|web|print|v\d+)\b|\(\d+\)/gi, '').replace(/\s+/g, ' ').trim().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Of|The|And|In|On|To|A|An|At|For)\b/g, (w, x, i) => (i ? w.toLowerCase() : w));
  if (mt.length >= 3 && mt.length <= 60 && !/^(untitled|microsoft|document|adobe)/i.test(mt)) adv.title = mt;
  else if (fromFile.split(' ').length >= 3) adv.title = fromFile;
  fill.style.width = '100%';
  for (const m of adv.monsters) m.token = tokenFor(m, known);

  // ---- 2. what to bring in ----
  const pick = {
    title: adv.title.slice(0, 40),
    chapters: adv.chapters.map((c) => c.entries.some((e) => e.key || e.read.length || e.creatures.length)),
    maps: adv.maps.map(() => true), monsters: true, items: true, party: true
  };
  const summary = () => {
    show('Import an adventure', 'Step 1: what to bring in');
    const top = el('div', 'row');
    const ti = el('input'); ti.value = pick.title; ti.maxLength = 40; ti.placeholder = 'The campaign\'s name'; ti.oninput = () => { pick.title = ti.value; };
    top.append(el('span', 'fixed hint', 'Campaign name'), ti);
    body.append(top, el('div', 'hint', `Tabletop read ${plural(pages.length, 'page')} and found ${plural(adv.chapters.length, 'chapter')}, ${plural(adv.chapters.reduce((n, c) => n + c.entries.filter((e) => e.key).length, 0), 'numbered area')}, ${plural(adv.maps.length, 'map')}, ${plural(adv.monsters.length, 'stat block')} and ${plural(adv.items.length, 'magic item')}. It starts a new campaign; the one you're playing now stays in the 📜 list.`));
    const cols = el('div', 'advcols'), left = el('div'), right = el('div');
    left.append(el('h3', '', 'Chapters'), el('div', 'hint', 'Rules chapters (how to play) are left out to start with.'));
    adv.chapters.forEach((c, i) => {
      const row = el('label', 'advchap'), cb = el('input'); cb.type = 'checkbox'; cb.checked = pick.chapters[i]; cb.onchange = () => { pick.chapters[i] = cb.checked; };
      const areas = c.entries.filter((e) => e.key).length, reads = c.entries.reduce((n, e) => n + e.read.length, 0), crs = c.entries.filter((e) => e.creatures.length).length, maps = adv.maps.filter((m) => m.chapter === i).length;
      const info = [areas && plural(areas, 'area'), reads && `${reads} read-aloud`, crs && `${crs} with creatures`, maps && plural(maps, 'map'), !areas && !reads && !crs && plural(c.entries.length, 'section')].filter(Boolean).join(' · ');
      const t = el('div'); t.append(el('b', '', c.title), el('small', '', `p. ${c.page} · ${info}`));
      row.append(cb, t); left.append(row);
    });
    right.append(el('h3', '', 'Maps'));
    if (!adv.maps.length) right.append(el('div', 'hint', 'No maps found (Tabletop looks for captions like "Map 2: Seagrow Caves"). You can add map images afterwards with 📥 Import map.'));
    adv.maps.forEach((m, i) => {
      const row = el('label', 'advchap'), cb = el('input'); cb.type = 'checkbox'; cb.checked = pick.maps[i]; cb.onchange = () => { pick.maps[i] = cb.checked; };
      const t = el('div'); t.append(el('b', '', m.name), el('small', '', `page ${m.page}`)); row.append(cb, t); right.append(row);
    });
    right.append(el('h3', '', 'Also'));
    const opt = (label, k, sub) => { const row = el('label', 'advchap'), cb = el('input'); cb.type = 'checkbox'; cb.checked = pick[k]; cb.onchange = () => { pick[k] = cb.checked; }; const t = el('div'); t.append(el('b', '', label), el('small', '', sub)); row.append(cb, t); right.append(row); };
    if (adv.monsters.length) opt(`${plural(adv.monsters.length, 'creature')} from the book`, 'monsters', adv.monsters.map((m) => m.name).join(', '));
    if (adv.items.length) opt(`${plural(adv.items.length, 'magic item')} for the Items list`, 'items', adv.items.map((m) => m.name).join(', '));
    opt('Bring the party along', 'party', 'Your characters come into the new campaign too');
    cols.append(left, right); body.append(cols);
    buttons(adv.maps.some((_, i) => pick.maps[i]) ? 'Next: the maps' : 'Import', () => {
      if (!pick.title.trim()) { ti.focus(); return; }
      if (!pick.chapters.some(Boolean)) { api.toast('Tick at least one chapter'); return; }
      mapIdx = 0; nextMap();
    }, null);
  };

  // ---- 3. each map: where it is on its page, then its grid ----
  let mapIdx = 0, lastPx = 0; const done = [];
  const nextMap = () => {
    while (mapIdx < adv.maps.length && !pick.maps[mapIdx]) mapIdx++;
    if (mapIdx >= adv.maps.length) return finish();
    cropMap(adv.maps[mapIdx]);
  };
  const cropMap = async (mp) => {
    const n = adv.maps.filter((_, i) => pick.maps[i]).length, at = adv.maps.slice(0, mapIdx + 1).filter((_, i) => pick.maps[i]).length;
    show(`Map ${at} of ${n}: ${mp.name}`, 'Step 2: drag the orange box to the map\'s edges');
    buttons('Use this map', () => {}, () => { mapIdx = 0; done.length = 0; summary(); }); next.disabled = true; // until the page is drawn
    const nameRow = el('div', 'row'), ni = el('input'); ni.value = mp.name; ni.maxLength = 40; nameRow.append(el('span', 'fixed hint', 'Name'), ni);
    body.append(nameRow, el('div', 'hint', 'Leave out the page around the map: its title, the caption and any text. Area labels (A1, B2…) are part of the picture; you mark them on the map later from the Adventure panel.'));
    const wrap = el('div', 'advcrop'), cv = el('canvas'); wrap.append(cv); body.append(wrap);
    const page = await doc.getPage(mp.page), base = page.getViewport({ scale: 1 });
    const scale = Math.min(3, Math.max(1.5, 2000 / Math.max(base.width, base.height))), vp = page.getViewport({ scale });
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    if (cancelled) return;
    // the box, in page units (points from the top left)
    const b = { ...(mp.box || { x: base.width * 0.05, y: base.height * 0.05, w: base.width * 0.9, h: base.height * 0.5 }) };
    const box = el('div', 'box'); wrap.append(box);
    const hs = ['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e'].map((k) => { const h = el('div', 'h'); h.dataset.k = k; h.style.cursor = k.length === 2 ? `${k}-resize` : (k === 'n' || k === 's' ? 'ns-resize' : 'ew-resize'); wrap.append(h); return h; });
    const k = () => cv.clientWidth / base.width; // page points → screen pixels
    const place = () => {
      const f = k();
      Object.assign(box.style, { left: b.x * f + 'px', top: b.y * f + 'px', width: b.w * f + 'px', height: b.h * f + 'px' });
      for (const h of hs) { const d = h.dataset.k, x = d.includes('w') ? b.x : d.includes('e') ? b.x + b.w : b.x + b.w / 2, y = d.includes('n') ? b.y : d.includes('s') ? b.y + b.h : b.y + b.h / 2; Object.assign(h.style, { left: x * f - 7 + 'px', top: y * f - 7 + 'px' }); }
    };
    const ro = new ResizeObserver(place); ro.observe(cv); place();
    let drag = null;
    const down = (e, kind) => { e.preventDefault(); e.stopPropagation(); drag = { kind, sx: e.clientX, sy: e.clientY, b0: { ...b } }; wrap.setPointerCapture(e.pointerId); };
    box.onpointerdown = (e) => down(e, 'move');
    hs.forEach((h) => { h.onpointerdown = (e) => down(e, h.dataset.k); });
    wrap.onpointermove = (e) => {
      if (!drag) return;
      const f = k(), dx = (e.clientX - drag.sx) / f, dy = (e.clientY - drag.sy) / f, o = drag.b0, W = base.width, H = base.height, min = 20;
      if (drag.kind === 'move') { b.x = Math.max(0, Math.min(W - o.w, o.x + dx)); b.y = Math.max(0, Math.min(H - o.h, o.y + dy)); }
      else {
        let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
        if (drag.kind.includes('w')) x0 = Math.max(0, Math.min(x1 - min, o.x + dx));
        if (drag.kind.includes('e')) x1 = Math.min(W, Math.max(x0 + min, o.x + o.w + dx));
        if (drag.kind.includes('n')) y0 = Math.max(0, Math.min(y1 - min, o.y + dy));
        if (drag.kind.includes('s')) y1 = Math.min(H, Math.max(y0 + min, o.y + o.h + dy));
        Object.assign(b, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
      }
      place();
    };
    wrap.onpointerup = () => { drag = null; };
    const skip = el('button', '', 'Leave this map out'); skip.onclick = () => { ro.disconnect(); mapIdx++; nextMap(); };
    body.append(el('div', 'row'));
    body.lastChild.append(skip);
    next.onclick = async () => {
      next.disabled = true; ro.disconnect();
      // cut the box out of the page at full size and upload it as the map's picture
      const cut = document.createElement('canvas'); cut.width = Math.round(b.w * scale); cut.height = Math.round(b.h * scale);
      cut.getContext('2d').drawImage(cv, Math.round(b.x * scale), Math.round(b.y * scale), cut.width, cut.height, 0, 0, cut.width, cut.height);
      const blob = await new Promise((r) => cut.toBlob(r, 'image/jpeg', 0.92));
      const name = (ni.value.trim() || mp.name).slice(0, 40);
      const fileOut = new File([blob], name.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') + '.jpg', { type: 'image/jpeg' });
      step.textContent = 'Uploading the map…';
      let url;
      try { url = await api.uploadFile(fileOut); } catch (e) { api.toast('Upload failed: ' + e.message, 6000); next.disabled = false; return; }
      const img = api.loadImg(url);
      await (img.complete && img.naturalWidth ? Promise.resolve() : new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }));
      modal.hidden = true;
      const gr = await api.askGrid(img, fileOut.name, lastPx); // a book's maps mostly share a scale
      if (cancelled) return;
      if (!gr) { modal.hidden = false; cropMap(mp); return; } // back to the box
      done.push({ name, url, cols: gr.cols, rows: gr.rows, chapter: mp.chapter }); lastPx = gr.exact || gr.px;
      mapIdx++; nextMap();
    };
    next.disabled = false;
  };

  // ---- 4. in it goes ----
  const finish = () => {
    show('Import an adventure', 'Ready');
    const keep = adv.chapters.map((c, i) => (pick.chapters[i] ? i : -1)).filter((i) => i >= 0);
    const remap = new Map(keep.map((ci, k) => [ci, k]));
    const chapters = keep.map((i) => adv.chapters[i]);
    const crIds = new Set(chapters.flatMap((c) => c.entries.flatMap((e) => e.creatures.map((x) => x.id))));
    const monsters = pick.monsters ? adv.monsters : adv.monsters.filter((m) => crIds.has(m.id)); // the ones the areas need come anyway
    const maps = done.map((m) => ({ ...m, chapter: remap.has(m.chapter) ? remap.get(m.chapter) : -1 }));
    const list = el('ul');
    list.append(el('li', '', `A new campaign: "${pick.title.trim()}"`));
    list.append(el('li', '', `${plural(chapters.length, 'chapter')} in the Adventure panel, with ${plural(chapters.reduce((n, c) => n + c.entries.length, 0), 'section')}`));
    list.append(el('li', '', maps.length ? `${plural(maps.length, 'map')}: ${maps.map((m) => m.name).join(', ')}` : 'No maps (add them later with 📥 Import map)'));
    if (monsters.length) list.append(el('li', '', `${plural(monsters.length, 'creature')} from the book, for the Adventure panel and Add tokens`));
    if (pick.items && adv.items.length) list.append(el('li', '', `${plural(adv.items.length, 'magic item')} in the Items list`));
    if (pick.party) list.append(el('li', '', 'Your party\'s characters'));
    body.append(list, el('div', 'hint', 'Afterwards: draw walls and doors for vision where you want them, and mark each area on its map with 📍 in the Adventure panel. The PDF reading isn\'t perfect: the ✏ on each section fixes a name or text.'));
    buttons('Import', () => {
      next.disabled = true; step.textContent = 'Importing…';
      api.send({ type: 'adventureImport', title: pick.title.trim(), characters: pick.party, maps, monsters, items: pick.items ? adv.items : [], adventure: { chapters } });
      setTimeout(close, 400); // the table reloads into the new campaign
    }, () => { if (adv.maps.some((_, i) => pick.maps[i])) { mapIdx = 0; done.length = 0; nextMap(); } else summary(); });
  };

  summary();
}

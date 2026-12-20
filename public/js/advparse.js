// Reads a D&D adventure out of a PDF's text (1.27.0): chapters, keyed areas (B3: LARDER), the boxed read-aloud text,
// the monsters each area names in bold, the book's own stat blocks and magic items, and where its maps are.
// No DOM here: the DM page feeds it pdf.js text (public/js/adventure.js) and the tests feed it the same from Node.
//
// pages: [{ n, w, h, items: [{ s, x, y, w, size, f }] }]   (y from the top of the page, in PDF points)
// known: the monsters Tabletop already has ([{ id, name }]), to recognise the bold names in the text.

const NUMWORD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, twenty: 20, single: 1, lone: 1, pair: 2, couple: 2 };
const SIZES = 'Tiny|Small|Medium|Large|Huge|Gargantuan';
const ITEM_TYPES = 'Wondrous [Ii]tem|Potion|Scroll|Weapon|Armor|Ring|Rod|Staff|Wand';

// ---------- text repair: letters spaced out by the PDF ("Th i s fifty-foot- h i g h"), digits split ("1 5 feet") ----------
const spacedOut = (s) => {
  const t = s.trim().split(/\s+/); if (t.length < 3) return false;
  const frag = t.filter((w) => { const l = w.replace(/[^A-Za-z]/g, ''); return l.length > 0 && l.length <= 2 && !/\d/.test(w) && !/^(of|to|in|on|at|an|or|a|by|up|is|it|as)$/i.test(l); }).length;
  return frag / t.length > 0.3;
};
// numbers as the scan wrote them: 1 7 → 17, +O → +0, l d6 → 1d6, dlO → d10
function fixNums(s) {
  return s.replace(/(\d) (?=\d)/g, '$1').replace(/\(\s*([+-])\s*[lI]\s*\)/g, '($11)').replace(/([+-])\s*[lI]\b/g, '$11').replace(/(\d)\s*\/\s*(\d)/g, '$1/$2')
    .replace(/\b[lI] ?d(\d)/g, '1d$1').replace(/(\d)d[lI]([0O\d])/g, '$1d1$2').replace(/\bd[lI]([0O\d])/g, 'd1$1')
    .replace(/(\d)[O](?=\D|$)/g, '$10').replace(/([+-])O\b/g, '$10').replace(/\(([+-]?)O\)/g, '($10)')
    .replace(/(\d+)\s*d\s*(\d+)/g, '$1d$2').replace(/(\d)d(\d+)O\b/g, '$1d$20');
}
export function makeDict(lines) {
  const freq = new Map(); let total = 0;
  for (const l of lines) {
    if (l.spaced) continue;
    for (const w of l.text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || []) { freq.set(w, (freq.get(w) || 0) + 1); total++; }
  }
  for (const w of ['a', 'i', 'the', 'and', 'of', 'to', 'is', 'in', 'you', 'your', 'it', 'its', 'as', 'at', 'on', 'an', 'or', 'by', 'up', 'from', 'with', 'into', 'this', 'that', 'are', 'be', 'for']) { freq.set(w, (freq.get(w) || 0) + 50); total += 50; }
  return { freq, total: Math.max(1, total) };
}
// split a run of letters into the likeliest words (dynamic programming on word frequencies; unknown runs cost a lot)
const TWO = /^(of|to|in|on|at|an|or|by|up|is|it|as|be|do|go|he|if|me|my|no|so|us|we|hp|ac|dm|xp|ft)$/;
function segment(run, dict, gaps) { // gaps: the places the scan did put a space (a word break is likelier there)
  const low = run.toLowerCase(), n = low.length, best = new Float64Array(n + 1).fill(Infinity), from = new Int32Array(n + 1);
  best[0] = 0; const lnT = Math.log(dict.total);
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(0, i - 24); j < i; j++) {
      const w = low.slice(j, i), f = dict.freq.get(w) || (dict.freq.get(w + 's') || dict.freq.get(w + 'es') || 0) / 2;
      const c = (w.length === 1 && w !== 'a' && w !== 'i' ? 40 : f ? lnT - Math.log(f) : 14 + 4 * w.length) + (w.length === 2 && !TWO.test(w) ? 8 : 0);
      const cut = gaps && i < n ? (gaps.has(i) ? 0 : 5) : 0;
      if (best[j] + c + cut < best[i]) { best[i] = best[j] + c + cut; from[i] = j; }
    }
  }
  const words = []; for (let i = n; i > 0; i = from[i]) words.unshift(run.slice(from[i], i));
  // unknown pieces next to each other are one unknown word (a name)
  const out = [];
  for (const w of words) {
    const prev = out[out.length - 1], pl = prev && prev.toLowerCase(), wl = w.toLowerCase();
    if (prev && !dict.freq.has(pl) && !dict.freq.has(wl) && w.length < 4) out[out.length - 1] = prev + w;
    else if (prev && (/^(ing|ings|ed|er|ers|tion|tions|ly|ment)$/.test(wl) || (dict.freq.get(pl + wl) || 0) > Math.max(2, dict.freq.get(wl) || 0))) out[out.length - 1] = prev + w; // "approach ing" is a hyphenated line break, not two words
    else out.push(w);
  }
  return out.join(' ');
}
export function respace(s, dict) {
  // keep where the spaces were, so the word splitter can prefer them
  const marks = []; let packed = '';
  for (const ch of s.trim()) { if (/\s/.test(ch)) { marks[packed.length] = true; continue; } packed += ch; }
  const sp = []; packed = packed.replace(/([A-Za-z])([dD]\d{1,3})(?![\d])/g, '$1 $2 ');
  return packed.replace(/[A-Za-z]+(?:'[A-Za-z]+)*/g, (run, off) => { const g = new Set(); for (let k = 1; k < run.length; k++) if (marks[off + k]) g.add(k); return segment(run, dict, g.size ? g : null); })
    .replace(/([,.;:!?)])(?=[A-Za-z(])/g, '$1 ').replace(/(\w)\(/g, '$1 (').replace(/(\d)([A-Za-z]{2,})/g, (m, d, w) => (/^(st|nd|rd|th|d\d)/.test(w) ? m : d + ' ' + w))
    .replace(/([a-z])(\d)/g, (m, a, d) => (a === 'd' ? m : a + ' ' + d)).replace(/\s+/g, ' ').trim();
}

const knownWord = (w, dict) => dict.freq.has(w) || dict.freq.has(w + 's') || dict.freq.has(w + 'es') || (w.endsWith('s') && dict.freq.has(w.slice(0, -1)));
const unknown = (s, dict) => (s.toLowerCase().match(/[a-z]+/g) || []).filter((w) => !knownWord(w, dict) && w.length > 1).length;
function near(w, dict) { // the book's most common word one letter away (a scan's misread letter)
  const lw = w.toLowerCase(); let best = null, bf = 1;
  if (lw.length < 5 || knownWord(lw, dict)) return null;
  const LOOK = /^(li|il|lt|tl|lf|fl|tf|ft|it|ti|ec|ce|oa|ao|nu|un|hb|bh)$/; // letters a scan mixes up
  for (const [cand, f] of dict.freq) {
    if (f <= bf || Math.abs(cand.length - lw.length) > (lw.length >= 7 ? 1 : 0)) continue;
    let i = 0; while (i < lw.length && lw[i] === cand[i]) i++;
    const a = lw.slice(i + 1), b = cand.slice(i + 1), c = cand.slice(i);
    if (a === b && lw.length < 6 && !LOOK.test(lw[i] + cand[i])) continue; // a short word only for a look-alike letter
    if (a === b || (lw.length >= 6 && (lw.slice(i) === cand.slice(i + 1) || a === c))) { best = cand; bf = f; }
  }
  return best;
}
export function repairHeading(s, dict) {
  const fix = (x) => x.replace(/\b5(?=[A-Za-z]{3})/g, 'S').replace(/\b0(?=[A-Za-z]{3})/g, 'O').replace(/\bl(?=[a-z]?[A-Z]{2})|\bl(?=s[A-Z])/g, 'I');
  let t = fix(s.replace(/(\w)["“”](?=\w)/g, '$1'));
  const bad = (x) => (x.match(/[A-Za-z]+/g) || []).reduce((n, w) => { const l = w.toLowerCase(); return n + (l.length === 1 ? (l === 'a' || l === 'i' ? 0 : 2) : l.length === 2 && !/^(of|to|in|on|at|an|or|by|up|is|it|as|be|do|go|he|if|me|my|no|so|us|we|hp|ac|dm|xp|ft)$/.test(l) ? 2 : knownWord(l, dict) && (l.length < 8 || (dict.freq.get(l) || 2) > 1) ? 0 : 3); }, 0); // a long word seen once may be two words the scan ran together
  // the heading with its spaces worked out again from the book's words, only when the scan broke its words up ("GETTI NG")
  const ws = (t.match(/[A-Za-z]+/g) || []).map((w) => w.toLowerCase());
  const broken = spacedOut(s) || ws.some((w) => (w.length === 1 && !/^[ai]$/.test(w)) || (w.length === 2 && !TWO.test(w)))
    || ws.some((w, i) => i && knownWord(ws[i - 1] + w, dict) && (!knownWord(w, dict) || !knownWord(ws[i - 1], dict))); // "MYC ONID", "STAR TED"
  const r = broken ? respace(fix(s.replace(/\s+/g, '')), dict) : t;
  if (broken && (bad(r) < bad(t) || (spacedOut(s) && bad(r) <= bad(t)))) t = r;
  else t = t.replace(/\b([B-HJ-Zb-hj-z]) ([A-Za-z]{2,})\b/g, (m, a, b) => (dict.freq.get((a + b).toLowerCase()) >= 2 ? a + b : m)).replace(/[A-Za-z]{6,}/g, (w) => { if (knownWord(w.toLowerCase(), dict)) return w; const r = segment(w, dict); return unknown(r, dict) === 0 ? r : w; }); // only a run-together word gets split
  t = t.replace(/^[a-z](?=[A-Z]{3})/, '');
  t = t.replace(/^[B-HJ-Z]\s+(?=[A-Z][a-z]{3})/, ''); // a stray letter from the artwork in front of a name
  t = t.replace(/\s+([,;:!?])/g, '$1').replace(/(^|\s)0(?=\s[A-Z])/g, '$1O').replace(/\b(Of|And|The|To)(?=[a-z]{3})/g, '$1 ');
  return t.replace(/[A-Za-z]+/g, (w) => { const n = near(w, dict); return n ? (w === w.toUpperCase() ? n.toUpperCase() : w[0] === w[0].toUpperCase() ? n[0].toUpperCase() + n.slice(1) : n) : w; });
}

// ---------- the page as lines, in reading order (two columns: the left one first) ----------
function linesOf(pg) {
  const mid = pg.w / 2, cols = [[], []], wide = [];
  for (const it of pg.items) {
    const s = fixNums(it.s); if (!s.trim()) continue;
    const o = { ...it, s };
    if (it.w > pg.w * 0.55) wide.push(o); else cols[it.x + it.w / 2 < mid ? 0 : 1].push(o);
  }
  const group = (items, col) => {
    items.sort((a, b) => a.y - b.y || a.x - b.x);
    const out = [];
    for (const it of items) {
      const l = out[out.length - 1];
      if (l && Math.abs(l.y - it.y) <= Math.max(1.6, 0.45 * Math.min(l.size, it.size))) { l.items.push(it); l.size = Math.max(l.size, it.size); }
      else out.push({ page: pg.n, col, y: it.y, size: it.size, items: [it] });
    }
    for (const l of out) {
      l.items.sort((a, b) => a.x - b.x);
      l.x = l.items[0].x; l.x2 = Math.max(...l.items.map((i) => i.x + i.w));
      let t = '';
      for (let k = 0; k < l.items.length; k++) { const it = l.items[k], prev = l.items[k - 1]; t += prev && !/\s$/.test(t) && it.x - (prev.x + prev.w) > 0.12 * it.size ? ' ' + it.s : it.s; }
      l.raw = t.replace(/\s+/g, ' ').trim();
    }
    return out;
  };
  const left = group(cols[0], 0), right = group(cols[1], 1), full = group(wide, -1);
  // a wide line (a chapter title across the page) goes before the columns it sits above
  const top = full.filter((l) => !left.length || l.y < left[0].y), rest = full.filter((l) => !top.includes(l));
  return [...top, ...left, ...rest, ...right].filter((l) => l.raw);
}

export function parseAdventure(pages, known = [], opts = {}) {
  const say = opts.progress || (() => {});
  // every line of the book, page by page
  let lines = [];
  for (const pg of pages) for (const l of linesOf(pg)) { l.pw = pg.w; l.ph = pg.h; lines.push(l); }
  // running heads, page numbers and footers: near the top or bottom edge, short, or repeated on many pages
  const edge = (l) => l.y < l.ph * 0.045 || l.y > l.ph * 0.94;
  const rep = new Map(); for (const l of lines) if (edge(l)) { const k = l.raw.replace(/\d+/g, '#').toLowerCase(); rep.set(k, (rep.get(k) || 0) + 1); }
  lines = lines.filter((l) => !(edge(l) && (l.raw.length < 50 || rep.get(l.raw.replace(/\d+/g, '#').toLowerCase()) > 2)));
  // the body text: the font and size most of the words are in
  const weight = new Map();
  for (const l of lines) for (const it of l.items) { const k = it.f + '|' + it.size; weight.set(k, (weight.get(k) || 0) + it.s.length); }
  const bodyKey = [...weight].sort((a, b) => b[1] - a[1])[0][0], [bodyFont, bodySizeS] = bodyKey.split('|'), bodySize = +bodySizeS;
  const isBody = (it) => it.f === bodyFont && Math.abs(it.size - bodySize) < 0.6;
  for (const l of lines) { l.spaced = spacedOut(l.raw); l.text = l.raw; }
  const dict = makeDict(lines.filter((l) => l.items.some(isBody))); // the words of the normal text, not the headings a scan misread
  for (const m of known) for (const w of m.name.toLowerCase().match(/[a-z]+/g) || []) { dict.freq.set(w, (dict.freq.get(w) || 0) + 3); }
  for (const l of lines) if (l.spaced) l.text = respace(l.raw, dict);
  say('text');

  // ---------- what each line is ----------
  const upperish = (s) => { const a = s.replace(/[^A-Za-z]/g, ''); return a.length >= 2 && a.replace(/[^A-Z]/g, '').length / a.length > 0.7; };
  const lineFont = (l) => { const c = new Map(); for (const it of l.items) c.set(it.f, (c.get(it.f) || 0) + it.s.length); return [...c].sort((a, b) => b[1] - a[1])[0][0]; };
  const allBody = (l) => l.items.every(isBody);
  for (const l of lines) {
    l.font = lineFont(l);
    l.bodyish = l.items.some(isBody);
    const short = l.text.length <= 70;
    l.heading = !l.bodyish && short && l.size >= bodySize * 0.78 && (upperish(l.text) || l.size >= bodySize * 1.3) && !/^[-–—•·.]+$/.test(l.text);
    if ((l.heading || (!l.bodyish && short && upperish(l.text))) && !/^(Tiny|Small|Medium|Large|Huge|Gargantuan)\b/.test(l.text)) l.text = repairHeading(l.raw.replace(/\b([A-Z]{1,2})\s?[lI|](\d?)\s*:/, '$11$2:'), dict);
  }
  const titleCase = (s) => s.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And|In|On|To|A|An|At|For|With)\b/g, (w, x, i) => (i ? w.toLowerCase() : w)).replace(/'S\b/g, "'s");
  const AREA = /^([A-Z]{1,2})\s?(\d{1,3}[a-z]?)\s*[:.]\s*(.{2,70})$/; // "B3: LARDER" (a scan's "Bl:" is B1, fixed above)

  // the read-aloud font: the font (not the body's) most often filling whole lines that come in runs, in the chapters
  const fullLines = new Map();
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; if (l.bodyish || l.heading || l.size < bodySize * 0.6) continue;
    if (l.items.every((it) => it.f === l.font) && l.text.length > 30) fullLines.set(l.font, (fullLines.get(l.font) || 0) + 1);
  }
  // stat-block and character-sheet fonts fill lines too: the read-aloud one sits on pages with the body text
  const bodyPages = new Set(lines.filter((l) => l.bodyish).map((l) => l.page));
  const readFont = [...fullLines].filter(([f]) => lines.filter((l) => l.font === f && bodyPages.has(l.page)).length > 10).sort((a, b) => b[1] - a[1]).map(([f]) => f)[0] || null;

  // ---------- stat blocks: a name, then "Medium Dragon (Chromatic), Typically Lawful Evil" ----------
  const statStarts = [];
  for (let i = 1; i < lines.length; i++) {
    const m = new RegExp(`^(${SIZES})\\s+([A-Za-z]+)(?:\\s*\\(([^)]*)\\))?\\s*,\\s*(.+)$`).exec(lines[i].text);
    if (m && /Armor Class|Hit Points/.test((lines[i + 1] || {}).text + ' ' + (lines[i + 2] || {}).text)) statStarts.push({ i, nameLine: i - 1, size: m[1], type: (m[2] + (m[3] ? ` (${m[3]})` : '')).toLowerCase(), align: m[4].replace(/^Typically /i, '').toLowerCase() });
  }
  const book = [];
  const blockEnd = (st, k) => { // the next stat block, a big heading, or two pages on
    let e = k + 1 < statStarts.length ? statStarts[k + 1].nameLine : Math.min(lines.length, st.i + 80);
    for (let j = st.i + 1; j < e; j++) if (lines[j].page > lines[st.i].page + 1 || (lines[j].heading && lines[j].size >= bodySize * 1.15 && !/^(ACTIONS|REACTIONS|BONUSACTIONS|LEGENDARYACTIONS)$/.test(lines[j].text.replace(/\s+/g, '').toUpperCase()))) { e = j; break; }
    return e;
  };
  statStarts.forEach((st, k) => {
    const end = blockEnd(st, k);
    const mon = statBlock(lines, st, end, isBody, bodySize);
    if (mon) book.push(mon);
  });
  for (const m of book) for (const w of m.name.toLowerCase().match(/[a-z]+/g) || []) dict.freq.set(w, (dict.freq.get(w) || 0) + 3);
  const statLines = new Set(); statStarts.forEach((st, k) => { const end = blockEnd(st, k); for (let i = st.nameLine; i < end; i++) if (!lines[i].heading || i === st.nameLine) statLines.add(i); });
  say('monsters');

  // ---------- magic items: a name, then "Potion, Uncommon" / "Weapon (Any), Uncommon" ----------
  const items = [], itemLines = new Set();
  for (let i = 1; i < lines.length; i++) {
    const m = new RegExp(`^(${ITEM_TYPES})\\b([^,]*),\\s*(Common|Uncommon|Rare|Very [Rr]are|Legendary|Varies|Artifact)(.*)$`).exec(lines[i].text);
    const nl = lines[i - 1]; if (!m || !nl.heading) continue;
    const desc = []; let j = i + 1;
    for (; j < lines.length && j < i + 40; j++) {
      const l = lines[j]; if (l.heading && (new RegExp(`^(${ITEM_TYPES})\\b`).test((lines[j + 1] || {}).text || '') || l.size > bodySize * 1.4)) break;
      if (l.heading) continue; desc.push(l);
    }
    for (let k = i - 1; k < j; k++) itemLines.add(k);
    items.push(itemFrom(titleCase(repairHeading(nl.raw, dict)).replace(/^(\w+),\s*\+(\d)$/, '+$2 $1'), m, paragraphs(desc, dict)));
  }

  // ---------- maps: their captions ("MAP 3: SEAGROW CAVES") ----------
  const maps = [];
  for (const l of lines) {
    const t = l.text.replace(/\s+/g, ' ');
    const m = /^MAP\s*(\d+|[IlL,|])?\s*[:.]\s*(.{3,60})$/i.exec(t);
    if (!m || l.bodyish) continue;
    maps.push({ page: l.page, n: maps.length + 1, name: titleCase(repairHeading(m[2], dict)), capY: l.y, capSize: l.size, capX: l.x, capCol: l.col, pw: l.pw, ph: l.ph });
  }
  for (const mp of maps) mp.box = mapBox(mp, lines.filter((l) => l.page === mp.page));
  say('maps');

  // ---------- chapters and their entries ----------
  const chapters = [];
  let ch = null, entry = null, pendingRead = false;
  const newChapter = (title, page) => { ch = { title, page, entries: [] }; chapters.push(ch); entry = null; };
  const newEntry = (l) => {
    const m = AREA.exec(l.text);
    entry = { key: m ? m[1] + m[2] : null, title: m ? titleCase(m[3]) : titleCase(l.text), page: l.page, level: l.size >= bodySize * 1.15 ? 1 : 2, parts: [], creatures: [] };
    if (!ch) newChapter('Introduction', l.page);
    ch.entries.push(entry);
  };
  let inAppendix = false;
  const titleFonts = new Set(); // the type the book sets chapter titles in (the big line after "CHAPTER 2")
  lines.forEach((l, i) => { if (/^(?:CHAPTER|Chapter)\s*(\d+|[IVX]+)\s*$/.test(l.text)) for (let k = i + 1; k < Math.min(lines.length, i + 4); k++) if (lines[k].size >= bodySize * 1.3) { titleFonts.add(lines[k].size); break; } });
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (statLines.has(i) || itemLines.has(i)) continue;
    if (maps.some((m) => m.page === l.page && m.box && l.y < m.capY && l.y >= m.box.y - 4 && l.y <= m.box.y + m.box.h + 4 && l.x >= m.box.x - 4 && l.x <= m.box.x + m.box.w)) continue; // words drawn on a map
    if (/^MAP\s*(\d+|[IlL,|])?\s*[:.]/i.test(l.text) && !l.bodyish) continue;
    // a chapter: "CHAPTER 2" then its big title, or a big "Chapter 2: Seagrow Caves", or an appendix
    const chm = /^(?:CHAPTER|Chapter|PART|Part|CH\.?)\s*(\d+|[IVX]+)\s*[:.]?\s*(.*)$/.exec(l.text);
    if (chm && !l.bodyish && l.size >= bodySize * 1.05) {
      let title = chm[2].trim();
      if (!title) for (let k = i + 1; k < Math.min(lines.length, i + 4); k++) if (lines[k].size >= bodySize * 1.3) { title = lines[k].text; lines[k].used = true; break; }
      newChapter(`Chapter ${chm[1]}: ${titleCase(title || '')}`.replace(/: $/, ''), l.page); inAppendix = false; continue;
    }
    if (/^APPENDIX\b/i.test(l.text) && !l.bodyish && l.size >= bodySize * 1.05) { inAppendix = true; ch = null; entry = null; for (let k = i + 1; k < Math.min(lines.length, i + 4); k++) if (lines[k].size >= bodySize * 1.3) lines[k].used = true; continue; }
    if (!l.used && l.size >= bodySize * 1.7 && !l.bodyish && (!ch || (ch.page !== l.page && titleFonts.has(l.size)))) { newChapter(titleCase(l.text), l.page); inAppendix = false; continue; } // a title in the chapters' title type with no "Chapter n" ("Running the Adventure")
    if (inAppendix || l.used) continue;
    if (l.size >= bodySize * 1.7 && !l.bodyish) continue; // the big title over a chapter's first page, again
    if (l.heading) { newEntry(l); pendingRead = !!entry.key; continue; }
    if (!entry) { if (!ch) continue; newEntry({ text: ch.title.replace(/^Chapter \d+: /, ''), page: l.page, size: bodySize }); entry.title = 'Introduction'; }
    const kind = readFont && l.font === readFont && !l.bodyish ? 'read' : 'text';
    const last = entry.parts[entry.parts.length - 1];
    if (kind === 'read') {
      // boxed text is read-aloud after an area heading or a line like "Read the following text:"; otherwise it's a sidebar
      // boxed text is read aloud, unless it opens a section of its own with no area key (a sidebar: "NUMBER OF PLAYERS")
      const cue = last && last.kind === 'text' && /:\s*$|read (?:the following|this|aloud)|boxed text|aloud/i.test(last.lines.slice(-2).map((x) => x.text).join(' '));
      const isSide = !cue && ((last && last.kind === 'side') || (!last && !entry.key));
      const k2 = isSide ? 'side' : 'read';
      if (last && last.kind === k2) last.lines.push(l); else entry.parts.push({ kind: k2, lines: [l] });
    } else {
      pendingRead = false;
      if (last && last.kind === 'text') last.lines.push(l); else entry.parts.push({ kind: 'text', lines: [l] });
    }
    // monsters named in bold within the text
    if (kind === 'text') mentions(l, lines[i - 1], entry, isBody);
  }
  say('chapters');

  // ---------- tidy: paragraphs, and which monster each bold name is ----------
  const names = [...book.map((m) => ({ id: m.id, name: m.name, book: true })), ...known];
  const findMon = (s) => matchMonster(s, names);
  for (const c of chapters) {
    for (const e of c.entries) {
      e.read = e.parts.filter((p) => p.kind === 'read').map((p) => paragraphs(p.lines, dict).join('\n\n'));
      e.text = e.parts.filter((p) => p.kind !== 'read').map((p) => paragraphs(p.lines, dict).join('\n\n')).join('\n\n');
      const seen = new Map();
      for (const cr of e.creatures) {
        const m = findMon(cr.name); if (!m) continue;
        const key = m.id + (cr.level ? '@' + cr.level : '');
        const prev = seen.get(key);
        if (prev) prev.n = Math.max(prev.n, cr.n); else seen.set(key, { id: m.id, name: m.name, n: cr.n, level: cr.level || 0, book: !!m.book });
      }
      e.creatures = [...seen.values()];
      delete e.parts;
    }
    c.entries = c.entries.filter((e) => e.text || e.read.length || e.creatures.length);
  }
  const used = chapters.filter((c) => c.entries.length);
  // each map belongs to the chapter it's printed in
  for (const mp of maps) { const c = [...used].reverse().find((x) => x.page <= mp.page); mp.chapter = c ? used.indexOf(c) : -1; }
  // a map's caption that's nearly a chapter's or an area's name ("Cltff Top Observatory") takes that spelling
  const titles = [...used.map((c) => c.title.replace(/^Chapter \d+: /, '')), ...used.flatMap((c) => c.entries.map((e) => e.title))];
  const squash = (x) => x.toLowerCase().replace(/[^a-z]/g, '');
  for (const mp of maps) { const k = squash(mp.name); const hit = titles.find((n) => squash(n) !== k && Math.abs(squash(n).length - k.length) <= 2 && lev(squash(n), k) <= 2); if (hit) mp.name = hit; }
  // the adventure's title: the biggest line on the first pages
  const firstBig = lines.filter((l) => l.page <= 3).sort((a, b) => b.size - a.size)[0];
  return { title: opts.title || (firstBig ? titleCase(firstBig.text) : 'Adventure'), chapters: used, maps, monsters: book, items, readFont: !!readFont };
}

// ---------- paragraphs from lines: a new one where a line starts with a bold "Label." or the gap/indent says so ----------
// words the scan ran together or split: "swatch" stays (a word), "silentasanew" → "silent as a new", "cu riosity" → "curiosity"
export function fixWords(t, dict) {
  if (!dict) return t;
  const ok = (w) => knownWord(w.toLowerCase(), dict) && (w.length < 8 || (dict.freq.get(w.toLowerCase()) || 2) > 1);
  t = t.replace(/\b([A-Za-z]{1,6}) ([a-z]{1,8})\b/g, (m, a, b) => (!ok(a) || !ok(b)) && ok(a + b) && (dict.freq.get((a + b).toLowerCase()) || 0) >= 2 ? a + b : m);
  return t.replace(/[A-Za-z]{7,}/g, (w) => { if (ok(w)) return w; const r = segment(w, dict); return r.split(' ').every((x) => ok(x) || /^[ai]$/i.test(x)) ? r : w; })
    .replace(/\b(area|areas|and)\s([A-D])[lI]\b/g, '$1 $21').replace(/\b(area|areas|and)\s([A-D])S\b/g, '$1 $25');
}
function paragraphs(lines, dict) {
  const out = []; let cur = null, prev = null;
  const dys = []; for (let k = 1; k < lines.length; k++) if (lines[k].page === lines[k - 1].page && lines[k].col === lines[k - 1].col && lines[k].y > lines[k - 1].y) dys.push(lines[k].y - lines[k - 1].y);
  dys.sort((a, b) => a - b); const step = dys.length ? dys[dys.length >> 1] : 0; // the usual line spacing
  for (const l of lines) {
    const label = l.items[0] && l.items.length > 1 && !l.items[0].s.trim().endsWith(' ') && /\.\s*$/.test(l.items[0].s.trim()) && l.items[0].f !== l.items[1].f;
    const gap = prev && (prev.page !== l.page || prev.col !== l.col ? false : l.y - prev.y > Math.max(prev.size * 1.9, step * 1.45));
    const indent = prev && l.x - prev.x > l.size * 0.8 && prev.page === l.page && prev.col === l.col && /[.!?"”:]$/.test(prev.text.trim());
    let t = l.text;
    if (label) t = `**${l.items[0].s.trim()}** ` + l.text.slice(l.items[0].s.trim().length).trim();
    if (!cur || label || gap || indent || /^[•·]\s/.test(t)) { cur = { t }; out.push(cur); }
    else cur.t = /-$/.test(cur.t) && /^[a-z]/.test(t) ? cur.t.slice(0, -1) + t : cur.t + ' ' + t;
    prev = l;
  }
  return out.map((p) => fixWords(p.t.replace(/\s+/g, ' ').trim(), dict)).filter(Boolean);
}

// bold monster names inside a line of text, with how many ("six stirges", "two myconid sprouts")
function mentions(l, prevLine, entry, isBody) {
  const its = l.items;
  const labelLvl = /(\d)(?:st|nd|rd|th)-Level Characters/i.exec(l.text) || (entry._lvlPara && entry._lvlPara.page === l.page ? null : null);
  if (its[0] && /^\*{0}\d(?:st|nd|rd|th)-Level Characters\.?$/i.test(its[0].s.trim())) entry._lvl = +its[0].s.trim()[0];
  else if (its[0] && !isBody(its[0]) && /\.$/.test(its[0].s.trim()) && its.length > 1) entry._lvl = 0; // a new labelled paragraph ends the scaling one
  if (labelLvl && its[0] && /Level Characters/i.test(its[0].s)) entry._lvl = +labelLvl[1];
  for (let k = 0; k < its.length; k++) {
    const it = its[k];
    if (isBody(it) || k === 0 && /\.$/.test(it.s.trim())) continue;
    if (!its.some(isBody)) continue;
    const name = it.s.replace(/\s+/g, ' ').trim().replace(/[.,;:]$/, ''); if (name.length < 3 || name.length > 50) continue;
    // the word before it says how many: in this item's line, or at the end of the line before
    const before = (its.slice(0, k).map((x) => x.s).join(' ') || (prevLine ? prevLine.text : '')).trim().toLowerCase();
    const w = /(\d+|[a-z]+)\s*$/.exec(before.replace(/-/g, ' ')), n = w ? (/^\d+$/.test(w[1]) ? +w[1] : NUMWORD[w[1]] || 1) : 1;
    entry.creatures.push({ name, n: Math.min(50, n), level: entry._lvl || 0 });
  }
}

// "violet fungi" → Violet Fungus; "lawful good kobold tinkerer" → Kobold Tinkerer; "blue dragon wyrmling"
function matchMonster(s, names) {
  const norm = (x) => x.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
  const sing = (x) => x.replace(/\b(\w+?)(ies)\b$/, '$1y').replace(/\bfungi\b/, 'fungus').replace(/\bharpies\b/, 'harpy').replace(/\b(\w+?)(es)\b$/, (m, a) => (/(ch|sh|ss|x)$/.test(a) ? a : a + 'e')).replace(/\b(\w+[^s])s\b$/, '$1').replace(/\bwolves\b/, 'wolf').replace(/\bmen\b/, 'man');
  let q = norm(s).replace(/^(?:lawful|neutral|chaotic|unaligned)\s+(?:good|evil|neutral)?\s*/, '').replace(/^(?:typically\s+)/, '');
  const by = new Map(names.map((m) => [norm(m.name), m]));
  for (const cand of [q, sing(q), sing(q).replace(/e$/, ''), q.replace(/s$/, '')]) if (by.has(cand)) return by.get(cand);
  // a named creature with its kind in brackets: "Runara (Adult Bronze Dragon)"
  for (const [k, m] of by) if (k.startsWith(q + ' ') && m.book) return m;
  return null;
}

// ---------- one stat block → Tabletop's monster format (the same as public/monsters.json) ----------
function statBlock(lines, st, end, isBody, bodySize) {
  const rawName = lines[st.nameLine].text.trim().replace(/^(?:[B-HJ-Z]\s+|[a-z])(?=[A-Z]{3})/, ""); // a stray mark from the art
  const fontChars = new Map(); for (const l of lines.slice(st.i + 1, end)) for (const it of l.items) fontChars.set(it.f, (fontChars.get(it.f) || 0) + it.s.length);
  const mainFont = [...fontChars].sort((a, b) => b[1] - a[1])[0]?.[0];
  const sect = (t) => t.replace(/\s+/g, '').toUpperCase();
  const name = rawName.toLowerCase().replace(/(^|[\s(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const body = lines.slice(st.i + 1, end);
  const all = body.map((l) => l.text).join('\n');
  const grab = (re) => { const m = re.exec(all); return m ? m[1].trim() : ''; };
  const ac = parseInt(grab(/Armor Class\s*(\d+)/), 10) || 10, acType = grab(/Armor Class\s*\d+\s*\(([^)]*)\)/);
  const hpm = /Hit Points\s*(\d+)\s*\(([^)]*)\)/.exec(all), hp = hpm ? +hpm[1] : 10, hd = hpm ? hpm[2].replace(/\s+/g, '') : '';
  const speed = grab(/Speed\s*([^\n]+)/);
  // the six ability scores: "17 (+3)" six times, wherever the lines broke them
  const ab = [...all.matchAll(/(\d{1,2})\s*\(\s*[+\-–−]?\s*\d+\s*\)/g)].map((m) => +m[1]).slice(0, 6);
  const crm = /Challenge\s*(\d+\/\d+|\d+|[lI](?=\s))(?:\s*\(([\d,]+)\s*XP\))?/.exec(all);
  const cr = crm ? (crm[1].includes('/') ? crm[1].split('/').reduce((a, b) => a / b) : /^[lI]$/.test(crm[1]) ? 1 : +crm[1]) : 0;
  const pb = +grab(/Proficiency Bonus\s*\+?(\d)/) || Math.max(2, Math.floor((Math.max(cr, 1) - 1) / 4) + 2);
  const field = (label) => grab(new RegExp(label + '\\s+([^\\n]+)'));
  // traits and actions: "Name. text" paragraphs under ACTIONS / BONUS ACTIONS / REACTIONS / LEGENDARY ACTIONS
  const secs = { traits: [], actions: [], bonus: [], reactions: [], legendary: [] }; let sec = 'traits', cur = null, started = false;
  for (const l of body) {
    const t = l.text.trim();
    const T = sect(t);
    if (T === 'BONUSACTIONS') { sec = 'bonus'; cur = null; continue; }
    if (T === 'ACTIONS') { sec = 'actions'; cur = null; continue; }
    if (T === 'REACTIONS') { sec = 'reactions'; cur = null; continue; }
    if (T === 'LEGENDARYACTIONS') { sec = 'legendary'; cur = null; continue; }
    if (/^Challenge\b/.test(t)) { started = true; continue; }
    if (!started) continue;
    if (l.items.every(isBody) || (l.heading && T !== 'ACTIONS')) continue; // the next creature's description, not this one's stat block
    const first = l.items[0], lab = first && first.f !== mainFont && /\.\s*$/.test(first.s.trim()) && !/^(Melee|Ranged|Hit)/.test(first.s.trim());
    if (lab) { cur = { n: first.s.trim().replace(/\.$/, ''), d: l.text.slice(first.s.trim().length).trim() }; secs[sec].push(cur); }
    else if (cur) cur.d = /-$/.test(cur.d) && /^[a-z]/.test(t) ? cur.d.slice(0, -1) + t : (cur.d + ' ' + t).trim();
  }
  for (const k of Object.keys(secs)) for (const e of secs[k]) e.d = e.d.replace(/\s+/g, ' ').replace(/(\d+)\s*\(\s*(\d+d\d+)\s*([+-])\s*(\d+)\s*\)/g, '$1 ($2 $3 $4)').trim();
  const size = { Tiny: 0.5, Small: 1, Medium: 1, Large: 2, Huge: 3, Gargantuan: 4 }[st.size] || 1;
  const slug = 'book-' + name.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  if (ab.length < 6) return null;
  return {
    id: slug, name, size: st.size, type: st.type, align: st.align, ac, acType, hp, hd, speed, abl: ab,
    saves: field('Saving Throws'), skills: field('Skills'), vuln: field('Damage Vulnerabilities'), resist: field('Damage Resistances'), immune: field('Damage Immunities'), cimmune: field('Condition Immunities'),
    senses: field('Senses'), lang: field('Languages') || '—', cr, xp: crm && crm[2] ? +crm[2].replace(/,/g, '') : 0, pb,
    traits: secs.traits, actions: secs.actions, bonus: secs.bonus, reactions: secs.reactions, legendary: secs.legendary,
    token: { icon: 'skull', color: '#7c2d12', size, init: Math.floor((ab[1] - 10) / 2) }, ed: 2014, book: true
  };
}

// ---------- a magic item → Tabletop's item fields ----------
function itemFrom(name, m, desc) {
  const type = m[1].toLowerCase(), text = desc.join('\n\n'), rarity = m[3].toLowerCase(), attune = /attunement/i.test(m[4] || '');
  const it = { name: name.slice(0, 40), rarity, attune, desc: text.slice(0, 1500), value: '' };
  if (type === 'potion') {
    const heal = /regain\s+(\d+d\d+(?:\s*\+\s*\d+)?)\s+hit points/i.exec(text);
    it.kind = 'potion'; it.potion = { heal: heal ? heal[1].replace(/\s/g, '') : '', temp: '', cures: [], resist: '' };
    if (/cures any disease/i.test(text)) it.potion.cures = ['blinded', 'deafened', 'paralyzed', 'poisoned'].filter((c) => text.toLowerCase().includes(c));
  } else if (type === 'scroll') it.kind = 'scroll';
  else if (type === 'weapon') { const b = /\+(\d)/.exec(name); it.kind = 'weapon'; it.weapon = { dice: '1d8', type: 'slashing', bonus: b ? +b[1] : 0, ability: 'STR' }; }
  else if (type === 'armor') { const b = /\+(\d)/.exec(name); it.kind = 'armor'; it.armor = { base: 11, dexMax: '', bonus: b ? +b[1] : 0 }; }
  else if (type === 'wand') it.kind = 'wand';
  else it.kind = 'wondrous';
  return it;
}

// ---------- where a map sits on its page: above its caption, up to the text above it ----------
function lev(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const nx = [i]; for (let j = 1; j <= b.length; j++) nx[j] = Math.min(row[j] + 1, nx[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = nx; }
  return row[b.length];
}
function mapBox(mp, pageLines) {
  const pw = mp.pw, ph = mp.ph, margin = pw * 0.05;
  // the text lines above the caption (not tiny labels printed over a map)
  const above = pageLines.filter((l) => l.y < mp.capY - 2 && l.text.length > 25 && l.bodyish);
  const bottom = mp.capY - (mp.capSize || 8) - 3; // y is the caption's baseline: stop above its letters
  // does the text above stop at some height across the whole width, or only in one column?
  const lowest = above.length ? Math.max(...above.map((l) => l.y)) : 0;
  const top = lowest ? lowest + 8 : ph * 0.04;
  if (bottom - top > ph * 0.15) return { x: margin, y: top, w: pw - 2 * margin, h: bottom - top };
  // a caption with text above it all the way: the map is probably below the caption, to the next text
  const below = pageLines.filter((l) => l.y > mp.capY + 4 && l.bodyish).map((l) => l.y);
  const y2 = below.length ? Math.min(...below) - 4 : ph * 0.95;
  return { x: margin, y: mp.capY + 4, w: pw - 2 * margin, h: Math.max(ph * 0.2, y2 - mp.capY - 8) };
}

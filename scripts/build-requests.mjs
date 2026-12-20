// Helpers for .github/workflows/build-requests.yml (the owner's /buildrelease in Telegram).
//   node scripts/build-requests.mjs gather [31 32]   writes .build/requests.md: the open requests (or just these), with their notes
//   node scripts/build-requests.mjs ask              comments each skipped request's question on its issue (from .build/result.json)
//   node scripts/build-requests.mjs tell "<html>"    sends a message to the Telegram chat the build was asked from
//   node scripts/build-requests.mjs report           the build's report (.build/result.json, PR_URL, TESTS_OUTCOME, CLAUDE_OUTCOME)
// Environment: GITHUB_TOKEN, GITHUB_REPOSITORY, TELEGRAM_TOKEN, BUILD_CHAT (falls back to TELEGRAM_CHAT_ID).
import fs from 'node:fs';

const repo = process.env.GITHUB_REPOSITORY, token = process.env.GITHUB_TOKEN;
const MARK = '<!-- tabletop-build-question -->';
async function gh(method, url, body) {
  const r = await fetch(`https://api.github.com${url}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), Accept: 'application/vnd.github+json', 'User-Agent': 'tabletop-build', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`GitHub ${method} ${url}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}
const clean = (body) => String(body || '').split('\n---\n')[0].trim(); // the request itself, without the bot's footer

async function gather(numbers) {
  const want = numbers.map(Number).filter(Boolean);
  let issues = [];
  for (let page = 1; page <= 5; page++) {
    const list = await gh('GET', `/repos/${repo}/issues?labels=feature-request&state=${process.env.REQUEST_STATE || 'open'}&per_page=100&page=${page}`);
    issues.push(...list.filter((i) => !i.pull_request)); if (list.length < 100) break;
  }
  if (want.length) issues = issues.filter((i) => want.includes(i.number));
  issues.sort((a, b) => a.number - b.number);
  const parts = [];
  for (const i of issues) {
    const comments = i.comments ? await gh('GET', `/repos/${repo}/issues/${i.number}/comments?per_page=100`) : [];
    const asked = comments.filter((c) => c.body.includes(MARK));
    const lastAsk = asked.length ? asked[asked.length - 1] : null;
    const answered = lastAsk && comments.some((c) => c.created_at > lastAsk.created_at && !c.body.includes(MARK));
    const who = (/Requested in Telegram by \*\*(.+?)\*\*/.exec(i.body || '') || [, i.user.login])[1];
    parts.push(`## #${i.number}: ${i.title}\n\nAsked by ${who} on ${i.created_at.slice(0, 10)}.\n\n${clean(i.body)}\n` +
      (comments.length ? '\n### Notes on it\n\n' + comments.map((c) => `- ${c.body.includes(MARK) ? '**The build asked:** ' : ''}${clean(c.body.replace(MARK, '')).replace(/\n/g, '\n  ')} _(${c.created_at.slice(0, 10)})_`).join('\n') + '\n' : '') +
      (lastAsk ? (answered ? '\n**Your question was answered above: build it now if the answer makes it clear.**\n' : '\n**Your question has no answer yet: skip it again, with already_asked: true.**\n') : ''));
  }
  fs.mkdirSync('.build', { recursive: true });
  fs.writeFileSync('.build/requests.md', `# Requests to build\n\n${issues.length ? parts.join('\n') : 'None.\n'}`);
  console.log(`${issues.length} request(s): ${issues.map((i) => '#' + i.number).join(' ') || 'none'}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `count=${issues.length}\nlist=${issues.map((i) => '#' + i.number).join(' ')}\n`);
}

async function ask() {
  const r = JSON.parse(fs.readFileSync('.build/result.json', 'utf8'));
  for (const s of r.skipped || []) {
    if (s.already_asked || !s.question || !s.issue) continue;
    await gh('POST', `/repos/${repo}/issues/${s.issue}/comments`, { body: `${MARK}\n${s.question}\n\n---\nAsked by the automatic build. Answer here, or in Telegram with \`/add ${s.issue} your answer\`, and the next \`/buildrelease\` picks it up.` });
    console.log(`Asked on #${s.issue}`);
  }
}

async function tell(html) {
  const chat = process.env.BUILD_CHAT || process.env.TELEGRAM_CHAT_ID;
  if (!process.env.TELEGRAM_TOKEN || !chat) return console.log('No Telegram chat to tell:\n' + html);
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: html.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true }) });
  const j = await r.json(); if (!j.ok) console.log('Telegram: ' + j.description);
}

// the message at the end: what was built, what was skipped and why, the tests, and what to do next
const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function report() {
  const e = process.env, run = `${e.GITHUB_SERVER_URL || 'https://github.com'}/${repo}/actions/runs/${e.GITHUB_RUN_ID || ''}`;
  let r = null; try { r = JSON.parse(fs.readFileSync('.build/result.json', 'utf8')); } catch { /* none */ }
  const lines = [];
  if (!r) lines.push(`✖ <b>The build stopped without a report</b>${e.CLAUDE_OUTCOME && e.CLAUDE_OUTCOME !== 'success' ? ' (Claude ' + esc(e.CLAUDE_OUTCOME) + ': out of turns, usage limit, or an error)' : ''}. Nothing was changed. The log: ${run}`);
  else {
    const built = r.built || [], skipped = r.skipped || [];
    if (built.length) lines.push(`🔨 <b>Version ${esc(r.version)} is built</b>`, '', ...built.map((b) => `✅ #${b.issue} <b>${esc(b.title || '')}</b>: ${esc(b.summary || '')}`));
    else lines.push('🔨 <b>Nothing was built this time</b>');
    if (skipped.length) lines.push('', ...skipped.map((x) => `⏸ #${x.issue}: ${esc(x.question || 'skipped')}${x.already_asked ? ' <i>(still waiting for an answer)</i>' : ''}`));
    if (built.length) {
      const ok = e.TESTS_OUTCOME === 'success';
      lines.push('', ok ? '🧪 All tests pass.' : `⚠️ <b>Tests failed</b>: ${esc(String(r.tests || '').replace(/^failed:?\s*/, '') || 'see the log')}. Look before releasing: ${run}`);
      if (r.worker_paste) lines.push('🤖 The bot changed: paste the new <code>bot/worker.js</code> into Cloudflare after releasing.');
      if (r.notes) lines.push('📝 ' + esc(r.notes));
      if (e.PR_URL) lines.push('', `👀 The changes: ${e.PR_URL}`, '<b>/release</b> ships it · <b>/discard</b> throws it away');
      else lines.push('', `✖ The pull request couldn't be made: ${run}`);
    }
    if (skipped.some((x) => !x.already_asked && x.question)) lines.push('', 'The questions are on the requests; answer with <code>/add &lt;number&gt; your answer</code>.');
  }
  await tell(lines.join('\n'));
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'gather') await gather(args.join(' ').split(/[\s,#]+/));
else if (cmd === 'ask') await ask();
else if (cmd === 'tell') await tell(args.join(' '));
else if (cmd === 'report') await report();
else { console.log('Use: gather [numbers] | ask | tell "<html>"'); process.exit(1); }

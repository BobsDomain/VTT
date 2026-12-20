// run: node tests/bot-build.test.mjs (no server needed)
// owner-only /buildrelease, /release, /discard against fake Telegram and GitHub
import { createBot } from '../bot/core.mjs';
const fails = []; const check = (n, ok, i) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n + ' :: ' + String(JSON.stringify(i)).slice(0, 300)); };
let calls = [], said = [], world = {};
globalThis.fetch = async (url, o = {}) => {
  const body = o.body ? JSON.parse(o.body) : null, m = o.method || 'GET';
  const ok = (j, status = 200) => ({ ok: status < 300, status, json: async () => j, text: async () => JSON.stringify(j) });
  if (url.startsWith('https://api.telegram.org/')) {
    const meth = url.split('/').pop();
    if (meth === 'getChatMember') return ok({ ok: true, result: { status: body.user_id === 1 ? 'creator' : body.user_id === 2 ? 'administrator' : 'member' } });
    if (meth === 'getMe') return ok({ ok: true, result: { id: 99, username: 'tabletop_bot' } });
    if (meth === 'sendMessage') { said.push(body.text); return ok({ ok: true, result: {} }); }
    return ok({ ok: true, result: {} });
  }
  const p = url.replace('https://api.github.com', ''); calls.push(`${m} ${p}${body ? ' ' + JSON.stringify(body) : ''}`);
  if (m === 'GET' && p.includes('/runs?status=')) return ok({ workflow_runs: p.includes('in_progress') ? world.running || [] : [] });
  if (m === 'GET' && p.startsWith('/repos/R/pulls?')) return ok(world.prs || []);
  if (m === 'GET' && p.startsWith('/repos/R/git/ref/tags/')) return world.tagged ? ok({}) : ok({ message: 'Not Found' }, 404);
  if (m === 'PUT' && p.includes('/merge')) return world.conflict ? ok({ message: 'Pull Request is not mergeable' }, 405) : ok({ sha: 'abc123', merged: true });
  if (m === 'POST' && p.includes('/dispatches')) return ok(null, 204);
  return ok({});
};
const bot = createBot({ telegramToken: 'T', githubToken: 'G', repo: 'R', chats: '-100', perDay: 10 });
const msg = (from, text, chat = -100) => ({ message: { message_id: Math.floor(Math.random() * 1e6), from: { id: from, first_name: 'X' }, chat: { id: chat, type: chat < 0 ? 'supergroup' : 'private' }, text } });
const run = async (from, text, chat) => { calls = []; said = []; await bot.handle(msg(from, text, chat)); };

await run(3, '/buildrelease');
check('a member is refused', said[0] === 'Only the owner can do that.' && !calls.some((c) => c.includes('dispatches')), said);
await run(2, '/buildrelease');
check('an admin is refused too', said[0] === 'Only the owner can do that.', said);
await run(1, '/buildrelease');
check('the owner starts a build of every open request, reported to this chat', calls.some((c) => c.startsWith('POST /repos/R/actions/workflows/build-requests.yml/dispatches') && c.includes('"issues":""') && c.includes('"chat":"-100"')) && /Starting the build/.test(said[0]), [calls, said]);
await run(1, '/buildrelease 31 #32', 555);
check('…or just some, from a private chat', calls.some((c) => c.includes('"issues":"31 32"') && c.includes('"chat":"555"')) && /#31, #32/.test(said[0]), [calls.filter((c) => c.includes('dispatch')), said]);
world.running = [{ html_url: 'https://gh/run/1' }];
await run(1, '/buildrelease');
check('not while one is running', /already running/.test(said[0]) && !calls.some((c) => c.includes('dispatches')), said);
world.running = []; world.prs = [{ number: 40, title: 'Release 1.26.1', html_url: 'https://gh/pull/40', head: { ref: 'build/v1.26.1-7' }, body: 'Built by…\n\nFixes #31\nFixes #32' }, { number: 39, title: 'Something else', head: { ref: 'feature' } }];
await run(1, '/buildrelease');
check('not while a build is waiting to be released', /still waiting/.test(said[0]) && !calls.some((c) => c.includes('dispatches')), said);
await run(3, '/release');
check('a member can\'t release', said[0] === 'Only the owner can do that.' && !calls.some((c) => c.includes('merge')), said);
await run(1, '/release');
check('the owner\'s /release squash-merges it as v1.26.1 with the Fixes lines', calls.some((c) => c.startsWith('PUT /repos/R/pulls/40/merge') && c.includes('"commit_title":"v1.26.1"') && c.includes('Fixes #31\\nFixes #32')), calls);
check('…tags v1.26.1 on the merge', calls.some((c) => c === 'POST /repos/R/git/refs {"ref":"refs/tags/v1.26.1","sha":"abc123"}'), calls);
check('…deletes the branch and says so', calls.some((c) => c === 'DELETE /repos/R/git/refs/heads/build/v1.26.1-7') && /Releasing v1.26.1/.test(said[0]), said);
world.tagged = true; await run(1, '/release');
check('not a version that is out already', /released already/.test(said[0]) && !calls.some((c) => c.includes('merge')), said);
world.tagged = false; world.conflict = true; await run(1, '/release');
check('a merge that fails is reported, nothing tagged', /couldn't merge/.test(said[0]) && !calls.some((c) => c.includes('refs/tags')), said);
world.conflict = false; await run(1, '/discard');
check('/discard closes it and deletes the branch', calls.some((c) => c === 'PATCH /repos/R/pulls/40 {"state":"closed"}') && calls.some((c) => c.includes('DELETE /repos/R/git/refs/heads/build/')) && /Threw away/.test(said[0]), calls);
world.prs = []; await run(1, '/release');
check('/release with nothing waiting', /No build is waiting/.test(said[0]), said);
await run(1, '/help', 555);
check('the owner\'s /help in private shows the owner commands', /Just for you/.test(said[0]), null);
await run(3, '/help', 556);
check('nobody else sees them', !/Just for you/.test(said[0]), null);
const b2 = createBot({ telegramToken: 'T', githubToken: 'G', repo: 'R', chats: '-100', ownerId: '3' });
calls = []; said = []; await b2.handle(msg(1, '/discard')); const a = said[0]; said = []; await b2.handle(msg(3, '/discard'));
check('BOT_OWNER_ID picks the owner instead of the group creator', a === 'Only the owner can do that.' && /No build is waiting/.test(said[0]), [a, said]);
console.log(fails.length ? 'FAILED: ' + fails.join('; ') : 'ALL PASS');

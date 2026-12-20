// 1.27.1: the Player app keeps the shared loading screen up for a good while (#32)
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../apps/player/main.js', 'utf8');
const fails = []; const check = (n, ok) => { if (!ok) fails.push(n); console.log((ok ? 'PASS ' : 'FAIL ') + n); };
const m = src.match(/MIN_SPLASH_MS = (\d+)/);
check('the Player app uses the shared loading screen', /require\('\.\.\/shared\/splash'\)/.test(src) && /openSplash\('Player'/.test(src));
check('it stays up at least 4 seconds', !!m && +m[1] >= 4000);
check('it shows progress messages', (src.match(/splash\.status\(/g) || []).length >= 2);
console.log(fails.length ? 'FAILED: ' + fails.join(', ') : 'ALL PASS');
process.exit(fails.length ? 1 : 0);

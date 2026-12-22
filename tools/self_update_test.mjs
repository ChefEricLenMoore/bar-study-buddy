// ⟳ Self-update test (Eric 2026-12-21): the app updates by itself (on open and while open), waits while someone is
// typing or a lecture is recording, keeps a safety copy, never loops, can go back to the last version and moves
// forward again when a fixed version comes out. Both on the web address (and installed app) and in the copy kept on a
// computer (the starter file in downloads/). Saved things must survive every step.
//
// Usage:  node tools/self_update_test.mjs [site] [downloads/Greg's Study Buddy.html]   (build first: python -I src/build.py)
//         node tools/self_update_test.mjs health --start '?who=paulina'                (Paulina's family Health Monitor; no starter file)
// Nothing goes online: the web address is answered inside this test, with versions it makes up from the built page.
import { readFileSync, mkdtempSync, copyFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), START_ = args.includes('--start') ? args.splice(args.indexOf('--start'), 2)[1] : '';
const WHO = args.includes('--who') ? args.splice(args.indexOf('--who'), 2)[1] : '', START = START_ + (WHO ? '?who=' + WHO : '');   // --who: Firebase on Windows drops a command with "=" in it
const site = resolve(args[0] || join(ROOT, 'site'));
const built = readFileSync(join(site, 'index.html'), 'utf8');
const V0 = /APP_VERSION = '([\d.]+)'/.exec(built)[1];
const HOME = /const HOME_URL = '([^']+)'/.exec(built)[1];
const starterPath = resolve(args[1] || join(ROOT, 'downloads', /<title>([^<]+)<\/title>/.exec(built)[1].replace(/&#x27;|&#39;/g, "'") + '.html'));
const PFX = /SU-PIN[\s\S]*?var k="([a-z_]+)pin"/.exec(built)[1];
const bump = (v, n) => v.split('.').slice(0, 2).join('.') + '.' + (+(v.split('.')[2] || 0) + n);
const [V1, V2, V3, V4] = [1, 2, 3, 4].map(n => bump(V0, n));

// a made-up release: the built page with another version number (head check included)
const page_ = v => built.replace(`APP_VERSION = '${V0}'`, `APP_VERSION = '${v}'`).replace(`String("${V0}")`, `String("${v}")`);
// Windows: "python3" is usually only the Microsoft Store stub, so use the first Python that really runs.
const PY = (() => { for (const [cmd, pre] of (process.platform === 'win32' ? [['python', []], ['py', ['-3']], ['python3', []]] : [['python3', []], ['python', []]])) {
  try { execFileSync(cmd, [...pre, '-c', 'import sys; assert sys.version_info >= (3, 8)'], { stdio: 'ignore', timeout: 15000 }); return [cmd, pre]; } catch (e) { /* try the next one */ } }
  throw new Error('No Python 3 found (tried python3, python, py -3).'); })();
const pinned = v => execFileSync(PY[0], [...PY[1], '-I', '-c', `import importlib.util,sys
s=importlib.util.spec_from_file_location('su',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
h=sys.stdin.read();sys.stdout.write(m._inject_head(h,m.pin_snippet(sys.argv[2],sys.argv[3])))`, join(ROOT, 'tools', 'self_update', 'su_build.py'), PFX, v], { input: page_(v), maxBuffer: 64 << 20 }).toString();
const missing = readFileSync(join(site, 'v', 'missing.html'), 'utf8');

const files = new Map(), state = { offline: false, hits: 0 };
function publish(v, { json = v, older = [] } = {}) {
  files.set('/index.html', page_(v)); files.set('/version.json', JSON.stringify({ version: json }));
  files.set('/versions.json', JSON.stringify({ list: older.map(o => ({ v: o, file: `v/${o}.html` })) }));
  for (const o of older) if (!files.has(`/v/${o}.html`)) files.set(`/v/${o}.html`, pinned(o));
  files.set('/v/missing.html', missing);
}
async function web(route) {
  if (state.offline) return route.abort('internetdisconnected');
  let p = '/' + route.request().url().split('?')[0].slice(HOME.length); if (p.endsWith('/')) p += 'index.html';
  const rq = route.request(); let top = false; try { top = rq.isNavigationRequest() && !rq.frame().parentFrame(); } catch (e) { /* not a page */ }
  if (p === '/index.html' && top) state.hits++;   // the app opening (again), not a picture or frame inside it
  const body = files.get(p) ?? (p.startsWith('/v/') ? files.get('/v/missing.html') : null);
  if (body == null) return route.fulfill({ status: 404, body: 'not here', headers: { 'Access-Control-Allow-Origin': '*' } });
  route.fulfill({ status: 200, body, headers: { 'Content-Type': p.endsWith('.json') ? 'application/json' : 'text/html; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache' } });
}

let pass = 0; const problems = [];
const check = (ok, what) => { if (ok) { pass++; console.log('  ✔ ' + what); } else { problems.push(what); console.log('  ✗ ' + what); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function poll(page, fn, arg, ms = 30000) { const end = Date.now() + ms;
  while (Date.now() < end) { try { const r = await page.evaluate(fn, arg); if (r) return r; } catch (e) { /* the page is reloading */ } await sleep(250); }
  return false; }
const appIs = (page, v) => poll(page, v => typeof APP_VERSION === 'string' && APP_VERSION === v && document.readyState === 'complete' && typeof SU === 'object' && !!SU.cfg, v);
const checkNow = page => page.evaluate(() => (typeof abCheck === 'function' ? abCheck() : huCheck()));
let MK = '';   // a saved key the app counts as its own (the family Health Monitor keeps each person's keys apart)
const mark = (page, v) => page.evaluate(([v]) => { const k = SU.cfg.ours(SU.cfg.prefix + 'marker') ? SU.cfg.prefix + 'marker' : PFX + 'marker'; localStorage.setItem(k, v); return k; }, [v]).then(k => (MK = k));
const get = (page, k) => page.evaluate(k => localStorage.getItem(k), k);

// The same browsers load_test.mjs tries: Playwright's own, then Chrome, then Edge (or CHROME_PATH if set).
const browser = await (async () => { let last;
  for (const t of (process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }])) {
    try { return await chromium.launch(t); } catch (e) { last = e; } }
  throw last; })();
async function newPage(name) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 900 }, serviceWorkers: 'block' });
  await ctx.route(u => u.href.startsWith(HOME), web);
  await ctx.route(u => !u.href.startsWith(HOME) && !u.href.startsWith('file:') && !u.href.startsWith('data:') && !u.href.startsWith('blob:'), r => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(name + ': page error: ' + (e.stack || e.message)));
  return page;
}

// ===== 1. On the web address (the online app and the installed app) =====
console.log(`Web address (${V0} → ${V1} → back → ${V2} …)`);
{
  publish(V0);
  const page = await newPage('web');
  await page.goto(HOME + START); check(await appIs(page, V0), `opens version ${V0}`);
  await mark(page, 'keep-me');
  publish(V1, { older: [V0] });
  // typing: it waits
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'tTyping'; document.body.appendChild(i); i.focus(); });
  await page.keyboard.type('half a sentence');
  await checkNow(page); await sleep(3000);
  check(await page.evaluate(() => APP_VERSION) === V0 && await page.evaluate(() => !!SU.waiting), 'a newer version is found, but it waits while someone is typing');
  await page.evaluate(() => { SU.typed = 0; document.getElementById('tTyping').blur(); }); await checkNow(page); await sleep(3000);
  check(await page.evaluate(() => APP_VERSION) === V0, 'it still waits while someone used the page in the last few minutes');
  await page.evaluate(() => { SU.used = 0; });
  check(await appIs(page, V1), `then it switches to ${V1} by itself, with no tap`);
  await page.evaluate(() => { const i = document.createElement('input'); i.id = 'tTyping'; document.body.appendChild(i); });
  check(await poll(page, () => document.getElementById('tTyping').value === 'half a sentence', null, 8000), 'typing that was not saved yet is put back after the switch');
  await page.evaluate(() => document.getElementById('tTyping').remove());
  check(await get(page, MK) === 'keep-me', 'saved things are still there after the update');
  check(await poll(page, () => [...document.querySelectorAll('.toast,[data-su-note]')].some(t => /Updated to version/.test(t.textContent)), null, 5000), 'a note says "Updated to version …, your things stay"');
  check(await page.evaluate(async k => (await suSnaps()).length === 1 && (await suSnaps())[0].keys[k] === 'keep-me', MK), 'a safety copy was made before the update');
  // ↩ go back
  check(await poll(page, v => { const b = document.getElementById('suBack'); return b && !b.classList.contains('hidden') && b.textContent === '↩ Go back to version ' + v; }, V0, 5000), `About This App offers "↩ Go back to version ${V0}"`);
  await page.evaluate(() => { document.getElementById('suBack').click(); document.getElementById('suBack').click(); });
  check(await appIs(page, V0) && /\/v\/[\d.]+\.html$/.test(new URL(page.url()).pathname) && new URL(page.url()).search === new URL(HOME + START).search, `Go back opens version ${V0} (${new URL(page.url()).pathname})`);
  check(await page.evaluate(() => !!window.SB_PINNED && !!document.getElementById('suPinBar')), 'it says "You went back to version …" with a "Use the newest version" button');
  check(await get(page, MK) === 'keep-me', 'saved things are still there after going back');
  await page.goto(HOME + START); check(await appIs(page, V0) && /\/v\//.test(page.url()), 'opening the app again stays on the older version');
  // a fixed version comes out: forward by itself
  publish(V2, { older: [V1, V0] });
  check(await appIs(page, V2) && !/\/v\//.test(page.url()), `when ${V2} comes out, the device moves forward to it by itself`);
  check(await get(page, PFX + 'pin') === null && await get(page, MK) === 'keep-me', 'the "went back" mark is gone and saved things are there');
  // 🛟 bring back
  await page.evaluate(k => localStorage.removeItem(k), MK);
  await page.evaluate(() => suDraw()); await poll(page, () => !document.getElementById('suRestore').classList.contains('hidden'), null, 5000);
  await page.evaluate(() => document.getElementById('suRestore').click()); await sleep(300);
  await page.evaluate(() => { window.__before = 1; document.getElementById('suRestore').click(); });
  check(await poll(page, k => localStorage.getItem(k) === 'keep-me', MK, 10000), '🛟 Bring back adds back something that went missing');
  check(await poll(page, () => !window.__before && typeof SU === 'object' && !!SU.cfg, null, 10000) && await appIs(page, V2), 'then the app opens again with it');
  // never loops: the web address says V3 but still serves V2 (very slow update)
  publish(V2, { json: V3, older: [V1, V0] }); state.hits = 0;
  await checkNow(page); await sleep(25000);
  check(state.hits === 2, `a switch that doesn't take is tried twice, then left for the person (tried ${state.hits}×)`);
  check(await appIs(page, V2) && await page.evaluate(() => SU.cfg.latest()) === V3, 'the newer version is still offered to the person (⬆ Upgrade App / Check for updates)');
  if (await page.evaluate(() => typeof REC !== 'undefined')) {
    // never while a lecture is recording
    publish(V4, { older: [V2, V1, V0] });
    await page.evaluate(() => { REC = {fake: true}; (typeof abCheck === 'function' ? abCheck() : huCheck()); }); await sleep(12000);
    check(await page.evaluate(() => APP_VERSION) === V2, 'it waits while a lecture is recording');
    await page.evaluate(() => { REC = null; });
    check(await appIs(page, V4), `after the recording it switches to ${V4} by itself`);
  }
  await page.context().close();
}

// ===== 2. The copy kept on a computer (the starter file, opened by double-click) =====
if (existsSync(starterPath)) {
console.log('Copy kept on a computer (file)');
  const dir = mkdtempSync(join(tmpdir(), 'starter-')), file = join(dir, 'My copy.html'); copyFileSync(starterPath, file);
  files.clear(); publish(V0);
  const page = await newPage('file');
  await page.goto(pathToFileURL(file).href); check(await appIs(page, V0), `the file opens version ${V0}`);
  check(await page.evaluate(() => !!window.SB_LOADER && location.protocol === 'file:'), 'it runs from the file itself (same saved data as before)');
  await mark(page, 'file-keep');
  publish(V1);
  await checkNow(page);
  check(await appIs(page, V1), `while it is open, it switches to ${V1} by itself`);
  check(await get(page, MK) === 'file-keep', 'saved things are still there');
  check(await poll(page, v => document.getElementById('suBack') && document.getElementById('suBack').textContent === '↩ Go back to version ' + v, V0, 5000), `it offers "↩ Go back to version ${V0}"`);
  await page.evaluate(() => { document.getElementById('suBack').click(); document.getElementById('suBack').click(); });
  check(await appIs(page, V0) && await page.evaluate(() => !!window.SB_PINNED), `Go back runs ${V0} from the computer`);
  state.offline = true; await page.reload();
  check(await appIs(page, V0), 'with no internet it still opens (the older version it went back to)');
  state.offline = false; publish(V2); await page.reload();
  check(await appIs(page, V2) && await get(page, PFX + 'pin') === null, `when ${V2} is out it moves forward by itself`);
  state.offline = true; await page.reload();
  check(await appIs(page, V2), `with no internet it opens ${V2} (kept on the computer)`);
  check(await get(page, MK) === 'file-keep', 'saved things are still there at the end');
  state.offline = false;
  // a broken download never replaces the working copy
  files.set('/version.json', JSON.stringify({ version: V3 })); files.set('/index.html', '<html>half a file');
  await page.reload(); check(await appIs(page, V2), 'a broken or half download is ignored: the working version opens');
  await page.context().close();
}
await browser.close();
const bad = problems.filter(p => !/^(web|file): page error: .*(Failed to fetch|internetdisconnected|net::)/.test(p));
console.log(`\n${pass} passed, ${bad.length} problem(s)`); bad.forEach(p => console.log('  - ' + p));
process.exit(bad.length ? 1 : 0);

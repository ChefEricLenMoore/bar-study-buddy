// Page load test (like ELM Computer View's, 2026-12-16): the built app must open with no page errors, every tab must
// draw, and the remote control must work between two devices. Runs before every upload (firebase.json predeploy).
//
// Usage:  node tools/load_test.mjs site          (Greg's copy; build it first with src/build.py)
//         node tools/load_test.mjs site-jacen    (Jason's copy)
//         node tools/load_test.mjs . --start 'health/?who=paulina' --prefix hm_paulina_   (a copy served under a sub-path,
//         like the family Health Monitor in Paulina's Study Buddy; --prefix is where its saved keys start)
//         node tools/load_test.mjs . --plain     (a page without the remote, like Paulina's study page: it must open with no errors)
// Needs the playwright package (npm install) and a Chrome-type browser: Playwright's own Chromium if installed,
// otherwise the computer's Chrome or Microsoft Edge. Set CHROME_PATH to use another one.
//
// Nothing here goes online: the "storage server" is a fake one inside this test, so no real data is read or written.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i >= 0 ? args.splice(i, 2)[1] : ''; };
const PLAIN = args.includes('--plain') && !!args.splice(args.indexOf('--plain'), 1);
const WHO = opt('who'), START = opt('start') + (WHO ? '?who=' + WHO : ''), PFX = opt('prefix') || 'gsb_';
const root = resolve(args[0] || 'site');
if (!existsSync(join(root, START.replace(/\?.*/, ''), 'index.html'))) { console.error('No ' + join(root, START.replace(/\?.*/, ''), 'index.html') + ': build it first.'); process.exit(2); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url || '/', 'http://x').pathname), file = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(await readFile(file));
}).listen(0);
const base = 'http://127.0.0.1:' + server.address().port + '/';

async function launch() {
  const tries = process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  for (const t of tries) { try { return await chromium.launch(t); } catch (e) { /* try the next browser */ } }
  throw new Error('No Chrome-type browser found for the load test. Install Chrome or Edge, or set CHROME_PATH.');
}

// A fake Firestore (only what sync.js uses: GET a document, PATCH it with an updateTime / exists=false precondition).
const docs = new Map();
let clock = 0;
async function fakeFirestore(route) {
  const req = route.request(), u = new URL(req.url()), path = u.pathname;
  if (req.method() === 'GET') {
    const d = docs.get(path);
    return d ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) }) : route.fulfill({ status: 404, body: '{}' });
  }
  if (req.method() === 'PATCH') {
    const cur = docs.get(path), want = u.searchParams.get('currentDocument.updateTime'), none = u.searchParams.get('currentDocument.exists') === 'false';
    if ((none && cur) || (want && (!cur || cur.updateTime !== want))) return route.fulfill({ status: 400, body: 'FAILED_PRECONDITION' });
    const d = { name: path, fields: JSON.parse(req.postData() || '{}').fields, updateTime: new Date(Date.UTC(2026, 0, 1) + ++clock).toISOString() };
    docs.set(path, d);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
  }
  return route.fulfill({ status: 405, body: '' });
}

const problems = [];
async function device(browser, name, seed) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 } });
  await ctx.route('https://firestore.googleapis.com/**', fakeFirestore);
  await ctx.route(u => !u.href.startsWith(base) && !u.href.startsWith('https://firestore.googleapis.com/'), r => r.abort());   // nothing else goes out
  if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, seed);
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(name + ': page error: ' + (e.stack || e.message)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) problems.push(name + ': console error: ' + m.text()); });
  await page.goto(base + START, { waitUntil: 'load' });
  if (PLAIN) { await page.waitForTimeout(2500); return page; }
  await page.waitForFunction(() => typeof safeStart === 'function');
  // The first-open notices (terms, what's new) are covered by the person; close them so the test can tap.
  await page.evaluate(() => document.querySelectorAll('#termsModal,#newsModal,#instPage').forEach(e => e.classList.add('hidden')));
  return page;
}
function check(ok, what) { if (!ok) problems.push(what); else console.log('  ok  ' + what); }
// Every screen fits a phone (2026-12-17: Paulina's phone showed the tab names piled on top of each other).
// Small, normal and sideways phone: on every tab nothing is wider than the screen (the page would zoom out),
// and no tab name or top-row button is squeezed smaller than its words.
async function phoneFit(browser) {
  for (const [w, h, how] of [[320, 640, 'small phone'], [360, 780, 'phone'], [780, 360, 'phone turned sideways']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => problems.push(how + ': page error: ' + (e.stack || e.message)));
    await page.goto(base + START, { waitUntil: 'load' }); await page.waitForTimeout(1200);
    await page.evaluate(() => document.querySelectorAll('#termsModal,#newsModal,#instPage').forEach(e => e.classList.add('hidden')));
    const bad = [];
    for (const tab of await page.evaluate(() => [...document.querySelectorAll('.tabs button[data-tab]')].map(b => b.dataset.tab))) {
      await page.evaluate(t => typeof go === 'function' ? go(t) : document.querySelector(`.tabs button[data-tab="${t}"]`).click(), tab);
      await page.waitForTimeout(250);
      const r = await page.evaluate(W => {
        const out = [], wide = document.documentElement.scrollWidth;
        if (wide > W + 1) out.push('the page is ' + wide + ' wide on a ' + W + ' screen');
        const g = document.querySelector('.top .brand .grow'); if (g && g.offsetParent && g.getBoundingClientRect().width < 120) out.push('the name row is squeezed to ' + Math.round(g.getBoundingClientRect().width) + ' px');
        for (const b of document.querySelectorAll('.tabs button, .hm-bar button, .top .brand button')) {
          if (!b.offsetParent || getComputedStyle(b).textOverflow === 'ellipsis') continue;
          if (b.scrollWidth > b.clientWidth + 2) out.push('"' + b.textContent.trim().slice(0, 20) + '" is squeezed (' + b.clientWidth + ' < ' + b.scrollWidth + ')');
        }
        return out; }, w);
      if (r.length) bad.push(tab + ': ' + r.slice(0, 3).join('; '));
    }
    check(!bad.length, 'every tab fits a ' + how + ' (' + w + '×' + h + ')' + (bad.length ? ': ' + bad.join(' | ') : ''));
    await ctx.close();
  }
}

const browser = await launch();
try {
  // 1. A fresh copy opens, every part starts, every tab draws.
  const fresh = await device(browser, 'fresh');
  await phoneFit(browser);
  if (PLAIN) throw 'plain';
  check((await fresh.evaluate(() => (window.SB_FAILS || []).length)) === 0, 'every part starts (no safeStart failures)');
  for (const tab of await fresh.evaluate(() => [...document.querySelectorAll('.tabs button[data-tab]')].map(b => b.dataset.tab))) {
    await fresh.evaluate(t => go(t), tab);   // the Health Monitor has its own top bar, so go there the way its buttons do
    check(await fresh.evaluate(t => !document.getElementById('tab-' + t).hidden, tab), `tab "${tab}" opens`);
  }
  // 2. Two linked devices (fake storage): a phone controls a computer.
  const code = 'ABCDEFGHJKMNPQRS', at = new Date().toISOString();
  const pc = await device(browser, 'computer', { [PFX + 'sync']: JSON.stringify({ code, device: 'computer01', name: 'Test computer', last: null }), [PFX + 'ctl']: '1' });
  const phone = await device(browser, 'phone', { [PFX + 'sync']: JSON.stringify({ code, device: 'phone00001', name: 'Test phone', last: null }) });
  await pc.evaluate(() => syncRun('devices')); await phone.evaluate(() => syncRun('devices'));
  await phone.evaluate(() => { go('devices', 'remote'); });
  await phone.waitForSelector('[data-rmopen="computer01"]', { timeout: 15000 });
  if (process.env.SHOTS) await phone.screenshot({ path: process.env.SHOTS + '/controls.png' });
  const lines = await phone.$$eval('details[data-dev="computer01"] .rm-lines button', bs => bs.map(b => b.textContent.trim()));
  check(lines.length === 2 && /^🎮 Remote control for /.test(lines[0]) && /Make a remote/.test(lines[1]), 'short Controls list: ' + lines.join(' | '));
  check(new Set(lines).size === lines.length, 'no line twice in Controls');
  await phone.click('[data-rmopen="computer01"][data-rm=""]');
  check(await phone.isVisible('#remoteJoy .joy-center'), 'the remote has the joystick (Select in the middle)');
  check((await phone.$$('#remoteJoy [data-joy]')).length === 5, 'joystick: four arrows and Select');
  // Joystick: the computer shows a highlight, Select presses it.
  await pc.evaluate(() => showTab('today'));
  await phone.click('#remoteJoy .joy-down');
  await pc.waitForSelector('.joy-hi', { timeout: 20000 });
  check(true, 'arrow moves the highlight on the other device');
  await pc.evaluate(() => joyMark(document.querySelector('.tabs button[data-tab="study"]')));
  await phone.click('#remoteJoy .joy-center');
  await pc.waitForFunction(() => !document.getElementById('tab-study').hidden, null, { timeout: 20000 });
  check(true, 'Select presses what is highlighted on the other device');
  if (process.env.SHOTS) await phone.screenshot({ path: process.env.SHOTS + '/remote.png', fullPage: false });
  await phone.waitForFunction(() => document.getElementById('remoteMsg').textContent === '', null, { timeout: 20000 }).catch(() => {});
  // Screen off / on is one button whose label follows the other device.
  await phone.click('#remoteDark');
  await pc.waitForSelector('.dark-cover', { timeout: 20000 });
  await phone.waitForFunction(() => /Screen on/.test(document.getElementById('remoteDark').textContent), null, { timeout: 20000 });
  check(true, 'Screen off works and the button now says Screen on');
  await phone.click('#remoteDark');
  await pc.waitForSelector('.dark-cover', { state: 'detached', timeout: 20000 });
  check(true, 'Screen on works');
  // Make a remote: show it once on the computer, test it, name it.
  await phone.click('#remoteClose');
  await phone.click('[data-rmteach="computer01"]');
  await phone.fill('#teachName', 'My health');
  await phone.click('#teachNext');
  await phone.click('#teachGo');
  await pc.waitForSelector('.teach-bar', { timeout: 20000 });
  check(true, 'the computer shows "Stop, I\'m done" while it is being shown');
  await pc.click('.tabs button[data-tab="health"]');   // the tap being taught
  await pc.click('.teach-bar [data-t=done]');
  await phone.waitForSelector('#teachYes', { timeout: 30000 });
  check(true, 'the phone learned the tap');
  await pc.evaluate(() => showTab('today'));
  await phone.click('#teachTry');
  await pc.waitForFunction(() => !document.getElementById('tab-health').hidden, null, { timeout: 20000 });
  check(true, 'Test it plays the tap on the computer');
  await phone.click('#teachYes');
  await phone.fill('#teachBtn', 'Open my health');
  await phone.click('#teachSave');
  await phone.waitForSelector('#remoteMade [data-rmb]');
  if (process.env.SHOTS) await phone.screenshot({ path: process.env.SHOTS + '/made-remote.png' });
  check((await phone.textContent('#remoteTitle')).includes('My health'), 'the new remote opens after Save');
  await phone.click('#remoteHome');
  check(await phone.evaluate(() => !document.getElementById('tab-today').hidden), 'Home goes back to Today on the phone');
  await phone.evaluate(() => go('devices', 'remote'));
  const lines2 = await phone.$$eval('details[data-dev="computer01"] .rm-lines button', bs => bs.map(b => b.textContent.trim()));
  check(lines2.some(l => l === '🎮 Remote control for My health'), 'the new remote has its own line under that device');
  check((await phone.evaluate(() => (window.SB_FAILS || []).length)) === 0 && (await pc.evaluate(() => (window.SB_FAILS || []).length)) === 0, 'no part failed on either device');
} catch (e) {
  if (e === 'plain') console.log('  ok  the page opens');
  else problems.push('test stopped: ' + (e.stack || e.message));
} finally {
  await browser.close(); server.close();
}
if (problems.length) { console.error('\nLOAD TEST FAILED (' + root + '):\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('\nLoad test passed (' + root + ').');

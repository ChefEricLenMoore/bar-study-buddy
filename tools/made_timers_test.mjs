// ⏰ Test of My schedule on made remotes (RULES 41): two linked devices with a fake storage server, nothing goes online.
// Usage:  node tools/made_timers_test.mjs site            (also site-jacen, site-standard)
//         node tools/made_timers_test.mjs . --start health/ --who paulina --prefix hm_paulina_    (Paulina's Health Monitor)
// SHOTS=<folder> also saves pictures.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i >= 0 ? args.splice(i, 2)[1] : ''; };
const START = opt('start'), WHO = opt('who'), PFX = opt('prefix') || 'gsb_', root = resolve(args[0] || 'site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = decodeURIComponent(new URL(req.url || '/', 'http://x').pathname), f = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
  if (!f.startsWith(root) || !existsSync(f)) return void res.writeHead(404).end(); res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' }).end(await readFile(f)); }).listen(0);
const base = 'http://127.0.0.1:' + server.address().port + '/', docs = new Map(); let clock = 0, bad = 0;
const check = (ok, what) => { console.log((ok ? '  ok  ' : 'FAIL  ') + what); if (!ok) bad++; };
async function cloud(route) { const q = route.request(), u = new URL(q.url()), k = u.pathname, cur = docs.get(k);
  if (q.method() === 'GET') return cur ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(cur) }) : route.fulfill({ status: 404, body: '{}' });
  const want = u.searchParams.get('currentDocument.updateTime'), none = u.searchParams.get('currentDocument.exists') === 'false';
  if ((none && cur) || (want && (!cur || cur.updateTime !== want))) return route.fulfill({ status: 400, body: 'FAILED_PRECONDITION' });
  const d = { fields: JSON.parse(q.postData() || '{}').fields, updateTime: new Date(Date.UTC(2026, 0, 1) + ++clock).toISOString() }; docs.set(k, d); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) }); }
async function launch() { for (const t of process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }]) { try { return await chromium.launch(t); } catch (e) { /* next */ } } throw new Error('No Chrome-type browser found.'); }
const browser = await launch();
async function device(name, seed, width) { const ctx = await browser.newContext({ viewport: { width: width || 390, height: 860 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  await ctx.route('https://firestore.googleapis.com/**', cloud); await ctx.route(u => !u.href.startsWith(base) && !u.href.startsWith('https://firestore.googleapis.com/'), r => r.abort());
  await ctx.addInitScript(s => { if (!localStorage.getItem('seeded')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); localStorage.setItem('seeded', '1'); } }, seed);
  const p = await ctx.newPage(); p.on('dialog', d => d.accept()); p.on('pageerror', e => { bad++; console.log('FAIL  ' + name + ': ' + (e.stack || e.message)); });
  await p.goto(base + START + (WHO ? '?who=' + WHO : ''), { waitUntil: 'load' });
  await p.evaluate(() => { document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden')); }); return p; }
const shot = async (p, n) => { if (process.env.SHOTS) await (await p.$('#remoteView')).screenshot({ path: process.env.SHOTS + '/' + n + '.png' }); };
try {
  const code = 'ABCDEFGHJKMNPQRS', cfg = (d, name) => ({ [PFX + 'sync']: JSON.stringify({ code, device: d, name, last: null }) });
  const pc = await device('computer', { ...cfg('computer01', 'Computer'), [PFX + 'ctl']: '1' }, 1100), phone = await device('phone', cfg('phone00001', 'Phone'));
  // syncRun answers at once while the app's own sync at start is still running, so wait for that one first: otherwise the phone
  // opens a remote for a computer it has not seen yet, and the app rightly closes it again (failed now and then on a slow computer).
  const synced = p => p.evaluate(async () => { while (syncBusy) await sleep(50); await syncRun('devices'); });
  await synced(pc); await synced(phone); await phone.waitForFunction(() => syncDevicesSeen.computer01, null, { timeout: 30000 });
  await phone.evaluate(async () => { const step = t => { const b = document.querySelector('.tabs button[data-tab="' + t + '"]'); return { sel: '.tabs button[data-tab="' + t + '"]', text: b.textContent.trim().replace(/\s+/g, ' ') }; };
    S.remotes.push(touch({ id: 'r1', device: 'computer01', name: 'My day', buttons: [{ id: 'b1', name: 'Setup page', color: '#0e7490', steps: [step('setup')] }, { id: 'b2', name: 'Today', color: '#c2410c', steps: [step('today')] }, { id: 'b3', name: 'Took my pills', color: '#7c3aed', steps: [step('today')] }] }));
    S.remotes.push(touch({ id: 'r2', device: 'computer01', name: 'Devices', buttons: [{ id: 'b4', name: 'My devices', color: '#16a34a', steps: [step('devices')] }] }));
    save(); while (syncBusy) await sleep(50); await syncRun('devices'); go('devices', 'remote'); rmShow('computer01', 'r1'); });
  const add = async (btn, time, days, mins) => { if (!await phone.isVisible('#mtAdd')) await phone.click('#mtOpen'); await phone.click('#mtAdd'); await phone.click(`[data-mtb="${btn}"]`); await phone.click('#mtGo'); await phone.fill('#mtTime', time); await phone.click('#mtGo');
    for (let d = 0; d < 7; d++) if (!days.includes(d)) await phone.click(`[data-mtd="${d}"]`); await phone.click('#mtGo'); await phone.click(`[data-mtl="${mins}"]`); await phone.click('#mtGo'); };
  // --- the form
  await phone.click('#mtOpen'); await shot(phone, '0-empty'); await phone.click('#mtAdd'); await phone.click('#mtGo'); check(/Tap a button/.test(await phone.textContent('#mtMsg')), 'no button picked: it says so');
  await phone.click('[data-mtb="b3"]'); check(/medicine/.test(await phone.textContent('#mtMsg')), 'a warning before timing a medicine button'); await shot(phone, '1-button');
  await phone.click('[data-mtb="b1"]'); check(!(await phone.textContent('#mtMsg')), 'the warning goes away with another button'); await phone.click('#mtGo');
  await phone.click('#mtGo'); check(/Pick a time/.test(await phone.textContent('#mtMsg')), 'no time: it says so'); await phone.fill('#mtTime', '19:00');
  await phone.evaluate(() => remoteDrawTargets()); check(await phone.inputValue('#mtTime') === '19:00', 'a sync in the middle does not wipe the form'); await shot(phone, '2-time');
  await phone.click('#mtBack'); await phone.click('#mtGo'); check(await phone.inputValue('#mtTime') === '19:00', 'Back keeps the time'); await phone.click('#mtGo'); await shot(phone, '3-days'); await phone.click('#mtGo'); await phone.click('[data-mtl="180"]'); await shot(phone, '4-how-long'); await phone.click('#mtGo');
  await phone.waitForFunction(() => /✔ Computer has it/.test(($('mtMsg') || {}).textContent || ''), null, { timeout: 30000 });
  check(await pc.evaluate(() => S.rmTimers.length === 1), 'the computer has the timer and the phone says so');
  await shot(phone, '5-list');
  // --- overlaps, across two remotes of the same device
  await add('b2', '20:00', [1], 60); check(await phone.isVisible('.mt-card'), 'an overlap opens the list to choose from'); check(/1 overlapping timer · choose/.test(await phone.textContent('#mtOvOpen')), 'the red button counts it');
  await phone.evaluate(() => rmShow('computer01', 'r2')); await add('b4', '21:30', [1, 2], 30); check(/2 overlapping timers/.test(await phone.textContent('#mtOvOpen')), 'a timer on another remote for the same device counts too'); await shot(phone, '6-overlaps');
  const live = () => phone.evaluate(() => { const o = mtOverlaps('computer01'); return Object.fromEntries(mtFor('computer01').map(t => [t.btn, mtLive(t, o).join('')])); });
  await phone.click('.mt-card:nth-of-type(2) .mt-pick >> nth=1'); let l = await live(); check(l.b1 === '023456' && l.b2 === '1' && l.b4 === '12', 'the other one is quiet on that day only: ' + JSON.stringify(l));
  check((await phone.$$('.mt-card')).length === 2 && await phone.isVisible('.mt-pick.kept'), 'the chosen overlap stays in the list, marked'); await shot(phone, '7-chosen');
  await phone.click('.mt-card.done .mt-pick >> nth=0'); l = await live(); check(l.b1 === '0123456' && l.b2 === '', 'tapping the other one switches the choice');
  await phone.click('.mt-card.done .mt-pick >> nth=2'); l = await live(); check(l.b1 === '0123456' && l.b2 === '1', 'Keep both keeps both');
  await phone.click('.mt-card:not(.done) .mt-pick >> nth=0'); check(/2 overlapping timers · chosen/.test(await phone.textContent('#mtOvOpen')), 'all chosen: the button turns green and stays');
  check(await phone.evaluate(() => mtClash({ days: [6], time: '23:30', mins: 60 }, { days: [0], time: '00:10', mins: 15 }) !== null && mtClash({ days: [6], time: '23:30', mins: 40 }, { days: [0], time: '00:10', mins: 15 }) === null), 'an overlap past midnight on Saturday is found, touching times are not');
  check(await phone.evaluate(() => { const r = document.querySelector('#mtBox').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }), 'nothing is wider than the phone');
  await phone.setViewportSize({ width: 320, height: 640 }); check(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'also at 320 wide'); await phone.setViewportSize({ width: 390, height: 860 });
  // --- an update from an older version, and a merge, lose nothing
  check(await phone.evaluate(() => { const old = JSON.parse(ls.get(KEY)); const strip = JSON.parse(ls.get(KEY)); delete strip.rmTimers; delete strip.rmPicks; const m = mergeState(strip, old); return m.rmTimers.length === 3 && m.rmPicks.length === 2; }), 'a device without timers merges without losing them');
  await phone.waitForFunction(() => /✔ Computer has it/.test(($('mtMsg') || {}).textContent || ''), null, { timeout: 40000 }); check(await pc.evaluate(() => S.rmTimers.length === 3 && S.rmPicks.length === 2), 'the choices reach the computer');
  // --- pressing, on the computer (its timers are set by hand from here on, close to now)
  const at = async (min, o = {}) => pc.evaluate(async ({ min, o, P }) => { while (mtBusyNow) await sleep(100); mtRetry = []; mtMissed = []; mtMiss([]); document.querySelectorAll('.toast').forEach(t => t.remove()); const d = new Date(Date.now() - min * 60e3), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    mtDrop(S.rmTimers.map(t => t.id)); S.rmTimers = [Object.assign({ id: 't' + uid(), device: 'computer01', remote: 'r1', btn: 'b1', time: hm, days: [0, 1, 2, 3, 4, 5, 6], mins: 30, off: false, since: '2020-01-01T00:00:00.000Z', at: now() }, o)]; save(); showTab('today'); mtTyped = 0;
    ls.set(P + 'timerSeen', String(Date.now() - 3 * 3600e3)); mtTick(); }, { min, o, P: PFX });
  const idle = () => pc.waitForFunction(() => !mtBusyNow, null, { timeout: 40000 }), onSetup = () => pc.evaluate(() => !document.getElementById('tab-setup').hidden);
  await at(1); await pc.waitForSelector('.mt-now [data-a=go]'); if (process.env.SHOTS) await (await pc.$('.mt-now')).screenshot({ path: process.env.SHOTS + '/8-counting.png' }); await idle(); check(await onSetup(), 'at its time it counts down and presses the button');
  await pc.evaluate(() => { showTab('today'); return mtTick(); }); await idle(); check(!await onSetup(), 'it never presses twice');
  await at(1); await pc.click('.mt-now [data-a=no]'); await idle(); check(!await onSetup(), '"Not this time" presses nothing');
  await at(1, { off: true }); await idle(); check(!await onSetup() && !await pc.$('.mt-now'), 'a timer that is off does nothing');
  await at(1, { since: new Date().toISOString() }); await idle(); check(!await onSetup() && !await pc.$('.mt-now'), 'a time already past when it was set is not pressed');
  await at(90); await pc.waitForSelector('.mt-now [data-do]'); await idle(); check(!await onSetup(), 'closed or asleep at the time: nothing is pressed late, it says what was missed'); if (process.env.SHOTS) await (await pc.$('.mt-now')).screenshot({ path: process.env.SHOTS + '/9-missed.png' });
  await pc.click('.mt-now [data-do]'); await pc.waitForFunction(() => !document.getElementById('tab-setup').hidden); check(true, 'Do it now does it');
  await at(1, { btn: 'gone' }); await idle(); check(!await pc.$('.mt-now'), 'a timer whose button was deleted does nothing');
  await pc.evaluate(() => { document.querySelector('.modal').classList.remove('hidden'); }); await at(1); await idle(); check(!await onSetup() && !await pc.$('.mt-now'), 'it waits while a box is open on the screen');
  await pc.evaluate(() => { document.querySelector('.modal').classList.add('hidden'); mtTick(); }); await pc.click('.mt-now [data-a=go]'); await idle(); check(await onSetup(), 'and presses once the box is closed');
  await pc.evaluate(P => ls.set(P + 'ctl', '0'), PFX); await at(1); await idle(); check(!await onSetup() && !await pc.$('.mt-now'), 'without "Let my other devices control this one" nothing is pressed'); await pc.evaluate(P => ls.set(P + 'ctl', '1'), PFX);
  await pc.evaluate(() => { const b = S.remotes.find(r => r.id === 'r1').buttons[0]; b._t = b.steps; b.steps = [{ sel: '#nothing', text: 'A button that is gone' }]; }); await at(1); await pc.click('.mt-now [data-a=go]'); await idle();
  check(await pc.evaluate(() => mtRetry.length === 1 && mtRetry[0].tries === 2), 'button not on the screen: nothing else is tapped, tried again later');
  await pc.evaluate(async () => { for (let i = 0; i < 2; i++) { mtRetry.forEach(r => { r.next = 0; }); await mtTick(); } }); check(/Teach it again/.test(await pc.textContent('.mt-now')) && await pc.evaluate(() => !mtRetry.length), 'after 3 tries it says so and stops');
  await pc.evaluate(() => { const b = S.remotes.find(r => r.id === 'r1').buttons[0]; b.steps = b._t; delete b._t; mtMissed = []; mtMiss([]); });
  // a timer deleted on the phone while the computer slept: fetched first, so not pressed
  await at(1); await pc.evaluate(async () => { while (mtBusyNow && !document.querySelector('.mt-now')) await sleep(50); }); await pc.click('.mt-now [data-a=no]'); await idle(); await pc.evaluate(() => syncRun('devices')); await phone.evaluate(async () => { await syncRun('devices'); mtDrop(S.rmTimers.map(t => t.id)); await syncRun('devices'); });
  await pc.evaluate(P => { ls.set(P + 'timerSeen', String(Date.now() - 3600e3)); mtTick(); }, PFX); await idle(); check(!await pc.$('.mt-now') && !await onSetup(), 'a timer deleted on the phone while this device slept is not pressed');
  // two windows on the same computer: only one presses
  await at(1, { btn: 'b2' }); await idle(); const pc2 = await pc.context().newPage(); await pc2.goto(pc.url(), { waitUntil: 'load' }); await pc2.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden')));
  for (const p of [pc, pc2]) await p.evaluate(async () => { while (mtBusyNow) await sleep(100); window.__n = 0; mtPlay = async () => { window.__n++; return true; }; mtCount = async () => { await sleep(500); return true; }; });
  await pc.evaluate(P => ls.set(P + 'timerSeen', String(Date.now() - 3600e3)), PFX); await Promise.all([pc, pc2].map(p => p.evaluate(() => mtTick()))); check(await pc.evaluate(() => __n) + await pc2.evaluate(() => __n) === 1, 'two windows open: pressed once');
  // a window in the background leaves it to the one on the screen, and presses itself when it is the only one
  const hid = (age, P) => pc.evaluate(async ({ age, P }) => { while (mtBusyNow) await sleep(100); __n = 0; const d = new Date(Date.now() - age * 1000); S.rmTimers[0].time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); touch(S.rmTimers[0]); save(); ls.set(P + 'timerSeen', String(Date.now() - 3600e3));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); await mtTick(); delete document.hidden; return __n; }, { age, P });
  const sec = new Date().getSeconds(); if (sec > 25) await pc.waitForTimeout((61 - sec) * 1000);
  check(await hid(0, PFX) === 0 && await hid(120, PFX) === 1, 'a window in the background waits for the one on the screen, then presses');
  // storage full: never pressed again and again
  check(await pc.evaluate(async P => { const set = ls.set; __n = 0; set(P + 'timerSeen', String(Date.now() - 3600e3)); ls.set = (k, v) => /timerSeen/.test(k) ? false : set(k, v); await mtTick(); await mtTick(); ls.set = set; return __n === 0; }, PFX), 'a full device never presses again and again');
  // --- deleting
  await phone.evaluate(async () => { await syncRun('devices'); rmShow('computer01', 'r1'); }); await phone.click('#mtOpen').catch(() => {}); if (!await phone.isVisible('#mtAdd')) await phone.click('#mtOpen'); await add('b1', '09:00', [1], 30); await add('b2', '09:10', [1], 30); await phone.click('.mt-pick >> nth=0');
  await phone.evaluate(() => rmButtonMenu(S.remotes.find(r => r.id === 'r1'), 'b1')); await phone.click('#rmbDel'); check(await phone.evaluate(() => !S.rmTimers.some(t => t.btn === 'b1') && !S.rmPicks.length), 'a deleted button takes its timers and choices along');
  await phone.click('#remoteDelete'); check(await phone.evaluate(() => !S.rmTimers.length), 'a deleted remote takes its timers along');
  // offline: saved here, says so
  await phone.evaluate(() => rmShow('computer01', 'r2')); await phone.context().setOffline(true); await add('b4', '08:00', [3], 15); await phone.waitForFunction(() => /no internet/.test(($('mtMsg') || {}).textContent || ''), null, { timeout: 5000 }); check(await phone.evaluate(() => JSON.parse(ls.get(KEY)).rmTimers.length === 1), 'no internet: saved on the phone, and it says so');
  await phone.context().setOffline(false);
} catch (e) { bad++; console.log('FAIL  stopped: ' + (e.stack || e)); } finally { await browser.close(); server.close(); }
console.log(bad ? '\nTIMER TEST FAILED (' + bad + ')' : '\nTimer test passed.'); process.exit(bad ? 1 : 0);

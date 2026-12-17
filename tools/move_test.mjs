// Move test (1.10.3, 2026-12-17): the app moved from chefericlenmoore.github.io/bar-study-buddy/ (now the mover page in
// docs/) to paulinas-study-buddy.web.app (this repo's root). Both addresses are served from this folder inside the test
// (nothing goes online), so the browser treats them as the two real, separate addresses with separate saved things.
// Checks: things saved at the old address arrive at the new one (study progress, exam date, flashcards, classes,
// lecture words and sound, Health Monitor, sync code), nothing is deleted at the old address, both ways of starting
// work (old address first, new address first), a used copy at the new address is combined (not replaced), and old
// links (health, preview, unknown pages) land in the right place.
// Usage: node tools/move_test.mjs   (needs the playwright package, like tools/load_test.mjs)
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), DOCS = join(ROOT, 'docs');
const OLD = 'https://chefericlenmoore.github.io', NEW = 'https://paulinas-study-buddy.web.app';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) fails++; };

async function serve(route, base, strip) {
  const u = new URL(route.request().url()); let p = decodeURIComponent(u.pathname);
  if (strip) { if (p === '/seed.html') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><title>seed</title>' });
    if (!p.startsWith(strip)) return route.fulfill({ status: 404, body: '' }); p = p.slice(strip.length - 1); }
  let f = normalize(join(base, p.endsWith('/') ? p + 'index.html' : p));
  if (!f.startsWith(base) || !existsSync(f)) { if (strip && existsSync(join(base, '404.html'))) return route.fulfill({ status: 404, contentType: 'text/html', body: await readFile(join(base, '404.html')) }); return route.fulfill({ status: 404, body: '' }); }
  return route.fulfill({ status: 200, contentType: types[extname(f)] || 'application/octet-stream', body: await readFile(f) });
}
async function newContext(browser) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.route(OLD + '/**', r => serve(r, DOCS, '/bar-study-buddy/'));
  await ctx.route(NEW + '/**', r => serve(r, ROOT, ''));
  await ctx.route(/firestore\.googleapis\.com|googleapis|gstatic|huggingface/, r => r.abort());   // never online
  return ctx;
}
const ACT = { '2026-12-10': { cards: 12, mbe: 5, essays: 0, minutes: 40, pt: 0, mpre: 0 } };
async function seedOld(ctx, extra = {}) {
  const p = await ctx.newPage(); await p.goto(OLD + '/seed.html');
  await p.evaluate(async extra => {
    const st = { v: 1, profile: { name: 'Paulina', examDate: '2027-07-27', juris: 'CA', dailyCards: 45, welcomed: true }, mbe: { q1: { ok: true, at: '2026-12-10T10:00:00Z' } }, mbeSessions: [], essays: {}, custom: [],
      activity: { '2026-12-10': { cards: 12, mbe: 5, essays: 0, minutes: 40, pt: 0, mpre: 0 } }, updated: '2026-12-10T10:00:00Z' };
    localStorage.setItem('sb_state', JSON.stringify(st));
    localStorage.setItem('bar_srs|CA', JSON.stringify({ c1: { seen: 3, due: '2026-12-20' } }));
    localStorage.setItem('sb_sync', JSON.stringify({ code: 'ABCDEFGHJKMNPQRS', name: 'Laptop' }));
    localStorage.setItem('hm_paulina_state', JSON.stringify({ v: 1, profile: { name: 'Paulina', at: '2026-12-09T00:00:00Z' }, bp: [{ id: 'bp1', sys: 118, dia: 76, at: '2026-12-09T08:00:00Z' }], gone: {} }));
    localStorage.setItem('demo:sb_state', '{"x":1}');           // the preview's keys stay behind
    localStorage.setItem('other_app_key', 'not ours');          // another page on the same address: left alone
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
    await new Promise((res, rej) => { const r = indexedDB.open('sb_lectures', 2);
      r.onupgradeneeded = () => { const db = r.result; ['text', 'blank', 'misc', 'aud'].forEach(n => db.createObjectStore(n, { keyPath: 'id' })); db.createObjectStore('chunk', { keyPath: ['id', 'seg', 'part'] }); };
      r.onsuccess = () => { const db = r.result, tx = db.transaction(['text', 'aud', 'chunk'], 'readwrite');
        tx.objectStore('text').put({ id: 'lec1', text: 'Offer and acceptance, mailbox rule.', savedAt: '2026-12-11T00:00:00Z' });
        tx.objectStore('aud').put({ id: 'lec1', blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/webm' }), at: '2026-12-11T00:00:00Z' });
        tx.objectStore('chunk').put({ id: 'lec1', seg: 0, part: 0, blob: new Blob([new Uint8Array([9, 9])]) });
        tx.oncomplete = async () => { try { const h = await navigator.storage.getDirectory(); const t2 = db.transaction('misc', 'readwrite'); t2.objectStore('misc').put({ id: 'folder', h }); t2.objectStore('misc').put({ id: 'fidx', files: {} });
          t2.oncomplete = () => { db.close(); res(); }; t2.onerror = () => rej(t2.error); } catch(e) { db.close(); res(); } }; tx.onerror = () => rej(tx.error); }; r.onerror = () => rej(r.error); });
  }, extra);
  await p.close();
}
const readNew = page => page.evaluate(async () => {
  const lec = await new Promise(res => { const r = indexedDB.open('sb_lectures'); r.onsuccess = () => { const db = r.result; if (![...db.objectStoreNames].includes('aud')) return res({});
    const tx = db.transaction(['text', 'aud', 'chunk']), o = {}; tx.objectStore('text').get('lec1').onsuccess = e => o.text = e.target.result; tx.objectStore('aud').get('lec1').onsuccess = e => o.aud = e.target.result;
    tx.objectStore('chunk').getAll().onsuccess = e => o.chunks = e.target.result.length; tx.oncomplete = async () => { o.audSize = o.aud && o.aud.blob ? o.aud.blob.size : 0; delete o.aud; res(o); }; }; r.onerror = () => res({}); });
  return { st: JSON.parse(localStorage.getItem('sb_state') || 'null'), srs: localStorage.getItem('bar_srs|CA'), sync: localStorage.getItem('sb_sync'), hm: JSON.parse(localStorage.getItem('hm_paulina_state') || 'null'),
    demo: localStorage.getItem('demo:sb_state'), other: localStorage.getItem('other_app_key'), done: localStorage.getItem('move_in_done'), hmMovein: localStorage.getItem('hm_movein'), lec }; });
const oldKeys = page => page.evaluate(() => ({ st: !!localStorage.getItem('sb_state'), hm: !!localStorage.getItem('hm_paulina_state'), out: localStorage.getItem('bsb_moved_out') }));
const errs = p => { const e = []; p.on('pageerror', x => e.push(String(x))); return e; };

const browser = await (async () => { const tries = process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }];
  let last; for (const t of tries) { try { return await chromium.launch(t); } catch (e) { last = e; } } throw last; })();   // like load_test.mjs
try {
  console.log('1. Old address first (Paulina opens the old link)');
  { const ctx = await newContext(browser); await seedOld(ctx); const old = await ctx.newPage(), e1 = errs(old);
    await old.goto(OLD + '/bar-study-buddy/'); await old.waitForSelector('#goBtn:visible');
    ok(await old.locator('#moveBox').isVisible(), 'the old address offers to move this device\'s things');
    const [nw] = await Promise.all([ctx.waitForEvent('page'), old.click('#goBtn')]); const e2 = errs(nw);
    await old.waitForFunction(() => /Done!/.test(document.getElementById('msg').textContent), null, { timeout: 30000 });
    ok(true, 'the old address says Done');
    await nw.waitForURL(u => !u.search.includes('movein'), { timeout: 15000 }); await nw.waitForLoadState('load');
    const d = await readNew(nw);
    ok(d.st && d.st.profile.examDate === '2027-07-27' && d.st.profile.dailyCards === 45, 'exam date and settings came over (a fresh copy takes the old one, not the default)');
    ok(d.st && d.st.activity && d.st.activity['2026-12-10'] && d.st.mbe.q1, 'practice history came over');
    ok(d.srs && JSON.parse(d.srs).c1, 'flashcard progress came over');
    ok(d.sync && JSON.parse(d.sync).code === 'ABCDEFGHJKMNPQRS', 'the sync code came over (keeps syncing with her other devices)');
    ok(d.hm && d.hm.bp && d.hm.bp[0] && d.hm.bp[0].id === 'bp1', 'Health Monitor readings came over');
    ok(d.lec.text && /mailbox/.test(d.lec.text.text) && d.lec.audSize === 4 && d.lec.chunks === 1, 'lecture words and sound came over');
    ok(d.demo === null && d.other === null, 'the preview\'s and other pages\' keys stayed behind');
    ok(/pick that folder once more/.test(await old.textContent('#msg')), 'a class folder link (can\'t be moved) is not sent, and she is told to pick the folder again');
    ok(!!d.done, 'this device is marked as moved (no offer box next time)');
    ok(!(await nw.locator('#moveGo').count()), 'no "bring my things" box after the move');
    const o = await oldKeys(old); ok(o.st && o.hm && !!o.out, 'nothing was deleted at the old address');
    const again = await ctx.newPage(), went = []; again.on('request', r => { if (r.isNavigationRequest()) went.push(r.url()); });
    await again.goto(OLD + '/bar-study-buddy/?join=123456'); await again.waitForURL(NEW + '/**', { timeout: 15000 });
    ok(went.includes(NEW + '/?join=123456'), 'next visit to the old address goes straight to the new one (with ?join= kept): ' + went.join(' '));
    ok(!e1.length && !e2.length, 'no page errors ' + JSON.stringify([...e1, ...e2]).slice(0, 300));
    await ctx.close(); }

  console.log('2. New address first (she opens the new link from the email)');
  { const ctx = await newContext(browser); await seedOld(ctx); const nw = await ctx.newPage(), e = errs(nw);
    await nw.goto(NEW + '/'); await nw.waitForSelector('#moveGo');
    ok(true, 'the new address shows the "Bring my things over" box');
    const [pop] = await Promise.all([ctx.waitForEvent('page'), nw.evaluate(() => document.getElementById('moveGo').click())]);
    await pop.waitForEvent('close', { timeout: 30000 }).catch(() => {}); ok(pop.isClosed(), 'the old-address tab closed by itself');
    await nw.waitForFunction(() => localStorage.getItem('move_in_done'), null, { timeout: 15000 }); await nw.waitForLoadState('load'); await nw.waitForTimeout(1500);
    const d = await readNew(nw);
    ok(d.st && d.st.profile.examDate === '2027-07-27' && d.hm && d.hm.bp.length === 1 && d.lec.audSize === 4, 'everything came over');
    ok(await nw.locator('#moveSetupBtn').count() === 1, 'Setup › Back up keeps a "Bring my things from the old address" button');
    ok(!e.length, 'no page errors ' + JSON.stringify(e).slice(0, 300)); await ctx.close(); }

  console.log('3. The new address was already used on this device: things are combined, not replaced');
  { const ctx = await newContext(browser); await seedOld(ctx); const nw = await ctx.newPage(), e = errs(nw);
    await nw.goto(NEW + '/'); await nw.waitForSelector('#moveGo');
    await nw.evaluate(() => { const s = JSON.parse(localStorage.getItem('sb_state')); s.activity['2026-12-16'] = { cards: 3, mbe: 0, essays: 0, minutes: 10, pt: 0, mpre: 0 }; s.updated = new Date().toISOString(); localStorage.setItem('sb_state', JSON.stringify(s));
      localStorage.setItem('hm_paulina_state', JSON.stringify({ v: 1, profile: { name: 'Paulina' }, bp: [{ id: 'bp2', sys: 121, dia: 79, at: '2026-12-16T08:00:00Z' }], gone: {} })); });
    const [pop] = await Promise.all([ctx.waitForEvent('page'), nw.evaluate(() => document.getElementById('moveGo').click())]);
    await nw.waitForFunction(() => localStorage.getItem('move_in_done'), null, { timeout: 30000 }); await nw.waitForLoadState('load'); await nw.waitForTimeout(1500);
    let d = await readNew(nw);
    ok(d.st.activity['2026-12-16'] && d.st.activity['2026-12-10'], 'study days from both copies are kept');
    ok(d.hm.bp.length === 1 && d.hmMovein, 'the old Health Monitor copy waits for the Health Monitor to combine it');
    const h = await ctx.newPage(), he = errs(h); await h.goto(NEW + '/health/?who=paulina'); await h.waitForTimeout(2500);
    d = await readNew(h);
    ok(d.hm.bp.map(x => x.id).sort().join() === 'bp1,bp2' && !d.hmMovein, 'the Health Monitor combined both copies (both readings kept)');
    ok(!e.length && !he.length, 'no page errors ' + JSON.stringify([...e, ...he]).slice(0, 300)); await ctx.close(); }

  console.log('4. Old links with nothing saved on this device');
  { const ctx = await newContext(browser); const p = await ctx.newPage();
    await p.goto(OLD + '/bar-study-buddy/'); await p.waitForURL(NEW + '/**', { timeout: 15000 }); ok(p.url() === NEW + '/', 'old address -> new address');
    await p.goto(OLD + '/bar-study-buddy/health/?who=noah'); await p.waitForURL(NEW + '/**', { timeout: 15000 }); ok(p.url() === NEW + '/health/?who=noah', 'old Health Monitor link -> same person at the new address: ' + p.url());
    await p.goto(OLD + '/bar-study-buddy/demo/'); await p.waitForURL(NEW + '/**', { timeout: 15000 }); ok(p.url() === NEW + '/demo/', 'old preview link -> new preview');
    await p.goto(OLD + '/bar-study-buddy/some/old/page'); await p.waitForURL(NEW + '/**', { timeout: 15000 }); ok(p.url() === NEW + '/', 'unknown old link -> new address');
    const np = await ctx.newPage(); await np.goto(NEW + '/'); await np.waitForSelector('#moveGo');
    const [pop] = await Promise.all([ctx.waitForEvent('page'), np.evaluate(() => document.getElementById('moveGo').click())]);
    await np.waitForFunction(() => /nothing to bring over/.test((document.getElementById('moveBar') || {}).textContent || ''), null, { timeout: 30000 });
    ok(true, 'new address, nothing at the old one: says so plainly'); await ctx.close(); }

  console.log('5. Old Health Monitor link with things saved: moved first, then the same person opens');
  { const ctx = await newContext(browser); await seedOld(ctx); const p = await ctx.newPage();
    await p.goto(OLD + '/bar-study-buddy/health/?who=paulina'); await p.waitForSelector('#goBtn:visible');
    const [nw] = await Promise.all([ctx.waitForEvent('page'), p.click('#goBtn')]);
    await p.waitForFunction(() => /Done!/.test(document.getElementById('msg').textContent), null, { timeout: 30000 });
    await nw.waitForURL(NEW + '/health/**', { timeout: 15000 }).catch(() => {});
    ok(nw.url().startsWith(NEW + '/health/?who=paulina'), 'the new tab is the same Health Monitor: ' + nw.url());
    await ctx.close(); }
} finally { await browser.close(); }
console.log(fails ? `\n${fails} move check(s) FAILED.` : '\nAll move checks passed.'); process.exit(fails ? 1 : 0);

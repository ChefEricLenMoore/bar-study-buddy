// Test for the study page's 1.10.0 features (My classes, lectures, flashcards from her own AI, writing helper, folders,
// sync of big data and lecture words). Headless, with a pretend speech-to-text and a fake storage server: nothing goes online.
// Usage:  node tools/study_classes_test.mjs [folder]     (default: this repository's root; "demo" tests the preview copy)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(process.argv[2] || '.');
// Same browser choice as load_test.mjs: CHROME_PATH if set, else Playwright's own Chromium, else Chrome, else Edge
// (so it also runs on a computer where Playwright's browser isn't downloaded, like Eric's laptop).
async function launch(opts = {}) {
  const tries = process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{ channel: 'chromium' }, { channel: 'chrome' }, { channel: 'msedge' }];
  let last; for (const t of tries) { try { return await chromium.launch({ ...opts, ...t }); } catch (e) { last = e; } }
  throw last; }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url || '/', 'http://x').pathname), file = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(await readFile(file));
}).listen(0);
const base = 'http://127.0.0.1:' + server.address().port + '/';
const docs = new Map(); let clock = 0, maxDoc = 0;
async function fakeFirestore(route) { try { return await fakeFs(route); } catch (e) { console.log('   fake storage error: ' + e.message); return route.fulfill({ status: 500, body: 'fake error' }).catch(() => {}); } }
async function fakeFs(route) { const req = route.request(), u = new URL(req.url()), path = u.pathname;
  if (req.method() === 'GET') { const d = docs.get(path); return d ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) }) : route.fulfill({ status: 404, body: '{}' }); }
  if (req.method() === 'PATCH') { const cur = docs.get(path), want = u.searchParams.get('currentDocument.updateTime'), none = u.searchParams.get('currentDocument.exists') === 'false';
    if ((none && cur) || (want && (!cur || cur.updateTime !== want))) return route.fulfill({ status: 400, body: 'FAILED_PRECONDITION' });
    const fields = JSON.parse(req.postData() || '{}').fields, size = ((fields.d || {}).stringValue || '').length; maxDoc = Math.max(maxDoc, size);
    if (size >= 900000) return route.fulfill({ status: 400, body: 'INVALID_ARGUMENT: too big' });   // like firestore.rules
    const d = { name: path, fields, updateTime: new Date(Date.UTC(2026, 0, 1) + ++clock).toISOString() }; docs.set(path, d);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) }); }
  return route.fulfill({ status: 405, body: '' }); }
// Waits until an async check in the page comes back true (waitForFunction doesn't wait for a promise's answer).
async function until(pg, fn, arg, ms = 20000, every = 500) { const end = Date.now() + ms;
  for (;;) { let ok = false; try { ok = await pg.evaluate(fn, arg); } catch (e) { if (Date.now() > end) throw e; }
    if (ok) return true; if (Date.now() > end) throw new Error('timed out'); await new Promise(r => setTimeout(r, every)); } }
const problems = []; function check(ok, what) { if (!ok) problems.push('FAILED: ' + what); else console.log('  ok  ' + what); }
async function device(browser, name, seed) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 860 } });
  await ctx.route('https://firestore.googleapis.com/**', fakeFirestore);
  await ctx.route(u => !u.href.startsWith(base) && !u.href.startsWith('https://firestore.googleapis.com/'), r => r.abort());
  await ctx.addInitScript(() => { class FakeSR { constructor() { (window.__srs = window.__srs || []).push(this); }
      start() { if (this._started) throw new Error('InvalidStateError'); this._started = true; window.__sr = this; setTimeout(() => this.onstart && this.onstart(), 5); }
      stop() { setTimeout(() => this._end(), 20); } abort() { setTimeout(() => this._end(), 5); }
      _end() { if (this._ended) return; this._ended = true; if (window.__sr === this) window.__sr = null; this.onend && this.onend(); }
      _say(list, idx) { const results = list.map(([t, f]) => Object.assign([{ transcript: t, confidence: .9 }], { isFinal: f })); this.onresult && this.onresult({ resultIndex: idx || 0, results }); } }
    window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    // "Pick a folder" uses the browser's private test folder instead of a real one
    window.showDirectoryPicker = async () => { const r = await navigator.storage.getDirectory(); return r.getDirectoryHandle('Study Buddy', { create: true }); };
    if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sb_terms', JSON.stringify({ v: '9999', at: new Date().toISOString() })); localStorage.setItem('sb_lawSeen', '99'); sessionStorage.setItem('seeded', '1'); } });
  if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded2')) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.setItem('seeded2', '1'); } }, seed);
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push(name + ': page error: ' + (e.stack || e.message)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) problems.push(name + ': console error: ' + m.text()); });
  page.on('dialog', d => d.accept('Contracts I'));
  page.on('crash', () => problems.push(name + ': the page crashed'));
  await page.goto(base, { waitUntil: 'load' }); await page.waitForFunction(() => typeof mineRender === 'function');
  await page.evaluate(() => document.querySelectorAll('#termsModal,#newsModal,#wtsModal,#hmPick,#instPage').forEach(e => e.classList.add('hidden')));
  return page; }
// On GitHub's test machines Chrome closes when it reads back a stored handle of its private test folder (OPFS), which the
// pretend "Pick a folder" uses. A folder a person really picks is not that kind of folder. So there, the picked folder is
// kept in the page's memory instead of the database (everything else about the folders is tested the same).
async function folderInMemory(pg) { if (!process.env.CI) return;
  await pg.evaluate(() => { const orig = lecIdb;
    window.lecIdb = (store, mode, fn) => orig(store, mode, s => fn(store !== 'misc' ? s : new Proxy(s, { get: (o, k) => k === 'put'
      ? r => { if (r && r.h) { window.__fh = r.h; r = Object.assign({}, r); delete r.h; } return o.put(r); } : typeof o[k] === 'function' ? o[k].bind(o) : o[k] })));
    window.folderHandle = async () => window.__fh || null; }); }
const quiet = p => p.evaluate(() => document.querySelectorAll('#termsModal,#newsModal,#wtsModal,#hmPick,#instPage').forEach(e => e.classList.add('hidden')));

// The lecture's sound (same as Greg's/Jacen's soundTests): a second browser with a pretend microphone and a pretend word maker.
async function soundTests() {
  const b2 = await launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await b2.newContext({ viewport: { width: 1100, height: 900 }, permissions: ['microphone'] });
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    // the pretend word maker: answers how many seconds of sound it was given (so the test sees each piece was read)
    await ctx.route(u => u.href.startsWith(base) && u.pathname.endsWith('/asr/worker.js'), r => r.fulfill({ status: 200, contentType: 'text/javascript',
      body: "self.onmessage = e => { const m = e.data; if (m.type === 'load') { postMessage({type: 'dl', job: m.job, loaded: 5e6, total: 1e7}); setTimeout(() => postMessage({type: 'ready', job: m.job}), 50); } else postMessage({type: 'text', job: m.job, text: 'heard ' + Math.round(m.audio.length / 16000) + ' seconds'}); };" }));
    await ctx.addInitScript(() => { class FakeSR { constructor() { (window.__srs = window.__srs || []).push(this); }
        start() { if (this._started) throw new Error('InvalidStateError'); this._started = true; window.__sr = this; setTimeout(() => this.onstart && this.onstart(), 5); }
        stop() { setTimeout(() => this._end(), 20); } abort() { setTimeout(() => this._end(), 5); }
        _end() { if (this._ended) return; this._ended = true; if (window.__sr === this) window.__sr = null; this.onend && this.onend(); }
        _say(list) { const results = list.map(([t, f]) => Object.assign([{ transcript: t, confidence: .9 }], { isFinal: f })); this.onresult && this.onresult({ resultIndex: 0, results }); } }
      window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
      window.showDirectoryPicker = async () => { const r = await navigator.storage.getDirectory(); return r.getDirectoryHandle('Study Buddy', { create: true }); };
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sb_terms', JSON.stringify({ v: '9999', at: new Date().toISOString() })); localStorage.setItem('sb_lawSeen', '99'); sessionStorage.setItem('seeded', '1'); } });
    const page = await ctx.newPage();
    page.on('pageerror', e => problems.push('sound: page error: ' + (e.stack || e.message)));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) problems.push('sound: console error: ' + m.text()); });
    await page.goto(base, { waitUntil: 'load' }); await page.waitForFunction(() => typeof mineRender === 'function'); await quiet(page);
    await page.evaluate(() => { M.classes.push(mTouch({ id: 'c1', name: 'Evidence', term: 'Bar review' })); mSave(); showTab('classes'); });
    await page.click('[data-clsbox="c1"] [data-lecrec]'); await page.waitForFunction(() => REC && REC.mr && REC.mr.state === 'recording', null, { timeout: 10000 });
    check(true, 'recording also saves the sound (the microphone recorder runs)');
    await page.evaluate(() => window.__sr._say([['first live words', true]]));
    // Live words are blocked (like an iPhone that won't allow speech to text): the sound keeps being saved.
    await page.evaluate(() => { window.__sr.onerror({ error: 'service-not-allowed' }); window.__sr._end(); });
    await page.waitForTimeout(300);
    check(/sound is still being saved/.test(await page.textContent('#recMsg')) && /Recording/.test(await page.textContent('#recState')), 'live words blocked: it says the sound is still being saved, and keeps recording');
    await page.waitForTimeout(2500); await page.evaluate(() => audSeg(REC)); await page.waitForTimeout(2500);   // a second piece
    await page.click('#recStop'); await page.waitForSelector('#lecModal:not(.hidden) #lecSnd', { timeout: 10000 });
    const id = await page.evaluate(() => M.lectures[M.lectures.length - 1].id);
    const am = await page.evaluate(id => audMetaGet(id), id);
    check(am && am.segs === 2 && am.bytes > 2000 && !am.rec && am.gap, 'the sound is saved in 2 pieces, and the gap in live words is remembered (' + (am && am.bytes) + ' bytes)');
    check(/whole lecture/.test(await page.textContent('#lecModal [data-sndwords]')) && /Part of the lecture had no live words/.test(await page.textContent('#lecBody')), 'after a gap it says so and offers to make the words for the whole lecture');
    const pcs = await page.evaluate(async id => (await audPieces(id)).map(b => b.size), id);
    check(pcs.length === 2 && pcs.every(n => n > 500), 'each piece of sound is its own file');
    await page.click('#lecModal [data-sndplay]'); await page.waitForSelector('#lecSndPlay audio');
    check(/Part 1 of 2/.test(await page.textContent('#lecSndPlay')), 'Listen plays the sound, part by part');
    await page.click('#lecModal [data-sndwords]'); await page.waitForFunction(() => /made from the saved sound|Couldn|could not/.test(document.getElementById('lecBody').textContent), null, { timeout: 20000 }).catch(() => {});
    if (!/made from the saved sound/.test(await page.textContent('#lecBody'))) console.log('    word maker said: ' + await page.textContent('#lecBody'));
    const words = await page.textContent('#lecModal .lec-text');
    check(/^heard \d+ seconds\n\nheard \d+ seconds$/.test(words), 'Turn the sound into words reads every piece and saves the words (' + JSON.stringify(words) + ')');
    check(await page.evaluate(id => { const l = M.lectures.find(x => x.id === id); return l.words === 6 && !l.needWords; }, id), 'the lecture now counts its words and no longer asks for them');
    // Sound only: no live words at all
    await page.click('#lecClose');
    await page.click('[data-clsbox="c1"] [data-lecrec]'); await page.waitForFunction(() => REC && REC.mr && REC.mr.state === 'recording', null, { timeout: 10000 });
    await page.evaluate(() => { window.__sr.onerror({ error: 'audio-capture' }); window.__sr._end(); });
    await page.waitForTimeout(2500);
    await page.click('#recStop'); await page.waitForSelector('#lecModal:not(.hidden) #lecSnd', { timeout: 10000 });
    const id2 = await page.evaluate(() => M.lectures[M.lectures.length - 1].id);
    check(/No words yet, but the sound is saved/.test(await page.textContent('#lecBody')) && await page.evaluate(id => M.lectures.some(l => l.id === id && l.needWords), id2), 'no live words at all: the lecture is still kept, with its sound');
    // Folder on a computer: the sound goes in the class's Lectures folder
    await folderInMemory(page); await page.click('#lecClose'); await page.click('#mcFolder [data-fpick]'); await page.waitForFunction(() => folderState === 'on' && !folderBusy, null, { timeout: 10000 });
    const files = await page.evaluate(async () => { const out = []; const walk = async (d, p) => { for await (const [n, h] of d.entries()) { if (h.kind === 'directory') await walk(h, p + n + '/'); else out.push(p + n); } };
      await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('Study Buddy'), ''); return out; });
    check(files.filter(f => /^Evidence \(Bar review\)\/Lectures\/.+ sound( part \d)?\.(webm|m4a|ogg)$/.test(f)).length === 3 && files.some(f => /Lectures\/.+\.txt$/.test(f)), 'the class folder gets each lecture\'s sound too (' + files.length + ' files)');
    // Delete the sound only: tap twice; the lecture stays, and its sound file leaves the folder.
    await page.evaluate(id => lecOpen(id), id2); await page.waitForSelector('#lecModal [data-snddel]');
    await page.click('#lecModal [data-snddel]'); await page.click('#lecModal [data-snddel]'); await page.waitForTimeout(400);
    check(await page.evaluate(async id => !(await audMetaGet(id)) && !(await audPieces(id)).length && M.lectures.some(l => l.id === id), id2), 'Delete the sound only (tapped twice) removes the sound and keeps the lecture');
    // Cut off while recording: the sound is kept and the lecture comes back the next time.
    await page.click('#lecClose');
    await page.click('[data-clsbox="c1"] [data-lecrec]'); await page.waitForFunction(() => REC && REC.mr && REC.mr.state === 'recording', null, { timeout: 10000 });
    await page.waitForTimeout(1500); await page.evaluate(() => REC.mr.requestData()); await page.waitForFunction(() => REC.am && REC.am.bytes > 0, null, { timeout: 10000 });
    const id3 = await page.evaluate(() => REC.lec.id);
    await page.close({ runBeforeUnload: false });
    const p2 = await ctx.newPage(); p2.on('pageerror', e => problems.push('sound reopened: page error: ' + (e.stack || e.message)));
    await p2.addInitScript(() => localStorage.setItem('sb_rechb', '1'));
    await p2.goto(base, { waitUntil: 'load' });
    // wait for the whole finish, not just the list: the sound's "still recording" mark is cleared a moment after the lecture shows as finished
    await until(p2, async id => { const l = M.lectures.find(x => x.id === id), a = await audMetaGet(id); return !!l && !l.live && !!a && !a.rec; }, id3, 10000).catch(() => {});
    check(await p2.evaluate(async id => { const l = M.lectures.find(x => x.id === id), a = await audMetaGet(id); return !!l && !l.live && l.needWords && !!a && a.bytes > 0 && !a.rec; }, id3), 'a recording cut off with no words yet keeps its sound and comes back the next time');
    await p2.evaluate(id => { mRemove('lectures', id); lecForget(id); }, id3); await p2.waitForTimeout(300);
    check(await p2.evaluate(async id => !(await audMetaGet(id)) && !(await audPieces(id)).length, id3), 'deleting a lecture deletes its sound too');
    await p2.close(); await ctx.close();
  } finally { await b2.close(); }
}

// The full Chromium (new headless), not the bare headless shell: the folder part needs the browser's real file-permission code.
const browser = await launch();
browser.on('disconnected', () => console.log('   (the browser closed)'));
try {
  // First open (Eric 2026-12-17, every copy): Terms › What's new › Where to start; Health Monitor on the top row; My top bar.
  { const f = await device(browser, 'first'); await f.evaluate(() => ['sb_terms', 'sb_lawSeen', 'sb_wtsSeen'].forEach(k => localStorage.removeItem(k))); await f.reload({ waitUntil: 'load' }); await f.waitForTimeout(400);   // device() agrees for the other tests; start fresh
    const vis = id => f.evaluate(i => !document.getElementById(i).classList.contains('hidden'), id);
    check(await vis('termsModal') && !(await vis('newsModal')) && !(await vis('wtsModal')), 'first open: the terms come first, alone');
    for (const id of ['termsModal', 'newsModal', 'wtsModal']) check(await f.evaluate(i => /About This App/.test(document.querySelector('#' + i + ' .about-hint')?.textContent || ''), id), id + ' says everything is in About This App');
    await f.check('#termsTick'); await f.click('#termsGo');
    check(await vis('newsModal') && !(await vis('wtsModal')), "then What's new");
    check(await f.evaluate(() => document.querySelectorAll('#appNewsBody .card').length) <= 3, "What's new shows at most the newest three app notes on the first open");
    await f.click('#newsOk');
    check(await vis('wtsModal') && (await f.$$('#wtsList li')).length >= 7, 'then Where to start, with its steps');
    await f.click('#wtsOk');
    check(await f.isVisible('.hdr-inst'), 'Install this app shows in the header while not installed');
    check(await f.evaluate(() => !document.querySelector('.hmcard') || !!document.querySelector('#hmPick .hmcard')), 'the Health Monitor box is no longer on Today');
    const tabs = await f.$$eval('.tabs button', bs => bs.map(b => b.textContent.trim()));
    check(tabs.includes('❤️ Health Monitor'), 'Health Monitor is on the top row');
    await f.click('.tabs [data-tab="health"]');
    check(await vis('hmPick') && (await f.$$('#hmPick [data-hm]')).length >= 3, 'the heart asks whose Health Monitor (Paulina, Noah, Jacen)');
    const [pop] = await Promise.all([f.waitForEvent('popup'), f.click('#hmPick [data-hm="paulina"]')]);
    check(/health\/\?who=paulina/.test(pop.url()) && !(await vis('hmPick')), "a computer opens Paulina's in a fresh window"); await pop.close();
    await f.click('#appMenuBtn'); check(await vis('appMenu') && (await f.$$('#appMenu [data-am]')).length >= 7, 'the ▾ menu on the name opens');
    await f.click('#appMenu [data-am="cards"]'); check(!(await vis('appMenu')) && await f.evaluate(() => !document.getElementById('tab-cards').hidden), 'a menu item goes to its part');
    await f.click('#aboutBtn'); await f.click('#abWts');
    check(await vis('wtsModal'), 'About This App › Where to start opens it again'); await f.click('#wtsOk');
    // Name row (Eric 2026-12-17, every copy): ◀ ▶, the name, the extra-name list, then a separate ▾
    const order = await f.evaluate(() => [...document.querySelector('.title-row').children].map(e => e.matches('.navarrows') ? 'arrows' : e.matches('h1') ? 'name' : e.id === 'hdrBuddy' ? 'nick' : e.matches('.app-menu-wrap') ? 'menu' : '').filter(Boolean).join());
    check(order === 'arrows,name,nick,menu', 'name row: arrows, name, extra-name list, then ▾ (' + order + ')');
    await f.evaluate(() => showTab('plan')); await f.click('[data-nav="back"]'); check(await f.evaluate(() => current) === 'cards', '◀ goes back to the last screen');
    await f.click('[data-nav="fwd"]'); check(await f.evaluate(() => current) === 'plan', '▶ goes forward again');
    // 📝 Schoolwork task fly-out, Essay writing ▸ docs, ✍️ Write it here
    await f.click('#appMenuBtn'); await f.click('#swBtn'); check(await vis('swFly') && await vis('appMenu'), 'menu: Schoolwork task opens its fly-out');
    await f.click('#swBtn'); check(!(await vis('swFly')) && await vis('appMenu'), 'menu: clicking Schoolwork task again closes only the fly-out');
    await f.click('#swBtn'); await f.click('#swDocBtn'); check(await f.isVisible('#swDocs [data-swdoc=""]'), 'menu: Essay writing ▸ shows + New essay');
    await f.click('#swDocs [data-swdoc=""]'); await f.waitForTimeout(150); check(await vis('esModal') && !(await vis('appMenu')), 'menu: + New essay starts one (School or Work first)');
    await f.click('#esBody [data-eskind="work"]'); await f.fill('#esTitle', 'Pad test'); await f.click('#esBody [data-essave]'); await f.waitForTimeout(150);
    check(await f.isVisible('#esPad') && await f.getAttribute('#esPad', 'spellcheck') === 'true', 'writing: a fresh page to write on, spell check on');
    await f.fill('#esPad', 'The cat sat on the mat. It was a nice day.\n\nSecond part.'); await f.waitForTimeout(900);
    check(/13 words/.test(await f.textContent('#esStats')) && /grade/.test(await f.textContent('#esStats')), 'writing: word count and reading level show');
    check(await f.evaluate(() => /Second part/.test((M.essays.find(e => e.title === 'Pad test') || {}).draft || '')), 'writing: what you type is saved by itself');
    await f.click('#esBody [data-escopyfb]'); check((await f.inputValue('#esDraft')).includes('The cat sat'), "writing: Copy it for my AI's feedback brings the draft along");
    await f.click('#esClose');
    await f.click('#appMenuBtn'); await f.click('#swBtn'); await f.click('#swDocBtn');
    const pid = await f.evaluate(() => M.essays.find(e => e.title === 'Pad test').id);
    check(await f.isVisible(`#swDocs [data-swdoc="${pid}"]`), 'menu: Essay writing ▸ lists the essays already written'); await f.click(`#swDocs [data-swdoc="${pid}"]`);
    check(await f.isVisible('#esModal') && /Pad test/.test(await f.textContent('#esH')), 'menu: a saved one opens from the fly-out'); await f.click('#esClose');
    await f.evaluate(() => { M.essays = M.essays.filter(e => e.title !== 'Pad test'); mSave(); });
    // top bar: My to-dos from the start, and each class / Health person can get a button
    check((await f.$$eval('.tabs .tb-own', bs => bs.map(b => b.textContent.trim()))).includes('✅ My to-dos'), 'top bar: My to-dos is on the bar from the start');
    const cls = await f.evaluate(() => { M.classes.push(mTouch({id: 'tc1', name: 'Torts', term: ''})); mSave(); return 'course:tc1'; });
    for (const v of [cls, 'hm:noah']) { await f.evaluate(() => tbOpen()); await f.click('#tbBody [data-v="add"]'); await f.click('#tbBody [data-v="app"]'); await f.click('#tbNext');
      check(await f.isVisible(`#tbBody .tb-pick [data-v="${v}"]`), `top bar: "${v}" can be picked`); await f.click(`#tbBody .tb-pick [data-v="${v}"]`); await f.click('#tbNext'); await f.click('#tbNext'); await f.click('#tbNext'); }
    await f.click('.tabs .tb-own:has-text("Torts")'); await f.waitForTimeout(150); check(await f.evaluate(() => current === 'classes'), 'top bar: a class button opens My classes at that class');
    const [hp] = await Promise.all([f.waitForEvent('popup'), f.click('.tabs .tb-own:has-text("Noah")')]); check(/who=noah/.test(hp.url()), "top bar: a person's Health button opens their own window on a computer"); await hp.close();
    await f.evaluate(() => { M.classes = M.classes.filter(c => c.id !== 'tc1'); mSave(); });
    // My top bar: add a web button, then back to standard
    await f.evaluate(() => { showTab('setup'); tbOpen(); });
    await f.click('#tbBody [data-v="add"]'); await f.click('#tbBody [data-v="web"]'); await f.click('#tbNext');
    await f.fill('#tbUrl', 'calbar.ca.gov'); await f.click('#tbNext'); await f.fill('#tbName', 'State Bar'); await f.click('#tbBody [data-i="⭐"]'); await f.click('#tbNext'); await f.click('#tbNext');
    check((await f.$$eval('.tabs .tb-own', bs => bs.map(b => b.textContent.trim()))).includes('⭐ State Bar'), 'My top bar: a new button is added step by step');
    check(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'the page still fits the screen');
    await f.evaluate(() => tbOpen()); await f.click('#tbBody [data-v="reset"]'); await f.click('#tbNext');
    check((await f.$$eval('.tabs .tb-own', bs => bs.map(b => b.textContent.trim()))).join() === '✅ My to-dos', 'My top bar: back to the standard bar (with My to-dos)');
    await f.reload({ waitUntil: 'load' }); await f.waitForTimeout(400);
    check(!(await vis('termsModal')) && !(await vis('newsModal')) && !(await vis('wtsModal')), 'second open: nothing pops up');
    await f.context().close(); }
  // Fun name and ℹ️ About This App (Eric 2026-12-17, same as Greg's/Jacen's 1.7.3): own device, so the rest is untouched.
  { const ab = await device(browser, 'about'); await quiet(ab);
    await ab.selectOption('#hdrBuddy', 'Honeybunny');
    check(/'s, Honeybunny Study Buddy$/.test(await ab.textContent('#appTitle')), 'picking a name at the top changes the title');
    const shown = () => ab.evaluate(() => !document.getElementById('aboutDrop').classList.contains('hidden'));
    let ver = '9.9.9';
    await ab.route('**/version.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: ver }) }));
    await ab.hover('#aboutBtn'); await ab.waitForTimeout(200);
    check(!(await shown()), 'About This App does not open when the mouse just passes over it');
    await ab.click('#aboutBtn'); await ab.waitForFunction(() => !AB.busy);
    check(await shown() && await ab.evaluate(() => { const b = document.getElementById('abUpgrade'); return !b.disabled && getComputedStyle(b).backgroundColor === 'rgb(29, 78, 216)'; }), 'a click opens it, and a newer version makes ⬆ Upgrade App blue');
    ver = await ab.evaluate(() => APP_VERSION); await ab.evaluate(() => abCheck());
    check(await ab.evaluate(() => document.getElementById('abUpgrade').disabled && /newest/.test(document.getElementById('abMsg').textContent)), 'with the newest version it is gray and says so');
    await ab.mouse.click(5, 800); await ab.waitForTimeout(150);
    check(!(await shown()), 'a click anywhere else closes it');
    await ab.click('#aboutBtn'); await ab.keyboard.press('Escape');
    check(!(await shown()), 'Escape closes it');
    await ab.click('#aboutBtn'); await ab.click('#abTerms');
    check(!(await ab.evaluate(() => document.getElementById('termsModal').classList.contains('hidden'))), 'Terms opens from About This App');
    await quiet(ab); await ab.click('#aboutBtn'); await ab.click('#abNews');
    check(!(await ab.evaluate(() => document.getElementById('newsModal').classList.contains('hidden'))), "What's new opens from About This App");
    await quiet(ab); ver = '9.9.9'; await ab.evaluate(() => abCheck()); await ab.click('#aboutBtn');
    await Promise.all([ab.waitForEvent('load', { timeout: 20000 }), ab.click('#abUpgrade')]);
    await ab.waitForFunction(() => typeof abInit === 'function'); await ab.waitForTimeout(800);
    check(/Honeybunny/.test(await ab.textContent('#appTitle')), 'Upgrade App opens the app again, and the name picked is still there');
    await ab.context().close(); }
  const page = await device(browser, 'laptop'); const ctx = page.context();
  check(await page.isVisible('.tabs [data-tab="classes"]'), 'the My classes tab is there');
  await page.click('.tabs [data-tab="classes"]');
  check(await page.isVisible('#semAdd') && (await page.textContent('#classList')).includes('No classes'), 'My classes opens with + Add my classes or subjects');
  // Add many at once: bar review first, the bar subjects button, a pasted list with bullets and a repeat.
  await page.click('#semAdd');
  const term = await page.$eval('#semTerms [aria-checked="true"]', b => b.dataset.sem);
  check(/^Bar review \(/.test(term) && (await page.$$('#semTerms [data-sem]')).length === 5, 'step 1 offers bar review, the next law school terms and "Something else" (' + term + ')');
  await page.click('#semNext1');
  check((await page.textContent('#semFor')) === term, 'step 2 says what they are for');
  await page.click('#semBar');
  const barN = (await page.inputValue('#semText')).split('\n').length;
  check(barN === 13, 'Fill in the bar exam subjects adds the 13 subjects, no repeats (' + barN + ')');
  await page.fill('#semText', '1. Contracts\n- Evidence\ncontracts\n\nSubjects:');
  await page.click('#semNext2');
  check((await page.textContent('#semQ3')) === 'Add these 2 to ' + term + '?', 'a pasted list is cleaned up: 2 subjects, no repeat, no heading');
  await page.click('#semSave');
  check(await page.evaluate(t => M.classes.filter(c => c.term === t).map(c => c.name).join('|'), term) === 'Contracts|Evidence', 'both were added');
  await page.click('#semAdd'); await page.click('#semNext1'); await page.click('#semSay');
  await page.waitForFunction(() => window.__sr && window.__sr.onresult);
  await page.evaluate(() => { window.__sr._say([['civil procedure.', true]]); window.__sr._end(); });
  check((await page.inputValue('#semText')) === 'Civil procedure', 'a spoken subject goes on its own line');
  await page.fill('#semText', (await page.inputValue('#semText')) + '\nContracts'); await page.click('#semNext2');
  check(/skipped: Contracts/.test(await page.textContent('#semList')), 'one already added is skipped');
  await page.click('#semSave');
  const n = await page.evaluate(() => M.classes.length);
  check(n === 3 && (await page.$$('[data-clsbox] [data-lecrec]')).length === n && (await page.$$('[data-clsbox] [data-leclist]')).length === n, 'every class has Record a lecture and Lectures and notes');
  // Record a lecture
  const con = await page.evaluate(() => M.classes.find(c => c.name === 'Contracts').id);
  await page.click(`[data-clsbox="${con}"] [data-lecrec]`); await page.waitForFunction(() => window.__sr && window.__sr.onresult);
  await page.evaluate(() => window.__sr._say([['a firm offer', false]]));
  check((await page.textContent('#recLive')).includes('a firm offer'), 'words show as they are heard');
  await page.evaluate(() => window.__sr._say([['a firm offer is irrevocable', true]]));
  await page.evaluate(() => window.__sr._say([['a firm offer is irrevocable', true], ['a firm offer is irrevocable for three months', true]], 1));
  await page.evaluate(() => window.__sr._end()); await page.waitForFunction(() => window.__sr && window.__sr.onresult, null, { timeout: 5000 });
  check(true, 'listening starts again by itself after a pause');
  await page.evaluate(() => window.__sr._say([['mailbox rule next', true]]));
  const lec = await page.evaluate(() => M.lectures[M.lectures.length - 1].id), want = 'a firm offer is irrevocable for three months\n\nmailbox rule next';
  await until(page, async ([id, w]) => ((await lecGet(id)) || {}).text === w, [lec, want], 5000).catch(() => {});
  check((await page.evaluate(async id => (await lecGet(id)).text, lec)) === want, 'every sentence is saved while recording, never twice');
  await page.click('#recStop'); await page.waitForSelector('#lecModal:not(.hidden) .lec-text');
  check((await page.textContent('#lecModal .lec-text')) === want, 'Stop and save shows the saved lecture');
  check(await page.evaluate(([id, c]) => { const l = M.lectures.find(x => x.id === id); return !l.live && l.words === 11 && l.cls === c; }, [lec, con]), 'the lecture is saved under its class with its word count');
  await page.click('#lecClose');
  // Flashcards from her own AI
  await page.click(`[data-clsbox="${con}"] [data-fcmake]`);
  check((await page.$$('#fcFrom [data-fc]')).length === 3, 'Make flashcards offers starter cards, the lecture, my own notes');
  await page.click('#fcFrom [data-fc="starter"]'); await page.click('#fcNext1'); await page.fill('#fcInfo', 'UCC Article 2 and common law contracts'); await page.click('#fcNext2');
  const p1 = await page.inputValue('#fcPrompt');
  check(p1.includes('Class or subject: Contracts') && p1.includes('About it: UCC Article 2') && p1.includes('question | answer') && p1.includes('do not make up cases'), 'the starter request names the subject and asks for real rules only');
  await page.click('#fcNext3'); await page.fill('#fcAnswer', 'Cards:\n| Question | Answer |\n|---|---|\n| What is a firm offer? | A merchant\'s signed written promise to hold an offer open |\n1. What is the mailbox rule? | Acceptance is effective on dispatch\nWhat is a firm offer? | dup\nNotes:\n- Firm offers max 3 months');
  await page.dispatchEvent('#fcAnswer', 'input');
  check(/^2 new cards · 1 note/.test(await page.textContent('#fcPreview')), 'the pasted answer is read: 2 cards, the repeat dropped, 1 note');
  await page.click('#fcSave');
  check(await page.evaluate(c => M.cards.filter(x => x.cls === c && x.from === 'starter').length === 2 && /3 months/.test(M.classes.find(x => x.id === c).notes), con), 'starter cards and notes are saved on the class');
  await page.click(`[data-clsbox="${con}"] [data-fcmake]`);
  check(await page.$eval('#fcFrom [aria-checked="true"]', b => b.dataset.fc.startsWith('lecture:')), 'next time, the newest lecture without cards is picked first');
  await page.click('#fcNext1'); await page.waitForSelector('#fcStep3:not(.hidden)');
  const p2 = await page.inputValue('#fcPrompt');
  check(p2.includes('three months') && p2.includes('Do not repeat') && p2.includes('- What is a firm offer?'), 'the lecture request holds the lecture words and the cards she already has');
  await page.click('#fcNext3'); await page.fill('#fcAnswer', 'What is the mailbox rule? | again\nHow long can a firm offer last? | Up to 3 months'); await page.dispatchEvent('#fcAnswer', 'input');
  check(/^1 new card · 1 you already had was skipped/.test(await page.textContent('#fcPreview')), 'a card she already has is skipped');
  await page.click('#fcSave');
  check(await page.evaluate(c => M.lectures.find(l => l.cls === c).cards === true, con), 'the lecture is marked "cards made"');
  await page.click(`[data-clsbox="${con}"] [data-fcgo]`);
  check((await page.$$('#fcParts [data-fcpart]')).length === 2, 'Practice asks which parts to cover');
  await page.uncheck('#fcParts [data-fcpart="starter"]'); await page.click('#fcGo');
  check((await page.textContent('#mcFace')) === 'How long can a firm offer last?' && /1 left/.test(await page.textContent('#mcLeft')), 'only the ticked part is practiced');
  await page.click('#mcFlip'); await page.click('#mcGot');
  check(await page.evaluate(() => M.cards.find(c => c.front.startsWith('How long')).box === 2) && /All done/.test(await page.textContent('#mcFace')), 'Got it moves the card up a box');
  await page.click('#mcPracticeX');
  // Writing helper: School asks first, tutors only; Work drafts with a privacy reminder.
  await page.click('.tabs [data-tab="essays"]'); await page.click('#wrNew');
  check((await page.$$('#esBody [data-eskind]')).length === 2 && /tutor/.test(await page.textContent('#esBody')) && /assistant/.test(await page.textContent('#esBody')), 'the Writing helper asks School or Work first');
  await page.click('#esBody [data-eskind="essay"]'); await page.click(`#esBody [data-escls="${con}"]`);
  await page.fill('#esTitle', 'Bakery ovens'); await page.fill('#esAsk', 'Discuss the rights of Rosa and Valley.'); await page.click('#esBody [data-essave]');
  check(await page.isVisible('#esPad'), 'a new essay opens on a fresh page to write on'); await page.click('#esBody [data-esback]');
  await page.click('#esBody [data-esplan]');
  const ep = await page.inputValue('#esPrompt');
  check(ep.includes('Do NOT write my essay') && ep.includes('DIFFERENT, made-up fact pattern') && ep.includes('IRAC') && ep.includes('Firm offers max 3 months'), 'school: tutor only, a model on a different made-up fact pattern, IRAC, her class notes');
  await page.fill('#esAnswer', 'Issues: firm offer, modification'); await page.click('#esBody [data-essave]');
  const docx = await page.evaluate(async () => { const e = M.essays[0]; let got = null; window.download = async (b, n) => { got = { n, u: Array.from(new Uint8Array(await b.arrayBuffer())) }; }; await esEditor(e.id); await new Promise(r => setTimeout(r, 50)); return got; });
  check(docx && docx.n === 'Bakery ovens.docx' && docx.u[0] === 0x50, 'Open in my editor makes a Word file');
  const back = await page.evaluate(async u => docxText(new Uint8Array(u).buffer), docx.u);
  check(back.includes('Bakery ovens') && back.includes('Discuss the rights') && back.includes('firm offer, modification'), 'the Word file holds the title, question and plan (and can be read back)');
  await page.evaluate(() => esOpen(M.essays[0].id)); await page.click('#esBody [data-esfb]');
  await page.setInputFiles('#esFile', { name: 'draft.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(docx.u) });
  await page.waitForFunction(() => document.getElementById('esDraft').value.includes('My essay'), null, { timeout: 5000 }).catch(() => {});
  await page.click('#esBody [data-esnext]');
  check((await page.inputValue('#esPrompt')).includes('Do NOT rewrite my essay'), 'school feedback: feedback only, no rewriting');
  await page.fill('#esAnswer', 'Good. Add the UCC rule.'); await page.click('#esBody [data-essave]'); await page.click('#esClose');
  await page.click('#wrNew'); await page.click('#esBody [data-eskind="work"]');
  check(/leave out real names/i.test(await page.textContent('#esBody')), 'work: a reminder to leave out names and private details');
  await page.fill('#esTitle', 'Memo: security deposit'); await page.fill('#esAsk', 'Client A: landlord kept the deposit.'); await page.click('#esBody [data-essave]'); await page.click('#esBody [data-esback]'); await page.click('#esBody [data-esplan]');
  const wp = await page.inputValue('#esPrompt');
  check(wp.includes('a document for my work') && wp.includes('A first draft I can review') && wp.includes('[CHECK]') && /Do not make up facts, cases or citations/.test(wp) && !wp.includes('Do NOT write'), 'work: the AI drafts it for review, marks [CHECK], no made-up citations');
  await page.click('#esClose');
  check((await page.textContent('#wrList')).includes('Memo: security deposit') && (await page.textContent('#wrList')).includes('Bakery ovens'), 'Essays › Writing helper lists both');
  // Folders on the computer
  await page.click('.tabs [data-tab="classes"]');
  check(await page.isVisible('#mcFolder [data-fpick]'), 'on a computer the folder button shows');
  await folderInMemory(page);
  await page.click('#mcFolder [data-fpick]');
  await page.waitForFunction(() => folderState === 'on' && !folderBusy, null, { timeout: 8000 });
  const tree = async () => page.evaluate(async () => { const out = []; const walk = async (d, p) => { for await (const [n, h] of d.entries()) { if (h.kind === 'directory') await walk(h, p + n + '/'); else out.push(p + n); } };
    await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('Study Buddy'), ''); return out.sort(); });
  const t1 = await tree(), cdir = 'Contracts (' + term + ')/';
  check(t1.includes(cdir + 'Flashcards.txt') && t1.includes(cdir + 'Notes.txt') && t1.includes(cdir + 'Writing/Bakery ovens.docx') && t1.some(f => f.startsWith(cdir + 'Lectures/') && f.endsWith('.txt')) && t1.includes('Work writing/Memo security deposit.docx'), 'each class gets its own folder with lectures, flashcards, notes and writing (' + t1.length + ' files)');
  await page.evaluate(() => { const c = M.cards[0]; mRemove('cards', c.id); folderSoon(); }); await page.waitForTimeout(3600); await page.waitForFunction(() => !folderBusy);
  const fc = await page.evaluate(async d => { const r = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Study Buddy')).getDirectoryHandle(d); return (await (await r.getFileHandle('Flashcards.txt')).getFile()).text(); }, cdir.slice(0, -1));
  check(fc.split('\n').filter(Boolean).length === 2, 'a change in the app reaches the folder by itself');
  // Cut off: the app closes while recording; the next time it opens, everything heard is saved.
  const ev = await page.evaluate(() => M.classes.find(c => c.name === 'Evidence').id);
  await page.click(`[data-clsbox="${ev}"] [data-lecrec]`); await page.waitForFunction(() => window.__sr && window.__sr.onresult);
  await page.evaluate(() => window.__sr._say([['words before the crash', true]]));
  await until(page, async () => { const l = M.lectures.find(x => x.live); return l && ((await lecGet(l.id)) || {}).text === 'words before the crash'; }, undefined, 5000);
  await page.close({ runBeforeUnload: false });
  const again = await ctx.newPage(); again.on('pageerror', e => problems.push('reopened: page error: ' + (e.stack || e.message)));
  await again.addInitScript(() => localStorage.setItem('sb_rechb', '1')); await again.goto(base, { waitUntil: 'load' }); await quiet(again);
  await again.waitForFunction(() => M.lectures.length === 2 && M.lectures.every(l => !l.live), null, { timeout: 10000 }).catch(() => {});
  check(await again.evaluate(async c => { const l = M.lectures.find(x => x.cls === c); return !!l && ((await lecGet(l.id)) || {}).text === 'words before the crash'; }, ev), 'a recording cut off by a closed app is saved the next time it opens');
  // Back up and restore keep the lectures' words.
  const file = await again.evaluate(async () => { let out = null; window.download = async b => { out = await b.text(); }; await backup(); await new Promise(r => setTimeout(r, 50)); return out; });
  check(Object.keys(JSON.parse(file).lectures || {}).length === 2 && JSON.parse(file).keys.sb_mine, 'the backup file holds the classes and both lectures\' words');
  await again.evaluate(async () => { await lecIdb('text', 'readwrite', s => s.clear()); });
  await again.setInputFiles('#restoreFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await again.waitForEvent('load', { timeout: 10000 }).catch(() => {}); await again.waitForFunction(() => typeof lecGet === 'function');
  check(await again.evaluate(async () => (await lecAll()).length === 2), 'restoring the backup brings the words back');
  await quiet(again);
  // Sync: turn it on here, link a phone, everything arrives; a big lecture and big data go through.
  await again.evaluate(() => { showTab('setup'); syncStart(syncMakeCode(), 'on'); });
  await again.waitForFunction(() => /Synced/.test(document.getElementById('syncStatus').textContent), null, { timeout: 15000 });
  const code = await again.evaluate(() => syncCfg().code);
  const phone = await device(browser, 'phone');
  await phone.evaluate(c => syncStart(c, 'linked'), code);
  await phone.waitForFunction(() => M.classes.length === 3 && M.cards.length === 2 && M.essays.length === 2, null, { timeout: 15000 });
  check(true, 'classes, cards and writing reach the linked phone');
  await until(again, async () => { if (!lecCloudBusy) lecCloudRun(); return (await lecAll()).every(r => r.sentTo); }, undefined, 90000, 700).catch(() => {});
  check(await again.evaluate(async () => (await lecAll()).every(r => r.sentTo)), 'the laptop sends its lectures\' words');
  await until(phone, async () => { if (!lecCloudBusy) { lecTried = {}; lecCloudRun(); } const all = await lecAll(); return all.length === 2; }, undefined, 90000, 700).catch(() => {});
  check(await phone.evaluate(async () => (await lecAll()).length === 2), 'the lectures\' words reach the phone');
  const big = 'word '.repeat(90000);   // ~450,000 characters: more than one lecture part
  await again.evaluate(async t => { const c = M.classes[0], id = mUid(); await lecPut({ id, text: t, savedAt: now(), live: false }); M.lectures.push(mTouch({ id, cls: c.id, title: 'Long lecture', start: now(), min: 180, words: 90000, live: false })); mSave(); await syncRun('devices'); lecCloudSoon(10); }, big);
  await until(phone, async () => { await syncRun('devices'); if (!lecCloudBusy) { lecTried = {}; lecCloudRun(); } const l = M.lectures.find(x => x.title === 'Long lecture'); return l && ((await lecGet(l.id)) || {}).text && (await lecGet(l.id)).text.length === 450000; }, undefined, 30000, 1500).catch(() => {});
  check(await phone.evaluate(async () => { const l = M.lectures.find(x => x.title === 'Long lecture'); return !!l && (((await lecGet(l.id)) || {}).text || '').length === 450000; }), 'a 3-hour lecture (450,000 characters) reaches the phone in parts');
  // Main data past one record: 1.2 million characters of notes are split over parts and come back whole.
  await again.evaluate(async () => { const c = M.classes[0]; c.notes = 'n'.repeat(1200000); mTouch(c); mSave(); await syncRun('devices'); });
  check(await again.evaluate(() => /Synced/.test(document.getElementById('syncStatus').textContent)), 'sync still works with more than 1 MB of data (it used to stop for good)');
  await phone.evaluate(() => syncRun('devices')); await phone.waitForFunction(() => (M.classes.find(c => (c.notes || '').length === 1200000)), null, { timeout: 15000 }).catch(() => {});
  check(await phone.evaluate(() => !!M.classes.find(c => (c.notes || '').length === 1200000)), 'the big data arrives whole on the phone');
  check(maxDoc < 900000, 'no single stored record is over the 900,000-character limit (largest ' + maxDoc + ')');
  // Delete on the phone reaches the laptop
  const lid = await phone.evaluate(() => M.lectures.find(x => x.title === 'Long lecture').id);
  await phone.evaluate(async id => { mRemove('lectures', id); lecForget(id); await syncRun('devices'); }, lid);
  await until(again, async id => { await syncRun('devices'); return !M.lectures.some(l => l.id === id) && !(await lecGet(id)); }, lid, 15000, 1000).catch(() => {});
  check(await again.evaluate(async id => !M.lectures.some(l => l.id === id) && !(await lecGet(id)), lid), 'deleting a lecture on the phone removes it and its words on the laptop');
  // Erase everything removes the lectures' words too
  await again.evaluate(() => { showTab('setup'); }); await again.click('#resetBtn'); await again.click('#resetBtn');
  await again.waitForEvent('load', { timeout: 10000 }).catch(() => {}); await again.waitForFunction(() => typeof lecAll === 'function');
  check(await again.evaluate(async () => !M.classes.length && (await lecAll()).length === 0), 'Erase everything removes classes and lecture words');
  await soundTests();
} catch (e) { problems.push('test stopped: ' + (e.stack || e)); }
finally { await browser.close(); server.close(); }
if (problems.length) { console.log('\n' + problems.join('\n')); process.exit(1); }
console.log('\nAll study page checks passed.');

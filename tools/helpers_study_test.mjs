// Test of the spoken helpers in Paulina's study app, with a pretend voice, a pretend microphone, a set clock and made-up data.
// Usage: node tools/helpers_study_test.mjs     SHOTS=<folder> takes pictures
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import { createRequire } from 'node:module'; import { extname, join, normalize, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(process.argv[2] || '.'), q = process.argv[3] || '', types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (rq, a) => { const p = decodeURIComponent(new URL(rq.url, 'http://x').pathname), f = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p)); if (!f.startsWith(root) || !existsSync(f)) return void a.writeHead(404).end(); a.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' }).end(await readFile(f)); }).listen(0);
const base = 'http://127.0.0.1:' + server.address().port + '/' + q, bad = [], check = (ok, what) => { console.log((ok ? '  ok  ' : '  NO  ') + what); if (!ok) bad.push(what); };
const browser = await chromium.launch(), shots = process.env.SHOTS;
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: shots ? 2 : 1 });
  await ctx.addInitScript(() => {
    window.SAID = []; const ss = { cancel() {}, getVoices: () => [{ name: 'Test voice', voiceURI: 'test', lang: 'en-US', localService: true, default: true }], addEventListener() {}, speak(u) { SAID.push(u.text); setTimeout(() => u.onend && u.onend({}), 50); } };
    Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    window.HEAR = []; window.MICS = 0; window.SpeechRecognition = window.webkitSpeechRecognition = function () { this.start = () => { MICS++; const w = HEAR.shift(); this.t = w && setTimeout(() => this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: w }], { isFinal: true })] }), 100); }; this.stop = this.abort = () => { clearTimeout(this.t); if (this.on !== 0) { this.on = 0; MICS--; setTimeout(() => this.onend && this.onend(), 5); } }; }; });
  const page = await ctx.newPage(); page.on('pageerror', e => bad.push('page error: ' + e.message)); await page.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
  await page.clock.install({ time: new Date('2027-01-10T08:00:00') }); await page.goto(base); await page.clock.runFor(3000);
  page.setDefaultTimeout(5000); const skip = async ms => { await page.clock.fastForward(ms); await page.clock.runFor(1500); };
  const run = (f, a) => page.evaluate(f, a), said = () => run(() => SAID.splice(0)), shot = async n => { if (shots) await page.screenshot({ path: join(shots, n + '.png') }); };
  const hide = () => run(() => document.querySelectorAll('.modal,#termsModal,#newsModal,#wtsModal,#instPage').forEach(x => x.classList.add('hidden')));
  await hide(); await said(); await skip(7200000); check(!(await said()).length && !(await page.locator('.bh-note').count()), 'nothing is said or shown while everything is off');
  await run(() => ls.set('sb_speech', JSON.stringify({ on: true }))); await run(() => { M.classes.push(mTouch({ id: 'c1', name: 'Torts', topics: [] })); M.cards.push(mTouch({ id: 'k1', cls: 'c1', deck: 'Torts', front: 'What is battery?', back: 'A harmful or offensive touching', box: 1, next: null })); M.dues.push(mTouch({ id: 'd1', cls: 'c1', what: 'Outline', date: '2027-01-11', done: false })); mSave(); swGo('quiz'); }); await page.clock.runFor(400);
  const opts = await page.$$eval('#bhQuiz [data-b=from] option', o => o.map(x => x.textContent)); check(opts.some(x => /Bar: Contracts/.test(x)) && opts.some(x => /Torts/.test(x)), 'the bar flashcards and own cards can both be picked');
  await page.selectOption('#bhQuiz [data-b=from]', 'cards:Bar: Contracts'); await page.click('#bhQuiz [data-b=go]'); await page.clock.runFor(300); { const l = await said(), shown = await page.innerText('#bhQuiz [data-b=q]'); check(l.length === 1 && shown.length > 5, 'a bar card is asked out loud'); } await shot('paulina-quiz'); await page.click('#bhQuiz [data-b=stop]');
  await page.selectOption('#bhQuiz [data-b=from]', 'cards:Torts'); await page.click('#bhQuiz [data-b=go]'); await page.click('#bhQuiz [data-b=show]'); await page.click('#bhQuiz [data-b=yes]'); check(await run(() => M.cards[0].box === 2), 'knowing it moves the own card on');
  await page.check('#bhBreaks [data-b=on]'); await run(() => { crsTStart('c1', 't1'); crsRender(); }); await page.clock.runFor(1500); await said(); await skip(25 * 60000); check((await said()).includes('Time for a 5 minute break.') && await run(() => !crsTGet() && M.sessions.length === 1), 'the break is announced and the time is saved'); await skip(302000); check((await said()).join().includes('Break is over'), 'the end of the break is announced');
  await page.check('#bhDue [data-b=on]'); await skip(31000); check((await said()).includes('Outline is due tomorrow.'), 'the deadline reminder is said'); await shot('paulina-due');
  await page.setViewportSize({ width: 360, height: 740 }); await page.clock.runFor(300); check(await run(() => document.documentElement.scrollWidth <= innerWidth), 'it fits a phone');
} catch (e) { bad.push('stopped: ' + (e.stack || e)); } finally { await browser.close(); server.close(); }
if (bad.length) { console.error('\nPROBLEMS:\n- ' + bad.join('\n- ')); process.exit(1); } console.log('\nSpoken helpers test passed.');

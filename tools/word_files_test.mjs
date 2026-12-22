// Test for "essays open in the person's own writing program and are read back" (tools/word_files, 1.12.0): a private test
// folder stands in for the folder on the computer, and "saving in Word" is done by rewriting the file's words.
// Usage:  node tools/word_files_test.mjs [folder]     (site, site-jacen, site-standard, or Paulina's repository root)
// SHOTS=<folder> also takes pictures. SOFFICE=1 also sends a file through LibreOffice (when it is installed).
import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(process.argv[2] || 'site'), types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (q, a) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
  if (!f.startsWith(root) || !existsSync(f)) return void a.writeHead(404).end(); a.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' }).end(await readFile(f)); }).listen(0);
const base = 'http://127.0.0.1:' + server.address().port + '/', problems = [];
const check = (ok, what) => { if (ok) console.log('  ok  ' + what); else { problems.push(what); console.log('  NO  ' + what); } };
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' }).catch(() => chromium.launch());
const helpers = () => {
  window.P = document.title.includes('Paulina') || typeof M !== 'undefined';
  window.L = () => P ? M : S;
  window.ESS = id => L().essays.find(x => x.id === id);
  window.putFolder = async name => { const h = await (await navigator.storage.getDirectory()).getDirectoryHandle(name, { create: true }); window.__fh = h;
    window.showDirectoryPicker = async () => window.__fh; for (const o of [h]) { o.queryPermission = async () => window.__perm || 'granted'; o.requestPermission = async () => { window.__perm = 'granted'; return 'granted'; }; }
    if (P) { window.folderHandle = async () => (await folderMisc('folder')) ? window.__fh : null; const put = folderMiscPut; window.folderMiscPut = r => put(r.id === 'folder' ? { id: 'folder', stamp: r.stamp } : r); } };
  window.link = async () => { await WF.pick(); await idle(); };
  window.idle = async () => { const t = () => P ? folderBusy : MIR.busy; await new Promise(r => setTimeout(r, 60)); for (let i = 0; i < 200 && t(); i++) await new Promise(r => setTimeout(r, 30)); await wfLock(async () => {}); };
  window.run = async () => { clearTimeout(P ? folderT : MIR.t); await (P ? folderRun() : mirRun()); await idle(); };
  window.tree = async () => { const out = []; const walk = async (d, p) => { for await (const [n, h] of d.entries()) h.kind === 'directory' ? await walk(h, p + n + '/') : /\.docx$/i.test(n) && out.push(p + n); }; await walk(window.__fh, ''); return out.sort(); };
  window.at = async path => { let d = window.__fh; const q = path.split('/'), n = q.pop(); for (const x of q) d = await d.getDirectoryHandle(x); return d.getFileHandle(n); };
  window.words = async path => docxText(await (await (await at(path)).getFile()).arrayBuffer());
  window.bytes = async path => Array.from(new Uint8Array(await (await (await at(path)).getFile()).arrayBuffer()));
  window.putBytes = async (path, u) => { let d = window.__fh; const q = path.split('/'), n = q.pop(); for (const x of q) d = await d.getDirectoryHandle(x, { create: true }); const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(new Uint8Array(u)); await w.close(); };
  // "write in Word and save": the same file with its words changed, its mark kept
  window.word = async (path, fn, to) => { await new Promise(r => setTimeout(r, 15)); const buf = await (await (await at(path)).getFile()).arrayBuffer(), mark = await docxEssay(buf), text = fn(await docxText(buf)); await putBytes(to || path, new Uint8Array(await docxMake(text.split('\n').map(l => ['', l]), mark).arrayBuffer())); };
  window.look = async () => { WF_T = 0; await wfLook(); await idle(); };
  window.add = (o) => { const e = Object.assign({ id: 'e' + Math.random().toString(36).slice(2, 8), cls: '', kind: 'essay', title: 'My essay on ovens', ask: 'Write about ovens.', outline: 'Intro\nHeat', feedback: [], made: now() }, o); L().essays.push(e); WF.save(e); return e.id; };
  window.type = (id, t) => { const p = document.getElementById('esPad'); p.value = t; p.dispatchEvent(new Event('input')); };
};
async function open(ctx) { const page = await ctx.newPage(); page.on('pageerror', e => problems.push('page error: ' + (e.stack || e.message))); await page.route(u => !u.href.startsWith(base), r => r.abort());
  await page.goto(base, { waitUntil: 'load' }); await page.waitForTimeout(900); await page.evaluate(() => document.querySelectorAll('.modal,#termsModal,#newsModal,#wtsModal,#instPage').forEach(e => e.classList.add('hidden'))); await page.evaluate(helpers); return page; }
const shot = async (page, n) => { if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, n + '.png') }); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 860 }, acceptDownloads: true, deviceScaleFactor: process.env.SHOTS ? 2 : 1, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' }), page = await open(ctx), ev = (f, a) => page.evaluate(f, a);
  await ev(() => putFolder('Study Buddy'));
  await ev(() => { const c = { id: 'c1', name: 'English', term: 'Spring 2027', topics: [], open: false, at: now() }; L().classes.push(c); });
  const id = await ev(() => add({ cls: 'c1', title: 'Bread ovens' })), P1 = 'English (Spring 2027)/Writing/Bread ovens.docx';
  // Which program: asked the first time, remembered, can be changed
  await ev(i => esWrite(i), id); await ev(i => type(i, 'First words typed here.\n\nSecond paragraph.'), id); await page.waitForTimeout(900);
  await page.click('#esBody [data-esword]'); check((await page.$$('#esBody [data-wfprog]')).length === 5, 'the first time it asks which program to write in (5 choices)'); await shot(page, '1-pick-program');
  await page.click('#esBody [data-wfprog="word"]'); await page.waitForSelector('#esBody [data-wfpick]', { timeout: 4000 }).catch(() => {}); check(await page.isVisible('#esBody [data-wfpick]'), 'then it asks one time for a folder'); await shot(page, '2-pick-folder');
  await page.click('#esBody [data-wfpick]'); await page.waitForSelector('#esBody [data-wfnow]'); await ev(() => idle()); await shot(page, '3-file-ready');
  check((await ev(() => tree())).join() === P1, 'one file, in the course\'s Writing folder: ' + (await ev(() => tree())).join());
  const w1 = await ev(p => words(p), P1); check(['Bread ovens', 'Write about ovens.', 'Heat', 'First words typed here.', 'Second paragraph.'].every(x => w1.includes(x)), 'the file has the title, assignment, plan AND the words typed in the app');
  await ev(i => esEditor(i), id); await ev(() => run()); check((await ev(() => tree())).length === 1, 'opening it again uses the same file, no second one');
  // Typed more here while nobody touched the file: the file is brought up to date
  await ev(i => esWrite(i), id); await ev(i => type(i, 'First words typed here.\n\nSecond paragraph, longer.'), id); await page.waitForTimeout(900); await ev(() => run());
  check(!(await ev(p => words(p), P1)).includes('Second paragraph, longer.'), 'a file opened from here may still be open in Word (OneDrive gives no sign of it): it is not touched by itself');
  await ev(i => esEditor(i), id); check((await ev(p => words(p), P1)).includes('Second paragraph, longer.'), 'more words typed here go into the untouched file when it is opened again'); await ev(i => esWrite(i), id);
  // Saved in Word: read back
  await ev(p => word(p, t => t.replace('Second paragraph, longer.', 'Written in Word, with “quotes” & <signs>.\n\nA third paragraph.')), P1); const saved = await ev(p => bytes(p), P1); await ev(() => look());
  const d1 = await ev(i => ESS(i).draft, id); check(/^First words typed here\.\n\nWritten in Word, with “quotes” & <signs>\.\n\nA third paragraph\.$/.test(d1), 'what was saved in Word is read back, only the essay itself: ' + JSON.stringify(d1.slice(0, 60)));
  check(await page.inputValue('#esPad') === d1, 'the page on the screen shows it at once'); await shot(page, '4-read-back');
  check(/✅ Saved in Word/.test(await ev(() => document.getElementById('wrList').textContent)) && /Bread ovens/.test(await ev(() => document.getElementById('wrList').textContent)), 'the list of essays shows it with when it was saved');
  await ev(i => esOpen(i), id); await page.waitForSelector('#wfBar [data-wfsaved]'); check(await ev(() => document.querySelector('[data-wfbig]').getAnimations().length) === 1, '✓ SAVED flashes when the save just came in'); check(/✓ SAVEDin Word .*\d words?\. Study Buddy has read what you saved/.test(await ev(() => document.querySelector('#wfBar [data-wfsaved]').textContent)), 'the essay says clearly that it was saved in Word and read'); await shot(page, '13-saved'); await ev(i => esWrite(i), id); await page.waitForSelector('#esPad');
  // THE RULE: a file saved in Word is never written over
  await ev(i => type(i, 'Something new typed in the app only.'), id); await page.waitForTimeout(900); await ev(() => run()); await ev(i => { const e = ESS(i); e.outline = 'A whole new plan'; e.title = 'New title'; e.feedback = [{ at: now(), text: 'Good' }]; WF.save(e); }, id); await ev(() => run()); await ev(() => look());
  check(JSON.stringify(await ev(p => bytes(p), P1)) === JSON.stringify(saved), 'typing, a new plan, a new title and feedback never change a file saved in Word');
  await ev(i => esEditor(i), id); await page.waitForSelector('#esBody [data-wfnow]'); check(await page.isVisible('#esBody [data-wffresh]'), 'it says the page has newer words and offers a new file'); await shot(page, '5-newer-here');
  await page.click('#esBody [data-wffresh]'); await page.waitForFunction(() => !document.querySelector('#esBody [data-wffresh]') && document.querySelector('#esBody [data-wfnow]')); await ev(() => idle());
  const t2 = await ev(() => tree()); check(t2.length === 2 && JSON.stringify(await ev(p => bytes(p), P1)) === JSON.stringify(saved) && (await ev(p => words(p), 'English (Spring 2027)/Writing/New title.docx')).includes('Something new typed'), 'the new file is made beside the old one, which stays as it was');
  await ev(() => look()); check(await ev(i => ESS(i).draft, id) === 'Something new typed in the app only.', 'and the old file is not read in over the new words');
  // Both changed: both kept, the person picks
  const P2 = 'English (Spring 2027)/Writing/New title.docx'; await ev(i => esWrite(i), id); await ev(p => word(p, t => t.replace('Something new typed in the app only.', 'From Word side.')), P2); await ev(i => type(i, 'From the app side.'), id); await ev(() => look());
  check(await ev(i => ESS(i).draft === 'From the app side.' && ESS(i).fromWord.text === 'From Word side.', id) && await page.isVisible('#wfBar [data-wfuse="word"]'), 'both changed: nothing replaced, it asks which one to show'); await shot(page, '6-both-changed');
  await page.click('#wfBar [data-wfuse="word"]'); check(await ev(i => ESS(i).draft === 'From Word side.' && ESS(i).old.some(o => o.text === 'From the app side.'), id) && await page.inputValue('#esPad') === 'From Word side.', 'the one not picked is kept under Earlier words');
  // Half-saved, empty, open in Word, thrown away, renamed, Save As
  const good = await ev(p => bytes(p), P2); await ev(([p, u]) => putBytes(p, u.slice(0, 300)), [P2, good]); await ev(() => look()); check(await ev(i => ESS(i).draft, id) === 'From Word side.', 'a half-saved file is left alone'); await ev(([p, u]) => putBytes(p, u), [P2, good]); await ev(() => look());
  await ev(p => word(p, () => ''), P2); await ev(() => look()); check(await ev(i => ESS(i).draft, id) === 'From Word side.', 'an emptied file never empties the essay here');
  await ev(p => word(p, () => 'Cleaned up to hand in.\nNo headings left.'), P2); await ev(() => look()); check(await ev(i => ESS(i).draft, id) === 'Cleaned up to hand in.\nNo headings left.', 'without the headings, the whole file is the essay');
  await page.waitForTimeout(20); await ev(p => word(p, () => 'Saved under another name.', 'English (Spring 2027)/Writing/Final version.docx'), P2); await ev(() => look()); check(await ev(i => ESS(i).draft === 'Saved under another name.' && ESS(i).word.file === 'Final version.docx', id), 'Save As under another name in the same folder is followed');
  await ev(async () => { const d = await (await window.__fh.getDirectoryHandle('English (Spring 2027)')).getDirectoryHandle('Writing'); await d.removeEntry('Final version.docx'); await d.removeEntry('New title.docx'); }); await ev(() => run()); await ev(() => look());
  check((await ev(() => tree())).join() === P1 && await ev(i => ESS(i).draft, id) !== '', 'a file thrown away is not made again by itself, and the essay stays');
  const id2 = await ev(() => add({ cls: 'c1', title: 'Second', draft: 'abc' })); await ev(() => run()); const P3 = 'English (Spring 2027)/Writing/Second.docx', b3 = await ev(p => bytes(p), P3);
  await ev(p => putBytes(p, [1]), 'English (Spring 2027)/Writing/~$cond.docx'); await ev(i => { ESS(i).draft = 'abc def'; WF.save(ESS(i)); }, id2); await ev(() => run()); check(JSON.stringify(await ev(p => bytes(p), P3)) === JSON.stringify(b3), 'a file that is open in Word is not touched');
  await ev(async () => (await (await window.__fh.getDirectoryHandle('English (Spring 2027)')).getDirectoryHandle('Writing')).removeEntry('~$cond.docx')); await ev(() => run()); check((await ev(p => words(p), P3)).includes('abc def'), 'and is brought up to date once it is closed');
  await ev(i => { ESS(i).title = 'Second renamed'; WF.save(ESS(i)); }, id2); await ev(() => run()); check((await ev(() => tree())).includes(P3.replace('Second', 'Second renamed')) && !(await ev(() => tree())).includes(P3), 'a new title renames an untouched file');
  // A file of the person's own with the same name
  await ev(p => putBytes(p, [9, 9, 9]), 'English (Spring 2027)/Writing/Mine.docx'); await ev(() => add({ cls: 'c1', title: 'Mine' })); await ev(() => run()); check((await ev(() => bytes('English (Spring 2027)/Writing/Mine.docx'))).join() === '9,9,9' && (await ev(() => tree())).includes('English (Spring 2027)/Writing/Mine (2).docx'), "somebody's own file with that name is never written over");
  // Picking the folder again finds the files
  await ev(p => word(p, t => t.replace('abc def', 'abc def in Word')), P3.replace('Second', 'Second renamed')); const n0 = (await ev(() => tree())).length; await ev(async () => { for (const r of await WF.recs()) await WF.recDel(r.id); }); await ev(i => { ESS(i).draft = ''; WF.save(ESS(i)); }, id2); await ev(() => run());
  check(await ev(i => ESS(i).draft, id2) === 'abc def in Word' && (await ev(() => tree())).length === n0, 'after picking the folder again, the same files are found by their mark (no doubles)');
  // A file made by the version before (no mark inside, on the old list)
  const id4 = await ev(() => { const e = { id: 'old1', cls: 'c1', kind: 'essay', title: 'Old one', ask: 'Ask.', outline: '', feedback: [{ at: now(), text: 'Nice\nwork' }], made: now(), at: now() }; L().essays.push(e); return e.id; });
  await ev(async () => { const path = 'English (Spring 2027)/Writing/Old one.docx', u = new Uint8Array(await docxMake([['title', 'Old one'], ['', 'English · Spring 2027'], ['', 'December 3, 2026'], ['h', 'The assignment'], ['h', 'The question'], ['', 'Ask.'], ['h', 'My essay'], ['', 'I wrote this in Word before the update.'], ['h', 'Latest feedback from my AI'], ['', 'Nice'], ['', 'work']]).arrayBuffer()); await putBytes(path, u);
    if (P) { const x = await folderMisc('fidx'); x.files[path] = '1:1'; await folderMiscPut(x); } else await lecIdb('mir', 'readwrite', s => s.put({ path, sig: 'x', size: 1, mt: 1 })); }); await ev(() => run());
  check(/^(The (question|assignment)\s+)?I wrote this in Word before the update\.$/.test(await ev(i => ESS(i).draft, id4)) && (await ev(() => words('English (Spring 2027)/Writing/Old one.docx'))).includes('Latest feedback'), 'an essay written in Word before this update is read in, its file not changed');
  // Deleting an essay: its file goes only when nobody wrote in it
  await ev(([a, b]) => { (P ? mRemove : remove)('essays', a); const e = add({ cls: 'c1', title: 'Never opened' }); window.__n = e; }, [id2]); await ev(() => run()); await ev(() => { (P ? mRemove : remove)('essays', window.__n); }); await ev(() => run()); const t5 = await ev(() => tree());
  check(t5.includes(P3.replace('Second', 'Second renamed')) && !t5.some(f => /Never opened/.test(f)), 'deleting an essay keeps a file somebody wrote in, and removes an untouched one');
  // Windows: the Study Buddy Helper opens the essay by itself (links are caught here; opener.cmd has its own test on Windows)
  { const wc = await browser.newContext({ viewport: { width: 1200, height: 860 }, acceptDownloads: true, deviceScaleFactor: process.env.SHOTS ? 2 : 1, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' }), wp = await open(wc), wv = (f, a) => wp.evaluate(f, a);
    await wv(() => { window.__links = []; const add = document.body.append.bind(document.body); document.body.append = (...n) => { for (const x of n) { if (x.tagName === 'IFRAME' && /^studybuddy-open:/.test(x.src)) window.__links.push(x.src); else add(x); } }; });
    await wv(() => putFolder('Study Buddy')); await wv(async () => { await link(); ls.set(WF.key, 'word'); }); const wid = await wv(() => add({ title: "Tom's 50% & more", draft: 'Words.' }));
    const one = () => wv(() => document.querySelectorAll('#esBody button.primary').length);
    await wv(i => esEditor(i), wid); await wp.waitForSelector('#esBody [data-wfget]'); check((await wv(() => window.__links.length)) === 0 && await one() === 1, 'Windows, no helper yet: step 1 with one main button, and nothing starts'); await shot(wp, '9-step-1');
    const [dl] = await Promise.all([wp.waitForEvent('download'), wp.click('#esBody [data-wfget]')]), cmd = await readFile(await dl.path(), 'latin1');
    check(dl.suggestedFilename() === 'Study Buddy Helper.cmd' && cmd.startsWith('@echo off\r\n') && cmd.includes('\r\n#SETUP#\r\n') && !/[^\r]\n/.test(cmd) && !/[^\x00-\x7f]/.test(cmd), 'the helper downloads whole, in the form Windows needs'); if (process.env.HELPER_OUT) await writeFile(process.env.HELPER_OUT, cmd, 'latin1');
    await wp.waitForSelector('#esBody [data-wftry]'); check(await one() === 1, 'step 2 comes by itself, with one main button'); await shot(wp, '10-step-2');
    await wv(i => esOpen(i), wid); await wv(i => esEditor(i), wid); await wp.waitForSelector('#esBody [data-wftry]'); check((await wv(() => window.__links.length)) === 0, 'opened again, it goes on at step 2');
    await wp.click('#esBody [data-wftry]'); await wp.waitForSelector('#esBody [data-wfyes]'); await shot(wp, '11-did-it-open'); const lk = await wv(() => window.__links.at(-1)), q = new URLSearchParams(lk.split('?')[1]);
    check(q.get('id') === wid && q.get('p') === 'word' && q.get('d') === 'Study Buddy' && (await wv(() => tree())).includes(q.get('f')), 'the essay opens at once: ' + lk);
    await wp.click('#esBody [data-wfno]'); await wp.click('#esBody details summary'); check(await wp.isVisible('#esBody [data-wfagain]'), 'it did not open: back to step 2, with help'); await wp.click('#esBody [data-wfskip]'); await wp.waitForSelector('#esBody [data-wfhelp]');
    await wv(i => esEditor(i), wid); await wp.waitForSelector('#esBody [data-wfhelp]'); check(!await wp.$('#esBody [data-wfget]'), 'skipped: it does not ask again, and the setup can still be started'); await wp.click('#esBody [data-wfhelp]'); await wp.waitForSelector('#esBody [data-wfget]');
    await wv(i => { wfHelp('got'); wfHelper(i); }, wid); await wp.click('#esBody [data-wftry]'); await wp.click('#esBody [data-wfyes]'); await wp.waitForSelector('#esBody [data-wfgo]');
    if (process.env.HELPER_OUT) { await writeFile(process.env.HELPER_OUT + '.link.txt', lk); await writeFile(process.env.HELPER_OUT + '.docx', Buffer.from(await wv(p => bytes(p), q.get('f')))); }
    await wv(i => esOpen(i), wid); await wv(async () => run()); const n = await wv(() => window.__links.length); check(await wv(() => WF_OPENER.length > 5000) && n === 2, 'nothing opens unless asked');
    await wv(([i, f]) => word(f, t => t.replace('Words.', 'From Word.')), [wid, q.get('f')]); await wv(() => look()); await wv(i => { esWrite(i); type(i, 'Newer here.'); }, wid); await wp.waitForTimeout(900); await wv(i => esEditor(i), wid); await wp.waitForSelector('#esBody [data-wffresh]');
    check((await wv(() => window.__links.length)) === n, 'words newer here: it tells first, and opens only when pressed'); await wp.click('#esBody [data-wfgo]'); await wp.waitForTimeout(400); check((await wv(() => window.__links.length)) === n + 1, 'the button opens the file as it is');
    await wv(i => { ls.set(WF.key, 'google'); esEditor(i); }, wid); check((await wv(() => window.__links.length)) === n + 1, 'Google Docs never calls the helper'); await wc.close(); }
  // Word still had the older file open when the page put newer words in it: Word's save must not replace them
  { const o = await ev(() => { ls.set(WF.key, 'word'); return add({ cls: 'c1', title: 'Two sides', draft: 'Line one.' }); }), PO = 'English (Spring 2027)/Writing/Two sides.docx'; await ev(i => esEditor(i), o); const stale = await ev(p => bytes(p), PO);
    await ev(i => { ESS(i).draft = 'Line one.\nTyped on the page.'; WF.save(ESS(i)); }, o); await ev(i => esEditor(i), o); check((await ev(p => words(p), PO)).includes('Typed on the page.'), 'opened again: the newer words are in the file');
    await ev(([p, u]) => putBytes(p, u), [PO, stale]); await ev(p => word(p, t => t.replace('Line one.', 'Line one.\nTyped in Word.')), PO); await ev(() => look());
    check(await ev(i => ESS(i).draft === 'Line one.\nTyped on the page.' && /Typed in Word/.test((ESS(i).fromWord || {}).text), o), 'a save from an older open Word window: both kept, the person picks');
    const o2 = await ev(() => add({ cls: 'c1', title: 'Two again', draft: 'Alpha.' })), P5 = 'English (Spring 2027)/Writing/Two again.docx'; await ev(i => esEditor(i), o2); await ev(i => { ESS(i).draft = 'Alpha.\nBeta.'; WF.save(ESS(i)); }, o2); await ev(i => esEditor(i), o2);
    await ev(p => word(p, t => t + '\nGamma.'), P5); await ev(() => look()); check(await ev(i => /Beta\.\n+Gamma\./.test(ESS(i).draft) && !ESS(i).fromWord, o2), 'a normal save after that is simply read in');
    // The box itself: the words on its first screen, and an X that is always in view
    await ev(i => { ESS(i).ask = 'Long. '.repeat(900); WF.save(ESS(i)); esOpen(i); document.querySelector('#esModal details:last-of-type').open = true; }, o2); await page.waitForTimeout(200); check(/Gamma\./.test(await page.innerText('#wfWords')) && /3 words/.test(await page.innerText('#wfWords')), "the essay's first screen shows its words"); await shot(page, '12-essay-words');
    for (const y of [0, 1e5]) { await ev(y => { document.querySelector('#esModal .card').scrollTop = y; }, y); await page.waitForTimeout(80); check(await ev(() => { const x = document.getElementById('esX'), r = x.getBoundingClientRect(); const c = document.querySelector('#esModal .card').getBoundingClientRect(); return r.width >= 40 && c.right - r.right < 40 && x.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), 'the X is in view, ' + (y ? 'also scrolled to the bottom' : 'at the top')); }
    await page.click('#esX'); check(await page.isHidden('#esModal'), 'the X closes the box'); }
  // Permission asked again after the browser was closed
  await ev(i => { if (P) folderState = 'ask'; else MIR.perm = 'prompt'; window.__perm = 'prompt'; esWrite(i); }, id); await page.waitForSelector('#wfBar [data-wfask]', { timeout: 4000 }).catch(() => {}); check(await page.isVisible('#wfBar [data-wfask]'), 'after a restart the browser asks again: a Reconnect button shows on the essay');
  // Google Docs: words are copied over, the downloaded file comes back
  await ev(i => { ls.set(WF.key, 'google'); window.__open = ''; window.open = u => { window.__open = u; }; window.copyText = async t => { window.__copied = t; return true; }; ESS(i).draft = 'Text for Google.'; WF.save(ESS(i)); esEditor(i); }, id);
  check(/can't read Google Docs by itself/.test(await page.textContent('#esBody')), 'Google Docs: it says plainly what it cannot do'); await shot(page, '7-google-docs'); await page.click('#esBody [data-wfgo]');
  await page.waitForFunction(() => window.__open); check(await ev(() => window.__copied === 'Text for Google.' && /^https:\/\/docs\.google\.com\/document\/create/.test(window.__open)), 'it copies the words and opens a new Google Docs page');
  const gd = Buffer.from(await ev(async () => Array.from(new Uint8Array(await docxMake([['', 'Text for Google, finished there.']]).arrayBuffer()))));
  const pick = async (name, buffer) => { const [fc] = await Promise.all([page.waitForEvent('filechooser'), ev(i => wfBring(i), id)]); await fc.setFiles({ name, mimeType: 'application/octet-stream', buffer }); await page.waitForTimeout(400); };
  await pick('Untitled document.docx', gd); check(await ev(i => ESS(i).draft, id) === 'Text for Google, finished there.', '📥 Bring my file back reads the downloaded file');
  await ev(i => { ESS(i).draft = 'Changed here since.'; WF.save(ESS(i)); }, id); await pick('again.docx', gd); check(await ev(i => ESS(i).draft === 'Changed here since.' && !!ESS(i).fromWord, id), 'words changed here since are not replaced: it asks');
  const other = Buffer.from(await ev(async i => Array.from(new Uint8Array(await wfBlob(ESS(i)).arrayBuffer())), id4)); await pick('Old one.docx', other); check(await ev(i => ESS(i).draft, id) === 'Changed here since.', "another essay's file is refused"); await pick('bad.docx', Buffer.from('nope')); check(await ev(i => ESS(i).draft, id) === 'Changed here since.', 'a broken file changes nothing');
  if (process.env.SOFFICE) { const dir = await mkdtemp(join(tmpdir(), 'wf-')), f = join(dir, 'in.docx'); const lid = await ev(() => add({ title: 'Through LibreOffice', draft: 'One.\n\nTwo & three.\n\tTabbed.' })); await writeFile(f, Buffer.from(await ev(async i => Array.from(new Uint8Array(await wfBlob(ESS(i)).arrayBuffer())), lid)));
    execFileSync('soffice', ['--headless', '--convert-to', 'docx:MS Word 2007 XML', '--outdir', join(dir, 'out'), f], { stdio: 'ignore', timeout: 90000 }); const u = Array.from(await readFile(join(dir, 'out', 'in.docx')));
    const r = await ev(async ([i, u]) => { const b = new Uint8Array(u).buffer; return { mark: await docxEssay(b), body: wfBody(await docxText(b), wfHead(ESS(i)), []) }; }, [lid, u]); check(r.mark === lid && r.body === 'One.\n\nTwo & three.\n\tTabbed.', 'a file saved by LibreOffice keeps its mark and its words: ' + JSON.stringify(r)); }
  await ctx.close();
  // A phone: the Share sheet, and the file comes back
  const pc = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S928U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' }), ph = await open(pc);
  const pid = await ph.evaluate(() => { ls.set(WF.key, 'word'); Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true }); Object.defineProperty(navigator, 'share', { value: async o => { window.__shared = o.files[0].name; }, configurable: true }); return add({ title: 'Phone essay', draft: 'On my phone.' }); });
  await ph.evaluate(i => esEditor(i), pid); check(await ph.evaluate(i => window.__shared === 'Phone essay.docx' && !!ESS(i).sent, pid), 'on a phone the file goes to the Share sheet'); await ph.evaluate(i => { document.querySelectorAll('.toast').forEach(t => t.remove()); esOpen(i); }, pid);
  check(await ph.isVisible('#esBody [data-esbring]') && await ph.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the phone screen has 📥 Bring my file back, and fits'); await shot(ph, '8-phone');
  await pc.close();
} catch (e) { problems.push('stopped: ' + (e.stack || e)); } finally { await browser.close(); server.close(); }
if (problems.length) { console.error('\nPROBLEMS:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('\nWriting program test passed.');

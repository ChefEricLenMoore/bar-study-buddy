// ===================== WRITE IN WORD, AND STUDY BUDDY READS IT BACK (Eric 2026-12-21, every copy; Offline Notes 23) =====================
// Each essay has ONE Word file, in the folder picked for this computer (<course>/Writing/<title>.docx). It is made once, with
// the title, assignment, plan and the words typed in the app. The person opens it, writes in Word and saves; Study Buddy
// notices the save (when its window is looked at again, and every few seconds while the essay is open) and reads the words in.
// THE RULE: a file somebody saved in Word is never written over by the app. The app only updates a file that is still exactly
// what the app put there and isn't open in Word. When the page and the file were both changed, both are kept and the person picks.
// How a file is known: a record on this device per essay (path, size, time, check number of the bytes) and a mark inside the
// file (custom property StudyBuddyEssay), which Word keeps, so a renamed or "Saved As" copy in the same folder is still found.
// Each person picks their own writing program, per device (Eric 2026-12-21): Word, Google Docs, Pages, LibreOffice or another.
// Google Docs lives on Google's site, which a web page can't read: words go there by copy, and come back as a downloaded file.
// Chrome doesn't let any web app start a program, also not an installed one with its own icon. On Windows the Study Buddy
// Helper does it (opener.cmd, Eric 2026-12-21): set up once per computer, then the essay opens by itself. Without it the
// person opens the file. Browsers without folder access (phones, tablets,
// Safari, Firefox) get the file through Share or Downloads, and "Bring my file back" reads it in.
// WF (above) says how this copy names its things. Shared by every web copy: change it in gregs-study-buddy/tools/word_files.
const wfNorm = s => String(s || '').replace(/\r/g, '').replace(/[ \t\u00a0]+$/gm, '').replace(/\n{2,}/g, '\n').trim();
const wfSig = s => { const u = new TextEncoder().encode(wfNorm(s)); return crc32(u) + ':' + u.length; };
const wfCrc = u => crc32(u) + ':' + u.length;
const wfCount = t => (String(t || '').match(/\S+/g) || []).length;
const wfTime = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) : d.toLocaleDateString([], {month: 'short', day: 'numeric'}); };
function wfFlush(){ esFlush(); const m = document.getElementById('esSaved'); if (m) m.textContent = 'Saved'; }
const wfEssay = id => WF.list().find(x => x.id === id);
const wfHead = e => { const p = WF.paras(e); let i = p.length - 1; while (i > 0 && p[i][0] !== 'h') i--; return p.slice(0, i + 1).map(x => String(x[1]).trim()).filter(Boolean); };   // everything the app puts above the essay itself; the last one is the "My essay" heading
const wfBlob = e => docxMake(WF.paras(e), e.id);
// The essay itself, out of the whole file: what comes after the "My essay" heading, plus anything the person typed above it.
// When that heading is gone (they cleaned the file up to hand it in), the whole file is the essay.
function wfBody(text, head, feedback){ const L = String(text || '').replace(/\r/g, '').split('\n'), H = (head || []).map(s => s.trim()).filter(Boolean), h = H[H.length - 1]; if (!h) return L.join('\n').trim();
  const nth = H.filter(x => x === h).length; let at = -1, seen = 0; for (let i = 0; i < L.length && seen < nth; i++) if (L[i].trim() === h) { at = i; seen++; }
  if (at < 0) return L.join('\n').trim();
  const mine = new Set(H), first = L.slice(0, at).map((x, i) => x.trim() ? i : -1).filter(i => i >= 0).slice(0, 4), above = L.slice(0, at).filter((x, i) => x.trim() && !mine.has(x.trim()) && !(first.includes(i) && /^\D{0,20}\d{1,2}\D{1,20}\d{4}$/.test(x.trim())));   // the date line is from the day the file was made
  let below = L.slice(at + 1);
  const fb = below.map(x => x.trim()).lastIndexOf('Latest feedback from my AI');   // files made before 2026-12-21 had the feedback at the end
  if (fb >= 0 && feedback && feedback.length) { const said = new Set(feedback.flatMap(f => String(f.text || f || '').split('\n').map(x => x.trim()))); if (below.slice(fb + 1).every(x => !x.trim() || said.has(x.trim()))) below = below.slice(0, fb); }
  return (above.length ? above.join('\n') + '\n\n' : '').concat(below.join('\n')).trim(); }

// ----- which program this person writes in (kept per device: an iPad can use Pages and the computer Word) -----
const WF_PROGS = {word: 'Microsoft Word', google: 'Google Docs', pages: 'Pages', libre: 'LibreOffice Writer', other: 'another program'};
const wfProg = () => { const p = ls.get(WF.key); return WF_PROGS[p] ? p : ''; };
const wfPn = () => { const p = wfProg(); return p === 'word' ? 'Word' : p === 'libre' ? 'LibreOffice' : p && p !== 'other' ? WF_PROGS[p] : 'my writing program'; };
const wfYour = () => wfPn().replace(/^my /, 'your ');
const wfBtn = () => '📄 Open in ' + wfPn();
function wfChoose(id, go){ const e = wfEssay(id), cur = wfProg();
  esShow('Which program do you write in?', `<p class="small">Your essays open for that program. This is for this device; you can change it any time.</p>` + [['word', '📘 Microsoft Word', ''], ['google', '📄 Google Docs', 'Works by copy and paste, and bringing the finished file back'], ['pages', '🖊 Pages (Mac, iPhone, iPad)', 'Save it as a Word file so Study Buddy can read it'], ['libre', '📗 LibreOffice Writer', ''], ['other', '✏️ Another program', 'Any program that opens Word files (.docx)']]
      .map(([k, n, s]) => `<button class="sem-opt" data-wfprog="${k}" aria-pressed="${k === cur}"><b>${n}</b>${k === cur ? ' ✓' : ''}${s ? `<br><span class="small muted">${s}</span>` : ''}</button>`).join('') + '<div class="row"><button data-esback>← Back</button></div>', e ? e.cls : null);
  ES = {id, cls: e ? e.cls : null}; $('esBody').querySelector('[data-esback]').onclick = () => esOpen(id);
  $('esBody').querySelectorAll('[data-wfprog]').forEach(b => b.onclick = () => { ls.set(WF.key, b.dataset.wfprog); go ? esEditor(id) : esOpen(id); }); }

// ----- one at a time, also when Study Buddy is open in two tabs -----
let WF_Q = Promise.resolve();
const WF_DIRS = new Map();   // folder → its files, for one pass
function wfLock(fn){ const go = () => { WF_DIRS.clear(); return fn(); }, run = () => navigator.locks ? navigator.locks.request('study-buddy-word', go) : go(), p = WF_Q.then(run, run); WF_Q = p.catch(() => {}); return p; }
// ----- the folder -----
async function wfDir(root, path, make){ let d = root; for (const x of path.split('/').slice(0, -1)) d = await d.getDirectoryHandle(x, {create: !!make}); return d; }
const wfName = p => p.split('/').pop();
async function wfHandle(root, path){ try { return await (await wfDir(root, path)).getFileHandle(wfName(path)); } catch(e) { if (e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError')) return null; throw e; } }
// Word keeps a hidden "~$" file beside a document while it is open; LibreOffice a ".~lock." one. In a OneDrive folder Word
// makes none (seen on Eric's laptop 2026-12-21), so a file opened from here in the last 12 hours also counts as maybe open.
const wfMaybeOpen = r => Date.now() - (r.opened || 0) < 12 * 36e5;
async function wfOpened(id){ await wfLock(async () => { const r = await WF.recGet('w:' + id); if (r) { r.opened = Date.now(); await WF.recPut(r); } }); }
// What the app changed in a file that may have been open in Word. Word's next save came from the old file when it has none of
// the added lines (and still has a line that was taken out, if there was one): then both are kept and the person picks.
const wfLines = s => wfNorm(s).split('\n').map(x => x.trim()).filter(Boolean);
function wfOver(r, was, is){ const a = wfLines(was), b = wfLines(is), o = r.over || {add: [], gone: []}, A = new Set(a), B = new Set(b);
  r.over = {add: [...o.add, ...b.filter(x => !A.has(x))].slice(-400), gone: [...o.gone, ...a.filter(x => !B.has(x))].slice(-400)}; }
const wfMissed = (r, T) => { const o = r.over; if (!o || !o.add.length) return false; const has = new Set(wfLines(T)); return !o.add.some(x => has.has(x)) && (!o.gone.length || o.gone.some(x => has.has(x))); };
async function wfOpenInWord(dir, name){ for (const n of ['~$' + name, '~$' + name.slice(1), '~$' + name.slice(2), '.~lock.' + name + '#']) { try { await dir.getFileHandle(n); return true; } catch(e) {} } return false; }
const WF_IDS = new Map();   // path|size|time → the essay mark in that file (so each file is read once)
async function wfFiles(root, folder){ if (WF_DIRS.has(folder)) return WF_DIRS.get(folder); const out = []; let dir; try { dir = await wfDir(root, folder + '/x'); } catch(e) { return out; }
  for await (const h of dir.values()) { if (h.kind !== 'file' || !/\.docx$/i.test(h.name) || h.name.startsWith('~$')) continue; const path = folder + '/' + h.name;
    try { const f = await h.getFile(); if (!f.size || f.size > 50e6) continue; const k = path + '|' + f.size + '|' + f.lastModified; if (!WF_IDS.has(k)) WF_IDS.set(k, await docxEssay(await f.arrayBuffer()).catch(() => ''));
      out.push({path, h, mt: f.lastModified, id: WF_IDS.get(k)}); } catch(e) {} }
  WF_DIRS.set(folder, out); return out; }
async function wfFind(root, folder, id, not){ return (await wfFiles(root, folder)).filter(x => x.id === id && x.path !== not).sort((a, b) => b.mt - a.mt)[0] || null; }
async function wfWrite(fh, u){ const w = await fh.createWritable(); try { await w.write(u); await w.close(); } catch(e) { try { await w.abort(); } catch(x) {} throw e; } return fh.getFile(); }
async function wfRemember(r, f, u){ r.size = f.size; r.mt = f.lastModified; if (u) r.crc = wfCrc(u); await WF.recPut(r); }
const wfPlace = e => { const p = WF.dir(e); return p + '/' + (WF.file(e.title || 'Essay')); };   // without .docx
async function wfNew(root, e, stamp){ const base = wfPlace(e), u = new Uint8Array(await wfBlob(e).arrayBuffer()), dir = await wfDir(root, base, true);
  for (let n = 1; n < 500; n++) { const path = base + (n > 1 ? ' (' + n + ')' : '') + '.docx', name = wfName(path);
    try { await dir.getFileHandle(name); continue; } catch(x) { if (x.name === 'TypeMismatchError') continue; if (x.name !== 'NotFoundError') throw x; }   // a name already used is never written over
    const fh = await dir.getFileHandle(name, {create: true}); let f; try { f = await wfWrite(fh, u); } catch(x) { try { if (!(await fh.getFile()).size) await dir.removeEntry(name); } catch(y) {} throw x; }
    WF_DIRS.clear(); const r = {id: 'w:' + e.id, path, root: stamp, sig: wfWant(e), base: wfSig(e.draft), head: wfHead(e), edited: false}; await wfRemember(r, f, u); return r; }
  throw new Error('too many files with that name'); }
const wfWant = e => mSigOf(JSON.stringify([WF.paras(e).filter((p, i) => i !== 2), wfPlace(e)]));   // the date line (3rd) doesn't count as a change
function mSigOf(s){ const u = new TextEncoder().encode(s); return crc32(u) + ':' + u.length; }
function wfKeepOld(e, text, from){ if (!wfCount(text)) return; e.old = [...(e.old || []).filter(o => wfNorm(o.text) !== wfNorm(text)), {at: now(), from, text}].slice(-3); }

// Look at one essay's file: read in what was saved in Word, or bring an untouched file up to date.
// Gives {r, state}: 'same' | 'read' | 'both' (page and file both changed) | 'gone' | 'busy' (being saved right now, or open in Word)
async function wfOne(root, stamp, id, open){ let e = wfEssay(id); if (!e) return {state: 'gone'};
  let r = await WF.recGet('w:' + id); if (r && r.root !== stamp) r = null; let fh = r ? await wfHandle(root, r.path) : null, state = 'same';
  if (r) { const folder = r.path.split('/').slice(0, -1).join('/'), other = await wfFind(root, folder, id, r.path);
    // the file was renamed, or the person used Save As and went on in the new one: follow it
    if (other && (!fh || (other.mt > (await fh.getFile()).lastModified && other.mt > (r.madeAt || 0)))) { e = wfEssay(id); if (!e) return {state: 'gone'}; if (fh) wfKeepOld(e, e.draft, 'the earlier file'); r.path = other.path; r.size = -1; r.crc = ''; r.edited = true; fh = other.h; }
    if (!fh) { if (!open) return {r, state: 'gone'}; r = null; } }   // not made again by itself: Word may be in the middle of a save, or they threw it away
  if (!r) { const folder = wfPlace(e).split('/').slice(0, -1).join('/'), mine = await wfFind(root, folder, id), was = mine ? null : await WF.legacy(e, root);
    if (mine || was) { r = {id: 'w:' + id, path: (mine || was).path, root: stamp, sig: '', base: wfSig(''), head: wfHead(e), edited: true, size: -1, mt: 0, crc: ''}; fh = (mine || was).h;
      if (was && was.untouched) { r.edited = false; const f = await fh.getFile(); await wfRemember(r, f, new Uint8Array(await f.arrayBuffer())); } }
    else { r = await wfNew(root, e, stamp); wfNote(e, r, false); return {r, state: 'same'}; } }
  let f = await fh.getFile();
  if (f.size !== r.size || f.lastModified !== r.mt) { const buf = await f.arrayBuffer(), u = new Uint8Array(buf);
    if (wfCrc(u) === r.crc) await wfRemember(r, f, u);
    else { let T; try { T = wfBody(await docxText(buf), r.head, e.feedback); } catch(x) { return {r, state: 'busy'}; }   // half saved: looked at again in a few seconds
      wfFlush(); e = wfEssay(id); if (!e) return {state: 'gone'};
      const sT = wfSig(T), sD = wfSig(e.draft), whole = T; r.edited = true; T = T.slice(0, ES_DRAFT_MAX);
      const missed = wfMissed(r, T) && wfCount(e.draft) > 0; delete r.over;
      if (sT === r.base || sT === sD || !wfCount(T)) { if (wfCount(T)) r.base = sT; }   // same words (only the looks changed), or an empty file: nothing to bring in
      else if ((sD === r.base || !wfCount(e.draft)) && !missed) { if (wfCount(T) < wfCount(e.draft) / 2) wfKeepOld(e, e.draft, 'before the last save in Word'); e.draft = T; delete e.fromWord; r.base = wfSig(T); state = 'read'; }
      else { e.fromWord = {at: now(), text: T}; r.base = sT; state = 'both'; }
      wfNote(e, r, true, f.lastModified, wfCount(whole)); await wfRemember(r, f, u); wfShowRead(e, state, whole.length > T.length); return {r, state}; } }
  // nothing new in the file. Is it still the app's own, and is there something newer here?
  if (!r.edited && r.sig !== wfWant(e)) { const dir = await wfDir(root, r.path), name = wfName(r.path); if (await wfOpenInWord(dir, name) || (!open && wfMaybeOpen(r))) return {r, state: 'busy'};   // the new words go in when the person opens the file again
    if (!wfMaybeOpen(r) && ![r.path.replace(/\.docx$/i, ''), r.path.replace(/( \(\d+\))?\.docx$/i, '')].includes(wfPlace(e))) {   // new title or course: a new file, and the old one goes (nobody wrote in it)
      const nr = await wfNew(root, e, stamp); await dir.removeEntry(name).catch(() => {}); wfNote(e, nr, false); return {r: nr, state}; }
    f = await fh.getFile(); let u = new Uint8Array(await f.arrayBuffer()); if (wfCrc(u) !== r.crc) return {r, state: 'busy'};   // saved this very second
    if (r.opened) wfOver(r, wfBody(await docxText(u.buffer), r.head, e.feedback), e.draft);
    u = new Uint8Array(await wfBlob(e).arrayBuffer()); const nf = await wfWrite(fh, u); r.sig = wfWant(e); r.base = wfSig(e.draft); r.head = wfHead(e); await wfRemember(r, nf, u); wfNote(e, r, false); }
  if (!e.word) wfNote(e, r, false);
  return {r, state}; }
// What the lists show (also on the other devices): the file's name and folder, and when it was last saved in Word
function wfNote(e, r, saved, mt, n){ e = wfEssay(e.id) || e; const w = {file: wfName(r.path), folder: r.path.split('/').slice(0, -1).join('/')}; if (saved) { w.at = new Date(mt || Date.now()).toISOString(); w.n = n; w.by = wfYour(); } else if (e.word && e.word.at && r.edited) { w.at = e.word.at; w.n = e.word.n; w.by = e.word.by; }
  if (saved || JSON.stringify(w) !== JSON.stringify(e.word || null)) { e.word = w; WF.save(e); } }
// All essays. One that fails (open in Word, no room) never stops the others.
async function wfAll(){ const root = await WF.root(); if (!root) return; const stamp = await WF.stamp(); let bad = null;
  await wfLock(async () => { for (const id of WF.list().map(e => e.id)) { try { await wfOne(root, stamp, id, false); } catch(x) { if (x && (x.name === 'NotAllowedError' || x.name === 'SecurityError')) throw x; bad = x; console.warn('word file', x); } }
    for (const r of await WF.recs()) { if (r.root !== stamp || wfEssay(r.id.slice(2))) continue;   // deleted in the app: its file goes only if nobody ever wrote in it
      try { const fh = await wfHandle(root, r.path); if (fh && !r.edited) { const dir = await wfDir(root, r.path); if (!await wfOpenInWord(dir, wfName(r.path)) && !wfMaybeOpen(r) && wfCrc(new Uint8Array(await (await fh.getFile()).arrayBuffer())) === r.crc) await dir.removeEntry(wfName(r.path)); } await WF.recDel(r.id); } catch(x) { console.warn('word file', x); } } });
  return bad; }
// Coming back from Word, and every 6 seconds while an essay is on the screen
let WF_T = 0;
async function wfLook(only){ if (document.hidden || Date.now() - WF_T < 2000) return; WF_T = Date.now(); try { if (!await WF.root()) return; const recs = await WF.recs(); if (!recs.length) return; const root = await WF.root(), stamp = await WF.stamp();
    await wfLock(async () => { for (const r of recs) if (wfEssay(r.id.slice(2)) && (!only || r.id === 'w:' + only)) await wfOne(root, stamp, r.id.slice(2), false).catch(x => console.warn('word file', x)); }); } catch(x) { console.warn('word file', x); } }
window.addEventListener('focus', () => setTimeout(() => wfLook(), 300)); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => wfLook(), 300); });
setInterval(() => { if (ES && ES.id && !$('esModal').classList.contains('hidden')) wfLook(ES.id); }, 6000);

// ----- what the person sees -----
// "✓ SAVED" in big green letters: it flashes when a save just came in, then stays (Eric 2026-12-21). No flashing for people who turned movement off.
const WF_FLASH = {};   // essay -> 0: not shown yet, or the time its flashing ends
function wfFlash(id, el){ if (!el || !(id in WF_FLASH)) return; if (!WF_FLASH[id]) WF_FLASH[id] = Date.now() + 5000; const left = WF_FLASH[id] - Date.now(); if (left <= 0) { delete WF_FLASH[id]; return; }
  if (el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{opacity: 1}, {opacity: .15}, {opacity: 1}], {duration: 1000, iterations: Math.ceil(left / 1000)}); }
function wfShowRead(e, state, long){ const on = ES && ES.id === e.id && !$('esModal').classList.contains('hidden'), pad = on && document.getElementById('esPad');
  if (state === 'read' || state === 'both') WF_FLASH[e.id] = 0;
  if (state === 'read') { if (pad && pad.value !== e.draft) { pad.value = e.draft; pad.dispatchEvent(new Event('input')); }
    WF.toast('✔ Read what you saved in ' + esc(wfYour()) + ': <b>' + esc(e.title || 'Essay') + '</b>, ' + e.word.n + ' words.' + (long ? ' It is very long, so this page shows the first part. All of it is in your file.' : ''), 6000); }
  if (on) wfBar(e.id); WF.draw(); }
const wfLine = e => { const n = wfCount(e.draft); return (n ? n + ' words' : 'nothing written yet') + (e.word && e.word.at ? ' · ✅ Saved in ' + (e.word.by || 'Word') + ' ' + wfTime(e.word.at) : e.word ? ' · 📄 file ready' : ''); };
// The strip on the essay's screens: where the Word file is, when it was last read, a choice when both were changed, earlier words.
async function wfBar(id){ const box = document.getElementById('wfBar'), e = wfEssay(id); if (!box || !e) return; const words = document.getElementById('wfWords');
  if (words) { const n = wfCount(e.draft); words.classList.toggle('hidden', !n); words.firstElementChild.textContent = (esWork(e) ? 'My document' : 'My essay') + ': ' + n + (n === 1 ? ' word' : ' words'); const box2 = words.lastElementChild; box2.textContent = e.draft || ''; Object.assign(box2.style, {border: '1px solid var(--brand)', borderRadius: '10px', padding: '.6rem .8rem', marginTop: '.3rem'}); }
  const link = await WF.linked(), root = link && await WF.root(); if (!box.isConnected) return;
  let h = ''; if (e.fromWord) h += `<div class="notice"><b>Your saved file and this page both have new words.</b> Nothing is lost: pick the one to show here, the other is kept under "Earlier words".<div class="row"><button class="primary" data-wfuse="word">Use the words from my file (${wfCount(e.fromWord.text)})</button><button data-wfuse="here">Keep the words here (${wfCount(e.draft)})</button></div></div>`;
  if (e.word) { const n = +e.word.n || 0, where = `📄 <b>${esc(e.word.file)}</b> in ${esc(e.word.folder)}`;   // big enough to find at once (Eric 2026-12-21)
    h += e.word.at ? `<div class="notice" data-wfsaved><b data-wfbig style="display:inline-block;background:#1a7f37;color:#fff;font-size:1.35rem;line-height:1.2;padding:.25rem .8rem;border-radius:8px;margin-bottom:.3rem">✓ SAVED</b><br><b>in ${esc(e.word.by || 'Word')} ${esc(wfTime(e.word.at))}</b>, ${n} word${n === 1 ? '' : 's'}. Study Buddy has read what you saved.<br><span class="small">${where}</span></div>` : `<div class="small muted">${where}</div>`; }
  if (e.word && link && !root) h += '<button data-wfask>🔗 Reconnect my folder, to read what I saved</button>';
  if ((e.old || []).length) h += `<details class="small"><summary><b>Earlier words (${e.old.length})</b></summary>${e.old.map((o, i) => `<div class="lec-text" data-wfold="${i}" style="margin:.3rem 0"></div>`).join('')}</details>`;
  h += `<div class="small muted">Writing program: <b>${esc(WF_PROGS[wfProg()] || 'not picked yet')}</b> <button class="link" data-wfchg style="min-height:0;padding:0 .3rem;margin-left:.4rem">${wfProg() ? 'Change' : 'Pick'}</button></div>`;
  box.innerHTML = h; wfFlash(id, box.querySelector('[data-wfbig]')); box.querySelector('[data-wfchg]').onclick = () => { wfFlush(); wfChoose(id); }; box.querySelectorAll('[data-wfold]').forEach(d => { const o = e.old[+d.dataset.wfold]; d.textContent = new Date(o.at).toLocaleString() + ' · ' + o.from + '\n' + o.text; });
  box.querySelectorAll('[data-wfuse]').forEach(b => b.onclick = () => { wfFlush(); const x = wfEssay(id); if (!x || !x.fromWord) return; const w = x.fromWord.text; delete x.fromWord;
    if (b.dataset.wfuse === 'word') { wfKeepOld(x, x.draft, 'typed in Study Buddy'); x.draft = w; } else wfKeepOld(x, w, 'from my file');
    WF.save(x); const pad = document.getElementById('esPad'); if (pad) { pad.value = x.draft; pad.dispatchEvent(new Event('input')); } wfBar(id); WF.draw(); });
  const a = box.querySelector('[data-wfask]'); if (a) a.onclick = async () => { if (await WF.ask()) { WF_T = 0; await wfLook(); } wfBar(id); }; }
// ----- the Study Buddy Helper (Windows): starts the program, because Chrome may not -----
const WF_OPENER = /*__OPENER__*/'';   // opener.cmd, put in by the patch script, so it also works without the internet
const wfWin = () => /Windows/.test(navigator.userAgent) && !WF.phone();
const wfAuto = () => wfWin() && wfHelp() === 'on' && ['word', 'libre', 'other'].includes(wfProg());
// in a hidden frame, so the page itself never leaves (a lecture may be recording)
function wfLaunch(what){ const f = document.createElement('iframe'); f.style.display = 'none'; f.src = 'studybuddy-open:v1/' + what; document.body.append(f); setTimeout(() => f.remove(), 15000); }
async function wfOpenFile(id, path){ wfOpened(id).catch(() => {}); const root = await WF.rootName(); wfLaunch('open?id=' + encodeURIComponent(id) + '&p=' + wfProg() + '&d=' + encodeURIComponent(root) + '&f=' + encodeURIComponent(path)); }
// One step on the screen at a time, one button to press (Eric 2026-12-21: easy for a student, an old man or a mother).
// Kept per device: 'got' = downloaded, 'on' = it works, 'skip' = the person opens the file without it.
const wfHelp = v => v === undefined ? ls.get(WF.key + '_helper') : ls.set(WF.key + '_helper', v);
const WF_RING = 'outline:3px solid #1a7f37;outline-offset:2px;border-radius:6px;';
const WF_DOWN = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="vertical-align:middle" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11M7 10l5 5 5-5M4 16v4h16v-4"/></svg>`;
// small drawings of what the person will see, with the place to press ringed in green
const wfPicTop = () => `<div role="img" aria-label="The top right of the browser, with the download button ringed" style="background:#dfe3ea;color:#222;border-radius:10px;padding:.5rem .7rem;display:flex;gap:.7rem;align-items:center;justify-content:flex-end;max-width:26rem"><span style="flex:1;background:#fff;border-radius:99px;height:1.5rem"></span><span style="${WF_RING}padding:.15rem .3rem;background:#fff">${WF_DOWN}</span><span style="width:1.4rem;height:1.4rem;border-radius:50%;background:#8a94a6"></span><b>⋮</b></div>`;
const wfPicRun = () => `<div role="img" aria-label="The Windows question, with the Run button ringed" style="background:#f3f3f3;color:#222;border:1px solid #999;border-radius:8px;padding:.6rem .8rem;max-width:26rem;font-size:.9rem"><b>The publisher could not be verified. Are you sure you want to run this software?</b><div style="display:flex;gap:.8rem;justify-content:flex-end;margin-top:.6rem"><span style="${WF_RING}background:#fff;border:1px solid #888;padding:.15rem 1.2rem">Run</span><span style="background:#fff;border:1px solid #888;border-radius:4px;padding:.15rem 1rem">Cancel</span></div></div>`;
function wfHelper(id, step){ const e = wfEssay(id); if (!e) return; const pn = esc(wfPn() === 'my writing program' ? 'your program' : wfPn()); step = step || (wfHelp() === 'got' ? 2 : 1);
  const small = '<div class="row" style="margin-top:.6rem"><button data-wfskip>Skip this, I open my essay myself</button></div>';
  if (step === 1) esShow('Open your essay with one press', `<p>A small helper opens ${pn} for you. You set it up <b>one time</b>, in 2 steps.</p><p><b>Step 1 of 2.</b> Press this button. If the browser asks, pick <b>Keep</b>.</p>
    <button class="primary big" data-wfget>⬇ Get the helper</button>${small}`, e.cls);
  else if (step === 2) esShow('Open the helper', `<p><b>Step 2 of 2.</b> At the <b>top right</b> of this window, press the download button. Then click <b>Study Buddy Helper</b>.</p>${wfPicTop()}
    <p style="margin:.7rem 0 .4rem">Windows asks if you are sure. Press <b>Run</b>.</p>${wfPicRun()}
    <p style="margin:.7rem 0 .4rem">A small window says <b>Done</b> and closes. Then press this:</p><button class="primary big" data-wftry>✓ I did it. Open my essay</button>
    <details class="small"><summary>I don't see that</summary><p><b>No download button?</b> Hold down the Ctrl key and press the letter J. Your downloads open on their own page. Click Study Buddy Helper there, press Run, then close that page with the ✕ on its tab.</p><p><b>A blue screen?</b> Press <b>More info</b>, then <b>Run anyway</b>.</p><p><button data-wfagain>⬇ Get the helper again</button></p></details>${small}`, e.cls);
  else esShow('Did your essay open?', `<p>If the browser asks to open <b>Study Buddy Helper</b>, tick <b>Always allow</b> and press <b>Open</b>.</p><p>It can take up to half a minute. Look on your other screen too, if you have one.</p>
    <button class="primary big" data-wfyes>✓ Yes, it opened</button><button class="big" data-wfno>No, it didn't</button>`, e.cls);
  ES = {id, cls: e.cls}; const on = (s, f) => { const b = $('esBody').querySelector(s); if (b) b.onclick = f; };
  const get = () => { download(new Blob([WF_OPENER.replace(/\r?\n/g, '\r\n')], {type: 'application/octet-stream'}), 'Study Buddy Helper.cmd'); wfHelp('got'); wfHelper(id, 2); };
  on('[data-wfget]', get); on('[data-wfagain]', get); on('[data-wfskip]', () => { wfHelp('skip'); wfReady(id, false, true); });
  on('[data-wftry]', async () => { const w = (wfEssay(id) || {}).word; if (!w || !w.file) return wfReady(id, false, true); await wfOpenFile(id, (w.folder ? w.folder + '/' : '') + w.file); wfHelper(id, 3); });
  on('[data-wfyes]', () => { wfHelp('on'); wfReady(id, false, true); }); on('[data-wfno]', () => wfHelper(id, 2)); }
// 📄 Open in my writing program
async function esEditor(id){ wfFlush(); const e = wfEssay(id); if (!e) return; if (!wfProg()) return wfChoose(id, true); if (wfProg() === 'google') return wfGoogle(id); if (!WF.ok()) return wfCopy(id);
  if (!await WF.linked()) { const win = wfWin(); esShow('Make a folder for your essays', `<p>Study Buddy reads what you save there. You do this <b>one time</b>.</p>
      <ol style="margin:0;padding-left:1.2rem"><li>Press the button below. ${win ? 'Your Documents open.' : 'Go to <b>Documents</b>.'}</li><li>Press <b>New folder</b>, type <b>My essays</b>, and press Enter.</li><li>${win ? 'Double-click that new folder. Then press <b>Select Folder</b>.' : 'Pick that new folder.'}</li><li>If the browser asks, press <b>Allow</b>.</li></ol>
      <button class="primary big" data-wfpick>📁 Make my folder</button><div class="msg small" id="esMsg"></div>
      <details class="small"><summary>It says it can't open this folder</summary><p>The browser doesn't allow Documents itself, only a folder inside it. Make a new folder there and go into it.</p></details>
      <div class="row"><button data-esback>← Back</button><button data-wfcopy>This computer won't let me pick a folder</button></div>`, e.cls); ES = {id, cls: e.cls};
    const B = s => $('esBody').querySelector(s); B('[data-esback]').onclick = () => esOpen(id); B('[data-wfcopy]').onclick = () => wfCopy(id); B('[data-wfpick]').onclick = async () => { await WF.pick(); if (await WF.root()) wfReady(id); else WF.msg('esMsg', 'No folder picked yet. Press 📁 Make my folder, make a new folder inside Documents, and pick that one.', true); }; return; }
  if (!await WF.root() && !await WF.ask()) { WF.toast('Study Buddy needs your OK to use your folder. Tap ' + esc(wfBtn()) + ' again, then Allow.', 8000); return; }
  return wfReady(id); }
async function wfReady(id, fresh, stay){ let o; try { const root = await WF.root(), stamp = await WF.stamp();
    o = await wfLock(async () => { if (fresh) { const x = wfEssay(id), old = await WF.recGet('w:' + id), r = await wfNew(root, x, stamp); r.madeAt = Math.max(r.mt, old ? old.mt : 0); await WF.recPut(r); wfNote(x, r, false); return {r, state: 'same'}; } return wfOne(root, stamp, id, true); }); }
  catch(x) { console.warn('word file', x); WF.toast("Couldn't make the file (" + esc(x && x.message || 'error') + '). Your words are safe here in Study Buddy.', 9000); return; }
  const e = wfEssay(id); if (!e || !o.r) return; const newer = o.r.edited && wfCount(e.draft) && wfSig(e.draft) !== o.r.base && !e.fromWord;
  const pr = wfProg(), pages = pr === 'pages', auto = wfAuto(), can = wfWin() && ['word', 'libre', 'other'].includes(pr), go = auto && !newer && !stay;
  await wfOpened(id); if (can && !auto && !stay && !newer && wfHelp() !== 'skip') return wfHelper(id);
  if (go) wfOpenFile(id, o.r.path);
  esShow(go ? '📄 Opening your essay' : '📄 Your file is ready', `<div class="notice"><b>${esc(wfName(o.r.path))}</b><br>in your folder <b>${esc(await WF.rootName())}</b> › ${o.r.path.split('/').slice(0, -1).map(esc).join(' › ')}</div>
    ${can && !auto ? `<button class="primary big" data-wfhelp>▶ Open it with one press (one-time setup)</button><p class="small muted" style="margin:.5rem 0 0">Or open it yourself:</p>` : ''}
    <ol style="margin:0;padding-left:1.2rem">${auto ? `<li>${go ? `It opens in ${esc(wfYour())} now. That can take up to half a minute, so press only once. If the browser asks, tick <b>Always allow</b>, then <b>Open</b>.` : 'Press the button below to open your file.'}</li>` : `<li>Open that folder on this computer and double-click the file. ${pr === 'word' ? 'It opens in Word.' : pr === 'other' ? 'It opens in the program this computer uses for Word files.' : `It should open in ${esc(wfPn())}. If another program opens, right-click the file, pick <b>Open with</b>, then ${esc(wfPn())}.`}</li>`}<li>Write your ${esWork(e) ? 'document' : 'essay'}${pages ? '. To save it: <b>File › Export To › Word</b>, in the same folder with the same name, and tap Replace (Pages keeps its own kind of file, which Study Buddy can\'t read)' : pr === 'libre' ? ' and save it (Ctrl + S). If it asks, pick <b>Use Word format</b>' : ' and save it (Ctrl + S)'}.</li><li>Come back here. Study Buddy reads what you saved by itself.</li></ol>
    ${pr === 'word' ? '<p class="small muted">If Word says <b>Protected View</b>, click <b>Enable Editing</b>.</p>' : ''}
    ${auto ? '<details class="small"><summary>It didn\'t open?</summary><p>Open the folder above on this computer and double-click the file. Or <button data-wfhelp>set up the helper again</button></p></details>' : ''}
    ${newer ? `<div class="notice">You typed new words in Study Buddy after your last save. Your file was <b>not</b> changed.<div class="row"><button data-wffresh>Make a new file with the words from Study Buddy</button></div></div>` : ''}
    <div id="wfBar"></div><div class="row">${auto ? `<button class="primary" data-wfgo>${wfBtn()}${go ? ' again' : ''}</button>` : ''}<button class="${auto ? '' : 'primary'}" data-wfnow>🔄 Read my file now</button><button data-esback>← Steps (plan, feedback)</button></div><div class="msg small" id="esMsg"></div>`, e.cls);
  ES = {id, cls: e.cls}; wfBar(id); const B = s => $('esBody').querySelector(s); B('[data-esback]').onclick = () => esOpen(id); if (B('[data-wffresh]')) B('[data-wffresh]').onclick = () => wfReady(id, true);
  if (B('[data-wfhelp]')) B('[data-wfhelp]').onclick = () => wfHelper(id); if (B('[data-wfgo]')) B('[data-wfgo]').onclick = () => { const w = (wfEssay(id) || {}).word; wfOpenFile(id, w && w.file ? (w.folder ? w.folder + '/' : '') + w.file : o.r.path); };
  B('[data-wfnow]').onclick = async () => { WF_T = 0; const was = (wfEssay(id).word || {}).at; await wfLook(); const x = wfEssay(id); if (x) WF.msg('esMsg', (x.word || {}).at !== was ? '✔ Read your file.' : 'Nothing new yet. Save your file first, then try again.'); }; }
// Phones, tablets and browsers that can't use a folder: a copy goes out, and "Bring my file back" reads it in.
async function wfCopy(id){ wfFlush(); const e = wfEssay(id); if (!e) return; const name = WF.file(e.title || 'Essay') + '.docx', blob = wfBlob(e), file = typeof File === 'function' ? new File([blob], name, {type: blob.type}) : null;
  const sent = () => { const x = wfEssay(id); if (x) { x.sent = wfSig(x.draft); WF.save(x); } };
  if (file && WF.phone() && navigator.canShare && navigator.canShare({files: [file]})) {
    try { await navigator.share({files: [file], title: e.title || 'Essay'}); sent(); WF.toast('✔ Pick ' + esc(wfYour()) + '. Write and save there, then come back and tap 📥 Bring my file back.' + (wfProg() === 'pages' ? ' In Pages, use Export › Word first.' : ''), 9000); return; } catch(x) { if (x && x.name === 'AbortError') return; } }
  download(blob, name); sent(); WF.toast('✔ ' + esc(name) + ' is in your Downloads. Open it, write and save. Then tap 📥 Bring my file back.', 9000); }
// Google Docs: Google's site can't be read or filled in by another web page, so the words are copied over and come back as a file.
function wfGoogle(id){ const e = wfEssay(id); if (!e) return; const has = wfCount(e.draft) > 0;
  esShow('📄 Write it in Google Docs', `<ol style="margin:0;padding-left:1.2rem"><li>Tap the button below. ${has ? 'It copies your words and opens a new page in Google Docs. Paste them there (Ctrl + V).' : 'A new page opens in Google Docs. Write there.'}</li><li>Google Docs saves by itself in your Google account.</li><li>To bring it back here: in Google Docs pick <b>File › Download › Microsoft Word (.docx)</b>, then tap <b>📥 Bring my file back</b>.</li></ol>
    <p class="small muted">Study Buddy can't read Google Docs by itself: Google doesn't let another web page look inside. With Word or LibreOffice on a computer, Study Buddy reads each save by itself.</p>
    <button class="primary big" data-wfgo>${has ? '📋 Copy my words and open Google Docs' : '📄 Open Google Docs'}</button><button class="big" data-wfback>📥 Bring my file back</button><div id="wfBar"></div><div class="msg small" id="esMsg"></div><div class="row"><button data-esback>← Steps (plan, feedback)</button></div>`, e.cls);
  ES = {id, cls: e.cls}; wfBar(id); const B = s => $('esBody').querySelector(s); B('[data-esback]').onclick = () => esOpen(id); B('[data-wfback]').onclick = () => wfBring(id);
  B('[data-wfgo]').onclick = async () => { const x = wfEssay(id); if (!x) return; if (has) { let ok = true; try { ok = (await copyText(x.draft)) !== false; } catch(y) { ok = false; } if (!ok) { WF.msg('esMsg', "Couldn't copy. Open ✍️ Write it here, select all and copy, then open Google Docs.", true); return; } }
    x.sent = wfSig(x.draft); WF.save(x); window.open('https://docs.google.com/document/create', '_blank', 'noopener'); }; }
function wfBring(id){ const i = document.createElement('input'); i.type = 'file'; i.id = 'wfFile'; i.accept = '.docx,.txt,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document'; i.className = 'hidden'; const old = document.getElementById('wfFile'); if (old) old.remove(); document.body.append(i);
  i.onchange = async () => { const f = i.files[0]; i.remove(); if (f) await wfTake(id, f); }; i.click(); }
async function wfTake(id, f){ let T; try { if (f.size > 50e6) throw new Error('too big'); const docx = /\.docx$/i.test(f.name), buf = docx ? await f.arrayBuffer() : null, mark = docx ? await docxEssay(buf).catch(() => '') : '', whose = mark && mark !== id && wfEssay(mark);
    if (whose) { WF.toast('That file belongs to <b>' + esc(whose.title || 'another essay') + '</b>. Open that one, then bring the file back there.', 9000); return; }
    const x = wfEssay(id); T = wfBody(docx ? await docxText(buf) : await f.text(), wfHead(x), x.feedback); }
  catch(x) { WF.toast("Couldn't read that file. Save it as a Word document (.docx) and try again.", 8000); return; }
  wfFlush(); const e = wfEssay(id); if (!e) return; if (!wfCount(T)) { WF.toast('That file has no words of yours in it yet.', 6000); return; }
  const n = wfCount(T), long = T.length > ES_DRAFT_MAX, sD = wfSig(e.draft); T = T.slice(0, ES_DRAFT_MAX); let state = 'read';
  if (wfSig(T) !== sD) { if (!wfCount(e.draft) || sD === e.sent) { wfKeepOld(e, e.draft, 'before your file came back'); e.draft = T; } else { e.fromWord = {at: now(), text: T}; state = 'both'; } }
  if (state === 'read') { delete e.fromWord; e.sent = wfSig(T); }
  e.word = Object.assign({folder: 'your own files'}, e.word, {file: f.name, by: wfYour(), at: new Date(f.lastModified || Date.now()).toISOString(), n}); WF.save(e); wfShowRead(e, state, long); }
// ===== end of the shared writing part =====

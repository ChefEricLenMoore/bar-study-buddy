// ===================== SAVE MY CLASSES AS FOLDERS ON THIS COMPUTER (Eric 2026-12-17: for anyone on a desktop or laptop) =====================
// Same layout as Greg's/Jacen's copy. On a computer with Chrome or Edge she picks a folder once; each class then has its
// own folder there: <class (term)>/Lectures/<date> <title>.txt, Flashcards.txt ("front | back" per line), Notes.txt and
// Writing/<title>.docx. It is a one-way copy of what the app holds (never read back), rewritten about 3 seconds after a
// change, and only files whose words changed are written again. A file for a deleted item is removed only if the app
// wrote it and nobody changed it since. A renamed class gets a new folder; the old one stays. Problems show a quiet
// note and never stop the app from saving. Browsers without folder access (phones, Safari, Firefox) don't show the button.
const FOLDER_OK = typeof window.showDirectoryPicker === 'function' && mWhere() === 'computer';
let folderT = 0, folderBusy = false, folderAgain = false, folderState = 'off';   // off | on | ask | err
const folderMisc = id => lecIdb('misc', 'readonly', s => s.get(id)).catch(() => null);
const folderMiscPut = rec => lecIdb('misc', 'readwrite', s => s.put(rec));
const fName = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 80) || 'Untitled';
function folderSoon(){ if (!FOLDER_OK || folderState !== 'on') return; clearTimeout(folderT); folderT = setTimeout(folderRun, 3000); }
async function folderHandle(){ const r = await folderMisc('folder'); return r && r.h || null; }
async function folderCheck(){ if (!FOLDER_OK) return; let h; try { h = await folderHandle(); } catch(e) { h = null; }
  if (!h) { folderState = 'off'; folderDraw(); return; }
  try { const p = await h.queryPermission({mode: 'readwrite'}); folderState = p === 'granted' ? 'on' : 'ask'; } catch(e) { folderState = 'ask'; }
  folderDraw(); if (folderState === 'on') folderSoon(); }
function folderDraw(){ const box = $('mcFolder'); if (!box) return; if (!FOLDER_OK) { box.classList.add('hidden'); return; } box.classList.remove('hidden');
  folderHandle().then(h => { const nm = h ? esc(h.name) : '';
    box.innerHTML = folderState === 'on' ? `<p class="small mc-ok" style="margin:0">📁 Each class is also saved as a folder on this computer, in <b>${nm}</b>. <button class="link" data-fstop style="min-height:0;padding:0 .3rem">Stop</button></p><span class="msg small" id="folderMsg"></span>`
      : folderState === 'ask' ? `<button class="primary" data-fask>📁 Reconnect my Study Buddy folder (${nm})</button><span class="msg small" id="folderMsg"></span>`
      : folderState === 'err' ? `<p class="small notice" style="margin:0">📁 Couldn't save to the folder ${nm} last time. Your work is safe in the app. <button data-fask>Try again</button> <button data-fpick>Pick another folder</button></p>`
      : `<button data-fpick>📁 Also save my classes as folders on this computer</button><p class="small muted" style="margin:.3rem 0 0">Pick a folder once. Each class gets its own folder with its lectures, flashcards, notes and writing, kept up to date by itself. It's a copy: everything stays in Study Buddy and keeps syncing.</p>`;
    const B = s => box.querySelector(s);
    if (B('[data-fpick]')) B('[data-fpick]').onclick = folderPick;
    if (B('[data-fask]')) B('[data-fask]').onclick = async () => { try { const h2 = await folderHandle(); if (h2 && await h2.requestPermission({mode: 'readwrite'}) === 'granted') { folderState = 'on'; folderDraw(); folderRun(); } else folderPick(); } catch(e) { folderPick(); } };
    if (B('[data-fstop]')) B('[data-fstop]').onclick = async () => { await lecIdb('misc', 'readwrite', s => s.delete('folder')).catch(() => {}); folderState = 'off'; folderDraw(); mToast('Stopped. The folders already saved stay on this computer.'); }; }); }
async function folderPick(){ let h; try { h = await window.showDirectoryPicker({id: 'studybuddy', mode: 'readwrite', startIn: 'documents'}); } catch(e) { return; }   // cancelled
  try { await folderMiscPut({id: 'folder', h}); await folderMiscPut({id: 'fidx', files: {}}); } catch(e) { mToast("Couldn't remember that folder in this browser. Try again.", 8000); return; }
  folderState = 'on'; folderDraw(); await folderRun(); if (folderState === 'on') mToast('✔ Your classes are saved in the folder ' + esc(h.name) + '. It stays up to date by itself while the app is open.', 8000); }
async function folderDir(root, parts){ let d = root; for (const p of parts) d = await d.getDirectoryHandle(p, {create: true}); return d; }
// is the file still exactly what the app wrote there? (sound files by size, others by their check number)
async function folderSame(fh, sig){ const f = await fh.getFile(); if (/^snd:/.test(sig)) return 'snd:' + f.size === sig;
  const cur = new Uint8Array(await f.arrayBuffer()); return crc32(cur) + ':' + cur.length === sig; }
async function folderRun(){ if (!FOLDER_OK || folderState !== 'on') return; if (folderBusy) { folderAgain = true; return; } folderBusy = true;
  try { const root = await folderHandle(); if (!root) { folderState = 'off'; return; }
    if (await root.queryPermission({mode: 'readwrite'}) !== 'granted') { folderState = 'ask'; return; }
    const idx = (await folderMisc('fidx')) || {id: 'fidx', files: {}}, old = idx.files || {}, want = [], W = (k, v) => want.push([k, v]);   // path -> crc of what the app wrote there
    const dirName = c => fName(c.name + (c.term ? ' (' + c.term + ')' : ''));
    for (const c of M.classes) { const d = dirName(c);
      for (const l of lecOf(c.id).filter(x => !x.live)) { const base = d + '/Lectures/' + fName(String(l.start).slice(0, 10) + ' ' + (l.title || 'Lecture'));
        let rec = null; try { rec = await lecGet(l.id); } catch(e) {}
        if (rec && rec.text && !rec.live) W(base + '.txt', (l.title || 'Lecture') + '\n' + mWhen(l.start, {year: 'numeric'}) + '\n\n' + rec.text + '\n');
        // the lecture's sound (kept only on the device that recorded it), one file per piece of a few minutes
        let am = null; try { am = await audMetaGet(l.id); } catch(e) {}
        if (am && am.bytes && !am.rec && !(REC && REC.lec.id === l.id)) { let pcs = []; try { pcs = await audPieces(l.id); } catch(e) {}
          pcs.forEach((b, i) => W(base + (pcs.length > 1 ? ' sound part ' + (i + 1) : ' sound') + '.' + audExt(am.mime), b)); } }
      const cards = fcOf(c); if (cards.length) W(d + '/Flashcards.txt', cards.map(x => x.front.replace(/\s*\n\s*/g, ' ') + ' | ' + x.back.replace(/\s*\n\s*/g, ' ')).join('\n') + '\n');
      if ((c.notes || '').trim() || (c.about || '').trim()) W(d + '/Notes.txt', (c.about ? 'About: ' + c.about + '\n\n' : '') + (c.notes || '') + '\n');
      for (const e of M.essays.filter(x => x.cls === c.id)) W(d + '/Writing/' + fName(e.title || 'Essay') + '.docx', e); }
    for (const e of M.essays.filter(x => !M.classes.some(c => c.id === x.cls))) W((esWork(e) ? 'Work writing' : 'Other writing') + '/' + fName(e.title || 'Writing') + '.docx', e);
    const enc = new TextEncoder(), files = {};
    const put = (path, v) => { let p = path, n = 2; while (low.has(p.toLowerCase())) p = path.replace(/(\.[a-z]+)$/, ' (' + n++ + ')$1'); low.add(p.toLowerCase()); want2[p] = v; }, want2 = {}, low = new Set();   // Windows doesn't tell upper and lower case apart
    want.forEach(([k, v]) => put(k, v));
    for (const [path, v] of Object.entries(want2)) { const snd = v instanceof Blob;   // sound: known by its size (it never changes once recorded), not read through
      if (snd) { const sig = 'snd:' + v.size; files[path] = sig; if (old[path] === sig) continue; }
      const bytes = snd ? v : typeof v === 'string' ? enc.encode(v) : new Uint8Array(await docxMake(esDocParas(v, new Date(v.made || 0))).arrayBuffer());
      const crc = snd ? files[path] : crc32(bytes) + ':' + bytes.length; files[path] = crc; if (old[path] === crc) continue;
      const parts = path.split('/'), dir = await folderDir(root, parts.slice(0, -1)), fh = await dir.getFileHandle(parts[parts.length - 1], {create: true});
      if (old[path]) { try { if (!await folderSame(fh, old[path])) { files[path] = old[path]; continue; } } catch(e) {} }   // changed by her since: keep her version
      const w = await fh.createWritable(); await w.write(bytes); await w.close(); }
    // Files for things deleted in the app: removed only if the app wrote them and nobody changed them since.
    for (const [path, crc] of Object.entries(old)) { if (files[path]) continue; const parts = path.split('/');
      try { let dir = root; for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p); const fh = await dir.getFileHandle(parts[parts.length - 1]);
        if (await folderSame(fh, crc)) await dir.removeEntry(parts[parts.length - 1]); } catch(e) {} }
    await folderMiscPut({id: 'fidx', files}); }
  catch(e) { console.warn('folder', e); folderState = 'err'; }
  finally { folderBusy = false; folderDraw(); if (folderAgain) { folderAgain = false; folderSoon(); } } }

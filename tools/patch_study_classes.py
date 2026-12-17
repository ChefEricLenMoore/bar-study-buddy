"""One-time patch (study app 1.10.0, Eric 2026-12-17): Jacen's study features from Greg's Study Buddy 1.7.0, for Paulina.
New 🎓 My classes tab (bar subjects or a law school term: add many at once by speaking or pasting; 🎙 record a lecture;
📝 lectures and notes; 🗂️ flashcards from her own AI; ▶ practice by parts), ✍️ Writing helper in the Essays tab (School:
tutor, never writes it; Work: assistant drafts it), .docx for her own editor, 📁 classes as folders on a computer, and the
sync fixes (b64 past ~100 KB, big data split over extra records, lecture words in their own records).
The pieces live in tools/study_classes/. Applied to src/template.html and index.html (the full build needs files that
aren't in this repository); then run tools/make_demo.py for the preview copy."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'tools', 'study_classes')
def rd(n): return open(os.path.join(P, n), encoding='utf-8').read()
def rep(t, a, b):
    assert t.count(a) == 1, (a[:90], t.count(a)); return t.replace(a, b)

CSS, TAB, WRITING, MODALS = rd('style.css'), rd('tab.html'), rd('writing.html'), rd('modals.html')
JS = rd('mine.js').replace('/*__FOLDER__*/', rd('folder.js')).replace('/*__SOUND__*/', rd('sound.js'))
SYNC_LEC = rd('sync_lec.js')

OLD_B64 = "const b64 = buf => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));"
NEW_B64 = """// In pieces (1.10.0): one String.fromCharCode call with a very large list of numbers stops with "Maximum call stack size
// exceeded", which would stop sync for good once her data grew past roughly 100 KB.
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };"""

OLD_GETPUT = """async function syncGet(k){ const r = await fetch(syncUrl(k.id), {cache: 'no-store'});
  if (r.status === 404) return {data: null, time: null};
  if (!r.ok) throw new Error('get ' + r.status);
  const doc = await r.json(), f = doc.fields || {};
  if (!f.d || !f.d.stringValue) return {data: null, time: doc.updateTime, moved: !!(f.moved && f.moved.booleanValue)};
  const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(f.iv.stringValue)}, k.key, unb64(f.d.stringValue));
  return {data: JSON.parse(new TextDecoder().decode(plain)), time: doc.updateTime}; }
async function syncPut(k, data, time, moved){ const fields = {v: {integerValue: '1'}, at: {timestampValue: now()}};
  if (moved) { fields.d = {stringValue: ''}; fields.iv = {stringValue: ''}; fields.moved = {booleanValue: true}; }
  else { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, k.key, new TextEncoder().encode(JSON.stringify(data)));
    fields.d = {stringValue: b64(ct)}; fields.iv = {stringValue: b64(iv)}; fields.moved = {booleanValue: false}; }
  return syncPatch(k.id, fields, time); }"""
NEW_GETPUT = """// Big data (1.10.0, like Greg's/Jacen's 1.7.0): one storage record holds at most ~900,000 characters. When the locked data
// is bigger, it is split over extra records ("parts"), and the main record only says "parts:<version>:<count>". The parts
// are written first and the main record last, with the same only-if-nobody-else-wrote check as before, so a reader always
// sees one whole version. Old parts are emptied once a newer version is in. Unchanged big data isn't downloaded again.
const SYNC_PART = 700000;
let syncGetCache = null;
async function syncPartSlot(code, ver, i){ const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('study-buddy-part:' + code + ':' + ver + ':' + i)); return Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, '0')).join(''); }
async function syncRaw(id){ const r = await fetch(syncUrl(id), {cache: 'no-store'}); if (r.status === 404) return {f: null, time: null}; if (!r.ok) throw new Error('get ' + r.status); const d = await r.json(); return {f: d.fields || {}, time: d.updateTime}; }
function syncPartsOf(f){ const m = f && f.d && /^parts:([0-9A-Za-z]{8,40}):(\\d{1,4})$/.exec(f.d.stringValue || ''); return m ? {ver: m[1], n: +m[2]} : null; }
async function syncGet(k){ const r = await fetch(syncUrl(k.id), {cache: 'no-store'});
  if (r.status === 404) return {data: null, time: null};
  if (!r.ok) throw new Error('get ' + r.status);
  const doc = await r.json(), f = doc.fields || {};
  if (!f.d || !f.d.stringValue) return {data: null, time: doc.updateTime, moved: !!(f.moved && f.moved.booleanValue)};
  let text = f.d.stringValue; const parts = syncPartsOf(f);
  if (parts && syncGetCache && syncGetCache.id === k.id && syncGetCache.time === doc.updateTime) return {data: JSON.parse(syncGetCache.json), time: doc.updateTime, parts};   // nothing new: big data isn't fetched again
  if (parts) { text = ''; for (let i = 0; i < parts.n; i++) { const p = await syncRaw(await syncPartSlot(k.code, parts.ver, i));
      if (!p.f || !p.f.d || !p.f.d.stringValue || (p.f.iv || {}).stringValue !== 'part') throw new Error('the data changed while reading; trying again'); text += p.f.d.stringValue; } }
  const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(f.iv.stringValue)}, k.key, unb64(text));
  const json = new TextDecoder().decode(plain); syncGetCache = parts ? {id: k.id, time: doc.updateTime, json} : null;
  return {data: JSON.parse(json), time: doc.updateTime, parts}; }
async function syncPut(k, data, time, moved, oldParts){ const fields = {v: {integerValue: '1'}, at: {timestampValue: now()}}; let mine = null;
  if (moved) { fields.d = {stringValue: ''}; fields.iv = {stringValue: ''}; fields.moved = {booleanValue: true}; }
  else { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, k.key, new TextEncoder().encode(JSON.stringify(data))), s = b64(ct);
    if (s.length > SYNC_PART) { const ver = syncMakeCode(), n = Math.ceil(s.length / SYNC_PART); mine = {ver, n};
      try { for (let i = 0; i < n; i++) { const slot = await syncPartSlot(k.code, ver, i), cur = await syncRaw(slot);
          if (!await syncPatch(slot, {v: {integerValue: '1'}, at: {timestampValue: now()}, d: {stringValue: s.slice(i * SYNC_PART, (i + 1) * SYNC_PART)}, iv: {stringValue: 'part'}, moved: {booleanValue: false}}, cur.time)) throw new Error('busy'); } }
      catch(e) { syncPartsEmpty(k, mine).catch(() => {}); throw e; }   // a half-written new version is cleared away
      fields.d = {stringValue: 'parts:' + ver + ':' + n}; }
    else fields.d = {stringValue: s};
    fields.iv = {stringValue: b64(iv)}; fields.moved = {booleanValue: false}; }
  let ok; try { ok = await syncPatch(k.id, fields, time); } catch(e) { if (mine) syncPartsEmpty(k, mine).catch(() => {}); throw e; }
  const gone = ok ? oldParts : mine;   // written: the old version's parts are no longer needed; not written: ours aren't
  if (gone) syncPartsEmpty(k, gone).catch(() => {});
  return ok; }
async function syncPartsEmpty(k, p){ for (let i = 0; i < p.n; i++) { const slot = await syncPartSlot(k.code, p.ver, i), cur = await syncRaw(slot); if (cur.f && cur.f.d && cur.f.d.stringValue) await syncPatch(slot, {v: {integerValue: '1'}, at: {timestampValue: now()}, d: {stringValue: ''}, iv: {stringValue: ''}, moved: {booleanValue: true}}, cur.time); } }"""

NEWS = """  {v: '1.10.0', title: 'My classes, lectures, flashcards and a writing helper', items: ['🎓 My classes: add your bar subjects or a law school term all at once. Say them 🎤, paste a list, or tap "Fill in the bar exam subjects". One you already have is never added twice.', '🎙 Record a lecture on any class. The words show up as they are said, and every sentence is saved right away. Keep the screen open.', 'Nothing is lost without internet: the lecture\\'s sound is saved on this device too. Tap 📝 Turn the sound into words afterwards; it works on the device, free, and the first time it downloads once (about 40 MB on a phone, 80 MB on a computer).', '📝 Lectures and notes: read a lecture, copy it, hear it read out loud, rename it or delete it.', '🗂️ Make flashcards with your own AI (Claude or another): copy the request, paste the answer back. Cards you already have are skipped. ▶ Practice: tick which parts to cover.', '✍️ Essays › Writing helper: for school or bar study your AI tutors you and never writes it for you; for work your AI drafts it for you to check. You write in Word or Pages.', '📁 On a computer with Chrome or Edge: also save each class as a folder (lectures with their sound, flashcards, notes, writing).', 'With Sync my devices on, all of it reaches your phone, tablet and computer by itself, even a full term of lectures.', 'Ask before recording a class. Many schools require it.']},
"""

def patch(t):
    t = rep(t, "@media print{.top,.tabs,footer,button{display:none!important}}", CSS + "@media print{.top,.tabs,footer,button{display:none!important}}")
    t = rep(t, '<button role="tab" aria-selected="true" data-tab="today">🏠 Today</button>', '<button role="tab" aria-selected="true" data-tab="today">🏠 Today</button>\n    <button role="tab" aria-selected="false" data-tab="classes">🎓 My classes</button>')
    t = rep(t, '<section class="tab" id="tab-plan" role="tabpanel" hidden>', TAB + '<section class="tab" id="tab-plan" role="tabpanel" hidden>')
    t = rep(t, '    <div class="elist" id="elist" style="margin-top:1rem"></div>', WRITING + '    <div class="elist" id="elist" style="margin-top:1rem"></div>')
    t = rep(t, '<div class="modal hidden" id="ownModal"', MODALS + '<div class="modal hidden" id="ownModal"')
    t = rep(t, "if (t === 'today') renderToday();", "if (t === 'today') renderToday(); if (t === 'classes') mineRender();")
    t = rep(t, "showTab(['today','plan','pt','cards','mbe','essays','progress','setup'].includes(t) ? t : 'today');", "showTab(['today','classes','plan','pt','cards','mbe','essays','progress','setup'].includes(t) ? t : 'today');")
    t = rep(t, "  syncInit(); schedInit();\n})();", "  syncInit(); schedInit();\n  for (const [n, f] of [['lectures', lecInit], ['writing', renderWriting], ['folders', folderCheck]]) { try { f(); } catch(e) { console.warn('start ' + n, e); } }\n})();")
    t = rep(t, "// ===================== START =====================", JS + "\n// ===================== START =====================")
    # sync
    t = rep(t, OLD_B64, NEW_B64)
    t = rep(t, OLD_GETPUT, NEW_GETPUT)
    t = rep(t, "const NO_SYNC = k => /^(sb_sync|sb_tab|sb_open|sb_schedFired)/.test(k);", "const NO_SYNC = k => /^(sb_sync|sb_tab|sb_open|sb_schedFired|sb_rechb|sb_fcoff_)/.test(k);")
    t = rep(t, "    else if (k === 'sb_schedule') out[k]", "    else if (k === MKEY) out[k] = JSON.stringify(mineMerge(a, b));\n    else if (k === 'sb_schedule') out[k]")
    t = rep(t, "await syncPut(k, {keys: merged, devices}, remote.time);", "await syncPut(k, {keys: merged, devices}, remote.time, false, remote.parts);")
    t = rep(t, "syncFails = 0; syncDrawDevices(devices);", "syncFails = 0; lecCloudSoon(); syncDrawDevices(devices);")
    t = rep(t, "await syncPut(ok, null, cur.time, true);", "await syncPut(ok, null, cur.time, true, cur.parts);")
    t = rep(t, "  header(); if (['today', 'plan', 'progress'].includes(current)) showTab(current);", "  mineReload(); header(); if (['today', 'plan', 'progress'].includes(current)) showTab(current);")
    t = rep(t, "// ===================== MY STUDY SCHEDULE", SYNC_LEC.lstrip('\n') + "\n// ===================== MY STUDY SCHEDULE")
    # backup and restore carry the lectures' words; erase removes them too
    t = rep(t, "function backup(){ S.lastBackup = now(); save(); const data = {app: 'study-buddy', version: 1, saved: now(), keys: {}};",
            "async function backup(){ const data = {app: 'study-buddy', version: 1, saved: now(), keys: {}, lectures: {}};\n"
            "  // the lectures' words live in this device's database, not in localStorage: they go into the same backup file\n"
            "  if (M.lectures.length) { try { (await lecAll() || []).forEach(r => { if (r.text && M.lectures.some(l => l.id === r.id)) data.lectures[r.id] = r.text; }); }\n"
            "    catch(e) { $('bkMsg').textContent = \"✗ Couldn't read the lectures on this device, so no backup was made. Try again.\"; return; } }\n"
            "  S.lastBackup = now(); save();")
    t = rep(t, "  rd.onload = () => { try { const d = JSON.parse(rd.result); let keys;", "  rd.onload = async () => { try { const d = JSON.parse(rd.result); let keys;")
    t = rep(t, "      const merge = $('mergeRestore').checked;\n",
            "      const merge = $('mergeRestore').checked;\n"
            "      // lecture words first: if they can't be written, nothing else is changed\n"
            "      const lec = d.lectures && typeof d.lectures === 'object' ? Object.entries(d.lectures).filter(([id, x]) => id && typeof x === 'string') : [];\n"
            "      try { if (!merge) await lecIdb('text', 'readwrite', s => s.clear()); for (const [id, text] of lec) { const cur = merge ? await lecGet(id) : null; if (!cur || !cur.text) await lecPut({id, text, savedAt: now(), live: false}); } }\n"
            "      catch(e) { if (lec.length || !merge) { $('bkMsg').textContent = \"✗ Couldn't save the lectures on this device (it may be full). Nothing was restored.\"; $('bkMsg').style.color = 'var(--bad)'; return; } }\n")
    t = rep(t, "        else if (merge && k.startsWith('bar_srs') && ls.get(k))", "        else if (merge && k === MKEY && ls.get(k)) { ls.set(k, JSON.stringify(mineMerge(JSON.parse(ls.get(k)), JSON.parse(v)))); }\n        else if (merge && k.startsWith('bar_srs') && ls.get(k))")
    t = rep(t, "if (OURS(key)) del.push(key); } del.forEach(k => ls.del(k)); location.reload(); };",
            "if (OURS(key)) del.push(key); } del.forEach(k => ls.del(k));\n"
            "  const done = () => location.reload(); lecDb().then(db => db.close(), () => {}).then(() => { lecDbP = null; const q = indexedDB.deleteDatabase(LEC_DB); q.onsuccess = q.onerror = q.onblocked = done; }).catch(done); };")
    t = rep(t, "const APP_NEWS = [\n", "const APP_NEWS = [\n" + NEWS)
    t = rep(t, "const APP_VERSION = '1.9.4'", "const APP_VERSION = '1.10.0'")
    # every call to the storage server has a time limit, so a connection that never answers can't freeze sync (1.10.0)
    t = rep(t, "function syncUrl(id){", "function syncFetch(url, o){ const ac = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => ac && ac.abort(), 60e3);\n  return Promise.race([fetch(url, Object.assign({}, o || {}, ac ? {signal: ac.signal} : {})), new Promise((ok, no) => setTimeout(() => no(new Error('no answer from the server')), 61e3))]).finally(() => clearTimeout(t)); }\nfunction syncUrl(id){")
    a = t.index('// ===================== SYNC:'); b = t.index('// ===================== MY STUDY SCHEDULE')
    t = t[:a] + t[a:b].replace('await fetch(syncUrl(', 'await syncFetch(syncUrl(') + t[b:]
    return t

if __name__ == '__main__':
  import shutil   # the free on-device word maker for lecture sound (vendor/asr + src/asr-worker.js), served as asr/
  shutil.copytree(os.path.join(ROOT, 'vendor', 'asr'), os.path.join(ROOT, 'asr'), dirs_exist_ok=True)
  shutil.copy(os.path.join(ROOT, 'src', 'asr-worker.js'), os.path.join(ROOT, 'asr', 'worker.js'))
  for name in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, name)
    t = open(p, encoding='utf-8').read()
    if "data-tab=\"classes\"" in t: print('already patched', name); continue
    open(p, 'w', encoding='utf-8', newline='').write(patch(t))
    print('patched', name)

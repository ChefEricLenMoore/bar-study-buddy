// ===================== MY CLASSES, LECTURES, FLASHCARDS FROM HER OWN AI, WRITING HELPER (1.10.0) =====================
// Ported from Jacen's copy (Greg's Study Buddy 1.7.0, Eric 2026-12-17: "the same concept ... pushed to mine, Paulina's,
// Greg's and Jacen's"). Paulina's subjects are bar subjects or a law school term instead of a college semester.
// Her own list data lives in one synced key, sb_mine = {classes, cards, lectures, essays, gone}: every list is an array of
// objects with an id and an "at" time, so two devices are combined item by item (mineMerge), and a deleted item leaves a
// "gone" mark so it doesn't come back from another device. Older app versions keep the whole key as it is (they never
// throw away a key they don't know).
const MKEY = 'sb_mine', M_LISTS = ['classes', 'cards', 'lectures', 'essays'];
const MIC_SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
function mineFill(n){ const o = Object.assign({}, n && typeof n === 'object' ? n : {}); M_LISTS.forEach(k => { if (!Array.isArray(o[k])) o[k] = []; }); if (!o.gone || typeof o.gone !== 'object') o.gone = {}; return o; }
let M; try { M = mineFill(JSON.parse(ls.get(MKEY) || '{}')); } catch(e) { M = mineFill(null); }
const mUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const mTouch = x => { x.at = now(); return x; };
function mSave(){ M.updated = now(); return ls.set(MKEY, JSON.stringify(M)); }
function mRemove(list, id){ M[list] = M[list].filter(x => x.id !== id); M.gone[id] = now(); mSave(); }
function mineMerge(a, b){ a = mineFill(a); b = mineFill(b); const out = mineFill(JSON.parse(JSON.stringify(a)));
  for (const [id, t] of Object.entries(b.gone)) if (!out.gone[id] || String(t) > String(out.gone[id])) out.gone[id] = t;
  // every list, also ones a newer version adds later, is combined item by item (newest "at" wins)
  for (const k of new Set([...M_LISTS, ...Object.keys(a), ...Object.keys(b)])) { if (!(Array.isArray(a[k]) || Array.isArray(b[k]))) continue;
    const xs = [...(Array.isArray(a[k]) ? a[k] : []), ...(Array.isArray(b[k]) ? b[k] : [])]; if (!xs.every(x => x && typeof x === 'object' && x.id)) continue;
    const m = new Map(); xs.forEach(x => { const o = m.get(x.id); if (!o || String(x.at || '') > String(o.at || '')) m.set(x.id, x); });
    out[k] = [...m.values()].filter(x => !out.gone[x.id] || String(x.at || '') > out.gone[x.id]); }
  out.updated = [a.updated, b.updated].filter(Boolean).sort().pop() || null; return out; }
function mineReload(){ try { M = mineFill(JSON.parse(ls.get(MKEY) || '{}')); } catch(e) {} if (current === 'classes') mineRender(); renderWriting(); }
let mToastT = 0;
function mToast(html, ms){ let d = $('mcToast'); if (!d) { d = document.createElement('div'); d.id = 'mcToast'; d.className = 'mc-toast'; d.setAttribute('role', 'status'); document.body.appendChild(d); }
  d.innerHTML = html; d.classList.remove('hidden'); clearTimeout(mToastT); mToastT = setTimeout(() => d.classList.add('hidden'), Math.max(8000, ms || 0)); d.onclick = () => d.classList.add('hidden'); }
function mMsg(id, t, bad){ const e = $(id); if (!e) return; e.textContent = t; e.classList.toggle('msg-bad', !!bad); clearTimeout(e._t); e._t = setTimeout(() => { e.textContent = ''; }, 8000); }
const mWhen = (iso, o) => new Date(iso).toLocaleString([], Object.assign({month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}, o || {}));
function mClsName(c){ return c ? c.name + (c.term ? ' · ' + c.term : '') : ''; }

// ----- the class list -----
function mineRender(){ const box = $('classList'); if (!box) return;
  box.innerHTML = M.classes.length ? M.classes.map(c => { const nl = lecOf(c.id).length, nc = fcOf(c).length;   // every class gets the buttons by itself, also ones added later
    return `<div class="mc-cls" data-clsbox="${esc(c.id)}"><b style="font-size:1.08rem">${esc(c.name)}</b>${c.term ? ` <span class="small muted">· ${esc(c.term)}</span>` : ''}
      <div class="mc-btns"><button class="rec" data-lecrec>🎙 Record a lecture</button><button data-leclist>📝 Lectures and notes (${nl})</button>
      <button data-fcmake>🗂️ Make flashcards</button><button data-fcgo ${nc ? '' : 'disabled'}>▶ Practice (${nc} card${nc === 1 ? '' : 's'})</button></div>
      <details class="small" style="margin-top:.4rem"><summary>More</summary><div class="row" style="margin-top:.4rem"><button data-esopen>✍️ Writing for this class (${M.essays.filter(e => e.cls === c.id).length})</button><button data-clsren>✏️ Rename</button><button class="danger" data-clsdel>Delete</button></div></details></div>`; }).join('')
    : '<p class="empty">No classes or subjects yet. Tap <b>+ Add my classes or subjects</b>.</p>';
  box.querySelectorAll('[data-clsbox]').forEach(card => { const c = M.classes.find(x => x.id === card.dataset.clsbox); if (!c) return; const B = s => card.querySelector(s);
    B('[data-lecrec]').onclick = () => recStart(c.id); B('[data-leclist]').onclick = () => lecOpenList(c.id); B('[data-fcmake]').onclick = () => fcOpen(c.id); B('[data-fcgo]').onclick = () => fcPractice(c.id); B('[data-esopen]').onclick = () => esList(c.id);
    B('[data-clsren]').onclick = () => { const v = (prompt('New name for ' + c.name, c.name) || '').trim().replace(/\s+/g, ' ').slice(0, 120); if (!v || v === c.name) return;
      const x = M.classes.find(y => y.id === c.id); if (x) { x.name = v; mTouch(x); M.cards.forEach(k => { if (k.cls === c.id && k.deck !== v) { k.deck = v; mTouch(k); } }); mSave(); mineRender(); } };
    // A class's saved lectures are never deleted with it: they move to "Lectures from removed classes".
    const del = B('[data-clsdel]'); del.onclick = () => { if (del.dataset.arm) { mRemove('classes', c.id); mineRender(); return; } del.dataset.arm = 1; const n = lecOf(c.id).length;
      del.textContent = n ? 'Tap again to delete (its ' + n + ' lecture' + (n === 1 ? '' : 's') + ' are kept)' : 'Tap again to delete'; setTimeout(() => { if (del.isConnected) { delete del.dataset.arm; del.textContent = 'Delete'; } }, 4000); }; });
  const orph = lecOf(null).length; $('lecOrphans').innerHTML = orph ? `<button data-lecorph>📝 Lectures from removed classes (${orph})</button>` : '';
  if (orph) $('lecOrphans').querySelector('button').onclick = () => lecOpenList(null);
  folderDraw(); }
$('classAdd').onclick = () => { const n = $('classNew').value.trim().replace(/\s+/g, ' ').slice(0, 120); if (!n) return;
  if (M.classes.some(c => !c.term && c.name.toLowerCase() === n.toLowerCase())) { mToast('You already have ' + esc(n) + '.'); return; }
  M.classes.push(mTouch({id: mUid(), name: n, term: ''})); mSave(); $('classNew').value = ''; mineRender(); };
$('classNew').addEventListener('keydown', e => { if (e.key === 'Enter') $('classAdd').click(); });

// ----- add many at once: what they're for, then say or type them, check, add (one question per screen) -----
const SEM_SEASONS = [['Winter', 0, 5], ['Spring', 0, 15], ['Summer', 5, 1], ['Fall', 7, 20]];   // law school terms (usual first day: month 0-11, day)
function semChoices(){ const out = [], ex = new Date((S.profile.examDate || '') + 'T09:00:00');
  if (!isNaN(ex) && ex > new Date(Date.now() - 30 * 864e5)) out.push('Bar review (' + ex.toLocaleDateString([], {month: 'long', year: 'numeric'}) + ' exam)');
  const from = new Date(Date.now() - 21 * 864e5), y = from.getFullYear(), all = [];   // a term under way for less than 3 weeks still counts
  for (let yy = y; yy <= y + 2; yy++) SEM_SEASONS.forEach(([n, m, d]) => all.push({name: n + ' ' + yy, start: new Date(yy, m, d)}));
  return out.concat(all.filter(x => x.start > from).slice(0, 3).map(x => x.name)); }
let semPick = '', semRec = null;
function semOpen(){ semSayStop(); const ch = semChoices(); semPick = ch[0];
  $('semTerms').innerHTML = [...ch, 'other'].map(n => `<button type="button" class="sem-opt" role="radio" data-sem="${esc(n)}" aria-checked="${n === semPick}">${n === 'other' ? 'Something else (type it)' : esc(n)}</button>`).join('');
  $('semTerms').querySelectorAll('[data-sem]').forEach(b => b.onclick = () => { semPick = b.dataset.sem; $('semTerms').querySelectorAll('[data-sem]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    $('semOther').classList.toggle('hidden', semPick !== 'other'); if (semPick === 'other') $('semOther').focus(); });
  $('semOther').value = ''; $('semOther').classList.add('hidden'); $('semText').value = ''; $('semMsg').textContent = '';
  $('semSay').classList.toggle('hidden', !MIC_SR); $('semSayHelp').textContent = MIC_SR ? 'Tap, say one subject, and it goes on the list. Tap again for the next one. Or type or paste them below, one per line.' : 'Type or paste them below, one per line.';
  semStep(1); $('semModal').classList.remove('hidden'); }
function semStep(n){ [1, 2, 3].forEach(i => $('semStep' + i).classList.toggle('hidden', i !== n)); }
function semClose(){ semSayStop(); $('semModal').classList.add('hidden'); }
function semTermName(){ return semPick === 'other' ? $('semOther').value.trim().replace(/\s+/g, ' ').slice(0, 40) : semPick; }
// One per line. Bullets and numbering from an AI or a copied list are taken off; headings (ending in ":") are skipped.
function semLines(text){ const seen = new Set();
  return String(text).replace(/\r/g, '').split('\n').map(l => l.trim().replace(/^(?:[-*•▪◦]\s*)?(?:\d+[.)]\s+)?/, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim())
    .filter(l => l && !/:$/.test(l) && !/^(title|semester|term|courses?|classes?|subjects?)\s*:/i.test(l)).map(l => l.slice(0, 120))
    .filter(l => { const k = l.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); }
function semSayStop(){ if (semRec) { const r = semRec; semRec = null; try { r.abort(); } catch(e) {} } const b = $('semSay'); b.textContent = '🎤 Say a subject'; b.setAttribute('aria-pressed', 'false'); }
function semSay(){ if (semRec) { semSayStop(); return; } if (!MIC_SR) return;
  const r = new MIC_SR(); semRec = r; r.lang = navigator.language || 'en-US'; r.continuous = false; r.interimResults = false;
  r.onresult = e => { let s = [...e.results].filter(x => x.isFinal).map(x => x[0].transcript.trim()).join(' ').trim().replace(/[.!?]+$/, ''); if (!s) return;
    s = s.charAt(0).toUpperCase() + s.slice(1); const ta = $('semText'); ta.value = (ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n' : '') + s;
    mMsg('semMsg', '✔ Added: ' + s + '. Tap 🎤 for the next one.'); };
  r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') mMsg('semMsg', 'Allow the microphone for this app, then try again. Or type them.', true);
    else if (e.error === 'network') mMsg('semMsg', 'Speaking needs the internet. You can type them instead.', true);
    else if (e.error === 'no-speech') mMsg('semMsg', "Didn't hear anything. Tap 🎤 and try again.", true);
    else if (e.error !== 'aborted') mMsg('semMsg', "Didn't catch that. Tap 🎤 and try again.", true); };
  r.onend = () => { if (semRec === r) semSayStop(); };
  try { r.start(); } catch(e) { semRec = null; mMsg('semMsg', "Couldn't start listening. Tap 🎤 again.", true); return; }
  $('semSay').textContent = '⏹ Listening… say one subject'; $('semSay').setAttribute('aria-pressed', 'true'); }
function semBar(){ const subs = (JURIS[J()] || JURIS.CA).essaySubjects || [], all = [...new Set([...subs, ...MBE_SUBJECTS])], ta = $('semText'), have = new Set(semLines(ta.value).map(x => x.toLowerCase()));
  const add = all.filter(s => !have.has(s.toLowerCase())); ta.value = (ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n' : '') + add.join('\n');
  mMsg('semMsg', add.length ? '✔ Added ' + add.length + ' bar exam subjects. Take out any you don\'t want.' : 'They are all on the list already.'); }
function semReview(){ semSayStop(); const term = semTermName(), lines = semLines($('semText').value);
  if (!lines.length) { mMsg('semMsg', 'Add at least one first.', true); return; }
  if (lines.length > 40) { mMsg('semMsg', 'That is ' + lines.length + ' lines. Put one class or subject on each line and take out the rest.', true); return; }
  const have = new Set(M.classes.filter(c => (c.term || '') === term).map(c => c.name.trim().toLowerCase())), add = lines.filter(l => !have.has(l.toLowerCase())), skip = lines.filter(l => have.has(l.toLowerCase()));
  $('semQ3').textContent = add.length ? `Add ${add.length === 1 ? 'this one' : 'these ' + add.length} to ${term}?` : `You already have ${lines.length === 1 ? 'this one' : 'all of these'} in ${term}.`;
  $('semList').innerHTML = (add.length ? '<ol style="margin:0;padding-left:1.3rem">' + add.map(l => `<li>${esc(l)}</li>`).join('') + '</ol>' : '') + (skip.length ? `<p class="small muted">Already there, so skipped: ${skip.map(esc).join(', ')}</p>` : '');
  $('semSave').classList.toggle('hidden', !add.length); $('semSave').textContent = '✔ Add ' + add.length; $('semSave')._add = add; $('semSave')._term = term;
  semStep(3); }
$('semAdd').onclick = semOpen; $('semCancel').onclick = semClose; $('semSay').onclick = semSay; $('semBar').onclick = semBar;
$('semNext1').onclick = () => { if (!semTermName()) { $('semOther').classList.remove('hidden'); $('semOther').focus(); return; } $('semFor').textContent = semTermName(); semStep(2); };
$('semNext2').onclick = semReview; $('semBack2').onclick = () => { semSayStop(); semStep(1); }; $('semBack3').onclick = () => semStep(2);
$('semSave').onclick = () => { const add = $('semSave')._add || [], term = $('semSave')._term || ''; if (!add.length) return;
  add.forEach(n => M.classes.push(mTouch({id: mUid(), name: n, term}))); mSave(); semClose(); showTab('classes');
  mToast('✔ Added ' + add.length + ' for ' + esc(term) + '. Each one has 🎙 Record a lecture.', 6000); };

// ----- where the lecture words are kept on this device: its own database (IndexedDB), not the small localStorage -----
const LEC_DB = 'sb_lectures';
let lecDbP = null;
function lecDb(){ if (lecDbP) return lecDbP;
  const p = lecDbP = new Promise((ok, no) => { try { const r = indexedDB.open(LEC_DB, 2);   // 2: the lectures' sound (aud, chunk)
    r.onupgradeneeded = () => { const db = r.result; ['text', 'blank', 'misc', 'aud'].forEach(n => { if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, {keyPath: 'id'}); });
      if (!db.objectStoreNames.contains('chunk')) db.createObjectStore('chunk', {keyPath: ['id', 'seg', 'part']}); };
    r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); if (lecDbP === p) lecDbP = null; }; db.onclose = () => { if (lecDbP === p) lecDbP = null; }; ok(db); };
    r.onerror = () => no(r.error || new Error('no database')); r.onblocked = () => no(new Error('database blocked')); } catch(e) { no(e); } });
  p.catch(() => { if (lecDbP === p) lecDbP = null; }); return p; }
// Every step has a time limit: a database step that never answers (it happens on some devices) must not hold up the
// next saves or the lecture sync forever. The connection is opened again for the next step.
async function lecIdb(store, mode, fn){ const p = lecDbP, db = await Promise.race([lecDb(), new Promise((ok, no) => setTimeout(() => no(new Error('database did not open')), 15e3))]).catch(e => { if (lecDbP === p || !p) lecDbP = null; throw e; });
  return new Promise((ok, no) => { let out, done = false; const end = (f, v) => { if (done) return; done = true; clearTimeout(t); f(v); };
    const t = setTimeout(() => { end(no, new Error('database step timed out')); if (lecDbP) { lecDbP.then(d => { try { d.close(); } catch(e) {} }, () => {}); lecDbP = null; } }, 20e3);
    try { const tx = db.transaction(store, mode), q = fn(tx.objectStore(store)); if (q) q.onsuccess = () => { out = q.result; };
      tx.oncomplete = () => end(ok, out); tx.onerror = () => end(no, tx.error || new Error('save failed')); tx.onabort = () => end(no, tx.error || new Error('save failed')); } catch(e) { lecDbP = null; end(no, e); } }); }
const lecGet = id => lecIdb('text', 'readonly', s => s.get(id));
const lecPut = rec => lecIdb('text', 'readwrite', s => s.put(rec));
const lecDel = id => lecIdb('text', 'readwrite', s => s.delete(id));
const lecAll = () => lecIdb('text', 'readonly', s => s.getAll());
// A deleted lecture's words are also blanked in the cloud; if that can't happen now it is remembered and done later.
function lecForget(id){ lecDel(id).catch(() => {}); audDel(id).catch(() => {}); if (syncCfg()) lecIdb('blank', 'readwrite', s => s.put({id})).then(() => lecCloudSoon()).catch(() => {}); }
function lecOf(cls){ const have = new Set(M.classes.map(c => c.id)); return M.lectures.filter(l => cls ? l.cls === cls : !have.has(l.cls)).sort((a, b) => a.start < b.start ? 1 : -1); }
const lecWords = t => (String(t || '').match(/\S+/g) || []).length;
const fmtClock = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
// Words that a removed lecture left on this device (deleted here or on a linked device) are cleared out.
async function lecPrune(){ let all; try { all = await lecAll(); } catch(e) { return; }
  for (const r of all || []) if (M.gone[r.id] && !M.lectures.some(l => l.id === r.id) && !(REC && REC.lec.id === r.id)) await lecDel(r.id).catch(() => {});
  let am = []; try { am = await audMetaAll() || []; } catch(e) {}
  for (const a of am) if (M.gone[a.id] && !M.lectures.some(l => l.id === a.id) && !(REC && REC.lec.id === a.id)) await audDel(a.id).catch(() => {}); }

// ----- recording -----
// Safeguards: every sentence is saved the moment it is heard; the screen is kept on; listening restarts by itself after
// pauses, dropouts and the app going to the background; a recording cut off by a crash or a closed app is finished from
// what was saved on the next open; a recording stops and saves by itself after 4 hours.
let REC = null;
const REC_MAX_MS = 4 * 3600e3, REC_HB = 'sb_rechb';   // heartbeat: another window of the app is recording (never synced)
const REC_FATAL = {'not-allowed': 'The microphone is blocked for this app. Allow it (tap the lock or ⓘ next to the web address › Microphone › Allow), then tap 🎙 Record a lecture again. Everything heard so far is saved.',
  'service-not-allowed': "This browser won't let the app listen. Open Study Buddy in Chrome, Edge or Safari and try again. Everything heard so far is saved.",
  'audio-capture': 'No microphone was found, or another app is using it. Everything heard so far is saved.',
  'language-not-supported': "Speech to text doesn't work in this device's language. Everything heard so far is saved."};
function lecInfo(title, html){ lecStopSpeak(); $('lecCls').textContent = ''; $('lecH').textContent = title; $('lecBody').innerHTML = `<p>${html}</p>`; $('lecModal').classList.remove('hidden'); }
async function recStart(clsId){ if (REC) { $('recModal').classList.remove('hidden'); return; }
  const c = M.classes.find(x => x.id === clsId); if (!c) return;
  if (!MIC_SR && !AUD_OK) { lecInfo("This browser can't record", "This browser can't use the microphone. Open Study Buddy in Chrome, Edge, Safari or Firefox to record a lecture. Saved lectures can be read in any browser."); return; }
  if (+(ls.get(REC_HB) || 0) > Date.now() - 15e3) { lecInfo('Already recording', 'A lecture is being recorded in another Study Buddy window on this device. Stop that one first.'); return; }
  try { await lecDb(); } catch(e) { lecInfo("Can't save recordings here", "This browser won't let Study Buddy save recordings (a private window does this). Open Study Buddy normally and try again."); return; }
  semSayStop(); lecStopSpeak(); audPlayStop();
  const d = new Date(), lec = mTouch({id: mUid(), cls: c.id, title: 'Lecture · ' + d.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'}), start: d.toISOString(), min: 0, words: 0, live: true});
  try { await lecPut({id: lec.id, text: '', savedAt: now(), live: true}); }
  catch(e) { lecInfo("Can't save recordings here", 'This device is out of room, so a recording could not be saved. Free up some space and try again.'); return; }
  M.lectures.push(lec); mSave(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  const live = $('recLive'); live.innerHTML = '<span></span><i></i>'; live.firstChild.appendChild(document.createTextNode('')); live.lastChild.appendChild(document.createTextNode('Listening… start talking and the words show up here.'));
  const clock = $('recClock'); clock.textContent = ''; clock.appendChild(document.createTextNode('0:00:00'));
  REC = {lec, cls: c.id, done: '', sess: '', interim: '', t0: Date.now(), r: null, wake: null, backoff: 0, startedAt: 0, err: '', stopping: false, finished: false, waitT: 0, saving: Promise.resolve(), saveFail: false,
    gap: !MIC_SR, mr: null, stream: null, audSaving: Promise.resolve(), am: null};
  const R = REC; $('recCls').textContent = mClsName(c); $('recMsg').textContent = ''; $('recStop').disabled = false; recState('Starting…', true);
  $('recModal').classList.remove('hidden'); REC.tick = setInterval(recTick, 1000); recTick(); recWake();
  await audOpen(R);   // the sound is saved too, so nothing is lost when live words can't be made
  if (REC !== R || R.stopping) return;
  if (!MIC_SR && !R.am) { REC = null; clearInterval(R.tick); ls.del(REC_HB); $('recModal').classList.add('hidden'); mRemove('lectures', lec.id); lecDel(lec.id).catch(() => {});
    lecInfo('The microphone is blocked', 'Allow the microphone for this app (tap the lock or ⓘ next to the web address › Microphone › Allow), then tap 🎙 Record a lecture again.'); return; }
  if (MIC_SR) recListen(); else { recState('Recording the sound', true); recSay("This browser can't show the words while you record. The sound is being saved: after you stop, tap 📝 Turn the sound into words."); recDraw(); } }
function recState(t, on){ const R = REC, snd = R && R.am && !R.audDead; if (!on && snd && !(R && R.stopping)) { t = 'Recording the sound'; on = true; }
  $('recState').textContent = t; document.querySelector('#recH .rec-dot').classList.toggle('off', !on); }
const recSnd = () => REC && REC.am && !REC.audDead;   // the sound is still being saved
function recSay(t, bad){ const m = $('recMsg'); if (m.textContent !== t) m.textContent = t; m.classList.toggle('msg-bad', !!bad); }
// Some Android phones send each sentence again with all the earlier ones in front of it: keep the longer one, never the same words twice.
function recMergeSess(a, b){ b = String(b || '').trim(); if (!b) return a; if (!a) return b; const n = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return n(b).startsWith(n(a)) ? b : a + ' ' + b; }
const recCat = (a, b) => { b = String(b || '').trim(); return !b ? a : !a ? b : a + '\n\n' + b; };   // a pause starts a new paragraph
const recText = R => recCat(R.done, R.sess);
function recDraw(){ const R = REC; if (!R) return; const live = $('recLive'), t = recText(R);
  live.firstChild.firstChild.data = t.length > 1500 ? '…' + t.slice(-1500) : t; live.lastChild.firstChild.data = R.interim ? (t ? ' ' : '') + R.interim : (t ? '' : MIC_SR ? 'Listening… start talking and the words show up here.' : '🔊 Recording the sound…');
  live.scrollTop = live.scrollHeight; }
function recSave(){ const R = REC; if (!R) return; const rec = {id: R.lec.id, text: recText(R), savedAt: now(), live: true};
  R.saving = R.saving.then(() => lecPut(rec)).then(() => { if (R.saveFail) { R.saveFail = false; recSay(''); } })
    .catch(() => { R.saveFail = true; recSay("Couldn't save on this device (it may be full). Keep this screen open: when you stop, the words are shown so you can copy them.", true); }); }
function recTick(){ const R = REC; if (!R) return; const ms = Date.now() - R.t0; $('recClock').firstChild.data = fmtClock(ms / 1000); ls.set(REC_HB, String(Date.now()));
  if (!R.wake && !document.hidden) recWake();
  if (R.mr && !R.stopping && Date.now() - R.segT0 >= AUD_SEG_MS) audSeg(R);   // a new piece every few minutes: each piece plays on its own, so a cut-off loses little
  if (ms >= REC_MAX_MS && !R.stopping) { R.auto = true; recStop(); } }
function recWake(){ const R = REC; if (!R || R.wakeAsk || !('wakeLock' in navigator) || document.hidden) return; R.wakeAsk = true;
  navigator.wakeLock.request('screen').then(w => { R.wakeAsk = false; if (REC !== R) { w.release().catch(() => {}); return; } R.wake = w; w.addEventListener('release', () => { if (R.wake === w) R.wake = null; }); }).catch(() => { R.wakeAsk = false; }); }
function recListen(){ const R = REC; if (!R || R.stopping || R.fatal || R.r) return; clearTimeout(R.waitT);
  if (!navigator.onLine) { R.gap = true; recState('Waiting for the internet…', false);
    recSay(recSnd() ? 'No internet, so no live words right now. The sound is still being saved, so nothing is lost: after you stop, tap 📝 Turn the sound into words. Live words come back by themselves when you are online.'
      : 'Turning speech into words needs the internet. Recording picks up again by itself when you are back online. Everything so far is saved.'); return; }
  const r = new MIC_SR(); R.r = r; r.lang = navigator.language || 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
  r.onstart = () => { if (REC === R && R.r === r) { recState('Recording', true); if (!R.saveFail) recSay(''); } };
  r.onresult = e => { if (REC !== R || R.r !== r) return; let interim = '', heard = false;
    for (let i = e.resultIndex; i < e.results.length; i++) { const res = e.results[i], said = (res[0] && res[0].transcript || '').trim(); if (!said) continue;
      if (res.isFinal) { R.sess = recMergeSess(R.sess, said); heard = true; } else interim += (interim ? ' ' : '') + said; }
    R.interim = interim; recDraw(); if (heard) { R.backoff = 0; recSave(); } };
  r.onerror = e => { if (REC !== R || R.r !== r) return; R.err = e.error || ''; if (REC_FATAL[R.err]) { R.fatal = true; R.gap = true; recState('Stopped listening', false);
      recSay(recSnd() ? 'Live words stopped on this device, but the sound is still being saved, so nothing is lost. After you stop, tap 📝 Turn the sound into words.' : REC_FATAL[R.err], !recSnd()); } };
  r.onend = () => { if (REC !== R || R.r !== r) return; R.r = null; if (document.hidden) R.gap = true;   // the device stopped listening while the app was out of sight
    R.done = recCat(R.done, recCat(R.sess, R.interim)); R.sess = ''; R.interim = ''; recDraw(); recSave();   // words not yet final are kept too
    if (R.stopping) { recFinish(); return; } if (R.fatal) return;
    const quick = Date.now() - R.startedAt < 4000; R.backoff = quick ? Math.min(8000, (R.backoff || 250) * 2) : 0;
    if (!navigator.onLine) { recListen(); return; }
    if (R.backoff >= 4000) { R.gap = true; recState(document.hidden ? 'Paused' : 'Trying to listen again…', false); if (!R.saveFail) recSay(document.hidden ? 'Listening starts again when Study Buddy is back on the screen.' : 'Having trouble hearing. Still trying by itself. Everything so far is saved.'); }
    R.err = ''; R.waitT = setTimeout(recListen, R.backoff || 120); };
  R.startedAt = Date.now(); R.err = '';
  try { r.start(); } catch(e) { R.r = null; R.backoff = Math.min(8000, (R.backoff || 250) * 2); R.waitT = setTimeout(recListen, R.backoff); } }
function recStop(){ const R = REC; if (!R || R.stopping) return; R.stopping = true; clearTimeout(R.waitT); recState('Saving…', false); $('recStop').disabled = true;
  if (R.r) { try { R.r.stop(); } catch(e) {} R.stopT = setTimeout(() => { if (REC === R && !R.finished) { const r = R.r; R.r = null; try { r && r.abort(); } catch(e) {} R.done = recCat(R.done, recCat(R.sess, R.interim)); R.sess = R.interim = ''; recFinish(); } }, 2500); }
  else recFinish(); }
async function recFinish(){ const R = REC; if (!R || R.finished) return; R.finished = true; clearTimeout(R.stopT); clearTimeout(R.waitT); clearInterval(R.tick);
  R.done = recCat(R.done, recCat(R.sess, R.interim)); R.sess = R.interim = '';
  try { R.wake && R.wake.release().catch(() => {}); } catch(e) {}
  await R.saving.catch(() => {}); await audClose(R); REC = null; ls.del(REC_HB); $('recModal').classList.add('hidden'); $('recStop').disabled = false;
  await lecFinal(R.lec.id, R.done.trim(), Date.now() - R.t0, {cls: R.cls, start: R.lec.start, title: R.lec.title, auto: R.auto, sound: !!(R.am && R.am.bytes), gap: R.gap}); }
// Finish a lecture: save its words, fill in its length and word count, show it. Used by Stop and by the cut-off check.
async function lecFinal(id, text, ms, o){ o = o || {}; let l = M.lectures.find(x => x.id === id);
  if (!text && !o.sound) { if (l) mRemove('lectures', id); lecDel(id).catch(() => {}); if (current === 'classes') mineRender(); if (!o.quiet) mToast('Nothing was heard, so no lecture was saved.', 6000); return; }
  let saved = true; try { await lecPut({id, text, savedAt: now(), live: false}); } catch(e) { saved = false; }
  l = M.lectures.find(x => x.id === id);   // the list may have been refreshed by a sync meanwhile
  if (!l) { l = {id, cls: o.cls, title: o.title || 'Lecture', start: o.start || now()}; M.lectures.push(l); delete M.gone[id]; }   // removed elsewhere while recording: words are never thrown away
  Object.assign(l, {live: false, min: Math.max(1, Math.round(ms / 60000)), words: lecWords(text), textAt: now()}); if (o.sound) l.needWords = !text || !!o.gap; mTouch(l); mSave();
  if (o.sound) audMetaSet(id, {gap: !!o.gap, rec: false}).catch(() => {});
  if (current === 'classes') mineRender(); folderSoon();
  if (o.quiet) return;
  if (!saved) { lecShow(l, text, '⚠ This device is out of room, so these words could not be saved. Tap 📋 Copy and paste them somewhere safe (an email to yourself or a note).'); return; }
  const sn = !o.sound ? '' : !text ? ' No words yet, but the sound is saved on this device. Tap 📝 Turn the sound into words below.' : o.gap ? ' Part of the lecture had no live words, but the sound is saved. Tap 📝 Turn the sound into words below to get the whole lecture.' : '';
  await lecOpen(id, (o.auto ? 'Stopped by itself after 4 hours and saved.' : '✔ Saved.') + sn); lecCloudSoon(); }
// A recording that was cut off (the app or the phone closed while recording) is finished from what was saved.
async function lecRecover(){ if (REC) return; if (+(ls.get(REC_HB) || 0) > Date.now() - 15e3) { setTimeout(lecRecover, 20e3); return; } let n = 0;   // fresh heartbeat: maybe another window is recording; look again soon
  for (const l of M.lectures.filter(x => x.live)) { let rec; try { rec = await lecGet(l.id); } catch(e) { return; }
    if (!rec || !rec.live) continue;   // being recorded on another device
    const am = await audMetaGet(l.id).catch(() => null), snd = !!(am && am.bytes), end = Math.max(new Date(rec.savedAt) - 0, am && am.savedAt ? new Date(am.savedAt) - 0 : 0);
    await lecFinal(l.id, (rec.text || '').trim(), end - new Date(l.start), {quiet: true, cls: l.cls, start: l.start, title: l.title, sound: snd, gap: snd}); if ((rec.text || '').trim() || snd) n++; }
  // words of a cut-off recording whose details went missing here (for example a restore in between) get their details back
  let all = []; try { all = await lecAll() || []; } catch(e) {}
  for (const r of all) { if (!r.live || M.lectures.some(l => l.id === r.id) || M.gone[r.id] || !(r.text || '').trim()) continue;
    const t0 = new Date(r.savedAt || Date.now()); await lecFinal(r.id, r.text.trim(), 60e3, {quiet: true, cls: null, start: t0.toISOString(), title: 'Lecture · ' + t0.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'})}); n++; }
  let am = []; try { am = await audMetaAll() || []; } catch(e) {}
  for (const a of am) { if (!a.rec || !a.bytes || M.lectures.some(l => l.id === a.id) || M.gone[a.id]) continue;   // sound of a cut-off recording whose details went missing
    const t0 = new Date(a.start || a.savedAt || Date.now()); await lecFinal(a.id, '', new Date(a.savedAt || Date.now()) - t0, {quiet: true, cls: a.cls || null, start: t0.toISOString(), title: 'Lecture · ' + t0.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'}), sound: true, gap: true}); n++; }
  ls.del(REC_HB); if (n) mToast('A lecture recording was cut off when the app closed. Everything heard until then was saved under its class.', 9000); }
$('recStop').onclick = recStop;
document.addEventListener('visibilitychange', () => { const R = REC; if (!R || document.hidden) return; recWake(); audRevive(R); if (!R.r && !R.stopping && !R.fatal) { R.backoff = 0; recListen(); } });
window.addEventListener('online', () => { const R = REC; if (R && !R.r && !R.stopping && !R.fatal) { R.backoff = 0; recListen(); } });
window.addEventListener('beforeunload', e => { if (REC) { recSave(); try { REC.mr && REC.mr.state === 'recording' && REC.mr.requestData(); } catch(x) {} e.preventDefault(); e.returnValue = ''; } });

// ----- reading saved lectures, and the class's notes -----
let lecSpeakTok = 0;
function lecStopSpeak(){ lecSpeakTok++; try { speechSynthesis.cancel(); } catch(e) {} const b = document.querySelector('[data-lecread]'); if (b) b.textContent = '🗣 Read aloud'; }
// Long text is read in short pieces, one after another (browsers stop reading one very long piece part way).
function lecChunks(t){ const out = []; let cur = '';
  for (const w of String(t).split(/\s+/)) { if (!w) continue; if (cur && (cur + ' ' + w).length > 200) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    if (/[.!?]$/.test(w) && cur.length > 60) { out.push(cur); cur = ''; } }
  if (cur) out.push(cur); return out; }
function lecRead(text, btn){ if (btn.textContent.startsWith('⏹')) { lecStopSpeak(); return; } lecStopSpeak();
  if (!window.speechSynthesis) { mToast('This browser cannot read out loud.', 6000); return; }
  const tok = lecSpeakTok, parts = lecChunks(text); let i = 0; btn.textContent = '⏹ Stop reading';
  const next = () => { if (tok !== lecSpeakTok) return; if (i >= parts.length) { btn.textContent = '🗣 Read aloud'; return; }
    const u = new SpeechSynthesisUtterance(parts[i++]); u.rate = .95; u.onend = next; u.onerror = () => { if (tok === lecSpeakTok) btn.textContent = '🗣 Read aloud'; }; speechSynthesis.speak(u); };
  next(); }
function lecClsName(cls){ const c = M.classes.find(x => x.id === cls); return c ? mClsName(c) : 'Removed class'; }
function lecOpenList(cls){ lecStopSpeak(); $('lecBody').dataset.lec = ''; const list = lecOf(cls), c = cls && M.classes.find(x => x.id === cls);
  $('lecCls').textContent = c ? (c.term || '') : ''; $('lecH').textContent = c ? c.name : 'Lectures from removed classes';
  $('lecBody').innerHTML = (c ? '<button class="rec big" data-lecnew>🎙 Record a lecture</button>' : '') + (list.length ? list.map(l => `<button style="text-align:left" data-lecone="${esc(l.id)}"><b>${esc(l.title || 'Lecture')}</b><br><span class="small muted">${esc(mWhen(l.start))}${l.live ? ' · being recorded' : ' · ' + (l.min || 0) + ' min · ' + (l.words || 0).toLocaleString() + ' words'}${l.cards ? ' · cards made ✓' : ''}</span></button>`).join('') : '<p class="empty">No lectures yet.</p>')
    + (c && (c.notes || '').trim() ? '<details><summary><b>📒 My notes for this class</b></summary><div class="lec-text" data-lecnotes></div><div class="row"><button data-notescopy>📋 Copy</button></div></details>' : '');
  const nb = $('lecBody').querySelector('[data-lecnew]'); if (nb) nb.onclick = () => { $('lecModal').classList.add('hidden'); recStart(cls); };
  const nt = $('lecBody').querySelector('[data-lecnotes]'); if (nt) { nt.textContent = c.notes; $('lecBody').querySelector('[data-notescopy]').onclick = () => copyText(c.notes).then(() => mToast('✔ Copied.')); }
  $('lecBody').querySelectorAll('[data-lecone]').forEach(b => b.onclick = () => lecOpen(b.dataset.lecone));
  $('lecModal').classList.remove('hidden'); }
async function lecOpen(id, note){ const l = M.lectures.find(x => x.id === id); if (!l) return; let rec = null, am = null; try { rec = await lecGet(id); } catch(e) {}
  if (!(REC && REC.lec.id === id)) am = await audMetaGet(id).catch(() => null); if (am && !am.bytes) am = null;
  if (rec && !rec.live && (rec.text || am)) { lecShow(l, rec.text || '', note, am); return; }
  if (REC && REC.lec.id === id) { $('lecModal').classList.add('hidden'); $('recModal').classList.remove('hidden'); return; }
  lecShow(l, null, l.live ? 'This lecture is still being recorded on another device. The words come here after it is stopped and your devices sync.'
    : l.needWords && !l.words ? "This lecture's words haven't been made yet. Its sound is on the device that recorded it: open the lecture there and tap 📝 Turn the sound into words."
    : syncCfg() ? 'The words are coming from your other device. Check again in a minute (both devices need to be online).' : "The words for this lecture aren't on this device.");
  if (syncCfg() && !l.live) lecCloudSoon(200, true); }
function lecShow(l, text, note, am){ lecStopSpeak(); audPlayStop(); $('lecBody').dataset.lec = text == null ? 'wait:' + l.id : l.id; $('lecCls').textContent = lecClsName(l.cls); $('lecH').textContent = l.title || 'Lecture';
  $('lecBody').innerHTML = (note ? `<p class="small" style="${/^⚠/.test(note) ? 'color:var(--bad);font-weight:700' : ''}">${esc(note)}</p>` : '') + `<p class="small muted" style="margin:0">${esc(mWhen(l.start, {weekday: 'short'}))}${text != null ? ' · ' + (l.min || 0) + ' min · ' + lecWords(text).toLocaleString() + ' words' : ''}</p>`
    + (text ? `<div class="lec-text" tabindex="0" aria-label="The lecture's words"></div><div class="row"><button data-leccopy>📋 Copy</button><button data-lecread>🗣 Read aloud</button><button data-leccards>🗂️ Make flashcards from it</button></div>` : '')
    + (am ? `<div class="stack" id="lecSnd" style="border-top:1px solid var(--line);padding-top:.6rem"></div>` : '')
    + `<div class="row"><button data-lecren>✏️ Rename</button><button class="danger" data-lecdel>🗑 Delete</button><button data-lecback>← All lectures</button></div>`;
  const B = s => $('lecBody').querySelector(s);
  if (am) audDraw(l, am, !text);
  if (text) { B('.lec-text').textContent = text; B('[data-leccopy]').onclick = () => copyText(text).then(() => mToast('✔ Copied. You can paste it into your AI to make notes or flashcards.', 6000)); B('[data-lecread]').onclick = e => lecRead(text, e.currentTarget);
    const mc = B('[data-leccards]'); if (M.classes.some(c => c.id === l.cls)) mc.onclick = () => { $('lecModal').classList.add('hidden'); fcOpen(l.cls, 'lecture:' + l.id); }; else mc.remove(); }
  B('[data-lecback]').onclick = () => lecOpenList(M.classes.some(c => c.id === l.cls) ? l.cls : null);
  B('[data-lecren]').onclick = () => { const h = $('lecH'), inp = document.createElement('input'); inp.type = 'text'; inp.value = l.title || ''; inp.maxLength = 80; inp.setAttribute('aria-label', 'Lecture name'); inp.style.width = '100%';
    const ok = document.createElement('button'); ok.className = 'primary'; ok.textContent = 'Save name'; h.textContent = ''; h.append(inp, ok); inp.focus();
    const done = () => { const v = inp.value.trim().slice(0, 80); const x = M.lectures.find(y => y.id === l.id); if (v && x) { x.title = v; mTouch(x); mSave(); if (current === 'classes') mineRender(); folderSoon(); } lecShow(x || l, text, '', am); };
    ok.onclick = done; inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(); }); };
  const del = B('[data-lecdel]'); del.onclick = () => { if (!del.dataset.arm) { del.dataset.arm = 1; del.textContent = 'Tap again to delete for good'; setTimeout(() => { if (del.isConnected) { delete del.dataset.arm; del.textContent = '🗑 Delete'; } }, 4000); return; }
    lecStopSpeak(); const cls = l.cls; mRemove('lectures', l.id); lecForget(l.id); if (current === 'classes') mineRender(); lecOpenList(M.classes.some(c => c.id === cls) ? cls : null); mToast('Lecture deleted.', 4000); };
  $('lecModal').classList.remove('hidden'); }
$('lecClose').onclick = () => { lecStopSpeak(); audPlayStop(); $('lecModal').classList.add('hidden'); };
function lecInit(){ lecDb().then(() => lecRecover()).then(() => lecPrune()).catch(() => {}); }
/*__SOUND__*/

// ===================== FLASHCARDS FOR A CLASS, FROM HER OWN AI =====================
// No paid AI inside the app: the app writes the request, her own AI chatbot (Claude or another) writes the cards, and the
// answer is pasted back. Starter cards from the class's name and description; then NEW cards from one lecture (its saved
// words) or from notes, with the cards the class already has listed so the AI doesn't repeat them. Pasted cards that match
// one already there are skipped. The AI's study notes are kept on the class.
const fcKey = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function fcOf(c){ return M.cards.filter(x => x.cls === c.id); }
let FC = null;   // {cls, from: 'starter' | 'lecture:<id>' | 'notes', info, lecText}
function fcCourse(){ return FC && M.classes.find(c => c.id === FC.cls); }
function fcStep(n){ [1, 2, 3, 4, 5].forEach(i => $('fcStep' + i).classList.toggle('hidden', i !== n)); }
function fcOpen(cls, pick){ const c = M.classes.find(x => x.id === cls); if (!c) return; semSayStop();
  FC = {cls, from: pick || (fcOf(c).length ? '' : 'starter'), info: '', lecText: ''};
  const lecs = lecOf(cls).filter(l => !l.live).slice(0, 8); if (pick && pick.startsWith('lecture:') && !lecs.some(l => 'lecture:' + l.id === pick)) { const l = M.lectures.find(x => 'lecture:' + x.id === pick); if (l) lecs.unshift(l); }
  const opts = [['starter', fcOf(c).length ? '🌱 More starter cards for this class' : '🌱 Starter cards for this class']]
    .concat(lecs.map(l => ['lecture:' + l.id, '🎙 ' + (l.title || 'Lecture') + (l.cards ? ' (cards made ✓)' : '')]), [['notes', '✍️ My own notes or outline (type or paste them)']]);
  if (!FC.from) { const fresh = lecs.find(l => !l.cards); FC.from = fresh ? 'lecture:' + fresh.id : 'starter'; }
  $('fcFrom').innerHTML = opts.map(([v, lbl]) => `<button type="button" class="sem-opt" role="radio" data-fc="${esc(v)}" aria-checked="${v === FC.from}">${esc(lbl)}</button>`).join('');
  $('fcFrom').querySelectorAll('[data-fc]').forEach(b => b.onclick = () => { FC.from = b.dataset.fc; $('fcFrom').querySelectorAll('[data-fc]').forEach(x => x.setAttribute('aria-checked', String(x === b))); });
  $('fcCls').textContent = mClsName(c); $('fcAnswer').value = ''; $('fcPrompt').value = ''; $('fcPreview').innerHTML = ''; $('fcMsg2').textContent = ''; $('fcCopyMsg').textContent = '';
  fcStep(1); $('fcModal').classList.remove('hidden'); }
async function fcNext1(){ const c = fcCourse(); if (!c) return;
  if (FC.from === 'starter') { $('fcH2').textContent = 'What is this class or subject about?'; $('fcHelp2').textContent = 'A sentence or two, or paste the description from the syllabus or your bar course outline. It helps your AI make the right cards. You can leave it empty.';
    $('fcInfo').value = c.about || ''; $('fcInfo').placeholder = 'For example: California community property: characterizing assets, quasi-community property, and division at divorce and death'; fcStep(2); return; }
  if (FC.from === 'notes') { $('fcH2').textContent = 'Type or paste your notes'; $('fcHelp2').textContent = 'Notes from class, an outline, or a study guide. New cards are made from these only.'; $('fcInfo').value = ''; $('fcInfo').placeholder = 'Your notes'; fcStep(2); return; }
  const id = FC.from.slice(8); let rec = null; try { rec = await lecGet(id); } catch(e) {}
  if (!rec || !rec.text || rec.live) { mToast("This lecture's words aren't on this device yet. Try again after your devices sync.", 8000); if (syncCfg()) lecCloudSoon(200, true); return; }
  FC.lecText = rec.text; fcMakePrompt(); fcStep(3); }
function fcNext2(){ const v = $('fcInfo').value.trim(), c = fcCourse(); if (!c) return;
  if (FC.from === 'notes' && !v) { mMsg('fcMsg2', 'Type or paste your notes first.', true); return; }
  if (FC.from === 'starter' && v !== (c.about || '')) { c.about = v.slice(0, 4000); mTouch(c); mSave(); }
  FC.info = v; fcMakePrompt(); fcStep(3); }
function fcMakePrompt(){ const c = fcCourse(), have = fcOf(c).map(x => x.front).slice(-300), l = FC.from.startsWith('lecture:') && M.lectures.find(x => x.id === FC.from.slice(8));
  $('fcMade').innerHTML = 'Made from: <b>' + esc(FC.from === 'starter' ? 'Starter cards' : FC.from === 'notes' ? 'My notes' : l ? (l.title || 'Lecture') + ' (' + new Date(l.start).toLocaleDateString([], {month: 'short', day: 'numeric'}) + ')' : 'A lecture') + '</b>';
  $('fcCopyHelp').textContent = 'Paste it into Claude (or ChatGPT) and send.' + (have.length ? ' It already lists your ' + fcOf(c).length + ' ' + c.name + ' cards, so it only makes new ones.' : '');
  let src = FC.from === 'starter' ? 'Make starter flashcards on the most important rules and ideas of this subject, the ones I need first.'
    : FC.from === 'notes' ? 'Make flashcards only from these notes of mine:\n"""\n' + FC.info + '\n"""'
    : 'Make flashcards only from what was taught in this lecture' + (l ? ' (' + (l.title || 'lecture') + ', ' + new Date(l.start).toLocaleDateString() + ')' : '') + '. The words were written down by speech-to-text, so some words may be wrong; use the meaning.\n"""\n' + FC.lecText + '\n"""';
  $('fcPrompt').value = 'Please make flashcards for my law studies, for my Study Buddy app.\nClass or subject: ' + c.name + (c.term ? ' (' + c.term + ')' : '') + (c.about ? '\nAbout it: ' + c.about : '') + '\n\n' + src
    + '\n\nFor rules of law, put the rule on the answer side in the words a bar grader expects, with its elements. Only use rules you are sure of; do not make up cases or citations.'
    + '\n\nUse exactly this format and nothing else:\nCards:\nquestion | answer\n(one card per line, with | between the question and the answer, 15 to 40 cards)\nNotes:\n- (5 to 15 short study notes, one per line)'
    + (have.length ? '\n\nI already have these cards. Do not repeat them or ask the same thing again:\n' + have.map(f => '- ' + f).join('\n') : ''); }
// The AI's answer: lines with | are cards (a table works too), lines under "Notes:" are notes. Headings and table borders are skipped.
function fcParse(text){ const cards = [], notes = []; let part = '';
  for (let raw of String(text).replace(/\r/g, '').split('\n')) { let l = raw.trim().replace(/\*\*/g, ''); if (!l) continue;
    const head = l.replace(/^#+\s*/, '').replace(/:$/, '').trim().toLowerCase(); if (/^(cards?|flash ?cards?)$/.test(head)) { part = 'cards'; continue; } if (/^(notes?|study notes?)$/.test(head)) { part = 'notes'; continue; }
    if (/^\|?[\s:-]+\|[\s|:-]*$/.test(l)) continue;   // table border
    if (l.includes('|')) { const cells = l.replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim()); const front = cells[0].replace(/^(?:[-*•]\s*)?(?:\d+[.)]\s+)?/, '').replace(/^(q|question)\s*[:.]\s*/i, '').trim(), back = cells.slice(1).join(' | ').replace(/^(a|answer)\s*[:.]\s*/i, '').trim();
      if (front && back && !(/^question$/i.test(front) && /^answer$/i.test(back))) cards.push({front: front.slice(0, 500), back: back.slice(0, 2000)}); continue; }
    if (part === 'notes') notes.push(l.replace(/^(?:[-*•]\s*)?(?:\d+[.)]\s+)?/, '').slice(0, 1000)); }
  return {cards, notes}; }
function fcReview(){ const c = fcCourse(); if (!c) return null; const r = fcParse($('fcAnswer').value), have = new Set(fcOf(c).map(x => fcKey(x.front))), seen = new Set();
  const fresh = r.cards.filter(x => { const k = fcKey(x.front); if (!k || have.has(k) || seen.has(k)) return false; seen.add(k); return true; }), old = r.cards.filter(x => have.has(fcKey(x.front))).length;
  $('fcPreview').innerHTML = !$('fcAnswer').value.trim() ? '' : !r.cards.length ? '<span style="color:var(--bad)">No cards found. Each card needs a | between the question and the answer. Paste the whole answer.</span>'
    : `<b>${fresh.length} new card${fresh.length === 1 ? '' : 's'}</b>${old ? ` · ${old} you already had ${old === 1 ? 'was' : 'were'} skipped` : ''}${r.notes.length ? ` · ${r.notes.length} note${r.notes.length === 1 ? '' : 's'}` : ''}` + (fresh[0] ? `<br><span class="muted">First: ${esc(fresh[0].front)}</span>` : '');
  $('fcSave').textContent = fresh.length ? '✔ Add ' + fresh.length + ' card' + (fresh.length === 1 ? '' : 's') : r.notes.length ? '✔ Add the notes' : '✔ Add these cards';
  return {fresh, notes: r.notes}; }
function fcSave(){ const c = fcCourse(), r = fcReview(); if (!c || !r) return; if (!r.fresh.length && !r.notes.length) { if (!$('fcAnswer').value.trim()) $('fcPreview').innerHTML = '<span style="color:var(--bad)">Paste your AI\'s answer first.</span>'; return; }
  const from = FC.from; r.fresh.forEach(x => M.cards.push(mTouch({id: mUid(), deck: c.name, cls: c.id, front: x.front, back: x.back, box: 1, next: null, from})));
  const l = from.startsWith('lecture:') && M.lectures.find(x => x.id === from.slice(8)); if (l) { l.cards = true; mTouch(l); }
  if (r.notes.length) { const label = from === 'starter' ? 'Starter notes' : l ? (l.title || 'Lecture') : 'From my notes'; c.notes = ((c.notes || '') + (c.notes ? '\n\n' : '') + label + ' (' + new Date().toLocaleDateString() + ')\n' + r.notes.map(n => '• ' + n).join('\n')).slice(-200000); }
  mTouch(c); mSave(); $('fcModal').classList.add('hidden'); FC = null; mineRender(); folderSoon();
  mToast('✔ Added ' + r.fresh.length + ' flashcard' + (r.fresh.length === 1 ? '' : 's') + ' to ' + esc(c.name) + (r.notes.length ? ', and the notes' : '') + '. Tap ▶ Practice on the class.', 8000); }
// Practice: first tick which parts to cover (starter cards, each lecture, notes, other cards). Remembered per class on this device.
function fcParts(c){ const groups = new Map(); fcOf(c).forEach(x => { const f = x.from || 'other'; if (!groups.has(f)) groups.set(f, []); groups.get(f).push(x.id); });
  const name = f => { if (f === 'starter') return '🌱 Starter cards'; if (f === 'notes') return '✍️ From my notes'; if (f.startsWith('lecture:')) { const l = M.lectures.find(x => x.id === f.slice(8)); return '🎙 ' + (l ? (l.title || 'Lecture') : 'A deleted lecture'); } return '🗂️ Other cards'; };
  const order = f => f === 'starter' ? '0' : f.startsWith('lecture:') ? '1' + ((M.lectures.find(x => x.id === f.slice(8)) || {}).start || '') : f === 'notes' ? '2' : '3';
  return [...groups.entries()].sort((a, b) => order(a[0]) < order(b[0]) ? -1 : 1).map(([f, ids]) => ({f, ids, name: name(f)})); }
function fcPractice(cls){ const c = M.classes.find(x => x.id === cls); if (!c || !fcOf(c).length) return; FC = {cls, from: ''};
  const parts = fcParts(c), off = (() => { try { return JSON.parse(ls.get('sb_fcoff_' + c.id) || '[]'); } catch(e) { return []; } })();
  $('fcCls').textContent = mClsName(c); $('fcH5').textContent = '▶ Practice ' + c.name + ': which parts?';
  $('fcParts').innerHTML = parts.map(p => `<label class="chk"><input type="checkbox" data-fcpart="${esc(p.f)}" ${off.includes(p.f) ? '' : 'checked'}><span>${esc(p.name)} <span class="small muted">(${p.ids.length} card${p.ids.length === 1 ? '' : 's'})</span></span></label>`).join('')
    + (parts.length > 1 ? '<div class="row"><button type="button" data-fcall="1">Tick all</button><button type="button" data-fcall="0">Untick all</button></div>' : '');
  $('fcParts').querySelectorAll('[data-fcall]').forEach(b => b.onclick = () => $('fcParts').querySelectorAll('[data-fcpart]').forEach(x => { x.checked = b.dataset.fcall === '1'; }));
  $('fcMsg5').textContent = ''; $('fcGo')._parts = parts; fcStep(5); $('fcModal').classList.remove('hidden'); }
function fcGo(){ const c = fcCourse(); if (!c) return; const parts = $('fcGo')._parts || [], on = new Set([...$('fcParts').querySelectorAll('[data-fcpart]:checked')].map(x => x.dataset.fcpart));
  const ids = new Set(parts.filter(p => on.has(p.f)).flatMap(p => p.ids)); if (!ids.size) { mMsg('fcMsg5', 'Tick at least one part.', true); return; }
  ls.set('sb_fcoff_' + c.id, JSON.stringify(parts.filter(p => !on.has(p.f)).map(p => p.f)));
  $('fcModal').classList.add('hidden'); FC = null; mcStart(c, ids); }
$('fcNext1').onclick = fcNext1; $('fcNext2').onclick = fcNext2; $('fcNext3').onclick = () => { fcStep(4); fcReview(); setTimeout(() => $('fcAnswer').focus(), 30); };
$('fcBack2').onclick = () => fcStep(1); $('fcBack3').onclick = () => fcStep(FC && (FC.from === 'starter' || FC.from === 'notes') ? 2 : 1); $('fcBack4').onclick = () => fcStep(3);
$('fcCancel').onclick = () => { $('fcModal').classList.add('hidden'); FC = null; };
$('fcCopy').onclick = () => copyText($('fcPrompt').value).then(ok => mMsg('fcCopyMsg', ok === false ? 'Could not copy. Open "See the words", select all and copy.' : '✔ Copied. Now paste it in your AI app and send.', ok === false));
$('fcAnswer').addEventListener('input', fcReview); $('fcSave').onclick = fcSave; $('fcGo').onclick = fcGo; $('fcCancel5').onclick = () => { $('fcModal').classList.add('hidden'); FC = null; };
// The practice box (Leitner boxes: 1 = every day ... 5 = every 2 weeks). Cards due first, then the rest.
const MC_BOX_DAYS = [0, 1, 2, 4, 7, 14];
let mcDeck = [], mcI = 0, mcFlipped = false, mcCls = null;
function mcStart(c, ids){ mcCls = c.id; const pool = M.cards.filter(x => ids.has(x.id)), due = pool.filter(x => !x.next || x.next <= today());
  mcDeck = (due.length ? due : pool).sort(() => Math.random() - .5); mcI = 0; showTab('classes'); $('mcPracticeH').textContent = '▶ ' + c.name; $('mcPractice').classList.remove('hidden'); mcShow(); $('mcPractice').scrollIntoView({behavior: 'smooth', block: 'start'}); }
function mcShow(){ mcFlipped = false; if (mcI >= mcDeck.length) { $('mcFace').textContent = '🎉 All done for now!'; $('mcBtns').innerHTML = '<button class="primary" id="mcAgain">Practice again</button>'; $('mcAgain').onclick = () => { const c = M.classes.find(x => x.id === mcCls); if (c) fcPractice(c.id); }; $('mcLeft').textContent = ''; return; }
  const c = mcDeck[mcI]; $('mcFace').textContent = c.front; $('mcBtns').innerHTML = '<button id="mcFlip" class="primary big">Show answer</button>'; $('mcFlip').onclick = mcFlip; $('mcLeft').textContent = (mcDeck.length - mcI) + ' left'; }
function mcFlip(){ if (mcI >= mcDeck.length) return; mcFlipped = true; const c = mcDeck[mcI]; $('mcFace').textContent = c.back;
  $('mcBtns').innerHTML = '<button class="danger big" id="mcMiss">✗ Missed it</button><button class="primary big" id="mcGot">✓ Got it</button>'; $('mcMiss').onclick = () => mcGrade(false); $('mcGot').onclick = () => mcGrade(true); }
function mcGrade(ok){ const c = M.cards.find(x => x.id === mcDeck[mcI].id); if (c) { c.box = ok ? Math.min(5, (c.box || 1) + 1) : 1; c.next = dstr(new Date(Date.now() + MC_BOX_DAYS[c.box] * 864e5)); mTouch(c); mSave(); }
  if (!ok) mcDeck.push(mcDeck[mcI]); mcI++; mcShow(); }
$('mcFace').onclick = () => { if (!mcFlipped) mcFlip(); };
$('mcFace').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !mcFlipped) { e.preventDefault(); mcFlip(); } });
$('mcPracticeX').onclick = () => { $('mcPractice').classList.add('hidden'); mineRender(); };

// ===================== WRITING HELPER (Essays tab, and each class) =====================
// Eric 2026-12-17 (Study Buddy core rule): a helper, never a way to cheat. It asks School or Work first.
// School or bar study: her AI is a TUTOR. It explains what the question asks, helps her outline (IRAC for law), gives
// feedback without rewriting, and may show a worked example on a DIFFERENT made-up topic so she sees how it is done well.
// It never writes her essay. Work: her AI is her ASSISTANT and may draft the document (for example a memo on a client's
// legal issue) for her to review; it marks [CHECK] on anything to confirm and must not invent cases or citations, and the
// app reminds her to leave out names and private details. She writes in her own word editor (Word or Pages): "Open in my
// editor" makes a real .docx. Kept (synced): the assignment, the plan and the last 10 feedback. The draft itself is not kept.
const ES_MAX = 20000;
let ES = null;   // {id, cls}
function esOf(cls){ return M.essays.filter(e => cls == null || e.cls === cls).sort((a, b) => (a.made || '') < (b.made || '') ? 1 : -1); }
const esWork = e => e.kind === 'work';
function esWhat(e){ const c = M.classes.find(x => x.id === e.cls); return esWork(e) ? '💼 Work' : '🎓 ' + (c ? c.name : 'School or bar study'); }
function renderWriting(){ const box = $('wrList'); if (!box) return; const list = esOf(null);
  box.innerHTML = list.length ? list.map(e => `<button style="text-align:left" data-wrone="${esc(e.id)}"><b>${esc(e.title || 'Writing')}</b><br><span class="small muted">${esc(esWhat(e))} · ${e.outline ? 'plan saved' : 'no plan yet'} · ${(e.feedback || []).length} feedback</span></button>`).join('') : '';
  box.querySelectorAll('[data-wrone]').forEach(b => b.onclick = () => esOpen(b.dataset.wrone)); }
$('wrNew').onclick = () => esKind();
function esKind(){ ES = {cls: null};
  esShow('What is this for?', `<button class="sem-opt" data-eskind="essay"><span class="ct">🎓 School or bar study</span>Your AI is your <b>tutor</b>. It helps you plan, asks questions, and gives feedback. It can show a model answer on a <i>different</i> topic so you can see how it is done. It never writes your essay.</button>
    <button class="sem-opt" data-eskind="work"><span class="ct">💼 Work</span>Your AI is your <b>assistant</b>. It can write a first draft for you, for example a memo on a client's legal issue. You check every line before you use it.</button>
    <div class="row"><button data-esback>Cancel</button></div>`, null);
  $('esBody').querySelector('[data-esback]').onclick = () => $('esModal').classList.add('hidden');
  $('esBody').querySelector('[data-eskind="work"]').onclick = () => esNew('', 'work');
  $('esBody').querySelector('[data-eskind="essay"]').onclick = () => { if (!M.classes.length) { esNew('', 'essay'); return; }
    esShow('Which class or subject is it for?', M.classes.map(c => `<button class="sem-opt" data-escls="${esc(c.id)}">${esc(c.name)}${c.term ? ` <span class="small muted">· ${esc(c.term)}</span>` : ''}</button>`).join('') + '<button class="sem-opt" data-escls="">Not for one of these</button><div class="row"><button data-esback>‹ Back</button></div>', null);
    $('esBody').querySelectorAll('[data-escls]').forEach(b => b.onclick = () => esNew(b.dataset.escls, 'essay')); $('esBody').querySelector('[data-esback]').onclick = esKind; }; }
function esShow(h, html, cls){ const c = M.classes.find(x => x.id === cls); $('esCls').textContent = c ? mClsName(c) : ''; $('esH').textContent = h; $('esBody').innerHTML = html; $('esModal').classList.remove('hidden'); }
function esList(cls){ ES = {cls}; const list = esOf(cls);
  esShow('Writing for this class', '<button class="primary big" data-esnew>+ Start writing</button>' + (list.length ? list.map(e => `<button style="text-align:left" data-esone="${esc(e.id)}"><b>${esc(e.title || 'Essay')}</b><br><span class="small muted">${e.outline ? 'Plan saved' : 'No plan yet'} · ${(e.feedback || []).length} feedback</span></button>`).join('') : '<p class="empty">Nothing yet.</p>'), cls);
  $('esBody').querySelector('[data-esnew]').onclick = () => esNew(cls, 'essay');
  $('esBody').querySelectorAll('[data-esone]').forEach(b => b.onclick = () => esOpen(b.dataset.esone)); }
function esNew(cls, kind){ const work = kind === 'work';
  esShow(work ? 'What are you writing?' : 'What is the essay?', `<label>${work ? 'Title (for example: Memo: landlord kept the security deposit)' : 'Title (you can change it later)'}<br><input type="text" id="esTitle" maxlength="120" style="width:100%"></label>
  <label>${work ? 'What it is for: who will read it, the issue, and what it needs to cover' : 'The question or assignment: paste or type it'}<br><textarea id="esAsk" rows="7" maxlength="${ES_MAX}" style="width:100%"></textarea></label>
  ${work ? '<p class="small notice">🔒 For work: leave out real names, case numbers and private details when you paste into your AI. Use "Client A" instead.</p>' : ''}<div class="msg small" id="esMsg"></div>
  <div class="row"><button data-esback>‹ Back</button><button class="primary big" data-essave style="flex:1">Next ›</button></div>`, cls);
  $('esBody').querySelector('[data-esback]').onclick = () => cls ? esList(cls) : esKind();
  $('esBody').querySelector('[data-essave]').onclick = () => { const title = $('esTitle').value.trim(), ask = $('esAsk').value.trim(); if (!title && !ask) { mMsg('esMsg', work ? 'Type a title or what it is for first.' : 'Type a title or paste the question first.', true); return; }
    const e = mTouch({id: mUid(), cls: cls || '', kind: work ? 'work' : 'essay', title: (title || ask.split('\n')[0]).slice(0, 120), ask: ask.slice(0, ES_MAX), outline: '', feedback: [], made: now()}); M.essays.push(e); mSave(); renderWriting(); folderSoon(); esOpen(e.id); }; }
function esOpen(id){ const e = M.essays.find(x => x.id === id); if (!e) return; ES = {id, cls: e.cls}; const fb = e.feedback || [];
  esShow(e.title || 'Writing', `<p class="small muted" style="margin:0">${esc(esWhat(e))}</p><button class="primary big" data-esplan>1 · ${esWork(e) ? 'Plan and first draft with my AI' : 'Plan it with my AI'}</button><button class="primary big" data-esedit>2 · 📄 Open in my editor (Word)</button><button class="primary big" data-esfb>3 · 📋 Get feedback on my draft</button>
    <p class="small muted">${esWork(e) ? 'Your AI drafts and reviews as your assistant. You check every line and finish it in your own word editor.' : 'The essay is yours: you write it in your own word editor. Your AI tutors you: it helps you plan, can show a model on a different topic, and gives feedback.'}</p>
    ${esWork(e) ? '<p class="small notice">🔒 Leave out real names, case numbers and private details when you paste into your AI. Check every rule and citation yourself.</p>' : ''}
    ${e.ask ? `<details><summary class="small"><b>${esWork(e) ? 'What it is for' : 'The question'}</b></summary><div class="lec-text"></div></details>` : ''}
    ${e.outline ? `<details open><summary class="small"><b>${esWork(e) ? 'Plan and draft from my AI' : 'My plan'}</b></summary><div class="lec-text"></div></details>` : ''}
    ${fb.length ? `<details><summary class="small"><b>Feedback (${fb.length})</b></summary>${fb.map(() => '<div class="lec-text" style="margin:.3rem 0"></div>').join('')}</details>` : ''}
    <div class="row"><button data-esren>✏️ Rename</button><button class="danger" data-esdel>🗑 Delete</button><button data-esback>← ${e.cls && M.classes.some(c => c.id === e.cls) ? 'This class' : 'Close'}</button></div>`, e.cls);
  const boxes = [...$('esBody').querySelectorAll('.lec-text')]; let i = 0;   // text goes in as text, never as page code
  if (e.ask) boxes[i++].textContent = e.ask; if (e.outline) boxes[i++].textContent = e.outline; fb.forEach(f => { boxes[i++].textContent = new Date(f.at).toLocaleDateString() + '\n' + f.text; });
  const B = s => $('esBody').querySelector(s);
  B('[data-esplan]').onclick = () => esPlan(e.id); B('[data-esedit]').onclick = () => esEditor(e.id); B('[data-esfb]').onclick = () => esFeedback(e.id);
  B('[data-esback]').onclick = () => e.cls && M.classes.some(c => c.id === e.cls) ? esList(e.cls) : $('esModal').classList.add('hidden');
  B('[data-esren]').onclick = () => { const h = $('esH'), inp = document.createElement('input'); inp.type = 'text'; inp.value = e.title || ''; inp.maxLength = 120; inp.style.width = '100%'; inp.setAttribute('aria-label', 'Title');
    const ok = document.createElement('button'); ok.className = 'primary'; ok.textContent = 'Save name'; h.textContent = ''; h.append(inp, ok); inp.focus();
    const done = () => { const v = inp.value.trim(); const x = M.essays.find(y => y.id === e.id); if (v && x) { x.title = v; mTouch(x); mSave(); renderWriting(); folderSoon(); } esOpen(e.id); }; ok.onclick = done; inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') done(); }); };
  const del = B('[data-esdel]'); del.onclick = () => { if (!del.dataset.arm) { del.dataset.arm = 1; del.textContent = 'Tap again to delete for good'; setTimeout(() => { if (del.isConnected) { delete del.dataset.arm; del.textContent = '🗑 Delete'; } }, 4000); return; }
    mRemove('essays', e.id); renderWriting(); if (current === 'classes') mineRender(); if (e.cls && M.classes.some(c => c.id === e.cls)) esList(e.cls); else $('esModal').classList.add('hidden'); }; }
function esNotes(c){ const n = (c && c.notes || '').trim(); return n ? '\n\nMy class notes:\n"""\n' + n.slice(-8000) + '\n"""' : ''; }
// One step: copy the request, ask the AI, paste its answer back. Used for the plan and for feedback.
function esAskAi(title, help, prompt, label, onSave, back){ const e = M.essays.find(x => x.id === ES.id); if (!e) return;
  esShow(title, `<p class="small">${help}</p><ol class="small" style="margin:0;padding-left:1.2rem"><li>Tap <b>Copy the request</b>.</li><li>Open your AI app (Claude or another), paste, and send.</li><li>Copy its answer, come back, and paste it below.</li></ol>
    <button class="primary big" data-escopy>📋 Copy the request</button><div class="msg small" id="esCopyMsg"></div>
    <details><summary class="small">See the words</summary><textarea class="prompt" readonly rows="8" id="esPrompt" aria-label="The request for your AI"></textarea></details>
    <label><b>${label}</b><br><textarea id="esAnswer" rows="8" maxlength="${ES_MAX}" style="width:100%" placeholder="Paste here"></textarea></label><div class="msg small" id="esMsg"></div>
    <div class="row"><button data-esback>‹ Back</button><button class="primary big" data-essave style="flex:1">✔ Save it</button></div>`, e.cls);
  $('esPrompt').value = prompt; const B = s => $('esBody').querySelector(s);
  B('[data-escopy]').onclick = () => copyText(prompt).then(ok => mMsg('esCopyMsg', ok === false ? 'Could not copy. Open "See the words", select all and copy.' : '✔ Copied. Now paste it in your AI app and send.', ok === false));
  B('[data-esback]').onclick = back; B('[data-essave]').onclick = () => { const v = $('esAnswer').value.trim(); if (!v) { mMsg('esMsg', "Paste your AI's answer first.", true); return; } const x = M.essays.find(y => y.id === e.id); if (!x) return; onSave(x, v.slice(0, ES_MAX)); mTouch(x); mSave(); renderWriting(); folderSoon(); esOpen(x.id); }; }
function esFor(e){ const c = M.classes.find(x => x.id === e.cls); return esWork(e) ? {c: null, what: 'a document for my work', task: 'What it is for'} : {c, what: 'an essay' + (c ? ' for ' + c.name : ''), task: 'The question or assignment'}; }
function esPlan(id){ const e = M.essays.find(x => x.id === id); if (!e) return; const F = esFor(e);
  esAskAi(esWork(e) ? 'Plan and first draft with my AI' : 'Plan it with my AI', esWork(e) ? 'Your AI drafts it as your assistant. You check it, fix it and finish it in your editor.' : 'Your AI explains what is asked, helps you outline, and shows a model on a different topic. You write your essay yourself.',
    esWork(e)   // work: the AI is a real assistant and may draft it, for her to review and edit
    ? 'I am writing ' + F.what + (e.title ? ' titled "' + e.title + '"' : '') + '. Please be my writing assistant. (Names and private details have been left out on purpose.)\n\n' + F.task + ':\n"""\n' + (e.ask || e.title) + '\n"""\n\nPlease give me:\n1. What this document needs to do, in one or two sentences.\n2. A short outline.\n3. A first draft I can review and edit. Mark with [CHECK] anything I need to confirm or fill in (facts, dates, names, figures, and every legal rule, statute, case or citation). Do not make up facts, cases or citations; if you are not sure a rule applies in my state, say so.'
    : 'I am writing ' + F.what + (e.title ? ' titled "' + e.title + '"' : '') + '. Please help me plan it, as a tutor. Do NOT write my essay or any paragraph of it for me: I write it myself.\n\n' + F.task + ':\n"""\n' + (e.ask || e.title) + '\n"""' + esNotes(F.c)
      + '\n\nPlease give me:\n1. What the question is really asking, in one or two sentences.\n2. The issues I should spot (just name them, with the rule each one needs, in a few words).\n3. A simple outline in IRAC order (Issue, Rule, Analysis, Conclusion) for each issue: short bullet points only, no finished sentences.\n4. A short worked example so I can see how it is done well: one model IRAC paragraph on a DIFFERENT, made-up fact pattern (not my question), with a note on what makes it good.\n5. Two questions I should think about before I start writing.',
    "Paste your AI's answer here", (x, v) => { x.outline = v; }, () => esOpen(id)); }
function esFeedback(id){ const e = M.essays.find(x => x.id === id); if (!e) return;
  esShow('Get feedback on my draft', `<p class="small">Paste your draft from your editor (select all, copy, paste), or pick the file.</p>
    <textarea id="esDraft" rows="9" style="width:100%" placeholder="Paste your draft here" aria-label="Your draft"></textarea>
    <div class="row"><button data-espick>📎 Pick my draft file (.docx or .txt)</button><input type="file" id="esFile" accept=".docx,.txt,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" class="hidden"></div><div class="msg small" id="esMsg"></div>
    <div class="row"><button data-esback>‹ Back</button><button class="primary big" data-esnext style="flex:1">Next ›</button></div>`, e.cls);
  const B = s => $('esBody').querySelector(s); B('[data-esback]').onclick = () => esOpen(id); B('[data-espick]').onclick = () => $('esFile').click();
  $('esFile').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try { if (f.size > 20e6) throw new Error('too big'); const txt = /\.docx$/i.test(f.name) ? await docxText(await f.arrayBuffer()) : await f.text(); if (!txt.trim()) throw new Error('empty'); $('esDraft').value = txt.trim(); mMsg('esMsg', '✔ Read ' + f.name + '.'); }
    catch(x) { mMsg('esMsg', "Couldn't read that file. Open it in your editor, select all, copy, and paste it here instead.", true); } };
  B('[data-esnext]').onclick = () => { const d = $('esDraft').value.trim(); if (!d) { mMsg('esMsg', 'Paste your draft or pick the file first.', true); return; }
    const F = esFor(e);
    esAskAi('Get feedback on my draft', esWork(e) ? 'Your AI reviews it as your assistant and can suggest better wording. You decide what to change.' : 'Your AI gives feedback as a tutor. You make the changes yourself in your editor.',
      (esWork(e) ? 'Please review my draft of ' + F.what + ', as an experienced colleague and assistant would. Point out problems and suggest better wording where it helps (show the sentence and your version). Mark with [CHECK] anything I should confirm, especially legal rules and citations. Do not make up cases or citations.\n\n'
        : 'Please give me feedback on my draft of ' + F.what + ', as a tutor or bar grader would. Do NOT rewrite my essay or write new paragraphs for me; tell me what to fix and why, and I will make the changes myself.\n\n') + F.task + ':\n"""\n' + (e.ask || e.title) + '\n"""' + (e.outline ? '\n\nMy plan:\n"""\n' + e.outline + '\n"""' : '')
      + '\n\nMy draft:\n"""\n' + d.slice(0, 60000) + '\n"""\n\nPlease tell me:\n1. What works well (2 or 3 points).\n2. The 3 to 5 most important things to improve (' + (esWork(e) ? 'accuracy, structure, clarity, tone' : 'issues missed, rule statements, analysis, organization') + '), each with where in the draft and why.\n3. Any spelling or grammar patterns to watch.\n4. Whether it ' + (esWork(e) ? 'does what it is for and is clear to its reader' : 'answers the question, and roughly what score a bar grader might give it out of 100') + '.',
      "Paste your AI's feedback here", (x, v) => { x.feedback = [...(x.feedback || []), {at: now(), text: v.slice(0, 12000)}].slice(-10); }, () => esFeedback(id)); }; }
function mWhere(){ const u = navigator.userAgent; if (/iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'; if (/Android/.test(u)) return 'android'; return 'computer'; }
function esDocParas(e, when){ const c = M.classes.find(x => x.id === e.cls);
  const paras = [['title', e.title || 'Essay'], ['', c ? mClsName(c) : esWork(e) ? 'Work document' : ''], ['', (when || new Date()).toLocaleDateString([], {year: 'numeric', month: 'long', day: 'numeric'})]];
  if (e.ask) { paras.push(['h', esWork(e) ? 'What it is for' : 'The question']); e.ask.split('\n').forEach(l => paras.push(['', l])); }
  if (e.outline) { paras.push(['h', esWork(e) ? 'Plan and draft from my AI (check and edit)' : 'My plan']); e.outline.split('\n').forEach(l => paras.push(['', l])); }
  paras.push(['h', esWork(e) ? 'My document' : 'My essay'], ['', '']); return paras; }
const esFileName = e => ((e.title || 'Essay').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 60) || 'Essay') + '.docx';
// "Open in my editor": a real Word file. On iPhone, iPad and Android it goes to the Share sheet (pick Pages or Word); elsewhere it downloads.
async function esEditor(id){ const e = M.essays.find(x => x.id === id); if (!e) return;
  const name = esFileName(e), blob = docxMake(esDocParas(e)), file = typeof File === 'function' ? new File([blob], name, {type: blob.type}) : null, w = mWhere();
  if (file && w !== 'computer' && navigator.canShare && navigator.canShare({files: [file]})) {
    try { await navigator.share({files: [file], title: e.title || 'Essay'}); mToast('✔ Pick Pages or Word to open it. Save your work there.', 8000); return; } catch(x) { if (x && x.name === 'AbortError') return; } }
  download(blob, name); mToast('✔ ' + esc(name) + ' is in your Downloads. Open it to write in your editor.', 8000); }
$('esClose').onclick = () => { $('esModal').classList.add('hidden'); ES = null; };
// ----- tiny Word (.docx) writer and reader: a zip holding three small XML files, no outside code -----
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u){ let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC_T[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files){ const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const f of files) { const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    parts.push(h.buffer, name, data); cen.push(c.buffer, name); off += 30 + name.length + data.length; }
  const size = cen.reduce((a, b) => a + (b.byteLength || b.length), 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cen, end.buffer], {type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}); }
function docxMake(paras){ const x = s => String(s).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const p = ([k, s]) => `<w:p>${k === 'title' ? '<w:pPr><w:spacing w:after="120"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="36"/></w:rPr>' : k === 'h' ? '<w:pPr><w:spacing w:before="240"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr>' : '<w:r>'}<w:t xml:space="preserve">${x(s)}</w:t></w:r></w:p>`;
  return zipStore([
    {name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'},
    {name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name: 'word/document.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + paras.map(p).join('') + '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>'}]); }
async function docxText(buf){ const u = new Uint8Array(buf), dv = new DataView(buf); let eocd = -1;
  for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a docx'); let p = dv.getUint32(eocd + 16, true); const n = dv.getUint16(eocd + 10, true), dec = new TextDecoder();
  for (let k = 0; k < n; k++) { if (p + 46 > u.length || dv.getUint32(p, true) !== 0x02014b50) break; const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true), name = dec.decode(u.subarray(p + 46, p + 46 + nl));
    if (name === 'word/document.xml') { const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u.subarray(start, start + csize); let xml;
      if (method === 0) xml = dec.decode(raw); else if (method === 8 && typeof DecompressionStream === 'function') xml = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); else throw new Error('cannot unpack');
      const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
      return xml.replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g, (m, s) => '\u0001' + s + '\u0002').replace(/<[^>]+>/g, '').replace(/[^\u0001\u0002\n\t]*?\u0001([^\u0002]*)\u0002/g, '$1').split('\n').map(un).join('\n').replace(/\n{3,}/g, '\n\n'); }
    p += 46 + nl + xl + cl; }
  throw new Error('no text'); }
/*__FOLDER__*/

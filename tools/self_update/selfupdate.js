// ⟳ Updates by itself, 🛟 a safety copy before every update, ↩ Go back to the last version
// (Eric 2026-12-21, the same file in every Study Buddy copy and Health Monitor; tools/patch_self_update.py puts it in).
//
// What it does:
// - The app already checks for a newer version (About This App: a few seconds after opening, when the menu opens,
//   when the internet comes back and every 30 minutes). When it finds one, it now switches to it by itself: nobody taps
//   Update, and the app does not have to be closed. It waits for a safe moment: never while a lecture is recording or
//   while someone typed in the last 90 seconds or used the page in the last 3 minutes (a hidden page goes straight
//   away). Text typed but not saved yet is kept for that tab and put back after the switch.
// - Before switching it saves, and keeps a safety copy of everything saved on this device (newest 3, in this
//   device's own database). "🛟 Bring back my things from before the update" adds back anything missing; it never
//   removes or overwrites what is there now.
// - ↩ Go back to the last version: this device keeps using the older version (the person's things stay, the same
//   saved data is used) until a newer, fixed version comes out; then it moves forward by itself.
// - The online app (and an installed app) reloads into the new version. A downloaded copy opened from a file
//   (the starter file made by build.py) reloads, and the starter gets the newest version from the web address.
// - It never loops: if a switch did not take (very slow internet), it tries twice per version, then waits 6 hours
//   and leaves the blue ⬆ Upgrade App button for the person.
//
// The app calls suStart(cfg) once, and suAfterCheck() after each check. cfg:
//   prefix   where this app's saved keys start (e.g. 'gsb_'); ours(key) says if a localStorage key is the app's
//   version  APP_VERSION;  hosted  true on the web address;  newer()  is a newer version out?;  latest()  its number
//   save()   saves everything now;  busy()  true while something must not be interrupted (a lecture recording)
//   swUpdate()  a promise that fetches the new service worker (web only)
//   merge(key, nowText, oldText)  optional: combine the main data (returns text) when bringing back a safety copy
//   toast(text)  optional: shows a short note (default: suNote);  mount  the element the ↩ and 🛟 buttons go after (About This App menu)
//   db  optional: the safety-copy database name (default prefix + 'safety'; per person in the family Health Monitor)
/* eslint-disable no-var */
var SU = {cfg: null, waiting: 0, going: false, typed: 0, used: 0, versions: null, armed: ''};
function suKey(k){ return SU.cfg.prefix + k; }
function suGet(k){ try { return JSON.parse(localStorage.getItem(suKey(k)) || 'null'); } catch(e) { return null; } }
function suPut(k, v){ try { if (v === null) localStorage.removeItem(suKey(k)); else localStorage.setItem(suKey(k), JSON.stringify(v)); return true; } catch(e) { return false; } }
function suCmp(a, b){ return String(a).localeCompare(String(b), undefined, {numeric: true}); }
function suOkVer(v){ return typeof v === 'string' && /^\d+(\.\d+){0,3}$/.test(v); }
function suPinned(){ return !!window.SB_PINNED; }
function suLoader(){ return !SU.cfg.hosted && !!window.SB_LOADER; }
function suCan(){ return SU.cfg.hosted || suLoader(); }   // an old downloaded file without the starter can't switch itself

// ---- the safety copy (this device's own database, so it never fills the small localStorage) ----
function suDb(){ return new Promise((ok, no) => { try { const r = indexedDB.open(SU.cfg.db || SU.cfg.prefix + 'safety', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('snap', {keyPath: 'at'}); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); } catch(e) { no(e); } }); }
function suTx(mode, fn){ return suDb().then(db => new Promise((ok, no) => { const tx = db.transaction('snap', mode), st = tx.objectStore('snap'); let out;
  try { out = fn(st); } catch(e) { db.close(); return no(e); } tx.oncomplete = () => { db.close(); ok(out && typeof out === 'object' && 'result' in out ? out.result : out); };
  tx.onerror = tx.onabort = () => { db.close(); no(tx.error); }; })); }
function suSnaps(){ return suTx('readonly', st => st.getAll()).then(a => (a || []).sort((x, y) => y.at - x.at)).catch(() => []); }
function suSnapshot(why){ const keys = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && SU.cfg.ours(k) && k.indexOf(suKey('au_')) !== 0) keys[k] = localStorage.getItem(k); } } catch(e) { return Promise.resolve(false); }
  const snap = {at: Date.now(), from: SU.cfg.version, why: why || '', keys};
  const work = suTx('readwrite', st => { st.put(snap); const g = st.getAllKeys(); g.onsuccess = () => { (g.result || []).sort((a, b) => b - a).slice(3).forEach(k => st.delete(k)); }; return true; });
  return Promise.race([work.then(() => true, () => false), new Promise(r => setTimeout(() => r(false), 5000))]); }
// Bring back a safety copy: adds back keys that are gone, combines the main data when the app knows how; never removes anything.
function suRestore(snap){ let added = 0;
  for (const [k, v] of Object.entries(snap.keys || {})) { if (typeof v !== 'string' || !SU.cfg.ours(k)) continue; let cur = null; try { cur = localStorage.getItem(k); } catch(e) {}
    let next = null; if (cur === null) next = v; else if (cur !== v && SU.cfg.merge) { try { next = SU.cfg.merge(k, cur, v); } catch(e) { next = null; } }
    if (next !== null && next !== cur) { try { localStorage.setItem(k, next); added++; } catch(e) { return -1; } } }
  return added; }

// ---- switching to the new version ----
// a safe moment: nothing recording, and the page is hidden, or nobody typed for 90 s and nobody used it for 3 minutes
function suBusy(){ try { if (SU.cfg.busy() || (window.BuddyTutor && BuddyTutor.talking())) return true; } catch(e) {} if (document.hidden) return false;
  return Date.now() - SU.typed < 90e3 || Date.now() - SU.used < 180e3; }
// typing that was not saved yet survives the switch: kept for this tab only and put back after it opens again
function suStash(){ const o = {}; try { document.querySelectorAll('input[id], textarea[id]').forEach(el => {
    if (el.tagName === 'INPUT' && !/^(text|search|number|date|time|datetime-local|email|url|tel)$/.test(el.type)) return;
    if (el.value && el.value !== el.defaultValue && el.value.length < 20000) o[el.id] = el.value; });
  if (Object.keys(o).length) sessionStorage.setItem(suKey('au_typed'), JSON.stringify(o)); } catch(e) {} }
function suUnstash(){ let o = null; try { o = JSON.parse(sessionStorage.getItem(suKey('au_typed')) || 'null'); sessionStorage.removeItem(suKey('au_typed')); } catch(e) {}
  if (!o) return; const put = () => { for (const [id, v] of Object.entries(o)) { const el = document.getElementById(id);
    if (el && !el.value && typeof v === 'string') { el.value = v; delete o[id]; } } };
  setTimeout(put, 1500); setTimeout(put, 5000); }
function suAfterCheck(){ const c = SU.cfg; if (!c || SU.going || suPinned() || !suCan()) return; let v = ''; try { if (!c.newer()) return; v = c.latest(); } catch(e) { return; }
  if (!suOkVer(v) || suCmp(v, c.version) <= 0) return;
  const t = suGet('au_try'); if (t && t.v === v && t.n >= 2 && Date.now() - t.at < 6 * 3600e3) return;   // tried twice: the button is left for the person
  if (SU.waiting) return; const tick = () => { if (SU.going) return; if (suBusy()) return; clearInterval(SU.waiting); SU.waiting = 0; suGo(v); };
  SU.waiting = setInterval(tick, 10e3); tick(); }
function suGo(v){ if (SU.going) return Promise.resolve(); SU.going = true; const c = SU.cfg, t = suGet('au_try');
  suPut('au_try', {v, n: t && t.v === v ? t.n + 1 : 1, at: Date.now()}); suPut('au_from', {from: c.version, to: v, at: Date.now()});
  try { c.toast('⟳ Updating to version ' + v + '. Your things stay.'); } catch(e) {}
  try { c.save(); } catch(e) {}
  suStash();
  return suSnapshot('before ' + v).then(() => { try { c.save(); } catch(e) {}
    return c.hosted ? Promise.race([Promise.resolve().then(() => c.swUpdate()).catch(() => {}), new Promise(r => setTimeout(r, 8000))]) : null; })
    .then(() => setTimeout(() => location.reload(), 600)); }

// ---- ↩ Go back to the last version ----
function suBackTarget(){ const c = SU.cfg, from = suGet('au_last');   // the version this device had before its last update
  if (suLoader()) { const p = window.SB_LOADER.prev; return p && suOkVer(p) && suCmp(p, c.version) < 0 ? {v: p} : null; }
  const list = (SU.versions || []).filter(x => x && suOkVer(x.v) && typeof x.file === 'string' && /^v\/[\w.-]+\.html$/.test(x.file) && suCmp(x.v, c.version) < 0);
  if (!list.length) return null; return list.find(x => from && x.v === from) || list.sort((a, b) => suCmp(b.v, a.v))[0]; }
function suGoBack(){ const c = SU.cfg, tg = suBackTarget(), b = document.getElementById('suBack'); if (!tg || SU.going) return;
  if (SU.armed !== 'back') { SU.armed = 'back'; b.textContent = 'Tap again to go back to version ' + tg.v + ' (your things stay)'; setTimeout(() => { if (SU.armed === 'back') { SU.armed = ''; suDraw(); } }, 6000); return; }
  SU.armed = ''; SU.going = true; b.disabled = true; b.textContent = 'Going back to version ' + tg.v + '…';
  try { c.save(); } catch(e) {}
  suSnapshot('before going back to ' + tg.v).then(() => { try { c.save(); } catch(e) {}
    suPut('pin', {v: tg.v, from: c.version, at: Date.now()});
    if (suLoader()) location.reload(); else location.replace(location.pathname.replace(/[^/]*$/, '') + tg.file + location.search); }); }
// on an older version this device went back to: forward to the newest (the About menu's Upgrade App and the note at the bottom)
function suNewest(){ suPut('pin', null); if (!SU.cfg.hosted) location.reload(); else location.replace(location.pathname.replace(/v\/[^/]*$/, '') + location.search); }
function suBringBack(){ const b = document.getElementById('suRestore');
  suSnaps().then(list => { const s = list[0]; if (!s) return suDraw();
    if (SU.armed !== 'restore') { SU.armed = 'restore'; b.textContent = 'Tap again: add back anything missing from ' + new Date(s.at).toLocaleString(); setTimeout(() => { if (SU.armed === 'restore') { SU.armed = ''; suDraw(); } }, 6000); return; }
    SU.armed = ''; try { SU.cfg.save(); } catch(e) {} const n = suRestore(s);
    b.textContent = n < 0 ? '✗ This device is full: nothing more could be added back.' : n ? '✔ Added back. Opening again…' : '✔ Nothing was missing. Your things are all here.';
    if (n > 0) setTimeout(() => location.reload(), 900); }); }
function suDraw(){ const c = SU.cfg, m = c && c.mount && document.getElementById(c.mount); if (!m) return;
  let box = document.getElementById('suBox');
  if (!box) { box = document.createElement('div'); box.id = 'suBox'; box.className = 'su-box';
    box.innerHTML = '<button type="button" id="suBack" class="hidden"></button><button type="button" id="suRestore" class="hidden">🛟 Bring back my things from before the update</button>';
    m.insertAdjacentElement('afterend', box); document.getElementById('suBack').onclick = suGoBack; document.getElementById('suRestore').onclick = suBringBack; }
  const tg = suPinned() ? null : suBackTarget(), b = document.getElementById('suBack');
  if (SU.armed !== 'back' && !SU.going) { b.classList.toggle('hidden', !tg); if (tg) b.textContent = '↩ Go back to version ' + tg.v; }
  if (SU.armed !== 'restore') suTx('readonly', st => st.count()).catch(() => 0).then(n => document.getElementById('suRestore').classList.toggle('hidden', !n)); }

// a short note at the bottom of the screen, for apps without their own toast()
function suNote(text){ const d = document.createElement('div'); d.setAttribute('role', 'status'); d.dataset.suNote = '1'; d.textContent = text;
  d.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99999;max-width:92vw;background:#1d3540;color:#fff;padding:10px 16px;border-radius:10px;font:15px/1.4 system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.3)';
  document.body.appendChild(d); setTimeout(() => d.remove(), 7000); }
function suStart(cfg){ if (typeof cfg.toast !== 'function') cfg.toast = suNote; SU.cfg = cfg;
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { SU.used = Date.now(); }, {capture: true, passive: true}));
  suUnstash();
  ['input', 'keydown', 'compositionstart'].forEach(ev => document.addEventListener(ev, e => { const el = e.target; if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || ''))) SU.typed = Date.now(); }, true));
  const done = suGet('au_from');   // just switched: say so once
  if (done && done.to && suCmp(cfg.version, done.from) > 0) { suPut('au_from', null); suPut('au_try', null); suPut('au_last', done.from);
    setTimeout(() => { try { cfg.toast('✔ Updated to version ' + cfg.version + '. Your things stay.'); } catch(e) {} }, 1500); }
  const pin = suGet('pin'); if (pin && !suPinned() && pin.from && suCmp(cfg.version, pin.from) > 0) suPut('pin', null);   // a newer fixed version is out: forward again
  if (cfg.hosted && !suPinned()) fetch('versions.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(d => { SU.versions = d && Array.isArray(d.list) ? d.list : []; suDraw(); }).catch(() => {});
  suDraw(); }

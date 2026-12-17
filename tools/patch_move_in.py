"""Move to Firebase Hosting (Study Buddy 1.10.3, Health Monitor 1.8.6; Eric, 2026-12-17).

Paulina's Study Buddy moves from https://chefericlenmoore.github.io/bar-study-buddy/ to https://paulinas-study-buddy.web.app/
(Firebase Hosting in study-buddy-sync, like Greg's and Jacen's). A browser keeps each address's saved things apart, so the
old address becomes a small "mover" page (docs/, served by GitHub Pages) that hands her saved things to the new address.
This script adds the receiving side and the new home address:
  - study page (src/template.html, index.html): HOME_URL, version, What's new, the move-in receiver;
  - Health Monitor (src/health/template.html, src/health/settings.json): home_url, version, What's new, and combining
    Health Monitor data that this device already had at the new address with what came over.
Run once from the repo root:  python3 -I tools/patch_move_in.py   then   python3 -I src/health/build.py "..."  and  python3 -I tools/make_demo.py
It can be run again on files that already have it (it skips them)."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OLD_URL = 'https://chefericlenmoore.github.io/bar-study-buddy/'
NEW_URL = 'https://paulinas-study-buddy.web.app/'


def rep(t, a, b):
    assert t.count(a) == 1, (a[:80], t.count(a))
    return t.replace(a, b)


STUDY_NEWS = """  {v: '1.10.3', title: 'A new home address', items: ['Your Study Buddy now lives at paulinas-study-buddy.web.app (the same place as Greg\\'s and Jacen\\'s). Nothing else changes.', 'Opening the old address once on each device brings that device\\'s things over (flashcards, practice, classes, lectures and the Health Monitor). Nothing is deleted at the old address.', 'If you open the new address first, the blue box at the top brings them over with one tap.']},
"""
HEALTH_NEWS = """  {v: '1.8.6', title: 'A new home address', items: ['The Health Monitor now lives at paulinas-study-buddy.web.app/health/. What you saved at the old address comes over when the Study Buddy brings your things over.']},
"""

RECEIVER = r"""
// ===================== MOVED TO A NEW ADDRESS (1.10.3, Eric 2026-12-17) =====================
// The app moved from chefericlenmoore.github.io/bar-study-buddy/ to paulinas-study-buddy.web.app (Firebase Hosting).
// A browser keeps each address's saved things apart, so the old address is now a small "mover" page (docs/ in the repo):
// it reads what this device saved there and hands it to this page, window to window (postMessage). Both sides check the
// other's address, and each side only talks to the window it opened or that opened it. Nothing is deleted at the old
// address, so a move that goes wrong loses nothing. Things are combined like sync does (newest of each item wins); a
// brand-new copy here (nothing practised yet) simply takes the old one. Health Monitor data this device already had here
// is left for the Health Monitor to combine (hm_movein), with its own rules.
// Per-device marks (never synced, never in a backup): move_in_done, move_in_no.
const MOVE_FROM = 'https://chefericlenmoore.github.io', MOVE_OLD = MOVE_FROM + '/bar-study-buddy/', MOVE_APP = 'paulinas-study-buddy-move';
const MOVE_STORES = ['text', 'blank', 'misc', 'aud', 'chunk'];
const MOVE_HERE = HOSTED && location.origin !== MOVE_FROM && !/\/demo\//.test(location.pathname);
let moveWin = null, moveBusy = false;
function moveFresh(s){ return !s || (!Object.keys(s.mbe || {}).length && !Object.keys(s.essays || {}).length && !(s.custom || []).length && !Object.keys(s.activity || {}).length && !(s.mbeSessions || []).length); }
async function moveIn(d){
  const keys = d && d.keys && typeof d.keys === 'object' ? d.keys : {}, idb = d && d.idb && typeof d.idb === 'object' ? d.idb : {};
  // 1. lecture words and sound first: if they can't be saved, nothing else changes (like Restore)
  for (const st of MOVE_STORES) { const recs = Array.isArray(idb[st]) ? idb[st] : []; if (!recs.length) continue;
    await lecIdb(st, 'readwrite', s => { recs.forEach(r => { if (!r || typeof r !== 'object') return; const k = st === 'chunk' ? [r.id, r.seg, r.part] : r.id; if (k == null || (Array.isArray(k) && k.some(x => x == null))) return;
      const q = s.get(k); q.onsuccess = () => { if (!q.result) s.put(r); }; }); }); }
  // 2. study things, combined (a copy here that was never used takes the old one as it is)
  const mine = {}, theirs = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OURS(k)) mine[k] = localStorage.getItem(k); }
  for (const [k, v] of Object.entries(keys)) if (typeof v === 'string' && OURS(k) && k !== SYNC_KEY && k !== REC_HB) theirs[k] = v;
  let cur = null; try { cur = JSON.parse(mine[KEY] || 'null'); } catch(e) {}
  if (theirs[KEY] && moveFresh(cur)) delete mine[KEY];
  const out = syncMergeKeys(mine, theirs); let ok = true;
  for (const [k, v] of Object.entries(out)) if (mine[k] !== v) ok = ls.set(k, v) && ok;
  if (typeof keys[SYNC_KEY] === 'string' && !ls.get(SYNC_KEY)) ok = ls.set(SYNC_KEY, keys[SYNC_KEY]) && ok;   // keeps syncing with her other devices
  // 3. Health Monitor things: new here = saved now; already here = the Health Monitor combines them when it opens
  const later = (() => { try { return JSON.parse(localStorage.getItem('hm_movein') || '{}') || {}; } catch(e) { return {}; } })();
  for (const [k, v] of Object.entries(keys)) { if (typeof v !== 'string' || !/^hm_/.test(k) || k === 'hm_movein') continue; const here = localStorage.getItem(k);
    if (here === null) ok = ls.set(k, v) && ok;
    else if (k === 'hm_people') { try { ok = ls.set(k, JSON.stringify(Object.assign({}, JSON.parse(v), JSON.parse(here)))) && ok; } catch(e) {} }
    else if (/_state$/.test(k) && here !== v) later[k] = v; }
  if (Object.keys(later).length) ok = ls.set('hm_movein', JSON.stringify(later)) && ok;
  return ok; }
function moveBar(html, tone){ let b = $('moveBar'); if (!b) { b = document.createElement('div'); b.id = 'moveBar'; b.setAttribute('role', 'status');
    b.style.cssText = 'margin:8px;padding:12px 14px;border-radius:10px;font:inherit;line-height:1.45;border:1px solid';
    document.body.insertBefore(b, document.body.firstChild); }
  b.style.background = tone === 'bad' ? '#fde8e8' : tone === 'ok' ? '#e6f6ea' : '#e8f0fe'; b.style.color = '#1b1b1b'; b.style.borderColor = tone === 'bad' ? '#e0a3a3' : tone === 'ok' ? '#9fd3ad' : '#a8c1f0';
  b.innerHTML = html; return b; }
function moveOffer(){ if (!MOVE_HERE || localStorage.getItem('move_in_done') || localStorage.getItem('move_in_no')) return;
  const b = moveBar('📦 <b>Did you use your Study Buddy before at the old address</b> (chefericlenmoore.github.io)? Bring this device\'s things over with one tap. Nothing is deleted there. '
    + '<span style="display:inline-flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button type="button" id="moveGo">Bring my things over</button><button type="button" id="moveNo">No thanks, start fresh</button></span>');
  b.querySelector('#moveGo').onclick = moveStart; b.querySelector('#moveNo').onclick = () => { localStorage.setItem('move_in_no', now()); b.remove(); }; }
function moveStart(){ if (moveBusy) return;
  // must open from the tap itself, or the browser blocks the new tab
  moveWin = window.open(MOVE_OLD + '?moveout=1', '_blank');
  if (!moveWin) { moveBar('✗ Your browser stopped the old address from opening. Allow pop-ups for this page, then tap <button type="button" id="moveGo">Bring my things over</button> again.', 'bad').querySelector('#moveGo').onclick = moveStart; return; }
  moveBar('⏳ The old address opened in a new tab and is getting your things ready. Keep this page open…'); }
window.addEventListener('message', async ev => {
  if (!MOVE_HERE || ev.origin !== MOVE_FROM || !ev.data || ev.data.app !== MOVE_APP) return;
  if (!ev.source || (ev.source !== window.opener && ev.source !== moveWin)) return;   // only the window that opened us, or that we opened
  const reply = m => { try { ev.source.postMessage(Object.assign({app: MOVE_APP}, m), MOVE_FROM); } catch(e) {} };
  if (ev.data.type === 'hello') { reply({type: 'ready'}); return; }
  if (ev.data.type !== 'things' || moveBusy) return; moveBusy = true;
  if (ev.data.empty) { reply({type: 'done', ok: true}); moveBusy = false; localStorage.setItem('move_in_done', now());
    moveBar('✔ The old address had nothing saved on this device, so there was nothing to bring over. You\'re all set.', 'ok'); return; }
  moveBar('⏳ Bringing your things over…');
  let ok = false; try { ok = await moveIn(ev.data); } catch(e) { console.warn('move in', e); }
  reply({type: 'done', ok}); moveBusy = false;
  if (!ok) { moveBar('✗ Some of your things couldn\'t be saved here (this device may be full). Nothing was deleted at the old address. Free up some space, then <button type="button" id="moveGo">Try again</button>', 'bad').querySelector('#moveGo').onclick = moveStart; return; }
  localStorage.setItem('move_in_done', now());
  moveBar('✔ Your things are here. Reloading…', 'ok');
  // then open the page the old link was for (health/?who=..., ?join=... from an old pairing QR), or this page again
  setTimeout(() => { const u = new URL(location.href), then = u.searchParams.get('then') || ''; u.searchParams.delete('movein'); u.searchParams.delete('then');
    location.replace(/^(health\/|demo\/)?(\?[^#]*)?$/.test(then) && then ? new URL(then, location.origin + '/').toString() : u.toString()); }, 1200); });
if (MOVE_HERE) { try { moveOffer();
  // also in Setup › Back up, for later (another device, or after "No thanks")
  const rb = $('restoreBtn'); if (rb && !$('moveSetupBtn')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'moveSetupBtn'; b.textContent = '📦 Bring my things from the old address';
    b.title = 'Copies what this device saved at chefericlenmoore.github.io/bar-study-buddy/ into this Study Buddy'; b.onclick = moveStart; rb.insertAdjacentElement('afterend', b); }
} catch(e) { console.warn('move offer', e); } }
"""

HEALTH_BLOCK = r"""// Moved to a new address (1.8.6, 2026-12-17): the Study Buddy brought this person's Health Monitor over from the old
// address. If this device already had some here, the old copy waits in hm_movein and is combined now (newest of each wins).
try { const mv = JSON.parse(localStorage.getItem('hm_movein') || '{}') || {};
  if (typeof mv[KEY] === 'string') { const here = ls.get(KEY), it = JSON.parse(mv[KEY]);
    if (ls.set(KEY, JSON.stringify(here ? mergeState(JSON.parse(here), it) : fill(it)))) { delete mv[KEY];
      if (Object.keys(mv).length) ls.set('hm_movein', JSON.stringify(mv)); else localStorage.removeItem('hm_movein'); } } }
catch(e) { console.warn('move in', e); }
"""


def study(name):
    p = os.path.join(ROOT, name); t = open(p, encoding='utf-8').read()
    if 'MOVED TO A NEW ADDRESS' in t: print('already done', name); return
    t = rep(t, "const HOME_URL = '" + OLD_URL + "';", "const HOME_URL = '" + NEW_URL + "';")
    t = t.replace('Online (installable, updates itself): ' + OLD_URL, 'Online (installable, updates itself): ' + NEW_URL)
    t = rep(t, "const APP_VERSION = '1.10.2'", "const APP_VERSION = '1.10.3'")
    t = rep(t, "const APP_NEWS = [\n  {v: '1.10.2'", "const APP_NEWS = [\n" + STUDY_NEWS + "  {v: '1.10.2'")
    t = rep(t, "\n// Health Monitor (1.7.0): one for each person", RECEIVER + "\n// Health Monitor (1.7.0): one for each person")
    assert OLD_URL not in t, name
    open(p, 'w', encoding='utf-8', newline='').write(t); print('patched', name)


def health():
    p = os.path.join(ROOT, 'src', 'health', 'template.html'); t = open(p, encoding='utf-8').read()
    if 'Moved to a new address (1.8.6' not in t:
        t = rep(t, "const APP_VERSION = '1.8.5'", "const APP_VERSION = '1.8.6'")
        t = rep(t, "const APP_NEWS = [\n  {v: '1.8.5'", "const APP_NEWS = [\n" + HEALTH_NEWS + "  {v: '1.8.5'")
        t = rep(t, "let S; try { S = fill(JSON.parse(ls.get(KEY) || '{}')); }", HEALTH_BLOCK + "let S; try { S = fill(JSON.parse(ls.get(KEY) || '{}')); }")
        open(p, 'w', encoding='utf-8', newline='').write(t); print('patched src/health/template.html')
    s = os.path.join(ROOT, 'src', 'health', 'settings.json'); c = open(s, encoding='utf-8').read()
    c = c.replace(OLD_URL + 'health/', NEW_URL + 'health/'); open(s, 'w', encoding='utf-8', newline='').write(c)


for n in ('src/template.html', 'index.html'):
    study(n)
health()

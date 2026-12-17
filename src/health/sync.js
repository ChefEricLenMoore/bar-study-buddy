// ===================== SYNC: encrypted cloud sync between this person's devices (from Paulina's Study Buddy 1.6.0) =====================
// Pairing works like ELM Computer View's "Add a device" (Dec 2026): a synced device shows a 6-digit code + QR (30 minutes,
// one time), the new device types or scans it, and the synced device taps Allow. The long sync code is then handed over
// locked to the new device's one-time key (ECDH), so it never travels in the clear and she never types it.
// The code never leaves the device. From it we derive (1) the storage slot name (a SHA-256 hash) and
// (2) an AES-GCM key (PBKDF2). Firestore only ever stores ciphertext. Merging reuses the Restore logic.
const SYNC_CFG = /*__SYNC__*/null;   // {projectId, apiKey}, filled in by build.py from firebase.json
const SYNC_KEY = PFX + 'sync', B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const NO_SYNC = k => k.startsWith(PFX) && /^(sync|tab|ctl|timer|look|sblook|hmnav|hmfold|hmcol|hmview|mail|who|duealert|instLater|photo_)/.test(k.slice(PFX.length));   // per-device keys that never sync
let syncDevicesSeen = {}, syncFails = 0, syncRetry = null, syncBusy = false, syncTimer = null, syncCrypto = null, syncLastSent = null;
const syncCfg = () => { try { return JSON.parse(ls.get(SYNC_KEY) || 'null') } catch(e) { return null } };
const syncReady = () => !!(SYNC_CFG && SYNC_CFG.projectId && SYNC_CFG.apiKey && window.crypto && crypto.subtle);
function syncNorm(c){ return String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, 'V'); }
function syncPretty(c){ return syncNorm(c).match(/.{1,4}/g).join('-'); }
function syncMakeCode(){ const b = crypto.getRandomValues(new Uint8Array(16)); return Array.from(b, x => B32[x & 31]).join(''); }   // 16 chars = 80 bits
function syncGuessName(){ const u = navigator.userAgent; return /iPad|Tablet/i.test(u) || (/Android/i.test(u) && !/Mobile/i.test(u)) ? 'Tablet' : /iPhone|Android|Mobile/i.test(u) ? 'Phone' : 'Computer'; }
// In pieces (1.8.2): one String.fromCharCode call with a very large list of numbers stops with "Maximum call stack size
// exceeded", which would stop sync for good once the data grew past roughly 100 KB.
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function syncKeys(code){ if (syncCrypto && syncCrypto.code === code) return syncCrypto;
  const enc = new TextEncoder(), h = await crypto.subtle.digest('SHA-256', enc.encode('gregs-study-buddy-sync-id:' + code));
  const id = Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, '0')).join('');
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({name: 'PBKDF2', salt: enc.encode('gregs-study-buddy-sync-key'), iterations: 150000, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  return syncCrypto = {code, id, key}; }
// every call to the storage server has a time limit, so a connection that never answers can't freeze sync (1.8.2)
function syncFetch(url, o){ const ac = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => ac && ac.abort(), 60e3);
  return Promise.race([fetch(url, Object.assign({}, o || {}, ac ? {signal: ac.signal} : {})), new Promise((ok, no) => setTimeout(() => no(new Error('no answer from the server')), 61e3))]).finally(() => clearTimeout(t)); }
function syncUrl(id){ return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(SYNC_CFG.projectId)}/databases/(default)/documents/sync/${id}?key=${encodeURIComponent(SYNC_CFG.apiKey)}`; }
// Big data (Health Monitor 1.8.2, like the study page's 1.10.0 and Greg's/Jacen's 1.7.0): one storage record holds at most ~900,000 characters. When the locked data
// is bigger, it is split over extra records ("parts"), and the main record only says "parts:<version>:<count>". The parts
// are written first and the main record last, with the same only-if-nobody-else-wrote check as before, so a reader always
// sees one whole version. Old parts are emptied once a newer version is in. Unchanged big data isn't downloaded again.
const SYNC_PART = 700000;
let syncGetCache = null;
async function syncPartSlot(code, ver, i){ const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('family-health-monitor-part:' + code + ':' + ver + ':' + i)); return Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, '0')).join(''); }
async function syncRaw(id){ const r = await syncFetch(syncUrl(id), {cache: 'no-store'}); if (r.status === 404) return {f: null, time: null}; if (!r.ok) throw new Error('get ' + r.status); const d = await r.json(); return {f: d.fields || {}, time: d.updateTime}; }
function syncPartsOf(f){ const m = f && f.d && /^parts:([0-9A-Za-z]{8,40}):(\d{1,4})$/.exec(f.d.stringValue || ''); return m ? {ver: m[1], n: +m[2]} : null; }
async function syncGet(k){ const r = await syncFetch(syncUrl(k.id), {cache: 'no-store'});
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
async function syncPartsEmpty(k, p){ for (let i = 0; i < p.n; i++) { const slot = await syncPartSlot(k.code, p.ver, i), cur = await syncRaw(slot); if (cur.f && cur.f.d && cur.f.d.stringValue) await syncPatch(slot, {v: {integerValue: '1'}, at: {timestampValue: now()}, d: {stringValue: ''}, iv: {stringValue: ''}, moved: {booleanValue: true}}, cur.time); } }
// only write if nobody else wrote since we read (else re-read and merge again); false = someone else did
async function syncPatch(id, fields, time){ const pre = time ? '&currentDocument.updateTime=' + encodeURIComponent(time) : '&currentDocument.exists=false';
  const r = await syncFetch(syncUrl(id) + pre, {method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({fields})});
  if (r.status === 400 || r.status === 409 || r.status === 412) { const t = await r.text(); if (/FAILED_PRECONDITION|ALREADY_EXISTS|NOT_FOUND|ABORTED/.test(t)) return false; throw new Error('put ' + r.status + ' ' + t.slice(0, 200)); }
  if (!r.ok) throw new Error('put ' + r.status); return true; }
function syncLocal(){ const keys = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OURS(k) && !NO_SYNC(k)) keys[k] = localStorage.getItem(k); } return keys; }
function syncMergeKeys(local, remote){ const out = Object.assign({}, remote, local), J2 = s => { try { return JSON.parse(s) } catch(e) { return null } };
  for (const [k, rv] of Object.entries(remote)) { const lv = local[k]; if (lv === undefined || lv === rv) continue;
    const a = J2(lv), b = J2(rv); if (!a || !b) continue;
    if (k === KEY) out[k] = JSON.stringify(mergeState(Object.assign(DEFAULT(), a), Object.assign(DEFAULT(), b)));
    else if (a && b && typeof a === 'object' && 'at' in a && 'at' in b) out[k] = String(b.at || '') > String(a.at || '') ? rv : lv; }
  return out; }
// ----- "Add a device" (like ELM Computer View) -----
// The invite is its own slot in "sync", named by a hash of the 6 digits; it holds small plain notes, never the sync code:
// invite {exp, by} -> join {name, pub} -> ok {pub, iv, box} or no -> done -> emptied.
const INVITE_MS = 30 * 60e3, sleep = ms => new Promise(r => setTimeout(r, ms));
function inviteNewCode(){ return String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'); }
async function inviteSlot(c){ const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('family-health-monitor-invite:' + c)); return Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, '0')).join(''); }
async function invGet(id){ const r = await syncFetch(syncUrl(id), {cache: 'no-store'}); if (r.status === 404) return {msg: null, time: null}; if (!r.ok) throw new Error('get ' + r.status);
  const doc = await r.json(), f = doc.fields || {}; let msg = null;
  try { if (f.iv && f.iv.stringValue === 'invite' && f.d && f.d.stringValue) msg = JSON.parse(f.d.stringValue); } catch(e) {}
  return {msg, time: doc.updateTime}; }
function invPut(id, msg, time){ return syncPatch(id, {v: {integerValue: '1'}, at: {timestampValue: now()}, d: {stringValue: msg ? JSON.stringify(msg) : ''}, iv: {stringValue: msg ? 'invite' : ''}, moved: {booleanValue: !msg}}, time); }
const ecdhPair = () => crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, false, ['deriveKey']);
const ecdhPub = async kp => b64(await crypto.subtle.exportKey('raw', kp.publicKey));
async function ecdhKey(priv, pub){ const p = await crypto.subtle.importKey('raw', unb64(pub), {name: 'ECDH', namedCurve: 'P-256'}, false, []);
  return crypto.subtle.deriveKey({name: 'ECDH', public: p}, priv, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']); }
function qrSvg(text){ const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({cellSize: 4, margin: 2, scalable: true, alt: 'Add a device code'}); }
let invite = null;
function inviteClose(){ const st = invite; invite = null; $('inviteView').classList.add('hidden'); $('inviteAsk').classList.add('hidden');
  if (!st) return; st.closed = true; clearTimeout(st.timer); clearTimeout(st.poll);
  if (st.id && !st.finished) invGet(st.id).then(c => c.msg && invPut(st.id, null, c.time)).catch(() => {}); }
// On a device that already syncs: show a code + QR and wait for a new device to use it.
async function inviteOpen(){ inviteClose(); const cfg = syncCfg(); if (!cfg || !syncReady()) return;
  const st = invite = {closed: false}, say = (t, bad) => { $('inviteMsg').textContent = t; $('inviteMsg').style.color = bad ? 'var(--bad)' : ''; };
  $('inviteView').classList.remove('hidden'); $('inviteCode').textContent = '…'; $('inviteQr').innerHTML = ''; say(''); $('inviteAsk').classList.add('hidden');
  try { let ok = false;
    for (let i = 0; i < 5 && !ok; i++) { st.code = inviteNewCode(); st.id = await inviteSlot(st.code); const cur = await invGet(st.id);
      if (cur.msg && cur.msg.exp > Date.now()) continue;
      ok = await invPut(st.id, {t: 'invite', exp: Date.now() + INVITE_MS, by: cfg.name || syncGuessName()}, cur.time); }
    if (!ok) throw new Error('please try again');
    if (st.closed) { st.closed = false; invite = st; inviteClose(); return; }
    $('inviteCode').textContent = st.code.slice(0, 3) + ' ' + st.code.slice(3);
    $('inviteQr').innerHTML = qrSvg(HOME_URL + '?who=' + HMP + '&join=' + st.code);
    st.timer = setTimeout(() => { if (invite === st) { inviteClose(); $('syncMsg').textContent = 'The Add a device code ran out. Tap + Add a device for a new one.'; } }, INVITE_MS);
    const tick = async () => { if (st.closed) return;
      try { const cur = await invGet(st.id), m = cur.msg;
        if (m && m.t === 'join' && !st.asked) { st.asked = true; const name = String(m.name || 'A new device').slice(0, 40);
          $('inviteAskName').textContent = name; $('inviteAsk').classList.remove('hidden');
          const answer = async allow => { $('inviteAsk').classList.add('hidden'); say(allow ? 'Adding ' + name + '…' : name + ' was turned away.');
            try { const c2 = await invGet(st.id); if (!c2.msg || c2.msg.t !== 'join') return;
              if (!allow) { st.finished = true; await invPut(st.id, {t: 'no', exp: m.exp}, c2.time); setTimeout(() => { if (invite === st) inviteClose(); }, 2500); return; }
              const kp = await ecdhPair(), key = await ecdhKey(kp.privateKey, c2.msg.pub), iv = crypto.getRandomValues(new Uint8Array(12));
              const box = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify({code: syncCfg().code})));
              await invPut(st.id, {t: 'ok', pub: await ecdhPub(kp), iv: b64(iv), box: b64(box), exp: m.exp}, c2.time); }
            catch(e) { say("Couldn't reach the cloud. Try again.", true); } };
          $('inviteAllow').onclick = () => answer(true); $('inviteDeny').onclick = () => answer(false); }
        if (m && m.t === 'done') { st.finished = true; say('✔ ' + (m.name || 'The new device') + ' is now one of your devices.');
          invPut(st.id, null, cur.time).catch(() => {}); setTimeout(() => { if (invite === st) inviteClose(); syncRun('devices'); }, 2500); return; }
        if (!m && st.asked) { st.finished = true; setTimeout(() => { if (invite === st) inviteClose(); }, 2500); return; }
      } catch(e) {}
      st.poll = setTimeout(tick, 2000); };
    tick(); }
  catch(e) { say("Couldn't make a code: " + (e.message || e) + (navigator.onLine ? '' : ' (you are offline)'), true); } }
// On the new device: use the 6-digit code and wait for Allow on the other device.
async function inviteUse(raw){ const c = String(raw || '').replace(/\D/g, ''), msg = $('syncMsg'), say = (t, bad) => { msg.textContent = t; msg.style.color = bad ? 'var(--bad)' : ''; };
  if (c.length !== 6) { say('The code has 6 digits.', true); return; }
  if (syncCfg()) { say('This device already syncs with your devices.'); return; }
  say('Waiting for Allow on your other device…'); $('joinGo').disabled = true;
  try { const id = await inviteSlot(c), cur = await invGet(id), m = cur.msg;
    if (!m || m.t !== 'invite' || !(m.exp > Date.now())) throw new Error("That code didn't work. Check it, or make a new one.");
    const kp = await ecdhPair(), name = syncGuessName();
    if (!await invPut(id, {t: 'join', name, pub: await ecdhPub(kp), exp: m.exp}, cur.time)) throw new Error('That code was just used. Make a new one and try again.');
    for (const end = Date.now() + INVITE_MS; Date.now() < end; ) { await sleep(2000); const r = await invGet(id), a = r.msg;
      if (!a) throw new Error('Your other device closed the code. Make a new one and try again.');
      if (a.t === 'no') { invPut(id, null, r.time).catch(() => {}); say('Your other device said no.', true); return; }
      if (a.t === 'ok') { const key = await ecdhKey(kp.privateKey, a.pub);
        const got = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(a.iv)}, key, unb64(a.box))));
        const code = syncNorm(got.code); if (code.length !== 16) throw new Error('Something went wrong. Make a new code and try again.');
        await invPut(id, {t: 'done', name, exp: a.exp}, r.time).catch(() => {}); $('joinCode').value = '';
        syncStart(code, '✔ Done. This is now one of your devices. Your progress from your other devices is coming in.'); return; } }
    throw new Error('No answer yet. Make a new code and try again.'); }
  catch(e) { say(e.message || String(e), true); }
  finally { $('joinGo').disabled = false; } }
function syncSetStatus(t, bad){ const e = $('syncStatus'); if (e) { e.textContent = t; e.style.color = bad ? 'var(--bad)' : ''; } }
// One sync round: read the cloud copy, merge it with this device, save the result on both sides.
async function syncRun(why){ const cfg = syncCfg(); if (!cfg || !syncReady() || syncBusy) return; if (!navigator.onLine) { syncSetStatus('Offline. Will sync when you are back online.'); return; }
  syncBusy = true; syncSetStatus('Syncing…');
  try {
    const k = await syncKeys(cfg.code);
    for (let tries = 0; tries < 4; tries++) {
      const remote = await syncGet(k);
      if (remote.moved) { syncSetStatus('Your other devices started over without this one. Open More options › Turn off sync here, then join again with + Add a device on your other device.', true); return; }
      const rdata = remote.data || {keys: {}, devices: {}}, local = syncLocal();
      const merged = syncMergeKeys(local, rdata.keys || {});
      const devices = Object.assign({}, rdata.devices || {}); devices[cfg.device] = {name: cfg.name || syncGuessName(), at: now()};
      const onCards = false; let changedHere = false, srsChanged = false;
      for (const [kk, v] of Object.entries(merged)) if (local[kk] !== v) { if (/^(bar_srs|fc_missed)/.test(kk)) { if (onCards) continue; srsChanged = true; } ls.set(kk, v); changedHere = true; }
      const sameAsCloud = remote.data && JSON.stringify(rdata.keys) === JSON.stringify(merged);
      const ok = sameAsCloud && why !== 'devices' && (Date.now() - new Date((rdata.devices || {})[cfg.device] && rdata.devices[cfg.device].at || 0)) < 6 * 3600e3 ? true : await syncPut(k, {keys: merged, devices}, remote.time, false, remote.parts);
      if (!ok) continue;   // someone else wrote first: read again and merge again
      syncLastSent = JSON.stringify(syncLocal()); cfg.last = now(); ls.set(SYNC_KEY, JSON.stringify(cfg));
      if (changedHere) syncApply();
      syncFails = 0; syncDevicesSeen = devices; syncDrawDevices(devices); remoteDrawTargets(); syncSetStatus('✔ Synced ' + new Date().toLocaleTimeString([], {hour: 'numeric', hour12: HOUR12(), minute: '2-digit'}) + (changedHere ? ' · got updates from your other devices' : ''));
      return; }
    syncSetStatus('Busy, will try again shortly.'); }
  catch(e) { console.warn('sync', e); syncFails++;
    // Like Crosslink's quiet reconnect: a short hiccup just tries again in the background. Only say something is wrong
    // when she pressed Sync now, or after 3 failed tries in a row.
    if (!navigator.onLine) syncSetStatus('Offline. Will sync when you are back online.');
    else if (why === 'devices' || syncFails >= 3) syncSetStatus('Could not sync right now (' + (e.message || e) + '). Your progress is safe on this device. Trying again by itself.', true);
    else syncSetStatus('Syncing…');
    clearTimeout(syncRetry); if (navigator.onLine) syncRetry = setTimeout(() => syncRun('retry'), Math.min(30e3 * syncFails, 5 * 60e3)); }
  finally { syncBusy = false; } }
function syncApply(){ // bring merged data into the running app without disturbing what the person is doing
  try { const n = JSON.parse(ls.get(KEY) || '{}'); S = fill(n); WHO_SPLIT = false; WHO_ACTIVE = ''; WHO_HID = {}; whoSplit(); } catch(e) {}
  header(); if (['today', 'study', 'projects', 'health'].includes(current)) render(current); remoteDrawTargets(); }
function syncDrawDevices(devs){ const e = $('syncDevices'); if (!e) return; const me = (syncCfg() || {}).device;
  const list = Object.entries(devs || {}).sort((a, b) => (b[1].at || '') < (a[1].at || '') ? -1 : 1);
  e.innerHTML = '<div class="small"><b>Linked devices</b></div>' + list.map(([id, d]) => `<div class="small">• ${esc(d.name || 'Device')}${id === me ? ' <span class="muted">(this one)</span>' : ''} <span class="muted">· last synced ${esc(new Date(d.at).toLocaleString([], {month: 'short', day: 'numeric', hour: 'numeric', hour12: HOUR12(), minute: '2-digit'}))}</span></div>`).join(''); }
function syncDraw(){ const cfg = syncCfg(); $('syncOff').classList.toggle('hidden', !!cfg); $('syncOn').classList.toggle('hidden', !cfg);
  if (!syncReady()) { $('syncNew').disabled = $('joinGo').disabled = $('syncJoin').disabled = true; $('syncMsg').style.color = 'var(--muted)'; $('syncMsg').textContent = SYNC_CFG ? 'Sync needs a newer browser.' : 'Linking is not switched on in this version yet. It is being set up.'; return; }
  if (cfg) { $('syncCodeShow').textContent = syncPretty(cfg.code); $('syncName').value = cfg.name || ''; syncSetStatus(cfg.last ? 'Last synced ' + new Date(cfg.last).toLocaleString([], {month: 'short', day: 'numeric', hour: 'numeric', hour12: HOUR12(), minute: '2-digit'}) : 'Not synced yet.'); } }
function syncStart(code, msg){ ls.set(SYNC_KEY, JSON.stringify({code, device: syncMakeCode().slice(0, 10), name: syncGuessName(), last: null})); syncDraw(); $('syncMsg').style.color = ''; $('syncMsg').textContent = msg; syncRun('devices'); syncSchedule(); }
function syncSchedule(){ clearInterval(syncTimer); if (!syncCfg() || !syncReady()) return;
  syncTimer = setInterval(() => { if (document.hidden) return; const changed = JSON.stringify(syncLocal()) !== syncLastSent, stale = Date.now() - new Date((syncCfg() || {}).last || 0) > 5 * 60e3;
    if ((changed && current !== 'cards') || stale) syncRun('timer'); }, 60e3); }
function syncInit(){ syncDraw();
  $('syncNew').onclick = () => syncStart(syncMakeCode(), '✔ Sync is on. To add your phone or tablet, tap + Add a device.');
  $('joinGo').onclick = () => inviteUse($('joinCode').value);
  $('joinCode').addEventListener('keydown', ev => { if (ev.key === 'Enter') $('joinGo').click(); });
  $('addDeviceBtn').onclick = () => inviteOpen(); $('inviteClose').onclick = inviteClose;
  $('syncJoin').onclick = () => { const c = syncNorm($('syncCodeIn').value); if (c.length !== 16) { $('syncMsg').style.color = 'var(--bad)'; $('syncMsg').textContent = 'A sync code has 16 letters and numbers. Check it and try again.'; return; }
    syncStart(c, '✔ Linked. Your progress from your other devices is coming in.'); };
  $('syncCodeIn').addEventListener('keydown', ev => { if (ev.key === 'Enter') $('syncJoin').click(); });
  $('syncNow').onclick = () => syncRun('devices');
  $('syncCopy').onclick = () => copyText(syncPretty(syncCfg().code)).then(() => { $('syncMsg').textContent = '✔ Code copied.'; });
  $('syncName').addEventListener('change', () => { const c = syncCfg(); c.name = $('syncName').value.trim() || syncGuessName(); ls.set(SYNC_KEY, JSON.stringify(c)); syncRun('devices'); });
  $('syncStop').onclick = () => { inviteClose(); ls.del(SYNC_KEY); clearInterval(syncTimer); syncCrypto = null; syncDraw(); $('syncMsg').textContent = 'Sync is off on this device. Your progress stays here.'; };
  $('syncRekey').onclick = async () => { const old = syncCfg(); if (!old || syncBusy) return; $('syncMsg').textContent = 'Making a new code…';
    try { await syncRun('devices'); const ok = await syncKeys(old.code), cur = await syncGet(ok); const code = syncMakeCode(), nk = await syncKeys(code);
      await syncPut(nk, {keys: syncLocal(), devices: {[old.device]: {name: old.name, at: now()}}}, null); await syncPut(ok, null, cur.time, true, cur.parts);   // old slot now just says "moved"
      old.code = code; ls.set(SYNC_KEY, JSON.stringify(old)); syncDraw(); $('syncMsg').textContent = '✔ Done. Your other devices no longer sync with this one. Add the ones you still use with + Add a device.'; }
    catch(e) { syncCrypto = null; $('syncMsg').style.color = 'var(--bad)'; $('syncMsg').textContent = 'Could not make a new code right now. Try again when online.'; } };
  const fromLink = () => { const m = location.hash.match(/sync=([0-9A-Za-z-]{16,24})/); if (!m || !syncReady()) return; history.replaceState(null, '', location.pathname + location.search);
    if (!syncCfg()) { showTab('devices'); subShow('devices', 'link'); $('syncJoinRow').closest('details').open = true; $('syncCodeIn').value = syncPretty(m[1]); $('syncMsg').textContent = 'Press "Link this device" to sync with your other devices.'; setTimeout(() => $('syncCard').scrollIntoView({behavior: 'smooth'}), 200); } };
  fromLink(); window.addEventListener('hashchange', fromLink);
  // A scanned "Add a device" QR opens ...?join=123456: fill in the code and ask the other device right away.
  const joinQ = new URLSearchParams(location.search).get('join');
  if (joinQ && syncReady()) { history.replaceState(null, '', location.pathname + '?who=' + HMP); showTab('devices'); subShow('devices', 'link'); setTimeout(() => $('syncCard').scrollIntoView({behavior: 'smooth'}), 200);
    if (!syncCfg()) { $('joinCode').value = joinQ.replace(/\D/g, '').slice(0, 6); inviteUse(joinQ); } else $('syncMsg').textContent = 'This device already syncs with your devices.'; }
  if (syncCfg() && syncReady()) { syncRun('open'); syncSchedule(); }
  document.addEventListener('visibilitychange', () => { if (!syncCfg()) return; if (document.hidden) { if (JSON.stringify(syncLocal()) !== syncLastSent) syncRun('hide'); } else syncRun('show'); });
  window.addEventListener('online', () => syncRun('online')); }


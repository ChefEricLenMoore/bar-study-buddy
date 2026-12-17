
// ----- Lecture words: their own locked records, one lecture at a time (1.10.0, same as Greg's/Jacen's 1.7.0) -----
// Each lecture's words go in slots named by a hash of the sync code + the lecture's id + a part number, locked with the
// same key as everything else. Long lectures are split in parts of 200,000 characters (each part well under the
// storage's 900,000-character limit). The device that recorded a lecture sends it; the others fetch what they don't have.
// A deleted lecture's slots are emptied. Every step can fail on a bad connection and is simply tried again later.
const LEC_PART = 200000;
let lecCloudBusy = false, lecCloudT = 0, lecTried = {};   // lecTried: when each missing lecture was last asked for
let lecCloudForce = false;   // she opened a lecture whose words aren't here yet: ask again right away
let lecCloudWhen = 0;   // when the next run is due; a new ask never pushes an earlier run back (so frequent syncs can't keep putting it off)
function lecCloudSoon(ms, force){ if (force) lecCloudForce = true; const due = Date.now() + (ms == null ? 1500 : ms);
  if (lecCloudT && lecCloudWhen <= due) return; clearTimeout(lecCloudT); lecCloudWhen = due; lecCloudT = setTimeout(() => { lecCloudT = 0; lecCloudRun(); }, due - Date.now()); }
async function lecSlot(code, id, i){ const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('study-buddy-lecture:' + code + ':' + id + ':' + i)); return Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, '0')).join(''); }
async function lecDocGet(slot){ const r = await syncFetch(syncUrl(slot), {cache: 'no-store'}); if (r.status === 404) return {f: null, time: null}; if (!r.ok) throw new Error('get ' + r.status);
  const d = await r.json(); return {f: d.fields || {}, time: d.updateTime}; }
function lecPieces(text){ const out = []; for (let i = 0; i < text.length; ) { let j = Math.min(text.length, i + LEC_PART); const c = text.charCodeAt(j - 1); if (j < text.length && c >= 0xD800 && c <= 0xDBFF) j--; out.push(text.slice(i, j)); i = j; } return out.length ? out : ['']; }
async function lecUp(k, code, id, text){ const parts = lecPieces(text);
  for (let i = 0; i < parts.length; i++) { const slot = await lecSlot(code, id, i), body = new TextEncoder().encode(JSON.stringify({id, i, n: parts.length, t: parts[i]}));
    for (let tries = 0; ; tries++) { const cur = await lecDocGet(slot), iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, k.key, body);
      if (await syncPatch(slot, {v: {integerValue: '1'}, at: {timestampValue: now()}, d: {stringValue: b64(ct)}, iv: {stringValue: b64(iv)}, moved: {booleanValue: false}}, cur.time)) break;
      if (tries >= 3) throw new Error('busy'); } }
  return parts.length; }
async function lecDown(k, code, id){ let n = 1, text = '';
  for (let i = 0; i < n; i++) { const cur = await lecDocGet(await lecSlot(code, id, i)), f = cur.f;
    if (!f || !f.d || !f.d.stringValue) return null;   // not sent yet
    const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(f.iv.stringValue)}, k.key, unb64(f.d.stringValue))));
    if (o.id !== id || o.i !== i) return null; if (i === 0) n = Math.max(1, Math.min(500, +o.n || 1)); text += o.t || ''; }
  return text; }
async function lecCloudRun(){ const cfg = syncCfg(); if (!cfg || !syncReady() || !navigator.onLine) return;
  if (lecCloudBusy) { lecCloudSoon(5000); return; }   // asked while a run is going: run again after it, so nothing new is missed
  lecCloudBusy = true; let fails = 0, got = 0;
  try { const k = await syncKeys(cfg.code);
    let blanks = []; try { blanks = await lecIdb('blank', 'readonly', s => s.getAll()) || []; } catch(e) { return; }
    for (const b of blanks) { try { for (let i = 0; i < 500; i++) { const slot = await lecSlot(cfg.code, b.id, i), cur = await lecDocGet(slot); if (!cur.f || !cur.f.d || !cur.f.d.stringValue) break;
          await syncPatch(slot, {v: {integerValue: '1'}, at: {timestampValue: now()}, d: {stringValue: ''}, iv: {stringValue: ''}, moved: {booleanValue: true}}, cur.time); }
        await lecIdb('blank', 'readwrite', s => s.delete(b.id)); } catch(e) { fails++; } }
    for (const l of [...M.lectures]) { if (l.live || M.gone[l.id]) continue; let rec; try { rec = await lecGet(l.id); } catch(e) { return; }
      try { if (rec && rec.live) continue;
        if (rec && rec.text) { if (rec.sentTo === k.id && rec.sentAt === rec.savedAt) continue;   // already sent with this link
          const sent = rec.savedAt; await lecUp(k, cfg.code, l.id, rec.text); const cur = await lecGet(l.id);
          if (cur && cur.savedAt === sent && M.lectures.some(x => x.id === l.id)) await lecPut(Object.assign(cur, {sentTo: k.id, sentAt: sent})); }
        else { if (Date.now() - (lecTried[l.id] || 0) < 5 * 60e3 && !lecCloudForce) continue; lecTried[l.id] = Date.now();
          const text = await lecDown(k, cfg.code, l.id); if (text == null) continue;
          if (M.lectures.some(x => x.id === l.id) && !(await lecGet(l.id))) { const t = l.textAt || now(); await lecPut({id: l.id, text, savedAt: t, sentTo: k.id, sentAt: t, live: false}); got++;
            if ($('lecBody').dataset.lec === 'wait:' + l.id && !$('lecModal').classList.contains('hidden')) lecOpen(l.id); } } }   // the words arrived while waiting for them
      catch(e) { console.warn('lecture sync', e); fails++; } }
    lecPrune(); lecCloudForce = false; if (got) folderSoon(); }
  catch(e) { fails++; }
  finally { lecCloudBusy = false; }
  if (fails) lecCloudSoon(Math.min(10 * 60e3, 60e3 * fails)); }

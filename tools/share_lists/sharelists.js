/* ===================== 📨 SHARED TO-DO LISTS (Eric 2026-12-21, every Study Buddy) =====================
 One file, used as-is by every copy: Greg's, Jacen's, the standard copy, Paulina's (Study Buddy and Health Monitor) and
 Eric's own Study Buddy. Source of truth: gregs-study-buddy tools/share_lists/sharelists.js. tools/patch_share_lists.py
 puts it into a copy; Eric's copy serves it as web/static/sharelists.js. Change it here, then re-run the patch tools.

 What it does
 - Two people link once ("trusted people"): one shows a 6-digit code, the other types it, the first taps Allow. The two
   devices agree a long secret with ECDH (the secret itself never travels). Each person's own devices get the link
   through their normal device sync, so it works on whatever device they use.
 - A linked pair shares one "mailbox": a record in the same storage the apps already use for device sync, named by a
   hash of the secret and holding only AES-256-GCM locked text. Nobody else, Eric included, can read it.
 - Either person can send a to-do list (for example that day's shopping list). It arrives on every device of the other
   person that has the app open, with a spoken "Incoming to-do list" and a banner (and a system notice when allowed).
 - Both people can change the list: tick (line through), add, edit, delete, move to a store. Items are grouped by store.
   Each list has its own small chat. Changes merge item by item, so two people editing at once lose nothing.
 Free: no paid service, no AI. Works with the Firestore rules already in use (sync/{64-hex}, fields v, at, d, iv, moved).

 Host config (ShareLists.init):
   cfg: {projectId, apiKey}            storage project (same as device sync)
   get(k) / set(k, v)                  string storage; linksKey syncs between the person's devices, cacheKey/seenKey don't
   linksKey, cacheKey, seenKey
   myName()                            the person's first name, shown to the other person
   defaultStores                       store names a new person starts with ([] = blank page)
   localLists()                        [{id, title, items: [{text, store, done}]}] the person's own lists, to send one
   copyToMine(list)                    optional: put a copy of a shared list into the person's own lists
   speak(text)                         optional: read out loud (falls back to the browser voice)
   onIncoming(text)                    optional: extra alert (Eric's laptop runs Show-Alert)
   sayAlert(text), alertOn()           optional: the app's own Setup › Speech and alerts switch "Say when someone sends me a list"
                                       (when given, it replaces this window's own switch)
   onBadge(n)                          optional: number of shared lists with something new
   onLinksChanged()                    optional: save/sync hook after the links change
*/
(function () {
  'use strict';
  if (window.ShareLists) return;
  const SL = window.ShareLists = {};
  let C = null, pollT = null, busy = false, invite = null, view = {name: 'home'};
  const enc = new TextEncoder(), dec = new TextDecoder();
  const now = () => new Date().toISOString();
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const rid = () => Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(6)), x => x.toString(36).padStart(2, '0')).join('').slice(0, 9);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const J = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };
  const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  const ready = () => !!(C && C.cfg && C.cfg.projectId && C.cfg.apiKey && window.crypto && crypto.subtle && window.fetch);
  const dayText = d => { if (!d) return ''; const x = new Date(d + 'T12:00:00'); return isNaN(x) ? d : x.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'}); };
  const timeText = t => { const x = new Date(t); return isNaN(x) ? '' : x.toLocaleString([], {weekday: 'short', hour: 'numeric', minute: '2-digit'}); };

  // ---------- storage server (Firestore REST, same rules as device sync) ----------
  const url = id => `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(C.cfg.projectId)}/databases/(default)/documents/sync/${id}?key=${encodeURIComponent(C.cfg.apiKey)}`;
  function fx(u, o) { const ac = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => ac && ac.abort(), 30e3);
    return fetch(u, Object.assign({cache: 'no-store'}, o || {}, ac ? {signal: ac.signal} : {})).finally(() => clearTimeout(t)); }
  async function raw(id) { const r = await fx(url(id)); if (r.status === 404) return {f: null, time: null}; if (!r.ok) throw new Error('get ' + r.status); const d = await r.json(); return {f: d.fields || {}, time: d.updateTime}; }
  const fields = (d, iv, moved) => ({v: {integerValue: '1'}, at: {timestampValue: now()}, d: {stringValue: d}, iv: {stringValue: iv}, moved: {booleanValue: !!moved}});
  async function put(id, f, time) { const pre = time ? '&currentDocument.updateTime=' + encodeURIComponent(time) : '&currentDocument.exists=false';
    const r = await fx(url(id) + pre, {method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({fields: f})});
    if (r.status === 400 || r.status === 409 || r.status === 412) { const t = await r.text(); if (/FAILED_PRECONDITION|ALREADY_EXISTS|NOT_FOUND|ABORTED/.test(t)) return false; throw new Error('put ' + r.status); }
    if (!r.ok) throw new Error('put ' + r.status); return true; }

  // ---------- links (synced between the person's own devices) ----------
  // before init (a page drawing early) there are no links yet
  function links() { const o = (C ? J(C.get(C.linksKey), {}) : {}) || {}; if (!Array.isArray(o.links)) o.links = []; if (!o.me || typeof o.me !== 'object') o.me = {};
    if (!Array.isArray(o.me.stores)) o.me.stores = ((C && C.defaultStores) || []).slice(); return o; }
  function saveLinks(o) { o.at = now(); if (!o.me.id) o.me.id = rid(); C.set(C.linksKey, JSON.stringify(o)); if (C.onLinksChanged) try { C.onLinksChanged(); } catch (e) {} }
  function meId() { if (!C) return ''; const o = links(); if (!o.me.id) { saveLinks(o); } return links().me.id; }
  SL.stores = () => links().me.stores.slice();
  SL.setStores = list => { if (!C) return; const o = links(); o.me.stores = list.map(s => String(s).trim()).filter(Boolean).filter((s, i, a) => a.findIndex(x => x.toLowerCase() === s.toLowerCase()) === i).slice(0, 40); saveLinks(o); };
  SL.people = () => links().links.map(l => ({id: l.id, name: l.name, group: !!l.group}));
  // The name others see: what the person typed here, else the name they gave their app.
  const myName = () => String(links().me.name || (C && C.myName && C.myName()) || '').trim().slice(0, 40) || 'Me';

  // ---------- one mailbox per linked pair ----------
  const keyCache = {};
  async function boxKeys(K) { if (keyCache[K]) return keyCache[K];
    const id = await sha('study-buddy-shared-lists-box:' + K), h = await crypto.subtle.digest('SHA-256', enc.encode('study-buddy-shared-lists-key:' + K));
    const key = await crypto.subtle.importKey('raw', h, {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']); return keyCache[K] = {id, key}; }
  async function boxGet(K) { const k = await boxKeys(K), r = await raw(k.id); if (!r.f || !r.f.d || !r.f.d.stringValue) return {data: {lists: {}}, time: r.time};
    const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(r.f.iv.stringValue)}, k.key, unb64(r.f.d.stringValue));
    return {data: clean(J(dec.decode(plain), {})), time: r.time}; }
  async function boxPut(K, data, time) { const k = await boxKeys(K), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, k.key, enc.encode(JSON.stringify(data))); const s = b64(ct);
    if (s.length > 880000) throw new Error('This shared box is full. Delete some old lists.');
    return put(k.id, fields(s, b64(iv), false), time); }
  function clean(d) { if (!d || typeof d !== 'object') d = {}; if (!d.lists || typeof d.lists !== 'object') d.lists = {}; return d; }
  const newer = (a, b) => (!a ? b : !b ? a : String(b.at || '') > String(a.at || '') ? b : a);
  // Merge two copies of a mailbox: lists and items by id (newest change wins), chat messages added together.
  function merge(a, b) { a = clean(a); b = clean(b); const out = {lists: {}};
    new Set([...Object.keys(a.lists), ...Object.keys(b.lists)]).forEach(id => { const x = a.lists[id], y = b.lists[id], top = newer(x, y);
      const l = Object.assign({}, top, {items: {}, chat: []});
      const xi = (x && x.items) || {}, yi = (y && y.items) || {}; new Set([...Object.keys(xi), ...Object.keys(yi)]).forEach(i => { l.items[i] = newer(xi[i], yi[i]); });
      const seen = {}; [...((x && x.chat) || []), ...((y && y.chat) || [])].forEach(m => { if (m && m.id && !seen[m.id]) { seen[m.id] = 1; l.chat.push(m); } });
      l.chat.sort((p, q) => String(p.at).localeCompare(String(q.at))); if (l.chat.length > 300) l.chat = l.chat.slice(-300);
      out.lists[id] = l; });
    return out; }

  // ---------- this device's copy (not synced: each device fetches the mailbox itself) ----------
  const cache = () => (C ? J(C.get(C.cacheKey), {}) : {}) || {};
  const setCache = c => C.set(C.cacheKey, JSON.stringify(c));
  const seen = () => (C ? J(C.get(C.seenKey), null) : {});
  const setSeen = s => C.set(C.seenKey, JSON.stringify(s));
  function boxOf(K) { const c = cache(); return c[K] || {data: {lists: {}}, time: null, dirty: false}; }
  function saveBox(K, b) { const c = cache(); c[K] = b; setCache(c); }
  // All shared lists, newest first, with who they are shared with.
  SL.lists = () => { const out = []; links().links.forEach(l => { const b = boxOf(l.id); Object.values(b.data.lists).forEach(x => { if (x && !x.del) out.push({link: l, list: x}); }); });
    return out.sort((p, q) => String(q.list.day || '').localeCompare(String(p.list.day || '')) || String(q.list.created || '').localeCompare(String(p.list.created || ''))); };
  const items = l => Object.values(l.items || {}).filter(i => i && !i.del);
  function unreadOf(K, l) { const s = seen() || {}; const me = meId();
    return (l.from !== me && !(s.l || {})[K + '/' + l.id]) || (l.chat || []).some(m => m.by !== me && !(s.m || {})[m.id]); }
  SL.unread = () => SL.lists().filter(x => unreadOf(x.link.id, x.list)).length;
  function markRead(K, l) { const s = seen() || {l: {}, m: {}}; s.l = s.l || {}; s.m = s.m || {}; s.l[K + '/' + l.id] = 1; (l.chat || []).forEach(m => { s.m[m.id] = 1; }); setSeen(s); badge(); }

  // Change a list here, then send it. Every change carries its own time, so the merge keeps both people's edits.
  function edit(K, listId, fn) { const b = boxOf(K); const l = b.data.lists[listId]; if (!l) return; fn(l); l.at = now(); b.dirty = true; saveBox(K, b); draw(); flushSoon(); }
  let flushT = null; function flushSoon() { clearTimeout(flushT); flushT = setTimeout(() => SL.sync('edit'), 600); }

  // ---------- fetch, merge, send, and say what's new ----------
  SL.sync = async why => { if (!ready() || busy) return; if (!navigator.onLine) { status('Offline. Shared lists update when you are back online.'); return; }
    busy = true; const fresh = [];
    try { const me = meId(), first = seen() == null, s = seen() || {l: {}, m: {}}; s.l = s.l || {}; s.m = s.m || {};
      for (const lk of links().links) { let tries = 0;
        while (tries++ < 4) { const local = boxOf(lk.id), r = await boxGet(lk.id);
          if (!local.dirty && r.time && r.time === local.time) break;   // nothing new on either side
          const merged = merge(local.data, r.data);
          if (local.dirty) { if (!await boxPut(lk.id, merged, r.time)) continue; const after = await raw((await boxKeys(lk.id)).id); saveBox(lk.id, {data: merged, time: after.time, dirty: false}); }
          else saveBox(lk.id, {data: merged, time: r.time, dirty: false});
          Object.values(merged.lists).forEach(l => { if (!l || l.del) return; const key = lk.id + '/' + l.id;
            if (l.from !== me && !s.l[key] && !(s.ln || {})[key]) { (s.ln = s.ln || {})[key] = 1; if (!first) fresh.push({kind: 'list', who: lk.group ? (l.fromName || lk.name) : lk.name, l}); }
            (l.chat || []).forEach(m => { if (m.by !== me && !s.m[m.id] && !(s.mn || {})[m.id]) { (s.mn = s.mn || {})[m.id] = 1; if (!first) fresh.push({kind: 'chat', who: m.name || lk.name, l, m}); } }); });
          break; } }
      if (first) { SL.lists().forEach(x => { s.l[x.link.id + '/' + x.list.id] = 1; (x.list.chat || []).forEach(m => { s.m[m.id] = 1; }); }); }
      setSeen(s); status(''); }
    catch (e) { console.warn('shared lists', e); status("Couldn't reach shared lists just now (" + (e.message || e) + '). Trying again soon.'); }
    finally { busy = false; }
    if (fresh.length) alertNew(fresh); badge(); if (view.name === 'home' || view.name === 'list') draw(); };   // never redraw a window the person is filling in

  const extVoice = () => !!(C && C.sayAlert && C.alertOn);
  const voiceOn = () => extVoice() ? !!C.alertOn() : C.get('sharedlists_voice') === '1';   // this device: say incoming lists out loud (Eric's rule: every speech switch starts off)
  function say(t) { try { if (C.speak && C.speak(t) !== false) return; } catch (e) {}
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = .95; speechSynthesis.speak(u); } catch (e) {} }
  function alertNew(fresh) { const lists = fresh.filter(f => f.kind === 'list'), chats = fresh.filter(f => f.kind === 'chat');
    const spoken = lists.length ? 'Incoming to-do list' + (lists[0].who ? ' from ' + lists[0].who : '') + '.' : 'New message from ' + (chats[0].who || 'your trusted person') + '.';
    const text = lists.length ? 'Incoming to-do list' + (lists[0].who ? ' from ' + lists[0].who : '') + ': ' + (lists[0].l.title || 'a list') + (lists.length > 1 ? ', and ' + (lists.length - 1) + ' more' : '') + '.'
      : 'New message from ' + (chats[0].who || 'your trusted person') + ' about ' + (chats[0].l.title || 'a shared list') + '.';
    if (extVoice()) { try { C.sayAlert(spoken); } catch (e) {} } else if (voiceOn()) say(spoken); banner(text, lists.length ? lists[0] : chats[0]);
    try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification('Study Buddy', {body: text, tag: 'shared-list'}); } catch (e) {}
    if (C.onIncoming && voiceOn()) try { C.onIncoming(spoken); } catch (e) {} }
  function banner(text, f) { let b = document.getElementById('slBanner'); if (!b) { b = document.createElement('div'); b.id = 'slBanner'; b.className = 'sl-banner'; b.setAttribute('role', 'alert'); document.body.appendChild(b); }
    b.innerHTML = '<span>📨 ' + esc(text) + '</span> <button type="button" data-sl="open">Open it</button> <button type="button" data-sl="x" aria-label="Close">✕</button>';
    b.querySelector('[data-sl=open]').onclick = () => { b.remove(); SL.open(f && f.l ? {name: 'list', K: linkIdOf(f.l), id: f.l.id} : null); };
    b.querySelector('[data-sl=x]').onclick = () => b.remove(); }
  function linkIdOf(l) { const x = SL.lists().find(y => y.list.id === l.id); return x ? x.link.id : null; }
  function badge() { if (C && C.onBadge) try { C.onBadge(SL.unread()); } catch (e) {} }
  function status(t) { const e = document.getElementById('slStatus'); if (e) e.textContent = t; }

  // ---------- linking two people (like "Add a device", but between two people) ----------
  const invSlot = c => sha('study-buddy-trusted-invite:' + c);
  async function ecdh() { const kp = await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, false, ['deriveBits']); return {kp, pub: b64(await crypto.subtle.exportKey('raw', kp.publicKey))}; }
  async function secret(kp, pub) { const p = await crypto.subtle.importKey('raw', unb64(pub), {name: 'ECDH', namedCurve: 'P-256'}, false, []);
    return hex(await crypto.subtle.deriveBits({name: 'ECDH', public: p}, kp.privateKey, 256)); }
  async function invRead(id) { const r = await raw(id); const m = r.f && r.f.d && r.f.d.stringValue && (r.f.iv || {}).stringValue === 'trust' ? J(r.f.d.stringValue, null) : null; return {m, time: r.time}; }
  const invWrite = (id, m, time) => put(id, fields(m ? JSON.stringify(m) : '', m ? 'trust' : '', !m), time);
  function addLink(K, name, group) { const o = links(); if (!o.links.some(l => l.id === K)) o.links.push({id: K, name: String(name || 'Trusted person').slice(0, 40), since: today(), group: !!group}); saveLinks(o); }
  // 👪 A group (a family): one mailbox shared by everyone in it. Its secret is random; a member adds someone by showing
  // a code, and the secret is handed over locked with the key the two devices agree (ECDH), so it never travels readable.
  SL.makeGroup = name => { const K = hex(crypto.getRandomValues(new Uint8Array(32))); addLink(K, String(name || 'My family').trim() || 'My family', true); return K; };
  async function wrapKey(sec) { return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('study-buddy-group-handover:' + sec)), {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']); }
  function stopInvite() { if (invite) { clearInterval(invite.t); invite.done = true; } invite = null; }
  async function startInvite(gK) { stopInvite(); const g = gK ? links().links.find(l => l.id === gK) : null; const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'), id = await invSlot(code), k = await ecdh();
    const exp = Date.now() + 30 * 60e3; const cur = await raw(id);
    if (!await invWrite(id, Object.assign({step: 1, name: myName(), pub: k.pub, exp}, g ? {group: g.name} : {}), cur.time)) throw new Error('Try again');
    invite = {code, id, k, exp, ask: null, g}; view = {name: 'invite'}; draw();
    invite.t = setInterval(async () => { if (!invite || invite.busy) return; if (Date.now() > invite.exp) { const i = invite; stopInvite(); invWrite(i.id, null, (await raw(i.id)).time).catch(() => {}); view = {name: 'people', msg: 'The code ran out. Make a new one.'}; draw(); return; }
      invite.busy = true; try { const r = await invRead(invite.id); if (r.m && r.m.step === 2 && !invite.ask) { invite.ask = r.m; invite.time = r.time; draw(); } } catch (e) {} finally { if (invite) invite.busy = false; } }, 2500); }
  async function allowInvite(yes) { const i = invite; if (!i || !i.ask) return; stopInvite();
    try { if (!yes) { await invWrite(i.id, {step: 9}, i.time); view = {name: 'people', msg: 'Not linked.'}; draw(); return; }
      const sec = await secret(i.k.kp, i.ask.pub);
      if (i.g) { const iv = crypto.getRandomValues(new Uint8Array(12)), box = b64(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await wrapKey(sec), enc.encode(i.g.id)));
        await invWrite(i.id, {step: 3, name: myName(), group: i.g.name, box, biv: b64(iv)}, i.time);
        view = {name: 'people', msg: '✔ ' + i.ask.name + ' is in ' + i.g.name + ' now. Everyone in it sees the same lists.'}; }
      else { await invWrite(i.id, {step: 3, name: myName()}, i.time); addLink(sec, i.ask.name); view = {name: 'people', msg: '✔ Linked with ' + i.ask.name + '. You can send each other to-do lists now.'}; }
      askNotify(); draw(); SL.sync('link'); }
    catch (e) { view = {name: 'people', msg: "Couldn't link: " + (e.message || e)}; draw(); } }
  async function joinInvite(code) { code = String(code || '').replace(/\D/g, ''); if (code.length !== 6) throw new Error('Type the 6 numbers.');
    const id = await invSlot(code), r = await invRead(id); if (!r.m || r.m.step !== 1 || (r.m.exp && Date.now() > r.m.exp)) throw new Error("That code isn't working. Ask for a new one.");
    const k = await ecdh(); if (!await invWrite(id, {step: 2, name: myName(), pub: k.pub}, r.time)) throw new Error('Someone else used that code. Ask for a new one.');
    const sec = await secret(k.kp, r.m.pub), until = Date.now() + 5 * 60e3;
    while (Date.now() < until) { await new Promise(ok => setTimeout(ok, 2500)); const x = await invRead(id).catch(() => ({m: null}));
      if (x.m && x.m.step === 3) { invWrite(id, null, x.time).catch(() => {}); askNotify();
        if (x.m.box) { const K = dec.decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(x.m.biv)}, await wrapKey(sec), unb64(x.m.box))); addLink(K, x.m.group, true); SL.sync('link'); return x.m.group; }
        addLink(sec, r.m.name); SL.sync('link'); return r.m.name; }
      if (x.m && x.m.step === 9) throw new Error(r.m.name + ' said no.'); if (!x.m) break; }
    throw new Error('No answer. Ask ' + r.m.name + ' to tap Allow, then try a new code.'); }
  function askNotify() { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} }
  SL.unlink = K => { const o = links(); o.links = o.links.filter(l => l.id !== K); saveLinks(o); const c = cache(); delete c[K]; setCache(c); draw(); badge(); };

  // ---------- turning text into items (a pasted list, a Facebook message, a list Claude wrote) ----------
  // One item per line. A line like "WinCo:" or "Store: WinCo" or "## Walmart" sets the store for the lines after it.
  SL.parse = (text, stores) => { const out = []; let store = ''; const known = (stores || SL.stores()).map(s => s.toLowerCase());
    String(text || '').replace(/\r/g, '').split('\n').forEach(line => { let t = line.trim(); if (!t) return;
      if (/^(title|list)\s*:/i.test(t)) return;
      let m = t.match(/^(?:#+\s*)?(?:store|shop)\s*[:\-]\s*(.+)$/i) || t.match(/^(?:#+\s*)?\**([^:*]{2,30}?)\**\s*:\s*$/) || (t.match(/^#+\s*(.+)$/));
      if (m) { store = m[1].replace(/\*+/g, '').trim(); return; }
      if (known.includes(t.toLowerCase().replace(/[:*#]/g, '').trim())) { store = t.replace(/[:*#]/g, '').trim(); return; }
      let done = false; const d = t.match(/^[-*•·]?\s*\[(x|X|✓| )\]\s*/); if (d) { done = d[1] !== ' '; t = t.slice(d[0].length); }
      t = t.replace(/^(\d+[.)]|[-*•·☐☑✔✓])\s*/, '').replace(/\*\*/g, '').trim(); if (t) out.push({text: t.slice(0, 200), store, done}); });
    return out.slice(0, 300); };

  // ---------- sending a list ----------
  async function sendList(K, title, day, its) { const me = meId(), t = now(), id = rid(), l = {id, title: String(title || 'To-do list').slice(0, 80), day: day || today(), from: me, fromName: myName(), created: t, at: t, items: {}, chat: []};
    its.forEach((x, n) => { const iid = rid() + n; l.items[iid] = {id: iid, text: x.text, store: x.store || '', done: !!x.done, n, at: t, by: me}; });
    const b = boxOf(K); b.data.lists[id] = l; b.dirty = true; saveBox(K, b); markRead(K, l); await SL.sync('send'); return id; }

  // ---------- the window ----------
  const CSS = `.sl-modal{position:fixed;inset:0;background:rgba(5,20,30,.55);display:grid;place-items:center;z-index:9000;padding:1rem}
.sl-modal.sl-hide{display:none}.sl-card{background:var(--card,#fff);color:var(--text,#14232b);border:2px solid var(--line,#b9d3e1);border-radius:14px;max-width:720px;width:100%;max-height:92vh;overflow:auto;padding:1rem 1.1rem;box-shadow:0 10px 40px rgba(0,0,0,.3)}
.sl-card h2{margin:.1rem 0 .5rem;font-size:1.25rem}.sl-card h3{margin:.8rem 0 .3rem;font-size:1.02rem;color:var(--brand,#1d5f7a)}
.sl-row{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;margin:.35rem 0}.sl-card button,.sl-card select,.sl-card input,.sl-card textarea{font:inherit;min-height:44px;border-radius:10px;border:2px solid var(--line,#b9d3e1);padding:.4rem .7rem;background:var(--card,#fff);color:var(--text,#14232b)}
.sl-card button{cursor:pointer;font-weight:600}.sl-card button.sl-pri{background:var(--brand,#1d5f7a);color:var(--on-brand,#fff);border-color:var(--brand,#1d5f7a)}.sl-card button.sl-bad{color:var(--bad,#b42318)}
.sl-card textarea{width:100%;min-height:7rem}.sl-grow{flex:1;min-width:10rem}.sl-muted{color:var(--muted,#53646d);font-size:.9rem}
.sl-it{display:flex;align-items:center;gap:.5rem;border-bottom:1px solid var(--line,#b9d3e1);padding:.3rem 0}.sl-it input[type=checkbox]{width:26px;height:26px;min-height:0;flex:none}
.sl-it .sl-t{flex:1;min-width:0;overflow-wrap:anywhere;cursor:text}.sl-it.sl-done .sl-t{text-decoration:line-through;color:var(--muted,#53646d)}.sl-it select{max-width:9.5rem}
.sl-pc{display:block;width:100%;text-align:left;margin:.3rem 0}.sl-new{background:var(--bad,#b42318);color:#fff;border-radius:8px;padding:0 .4rem;font-size:.8rem;margin-left:.3rem}
.sl-chat{border:2px solid var(--line,#b9d3e1);border-radius:10px;padding:.4rem .6rem;max-height:14rem;overflow:auto}.sl-msg{margin:.25rem 0}.sl-msg.sl-me{text-align:right}.sl-msg b{font-size:.85rem}
.sl-code{font-size:2.2rem;font-weight:800;letter-spacing:.3rem;text-align:center;margin:.4rem 0}
.sl-banner{position:fixed;left:50%;top:.8rem;transform:translateX(-50%);z-index:9100;background:var(--brand,#1d5f7a);color:var(--on-brand,#fff);padding:.6rem .8rem;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.35);display:flex;gap:.5rem;align-items:center;max-width:94vw;font-weight:600}
.sl-banner button{font:inherit;min-height:40px;border-radius:9px;border:2px solid currentColor;background:transparent;color:inherit;padding:.2rem .6rem;cursor:pointer}
@media print{.sl-modal,.sl-banner{display:none!important}}`;
  function ensureDom() { if (document.getElementById('slModal')) return; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const m = document.createElement('div'); m.id = 'slModal'; m.className = 'sl-modal sl-hide'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'slH');
    m.innerHTML = '<div class="sl-card" id="slCard"></div>'; document.body.appendChild(m);
    m.addEventListener('click', e => { if (e.target === m) SL.close(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('sl-hide')) SL.close(); }); }
  SL.open = v => { if (!C) return; ensureDom(); view = v && v.name ? v : {name: 'home'}; document.getElementById('slModal').classList.remove('sl-hide'); draw(); SL.sync('open');
    setTimeout(() => { const h = document.getElementById('slH'); if (h) h.focus(); }, 30); };
  SL.close = () => { const m = document.getElementById('slModal'); if (m) m.classList.add('sl-hide'); if (view.name === 'invite') stopInvite(); view = {name: 'home'}; };
  const isOpen = () => { const m = document.getElementById('slModal'); return m && !m.classList.contains('sl-hide'); };
  const storeOpts = (sel, extra) => { const all = SL.stores(); (extra || []).forEach(s => { if (s && !all.some(x => x.toLowerCase() === s.toLowerCase())) all.push(s); });
    return '<option value="">No store</option>' + all.map(s => `<option${s === sel ? ' selected' : ''}>${esc(s)}</option>`).join(''); };
  const head = (t, back) => `<div class="sl-row">${back ? `<button type="button" data-go="${back}">← Back</button>` : ''}<h2 id="slH" tabindex="-1" class="sl-grow" style="margin:0">${t}</h2><button type="button" data-x aria-label="Close">✕ Close</button></div>`;

  function draw() { if (!isOpen()) return; const c = document.getElementById('slCard'); let h = '';
    const ppl = SL.people();
    if (view.name === 'home') { const all = SL.lists();
      h = head('📨 Shared to-do lists') + '<p class="sl-muted">Lists you share with a trusted person. You both can change them, and each list has its own chat.</p>'
        + `<div class="sl-row"><button type="button" class="sl-pri" data-go="send"${ppl.length ? '' : ' disabled'}>➕ Send a list</button><button type="button" data-go="people">👪 My group and trusted people (${ppl.length})</button><button type="button" data-go="stores">🛒 My stores</button></div>`
        + (ppl.length ? '' : '<p>First link a trusted person or create a group: tap <b>👪 My group and trusted people</b>.</p>')
        + (all.length ? all.map(x => { const its = items(x.list), d = its.filter(i => i.done).length, mine = x.list.from === meId();
            return `<button type="button" class="sl-pc" data-open="${esc(x.link.id)}|${esc(x.list.id)}"><b>${esc(x.list.title)}</b>${unreadOf(x.link.id, x.list) ? '<span class="sl-new">new</span>' : ''}<br><span class="sl-muted">${mine ? 'You sent it to ' + esc(x.link.name) : 'From ' + esc(x.link.group ? (x.list.fromName || x.link.name) + ' in ' + x.link.name : x.link.name)} · ${esc(dayText(x.list.day))} · ${d} of ${its.length} done${(x.list.chat || []).length ? ' · 💬 ' + x.list.chat.length : ''}</span></button>`; }).join('')
          : (ppl.length ? '<p class="sl-muted">No shared lists yet.</p>' : ''))
        + (extVoice() ? `<p class="sl-muted">🔊 To hear "Incoming to-do list" out loud, turn on <b>Setup › 🔊 Speech and alerts › Say when someone sends me a list</b> (starts off). It is ${voiceOn() ? 'on' : 'off'} now.</p>` : `<p><label><input type="checkbox" id="slVoice"${voiceOn() ? ' checked' : ''} style="min-height:0;width:22px;height:22px;vertical-align:middle"> 🔊 On this device, say "Incoming to-do list" out loud when a list or message comes in (starts off)</label></p>`)
        + '<p class="sl-muted" id="slStatus" aria-live="polite"></p>'; }
    else if (view.name === 'people') {
      h = head('👪 My group and trusted people', 'home') + '<p class="sl-muted">Send to-do lists to the people you trust, and get theirs. Link once; it works on all your linked devices.</p>'
        + (view.msg ? `<p role="status"><b>${esc(view.msg)}</b></p>` : '')
        + `<div class="sl-row"><label class="sl-grow">The name others see <input type="text" id="slMe" maxlength="40" value="${esc(links().me.name || (C.myName && C.myName()) || '')}" placeholder="Your first name" aria-label="The name others see"></label><button type="button" data-act="me">Save</button></div>`
        + (ppl.length ? ppl.map(p => `<div class="sl-it"><span class="sl-t">${p.group ? '👪' : '👤'} ${esc(p.name)}${p.group ? ' <span class="sl-muted">(group)</span>' : ''}</span>${p.group ? `<button type="button" data-addto="${esc(p.id)}">➕ Add someone</button>` : ''}<button type="button" data-rename="${esc(p.id)}">✏️ Rename</button><button type="button" class="sl-bad" data-unlink="${esc(p.id)}">Remove</button></div>`).join('') : '<p class="sl-muted">Nobody yet.</p>')
        + '<h3>👪 Create your own group</h3><p class="sl-muted">For a family or a team: everyone in the group sees the same lists and chat. Make it, then tap ➕ Add someone for each person.</p>'
        + '<div class="sl-row"><input type="text" id="slGroup" maxlength="40" class="sl-grow" placeholder="Name of the group, like Our family" aria-label="Name of the group"><button type="button" class="sl-pri" data-act="group">👪 Create the group</button></div>'
        + '<h3>➕ Link one person, or join a group</h3><p class="sl-muted">Do this together, each on your own Study Buddy. One of you shows a code, the other types it.</p>'
        + '<div class="sl-row"><button type="button" class="sl-pri" data-act="invite">🔢 Show my code</button></div>'
        + '<div class="sl-row"><input type="text" inputmode="numeric" maxlength="7" id="slJoin" placeholder="Their 6 numbers" aria-label="Their 6-number code" class="sl-grow"><button type="button" data-act="join">Link</button></div><p id="slJoinMsg" aria-live="polite"></p>'; }
    else if (view.name === 'invite') { const i = invite, gn = i && i.g ? i.g.name : '';
      h = head('🔢 Your code', 'people') + (i ? (i.ask ? `<p style="font-size:1.15rem"><b>${esc(i.ask.name)}</b> wants ${gn ? 'to join <b>' + esc(gn) + '</b>' : 'to share to-do lists with you'}. Is that the right person?</p><div class="sl-row"><button type="button" class="sl-pri" data-act="allow">✔ Yes, allow</button><button type="button" data-act="deny">✕ No</button></div>`
          : `<p>${gn ? 'To add someone to <b>' + esc(gn) + '</b>: ask' : 'Ask'} the other person to open their Study Buddy › ✅ To-dos › 📨 Shared lists › 👪 My group and trusted people, and type:</p><div class="sl-code" aria-label="Code ${i.code.split('').join(' ')}">${i.code.slice(0, 3)} ${i.code.slice(3)}</div><p class="sl-muted">Good for 30 minutes, one time. Keep this open. You'll be asked to allow them.</p>`)
        : '<p>Making a code…</p>'); }
    else if (view.name === 'stores') { const st = SL.stores();
      h = head('🛒 My stores', 'home') + '<p class="sl-muted">The stores you shop at. Shopping lists are sorted by these, in this order.</p>'
        + (st.length ? st.map((s, n) => `<div class="sl-it"><span class="sl-t">${esc(s)}</span><button type="button" data-up="${n}" aria-label="Move ${esc(s)} up"${n ? '' : ' disabled'}>▲</button><button type="button" class="sl-bad" data-rmstore="${n}">Remove</button></div>`).join('') : '<p class="sl-muted">No stores yet.</p>')
        + '<div class="sl-row"><input type="text" id="slStoreNew" maxlength="30" placeholder="Add a store" aria-label="Store name" class="sl-grow"><button type="button" class="sl-pri" data-act="addstore">Add</button></div>'; }
    else if (view.name === 'send') { const mine = (C.localLists ? C.localLists() : []).filter(l => l && l.items && l.items.length);
      h = head('➕ Send a to-do list', 'home')
        + `<div class="sl-row"><label>To <select id="slTo">${ppl.map(p => `<option value="${esc(p.id)}"${p.id === view.K ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label>For the day <input type="date" id="slDay" value="${esc(view.day || today())}"></label></div>`
        + `<div class="sl-row"><input type="text" id="slTitle" maxlength="80" class="sl-grow" aria-label="Name of the list" value="${esc(view.title || 'Shopping list for ' + new Date().toLocaleDateString([], {weekday: 'long'}))}"></div>`
        + (mine.length ? `<div class="sl-row"><label>Start from one of my lists <select id="slFrom"><option value="">(none)</option>${mine.map(l => `<option value="${esc(l.id)}">${esc(l.title)} (${l.items.length})</option>`).join('')}</select></label></div>` : '')
        + '<p class="sl-muted">Or type or paste the list here, one thing per line. A line with just a store name and a colon (like <b>WinCo:</b>) puts the lines under it in that store. Works with a list copied from Facebook Messenger, a text, or Claude.</p>'
        + `<textarea id="slText" aria-label="The list, one per line">${esc(view.text || '')}</textarea>`
        + `<div class="sl-row"><label>Store for lines with none <select id="slStore">${storeOpts('')}</select></label><label class="sl-row" style="margin:0"><input type="file" id="slFile" accept=".txt,.md,.csv,text/plain" style="min-height:0;border:0;padding:0" aria-label="Upload a list file"></label></div>`
        + '<div class="sl-row"><button type="button" class="sl-pri" data-act="send">📨 Send it</button><span id="slSendMsg" aria-live="polite"></span></div>'; }
    else if (view.name === 'list') { const lk = links().links.find(l => l.id === view.K), b = lk && boxOf(view.K), l = b && b.data.lists[view.id];
      if (!l || l.del) { view = {name: 'home'}; return draw(); } markRead(view.K, l);
      const its = items(l).sort((p, q) => (p.n || 0) - (q.n || 0) || String(p.at).localeCompare(String(q.at))), st = SL.stores(), used = its.map(i => i.store).filter(Boolean);
      const order = s => { const i = st.findIndex(x => x.toLowerCase() === String(s).toLowerCase()); return s ? (i < 0 ? 500 : i) : 999; };
      const groups = {}; its.forEach(i => { (groups[i.store || ''] = groups[i.store || ''] || []).push(i); });
      const keys = Object.keys(groups).sort((p, q) => order(p) - order(q) || p.localeCompare(q)), d = its.filter(i => i.done).length, me = meId();
      h = head('📋 ' + esc(l.title), 'home') + `<p class="sl-muted">${l.from === me ? 'You shared it with ' + esc(lk.name) : 'From ' + esc(lk.group ? (l.fromName || '') + ' in ' + lk.name : lk.name)} · for ${esc(dayText(l.day))} · ${d} of ${its.length} done</p>`
        + keys.map(k => `<h3>${k ? '🛒 ' + esc(k) : (keys.length > 1 ? 'Other' : '')}</h3>` + groups[k].sort((p, q) => (p.done ? 1 : 0) - (q.done ? 1 : 0)).map(i => `<div class="sl-it${i.done ? ' sl-done' : ''}"><input type="checkbox" data-tick="${esc(i.id)}"${i.done ? ' checked' : ''} aria-label="Done: ${esc(i.text)}"><span class="sl-t" data-edit="${esc(i.id)}" tabindex="0" title="Tap to change">${esc(i.text)}</span><select data-store="${esc(i.id)}" aria-label="Store for ${esc(i.text)}">${storeOpts(i.store, used)}</select><button type="button" data-del="${esc(i.id)}" aria-label="Delete ${esc(i.text)}">✕</button></div>`).join('')).join('')
        + (its.length ? '' : '<p class="sl-muted">Empty. Add something below.</p>')
        + `<div class="sl-row"><input type="text" id="slAdd" maxlength="200" class="sl-grow" placeholder="Add something" aria-label="Add something to this list"><select id="slAddStore" aria-label="Store">${storeOpts(view.lastStore || '', used)}</select><button type="button" class="sl-pri" data-act="additem">Add</button></div>`
        + `<div class="sl-row"><button type="button" data-act="read">🗣 Read it out loud</button>${C.copyToMine ? '<button type="button" data-act="copy">📋 Copy to my lists</button>' : ''}<button type="button" data-act="cleardone">Remove ticked items</button><button type="button" class="sl-bad" data-act="dellist">🗑 Delete for both</button></div>`
        + '<h3>💬 Chat about this list</h3><div class="sl-chat" id="slChat" aria-live="polite">' + ((l.chat || []).length ? l.chat.map(m => `<div class="sl-msg${m.by === me ? ' sl-me' : ''}"><b>${esc(m.by === me ? 'You' : (m.name || lk.name))}</b> <span class="sl-muted">${esc(timeText(m.at))}</span><br>${esc(m.text)}</div>`).join('') : '<p class="sl-muted">No messages yet.</p>') + '</div>'
        + '<div class="sl-row"><input type="text" id="slSay" maxlength="500" class="sl-grow" placeholder="Write a message" aria-label="Message about this list"><button type="button" class="sl-pri" data-act="chat">Send</button></div>'
        + '<p class="sl-muted" id="slStatus" aria-live="polite"></p>'; }
    // Keep what the person is typing when a background refresh redraws this window (same view only).
    const keep = {}, was = document.activeElement, focusId = was && c.contains(was) ? was.id : '', sel = focusId && 'selectionStart' in was ? [was.selectionStart, was.selectionEnd] : null, vk = view.name + '|' + (view.id || '') + '|' + (view.K || '');
    if (c.dataset.vk === vk) c.querySelectorAll('input[id],textarea[id],select[id]').forEach(e => { if (e.dataset.typed) keep[e.id] = e.type === 'checkbox' ? e.checked : e.value; });
    c.innerHTML = h; c.dataset.vk = vk;
    Object.keys(keep).forEach(id => { const e = document.getElementById(id); if (!e || !c.contains(e)) return; if (e.type === 'checkbox') e.checked = keep[id]; else e.value = keep[id]; e.dataset.typed = '1'; });
    if (!c.dataset.typedOn) { c.dataset.typedOn = '1'; const mark = ev => { if (ev.target && ev.target.dataset) ev.target.dataset.typed = '1'; }; c.addEventListener('input', mark); c.addEventListener('change', mark); }
    wire(c); if (focusId) { const f = document.getElementById(focusId); if (f && c.contains(f)) { f.focus(); if (sel && keep[focusId] != null) try { f.setSelectionRange(sel[0], sel[1]); } catch (e) {} } } if (view.name === 'list') { const ch = document.getElementById('slChat'); if (ch) ch.scrollTop = ch.scrollHeight; } }

  function wire(c) { const q = s => c.querySelector(s), all = s => c.querySelectorAll(s);
    all('[data-x]').forEach(b => b.onclick = SL.close);
    const vo = q('#slVoice'); if (vo) vo.onchange = () => { C.set('sharedlists_voice', vo.checked ? '1' : '0'); if (vo.checked) say('Incoming to-do lists will be read out loud.'); };
    all('[data-go]').forEach(b => b.onclick = () => { if (view.name === 'invite') stopInvite(); view = {name: b.dataset.go}; draw(); });
    all('[data-open]').forEach(b => b.onclick = () => { const [K, id] = b.dataset.open.split('|'); view = {name: 'list', K, id}; draw(); });
    all('[data-unlink]').forEach(b => b.onclick = () => { if (b.dataset.arm) SL.unlink(b.dataset.unlink); else { b.dataset.arm = 1; b.textContent = 'Tap again to remove'; } });
    all('[data-rmstore]').forEach(b => b.onclick = () => { const s = SL.stores(); s.splice(+b.dataset.rmstore, 1); SL.setStores(s); draw(); });
    all('[data-up]').forEach(b => b.onclick = () => { const s = SL.stores(), n = +b.dataset.up; [s[n - 1], s[n]] = [s[n], s[n - 1]]; SL.setStores(s); draw(); });
    const act = (n, fn) => { const b = q(`[data-act="${n}"]`); if (b) b.onclick = fn; };
    all('[data-addto]').forEach(b => b.onclick = () => startInvite(b.dataset.addto).catch(e => { view = {name: 'people', msg: "Couldn't make a code: " + (e.message || e)}; draw(); }));
    all('[data-rename]').forEach(b => b.onclick = () => { const o = links(), l = o.links.find(x => x.id === b.dataset.rename); if (!l) return; const row = b.closest('.sl-it');
      row.innerHTML = `<input type="text" maxlength="40" class="sl-grow" value="${esc(l.name)}" aria-label="New name"><button type="button" class="sl-pri">Save</button>`;
      const inp = row.querySelector('input'); inp.focus(); const done = () => { const v = inp.value.trim(); if (v) { const o2 = links(), l2 = o2.links.find(x => x.id === l.id); if (l2) { l2.name = v.slice(0, 40); saveLinks(o2); } } draw(); };
      row.querySelector('button').onclick = done; inp.onkeydown = e => { if (e.key === 'Enter') done(); }; });
    act('me', () => { const o = links(); o.me.name = q('#slMe').value.trim().slice(0, 40); saveLinks(o); view = {name: 'people', msg: '✔ Saved. Others see you as ' + myName() + '.'}; draw(); });
    act('group', () => { const n = q('#slGroup').value.trim(); if (!n) { q('#slGroup').focus(); return; } const K = SL.makeGroup(n); startInvite(K).catch(e => { view = {name: 'people', msg: '✔ ' + n + ' is made. Tap ➕ Add someone to add people. (' + (e.message || e) + ')'}; draw(); }); });
    act('invite', () => startInvite().catch(e => { view = {name: 'people', msg: "Couldn't make a code: " + (e.message || e) + (navigator.onLine ? '' : ' (you are offline)')}; draw(); }));
    act('allow', () => allowInvite(true)); act('deny', () => allowInvite(false));
    act('join', async () => { const m = q('#slJoinMsg'), b = q('[data-act=join]'); m.textContent = 'Waiting for them to tap Allow…'; b.disabled = true;
      try { const who = await joinInvite(q('#slJoin').value); view = {name: 'people', msg: '✔ Linked with ' + who + '. You can send to-do lists now.'}; draw(); }
      catch (e) { m.textContent = e.message || String(e); b.disabled = false; } });
    const j = q('#slJoin'); if (j) j.onkeydown = e => { if (e.key === 'Enter') q('[data-act=join]').click(); };
    act('addstore', () => { const v = q('#slStoreNew').value.trim(); if (!v) return; SL.setStores(SL.stores().concat([v])); draw(); setTimeout(() => { const i = document.getElementById('slStoreNew'); if (i) i.focus(); }, 0); });
    const sn = q('#slStoreNew'); if (sn) sn.onkeydown = e => { if (e.key === 'Enter') q('[data-act=addstore]').click(); };
    const from = q('#slFrom'); if (from) from.onchange = () => { const l = (C.localLists() || []).find(x => x.id === from.value); if (!l) return;
      q('#slTitle').value = l.title; let cur = null; q('#slText').value = l.items.filter(i => !i.done).map(i => { const pre = (i.store || '') !== (cur || '') ? (i.store ? i.store + ':\n' : '') : ''; cur = i.store || ''; return pre + i.text; }).join('\n'); };
    const f = q('#slFile'); if (f) f.onchange = async () => { const file = f.files[0]; if (!file) return; try { q('#slText').value = (q('#slText').value ? q('#slText').value + '\n' : '') + (await file.text()); } catch (e) {} f.value = ''; };
    act('send', async () => { const m = q('#slSendMsg'), K = q('#slTo').value, its = SL.parse(q('#slText').value), def = q('#slStore').value;
      if (!K) { m.textContent = 'Link a trusted person first.'; return; } if (!its.length) { m.textContent = 'Type or paste at least one thing.'; return; }
      its.forEach(i => { if (!i.store) i.store = def; }); m.textContent = 'Sending…'; q('[data-act=send]').disabled = true;
      try { const id = await sendList(K, q('#slTitle').value.trim(), q('#slDay').value, its); view = {name: 'list', K, id}; draw(); }
      catch (e) { m.textContent = "Couldn't send: " + (e.message || e); q('[data-act=send]').disabled = false; } });
    // inside one list
    const K = view.K, id = view.id;
    all('[data-tick]').forEach(cb => cb.onchange = () => edit(K, id, l => { const i = l.items[cb.dataset.tick]; if (i) { i.done = cb.checked; i.at = now(); i.by = meId(); } }));
    all('[data-store]').forEach(s => s.onchange = () => edit(K, id, l => { const i = l.items[s.dataset.store]; if (i) { i.store = s.value; i.at = now(); i.by = meId(); } }));
    all('[data-del]').forEach(b => b.onclick = () => edit(K, id, l => { const i = l.items[b.dataset.del]; if (i) { i.del = true; i.at = now(); i.by = meId(); } }));
    all('[data-edit]').forEach(sp => { const go = () => { const l = boxOf(K).data.lists[id], i = l && l.items[sp.dataset.edit]; if (!i) return;
        const inp = document.createElement('input'); inp.type = 'text'; inp.value = i.text; inp.maxLength = 200; inp.className = 'sl-grow'; inp.setAttribute('aria-label', 'Change this item'); sp.replaceWith(inp); inp.focus(); inp.select();
        let gone = false; const done = () => { if (gone) return; gone = true; const v = inp.value.trim(); if (v && v !== i.text) edit(K, id, l2 => { const x = l2.items[i.id]; if (x) { x.text = v.slice(0, 200); x.at = now(); x.by = meId(); } }); else draw(); };
        inp.onkeydown = e => { if (e.key === 'Enter') done(); if (e.key === 'Escape') { gone = true; draw(); } }; inp.onblur = done; };
      sp.onclick = go; sp.onkeydown = e => { if (e.key === 'Enter') go(); }; });
    act('additem', () => { const v = q('#slAdd').value.trim(), s = q('#slAddStore').value; if (!v) return; view.lastStore = s;
      edit(K, id, l => { const iid = rid(), n = Object.keys(l.items).length; l.items[iid] = {id: iid, text: v.slice(0, 200), store: s, done: false, n, at: now(), by: meId()}; });
      setTimeout(() => { const i = document.getElementById('slAdd'); if (i) i.focus(); }, 0); });
    const ad = q('#slAdd'); if (ad) ad.onkeydown = e => { if (e.key === 'Enter') q('[data-act=additem]').click(); };
    act('read', () => { const l = boxOf(K).data.lists[id]; const its = items(l).filter(i => !i.done); say(its.length ? l.title + '. ' + its.slice(0, 25).map(i => i.text + (i.store ? ' at ' + i.store : '')).join('. ') + '.' : 'Everything on ' + l.title + ' is done.'); });
    act('copy', () => { const l = boxOf(K).data.lists[id]; try { C.copyToMine({title: l.title, day: l.day, items: items(l).map(i => ({text: i.text, store: i.store, done: i.done}))}); status('✔ Copied to your own lists.'); } catch (e) { status("Couldn't copy: " + (e.message || e)); } });
    act('cleardone', () => edit(K, id, l => { Object.values(l.items).forEach(i => { if (i && i.done && !i.del) { i.del = true; i.at = now(); i.by = meId(); } }); }));
    act('dellist', () => { const b = q('[data-act=dellist]'); if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Tap again: deletes it for both of you'; return; }
      edit(K, id, l => { l.del = true; }); view = {name: 'home'}; draw(); });
    act('chat', () => { const v = q('#slSay').value.trim(); if (!v) return; edit(K, id, l => { (l.chat = l.chat || []).push({id: rid(), by: meId(), name: myName(), text: v.slice(0, 500), at: now()}); });
      markRead(K, boxOf(K).data.lists[id]); setTimeout(() => { const i = document.getElementById('slSay'); if (i) i.focus(); }, 0); });
    const sy = q('#slSay'); if (sy) sy.onkeydown = e => { if (e.key === 'Enter') q('[data-act=chat]').click(); }; }

  // ---------- start ----------
  SL.init = cfg => { C = cfg; if (!ready()) return false; meId();
    const tick = () => { if (links().links.length) SL.sync('timer'); };
    clearInterval(pollT); pollT = setInterval(tick, 30e3);   // also while the window is in the background, so the alert still comes
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
    window.addEventListener('online', tick); window.addEventListener('focus', tick);
    window.addEventListener('storage', e => { if (e.key === C.linksKey || e.key === C.cacheKey) { badge(); draw(); } });
    setTimeout(tick, 1500); badge(); return true; };
  SL.ready = ready;
  SL.openPeople = () => SL.open({name: 'people'});
  SL._test = {merge, parse: (t, s) => SL.parse(t, s)};
})();

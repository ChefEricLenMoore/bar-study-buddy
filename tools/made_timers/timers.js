// ===================== ⏰ MY SCHEDULE: TIMERS ON MADE REMOTES (Eric 2026-12-21; the same as ELM Computer View's RULES 51 and 57) =====================
// One file for every copy: tools/made_timers/timers.js, put in by tools/patch_made_timers.py. Change it there, not here.
// A made remote can press one of its buttons at a set time. The times are kept in S.rmTimers and travel to every linked
// device like everything else; the device the remote is for does the pressing itself, so the phone may be off.
// A web app can only do that while it is open and the device is awake. A time that passed anyway is never pressed late by
// surprise: the device says what was missed and offers Do it now.
//   S.rmTimers: {id, device, remote, btn, time 'HH:MM', days [0-6], mins, off, since}
//   S.rmPicks:  {id 'ov_<a>_<b>', device, keep: timer id | 'both'}   a choice between two timers that overlap
const MT_APP = '__APP__', MT_SEEN = KEY.replace(/state$/, '') + 'timerSeen';   // timer…: stays on this device
const MT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MT_WEEK = 7 * 1440, MT_LATE = 5 * 60e3, MT_TRIES = 3, MT_RETRY = 2 * 60e3, MT_COUNT = 10, MT_MAX = 60;
let mtView = '', mtForm = null, mtBusyNow = false, mtTimer = null, mtTyped = 0, mtNote = '';   // mtView: '' | 'list' | 'overlaps'
const mtMin = t => +t.time.slice(0, 2) * 60 + +t.time.slice(3, 5);
const mtClock = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), p = String(m % 60).padStart(2, '0'); return HOUR12() ? (h % 12 || 12) + ':' + p + (h < 12 ? ' AM' : ' PM') : String(h).padStart(2, '0') + ':' + p; };
const mtDaysText = d => d.length === 7 ? 'Every day' : d.join() === '1,2,3,4,5' ? 'Monday to Friday' : d.map(x => MT_DAYS[x]).join(', ');
const mtLen = m => m < 60 ? m + ' minutes' : m === 60 ? '1 hour' : m % 60 ? Math.floor(m / 60) + ' h ' + m % 60 + ' min' : m / 60 + ' hours';
const mtOk = t => !!t && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time || '') && Array.isArray(t.days) && t.days.length > 0 && t.mins > 0;
// The remote and button of a timer; null when either was deleted (here or on another device).
function mtOf(t){ const r = S.remotes.find(x => x.id === t.remote), b = r && (r.buttons || []).find(x => x.id === t.btn); return b ? {r, b} : null; }
function mtFor(dev){ return S.rmTimers.filter(t => t.device === dev && mtOk(t) && mtOf(t)).sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : a.id < b.id ? -1 : 1); }

// ----- Overlaps: every pair of timers on one device whose times run into each other. A chosen one stays in the list. -----
const mtPickId = (a, b) => 'ov_' + [a.id, b.id].sort().join('_');
function mtClash(a, b){ const da = new Set(), db = new Set();
  for (const x of a.days) for (const y of b.days) { const d = ((y * 1440 + mtMin(b)) - (x * 1440 + mtMin(a)) + MT_WEEK) % MT_WEEK; if (d < a.mins || MT_WEEK - d < b.mins) { da.add(x); db.add(y); } }
  return da.size ? [[...da].sort(), [...db].sort()] : null; }
function mtOverlaps(dev){ const on = mtFor(dev).filter(t => !t.off), out = [];
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) { const c = mtClash(on[i], on[j]); if (!c) continue;
    const p = S.rmPicks.find(x => x.id === mtPickId(on[i], on[j])), keep = p && [on[i].id, on[j].id, 'both'].includes(p.keep) ? p.keep : '';
    out.push({a: on[i], b: on[j], da: c[0], db: c[1], keep}); }
  return out; }
// The days a timer really presses: its own days without those it gave up in an overlap.
function mtLive(t, ovs){ if (t.off) return []; const lost = new Set();
  for (const o of ovs) { if (!o.keep || o.keep === 'both' || o.keep === t.id) continue; if (o.a.id === t.id) o.da.forEach(d => lost.add(d)); else if (o.b.id === t.id) o.db.forEach(d => lost.add(d)); }
  return t.days.filter(d => !lost.has(d)); }
function mtTimes(dev, from, to){ const ovs = mtOverlaps(dev), out = [];   // every press between two moments, earliest first
  for (const t of mtFor(dev)) { const live = mtLive(t, ovs); if (!live.length) continue; const d = new Date(from); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 1);
    for (; d.getTime() <= to; d.setDate(d.getDate() + 1)) { const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +t.time.slice(0, 2), +t.time.slice(3, 5)).getTime();
      if (at > from && at <= to && live.includes(d.getDay()) && at >= Date.parse(t.since || 0)) out.push({t, at}); } }
  return out.sort((x, y) => x.at - y.at); }
function mtNext(dev){ return mtTimes(dev, Date.now(), Date.now() + 8 * 86400e3)[0] || null; }
function mtNextText(dev){ const n = mtNext(dev); if (!n) return ''; const d = new Date(n.at), today = new Date().toDateString() === d.toDateString();
  return 'Next: ' + (today ? 'today' : MT_DAYS[d.getDay()]) + ' ' + mtClock(mtMin(n.t)) + ', ' + mtOf(n.t).b.name; }

// ----- On the remote -----
function mtDraw(){ const box = $('mtBox'); if (!box) return; const r = rmOpen && rmOpen.remoteId && S.remotes.find(x => x.id === rmOpen.remoteId);
  box.classList.toggle('hidden', !r); mtHere(); if (!r) { box.innerHTML = ''; mtView = ''; mtForm = null; return; }
  if (mtForm && (mtForm.remote !== r.id || !$('mtStep'))) mtForm = null;
  if (mtForm) return;   // someone is filling in a time: a sync must not wipe it
  if (box.dataset.r !== r.id) { box.dataset.r = r.id; mtView = ''; mtNote = ''; }
  const dev = r.device, name = esc(rmName(dev)), mine = mtFor(dev).filter(t => t.remote === r.id), ovs = mtOverlaps(dev), open = ovs.filter(o => !o.keep).length, next = mtNextText(dev);
  if (!ovs.length && mtView === 'overlaps') mtView = '';
  const pill = t => { const x = mtOf(t); return `<span class="mt-pill" style="background:${esc(x.b.color)}">${esc(x.b.name)}</span>`; };
  let h = `<div class="mt-bar1"><button type="button" class="primary" id="mtOpen" aria-expanded="${mtView === 'list'}">⏰ My schedule${mine.length ? ' (' + mine.length + ')' : ''}</button>${ovs.length ? `<button type="button" id="mtOvOpen" class="${open ? 'mt-warn' : 'mt-done'}" aria-expanded="${mtView === 'overlaps'}">${open ? `⚠ ${open} overlapping timer${open === 1 ? '' : 's'} · choose` : `✓ ${ovs.length} overlapping timer${ovs.length === 1 ? '' : 's'} · chosen`}</button>` : ''}</div>`;
  if (next) h += `<p style="text-align:center;margin:0"><b>${esc(next)}</b></p>`;
  h += `<span class="msg" id="mtMsg" role="status">${esc(mtNote)}</span>`;
  if (mtView === 'overlaps') h += `<div class="mt-panel"><div class="mt-head"><b>Overlapping timers</b><button type="button" id="mtX" aria-label="Close the overlapping timers">✕</button></div>
    <p style="margin:0">Tap the one you want to keep. The other one stays quiet on those days only. Every overlap stays in this list, so you can switch any time.</p>${ovs.map((o, i) => { const one = (t, d) => { const m = mtMin(t), kept = o.keep === t.id, x = mtOf(t);
      return `<button type="button" class="mt-pick${kept ? ' kept' : o.keep && o.keep !== 'both' ? ' lost' : ''}" data-mtpick="${i}" data-keep="${esc(t.id)}" aria-pressed="${kept}">${mtClock(m)} – ${mtClock(m + t.mins)} ${pill(t)} <span class="mt-sub">${esc(x.r.name)} · ${esc(mtDaysText(d))}${kept ? ' · <b>✓ Keeping this one</b>' : o.keep && o.keep !== 'both' ? ' · <b>Off.</b> Tap to keep this one instead' : ''}</span></button>`; };
      return `<div class="mt-card${o.keep ? ' done' : ''}">${one(o.a, o.da)}${one(o.b, o.db)}<button type="button" class="mt-pick${o.keep === 'both' ? ' kept' : ''}" data-mtpick="${i}" data-keep="both" aria-pressed="${o.keep === 'both'}">${o.keep === 'both' ? '✓ Keeping both' : 'Keep both'}</button></div>`; }).join('')}</div>`;
  if (mtView === 'list') h += `<div class="mt-panel"><div class="mt-head"><b>My schedule</b><button type="button" id="mtX" aria-label="Close my schedule">✕</button></div>
    <p style="margin:0">At these times <b>${name}</b> presses the button by itself.<br>⚠️ <b>The ${MT_APP} must be open on ${name}, with its screen on.</b> If it was closed, it tells you what it missed.</p>${mine.map(t => { const live = mtLive(t, ovs), lost = t.days.filter(d => !live.includes(d)), ask = !t.off && ovs.some(o => !o.keep && (o.a.id === t.id || o.b.id === t.id));
      return `<div class="mt-row${t.off ? ' off' : ''}"><div class="mt-when"><b>${mtClock(mtMin(t))}</b> ${pill(t)} ${ask ? '<span class="mt-tag">OVERLAPS · pick one</span>' : ''}<br><span>${esc(mtDaysText(t.days))} · ${mtLen(t.mins)}${t.off ? ' · <b>Off</b>' : lost.length ? ' · quiet on ' + esc(mtDaysText(lost)) + ' (overlap)' : ''}</span></div>
      <div class="mt-acts"><button type="button" data-mtoff="${esc(t.id)}" aria-label="Turn ${t.off ? 'on' : 'off'} the ${mtClock(mtMin(t))} timer">Turn ${t.off ? 'on' : 'off'}</button><button type="button" data-mtedit="${esc(t.id)}" aria-label="Change the ${mtClock(mtMin(t))} timer">Change</button><button type="button" class="danger" data-mtdel="${esc(t.id)}" aria-label="Delete the ${mtClock(mtMin(t))} timer">Delete</button></div></div>`; }).join('')}
    <button type="button" class="primary" id="mtAdd">+ Add a time</button></div>`;
  box.innerHTML = h;
  const show = v => () => { mtView = mtView === v ? '' : v; mtNote = ''; mtDraw(); };
  $('mtOpen').onclick = show('list'); if ($('mtOvOpen')) $('mtOvOpen').onclick = show('overlaps'); if ($('mtX')) $('mtX').onclick = show(mtView);
  if ($('mtAdd')) $('mtAdd').onclick = () => mtEdit(r, null);
  box.querySelectorAll('[data-mtedit]').forEach(b => b.onclick = () => mtEdit(r, S.rmTimers.find(t => t.id === b.dataset.mtedit)));
  box.querySelectorAll('[data-mtoff]').forEach(b => b.onclick = () => { const t = S.rmTimers.find(x => x.id === b.dataset.mtoff); if (!t) return mtDraw(); t.off = !t.off; t.since = now(); touch(t); mtSaved(dev, t.off ? 'Turned off.' : 'Turned on.'); });
  box.querySelectorAll('[data-mtdel]').forEach(b => b.onclick = () => { if (!confirm('Delete this timer?')) return; mtDrop([b.dataset.mtdel]); mtSaved(dev, 'Deleted.'); });
  box.querySelectorAll('[data-mtpick]').forEach(b => b.onclick = () => { const o = ovs[+b.dataset.mtpick], keep = b.dataset.keep, id = mtPickId(o.a, o.b); if (o.keep === keep) return;
    let p = S.rmPicks.find(x => x.id === id); if (!p) { p = {id, device: dev}; S.rmPicks.push(p); } p.keep = keep; touch(p);
    // a timer that comes back starts from now: a time that already went by today isn't pressed or called missed
    [o.a, o.b].forEach(t => { if (keep === 'both' || keep === t.id) { t.since = now(); touch(t); } });
    mtSaved(dev, keep === 'both' ? 'Keeping both.' : 'Keeping ' + mtOf(keep === o.a.id ? o.a : o.b).b.name + '.'); }); }
// Deleting timers (also with their button or remote) takes their overlap choices along.
function mtDrop(ids){ S.rmPicks.filter(p => ids.some(id => p.id.slice(3).split('_').includes(id))).forEach(p => remove('rmPicks', p.id)); ids.forEach(id => remove('rmTimers', id)); }
function mtDropOf(remote, btn){ mtDrop(S.rmTimers.filter(t => t.remote === remote && (!btn || t.btn === btn)).map(t => t.id)); }
function mtEdit(r, old){ if (!(r.buttons || []).length) { mtNote = 'Teach this remote a button first. Then you can give it a time.'; return mtDraw(); }
  if (!old && mtFor(r.device).length >= MT_MAX) { mtNote = 'This device has ' + MT_MAX + ' timers, which is the most it can have. Delete one first.'; return mtDraw(); }
  mtForm = {remote: r.id, id: old ? old.id : '', btn: old ? old.btn : '', time: old ? old.time : '', days: old ? [...old.days] : [0, 1, 2, 3, 4, 5, 6], mins: old ? old.mins : 30}; mtStep(1); }
// One step on the screen at a time, one main button (Eric 2026-12-21: for a student, an old man or a mother).
const mtMeds = b => /\b(took|taken|take|pills?|med(s|icines?|ications?)?|dose|insulin)\b/i.test([b.name, ...(b.steps || []).map(s => s.text)].join(' '));
function mtStep(n){ const f = mtForm, r = f && S.remotes.find(x => x.id === f.remote); if (!r) { mtForm = null; return mtDraw(); }
  const lens = [...new Set([15, 30, 60, 120, 180, f.mins])].sort((a, b) => a - b), chip = (k, v, on, t, st) => `<button type="button" data-${k}="${esc(v)}" aria-pressed="${on}"${st || ''}>${esc(t)}</button>`;
  const body = {1: `<b>Which button should it press?</b><div class="mt-chips">${r.buttons.map(b => chip('mtb', b.id, b.id === f.btn, b.name)).join('')}</div>`,
    2: `<label><b>What time?</b><br><input type="time" id="mtTime" value="${esc(f.time)}" style="font-size:1.4rem;min-height:52px"></label>`,
    3: `<b>Which days?</b><div class="mt-chips">${MT_DAYS.map((d, i) => chip('mtd', i, f.days.includes(i), d)).join('')}</div><p style="margin:0">Tap a day to take it off or put it back.</p>`,
    4: `<b>How long will you be using it?</b><div class="mt-chips">${lens.map(m => chip('mtl', m, m === f.mins, mtLen(m))).join('')}</div><p style="margin:0">This is how you get a warning when two timers overlap.</p>`}[n];
  $('mtBox').innerHTML = `<div class="mt-panel" id="mtStep"><div class="mt-head"><b tabindex="-1" id="mtHead">${f.id ? 'Change this time' : 'Add a time'} · step ${n} of 4</b><button type="button" id="mtNo" aria-label="Close without saving">✕</button></div>${body}
    <span class="msg" id="mtMsg" role="status"></span><div class="row">${n > 1 ? '<button type="button" id="mtBack">Back</button>' : ''}<button type="button" class="primary" id="mtGo">${n < 4 ? 'Next' : 'Save'}</button></div></div>`;
  const bad = t => { $('mtMsg').style.color = 'var(--bad)'; $('mtMsg').textContent = t; }, all = (k, fn) => document.querySelectorAll('#mtBox [data-' + k + ']').forEach(fn);
  $('mtHead').focus({preventScroll: true}); $('mtStep').scrollIntoView({block: 'nearest'});
  const warn = () => { const b = r.buttons.find(x => x.id === f.btn); if (n === 1 && b && mtMeds(b)) bad("⚠️ A timer presses this button even if you didn't take your medicine. It would say you took it when you didn't. Better pick another button."); else $('mtMsg').textContent = ''; }; warn();
  all('mtb', b => b.onclick = () => { f.btn = b.dataset.mtb; all('mtb', x => x.setAttribute('aria-pressed', x === b)); warn(); });
  all('mtd', b => b.onclick = () => { const d = +b.dataset.mtd; f.days = f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d].sort(); b.setAttribute('aria-pressed', f.days.includes(d)); });
  all('mtl', b => b.onclick = () => { f.mins = +b.dataset.mtl; all('mtl', x => x.setAttribute('aria-pressed', x === b)); });
  $('mtNo').onclick = () => { mtForm = null; mtView = 'list'; mtNote = ''; mtDraw(); }; if (n > 1) $('mtBack').onclick = () => { if (n === 2) f.time = $('mtTime').value.slice(0, 5); mtStep(n - 1); };
  $('mtGo').onclick = () => { if (n === 1 && !f.btn) return bad('Tap a button first.'); if (n === 2) { f.time = $('mtTime').value.slice(0, 5); if (!/^\d\d:\d\d$/.test(f.time)) return bad('Pick a time first.'); } if (n === 3 && !f.days.length) return bad('Pick at least one day.');
    if (n < 4) mtStep(n + 1); else mtKeep(); }; }
function mtKeep(){ const f = mtForm, r = S.remotes.find(x => x.id === f.remote); mtForm = null; mtView = 'list';
  if (!r || !r.buttons.some(b => b.id === f.btn)) { mtNote = 'That button was deleted on another device.'; return mtDraw(); }
  let t = f.id && S.rmTimers.find(x => x.id === f.id); const isNew = !t; if (isNew) t = {id: uid(), device: r.device, remote: r.id};
  const moved = isNew || t.off || t.time !== f.time || t.mins !== f.mins || t.days.join() !== f.days.join();
  if (!isNew && moved) S.rmPicks.filter(p => p.id.slice(3).split('_').includes(t.id)).forEach(p => remove('rmPicks', p.id));   // the times changed: ask again
  Object.assign(t, {btn: f.btn, time: f.time, days: f.days, mins: f.mins, off: false}); if (moved) t.since = now(); if (isNew) S.rmTimers.push(t); touch(t);
  const o = mtOverlaps(r.device).some(x => !x.keep && (x.a.id === t.id || x.b.id === t.id)); if (o) mtView = 'overlaps';
  mtSaved(r.device, 'Saved.' + (o ? ' It overlaps another time: choose which one to keep.' : '')); const b = document.querySelector('#mtBox .mt-bar1'); if (b) b.scrollIntoView({block: 'nearest'}); }
// Saved here first; then the device is asked to fetch it now. No answer is fine: it gets it the next time it is open.
let mtAsk = 0;
async function mtSaved(dev, what){ save(); const n = ++mtAsk, name = rmName(dev), say = t => { if (n !== mtAsk) return; mtNote = what + ' ' + t; if ($('mtMsg') && !mtForm) $('mtMsg').textContent = mtNote; };
  mtNote = what + ' Telling ' + name + '…'; mtDraw(); const later = name + ' gets it the next time the ' + MT_APP + ' is open there.';
  try { if (!navigator.onLine) return say('This device has no internet right now. ' + later); if (!await mtSync()) return say(later); if (n !== mtAsk) return;
    const ok = await remoteSend('sched', '', {to: dev, quiet: true, out: 'mtQuiet'}); $('mtQuiet').textContent = '';
    say(!ok ? 'No answer from ' + name + '. ' + later + ' Check that "Let my other devices control this one" is ticked there.' : (rmState[dev] || {}).mt ? '✔ ' + name + ' has it.' : name + ' still has an older version. Timers start there once it has updated itself.'); }
  catch(e) { say(later); } }
async function mtSync(){ for (let i = 0; i < 6; i++) { for (let w = 0; syncBusy && w < 60; w++) await sleep(500); await syncRun('devices'); if (syncLastSent === JSON.stringify(syncLocal())) return true; await sleep(700); } return false; }

// ----- On the device the remote is for: press at the time -----
function mtMe(){ const c = syncCfg(); return c ? c.device : ''; }
function mtHere(){ const e = $('mtHere'); if (!e) return; const me = mtMe(), n = me ? mtFor(me).filter(t => !t.off).length : 0, next = n ? mtNextText(me) : ''; e.classList.toggle('hidden', !n);
  e.textContent = !n ? '' : !$('ctlAllow').checked ? '⏰ ' + (n === 1 ? 'A timer is' : n + ' timers are') + ' set for this device, but the box above is not ticked, so nothing will be pressed.' : '⏰ ' + (n === 1 ? '1 timer presses' : n + ' timers press') + ' buttons here while the ' + MT_APP + ' is open. ' + next; }
// Not in the middle of something: a recording, a box that is open, typing, or showing a remote what to do.
function mtInUse(){ return !!teachRec || (typeof REC !== 'undefined' && !!REC) || (!document.hidden && (Date.now() - mtTyped < 30e3 || !!document.querySelector('.modal:not(.hidden),dialog[open]'))); }
// Finds the thing to tap; only the same words count (numbers may change), so a timer never taps something else.
const mtWords = s => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 60).replace(/\d+/g, '#');
function mtFind(s){ const w = e => mtWords(e.textContent || e.value); let el = null; try { el = document.querySelector(s.sel); } catch(e) {}
  if (el && w(el) === mtWords(s.text)) return el; if (!s.text) return null;
  const same = [...document.querySelectorAll(JOY_SEL + ',label,[data-go],[data-part]')].filter(e => e.offsetParent !== null && w(e) === mtWords(s.text)); return same.length === 1 ? same[0] : null; }   // two alike ("Delete", "Delete"): better none than the wrong one
async function mtPlay(steps){ try { if (!(steps || []).length) return false; for (const s of steps.slice(0, 25)) { let el = mtFind(s); for (let i = 0; !el && i < 6; i++) { await sleep(500); el = mtFind(s); } if (!el) return false; joyMark(el); el.click(); await sleep(500); } return true; } finally { joyMark(null); } }
function mtPop(html){ const d = document.createElement('div'); d.className = 'mt-now'; d.setAttribute('role', 'alert'); d.innerHTML = html; document.body.appendChild(d); return d; }
const mtLabel = t => { const x = mtOf(t); return mtClock(mtMin(t)) + ' “' + x.b.name + '” (' + x.r.name + ')'; };
function mtCount(t){ return new Promise(ok => { if (document.hidden) return ok(true); let n = MT_COUNT; const d = mtPop(`<span>⏰ ${esc(mtLabel(t))}: pressing it in <b class="mt-n">${n}</b></span><div class="row"><button type="button" class="primary" data-a="go">Now</button><button type="button" data-a="no">Not this time</button></div>`);
  const end = v => { clearInterval(i); d.remove(); ok(v); }, i = setInterval(() => { if (--n <= 0) end(true); else d.querySelector('.mt-n').textContent = n; }, 1000);
  d.querySelector('[data-a=go]').onclick = () => end(true); d.querySelector('[data-a=no]').onclick = () => end(false); }); }
let mtMissBox = null, mtMissed = [];
function mtMiss(list){ mtMissed = [...mtMissed, ...list].slice(-5); if (mtMissBox) mtMissBox.remove(); if (!mtMissed.length) { mtMissBox = null; return; }
  const d = mtMissBox = mtPop(`<b>⏰ Missed timer${mtMissed.length === 1 ? '' : 's'}</b>${mtMissed.map((m, i) => `<div>${esc(m.text)}<br><span class="small">${esc(m.why)}</span>${m.go ? `<div class="row"><button type="button" data-do="${i}">Do it now</button></div>` : ''}</div>`).join('')}<div class="row"><button type="button" class="primary" data-ok>OK</button></div>`);
  d.querySelector('[data-ok]').onclick = () => { mtMissed = []; mtMiss([]); };
  d.querySelectorAll('[data-do]').forEach(b => b.onclick = async () => { const m = mtMissed[+b.dataset.do], x = mtOf(m.t); mtMissed = mtMissed.filter(y => y !== m); mtMiss([]); if (!x || !await mtPlay(x.b.steps)) mtMiss([{t: m.t, text: m.text, why: mtCant}]); }); }
const mtCant = "Couldn't find the button on the screen. On the remote, hold that button and choose Teach it again.";
let mtWaited = '', mtRetry = [];   // presses that failed: {t, at, tries, next}
async function mtTick(){ if (mtBusyNow || SOLO) return; mtBusyNow = true;
  try { if (navigator.locks && navigator.locks.request) await navigator.locks.request(MT_SEEN, {ifAvailable: true}, async l => { if (l) await mtRun(); }); else await mtRun(); }   // two windows open: only one presses
  catch(e) { console.warn('timers', e); } finally { mtBusyNow = false; } }
async function mtRun(){ const me = mtMe(), real = Date.now(), t0 = document.hidden ? real - 40e3 : real; if (!me) return; let seen = +ls.get(MT_SEEN) || 0;   // a window in the background leaves the first 40 seconds to the one on the screen
  if (!seen || seen > real) { ls.set(MT_SEEN, String(real)); return; }   // the first look, or the clock was set back
  if (seen >= t0) return; const from = Math.max(seen, t0 - 86400e3);
  // Something came up: first fetch what changed (a timer deleted on the phone while this device slept isn't pressed).
  if (mtTimes(me, from, t0).length && navigator.onLine) { for (let i = 0; syncBusy && i < 20; i++) await sleep(400); await Promise.race([syncRun('timer'), sleep(8000)]); }
  const all = mtTimes(me, from, t0), allowed = ls.get(MT_SEEN.replace('timerSeen', 'ctl')) === '1', due = all.filter(x => real - x.at < MT_LATE), late = all.filter(x => real - x.at >= MT_LATE);
  const wait = due.length > 0 && allowed && mtInUse(), mark = wait ? due[0].at - 1 : t0;
  if (wait) mtWaited = due.map(x => x.t.id + x.at).join();
  if (allowed && late.length) mtMiss(late.map(x => ({t: x.t, go: true, text: mtLabel(x.t), why: mtWaited.includes(x.t.id + x.at) ? 'You were in the middle of something here, so it waited and then let it go.' : 'The ' + MT_APP + ' was closed or this device was asleep.'})));
  if (mark > seen && !ls.set(MT_SEEN, String(mark))) return;   // can't remember what was pressed: don't press at all rather than again and again
  if (!allowed) { mtRetry = []; return; }
  if (due.length && !wait) { mtRetry = []; for (const x of due) await mtPress(x.t, 1); return; }
  const r = mtRetry.filter(x => x.next <= real); if (!r.length || mtInUse()) return; mtRetry = mtRetry.filter(x => x.next > real); for (const x of r) await mtPress(x.t, x.tries); }
async function mtPress(t, tries){ const still = () => S.rmTimers.some(x => x.id === t.id && !x.off) && mtOf(t); if (!still()) return; if (tries === 1 && !await mtCount(t)) return; const x = still(); if (!x) return;
  if (await mtPlay(x.b.steps)) { if (!document.hidden) toast('⏰ ' + esc(mtLabel(t)) + ': done.'); return; }
  if (tries < MT_TRIES) mtRetry.push({t, tries: tries + 1, next: Date.now() + MT_RETRY}); else mtMiss([{t, text: mtLabel(t), why: mtCant}]); }
function mtInit(){ document.addEventListener('input', () => { mtTyped = Date.now(); }, true); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(mtTick, 1500); });
  clearInterval(mtTimer); mtTimer = setInterval(mtTick, 15e3); setTimeout(mtTick, 4000); mtHere(); }
// ===== end of my schedule =====

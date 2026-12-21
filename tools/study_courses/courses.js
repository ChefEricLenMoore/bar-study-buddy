// ===================== 🎯 COURSES, one time all the way through (Eric's notes 27-34, 2026-12-21, every copy) =====================
// One master course list (M.classes). The course picked in 🎯 Continue a course drives study time, the class time log,
// quiz results and cheat sheets. Settings live in one synced item, M.courseCfg[0] (never on the profile, which changes
// with the Health Monitor person).
const COURSE_DEFAULTS = {program: 'California Bar Exam', timers: ['online study', 'offline study'], tools: [{name: 'Word (new document)', url: 'https://www.office.com/launch/word'}, {name: 'The State Bar of California', url: 'https://www.calbar.ca.gov/'}]};
const CRS_ITEMS = [['details', '✏️ Course name and dates'], ['lecture', '🎙 Lecture (records your voice)'], ['assign', '📝 Assignment'], ['upload', '📎 Upload instructions or documents'],
  ['prep', '🧠 Quiz prep'], ['cards', '🗂️ Flashcards'], ['link', '🔗 Course link'], ['todos', '✅ Course to-dos'], ['syllabus', '📘 Syllabus'], ['exams', '📅 Exam dates'],
  ['office', '🕑 Office hours'], ['grades', '💯 Grades'], ['group', '👥 Group project notes']];
const CRS = {item: ''};
// ---- where things live in this copy (Paulina's study app replaces this block: tools/patch_study_courses.py) ----
// ---- where things live in Paulina's study app: the hub is at the top of 🎓 My classes; her to-do lists are the ones
// in her Health Monitor (hm_paulina_state › projects, the same record the ✅ My to-dos card on Today uses) ----
function crsShow(t, id){ showTab(t); setTimeout(() => { const el = $(id); if (el) el.scrollIntoView({block: 'start'}); }, 80); }
function crsGo(sec){ crsShow('classes', sec || 'crsCard'); }
function crsGoClasses(){ crsShow('classes', 'classList'); }
function crsGoSetup(){ crsCfgDraw(); crsShow('setup', 'crsCfgCard'); }
function crsTodoGet(cid){ const o = tdRead(); return o && o.projects.find(p => p.cls === cid && !o.gone[p.id]) || null; }
function crsTodoMake(c){ const o = tdRead(); if (!o) { mToast('Your to-do lists could not be read here. Open them in ✅ My to-dos.'); return; }
  const p = {id: tdId(), title: c.name + ' to-dos', cls: c.id, items: [], created: now()}; o.projects.push(p); tdSave(o, p); tdDraw(); }
function crsTodoTick(cid, iid, on){ const o = tdRead(), p = o && o.projects.find(x => x.cls === cid), i = p && (p.items || []).find(x => x.id === iid); if (!i) return;
  i.done = on; i.doneAt = on ? now() : null; tdSave(o, p); tdDraw(); }
function crsTodoAdd(cid, text, due){ const o = tdRead(), p = o && o.projects.find(x => x.cls === cid); if (!p) return; if (!Array.isArray(p.items)) p.items = [];
  p.items.push({id: tdId(), text, done: false, added: now(), due}); tdSave(o, p); tdDraw(); }
function crsTodoOpen(){ const url = 'health/?who=' + TD_WHO + '#w=projects'; let w = null; try { w = window.open(url, 'hm-' + TD_WHO + '-projects'); } catch(e) {} if (w) { try { w.focus(); } catch(e) {} } else location.href = url; }
// her app has no study timer of its own: the two named buttons keep theirs here (this device), and a finished one
// goes into the synced class time log and her Progress minutes
const CRS_TKEY = 'sb_crs_timer';
function crsTGet(){ try { return JSON.parse(ls.get(CRS_TKEY) || 'null'); } catch(e) { return null; } }
function crsTStart(cls, kind){ if (crsTGet()) return false; ls.set(CRS_TKEY, JSON.stringify({start: Date.now(), cls: cls || '', kind: kind || ''})); return true; }
function crsTStop(){ const t = crsTGet(); if (!t) return 0; ls.del(CRS_TKEY); const min = Math.round((Date.now() - t.start) / 60000);
  if (min >= 1) { M.sessions.push(mTouch({id: mUid(), date: dstr(new Date(t.start)), min, cls: t.cls, kind: t.kind || '', start: new Date(t.start).toISOString()})); mSave(); try { act('minutes', min); } catch(e) {} }
  return min; }
function crsTTxt(){ const t = crsTGet(); if (!t) return ''; const s = Math.floor((Date.now() - t.start) / 1000); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
setInterval(() => { if (crsTGet()) crsTick(crsTTxt()); }, 1000);
addEventListener('storage', e => { if (e.key === CRS_TKEY && current === 'classes') crsRender(); });
function crsDueClass(d){ const days = Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / 864e5); return days < 0 ? 'due-late' : days <= 3 ? 'due-soon' : ''; }
function crsDueText(d){ const days = Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / 864e5); return days < 0 ? (-days) + ' day' + (days === -1 ? '' : 's') + ' late' : days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days'; }
function crsFmtMin(m){ m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
function crsH12(){ return true; }
function crsCfg(){ let c = M.courseCfg.find(x => x.id === 'cfg');
  if (!c) { c = {id: 'cfg', at: '2000-01-01T00:00:00.000Z', program: COURSE_DEFAULTS.program, timers: COURSE_DEFAULTS.timers.slice(0, 2), hide: [], cur: '',
    tools: COURSE_DEFAULTS.tools.map((t, i) => ({id: 'tool' + i, name: t.name, url: t.url}))}; M.courseCfg.push(c); }
  if (!Array.isArray(c.timers) || c.timers.length < 2) c.timers = COURSE_DEFAULTS.timers.slice(0, 2); if (!Array.isArray(c.tools)) c.tools = []; if (!Array.isArray(c.hide)) c.hide = [];
  return c; }
function crsSaveCfg(){ mTouch(crsCfg()); mSave(); }
function crsCur(){ const id = crsCfg().cur; return id && M.classes.find(c => c.id === id) || null; }
function crsSet(id){ const c = crsCfg(); if (c.cur === id) return; c.cur = id || ''; CRS.item = ''; crsSaveCfg(); }
function crsCap(t){ t = String(t || '').trim(); return t ? t[0].toUpperCase() + t.slice(1) : ''; }
function crsTimerName(k){ return crsCfg().timers[k === 't2' ? 1 : 0] || (k === 't2' ? 'offline study' : 'online study'); }
function crsRunName(){ const t = crsTGet(); return t && (t.kind === 't1' || t.kind === 't2') ? crsCap(crsTimerName(t.kind)) : 'Studying'; }
function crsDate(d){ return d ? new Date(d + 'T12:00').toLocaleDateString([], {month: 'short', day: 'numeric', year: 'numeric'}) : ''; }
function crsUrl(u){ u = String(u || '').trim(); if (!u) return ''; if (/^(ms-word|ms-excel|ms-powerpoint|ms-onenote):/i.test(u)) return u; if (!/^[a-z]+:/i.test(u)) u = 'https://' + u;
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : ''; } catch(e) { return ''; } }
function crsOpenUrl(u){ u = crsUrl(u); if (!u) { mToast('That web address doesn\'t look right. Check it in ✏️ and try again.', 6000); return; } window.open(u, '_blank', 'noopener'); }
function crsLock(){}
$('crsAddCls').onclick = () => crsGoClasses();
$('crsPick').onchange = () => { crsSet($('crsPick').value); crsRender(); };
$('crsSetup').onchange = () => { CRS.item = $('crsSetup').value; crsPanel(); };
function crsTick(txt){ document.querySelectorAll('[data-crsclock]').forEach(el => { const t = crsTGet(); el.textContent = t && t.kind === el.dataset.crsclock ? txt : ''; }); }
function crsToggle(kind){ const c = crsCur(), t = crsTGet();
  if (t && t.kind === kind) { const m = crsTStop(); mToast(m >= 1 ? '✔ Saved ' + crsFmtMin(m) + ' of ' + esc(crsTimerName(kind)) + '.' : 'Less than a minute, so nothing was saved.', 5000); }
  else { if (t) { const m = crsTStop(); if (m >= 1) mToast('⏹ Stopped ' + esc(t.kind ? crsTimerName(t.kind) : 'the study timer') + ' (' + crsFmtMin(m) + ' saved), so the two never overlap.', 6000); }
    crsTStart(c ? c.id : '', kind); }
  crsRender(); }

function crsRender(){ if (!$('crsCard')) return; const cfg = crsCfg(), c = crsCur();
  $('crsPick').innerHTML = '<option value="">Pick a course…</option>' + M.classes.map(x => `<option value="${esc(x.id)}">${esc(x.name)}${x.term ? ' · ' + esc(x.term) : ''}</option>`).join('');
  $('crsPick').value = c ? c.id : '';
  const items = CRS_ITEMS.filter(([k]) => !cfg.hide.includes(k));
  $('crsSetup').innerHTML = '<option value="">Choose what to set up or open…</option>' + items.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('');
  $('crsSetup').disabled = !c; if (!items.some(([k]) => k === CRS.item)) CRS.item = ''; $('crsSetup').value = CRS.item;
  if (!c) { $('crsInfo').innerHTML = M.classes.length ? '<p class="empty">Pick the course you are working on.</p>' : '<p class="empty">No courses yet. Tap <b>🎓 Add or change courses</b> to add them once; then pick one here.</p>'; }
  else { const tops = (c.topics || []).filter(x => !x.sect), done = tops.filter(x => x.done).length, pct = tops.length ? Math.round(done / tops.length * 100) : 0;
    let when = '<p class="small muted">No start and end dates yet: add them in Course setup › ✏️ Course name and dates.</p>', tp = null;
    if (c.start && c.end && c.end >= c.start) { const a = new Date(c.start + 'T00:00'), b = new Date(c.end + 'T23:59'), n = Date.now();
      tp = Math.max(0, Math.min(100, Math.round((n - a) / (b - a) * 100)));
      const wk = Math.ceil((b - a) / 6048e5), cw = Math.min(wk, Math.max(1, Math.ceil((n - a) / 6048e5)));
      when = `<p class="small">${esc(crsDate(c.start))} – ${esc(crsDate(c.end))} · ${n < a ? 'starts in ' + Math.ceil((a - n) / 864e5) + ' days' : n > b ? '<b>finished</b>' : 'week ' + cw + ' of ' + wk}</p>`; }
    else if (c.start || c.end) when = `<p class="small">${c.start ? 'Starts ' + esc(crsDate(c.start)) : ''}${c.start && c.end ? ' · ' : ''}${c.end ? 'Ends ' + esc(crsDate(c.end)) : ''}</p>`;
    const mins = M.sessions.filter(x => x.cls === c.id).reduce((a, x) => a + (+x.min || 0), 0);
    $('crsInfo').innerHTML = `<b style="font-size:1.1rem">${esc(c.name)}</b>${when}
      <div class="crs-meter"><span>Topics done</span><div class="bar"><i style="width:${pct}%"></i></div><span>${done} of ${tops.length}</span></div>
      ${tp == null ? '' : `<div class="crs-meter"><span>Course dates</span><div class="bar"><i style="width:${tp}%"></i></div><span>${tp}%</span></div>`}
      <p class="small muted">Time on this course: <b>${crsFmtMin(mins)}</b>${c.link ? ` · <button type="button" class="link" id="crsLinkGo">🔗 Open the course page</button>` : ''}</p>`;
    const lg = $('crsLinkGo'); if (lg) lg.onclick = () => crsOpenUrl(c.link); }
  const t = crsTGet();
  $('crsTimers').innerHTML = ['t1', 't2'].map(k => { const on = t && t.kind === k, nm = crsTimerName(k);
    return `<div class="crs-timer ${on ? 'on' : ''}"><b>${esc(crsCap(nm))}</b><span class="small muted" data-crsclock="${k}"></span>
      <button class="${on ? '' : 'primary'} big" data-crst="${k}"${!c && !on ? ' disabled' : ''}>${on ? '⏹ Stop ' : '▶ Start '}${esc(nm)}</button></div>`; }).join('')
    + `<p class="small muted" style="grid-column:1/-1;margin:0">${c ? 'Starting one stops the other. Rename these buttons in Setup › 🎓 Program and courses.' : 'Pick a course first.'}</p>`;
  $('crsTimers').querySelectorAll('[data-crst]').forEach(b => b.onclick = () => crsToggle(b.dataset.crst));
  if (t) crsTick(crsTTxt());
  crsPanel(); crsLog(); crsQuiz(); crsDocs(); }

// ---- the class time log: every start/stop of this course, newest first, with a total for each button ----
function crsLog(){ const c = crsCur(), box = $('crsLog'); if (!c) { box.innerHTML = '<p class="empty">Pick a course to see its log.</p>'; return; }
  const rows = M.sessions.filter(x => x.cls === c.id).sort((a, b) => String(b.start || b.date) < String(a.start || a.date) ? -1 : 1);
  const nm = k => k === 't1' || k === 't2' ? crsCap(crsTimerName(k)) : 'Study timer', sum = k => rows.filter(x => (x.kind || '') === k).reduce((a, x) => a + (+x.min || 0), 0);
  box.innerHTML = (rows.length ? `<p class="small">${['t1', 't2', ''].filter(k => sum(k)).map(k => esc(nm(k)) + ': <b>' + crsFmtMin(sum(k)) + '</b>').join(' · ')}</p>
    <table class="small" style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left">Day</th><th style="text-align:left">Started</th><th style="text-align:left">What</th><th style="text-align:right">Time</th><th></th></tr></thead><tbody>`
    + rows.slice(0, 60).map(x => `<tr><td>${esc(new Date(x.date + 'T12:00').toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'}))}</td><td>${x.start ? esc(new Date(x.start).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit', hour12: crsH12()})) : '–'}</td><td>${esc(nm(x.kind || ''))}</td><td style="text-align:right">${crsFmtMin(+x.min || 0)}</td><td style="text-align:right"><button class="x" data-crslx="${esc(x.id)}" aria-label="Delete this line">✕</button></td></tr>`).join('')
    + '</tbody></table>' : '<p class="empty">Nothing logged for this course yet. Press a Start button above.</p>')
    + '<div class="row noprint"><button id="crsLogCopy">📋 Copy the log</button></div>';
  box.querySelectorAll('[data-crslx]').forEach(b => b.onclick = () => { if (b.dataset.arm) { mRemove('sessions', b.dataset.crslx); crsRender(); return; } b.dataset.arm = 1; b.textContent = 'Tap again'; setTimeout(() => { delete b.dataset.arm; b.textContent = '✕'; }, 4000); });
  $('crsLogCopy').onclick = () => { const txt = c.name + ' · class time log\n' + rows.map(x => x.date + '\t' + (x.start ? new Date(x.start).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) : '') + '\t' + nm(x.kind || '') + '\t' + crsFmtMin(+x.min || 0)).join('\n');
    navigator.clipboard.writeText(txt).then(() => mToast('✔ Copied. Paste it anywhere.', 4000), () => mToast('Could not copy on this device.', 5000)); }; }

// ---- quiz results for this course ----
function crsQuiz(){ const c = crsCur(), box = $('crsQuiz'); if (!c) { box.innerHTML = '<p class="empty">Pick a course to see its quiz results.</p>'; return; }
  const rows = M.quizzes.filter(x => x.cls === c.id).sort((a, b) => a.date < b.date ? 1 : -1), pc = x => x.outOf > 0 ? Math.round(x.score / x.outOf * 100) : null;
  const ps = rows.map(pc).filter(v => v != null), avg = ps.length ? Math.round(ps.reduce((a, v) => a + v, 0) / ps.length) : null;
  box.innerHTML = `<div class="crs-row"><input type="text" id="crsQzName" placeholder="Which quiz? (e.g. Chapter 3 quiz)" maxlength="120"></div><div class="crs-row"><input type="date" id="crsQzDate" value="${today()}" aria-label="Date of the quiz">
    <input type="number" id="crsQzScore" min="0" step="any" placeholder="Score" style="width:6rem" aria-label="My score"><span class="small">out of</span><input type="number" id="crsQzOut" min="0" step="any" placeholder="Out of" style="width:6rem" aria-label="Out of" value="100"><button class="primary" id="crsQzAdd">Add</button></div>`
    + (rows.length ? (avg != null ? `<p class="small">Average: <b>${avg}%</b> over ${ps.length} quiz${ps.length === 1 ? '' : 'zes'}</p>` : '') + rows.map(x => `<div class="item"><span class="t"><b>${esc(x.name)}</b> <span class="small muted">· ${esc(crsDate(x.date))}</span></span><span>${esc(String(x.score))}${x.outOf ? ' / ' + esc(String(x.outOf)) : ''}${pc(x) != null ? ' · <b>' + pc(x) + '%</b>' : ''}</span><button class="x" data-crsqx="${esc(x.id)}" aria-label="Delete">✕</button></div>`).join('') : '<p class="empty">No quiz results for this course yet.</p>');
  $('crsQzAdd').onclick = () => { const n = $('crsQzName').value.trim(), sc = $('crsQzScore').value; if (!n || sc === '') { mToast('Type which quiz it was and your score.', 5000); return; }
    M.quizzes.push(mTouch({id: mUid(), cls: c.id, name: n.slice(0, 120), date: $('crsQzDate').value || today(), score: +sc, outOf: +$('crsQzOut').value || 0})); mSave(); crsQuiz(); };
  box.querySelectorAll('[data-crsqx]').forEach(b => b.onclick = () => { mRemove('quizzes', b.dataset.crsqx); crsQuiz(); }); }

// ---- cheat sheets and course documents (also syllabus and assignment papers): a file, a link or a note ----
let crsDbP = null;
function crsDb(){ return crsDbP = crsDbP || new Promise((ok, no) => { try { const r = indexedDB.open('gsb_course_files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch(e) { no(e); } }); }
async function crsFilePut(id, file){ const db = await crsDb(); return new Promise((ok, no) => { const tx = db.transaction('f', 'readwrite'); tx.objectStore('f').put(file, id); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); }); }
async function crsFileGet(id){ const db = await crsDb(); return new Promise(ok => { const r = db.transaction('f').objectStore('f').get(id); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); }
async function crsFileDel(id){ try { const db = await crsDb(); db.transaction('f', 'readwrite').objectStore('f').delete(id); } catch(e) {} }
const CRS_KINDS = {cheat: '📄 Cheat sheet', doc: '📎 Course document', syllabus: '📘 Syllabus', assign: '📝 Assignment paper'};
function crsDocForm(kinds, pre){ return `<div class="stack" data-crsform><div class="crs-row"><select data-crsk aria-label="What is it">${kinds.map(k => `<option value="${k}">${CRS_KINDS[k]}</option>`).join('')}</select><input type="text" data-crsn placeholder="Name (e.g. Chapter 2 formulas)" maxlength="120"></div>
  <div class="crs-row"><input type="url" data-crsu placeholder="A web link (optional)" inputmode="url"><label class="btn" style="cursor:pointer">📎 Choose a file<input type="file" data-crsf hidden></label><span class="small muted" data-crsfn></span></div>
  <textarea data-crst rows="2" placeholder="Or type or paste a note (optional)"></textarea><div class="row"><button class="primary" data-crsadd>Add</button></div></div>`; }
function crsDocWire(box, cls, after){ box.querySelectorAll('[data-crsform]').forEach(f => { const fi = f.querySelector('[data-crsf]');
  fi.onchange = () => { const x = fi.files[0]; f.querySelector('[data-crsfn]').textContent = x ? x.name : ''; if (x && !f.querySelector('[data-crsn]').value) f.querySelector('[data-crsn]').value = x.name.replace(/\.[^.]+$/, '').slice(0, 120); };
  f.querySelector('[data-crsadd]').onclick = async () => { const name = f.querySelector('[data-crsn]').value.trim(), url = f.querySelector('[data-crsu]').value.trim(), text = f.querySelector('[data-crst]').value.trim(), file = fi.files[0];
    if (!name && !file) { mToast('Give it a name, or choose a file.', 5000); return; } if (url && !crsUrl(url)) { mToast('That web address doesn\'t look right (for example: canvas.myschool.edu).', 6000); return; }
    if (!url && !text && !file) { mToast('Add a file, a web link or a note.', 5000); return; }
    if (file && file.size > 50 * 1048576) { mToast('That file is bigger than 50 MB. Save a link to it instead.', 7000); return; }
    const d = {id: mUid(), cls, kind: f.querySelector('[data-crsk]').value, name: (name || file.name).slice(0, 120), url: url ? crsUrl(url) : '', text: text.slice(0, 20000), added: now()};
    if (file) { try { await crsFilePut(d.id, file); d.file = file.name; d.type = file.type; d.size = file.size; } catch(e) { mToast('This device could not keep the file (it may be full). Save a link instead.', 8000); return; } }
    M.courseDocs.push(mTouch(d)); mSave(); mToast('✔ Added "' + esc(d.name) + '".', 4000); after(); }; }); }
function crsDocList(list){ return list.length ? list.map(d => `<div class="item"><span class="t"><b>${esc(CRS_KINDS[d.kind] || '📄')} · ${esc(d.name)}</b>${d.text ? `<br><span class="small" style="white-space:pre-wrap">${esc(d.text.length > 300 ? d.text.slice(0, 300) + '…' : d.text)}</span>` : ''}</span>
  ${d.url ? `<button data-crsdu="${esc(d.id)}">🔗 Open link</button>` : ''}${d.file ? `<button data-crsdf="${esc(d.id)}">📂 Open file</button>` : ''}<button class="x" data-crsdx="${esc(d.id)}" aria-label="Delete">✕</button></div>`).join('') : '<p class="empty">Nothing here yet.</p>'; }
function crsDocListWire(box, after){ box.querySelectorAll('[data-crsdu]').forEach(b => b.onclick = () => { const d = M.courseDocs.find(x => x.id === b.dataset.crsdu); if (d) crsOpenUrl(d.url); });
  box.querySelectorAll('[data-crsdf]').forEach(b => b.onclick = async () => { const w = window.open('', '_blank'); const f = await crsFileGet(b.dataset.crsdf);
    if (!f) { if (w) w.close(); mToast('This file was added on another device. Open it there, or add it here too.', 8000); return; } const u = URL.createObjectURL(f); if (w) w.location.href = u; else location.href = u; setTimeout(() => URL.revokeObjectURL(u), 60000); });
  box.querySelectorAll('[data-crsdx]').forEach(b => b.onclick = () => { if (b.dataset.arm) { crsFileDel(b.dataset.crsdx); mRemove('courseDocs', b.dataset.crsdx); after(); return; } b.dataset.arm = 1; b.textContent = 'Tap again'; setTimeout(() => { delete b.dataset.arm; b.textContent = '✕'; }, 4000); }); }
function crsDocs(){ const c = crsCur(), box = $('crsDocs'); if (!c) { box.innerHTML = '<p class="empty">Pick a course to see its cheat sheets and documents.</p>'; return; }
  box.innerHTML = '<p class="small muted">Only this course\'s. Files stay on the device you add them on; names, links and notes reach your linked devices.</p>' + crsDocList(M.courseDocs.filter(d => d.cls === c.id)) + '<details><summary class="small">➕ Add a cheat sheet or document</summary>' + crsDocForm(['cheat', 'doc', 'syllabus', 'assign']) + '</details>';
  crsDocWire(box, c.id, crsDocs); crsDocListWire(box, crsDocs); }

// ---- Course setup panels ----
function crsField(c, key, label, rows, ph){ return `<label>${label}<br><textarea id="crsF_${key}" rows="${rows}" style="width:100%" placeholder="${esc(ph)}">${esc(c[key] || '')}</textarea></label><div class="row"><button class="primary" data-crssave="${key}">✔ Save</button></div>`; }
function crsPanel(){ const c = crsCur(), box = $('crsPanel'), k = CRS.item; if (!c || !k) { box.innerHTML = ''; return; }
  const hd = (CRS_ITEMS.find(x => x[0] === k) || [])[1] || '', dues = kind => M.dues.filter(d => d.cls === c.id && d.kind === kind).sort((a, b) => a.date < b.date ? -1 : 1);
  const dueRows = list => list.length ? list.map(d => `<div class="item ${d.done ? 'done' : ''}"><input type="checkbox" data-crsdd="${esc(d.id)}" ${d.done ? 'checked' : ''} aria-label="Done"><span class="t">${esc(d.name || d.what)}${d.notes ? `<br><span class="small" style="white-space:pre-wrap">${esc(d.notes)}</span>` : ''}</span><span class="small ${d.done ? '' : crsDueClass(d.date)}">${esc(crsDate(d.date))}${d.done ? '' : ' · ' + esc(crsDueText(d.date))}</span><button class="x" data-crsdx2="${esc(d.id)}" aria-label="Delete">✕</button></div>`).join('') : '<p class="empty">None yet.</p>';
  let h = `<h3 style="margin:0">${esc(hd)}</h3>`;
  if (k === 'details') h += `<label>Course name<br><input type="text" id="crsDName" maxlength="80" style="width:100%" value="${esc(c.name)}"></label><label>Semester or term (optional)<br><input type="text" id="crsDTerm" maxlength="40" style="width:100%" value="${esc(c.term || '')}" placeholder="e.g. Winter 2027"></label>
    <div class="row"><label>Start date<br><input type="date" id="crsDStart" value="${esc(c.start || '')}"></label><label>End date<br><input type="date" id="crsDEnd" value="${esc(c.end || '')}"></label></div>
    <p class="small muted">Not sure of the dates yet? Leave them empty and add them later; the meters follow them.</p><div class="row"><button class="primary" id="crsDSave">✔ Save</button></div>`;
  else if (k === 'lecture') h += `<p class="small muted">Records the teacher and writes the words as they talk. Ask your teacher before recording a class.</p><div class="row"><button class="rec primary" id="crsRec">🎙 Record a lecture</button><button id="crsLecs">📝 Lectures and notes (${lecOf(c.id).length})</button></div>`;
  else if (k === 'assign') h += `<div class="crs-row"><input type="text" id="crsAName" placeholder="Assignment (e.g. Lab report 2)" maxlength="120"><label class="small">Due <input type="date" id="crsADate" value="${dstr(new Date(Date.now() + 7 * 864e5))}"></label></div>
    <textarea id="crsANotes" rows="2" placeholder="Instructions or details (optional). Papers go in 📎 Upload instructions or documents."></textarea><div class="row"><button class="primary" id="crsAAdd">Add assignment</button></div>
    <p class="small muted">Assignments show in 📅 Due dates and All my to-dos too.</p>` + dueRows(dues('assign'));
  else if (k === 'upload') h += '<p class="small muted">Assignment instructions, handouts, slides: a file, a link or a note.</p>' + crsDocForm(['doc', 'assign', 'syllabus', 'cheat']) + crsDocList(M.courseDocs.filter(d => d.cls === c.id && d.kind !== 'cheat'));
  else if (k === 'prep') { const left = (c.topics || []).filter(x => !x.sect && !x.done).map(x => x.text), n = fcOf(c).length, ex = dues('exam').filter(d => !d.done);
    h += `${ex.length ? `<p class="small">Next exam: <b>${esc(ex[0].name || ex[0].what)}</b> · ${esc(crsDate(ex[0].date))} (${esc(crsDueText(ex[0].date))})</p>` : ''}
      <div class="row">${n ? `<button class="primary" id="crsPrepGo">▶ Practice flashcards (${n})</button>` : ''}<button id="crsPrepMake">🗂️ Make flashcards</button><button id="crsPrepAsk">📋 Copy practice questions request for my AI</button></div>
      <p class="small muted">The request lists the topics you haven't ticked yet${left.length ? ' (' + left.length + ')' : ''}. Paste it into Claude or another AI; after the quiz, add your score in 🎯 Quiz results below.</p>`; }
  else if (k === 'cards') h += `<div class="row"><button class="primary" id="crsCardsMake">🗂️ Make flashcards</button>${fcOf(c).length ? `<button id="crsCardsGo">▶ Practice (${fcOf(c).length} cards)</button>` : ''}</div>`;
  else if (k === 'link') h += `<label>The course's own page (Canvas, your school site, the class video page)<br><input type="url" id="crsL" inputmode="url" style="width:100%" value="${esc(c.link || '')}" placeholder="e.g. canvas.myschool.edu/courses/123"></label><div class="row"><button class="primary" id="crsLSave">✔ Save</button>${c.link ? '<button id="crsLGo">🔗 Open it</button>' : ''}</div>`;
  else if (k === 'todos') { const pj = crsTodoGet(c.id);
    h += pj ? `<p class="small muted">This course's own list. Everything on it also shows in ✅ My to-dos.</p>${(pj.items || []).filter(i => !i.sect).map(i => `<label class="item ${i.done ? 'done' : ''}"><input type="checkbox" data-crsti="${esc(i.id)}" ${i.done ? 'checked' : ''}><span class="t">${esc(i.text)}${i.due ? ` <span class="small ${i.done ? 'muted' : crsDueClass(i.due)}">· due ${esc(crsDueText(i.due))}</span>` : ''}</span></label>`).join('') || '<p class="empty">Nothing on it yet.</p>'}
      <div class="crs-row"><input type="text" id="crsTNew" placeholder="Something to do for this course" maxlength="200"><label class="small">Due <input type="date" id="crsTDue"></label><button class="primary" id="crsTAdd">Add</button></div><div class="row"><button id="crsTOpen">📋 Open the whole list</button></div>`
      : `<p>Make a to-do list just for <b>${esc(c.name)}</b>. It feeds your main ✅ My to-dos.</p><div class="row"><button class="primary" id="crsTMake">➕ Make this course's to-do list</button></div>`; }
  else if (k === 'syllabus') h += crsField(c, 'syllabus', 'Syllabus notes (grading, rules, reading list)', 5, 'Paste or type the important parts of the syllabus') + '<details><summary class="small">📎 Add the syllabus file or link</summary>' + crsDocForm(['syllabus']) + '</details>' + crsDocList(M.courseDocs.filter(d => d.cls === c.id && d.kind === 'syllabus'));
  else if (k === 'exams') h += `<div class="crs-row"><input type="text" id="crsEName" placeholder="Exam (e.g. Midterm)" maxlength="120"><input type="date" id="crsEDate" aria-label="Exam date"><button class="primary" id="crsEAdd">Add exam</button></div><p class="small muted">Exams show in 📅 Due dates and your to-do report too.</p>` + dueRows(dues('exam'));
  else if (k === 'office') h += crsField(c, 'office', 'Teacher, office hours, where, and how to reach them', 4, 'e.g. Dr. Rivera · Tue and Thu 2–3 pm · Room 210 or Zoom');
  else if (k === 'grades') { const g = M.grades.filter(x => x.cls === c.id), tot = g.reduce((a, x) => a + (+x.score || 0), 0), out = g.reduce((a, x) => a + (+x.outOf || 0), 0);
    h += `<div class="crs-row"><input type="text" id="crsGName" placeholder="What (e.g. Homework 1)" maxlength="120"><input type="number" id="crsGScore" min="0" step="any" placeholder="Score" style="width:6rem" aria-label="Score"><span class="small">out of</span><input type="number" id="crsGOut" min="0" step="any" placeholder="Out of" style="width:6rem" aria-label="Out of"><button class="primary" id="crsGAdd">Add</button></div>
      ${out > 0 ? `<p>So far: <b>${Math.round(tot / out * 100)}%</b> <span class="small muted">(${tot} of ${out} points)</span></p>` : ''}
      ${g.map(x => `<div class="item"><span class="t">${esc(x.name)}</span><span>${esc(String(x.score))}${x.outOf ? ' / ' + esc(String(x.outOf)) : ''}</span><button class="x" data-crsgx="${esc(x.id)}" aria-label="Delete">✕</button></div>`).join('') || '<p class="empty">No grades yet.</p>'}`; }
  else if (k === 'group') h += crsField(c, 'group', 'Group project notes: who is in the group, who does what, when you meet', 6, 'e.g. Sam: slides · Lee: research · Meet Friday 4 pm in the library');
  box.innerHTML = h;
  const B = q => box.querySelector(q), redo = () => crsRender();
  box.querySelectorAll('[data-crssave]').forEach(b => b.onclick = () => { c[b.dataset.crssave] = $('crsF_' + b.dataset.crssave).value.slice(0, 20000); mTouch(c); mSave(); mToast('✔ Saved.', 3000); });
  box.querySelectorAll('[data-crsdd]').forEach(x => x.onchange = () => { const d = M.dues.find(y => y.id === x.dataset.crsdd); if (d) { d.done = x.checked; mTouch(d); mSave(); crsPanel(); } });
  box.querySelectorAll('[data-crsdx2]').forEach(x => x.onclick = () => { mRemove('dues', x.dataset.crsdx2); crsPanel(); });
  if (box.querySelector('[data-crsform]')) { crsDocWire(box, c.id, redo); crsDocListWire(box, redo); }
  if (k === 'details') B('#crsDSave').onclick = () => { const n = B('#crsDName').value.trim(), a = B('#crsDStart').value, e = B('#crsDEnd').value; if (!n) { mToast('The course needs a name.', 4000); return; }
    if (a && e && e < a) { mToast('The end date is before the start date.', 5000); return; }
    if (M.classes.some(x => x.id !== c.id && x.name.trim().toLowerCase() === n.toLowerCase() && (x.term || '') === B('#crsDTerm').value.trim())) { mToast('You already have a course with that name. Each course is entered only once.', 6000); return; }
    c.name = n.slice(0, 80); c.term = B('#crsDTerm').value.trim().slice(0, 40); c.start = a; c.end = e; mTouch(c); mSave(); mToast('✔ Saved.', 3000); crsRender(); };
  if (k === 'lecture') { B('#crsRec').onclick = () => recStart(c.id); B('#crsLecs').onclick = () => lecOpenList(c.id); }
  if (k === 'assign') B('#crsAAdd').onclick = () => { const n = B('#crsAName').value.trim(); if (!n) { mToast('Type the assignment.', 4000); return; }
    M.dues.push(mTouch({id: mUid(), what: n.slice(0, 120) + ' · ' + c.name, name: n.slice(0, 120), date: B('#crsADate').value || today(), done: false, cls: c.id, kind: 'assign', notes: B('#crsANotes').value.trim().slice(0, 5000)})); mSave(); crsPanel(); };
  if (k === 'prep') { const g = B('#crsPrepGo'); if (g) g.onclick = () => fcPractice(c.id); B('#crsPrepMake').onclick = () => fcOpen(c.id);
    B('#crsPrepAsk').onclick = () => { const left = (c.topics || []).filter(x => !x.sect && !x.done).map(x => '- ' + x.text);
      const q = 'I am studying for a quiz in my course "' + c.name + '".' + (left.length ? ' The topics I still need to review are:\n' + left.join('\n') + '\n' : ' ') + '\nPlease give me 10 practice questions, one at a time. Wait for my answer, tell me if I am right, and explain briefly. At the end, give my score out of 10.';
      navigator.clipboard.writeText(q).then(() => mToast('✔ Copied. Paste it into Claude or another AI.', 5000), () => mToast('Could not copy on this device.', 5000)); }; }
  if (k === 'cards') { B('#crsCardsMake').onclick = () => fcOpen(c.id); const g = B('#crsCardsGo'); if (g) g.onclick = () => fcPractice(c.id); }
  if (k === 'link') { B('#crsLSave').onclick = () => { const v = B('#crsL').value.trim(); if (v && !crsUrl(v)) { mToast('That web address doesn\'t look right (for example: canvas.myschool.edu).', 6000); return; } c.link = v ? crsUrl(v) : ''; mTouch(c); mSave(); mToast('✔ Saved.', 3000); crsRender(); };
    const g = B('#crsLGo'); if (g) g.onclick = () => crsOpenUrl(c.link); }
  if (k === 'todos') { const pj = crsTodoGet(c.id);
    if (!pj) B('#crsTMake').onclick = () => { crsTodoMake(c); crsPanel(); };
    else { box.querySelectorAll('[data-crsti]').forEach(x => x.onchange = () => { crsTodoTick(c.id, x.dataset.crsti, x.checked); crsPanel(); });
      const add = () => { const v = B('#crsTNew').value.trim(); if (!v) return; crsTodoAdd(c.id, v.slice(0, 200), B('#crsTDue').value || null); crsPanel(); };
      B('#crsTAdd').onclick = add; B('#crsTNew').addEventListener('keydown', e => { if (e.key === 'Enter') add(); }); B('#crsTOpen').onclick = () => crsTodoOpen(c.id); } }
  if (k === 'exams') B('#crsEAdd').onclick = () => { const n = B('#crsEName').value.trim(), d = B('#crsEDate').value; if (!n || !d) { mToast('Type the exam and pick its date.', 4000); return; }
    M.dues.push(mTouch({id: mUid(), what: n.slice(0, 120) + ' · ' + c.name, name: n.slice(0, 120), date: d, done: false, cls: c.id, kind: 'exam'})); mSave(); crsPanel(); };
  if (k === 'grades') { B('#crsGAdd').onclick = () => { const n = B('#crsGName').value.trim(), sc = B('#crsGScore').value; if (!n || sc === '') { mToast('Type what it was for and the score.', 4000); return; }
      M.grades.push(mTouch({id: mUid(), cls: c.id, name: n.slice(0, 120), score: +sc, outOf: +B('#crsGOut').value || 0, date: today()})); mSave(); crsPanel(); };
    box.querySelectorAll('[data-crsgx]').forEach(x => x.onclick = () => { mRemove('grades', x.dataset.crsgx); crsPanel(); }); } }

// ---- Setup › 🎓 Program and courses ----
function crsCfgDraw(){ const box = $('crsCfgBox'); if (!box) return; const cfg = crsCfg();
  box.innerHTML = `<label><b>My school or program</b> (the name on the top bar)<br><input type="text" id="crsCPName" maxlength="80" style="width:100%" value="${esc(cfg.program || '')}" placeholder="e.g. University of California, Irvine"></label>
    <p style="margin:.6rem 0 0"><b>My start and stop buttons</b></p><div class="row"><label>First button: Start / Stop …<br><input type="text" id="crsCT1" maxlength="30" value="${esc(cfg.timers[0])}"></label><label>Second button: Start / Stop …<br><input type="text" id="crsCT2" maxlength="30" value="${esc(cfg.timers[1])}"></label></div>
    <p class="small muted">For example "class time" and "offline study", or "online study" and "offline study".</p>
    <p style="margin:.6rem 0 .2rem"><b>${esc(cfg.program || 'My')} Tools</b> (links in the top bar menu, like your word editor or school sites)</p>
    <div id="crsCTools" class="stack">${cfg.tools.map(t => `<div class="crs-row" data-tool="${esc(t.id)}"><input type="text" data-tn maxlength="40" value="${esc(t.name)}" aria-label="Tool name"><input type="url" data-tu inputmode="url" value="${esc(t.url)}" aria-label="Web address"><button class="x" data-tx aria-label="Remove this tool">✕</button></div>`).join('')}</div>
    <div class="row"><button id="crsCToolAdd">➕ Add a tool</button></div>
    <p style="margin:.6rem 0 .2rem"><b>Course setup items I want to see</b></p>${CRS_ITEMS.map(([k, l]) => `<label class="tb-row"><span>${esc(l)}</span><input type="checkbox" data-ch="${k}"${cfg.hide.includes(k) ? '' : ' checked'}${k === 'details' ? ' disabled' : ''}></label>`).join('')}
    <div class="row"><button class="primary" id="crsCSave">✔ Save</button><button id="crsCReset">↺ Put back the standard settings</button><span class="msg" id="crsCMsg"></span></div>`;
  box.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => b.closest('[data-tool]').remove());
  $('crsCToolAdd').onclick = () => { const d = document.createElement('div'); d.className = 'crs-row'; d.dataset.tool = 'tool' + mUid(); d.innerHTML = '<input type="text" data-tn maxlength="40" placeholder="Name (e.g. Canvas)" aria-label="Tool name"><input type="url" data-tu inputmode="url" placeholder="Web address" aria-label="Web address"><button class="x" data-tx aria-label="Remove this tool">✕</button>';
    d.querySelector('[data-tx]').onclick = () => d.remove(); $('crsCTools').appendChild(d); d.querySelector('[data-tn]').focus(); };
  $('crsCSave').onclick = () => { const tools = []; let bad = '';
    box.querySelectorAll('[data-tool]').forEach(r => { const n = r.querySelector('[data-tn]').value.trim(), u = r.querySelector('[data-tu]').value.trim(); if (!n && !u) return; if (!n || !crsUrl(u)) { bad = n || u; return; } tools.push({id: r.dataset.tool, name: n.slice(0, 40), url: crsUrl(u)}); });
    if (bad) { mToast('Check the tool "' + esc(bad) + '": it needs a name and a web address.', 7000); return; }
    cfg.program = $('crsCPName').value.trim().slice(0, 80) || COURSE_DEFAULTS.program; cfg.timers = [$('crsCT1').value.trim() || COURSE_DEFAULTS.timers[0], $('crsCT2').value.trim() || COURSE_DEFAULTS.timers[1]];
    cfg.tools = tools; cfg.hide = [...box.querySelectorAll('[data-ch]')].filter(x => !x.checked).map(x => x.dataset.ch); crsSaveCfg(); progDraw(); crsCfgDraw(); $('crsCMsg').textContent = '✔ Saved.'; setTimeout(() => { const m = $('crsCMsg'); if (m) m.textContent = ''; }, 5000); };
  $('crsCReset').onclick = () => { const b = $('crsCReset'); if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Tap again to put them back'; setTimeout(() => { delete b.dataset.arm; b.textContent = '↺ Put back the standard settings'; }, 4000); return; }
    const cur = cfg.cur; M.courseCfg = M.courseCfg.filter(x => x.id !== 'cfg'); const n = crsCfg(); n.cur = cur; crsSaveCfg(); progDraw(); crsCfgDraw(); }; }

// ---- 🏫 the program drop-down at the start of the top bar ----
function progDraw(){ const nav = document.querySelector('.tabs'); if (!nav) return; let b = $('progBtn');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'progBtn'; b.className = 'prog-btn'; b.setAttribute('aria-haspopup', 'true'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'progMenu');
    b.onclick = e => { e.stopPropagation(); progMenu(!$('progMenu') || $('progMenu').classList.contains('hidden')); }; }
  nav.insertBefore(b, nav.firstChild); b.textContent = '🏫 ' + (crsCfg().program || 'My courses') + ' ▾'; b.title = 'Your courses, class time, quiz results, cheat sheets and tools'; }
function progMenu(open){ let m = $('progMenu'), b = $('progBtn'); if (!open) { if (m) m.classList.add('hidden'); if (b) b.setAttribute('aria-expanded', 'false'); return; }
  if (!m) { m = document.createElement('div'); m.id = 'progMenu'; m.className = 'prog-menu hidden'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'My program'); document.body.appendChild(m); }
  const cfg = crsCfg(), cur = crsCur(), pg = cfg.program || 'My courses';
  m.innerHTML = `<div class="prog-h">${esc(pg)}${cur ? ' · ' + esc(cur.name) : ''}</div>
    <button role="menuitem" data-pf="crs" aria-expanded="false">🎓 Courses ▸</button><div class="prog-fly hidden" data-fly="crs">${M.classes.map(c => `<button role="menuitem" data-pc="${esc(c.id)}">${c.id === (cur || {}).id ? '✔ ' : ''}${esc(c.name)}${c.term ? ' · ' + esc(c.term) : ''}</button>`).join('')}<button role="menuitem" data-pg="classes">➕ Add or change courses</button></div>
    <button role="menuitem" data-pg="course">🎯 Continue a course</button>
    <button role="menuitem" data-pg="log">⏱ Class time log</button>
    <button role="menuitem" data-pg="quiz">🎯 Quiz results</button>
    <button role="menuitem" data-pg="docs">📄 Cheat sheets and course documents</button>
    <button role="menuitem" data-pf="tools" aria-expanded="false">🧰 ${esc(pg)} Tools ▸</button><div class="prog-fly hidden" data-fly="tools">${cfg.tools.map(t => `<a role="menuitem" href="${esc(crsUrl(t.url))}" target="_blank" rel="noopener">${esc(t.name)}</a>`).join('')}<button role="menuitem" data-pg="setup">✏️ Change my tools</button></div>
    <button role="menuitem" data-pg="setup">⚙ Program and courses settings</button>`;
  m.querySelectorAll('[data-pf]').forEach(x => x.onclick = e => { e.stopPropagation(); const f = m.querySelector(`[data-fly="${x.dataset.pf}"]`), o = f.classList.contains('hidden'); f.classList.toggle('hidden', !o); x.setAttribute('aria-expanded', o); x.textContent = x.textContent.replace(/[▸▾]$/, o ? '▾' : '▸'); });
  m.querySelectorAll('[data-pc]').forEach(x => x.onclick = () => { progMenu(false); crsSet(x.dataset.pc); crsGo(); crsRender(); });
  m.querySelectorAll('[data-pg]').forEach(x => x.onclick = () => { progMenu(false); const g = x.dataset.pg;
    if (g === 'setup') { crsGoSetup(); return; } if (g === 'classes') { crsGoClasses(); return; }
    crsGo({log: 'crsLogSec', quiz: 'crsQuizSec', docs: 'crsDocSec'}[g]); });
  m.querySelectorAll('a[role=menuitem]').forEach(a => a.addEventListener('click', () => progMenu(false)));
  m.classList.remove('hidden'); b.setAttribute('aria-expanded', 'true');
  const r = b.getBoundingClientRect(), w = Math.min(m.offsetWidth || 260, innerWidth - 8); m.style.top = Math.round(r.bottom + 4) + 'px'; m.style.left = Math.round(Math.max(4, Math.min(r.left, innerWidth - w - 4))) + 'px';
  const f = m.querySelector('button'); if (f) f.focus(); }
document.addEventListener('click', e => { if (!e.target.closest('#progMenu') && !e.target.closest('#progBtn')) progMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('progMenu') && !$('progMenu').classList.contains('hidden')) { progMenu(false); $('progBtn').focus(); } });
addEventListener('resize', () => progMenu(false));

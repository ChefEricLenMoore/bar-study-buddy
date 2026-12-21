"""Health Monitor 1.3.0 changes from Eric's own app (2026-12-21), for every copy (Greg, Jacen, standard, and
Paulina's through tools/port_from_greg.py in bar-study-buddy):
- One "Say a reading" line at the top of Today: blood pressure, insulin (fast/long, units), a meal, "medications",
  blood sugar and weight, by voice or typed. Spoken ones save by themselves; Undo takes back what was just saved.
- No double entries: the same reading, dose or meal saved again within a few minutes is kept once.
- Time is "now" until changed: an open page never saves the time it was opened.
- A deleted cuff reading is not brought back by the next cuff import.
- Medicine schedules: once a month (on a day) and never taken (a supply, like pen needles).
Run: python -I tools/patch_hm_130.py src/template.html   (checked replacements; fails if any text is not found once)
"""
import sys

path = sys.argv[1]
s = open(path, encoding="utf-8").read()


def rep(a, b, count=1):
    global s
    n = s.count(a)
    if n != count:
        sys.exit(f"expected {count} of: {a[:90]!r}, found {n}")
    s = s.replace(a, b)


if "data-part=\"say\"" in s:
    sys.exit("already patched")

# ---- Say a reading card, first on Today ----
rep('''    <!-- My week -->
    <div class="card stack" data-part="week">''', '''    <!-- Say a reading (Eric 2026-12-21): one line at the top of Today -->
    <div class="card stack" data-part="say">
      <div class="row" data-nomic><b>🎤 Say a reading</b><button id="sayGo">🎤 Speak</button><input type="text" id="sayText" placeholder="Press Speak, or type: blood pressure 128 over 82" style="flex:1;min-width:12rem" aria-label="What was said, or type it"><button class="primary" id="saySave">Save</button><button class="link" id="sayHelpBtn" aria-expanded="false">What can I say?</button></div>
      <p class="small" id="sayPrev"></p><p class="small" id="sayMsg" role="status"></p>
      <ul class="small hidden" id="sayHelp">
        <li><b>Blood pressure:</b> "blood pressure 128 over 82 pulse 70"</li>
        <li><b>Insulin:</b> "fast acting insulin 6 units" or "long acting 40 units"</li>
        <li><b>Meal:</b> "breakfast two eggs and toast", "lunch turkey sandwich", "dinner grilled cheese", "snack an apple"</li>
        <li><b>Pills:</b> "medications" or "I took my meds" ticks the ones due now (never the only-when-needed ones)</li>
        <li><b>Blood sugar:</b> "blood sugar 145" &nbsp; <b>Weight:</b> "weight 262"</li>
        <li class="muted">The time is always now. Say a meal last: everything after its name is the food. Spoken ones save by themselves, with an Undo. Chrome, Edge and Safari send your voice to their speech service to turn it into words.</li>
      </ul>
    </div>
    <!-- My week -->
    <div class="card stack" data-part="week">''')
rep("today: ['week', 'bp', 'glu', 'meds', 'meals']", "today: ['say', 'week', 'bp', 'glu', 'meds', 'meals']")

# ---- Time is "now" until changed ----
rep("""function renderHealth(){ ['bpAt', 'gluAt', 'insAt', 'mealAt', 'apAt'].forEach(i => { if (!$(i).value) $(i).value = localDT(new Date()); });""",
    """function renderHealth(){ ['bpAt', 'gluAt', 'insAt', 'mealAt', 'apAt'].forEach(i => { if (!$(i).dataset.set) $(i).value = localDT(new Date()); });""")
rep("""// ---- saving ----
$('bpAdd').onclick""", """// ---- saving ----
// Time boxes show "now" and keep moving until you change them; Save then uses the moment it is pressed (Eric 2026-12-21:
// a page left open saved the time it was opened). A time you pick is kept until that entry is saved.
const LIVE_AT = ['bpAt', 'gluAt', 'insAt', 'mealAt'];
LIVE_AT.forEach(i => $(i).addEventListener('input', () => { $(i).dataset.set = $(i).value ? '1' : ''; }));
setInterval(() => LIVE_AT.forEach(i => { const b = $(i); if (b && !b.dataset.set && document.activeElement !== b) b.value = localDT(new Date()); }), 20000);
function atOf(i){ const b = $(i), v = b.dataset.set && b.value ? new Date(b.value) : new Date(); b.dataset.set = ''; return (isNaN(v) ? new Date() : v).toISOString(); }
// No double entries (Eric 2026-12-21): the same thing saved again close to the same time is the one already saved.
function sameNear(list, when, test, mins = 10){ const t = tOf(when); return S[list].find(x => Math.abs(tOf(x.when) - t) <= mins * 60000 && test(x)); }
$('bpAdd').onclick""")
rep("""  S.bp.push(touch({id: uid(), when: new Date($('bpAt').value || Date.now()).toISOString(), sys: nums ? s : null, dia: nums ? d : null, pulse: p || null, where: $('bpWhere').value, note: $('bpNote').value.trim()})); save();
  $('bpSys').value = $('bpDia').value = $('bpPulse').value = $('bpNote').value = ''; $('bpAt').value = ''; renderHealth();""",
    """  const bpWhen = atOf('bpAt');
  if (sameNear('bp', bpWhen, x => (x.sys || null) === (nums ? s : null) && (x.dia || null) === (nums ? d : null) && (!p || !x.pulse || x.pulse === p))) { $('bpSys').value = $('bpDia').value = $('bpPulse').value = $('bpNote').value = ''; renderHealth(); flashMsg('bpMsg', 'Already saved: this reading is in your list, so it was not added twice.'); return; }
  S.bp.push(touch({id: uid(), when: bpWhen, sys: nums ? s : null, dia: nums ? d : null, pulse: p || null, where: $('bpWhere').value, note: $('bpNote').value.trim()})); save();
  $('bpSys').value = $('bpDia').value = $('bpPulse').value = $('bpNote').value = ''; renderHealth();""")
rep("""  S.glucose.push(touch({id: uid(), when: new Date($('gluAt').value || Date.now()).toISOString(), mg: v, tag: $('gluWhen').value, note: $('gluNote').value.trim()})); save();
  const [c, t] = gluLevel(v); $('gluVal').value = $('gluNote').value = ''; $('gluAt').value = ''; renderHealth();""",
    """  const gWhen = atOf('gluAt'); if (sameNear('glucose', gWhen, x => +x.mg === v)) { $('gluVal').value = $('gluNote').value = ''; renderHealth(); flashMsg('gluMsg', 'Already saved: this reading is in your list, so it was not added twice.'); return; }
  S.glucose.push(touch({id: uid(), when: gWhen, mg: v, tag: $('gluWhen').value, note: $('gluNote').value.trim()})); save();
  const [c, t] = gluLevel(v); $('gluVal').value = $('gluNote').value = ''; renderHealth();""")
rep("""$('insAdd').onclick = () => { const u = +$('insUnits').value; if (!(u > 0)) return; S.insulin.push(touch({id: uid(), when: new Date($('insAt').value || Date.now()).toISOString(), units: u, kind: $('insKind').value.trim()})); save(); $('insUnits').value = ''; $('insAt').value = ''; renderHealth(); };""",
    """$('insAdd').onclick = () => { const u = +$('insUnits').value; if (!(u > 0)) return; const iWhen = atOf('insAt'), k = $('insKind').value.trim();
  if (!sameNear('insulin', iWhen, x => +x.units === u && (x.kind || '') === k)) S.insulin.push(touch({id: uid(), when: iWhen, units: u, kind: k})); save(); $('insUnits').value = ''; renderHealth(); };""")
rep("""  S.meals.push(touch(Object.assign({id, when: new Date($('mealAt').value || Date.now()).toISOString(), slot: $('mealSlot').value}, m))); save(); $('mealWhat').value = $('mealCarbs').value = ''; $('mealAt').value = ''; mealFormClear(); renderHealth(); const ah""",
    """  const mWhen = atOf('mealAt'); if (sameNear('meals', mWhen, x => x.slot === $('mealSlot').value && x.what === m.what, 30)) { if (m.photo) ls.del(PHOTO + id); $('mealWhat').value = $('mealCarbs').value = ''; mealFormClear(); renderHealth(); flashMsg('mealMsg', 'Already saved: this meal is in your list, so it was not added twice.'); return; }
  S.meals.push(touch(Object.assign({id, when: mWhen, slot: $('mealSlot').value}, m))); save(); $('mealWhat').value = $('mealCarbs').value = ''; mealFormClear(); renderHealth(); const ah""")

# ---- A deleted cuff reading stays deleted ----
import re as _re
_m = _re.search(r"function remove\(list, id\)\{ if \(list === 'meals'\) ls\.del\([^;]*\);", s)
if not _m:
    sys.exit("remove() not found")
rep(_m.group(0), "const bpGoneKey = () => (typeof PFX === 'string' ? PFX : 'gsb_') + 'bpgone';   // deleted BP readings, per person where the copy has people\n" + _m.group(0) + """
  if (list === 'bp') { const r = S.bp.find(x => x.id === id); if (r) { const g = JSON.parse(ls.get(bpGoneKey()) || '[]'); g.push(String(r.when).slice(0, 16)); ls.set(bpGoneKey(), JSON.stringify(g.slice(-500))); } } /* a cuff import won't bring it back (2026-12-21) */
 """)
rep("""function bpAddMany(rows, src){ const have = new Set(S.bp.map(r => String(r.when).slice(0, 16)));""",
    """function bpAddMany(rows, src){ const have = new Set([...S.bp.map(r => String(r.when).slice(0, 16)), ...JSON.parse(ls.get(bpGoneKey()) || '[]')]);""")

# ---- Medicine schedules: once a month, and never taken ----
OPT_OLD = '<option value="asneeded">Only when needed (emergency or as needed)</option></select></label>'
OPT_NEW = '<option value="month">Once a month</option><option value="asneeded">Only when needed (emergency or as needed)</option><option value="never">Never taken (a supply, like pen needles)</option></select></label>'
EVERY_OLD = 'days, starting <input type="date" data-sch="start"></label></div>'
EVERY_NEW = 'days, starting <input type="date" data-sch="start"></label><label data-sch="month" class="hidden">on day <input type="number" data-sch="dom" min="1" max="31" value="1" style="width:4.5rem"> of each month</label></div>'
rep(OPT_OLD, OPT_NEW, 1)  # the form in the page
rep(OPT_OLD.replace('"', '\\"'), OPT_NEW.replace('"', '\\"'), 1)  # SCHED_UI (inside a JS string)
rep(EVERY_OLD, EVERY_NEW, 1)
rep(EVERY_OLD.replace('"', '\\"'), EVERY_NEW.replace('"', '\\"'), 1)
rep("""  if (s.type === 'asneeded') return false; if (s.type === 'week') return (s.days || []).includes(dt.getDay());""",
    """  if (s.type === 'asneeded' || s.type === 'never') return false; if (s.type === 'week') return (s.days || []).includes(dt.getDay());
  if (s.type === 'month') { const n = Math.min(Math.max(1, +s.dom || 1), 31), last = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate(); return dt.getDate() === Math.min(n, last); }""")
rep("""  if (s.type === 'asneeded') return 'only when needed'; if (s.type === 'every')""",
    """  if (s.type === 'asneeded') return 'only when needed'; if (s.type === 'never') return 'never taken (a supply)';
  if (s.type === 'month') { const n = +s.dom || 1; return 'once a month, on the ' + n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  if (s.type === 'every')""")
rep("""  if (type === 'every') return {type, n: Math.max(2, +q('n').value || 2), start: q('start').value || today()};
  return {type}; }""", """  if (type === 'every') return {type, n: Math.max(2, +q('n').value || 2), start: q('start').value || today()};
  if (type === 'month') return {type, dom: Math.min(31, Math.max(1, +q('dom').value || 1))};
  return {type}; }""")
rep("""q('n').value = s.n || 2; q('start').value = s.start || today(); schedShow(box); }""",
    """q('n').value = s.n || 2; q('start').value = s.start || today(); if (q('dom')) q('dom').value = s.dom || new Date().getDate(); schedShow(box); }""")
rep("""box.querySelector('label[data-sch="every"]').classList.toggle('hidden', type !== 'every');""",
    """box.querySelector('label[data-sch="every"]').classList.toggle('hidden', type !== 'every'); const mo = box.querySelector('label[data-sch="month"]'); if (mo) mo.classList.toggle('hidden', type !== 'month');""")
rep("""medSched(m).type !== 'daily' && medSched(m).type !== 'asneeded' ? (medDue(m) ? ' (today)'""",
    """medSched(m).type !== 'daily' && medSched(m).type !== 'asneeded' && medSched(m).type !== 'never' ? (medDue(m) ? ' (today)'""")

# ---- Say a reading: the parser and saving ----
SAY_JS = r"""
// ---- Say a reading (Eric 2026-12-21; same words as his own Health Monitor) ----
const SAY_NUM = {zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50};
const sayDigits = t => t.replace(/\b(twenty|thirty|forty|fifty)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => String(SAY_NUM[a] + SAY_NUM[b])).replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty)\b/g, w => String(SAY_NUM[w]));
const SAY_MEALS = {'late night snack': 'Snack', 'late night': 'Snack', breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', supper: 'Dinner', snack: 'Snack'};
const SAY_MEAL_RE = /\b(?:for |my |a )?(late night snack|late night|breakfast|lunch|dinner|supper|snack)\b[\s:,-]*(?:(?:i |we )?(?:had|ate|was|is|of|were)\b\s*)?/;
const SAY_FAST = /\b(fast|quick|rapid|short|meal ?time|bolus|humalog|novolog|lispro|aspart|admelog|fiasp|lyumjev|apidra)\b/, SAY_LONG = /\b(long|slow|basal|tresiba|degludec|lantus|basaglar|toujeo|glargine|levemir|detemir)\b/;
function sayParse(text){ const base = String(text || '').trim().replace(/\s+/g, ' '), low = base.toLowerCase().replace(/,/g, ' '), out = []; let t = low;
  const m = low.match(SAY_MEAL_RE);
  if (m) { const slot = SAY_MEALS[m[1]], words = base.slice(m.index + m[0].length).replace(/^[\s:,-]+/, '').replace(/[.\s]+$/, ''); t = low.slice(0, m.index);
    const before = base.slice(0, m.index).replace(/^\s*(?:i |we )?(?:just )?(?:had|ate)\b\s*/i, '').replace(/[\s:,-]+$/, ''), said = words || (/\d|pressure|glucose|sugar|insulin|units|weigh|med|pill/i.test(before) ? '' : before);
    if (said) out.push({kind: 'meal', slot, what: said.charAt(0).toUpperCase() + said.slice(1), text: slot + ': ' + said}); if (!words && said) t = ''; }
  t = sayDigits(t.replace(/\s+/g, ' '));
  const bp = t.match(/(?:blood pressure|bp|pressure)\D{0,12}?(\d{2,3})\s*(?:over|\/|on|by|and)\s*(\d{2,3})(?:.*?(?:pulse|heart rate|heart)\D{0,8}?(\d{2,3}))?/);
  if (bp) out.push({kind: 'bp', sys: +bp[1], dia: +bp[2], pulse: bp[3] ? +bp[3] : null, text: 'Blood pressure ' + bp[1] + '/' + bp[2] + (bp[3] ? ', pulse ' + bp[3] : '')});
  if (/\b(insulin|units?|push|pushed|shot|injected|injection)\b/.test(t)) { const u = t.match(/(\d{1,3}(?:\.\d)?)\s*(?:units?|u\b)/) || t.match(/(?:insulin|push|pushed|shot)\D{0,20}?(\d{1,3}(?:\.\d)?)/), k = SAY_FAST.test(t) ? 'fast' : SAY_LONG.test(t) ? 'long' : null;
    if (u && +u[1] > 0 && +u[1] <= 200 && !(bp && !/units?/.test(t))) out.push({kind: 'insulin', ins: k, units: +u[1], text: k ? (k === 'fast' ? 'Fast-acting' : 'Long-acting') + ' insulin, ' + u[1] + ' units' : 'Insulin ' + u[1] + ' units: say fast or long acting'}); }
  const g = t.match(/(?:glucose|blood sugar|sugar)\D{0,10}?(\d{2,3})/); if (g) out.push({kind: 'glucose', mg: +g[1], text: 'Blood sugar ' + g[1] + ' mg/dL'});
  const w = t.match(/(?:weight|weigh|weighed|weighing)\D{0,10}?(\d{2,3}(?:\.\d)?)/); if (w) out.push({kind: 'weight', lb: +w[1], text: 'Weight ' + w[1] + ' lb'});
  if (/\b(medications?|meds|medicines?|pills)\b/.test(t)) out.push({kind: 'meds', text: "Today's pills that are due: taken"});
  return out; }
const sayReady = items => items.length > 0 && items.every(i => i.kind !== 'insulin' || i.ins);
let sayLast = [];
function sayPreview(){ const v = $('sayText').value, it = sayParse(v); $('saySave').disabled = !sayReady(it);
  $('sayPrev').textContent = !v.trim() ? '' : !it.length ? 'Nothing to save in that yet. Try "blood pressure 128 over 82".' : it.some(i => i.kind === 'insulin' && !i.ins) ? 'Say or type fast or long acting for the insulin.' : 'Will save: ' + it.map(i => i.text).join('; '); }
function saySave(items){ items = items || sayParse($('sayText').value); if (!sayReady(items)) return; const when = now(), said = [], made = [];
  for (const it of items) {
    if (it.kind === 'bp') { if (sameNear('bp', when, x => x.sys === it.sys && x.dia === it.dia)) { said.push(it.text + ' (already saved)'); continue; } const r = touch({id: uid(), when, sys: it.sys, dia: it.dia, pulse: it.pulse, where: 'At home', note: ''}); S.bp.push(r); made.push(['bp', r.id]); }
    if (it.kind === 'glucose') { if (sameNear('glucose', when, x => +x.mg === it.mg)) { said.push(it.text + ' (already saved)'); continue; } const r = touch({id: uid(), when, mg: it.mg, tag: '', note: ''}); S.glucose.push(r); made.push(['glucose', r.id]); }
    if (it.kind === 'insulin') { const k = it.ins === 'fast' ? 'Fast-acting' : 'Long-acting'; if (sameNear('insulin', when, x => +x.units === it.units && x.kind === k)) { said.push(it.text + ' (already saved)'); continue; } const r = touch({id: uid(), when, units: it.units, kind: k}); S.insulin.push(r); made.push(['insulin', r.id]); }
    if (it.kind === 'weight') { const r = touch({id: uid(), when: today(), lb: it.lb}); S.weight.push(r); made.push(['weight', r.id]); }
    if (it.kind === 'meal') { if (sameNear('meals', when, x => x.slot === it.slot && x.what === it.what, 30)) { said.push(it.text + ' (already saved)'); continue; }
      const r = {id: uid(), when, slot: it.slot, what: it.what, carbs: null}, e = estimateMealText(it.what); if (e) Object.assign(r, {carbs: e.carbs, cal: e.kcal, prot: e.protein, fat: e.fat, sodium: e.sodium, est: true}); S.meals.push(touch(r)); made.push(['meals', r.id]); }
    if (it.kind === 'meds') { const td = today(), nowMs = Date.now(), taken = S.medsTaken.filter(x => dstr(new Date(x.when)) === td), names = [], later = [];
      S.meds.filter(m => (m.kind !== 'supp' || trk('supp')) && medDue(m, td)).forEach(m => (m.times && m.times.length ? m.times : ['']).forEach(tm => {
        if (taken.some(x => x.med === m.id && (x.time || '') === tm)) return;
        if (tm && new Date(td + 'T' + tm).getTime() > nowMs + 3600e3) { later.push(m.name); return; }   // this evening's pills wait for this evening
        const r = touch({id: uid(), med: m.id, time: tm, status: 'taken', when}); S.medsTaken.push(r); made.push(['medsTaken', r.id]); names.push(m.name); }));
      said.push(names.length ? names.length + ' pill dose' + (names.length === 1 ? '' : 's') + ' ticked as taken (' + names.join(', ') + ')' : 'no pills were due right now'); if (later.length) said.push('left for later today: ' + later.join(', ')); continue; }
    said.push(it.text); }
  save(); sayLast = made; $('sayText').value = ''; sayPreview(); renderHealth();
  $('sayMsg').innerHTML = esc('Saved: ' + said.join('; ') + '.') + (made.length ? ' <button class="link" id="sayUndo">↩ Undo</button>' : '');
  if ($('sayUndo')) $('sayUndo').onclick = () => { sayLast.forEach(([l, id]) => remove(l, id)); sayLast = []; renderHealth(); $('sayMsg').textContent = 'Undone: nothing from that is saved now.'; }; }
$('sayText').addEventListener('input', sayPreview);
$('sayText').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saySave(); } });
$('saySave').onclick = () => saySave();
$('sayHelpBtn').onclick = () => { const h = $('sayHelp'); h.classList.toggle('hidden'); $('sayHelpBtn').setAttribute('aria-expanded', !h.classList.contains('hidden')); };
let sayRec = null;
$('sayGo').onclick = () => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { $('sayMsg').textContent = "This browser can't turn speech into words. Type it in the box instead."; $('sayText').focus(); return; }
  if (sayRec) return; const r = new SR(); sayRec = r; r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 1; $('sayGo').textContent = '🎙 Listening…'; $('sayMsg').textContent = '';
  r.onresult = e => { const text = e.results[0][0].transcript; $('sayText').value = text; sayPreview(); const it = sayParse(text); if (sayReady(it)) saySave(it); };
  r.onerror = e => { $('sayMsg').textContent = e.error === 'not-allowed' ? 'The microphone is blocked for this page. Allow it in the browser’s address bar.' : e.error === 'no-speech' ? 'I did not hear anything. Press Speak and try again.' : 'Could not hear that (' + e.error + ').'; };
  r.onend = () => { sayRec = null; $('sayGo').textContent = '🎤 Speak'; };
  try { r.start(); } catch(e) { sayRec = null; $('sayGo').textContent = '🎤 Speak'; } };
sayPreview();
"""
rep("""$('mealSaveFav').onclick = ()""", SAY_JS.strip() + "\n$('mealSaveFav').onclick = ()")

open(path, "w", encoding="utf-8").write(s)
print("patched", path)

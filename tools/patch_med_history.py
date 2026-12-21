"""Medical history and kidney health (Eric's Offline Notes item 25, 2026-12-21), for every Health Monitor copy built from
this template: Greg's, Jacen's, the standard copy, and Paulina's family Health Monitor (bar-study-buddy src/health/).
- 📋 Medical history (Health Management): surgeries and procedures, past and planned, hospital stays, injuries; add,
  edit, delete, and "✓ It's done" for a planned one. Plus Health questions (personal and family history, tobacco,
  alcohol, implants, vaccines, anything else), saved by themselves, changeable any time. Kept per person.
- 🫘 Kidney health (off unless turned on in Settings › What to track, or a copy's build turns it on with
  "track_on": ["kidney"]): kidney facts, kidney lab numbers (they go into Lab results), 30-day blood pressure,
  pain relievers on the medicine list to ask about, questions for the kidney doctor, notes.
- Both go on the doctor report (their own sections) and the spreadsheet; surgeries and kidney facts go on the health card.
No personal facts are in the code: everything is typed in by the person. Not medical advice; the app says so.
Run: python -I tools/patch_med_history.py src/template.html   (checked replacements; stops if any text is not found once)
"""
import re
import sys

path = sys.argv[1]
s = open(path, encoding="utf-8").read()


def rep(a, b, count=1):
    global s
    n = s.count(a)
    if n != count:
        sys.exit(f"expected {count} of: {a[:90]!r}, found {n}")
    s = s.replace(a, b)


if 'data-part="hx"' in s:
    sys.exit("already patched")

# ---- data: one new list per person ----
rep("'dx', 'allergies', 'remotes'", "'dx', 'allergies', 'hx', 'remotes'")
rep("const HM_LISTS = ['bp', 'glucose', 'insulin', 'meds', 'medsTaken', 'meals', 'savedMeals', 'mealPlan', 'exercise', 'weight', 'appts', 'labs', 'symptoms', 'dx', 'allergies'];",
    "const HM_LISTS = ['bp', 'glucose', 'insulin', 'meds', 'medsTaken', 'meals', 'savedMeals', 'mealPlan', 'exercise', 'weight', 'appts', 'labs', 'symptoms', 'dx', 'allergies', 'hx'];")

# ---- What to track: Medical history (on) and Kidney health (off unless turned on) ----
rep("['labs', '🧪', 'Labs and A1C'], ['sym', '📝', 'Symptoms and notes']];",
    "['labs', '🧪', 'Labs and A1C'], ['sym', '📝', 'Symptoms and notes'], ['hx', '📋', 'Medical history and surgeries'], ['kidney', '🫘', 'Kidney health']];\n"
    "// Off until someone ticks them (Eric 2026-12-21: kidney health is for people who need it). A copy's build can turn one on\n"
    "// for that copy with \"track_on\" in its settings file; the person can still untick it.\n"
    "const TRK_ON_COPY = [];\n"
    "const TRK_OFF_STD = ['kidney'].filter(k => !TRK_ON_COPY.includes(k));")
rep("function trkSet(k){ return ((S.profile || {}).track || {})[k] !== false; }",
    "function trkSet(k){ const t = (S.profile || {}).track || {}; return k in t ? t[k] !== false : !TRK_OFF_STD.includes(k); }")
rep("appts: 'appts', team: 'team'};", "appts: 'appts', team: 'team', hx: 'hx', kidney: 'kidney'};")
rep("['Symptoms', 'sym'], ['Health card', 'card']];", "['Symptoms', 'sym'], ['Medical history', 'hx'], ['Kidney health', 'kidney'], ['Health card', 'card']];")

# ---- menus ----
rep("health: ['meds', 'me'],", "health: ['meds', 'me', 'hx', 'kidney'],")
rep("hmIt('health', 'hmSym', '📝', 'Symptoms and notes', 'How you feel, in your own words')",
    "hmIt('health', 'hmSym', '📝', 'Symptoms and notes', 'How you feel, in your own words'), hmIt('health', 'hx', '📋', 'Medical history', 'Surgeries past and planned; health questions'),\n"
    "    hmIt('health', 'kidney', '🫘', 'Kidney health', 'Kidney facts, numbers and questions')")

# ---- the two cards, before the doctor report ----
rep("""    <!-- Doctor report -->
    <div class="card stack" data-part="report">""", """    <!-- Medical history (Eric 2026-12-21, notes item 25): surgeries past and planned, hospital stays, injuries, health questions -->
    <div class="card stack" data-part="hx">
      <h2 id="hmHx">📋 Medical history</h2>
      <p class="small muted">Past surgeries, ones that are planned, hospital stays and injuries, and a short set of health questions. Add to it or change it any time. It all goes on your doctor report.</p>
      <h3>🏥 Surgeries, hospital stays and injuries</h3>
      <div class="row"><select id="hxKind" aria-label="What kind"><option value="surgery">Surgery or procedure</option><option value="hospital">Hospital stay</option><option value="injury">Injury or broken bone</option><option value="other">Other</option></select>
        <input type="text" id="hxName" placeholder="What (e.g. appendix removed, knee surgery)" aria-label="What it was" style="flex:2;min-width:12rem"><input type="text" id="hxWhen" placeholder="When (e.g. 2015, or March 2027)" aria-label="When" style="width:12rem"></div>
      <div class="row"><input type="text" id="hxWhere" placeholder="Hospital or doctor (optional)" aria-label="Hospital or doctor" style="flex:1;min-width:10rem"><input type="text" id="hxWhy" placeholder="Why (optional)" aria-label="Why" style="flex:1;min-width:10rem"><input type="text" id="hxNote" placeholder="Note (optional)" aria-label="Note" style="flex:1;min-width:10rem"></div>
      <div class="row"><label class="chk" style="padding:0"><input type="checkbox" id="hxPlan"> <span>Planned (still to come)</span></label><button class="primary" id="hxAdd">Add</button><button id="hxCancel" class="hidden">Cancel</button><span class="msg" id="hxMsg" role="status"></span></div>
      <div id="hxKidneyHint"></div>
      <div id="hxList"></div>
      <h3 id="hmHxQ">📝 Health questions</h3>
      <p class="small muted">Answer what you know and skip the rest. Answers save by themselves, and you can change them any time.</p>
      <div id="hxQ" class="stack"></div>
      <span class="msg" id="hxQMsg" role="status"></span>
    </div>
    <!-- Kidney health (Eric 2026-12-21): for anyone whose kidneys need extra care. Off until ticked in What to track. -->
    <div class="card stack" data-part="kidney">
      <h2 id="hmKidney">🫘 Kidney health</h2>
      <p class="small muted">For anyone whose kidneys need extra care, for example after a kidney was removed. It keeps your kidney facts, kidney numbers and questions in one place, and adds a Kidney health section to your doctor report.</p>
      <div class="row"><label>My kidneys<br><select data-kd="status"><option value="">Choose…</option><option value="two">Two kidneys</option><option value="removed">One kidney (one was removed)</option><option value="born">One kidney from birth</option><option value="transplant">A kidney transplant</option><option value="unsure">Not sure</option></select></label>
        <label>Which side was removed<br><select data-kd="side"><option value="">–</option><option value="left">Left</option><option value="right">Right</option></select></label>
        <label>When<br><input type="text" data-kd="when" placeholder="Year, or age at the time" style="width:11rem"></label></div>
      <div class="row"><label style="flex:1;min-width:12rem">Why<br><input type="text" data-kd="why" placeholder="Reason, as your doctor told you" style="width:100%"></label><label style="flex:1;min-width:12rem">Kidney doctor or clinic<br><input type="text" data-kd="doc" placeholder="Name and phone" style="width:100%"></label></div>
      <div class="row"><label>Last kidney check<br><input type="date" data-kd="last"></label><label>Next kidney check<br><input type="date" data-kd="next"></label></div>
      <h3>🧪 My kidney numbers</h3>
      <div class="row"><select id="kdTest" aria-label="Which test"></select><input type="text" id="kdVal" placeholder="Result (e.g. 92)" aria-label="Result" style="width:9rem"><input type="date" id="kdAt" aria-label="Date of the test"><button id="kdAdd">Add</button></div>
      <p class="small muted">Numbers added here also show in Lab results, and kidney tests you add there show here.</p>
      <div id="kdLabs"></div>
      <div id="kdBp" class="small"></div>
      <div id="kdMeds" class="small"></div>
      <h3>❓ Questions for my kidney doctor</h3>
      <textarea data-kd="ask" rows="4" placeholder="One question on each line" aria-label="Questions for my kidney doctor"></textarea>
      <div class="row"><button id="kdIdeas">💡 Add some common questions</button></div>
      <label>Notes<br><textarea data-kd="notes" rows="2"></textarea></label>
      <p class="small plannote" role="note">🩺 Not medical advice. Your kidney doctor decides which tests you need and how often.</p>
      <span class="msg" id="kdMsg" role="status"></span>
    </div>
    <!-- Doctor report -->
    <div class="card stack" data-part="report">""")

# ---- draw them with the rest of the Health Monitor ----
rep("  wireDeletes($('alList'), 'allergies');\n", "  wireDeletes($('alList'), 'allergies');\n  renderHx(); renderKidney();\n")

# ---- the code ----
rep("// ---- printed pages ----\n", r"""// ===================== MEDICAL HISTORY AND KIDNEY HEALTH (Eric 2026-12-21, Offline Notes item 25) =====================
// Surgeries and the like are a list (S.hx, per person, synced). Health questions and kidney facts live in that person's
// profile (S.profile.hxq, S.profile.kidney), so they follow the person and sync too. Nothing here gives advice.
function HX_KINDS(){ return {surgery: 'Surgery or procedure', hospital: 'Hospital stay', injury: 'Injury or broken bone', other: 'Other'}; }
function HXQ(){ const yn = 'yn', fam = 'fam'; return [
  ['h', 'Have you ever had, or been told you have:'],
  ['heart', 'Heart disease or a heart attack', yn], ['bp', 'High blood pressure', yn], ['stroke', 'A stroke or mini-stroke (TIA)', yn], ['diab', 'Diabetes or prediabetes', yn],
  ['kidney', 'Kidney disease, kidney stones, or a kidney removed', yn], ['liver', 'Liver disease or hepatitis', yn], ['lung', 'Asthma, COPD or another lung disease', yn], ['cancer', 'Cancer', yn],
  ['thyroid', 'Thyroid problems', yn], ['clots', 'Blood clots', yn], ['seizure', 'Seizures or epilepsy', yn], ['mental', 'Depression, anxiety or another mental health condition', yn],
  ['joints', 'Arthritis or joint problems', yn], ['gut', 'Stomach or bowel problems (ulcers, reflux, IBS)', yn], ['sleep', 'Sleep apnea', yn],
  ['h', 'Family history: did a parent, brother, sister or grandparent have:'],
  ['fheart', 'Heart disease', fam], ['fbp', 'High blood pressure', fam], ['fstroke', 'A stroke', fam], ['fdiab', 'Diabetes', fam], ['fkidney', 'Kidney disease', fam], ['fcancer', 'Cancer', fam],
  ['h', 'A few more'],
  ['transf', 'Have you had a blood transfusion?', yn], ['implant', 'An implant or device (pacemaker, stent, joint replacement, other)?', yn],
  ['tobacco', 'Smoking, vaping or tobacco', 'pick', [['never', 'Never'], ['past', 'Used to'], ['now', 'Yes, now']]],
  ['alcohol', 'Alcohol', 'pick', [['none', 'None'], ['some', 'Sometimes'], ['most', 'Most days']]],
  ['vacc', 'Recent vaccines (flu, COVID, tetanus, others)', 'text'], ['other', 'Anything else your doctor should know', 'text']]; }
const HXA = {yes: 'Yes', no: 'No', unsure: 'Not sure'};
function hxYear(x){ const m = String(x.when || '').match(/\b(19|20)\d\d\b/); return m ? +m[0] : 0; }
function hxSorted(planned){ return S.hx.filter(x => !!x.planned === planned).sort((a, b) => planned ? (hxYear(a) || 9999) - (hxYear(b) || 9999) : hxYear(b) - hxYear(a) || String(b.added || '').localeCompare(String(a.added || ''))); }
function hxLine(x){ return [x.when, x.where, x.why ? 'why: ' + x.why : '', x.note].filter(Boolean).join(' · '); }
var hxEditId = '';
function hxRow(x){ return `<div class="item"><span class="t"><b>${esc(x.name)}</b> <span class="small muted">${esc(HX_KINDS()[x.kind] || '')}${hxLine(x) ? ' · ' + esc(hxLine(x)) : ''}</span>${x.planned ? ' <span class="chip small">🗓 planned</span>' : ''}</span>`
  + (x.planned ? `<button class="link" data-hxdone="${esc(x.id)}">✓ It's done</button>` : '') + `<button class="link" data-hxedit="${esc(x.id)}" aria-label="Edit ${esc(x.name)}">✎ Edit</button>${xBtn(x.id)}</div>`; }
function renderHx(){ if (!$('hxList')) return; const pl = hxSorted(true), past = hxSorted(false);
  $('hxList').innerHTML = (pl.length ? '<p class="small"><b>Planned</b></p>' + pl.map(hxRow).join('') : '') + (past.length ? '<p class="small"><b>Past</b></p>' + past.map(hxRow).join('') : '') || '<p class="empty">Nothing added yet. Add any surgery, hospital stay or injury, past or planned.</p>';
  wireDeletes($('hxList'), 'hx');
  $('hxList').querySelectorAll('[data-hxedit]').forEach(b => b.onclick = () => hxEdit(b.dataset.hxedit));
  $('hxList').querySelectorAll('[data-hxdone]').forEach(b => b.onclick = () => { const x = S.hx.find(r => r.id === b.dataset.hxdone); if (!x) return; x.planned = false; if (!x.when) x.when = today(); touch(x); save(); renderHealth(); flashMsg('hxMsg', '✔ Moved to Past. Tap ✎ Edit to add how it went.'); });
  const q = S.profile.hxq || {}, kid = S.hx.some(x => /kidney|nephrect|renal/i.test(x.name + ' ' + (x.why || ''))) || q.kidney === 'yes';
  $('hxKidneyHint').innerHTML = kid && !trk('kidney') ? '<p class="small notice">🫘 There is a <b>Kidney health</b> page for keeping kidney numbers and questions together, with its own part of the doctor report. <button class="link" id="hxKidOn">Turn it on</button> (you can turn it off in Settings › What to track).</p>' : '';
  if ($('hxKidOn')) $('hxKidOn').onclick = () => { S.profile.track = Object.assign({}, S.profile.track || {}, {kidney: true}); touch(S.profile); save(); trkApply(); hmRender(); renderHealth(); hmShowPart('kidney'); };
  if (!$('hxQ').contains(document.activeElement) || $('hxQ').dataset.who !== String(S.profile.id || '')) hxQDraw(); }
function hxEdit(id){ const x = S.hx.find(r => r.id === id); if (!x) return; hxEditId = id;
  $('hxKind').value = x.kind || 'surgery'; $('hxName').value = x.name || ''; $('hxWhen').value = x.when || ''; $('hxWhere').value = x.where || ''; $('hxWhy').value = x.why || ''; $('hxNote').value = x.note || ''; $('hxPlan').checked = !!x.planned;
  $('hxAdd').textContent = '💾 Save changes'; $('hxCancel').classList.remove('hidden'); $('hxName').focus(); }
function hxClear(){ hxEditId = ''; ['hxName', 'hxWhen', 'hxWhere', 'hxWhy', 'hxNote'].forEach(i => $(i).value = ''); $('hxPlan').checked = false; $('hxKind').value = 'surgery'; $('hxAdd').textContent = 'Add'; $('hxCancel').classList.add('hidden'); }
$('hxAdd').onclick = () => { const n = $('hxName').value.trim(); if (!n) { flashMsg('hxMsg', 'Type what it was first.', true); $('hxName').focus(); return; }
  const v = {kind: $('hxKind').value, name: n, when: $('hxWhen').value.trim(), where: $('hxWhere').value.trim(), why: $('hxWhy').value.trim(), note: $('hxNote').value.trim(), planned: $('hxPlan').checked};
  const old = hxEditId && S.hx.find(r => r.id === hxEditId);
  if (old) Object.assign(old, v) && touch(old);
  else if (S.hx.some(r => r.name.toLowerCase() === n.toLowerCase() && (r.when || '') === v.when)) { flashMsg('hxMsg', 'That one is already on your list.', true); return; }
  else S.hx.push(touch(Object.assign({id: uid(), added: now()}, v)));
  save(); hxClear(); renderHealth(); flashMsg('hxMsg', old ? '✔ Changes saved' : '✔ Added'); };
$('hxCancel').onclick = hxClear;
$('hxName').addEventListener('keydown', e => { if (e.key === 'Enter') $('hxAdd').click(); });
function hxQDraw(){ const q = S.profile.hxq || {}, box = $('hxQ'); box.dataset.who = String(S.profile.id || ''); let gi = 0;
  box.innerHTML = HXQ().map(([k, lbl, type, opts]) => {
    if (k === 'h') return `<p class="small" style="margin:.6rem 0 0"><b>${esc(lbl)}</b></p>`;
    if (type === 'text') return `<label class="small">${esc(lbl)}<br><input type="text" data-hxq="${k}" value="${esc(q[k] || '')}" style="width:100%"></label>`;
    const choices = type === 'pick' ? opts : [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']], name = 'hxq_' + k + '_' + (gi++);
    const more = type === 'pick' ? '' : `<input type="text" data-hxq="${k}_d" value="${esc(q[k + '_d'] || '')}" placeholder="${type === 'fam' ? 'Who? (e.g. mother, grandfather)' : 'Details (when, treatment)'}" aria-label="${esc(lbl)}: ${type === 'fam' ? 'who' : 'details'}" class="${q[k] === 'yes' || q[k] === 'unsure' ? '' : 'hidden'}" style="flex:1;min-width:10rem">`;
    return `<div class="row small" role="radiogroup" aria-label="${esc(lbl)}" style="gap:.4rem .8rem"><span style="flex:1 1 16rem">${esc(lbl)}</span>${choices.map(([v, t]) => `<label class="chk" style="padding:0"><input type="radio" name="${name}" data-hxr="${k}" value="${v}" ${q[k] === v ? 'checked' : ''}> <span>${t}</span></label>`).join('')}${more}</div>`; }).join('')
    + `<p class="small muted">${q.at ? 'Last changed ' + esc(new Date(q.at).toLocaleDateString()) + '.' : ''} <button class="link" id="hxQClear">Clear all answers</button></p>`;
  const put = (k, v) => { S.profile.hxq = Object.assign({}, S.profile.hxq || {}, {[k]: v, at: now()}); touch(S.profile); save(); flashMsg('hxQMsg', '✔ Saved'); };
  box.querySelectorAll('[data-hxr]').forEach(r => r.onchange = () => { put(r.dataset.hxr, r.value); const d = box.querySelector(`[data-hxq="${r.dataset.hxr}_d"]`); if (d) d.classList.toggle('hidden', !(r.value === 'yes' || r.value === 'unsure'));
    if (r.dataset.hxr === 'kidney') renderHx(); });
  box.querySelectorAll('[data-hxq]').forEach(i => i.onchange = () => put(i.dataset.hxq, i.value.trim()));
  armDelete($('hxQClear'), () => { S.profile.hxq = {at: now()}; touch(S.profile); save(); hxQDraw(); flashMsg('hxQMsg', '✔ Cleared'); }); }
// ---- Kidney health ----
function KD_TESTS(){ return [['eGFR', 'eGFR (how well the kidneys filter)'], ['Creatinine', 'Creatinine'], ['Cystatin C', 'Cystatin C'], ['Urine albumin (ACR)', 'Urine albumin (ACR)'], ['BUN', 'BUN (urea nitrogen)'], ['Potassium', 'Potassium'], ['Urine protein', 'Urine protein']]; }
const KD_STATUS = {two: 'Two kidneys', removed: 'One kidney (one was removed)', born: 'One kidney from birth', transplant: 'A kidney transplant', unsure: 'Not sure'};
function kdLab(r){ return /\b(e?gfr|creatinine|cystatin|bun|urea|urine albumin|albumin.{0,3}creat|u?acr|microalb|potassium|urine protein|protein.{0,8}urine)\b/i.test(r.name || ''); }
// pain relievers (NSAIDs) on the medicine list: something to ask the doctor about, never a rule
function kdNsaids(){ const re = /\b(ibuprofen|advil|motrin|naproxen|aleve|meloxicam|mobic|diclofenac|voltaren|celecoxib|celebrex|ketorolac|indomethacin|nabumetone|etodolac|ketoprofen|piroxicam)\b/i;
  return S.meds.filter(m => re.test((m.name || '') + ' ' + (m.generic || ''))); }
function kdText(){ const k = S.profile.kidney || {}, st = k.status === 'removed' && k.side ? 'One kidney (the ' + (k.side === 'left' ? 'left' : 'right') + ' one was removed)' : KD_STATUS[k.status] || ''; return [st, k.when].filter(Boolean).join(', '); }
function renderKidney(){ if (!$('kdLabs')) return; const k = S.profile.kidney || {};
  if (!$('kdTest').options.length) $('kdTest').innerHTML = KD_TESTS().map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  if (!$('kdAt').value) $('kdAt').value = today();
  document.querySelectorAll('[data-kd]').forEach(i => { if (document.activeElement !== i) i.value = k[i.dataset.kd] || ''; });
  const labs = newest(S.labs.filter(kdLab));
  $('kdLabs').innerHTML = labs.length ? `<table class="res"><tbody>${labs.slice(0, 20).map(r => `<tr><td>${esc(new Date(r.when + 'T12:00').toLocaleDateString())}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.val)}${r.flag ? ' <span class="chip small bad">⚠ ' + esc(r.flag) + '</span>' : ''}</td><td class="small muted">${esc(r.range || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No kidney numbers yet. Add them from your lab results above.</p>';
  const bp = sinceDays(S.bp, 30).filter(x => x.sys);
  $('kdBp').innerHTML = trk('bp') ? (bp.length ? `<p>❤ Blood pressure, last 30 days: average <b>${avg(bp.map(x => +x.sys))}/${avg(bp.map(x => +x.dia))}</b> from ${bp.length} reading${bp.length > 1 ? 's' : ''}. Kidney doctors usually keep an eye on blood pressure.</p>` : '<p class="muted">❤ No blood pressure readings in the last 30 days. Kidney doctors usually keep an eye on blood pressure.</p>') : '';
  const ns = kdNsaids();
  $('kdMeds').innerHTML = ns.length ? `<p class="notice">💊 On your medicine list: <b>${ns.map(m => esc(medName(m))).join(', ')}</b>. Some pain relievers (called NSAIDs) can be hard on the kidneys. Ask your doctor or pharmacist whether they are right for you.</p>` : ''; }
document.querySelectorAll('[data-kd]').forEach(i => i.addEventListener('change', () => { S.profile.kidney = Object.assign({}, S.profile.kidney || {}, {[i.dataset.kd]: i.value.trim()}); touch(S.profile); save(); flashMsg('kdMsg', '✔ Saved'); }));
$('kdAdd').onclick = () => { const v = $('kdVal').value.trim(); if (!v) { $('kdVal').focus(); return; } S.labs.push(touch(labTidy({id: uid(), when: $('kdAt').value || today(), name: $('kdTest').value, val: v, range: ''}))); save(); $('kdVal').value = ''; renderHealth(); flashMsg('kdMsg', '✔ Added to your kidney numbers and Lab results'); };
$('kdVal').addEventListener('keydown', e => { if (e.key === 'Enter') $('kdAdd').click(); });
$('kdIdeas').onclick = () => { const ask = document.querySelector('[data-kd="ask"]'), have = ask.value.split('\n').map(x => x.trim()).filter(Boolean);
  const add = ['How often should my kidney numbers (eGFR, urine albumin) be checked?', 'What blood pressure should I aim for?', 'Which pain relievers are safe for me?', 'Are there sports or activities I should be careful with?', 'Should I watch how much salt or protein I eat?', 'Do any of my medicines need a different dose because of my kidneys?', 'How much water should I drink each day?'].filter(x => !have.includes(x));
  ask.value = have.concat(add).join('\n'); ask.dispatchEvent(new Event('change')); };
// ---- for the doctor report and the health card ----
function hxReport(){ const q = S.profile.hxq || {}, past = hxSorted(false), pl = hxSorted(true), qs = HXQ();
  const tb = (h, r) => `<table class="res"><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr>${r.map(c => `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
  const rows = l => l.map(x => [esc(x.when || '–'), esc(x.name), esc(HX_KINDS()[x.kind] || ''), esc(x.where || ''), esc([x.why, x.note].filter(Boolean).join(' · '))]);
  const ans = (type, val) => qs.filter(r => r[2] === type && q[r[0]] === val);
  const yes = ans('yn', 'yes'), uns = ans('yn', 'unsure'), fam = ans('fam', 'yes'), pick = qs.filter(r => r[2] === 'pick' && q[r[0]]), txt = qs.filter(r => r[2] === 'text' && q[r[0]]);
  if (!past.length && !pl.length && !yes.length && !uns.length && !fam.length && !pick.length && !txt.length) return '<h3>Medical history</h3><p class="muted">Not filled in yet.</p>';
  return `<h3>Medical history</h3>${past.length ? '<h4>Surgeries, hospital stays and injuries</h4>' + tb(['When', 'What', 'Kind', 'Hospital or doctor', 'Why, note'], rows(past)) : ''}
  ${pl.length ? '<h4>Planned</h4>' + tb(['When', 'What', 'Kind', 'Hospital or doctor', 'Why, note'], rows(pl)) : ''}
  ${yes.length || uns.length ? '<h4>Has had, or been told they have</h4>' + tb(['Condition', 'Answer', 'Details'], yes.concat(uns).map(r => [esc(r[1]), HXA[q[r[0]]], esc(q[r[0] + '_d'] || '')])) : ''}
  ${fam.length ? '<h4>Family history</h4>' + tb(['Condition', 'Who'], fam.map(r => [esc(r[1]), esc(q[r[0] + '_d'] || '')])) : ''}
  ${pick.length || txt.length ? '<p>' + pick.map(r => '<b>' + esc(r[1]) + ':</b> ' + esc((r[3].find(o => o[0] === q[r[0]]) || [, q[r[0]]])[1])).concat(txt.map(r => '<b>' + esc(r[1]) + ':</b> ' + esc(q[r[0]]))).join('<br>') + '</p>' : ''}
  ${q.at ? '<p class="small muted">Health questions last changed ' + esc(new Date(q.at).toLocaleDateString()) + '. Answered by the patient.</p>' : ''}`; }
function kidneyReport(){ if (!trk('kidney')) return ''; const k = S.profile.kidney || {}, labs = newest(S.labs.filter(kdLab)), bp = sinceDays(S.bp, 30).filter(x => x.sys), ns = kdNsaids();
  const facts = [['Kidneys', kdText()], ['Why', k.why], ['Kidney doctor or clinic', k.doc], ['Last kidney check', k.last], ['Next kidney check', k.next]].filter(r => r[1]);
  const ask = String(k.ask || '').split('\n').map(x => x.trim()).filter(Boolean);
  return `<h3>Kidney health</h3>${facts.length ? '<table class="res">' + facts.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join('') + '</table>' : '<p class="muted">Kidney facts not filled in yet.</p>'}
  <h4>Kidney numbers</h4>${labs.length ? `<table class="res"><tr><th>Date</th><th>Test</th><th>Result</th><th>Normal range</th></tr>${labs.slice(0, 20).map(r => `<tr><td>${esc(r.when)}</td><td>${esc(r.name)}</td><td>${esc(r.val)}${r.flag ? ' ⚠ ' + esc(r.flag) : ''}</td><td>${esc(r.range || '')}</td></tr>`).join('')}</table>` : '<p class="muted">None entered</p>'}
  ${trk('bp') ? `<p><b>Blood pressure, last 30 days:</b> ${bp.length ? 'average ' + avg(bp.map(x => +x.sys)) + '/' + avg(bp.map(x => +x.dia)) + ' (' + bp.length + (bp.length === 1 ? ' reading)' : ' readings)') : 'no readings'}</p>` : ''}
  ${ns.length ? '<p><b>Pain relievers (NSAIDs) on the medicine list:</b> ' + ns.map(m => esc(medName(m))).join(', ') + '</p>' : ''}
  ${ask.length ? '<h4>Questions for the kidney doctor</h4><ul>' + ask.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : ''}${k.notes ? '<p><b>Notes:</b> ' + esc(k.notes) + '</p>' : ''}`; }
function hxCard(){ const past = trk('hx') ? hxSorted(false).filter(x => x.kind === 'surgery') : [], kd = trk('kidney') ? kdText() : '';
  return (past.length ? '<h3>Past surgeries</h3><p>' + past.map(x => esc(x.name) + (x.when ? ' (' + esc(x.when) + ')' : '')).join('<br>') + '</p>' : '') + (kd ? '<h3>Kidneys</h3><p>' + esc(kd) + '</p>' : ''); }
// ---- printed pages ----
""")

# ---- report, health card, spreadsheet ----
rep("  ${symMealPattern(r30(S.symptoms), S.meals)}\n", "  ${symMealPattern(r30(S.symptoms), S.meals)}\n  ${hxReport()}${kidneyReport()}\n")
rep("${f('Health problems', c.cond)}", "${f('Health problems', c.cond)}${hxCard()}")
rep("S.allergies.forEach(r => rows.push(['Allergy', r.added || '', r.name, r.kind || 'food', [r.reaction, ALLERGY_SEV[r.sev]].filter(Boolean).join(' · ')]));",
    "S.allergies.forEach(r => rows.push(['Allergy', r.added || '', r.name, r.kind || 'food', [r.reaction, ALLERGY_SEV[r.sev]].filter(Boolean).join(' · ')]));\n"
    "  if (trk('hx')) S.hx.forEach(r => rows.push(['Medical history' + (r.planned ? ' (planned)' : ''), r.when || '', r.name, HX_KINDS()[r.kind] || '', [r.where, r.why, r.note].filter(Boolean).join(' · ')]));")

# ---- Where to start (copies that have it) ----
if "const WTS_STEPS = [" in s:
    rep("  {id: 'link', icon: '🔗', title: 'Link your other devices',",
        "  {id: 'hx', icon: '📋', title: 'Fill in your medical history', text: 'Health Monitor › Health Management › 📋 Medical history: past and planned surgeries and a few health questions. It goes on your doctor report.', show: () => go('health', 'hx'), done: () => S.hx.length > 0 || !!(S.profile.hxq && S.profile.hxq.at)},\n"
        "  {id: 'link', icon: '🔗', title: 'Link your other devices',")

# ---- What's new: added to the newest version's notes (Eric 12/21: one push for everything, so no new version number) ----
m = re.search(r"const APP_VERSION = '([\d.]+)'", s)
if not m:
    sys.exit("APP_VERSION not found")
new_v = m.group(1)
items = ("'Health Management › 📋 Medical history: add past surgeries, planned ones, hospital stays and injuries. Edit them any time, and tap ✓ It\\'s done when a planned one has happened.', "
         "'📝 Health questions: your own and your family\\'s health history, tobacco, alcohol, implants and vaccines. Answers save by themselves and can be changed any time.', "
         "'🫘 Kidney health, for anyone whose kidneys need extra care: kidney facts, kidney numbers, blood pressure, pain relievers to ask about, and questions for the kidney doctor. Turn it on in Settings › What to track.', "
         "'Medical history and Kidney health each have their own part of the doctor report, and past surgeries show on the health card.', ")
top = re.search(r"\n  \{v: '" + re.escape(new_v) + r"', title: '[^\n]*?', items: \[", s)
if not top:
    sys.exit("What's new entry for " + new_v + " not found")
s = s[:top.end()] + items + s[top.end():]

open(path, "w", encoding="utf-8").write(s)
print("patched", path, "(What's new " + new_v + ")")

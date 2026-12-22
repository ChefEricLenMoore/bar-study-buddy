"""My doctors (Eric 2026-12-22), for every Health Monitor copy built from this template: Greg's, Jacen's, the standard
copy, and Paulina's family Health Monitor (bar-study-buddy src/health/). The same list as Eric's own Health Monitor.
- Physicians › Care team: ➕ Add a new doctor, ✏️ Edit on the left of each one, with kind, phone, email, address and notes.
  Only the name is needed; the rest can wait. Kept per person and synced like the other lists (S.doctors).
- The doctors typed as text in My health card move over by themselves, once, phone number included. The health card
  shows the same doctors, so there is one place to change them.
- Doctor visits: the Doctor or clinic box offers these doctors to pick from.
There is no access code or emailed code here: these copies have no online doctors' page.
Run: python -I tools/patch_doctors.py src/template.html   (checked replacements; stops if any text is not found once)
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


if 'id="mdName"' in s:
    sys.exit("already patched")

# ---- the list ----
rep("'dx', 'allergies', 'hx', 'checkins'", "'dx', 'allergies', 'hx', 'doctors', 'checkins'", 2)

# ---- the page ----
rep("""      <p class="small muted">Your doctors come from <b>My health card</b>. Add or change them there.</p>
      <div id="hmTeam"></div>
""", """      <div id="hmTeam"></div>
      <button id="mdNew">➕ Add a new doctor</button> <span class="msg" id="mdMsg" role="status"></span>
      <div id="mdForm" class="stack hidden" role="group" aria-label="Doctor's details" style="border:2px solid var(--accent);border-radius:10px;padding:.8rem">
        <div class="row"><label style="flex:1;min-width:12rem">Doctor's name<br><input type="text" id="mdName" maxlength="80" placeholder="e.g. Dr. Smith" style="width:100%"></label><label style="flex:1;min-width:12rem">What kind of doctor?<br><input type="text" id="mdKind" maxlength="60" placeholder="e.g. Primary care" style="width:100%"></label></div>
        <div class="row"><label style="flex:1;min-width:12rem">Phone<br><input type="text" inputmode="tel" data-mic="off" id="mdPhone" maxlength="60" style="width:100%"></label><label style="flex:1;min-width:12rem">Email<br><input type="text" inputmode="email" autocapitalize="off" data-mic="off" id="mdEmail" maxlength="120" placeholder="You can add this later" style="width:100%"></label></div>
        <div><label>Address<br><input type="text" id="mdAddr" maxlength="240" style="width:100%"></label></div>
        <div><label>Notes about this doctor<br><textarea id="mdNote" rows="3" maxlength="2000" style="width:100%"></textarea></label></div>
        <div class="row"><button class="primary" id="mdSave">💾 Save</button><button id="mdCancel">Cancel</button></div>
      </div>
""")
rep("""      <label>My doctors (name and phone)<br><textarea id="hcDocs" rows="2"></textarea></label>
""", """      <div><b>My doctors</b><div id="hcDocs" class="small"></div><button class="link" id="hcDocsGo">✏️ Add or change my doctors</button></div>
""")
rep('<input type="text" id="apDoc" placeholder="Doctor or clinic"', '<datalist id="mdNames"></datalist><input type="text" id="apDoc" list="mdNames" placeholder="Doctor or clinic"')

# ---- the code ----
rep("""  const docs = String((S.profile.card || {}).docs || '').split(/\\n+/).map(s => s.trim()).filter(Boolean);
""", "")
rep("""  $('hmTeam').innerHTML = docs.length ? docs.map(d => `<div class="item"><span class="t">${esc(d)}</span></div>`).join('') : '<p class="muted">No doctors yet. Add them in Health Management › Emergency card.</p>';
""", "  renderDoctors();\n")
rep("function renderHealth(){ [", "function renderHealth(){ renderDoctors(); [")
rep(", ['hcDocs', 'docs']", "")
rep("docs: $('hcDocs').value.trim()", "docs: docsText()")
rep("""// Surgeries and the like are a list (S.hx, per person, synced).""", """// ---- 👩‍⚕️ My doctors (Eric 2026-12-22): S.doctors, per person, synced; name, kind, phone, email, address, notes ----
let mdEditId = '', mdWho = '';
const docsSorted = () => [...S.doctors].sort((a, b) => String(a.added || '').localeCompare(String(b.added || '')) || a.name.localeCompare(b.name));
// One line each, for the printed health card and for a device that still has the older version.
const docsText = () => docsSorted().map(d => [d.name, d.phone].filter(Boolean).join(' ')).join('\\n');
// Once: the doctors typed as text on the health card become entries. The id comes from the text, so two devices that
// both do this make the same entries, and the old time stamp lets any later change win. The profile's own time stamp is
// left alone: a device that was off for a week must not beat what was changed on another one since.
function docsMove(){ const p = S.profile, c = p.card || {}; let ch = false;
  if (!p.docsMoved) { const seen = new Set(S.doctors.map(d => d.id));
    String(c.docs || '').split(/\\n+/).map(x => x.trim()).filter(Boolean).forEach((line, i) => { const id = 'doc' + [...((p.id || '') + '|' + line)].reduce((h, ch2) => (h * 31 + ch2.codePointAt(0)) >>> 0, 7).toString(36);
      if (seen.has(id) || S.gone[id]) return; seen.add(id); const ph = (line.match(/\\+?\\(?\\d[\\d\\s().-]{5,}\\d(?:\\s*(?:x|ext\\.?)\\s*\\d+)?/i) || [''])[0];
      const name = line.replace(ph, '').replace(/[\\s,;:|·–-]+$/, '').replace(/^[\\s,;:|·–-]+/, '').trim() || line;
      if (S.doctors.some(d => d.name.toLowerCase() === name.toLowerCase())) return;
      S.doctors.push({id, at: '2000-01-01T00:00:00.000Z', added: '2000-01-01T00:00:' + String(i % 60).padStart(2, '0') + '.000Z', name, kind: '', phone: ph.trim(), email: '', addr: '', note: ''}); });
    p.docsMoved = true; ch = true; }
  const t = docsText(); if ((c.docs || '') !== t) { p.card = Object.assign({}, c, {docs: t}); ch = true; }
  if (ch) save(); }
function renderDoctors(){ if (!$('mdName')) return; docsMove(); if (mdWho !== WHO_ACTIVE) mdShut(); /* someone else is shown now */ const L = docsSorted(), tel = x => 'tel:' + x.replace(/(?:ext\\.?|x)/i, ',').replace(/[^\\d+,;#*]/g, '');
  $('hmTeam').innerHTML = L.length ? L.map(d => `<div class="item" style="align-items:flex-start"><button data-mdedit="${esc(d.id)}" aria-label="Edit ${esc(d.name)}">✏️ Edit</button><span class="t"><b>${esc(d.name)}</b>${d.kind ? ` <span class="small muted">· ${esc(d.kind)}</span>` : ''}${d.phone ? `<br>📞 <a href="${esc(tel(d.phone))}">${esc(d.phone)}</a>` : ''}${d.email ? `<br>✉ <a href="mailto:${esc(encodeURIComponent(d.email).replace('%40', '@'))}">${esc(d.email)}</a>` : ''}${d.addr ? `<br>📍 ${esc(d.addr)}` : ''}${d.note ? `<br>📝 ${esc(d.note).replace(/\\n/g, '<br>')}` : ''}</span>${xBtn(d.id)}</div>`).join('') : '<p class="muted">No doctors yet.</p>';
  wireDeletes($('hmTeam'), 'doctors');
  $('hmTeam').querySelectorAll('[data-mdedit]').forEach(b => b.onclick = () => mdOpen(b.dataset.mdedit));
  $('mdNames').innerHTML = L.map(d => `<option value="${esc(d.name)}"></option>`).join('');
  $('hcDocs').innerHTML = L.length ? L.map(d => esc([d.name, d.phone].filter(Boolean).join(' · '))).join('<br>') : '<span class="muted">No doctors yet.</span>'; }
function mdOpen(id){ const d = S.doctors.find(x => x.id === id) || {}; mdEditId = d.id || ''; mdWho = WHO_ACTIVE; [['mdName', 'name'], ['mdKind', 'kind'], ['mdPhone', 'phone'], ['mdEmail', 'email'], ['mdAddr', 'addr'], ['mdNote', 'note']].forEach(([i, k]) => { $(i).value = d[k] || ''; });
  $('mdForm').classList.remove('hidden'); $('mdNew').classList.add('hidden'); $('mdName').focus(); }
function mdShut(){ mdEditId = ''; mdWho = WHO_ACTIVE; $('mdForm').classList.add('hidden'); $('mdNew').classList.remove('hidden'); }
$('mdNew').onclick = () => mdOpen(''); $('mdCancel').onclick = mdShut;
$('mdSave').onclick = () => { const v = {name: $('mdName').value.trim(), kind: $('mdKind').value.trim(), phone: $('mdPhone').value.trim(), email: $('mdEmail').value.trim(), addr: $('mdAddr').value.trim(), note: $('mdNote').value.trim()};
  if (!v.name) { flashMsg('mdMsg', "Type the doctor's name first.", true); $('mdName').focus(); return; }
  if (v.email && !/^[^\\s@<>]+@[^\\s@<>]+\\.[^\\s@<>]+$/.test(v.email)) { flashMsg('mdMsg', "That email address doesn't look right.", true); $('mdEmail').focus(); return; }
  if (S.doctors.some(d => d.id !== mdEditId && d.name.toLowerCase() === v.name.toLowerCase())) { flashMsg('mdMsg', 'That doctor is already on your list. Tap ✏️ Edit next to the name.', true); return; }
  const old = mdEditId && S.doctors.find(d => d.id === mdEditId);
  if (old) Object.assign(touch(old), v); else S.doctors.push(touch(Object.assign({id: uid(), added: now()}, v)));
  mdShut(); save(); renderHealth(); flashMsg('mdMsg', '✔ Saved'); };
$('hcDocsGo').onclick = () => hmGo('doctors', 'team');
// Surgeries and the like are a list (S.hx, per person, synced).""")
# ---- the version and What's new ----
TITLE = "Your doctors, with phone, email, address and notes"
ITEMS = ["👩‍⚕️ Physicians › Care team: tap ➕ Add a new doctor. Only the name is needed. Phone, email, address and your own notes can be added any time with ✏️ Edit.",
         "The doctors you had typed in My health card are already there. The health card shows the same list.",
         "Doctor visits: the Doctor or clinic box now offers your doctors to pick from."]
m = re.search(r"const APP_VERSION = '(\d+)\.(\d+)\.\d+'", s)
if not m:
    sys.exit("version not found")
ver = f"{m[1]}.{int(m[2]) + 1}.0"
s = s[:m.start()] + f"const APP_VERSION = '{ver}'" + s[m.end():]
rep("const APP_NEWS = [\n", "const APP_NEWS = [\n  {v: %r, title: %r, items: [%s]},\n" % (ver, TITLE, ", ".join(repr(x) for x in ITEMS)))
print("version", ver)
open(path, "w", encoding="utf-8").write(s)
print("patched", path)

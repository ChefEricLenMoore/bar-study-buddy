"""Box 3 (Continue a course): a Module dropdown under the course, and "Next in <module>" with that module's unticked
topics, each with a tick box (Eric 2026-12-21: "actually moves to that specific course" and module, in every copy).

A module is a section heading in the course's topic list. The pick is kept per course in the course settings
(courseCfg 'cfg'.mods), so it syncs. Runs on Greg's/Jacen's/standard template and on Paulina's study app
(index.html and src/template.html). Safe to run again.
Usage: python3 -I tools/patch_course_module.py FILE [FILE ...]
"""
import sys

MARK = 'id="crsMod"'
NEWS = ("  {v: '1.10.2', title: 'Pick the course and module in one place', items: ["
        "'Study › 🎯 Continue a course: a Module list right under the course. Pick a module and Next shows only its topics, with a box to tick each one. Add modules and topics right there with + Module and + Topic.', "
        "'Next module ▶ moves you on to the following module in one tap. Each course remembers the module you were on.', "
        "'The course you pick there is the course for the study timer, the class time log, quiz results and course documents.']},\n")


def patch(path):
    s = open(path, encoding='utf-8').read()
    if MARK in s:
        print('already patched', path); return
    paulina = 'M.courseCfg' in s
    touch = 'mTouch(c); mSave();' if paulina else 'touch(c); save();'
    uid = 'mUid()' if paulina else 'uid()'
    redraw = 'crsRender();' if paulina else 'renderStudy();'

    def sub1(old, new):
        nonlocal s
        assert s.count(old) == 1, (path, old[:80], s.count(old))
        s = s.replace(old, new)

    # HTML: Module dropdown right under "Course I'm working on", and the Next list under the course info.
    sub1('''<div class="crs-top"><label>Course I'm working on<br><select id="crsPick" style="width:100%"></select></label><button id="crsAddCls">🎓 Add or change courses</button></div>''',
         '''<div class="crs-top"><label>Course I'm working on<br><select id="crsPick" style="width:100%"></select></label><button id="crsAddCls">🎓 Add or change courses</button></div>
      <label class="crs-mod-l">Module<br><select id="crsMod" style="width:100%" title="Pick the module (a heading in the course's topic list). Next shows its topics."></select></label>
      <button type="button" id="crsModNext" class="primary" title="Move on to the next module of this course">Next module ▶</button>''')
    # JS: draw the dropdown and the Next list each time box 3 draws.
    sub1("    $('crsInfo').innerHTML = `<b style=\"font-size:1.1rem\">${esc(c.name)}</b>${when}",
         "    $('crsInfo').innerHTML = `<b style=\"font-size:1.1rem\">${esc(c.name)}</b>${crsModLine(c)}${when}")
    sub1("function crsSet(id){",
         '''// ---- Module in box 3 (Eric 2026-12-21) ----
function crsUid(){ return ''' + uid + '''; }
function crsMods(c){ return (c && c.topics || []).filter(x => x.sect); }
function crsModOf(c){ const m = (crsCfg().mods || {})[c.id] || ''; return crsMods(c).some(x => x.id === m) ? m : ''; }
// The topics under one heading (or, with no heading picked, the whole course).
function crsModTopics(c, m){ const out = []; let inside = !m;
  for (const x of (c.topics || [])) { if (x.sect) { if (m) inside = x.id === m; continue; } if (inside) out.push(x); } return out; }
function crsModLine(c){ const m = crsModOf(c), h = crsMods(c).find(x => x.id === m), left = crsModTopics(c, m).filter(x => !x.done);
  const title = h ? 'Next in ' + h.text : 'Next in this course';
  const list = left.length ? '<ul class="crs-next">' + left.slice(0, 8).map(x => `<li><label><input type="checkbox" data-crsdone="${esc(x.id)}"> ${esc(x.text)}</label></li>`).join('') + '</ul>' + (left.length > 8 ? `<p class="small muted">…and ${left.length - 8} more</p>` : '')
    : `<p class="small muted">${crsModTopics(c, m).length ? 'Everything here is ticked ✅' : 'No topics here yet. Add them below.'}</p>`;
  const add = `<div class="crs-addrow"><input id="crsTopNew" placeholder="${h ? 'A topic for ' + esc(h.text) : 'A module or topic name'}" aria-label="New module or topic"><button type="button" id="crsTopAdd">+ Topic</button><button type="button" id="crsModAdd">+ Module</button></div>`;
  return `<div class="crs-nextbox"><b>${esc(title)}</b>${list}${add}</div>`; }
function crsModDraw(){ const sel = $('crsMod'); if (!sel) return; const c = crsCur(), mods = crsMods(c);
  sel.innerHTML = '<option value="">' + (mods.length ? '(whole course)' : '(no modules: add a heading in My classes)') + '</option>' + mods.map(x => `<option value="${esc(x.id)}">${esc(x.text)}</option>`).join('');
  sel.value = c ? crsModOf(c) : ''; sel.disabled = !c || !mods.length;
  const i = mods.findIndex(x => x.id === sel.value), nb = $('crsModNext');
  if (nb) { nb.disabled = !c || !mods.length || i === mods.length - 1; nb.textContent = i === mods.length - 1 && mods.length ? 'Last module ✅' : 'Next module ▶'; }
  document.querySelectorAll('[data-crsdone]').forEach(cb => cb.onchange = () => { const x = (c.topics || []).find(t => t.id === cb.dataset.crsdone); if (!x) return;
    x.done = cb.checked; x.doneAt = cb.checked ? now() : null; ''' + touch + ' ' + redraw + ''' });
  // + Topic goes at the end of the picked module (or the course); + Module adds a heading and moves to it.
  const inp = $('crsTopNew'); if (!inp || !c) return;
  const addIt = (sect) => { const v = inp.value.trim(); if (!v) return; c.topics = c.topics || []; const it = {id: crsUid(), text: v.slice(0, 200), done: false};
    if (sect) { it.sect = true; c.topics.push(it); const g = crsCfg(); g.mods = Object.assign({}, g.mods, {[c.id]: it.id}); crsSaveCfg(); }
    else { const m = crsModOf(c); let at = c.topics.length;
      if (m) { const i = c.topics.findIndex(x => x.id === m), j = c.topics.findIndex((x, k) => k > i && x.sect); at = j < 0 ? c.topics.length : j; }
      c.topics.splice(at, 0, it); }
    ''' + touch + ' ' + redraw + ''' setTimeout(() => { const n = $('crsTopNew'); if (n) n.focus(); }, 0); };
  $('crsTopAdd').onclick = () => addIt(false); $('crsModAdd').onclick = () => addIt(true);
  inp.onkeydown = e => { if (e.key === 'Enter') addIt(false); }; }
function crsSet(id){''')
    sub1("$('crsPick').onchange = () => {",
         "$('crsModNext').onclick = () => { const sel = $('crsMod'), o = [...sel.options].map(x => x.value).filter(Boolean), i = o.indexOf(sel.value); if (i < o.length - 1) { sel.value = o[i + 1]; sel.onchange(); } };\n$('crsMod').onchange = () => { const c = crsCur(); if (!c) return; const g = crsCfg(); g.mods = Object.assign({}, g.mods, {[c.id]: $('crsMod').value}); crsSaveCfg(); crsRender(); };\n$('crsPick').onchange = () => {")
    sub1("$('crsSetup').value = CRS.item;", "$('crsSetup').value = CRS.item; crsModDraw();")
    sub1("const lg = $('crsLinkGo'); if (lg) lg.onclick = () => crsOpenUrl(c.link); }", "const lg = $('crsLinkGo'); if (lg) lg.onclick = () => crsOpenUrl(c.link); crsModDraw(); }")
    # Style.
    css = '#crsCard .crs-mod-l{display:block;margin:.4rem 0}#crsCard .crs-nextbox{margin:.5rem 0;padding:.5rem .7rem;border:1px solid var(--line,#ccd);border-radius:8px}#crsCard .crs-next{list-style:none;margin:.3rem 0 0;padding:0}#crsCard .crs-next li{margin:.2rem 0}#crsCard .crs-addrow{display:flex;gap:.3rem;flex-wrap:wrap;margin-top:.4rem}#crsCard .crs-addrow input{flex:1;min-width:10rem}'
    if '#crsCard .crs-top' in s:
        i = s.index('#crsCard .crs-top'); s = s[:i] + css + s[i:]
    else:
        s = s.replace('</style>', css + '\n</style>', 1)
    # Greg's, Jacen's and standard copies: version 1.10.2 with a What's new entry (Paulina's: tools/study_courses/whats_new.py).
    if not paulina and "const APP_VERSION = '1.10.1'" in s:
        sub1("const APP_VERSION = '1.10.1'", "const APP_VERSION = '1.10.2'")
        sub1("const APP_NEWS = [\n", "const APP_NEWS = [\n" + NEWS)
    if paulina and "APP_VERSION = '1.12.0'" in s:   # Paulina's study app: 1.12.1
        sub1("APP_VERSION = '1.12.0'", "APP_VERSION = '1.12.1'")
        sub1("const APP_NEWS = [\n", "const APP_NEWS = [\n" + NEWS.replace("'1.10.2'", "'1.12.1'").replace('Study › 🎯 Continue a course', '🎯 Continue a course'))
    open(path, 'w', encoding='utf-8').write(s)
    print('patched', path)


for p in sys.argv[1:]:
    patch(p)

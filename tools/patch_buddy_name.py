"""One-time patch (Study Buddy 1.10.2, 2026-12-17): "Your Study Buddy's name", the same as Eric's own Study Buddy and
Greg's/Jacen's 1.7.3 (Eric: every copy lets the person customize their app's name). A drop-down next to the name at
the top, and Setup › 🏷 Your Study Buddy's name: pick a fun name ("Paulina's, Honeybunny Study Buddy"), add her own,
remove or show all. Saved in her profile, so it syncs. The code comes from Greg's repo (tools/patch_buddy_name.py,
cloned next to this one). Applied to src/template.html and index.html (then tools/make_demo.py)."""
import importlib.util, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('g', '/home/user/gregs-study-buddy/tools/patch_buddy_name.py'); g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
def rep(t, a, b):
    assert t.count(a) == 1, (a[:70], t.count(a)); return t.replace(a, b)
JS = (g.BUDDY_JS.replace('touch(p); save();', 'p.at = now(); save();').replace('flashMsg(', 'buddyFlash(')
      + "function buddyFlash(id, t, bad){ const e = $(id); e.textContent = t; e.style.color = bad ? 'var(--bad)' : ''; clearTimeout(e._t); e._t = setTimeout(() => { e.textContent = ''; }, 4000); }\n"
      + "const BUDDY_ME = () => S.profile, BUDDY_DEFAULT = 'Paulina';\n")
for name in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, name); t = open(p, encoding='utf-8').read()
    t = rep(t, ".brand{display:flex;", g.BUDDY_CSS + ".sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}.brand{display:flex;")
    t = rep(t, '<h1 id="appTitle">Paulina\'s Study Buddy</h1>', '<div class="title-row"><h1 id="appTitle">Paulina\'s Study Buddy</h1>' + g.BUDDY_SELECT + '</div>')
    t = rep(t, '''      <span class="msg" id="setMsg"></span>
    </div>
''', '''      <span class="msg" id="setMsg"></span>
    </div>
''' + g.BUDDY_CARD)
    t = rep(t, """function header(){ const n = S.profile.name || 'Paulina'; $('appTitle').textContent = n + "'s Study Buddy"; document.title = n + "'s Study Buddy";""",
               JS + """function header(){ const n = S.profile.name || 'Paulina'; $('appTitle').textContent = buddyTitle(n); document.title = buddyTitle(n);""")
    t = rep(t, "$('setEssays').value = p.weeklyEssays; setEasy(!!p.easy);", "$('setEssays').value = p.weeklyEssays; setEasy(!!p.easy); buddyInit();")
    t = rep(t, "    save(); header(); $('setMsg').textContent = '✔ Saved';", "    save(); header(); buddyFill(); $('setMsg').textContent = '✔ Saved';")
    t = rep(t, "const APP_VERSION = '1.10.1'", "const APP_VERSION = '1.10.2'")
    open(p, 'w', encoding='utf-8', newline='').write(t); print('patched', name)

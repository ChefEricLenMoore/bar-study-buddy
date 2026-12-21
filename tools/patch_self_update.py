"""⟳ Updates by itself, 🛟 safety copy before every update, ↩ Go back to the last version (Eric 2026-12-21, every copy).

Puts tools/self_update/selfupdate.js (the same engine in every app) and a glue file into a page, just before </body>,
between SELF-UPDATE markers, and ties it to the About This App menu (tools/patch_about_menu.py made it):
  - after every check for a newer version, suAfterCheck() switches to it by itself at a safe moment;
  - ⬆ Upgrade App in a downloaded copy (the starter file) gets the new version instead of pointing to the web address;
  - on an older version a device went back to, ⬆ Upgrade App goes to the newest.
The build script adds the <head> part (tools/self_update/su_build.py head_snippet), the old-version archive and the
starter file. Re-runnable: running it again replaces what is between the markers and leaves the hooks as they are.

Usage:
  python3 -I tools/patch_self_update.py src/template.html                                   (Greg's, Jacen's, standard)
  python3 -I tools/patch_self_update.py PAGE.html --glue other_glue.js --prefix sb_          (another app: its glue and key prefix)
  add --no-about for a page without the About This App menu (its glue checks for updates itself)
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
if not args:
    sys.exit(__doc__)
page = args[0]
glue = os.path.join(HERE, 'self_update', 'glue_gsb.js')
if '--glue' in args:
    glue = args[args.index('--glue') + 1]
prefix = args[args.index('--prefix') + 1] if '--prefix' in args else 'gsb_'   # where this app's saved keys start
NO_ABOUT = '--no-about' in args   # a page without the About This App menu (its glue checks for updates itself)
import importlib.util
_spec = importlib.util.spec_from_file_location('su_build', os.path.join(HERE, 'self_update', 'su_build.py'))
su = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(su)

BEGIN, END = '<!-- SELF-UPDATE:BEGIN (tools/patch_self_update.py) -->', '<!-- SELF-UPDATE:END -->'
lib = open(os.path.join(HERE, 'self_update', 'selfupdate.js'), encoding='utf-8').read()
g = open(glue, encoding='utf-8').read()
for name, code in (('selfupdate.js', lib), ('glue', g)):
    assert '</script' not in code.lower() and '<!--' not in code, name + ' must not contain a closing script tag or <!--'
    assert '/*__' not in code, name + ' must not contain a build placeholder'
block = BEGIN + '\n<script>\n' + lib.rstrip() + '\n</script>\n<script>\n' + g.rstrip() + '\n</script>\n' + END

s = open(page, encoding='utf-8').read()   # read first, write only at the end (a failed patch never empties the file)
if BEGIN in s:
    a, b = s.index(BEGIN), s.index(END) + len(END)
    s = s[:a] + block + s[b:]
else:
    k = s.rindex('</body>')   # the page's own (a page may also hold '</body>' inside a string, earlier on)
    assert s[k:].strip().lower() in ('</body>\n</html>', '</body></html>', '</body>'), 'the last </body> is not at the end of the page'
    s = s[:k] + block + '\n' + s[k:]


def hook(old, new, marker):
    global s
    if marker in s:
        return
    assert s.count(old) == 1, 'hook point not found once: ' + old[:70]
    s = s.replace(old, new)


# 0. <head>: a device that went back to an older version opens that one (right after <meta charset>)
HB, HE = '<!-- SU-HEAD:BEGIN -->', '<!-- SU-HEAD:END -->'
head = HB + '\n' + su.head_snippet(prefix) + '\n' + HE
if HB in s:
    s = s[:s.index(HB)] + head + s[s.index(HE) + len(HE):]
else:
    assert '<meta charset="utf-8">' in s
    s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + head, 1)
if not NO_ABOUT:
    # 1. after every check: switch by itself when a newer version is out
    hook(".then(() => { clearTimeout(t); AB.busy = false; abDraw(); }); }",
         ".then(() => { clearTimeout(t); AB.busy = false; abDraw(); if (typeof suAfterCheck === 'function') suAfterCheck(); }); }",
         "suAfterCheck === 'function') suAfterCheck()")
    # 2. Upgrade App: on an older version this device went back to, go to the newest; in the starter file, get the new version
    hook("function abUpgrade(){ if (!abNewer() || AB.upgrading) return;",
         "function abUpgrade(){ if (window.SB_PINNED && typeof suNewest === 'function') return suNewest(); if (!abNewer() || AB.upgrading) return;\n"
         "  if (!HOSTED && window.SB_LOADER && typeof suGo === 'function') { AB.upgrading = true; $('abUpgrade').disabled = true; $('abMsg').textContent = 'Getting version ' + AB.latest + '… the app opens again in a moment. Your things stay.'; return suGo(AB.latest); }",
         "window.SB_PINNED && typeof suNewest")
# 3. the older Setup › Check for updates button: same in the starter file
OLD_UPD = "else $('updMsg').innerHTML = `Version ${esc(d.version)} is ready. Open <a href=\"${esc(HOME_URL)}\" target=\"_blank\" rel=\"noopener\">the online Study Buddy</a> to use it.`; })"
if OLD_UPD in s:
    hook(OLD_UPD, "else if (window.SB_LOADER && typeof suGo === 'function') { $('updMsg').textContent = 'Version ' + d.version + ' found. Updating…'; suGo(String(d.version)); }\n      " + OLD_UPD,
         "window.SB_LOADER && typeof suGo === 'function') { $('updMsg')")
# 4. look of the two new buttons in the About menu
CSS = '#suBox{display:flex;flex-direction:column;gap:.35rem}#suBox button{font-size:.9rem;text-align:left}/* SU-CSS */'
if '/* SU-CSS */' not in s:
    assert s.count('</style>') >= 1
    s = s.replace('</style>', CSS + '\n</style>', 1)

open(page, 'w', encoding='utf-8').write(s)
print('self-update put in', page)

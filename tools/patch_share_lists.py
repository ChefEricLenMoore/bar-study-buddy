"""📨 Shared to-do lists, 🛒 shopping by store, 📅 list dates, ✅ To-dos on the top bar, 📄 upload a Claude list (Eric 2026-12-21).

Puts tools/share_lists/sharelists.js (the shared-lists engine, the same file in every app) and a glue file into a
Study Buddy page, just before </body>, between SHARE-LISTS markers. Re-runnable: running it again replaces what is
between the markers with the current files, so every copy and every fresh install gets the same code.

Usage:
  python3 -I tools/patch_share_lists.py src/template.html                          (Greg's, Jacen's, standard copy)
  python3 -I tools/patch_share_lists.py ../bar-study-buddy/src/health/template.html (Paulina's Health Monitor)
  python3 -I tools/patch_share_lists.py PAGE.html --glue other_glue.js              (another app's own glue)
  python3 -I tools/patch_share_lists.py PAGE.html --stores "WinCo,Walmart"          (starting stores for that copy)
"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
if not args:
    sys.exit(__doc__)
page = args[0]
glue = os.path.join(HERE, 'share_lists', 'glue_gsb.js')
stores = None
if '--glue' in args:
    glue = args[args.index('--glue') + 1]
if '--stores' in args:
    stores = [s.strip() for s in args[args.index('--stores') + 1].split(',') if s.strip()]

BEGIN, END = '<!-- SHARE-LISTS:BEGIN (tools/patch_share_lists.py) -->', '<!-- SHARE-LISTS:END -->'
lib = open(os.path.join(HERE, 'share_lists', 'sharelists.js'), encoding='utf-8').read()
g = open(glue, encoding='utf-8').read()
for name, code in (('sharelists.js', lib), ('glue', g)):
    assert '</script' not in code.lower(), name + ' must not contain a closing script tag'
    assert '/*__' not in code, name + ' must not contain a build placeholder'
import json
pre = ('const SHARE_STORES = %s;\n' % json.dumps(stores, ensure_ascii=False)) if stores is not None else ''
block = BEGIN + '\n<script>\n' + lib.rstrip() + '\n</script>\n<script>\n' + pre + g.rstrip() + '\n</script>\n' + END

s = open(page, encoding='utf-8').read()
if BEGIN in s:
    a, b = s.index(BEGIN), s.index(END) + len(END)
    s = s[:a] + block + s[b:]
    how = 'updated'
else:
    i = s.rfind('</body>')   # the page's own closing tag is the last one (a script may hold one in a string)
    if i < 0:
        sys.exit('no </body> in %s' % page)
    s = s[:i] + block + '\n' + s[i:]
    how = 'added'
open(page, 'w', encoding='utf-8').write(s)
print(how, 'shared lists in', page, '(%d KB)' % (len(block) // 1024))

"""One-time patch (1.9.4, Eric 2026-12-17): the terms screens had a "Draft wording ... checked by a lawyer" note.
Eric: the screen must never send anyone to look for an attorney. The note is removed; the terms themselves and
their version stay the same, so nobody is asked to agree again. Applied to src/template.html and index.html
(demo/index.html is rebuilt by tools/make_demo.py)."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOTE = re.compile(r'[ \t]*<p class="draft small"><b>Draft wording\.</b>[^<]*</p>\n?')
for name in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, name)
    t = open(p, encoding='utf-8').read()
    t, n = NOTE.subn('', t)
    assert n == 2, (name, n)
    open(p, 'w', encoding='utf-8', newline='').write(t)
    print('patched', name, n)

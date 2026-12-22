"""✕ and the words on the essay box (Eric 2026-12-21, tested on his laptop; every web copy).

- The essay box gets an ✕ at the top right that stays in view (it does what Close does; Close was below the edge).
- The essay's first screen shows the words of the essay itself, also those read back from Word (word.js fills #wfWords).
Usage: python3 -I tools/patch_essay_box.py FILE [FILE ...]     (safe to run again)
"""
import re, sys

def once(s, a, b, path):
    assert s.count(a) == 1, (path, s.count(a), a[:80])
    return s.replace(a, b)

def patch(path):
    s = open(path, encoding='utf-8').read()
    if 'id="esX"' not in s:
        s = once(s, '<div class="small muted" id="esCls"></div>', '<button type="button" class="es-x" id="esX" aria-label="Close" title="Close">✕</button>\n    <div class="small muted" id="esCls"></div>', path)
        s = once(s, '#esModal.es-wide .card{max-width:1100px}', '#esModal.es-wide .card{max-width:1100px}\n#esModal .es-x{position:sticky;top:0;display:block;z-index:3;width:44px;height:44px;margin:0 0 -44px auto;padding:.2rem .6rem}\n#esModal #esCls,#esModal #esH{padding-right:56px}\n#esBody>button{margin-right:.5rem}', path)
        m = re.search(r"\$\('esClose'\)\.onclick = [^\n]*\n", s); assert m, path
        s = s[:m.end()] + "$('esX').onclick = () => $('esClose').click();\n" + s[m.end():]
    if 'id="wfWords"' not in s:
        a = "esShow(e.title || 'Writing', `<div id=\"wfBar\" style=\"display:flex;flex-direction:column;gap:.4rem\"></div>"
        s = once(s, a, a + '<details open id="wfWords" class="hidden"><summary class="small" style="font-weight:700"></summary><div style="white-space:pre-wrap;max-height:30vh;overflow:auto"></div></details>', path)
    open(path, 'w', encoding='utf-8').write(s); print('patched', path)

if __name__ == '__main__':
    for p in sys.argv[1:]: patch(p)

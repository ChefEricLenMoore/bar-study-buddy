"""🎚 Volume mixer (Eric 2026-12-22, every copy): the sliders of the Windows volume mixer, right of Speech and alerts.

Puts tools/volume/volume.js, web.js and volume.css into a page that already has Speech and alerts (patch_speech.py) and the
Study Buddy Helper (patch_opener.py; its setup file brings the part that moves the sliders, tools/volume/sound.cs).
Run it again after a change to tools/volume/: it puts the current files in. Run patch_opener.py too when sound.cs changed.
Usage: python3 -I tools/patch_volume.py FILE [FILE ...]
"""
import os, re, sys
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'volume')
def rd(n): return open(os.path.join(HERE, n), encoding='utf-8').read()
JS, CSS = rd('volume.js') + rd('web.js'), rd('volume.css')
FIRST, END = JS.split('\n', 1)[0] + '\n', '// ===== end of 🎚 volume mixer, web copies =====\n'
CSS_A, CSS_B = '/* 🎚 volume:begin */\n', '/* 🎚 volume:end */\n'
EAR_END = '// ===== end of 🎤 play a station by voice =====\n'
BTN = re.compile(r'( *)<button type="button" id="spOpen".*?</button>\n')
BOX = ('<div class="vm" id="vm" hidden><button type="button" id="vmBtn" class="sp-open" aria-expanded="false" aria-controls="vmDrop" aria-label="Volume mixer" title="Volume mixer: the sound of each program on this computer">🎚<span class="hdr-tx"> Volume mixer</span> ▾</button>'
       '<div class="vm-drop" id="vmDrop" role="group" aria-label="Volume mixer" hidden><div class="vm-head"><strong>🎚 Volume mixer</strong><span class="muted small">Linked to Windows</span></div>'
       '<p class="vm-msg muted" id="vmMsg" role="status">Loading…</p><div id="vmSet" hidden></div><div id="vmRows"></div></div></div>\n')
TITLE = 'The Windows volume mixer, in your Study Buddy'
NEWS = ("  {v: '%s', title: '" + TITLE + "', items: ["
        "'🎚 Volume mixer, beside Speech and alerts: the sound of each program on this computer, with the same sliders as Windows. Move one here and it moves there.', "
        "'By voice: with the 🎤 of Speech and alerts on, say “lower Chrome”, “raise Chrome” or “mute Chrome”, with the name of any program in the list.', "
        "'For Windows computers. It needs one small setup per computer, shown one step at a time.']},\n")

def patch(path):
    s = open(path, encoding='utf-8').read()
    def one(a): assert s.count(a) == 1, (path, s.count(a), a[:90])
    if FIRST in s:
        a, b = s.index(FIRST), s.index(END) + len(END); s = s[:a] + JS + s[b:]
        a, b = s.index(CSS_A), s.index(CSS_B); s = s[:a] + CSS_A + CSS + s[b:]
        s = re.sub(r'<div class="vm" id="vm" hidden>.*\n', lambda m: BOX, s, count=1)
    else:
        one(EAR_END); s = s.replace(EAR_END, EAR_END + JS)
        k = s.index('</style>'); s = s[:k] + ('' if s[k - 1] == '\n' else '\n') + CSS_A + CSS + CSS_B + s[k:]
        assert len(BTN.findall(s)) == 1, path; s = BTN.sub(lambda m: m[0] + m[1] + BOX, s)
    if TITLE not in s:
        m = re.search(r"const APP_VERSION = '(\d+)\.(\d+)\.\d+'", s); v = '%s.%d.0' % (m[1], int(m[2]) + 1)
        s = s[:m.start()] + "const APP_VERSION = '%s'" % v + s[m.end():]; one('const APP_NEWS = [\n'); s = s.replace('const APP_NEWS = [\n', 'const APP_NEWS = [\n' + NEWS % v); print('version', v)
    open(path, 'w', encoding='utf-8').write(s); print('patched', path)

if __name__ == '__main__':
    for p in sys.argv[1:]: patch(p)

"""📻 Radio volume times (Eric 2026-12-23, every web copy): a list in Setup of hours of the day, each with its own volume.

The list itself is in tools/speech/speech.js (tools/patch_speech.py puts it in). This adds its own box in Setup, right after
Speech and alerts, and tells SP.start where it is. Works on Greg's/Jacen's/standard template, on Paulina's Health Monitor
template and on Paulina's study page (src/template.html and index.html). A file that already has the box is left alone.
Usage: python3 -I tools/patch_radio_times.py FILE [FILE ...]
"""
import sys

HEAD = '<h2>📻 Radio volume times</h2>\n'

def patch(path):
    s = open(path, encoding='utf-8').read()
    if 'id="radioTimes"' in s: print('already there', path); return
    def rep(a, b):
        nonlocal s
        assert s.count(a) == 1, (path, s.count(a), a[:90]); s = s.replace(a, b)
    if 'id="sbSpeechCard"' in s:
        rep('  <div class="card stack" id="crsCfgCard"', '  <div class="card stack" id="radioTimes" style="margin-bottom:1rem">\n    ' + HEAD + '  </div>\n  <div class="card stack" id="crsCfgCard"')
        rep("box: document.getElementById('sbSpeechCard'),", "box: document.getElementById('sbSpeechCard'), volBox: document.getElementById('radioTimes'),")
    else:
        b = '    <button data-part="speech"><span>🔊</span>Speech and alerts</button>\n'
        rep(b, b + '    <button data-part="radio"><span>📻</span>Radio volume times</button>\n')
        rep('    <div class="card stack" data-part="help">\n', '    <div class="card stack" data-part="radio" id="radioTimes">\n      ' + HEAD + '    </div>\n    <div class="card stack" data-part="help">\n')
        rep("""box: document.querySelector('#tab-setup .card[data-part="speech"]'),""", """box: document.querySelector('#tab-setup .card[data-part="speech"]'), volBox: document.getElementById('radioTimes'),""")
    open(path, 'w', encoding='utf-8').write(s); print('patched', path)

if __name__ == '__main__':
    for f in sys.argv[1:]: patch(f)

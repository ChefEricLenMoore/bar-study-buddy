"""▶ Essays open by themselves in the person's writing program, on Windows (Eric 2026-12-21; every web copy, also installed).

Puts the current tools/word_files/word.js and the Study Buddy Helper (opener.cmd, with tools/volume/sound.cs in it) into a page that already has the shared
writing part (patch_word_files.py). Run it again after every change to those three files.
Usage: python3 -I tools/patch_opener.py FILE [FILE ...]
"""
import json, os, sys
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'word_files')
def rd(n): return open(os.path.join(HERE, n), encoding='utf-8').read()
END = '// ===== end of the shared writing part =====\n'
OLD_END = "WF.save(e); wfShowRead(e, state, long); }\n"   # the last line before 1.13.0, without the end line
NEWS = ("  {v: '%s', title: 'Your essay opens by itself in Word', items: ["
        "'▶ On a Windows computer, 📄 Open in Word (or LibreOffice, or your own program) now opens your essay by itself.', "
        "'It needs one small setup per computer: open an essay and press 📄 Open in Word. It shows you one step at a time.', "
        "'Phones, tablets and Google Docs work as before: write there, then tap 📥 Bring my file back.']},\n")

def opener():   # with the volume mixer part (tools/volume/sound.cs) in it
    s, cs = rd('opener.cmd'), rd('../volume/sound.cs').rstrip('\n')
    assert s.count('/*__SOUND__*/') == 1 and "\n'@" not in cs and cs.isascii(); return s.replace('/*__SOUND__*/', cs)

def patch(path):
    s = open(path, encoding='utf-8').read(); w = rd('word.js'); first = w.split('\n', 1)[0] + '\n'
    assert s.count(first) == 1 and w.endswith(END), path
    a = s.index(first); mark = END if END in s else OLD_END; b = s.index(mark, a) + len(mark)
    code = json.dumps(opener(), ensure_ascii=True).replace('</', '<\\/')
    assert w.count("/*__OPENER__*/''") == 1
    s = s[:a] + w.replace("/*__OPENER__*/''", code) + s[b:]
    v, was = ('1.15.0', '1.14.0') if 'const FOLDER_OK' in s else ('1.13.0', '1.12.0')
    if "APP_VERSION = '%s'" % was in s:
        s = s.replace("APP_VERSION = '%s'" % was, "APP_VERSION = '%s'" % v, 1); assert s.count("const APP_NEWS = [\n") == 1
        s = s.replace("const APP_NEWS = [\n", "const APP_NEWS = [\n" + NEWS % v)
    open(path, 'w', encoding='utf-8').write(s); print('patched', path)

if __name__ == '__main__':
    for p in sys.argv[1:]: patch(p)

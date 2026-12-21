"""Makes tools/study_courses/courses.js and style.css from Greg's tools/patch_courses.py (gregs-study-buddy), so
Paulina's study app gets exactly the same courses code. Her synced lists live in M (sb_mine), her to-dos in her Health
Monitor, and her app has no study timer, so a small block of "where things live" functions replaces Greg's.
Usage: python3 -I tools/study_courses/make_from_greg.py PATH/TO/gregs-study-buddy/tools/patch_courses.py
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
g = open(sys.argv[1], encoding='utf-8').read()
JS = re.search(r'JS = r"""(.*?)"""\ns = sub1', g, re.S).group(1)
CSS = re.search(r'CSS = """(.*?)"""', g, re.S).group(1)
hooks = re.search(r'/\*CRS_HOOKS\*/.*?/\*CRS_HOOKS_END\*/\n', JS, re.S).group(0)
PH = open(os.path.join(HERE, 'hooks.js'), encoding='utf-8').read()
J = JS.replace(hooks, PH)
for k in ['classes', 'sessions', 'quizzes', 'grades', 'courseDocs', 'courseCfg', 'dues']:
    J = re.sub(r'(?<![\w.])S\.' + k + r'\b', 'M.' + k, J)
NB = r'(?<![\w.$])'   # a whole name, never a method like classList.remove
for a, b in [('touch\\(', 'mTouch('), ('save\\(\\)', 'mSave()'), ('uid\\(\\)', 'mUid()'), ("remove\\('", "mRemove('"), ('toast\\(', 'mToast('),
             ('timerGet\\(', 'crsTGet('), ('timerStop\\(', 'crsTStop('), ('timerStart\\(', 'crsTStart('), ('timerOn\\(\\)', '!!crsTGet()'),
             ('renderStudy\\(\\)', 'crsRender()'), ('dueClass\\(', 'crsDueClass('), ('dueText\\(', 'crsDueText('), ('fmtMin\\(', 'crsFmtMin('), ('HOUR12\\(\\)', 'crsH12()')]:
    J = re.sub(NB + a, b, J)
J = J.replace("$('timerClock').textContent", 'crsTTxt()')
J = J.replace('✅ All my to-dos', '✅ My to-dos')   # her Today card's name
J = J.replace("$('crsLockGo').onclick = () => crsGo();\n", '')
J = re.sub(r"function crsLock\(\)\{.*?\n  \$\('crsLockNote'\)\.classList\.toggle\('hidden', !c\); \}\n", 'function crsLock(){}\n', J, flags=re.S)
old_def = re.search(r"const COURSE_DEFAULTS = .*?;\n", J).group(0)
J = J.replace(old_def, "const COURSE_DEFAULTS = {program: 'California Bar Exam', timers: ['online study', 'offline study'], tools: [{name: 'Word (new document)', url: 'https://www.office.com/launch/word'}, {name: 'The State Bar of California', url: 'https://www.calbar.ca.gov/'}]};\n")
left = set(re.findall(r'(?<![\w.])S\.\w+', J)) | set(re.findall(r'(?<![\w.])(go|projShow|allTodos|renderStudy|timer[A-Z]\w*)\(', J)) | ({'crsLockNote'} if 'crsLockNote' in J else set())
assert not left, left
open(os.path.join(HERE, 'courses.js'), 'w', encoding='utf-8').write(J.lstrip('\n'))
open(os.path.join(HERE, 'style.css'), 'w', encoding='utf-8').write(CSS)
print('wrote courses.js and style.css')

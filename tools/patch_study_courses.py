"""Courses, one time all the way through (Eric's Offline Notes 27-34, 2026-12-21): the same as Greg's/Jacen's
(gregs-study-buddy tools/patch_courses.py), for Paulina's study app.

- 🎯 Continue a course at the top of 🎓 My classes: the ONE place the course is picked. The class time log, quiz
  results, and cheat sheets and course documents follow it. Each class gets start and end dates and meters.
- Two renamable start/stop buttons (online study / offline study) that never overlap, with a class time log;
  finished time also counts in her Progress minutes.
- Course setup drop-down (same list as everyone's): name and dates, lecture, assignment, documents, quiz prep,
  flashcards, course link, course to-dos (a list in her Health Monitor to-do lists, so it shows in ✅ My to-dos),
  syllabus, exam dates, office hours, grades, group project notes; each hideable.
- Top bar: a 🏫 program menu (California Bar Exam, editable) with Courses and Tools fly-outs.
- Setup: 🎓 Program and courses.
The code is tools/study_courses/ (made from Greg's patch_courses.py: S lists -> her synced sb_mine lists).
Re-runnable. Usage: python3 -I tools/patch_study_courses.py src/template.html   (and index.html; then tools/make_demo.py)
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
rd = lambda n: open(os.path.join(HERE, 'study_courses', n), encoding='utf-8').read()
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
if 'id="crsCard"' in s:
    print('already patched'); sys.exit(0)
def sub1(old, new):
    global s
    n = s.count(old)
    if n != 1: sys.exit(f'expected one match for {old[:70]!r}, found {n}')
    s = s.replace(old, new)

sub1('</style>\n</head>', rd('style.css') + '</style>\n</head>')
sub1("M_LISTS = ['classes', 'cards', 'lectures', 'essays'];", "M_LISTS = ['classes', 'cards', 'lectures', 'essays', 'sessions', 'quizzes', 'grades', 'courseDocs', 'courseCfg', 'dues'];")
sub1('''<section class="tab" id="tab-classes" role="tabpanel" hidden>
  <div class="stack" style="max-width:760px;margin:0 auto">
''', '''<section class="tab" id="tab-classes" role="tabpanel" hidden>
  <div class="stack" style="max-width:760px;margin:0 auto">
    <div class="card stack" id="crsCard">
      <h2>🎯 Continue a course</h2>
      <p class="small muted">Pick the class or subject you are working on. The class time log, quiz results and cheat sheets all follow this one course. Each one is entered only once, in the list below.</p>
      <div class="crs-top"><label>Course I'm working on<br><select id="crsPick" style="width:100%"></select></label><button id="crsAddCls">🎓 Add or change courses</button></div>
      <div id="crsInfo" class="stack"></div>
      <div class="crs-timers" id="crsTimers"></div>
      <label>Course setup<br><select id="crsSetup" style="width:100%"></select></label>
      <div id="crsPanel" class="crs-panel stack"></div>
      <div class="crs-sec" id="crsLogSec"><h3>⏱ Class time log</h3><div id="crsLog"></div></div>
      <div class="crs-sec" id="crsQuizSec"><h3>🎯 Quiz results</h3><div id="crsQuiz"></div></div>
      <div class="crs-sec" id="crsDocSec"><h3>📄 Cheat sheets and course documents</h3><div id="crsDocs"></div></div>
    </div>
''')
sub1('''<section class="tab" id="tab-setup" role="tabpanel" hidden>
  <div class="grid two">
''', '''<section class="tab" id="tab-setup" role="tabpanel" hidden>
  <div class="card stack" id="crsCfgCard" style="margin-bottom:1rem">
    <h2>🎓 Program and courses</h2>
    <p class="small muted">Your program, its tools, the names on your start and stop buttons, and which course setup items you see. Saved for you and shared with your synced devices.</p>
    <div id="crsCfgBox" class="stack"></div>
  </div>
  <div class="grid two">
''')
sub1("function showTab(t){ current = t;", "function showTab(t){ current = t; if (t === 'setup' || t === 'classes') setTimeout(() => { try { if (t === 'setup') crsCfgDraw(); else crsRender(); } catch(e) { console.warn('courses', e); } }, 0);")
sub1("function mineRender(){ const box = $('classList'); if (!box) return;", "function mineRender(){ const box = $('classList'); if (!box) return; try { crsRender(); } catch(e) { console.warn('courses', e); }")
sub1('const TB_PLACES = [["today", "🏠 Today", "today", ""], ', 'const TB_PLACES = [["today", "🏠 Today", "today", ""], ["course", "🎯 Continue a course", "classes", ""], ')
sub1("""  else if (k === 'course') { showTab('classes'); setTimeout(() => { const d = document.querySelector('[data-clsbox="' + CSS.escape(id) + '"]'); if (d) d.scrollIntoView({block: 'start'}); }, 80); }""",
     "  else if (k === 'course') { crsSet(id); crsGo(); crsRender(); }")
sub1("  nav.classList.toggle('tb-wrap', o.own.length > 0 || o.order.length > 6); }",
     "  nav.classList.toggle('tb-wrap', o.own.length > 0 || o.order.length > 6); if (typeof progDraw === 'function') progDraw(); }")
sub1("// ===================== 🧭 MY TOP BAR (Eric 2026-12-17, every copy) =====================",
     "\n" + rd('courses.js') + "// ===================== 🧭 MY TOP BAR (Eric 2026-12-17, every copy) =====================")
open(p, 'w', encoding='utf-8').write(s)
print('patched', p)

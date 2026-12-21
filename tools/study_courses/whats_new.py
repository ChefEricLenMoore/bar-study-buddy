"""Adds the courses items to the study app's 1.12.0 What's new (one push for everything). Re-runnable.
Usage: python3 -I tools/study_courses/whats_new.py src/template.html   (and index.html)"""
import sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
if '🎯 Continue a course at the top' in s:
    print('already there'); sys.exit(0)
ITEMS = ["🎓 My classes › 🎯 Continue a course at the top: pick the class or subject you are working on. The class time log, quiz results and cheat sheets follow that one course.",
         "Each course is entered once, with a start and an end date, and meters for topics done and the course dates.",
         "Two start and stop buttons with your own names (Start online study, Start offline study) and a class time log. Starting one stops the other, and the time counts in Progress.",
         "Course setup: lecture recording, assignments, instructions and documents, quiz prep, flashcards, the course link, the course's own to-do list (it shows in ✅ My to-dos), syllabus, exam dates, office hours, grades and group project notes.",
         "The top bar starts with your program (California Bar Exam; change it in Setup › 🎓 Program and courses) with your courses and tools."]
i = s.index("  {v: '1.12.0', title:"); j = s.index("]},", i)
s = s[:j] + ''.join(", '" + t.replace("\\", "\\\\").replace("'", "\\'") + "'" for t in ITEMS) + s[j:]
open(p, 'w', encoding='utf-8').write(s); print('added to 1.12.0')

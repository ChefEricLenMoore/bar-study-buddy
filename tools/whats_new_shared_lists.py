"""Adds the shared-lists notes to the newest What's new entry (Eric 2026-12-21: one push, one version, so they join
the version being built). Re-runnable: does nothing if they are already there.
Usage: python3 -I tools/whats_new_shared_lists.py src/template.html [--short]   (--short: the study page of Paulina's copy)"""
import re, sys
p = sys.argv[1]; s = open(p, encoding='utf-8', newline='').read()
ITEMS = ["📨 Shared lists: link once with someone you trust (one shows a 6-number code, the other types it). Then send them a list, like today's shopping list. It arrives on their Study Buddy, and says \"Incoming to-do list\" out loud if they turn on Setup › Speech and alerts › Say when someone sends me a list.",
         "👪 Create your own group in Setup › My group and trusted people: add family or friends with ➕ Add someone, and one list goes to everyone in the group. Each person picks the name others see.",
         "You both can change a shared list: tick things off (they get a line through), add, change or delete. Each list has its own chat for talking about it.",
         "🛒 Any list can be a shopping list: give each thing a store and the list sorts itself by store. Set your stores in 🛒 My stores.",
         "✅ To-dos on the top bar: your main list, your shared lists and every list, one tap away.",
         "📅 Every list has a Started date and a Due date you can pick.",
         "📄 + Add from Claude can now upload a file Claude made (Word or text) as well as paste. Each line becomes a to-do. Free, no AI."]
if '--short' in sys.argv:
    ITEMS = ITEMS[:3] + [ITEMS[4], "In your Health Monitor: any list can be a shopping list sorted by store, every list has a Started and a Due date, and + Add from Claude can upload a text file."]
if all(t.replace("'", "\\'") in s for t in ITEMS):
    print('already there'); sys.exit(0)
# take out an older wording of these notes first, so a re-run brings them up to date
STARTS = ('📨 Shared lists: link once', '👪 Create your own group', 'You both can change a shared list', '🛒 Any list can be a shopping list',
          '✅ To-dos on the top bar', '📅 Every list has a Started', '📄 + Add from Claude can now upload', 'In your Health Monitor: any list can be')
for st in STARTS:
    s = re.sub(r", '" + re.escape(st) + r"(?:[^'\\]|\\.)*'", '', s)
i = s.index('const APP_NEWS = [')
m = re.compile(r"\n  \{v: '[^']+', title: [^\n]*?(\]\},?)\n").search(s, i)
assert m, 'no What\'s new entry found'
j = m.start(1)
js = lambda t: "'" + t.replace('\\', '\\\\').replace("'", "\\'") + "'"
s = s[:j] + ', ' + ', '.join(js(t) for t in ITEMS) + s[j:]
open(p, 'w', encoding='utf-8', newline='').write(s); print("added to What's new:", s[m.start():m.start() + 40].strip())

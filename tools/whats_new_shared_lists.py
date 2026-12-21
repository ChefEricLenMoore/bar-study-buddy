"""Adds the shared-lists notes to the newest What's new entry (Eric 2026-12-21: one push, one version, so they join
the version being built). Re-runnable: does nothing if they are already there.
Usage: python3 -I tools/whats_new_shared_lists.py src/template.html [--short]   (--short: the study page of Paulina's copy)"""
import re, sys
p = sys.argv[1]; s = open(p, encoding='utf-8', newline='').read()
ITEMS = ["📨 Shared lists: link once with someone you trust (one shows a 6-number code, the other types it). Then send them a list, like today's shopping list. It arrives on their Study Buddy with a spoken \"Incoming to-do list\".",
         "You both can change a shared list: tick things off (they get a line through), add, change or delete. Each list has its own chat for talking about it.",
         "🛒 Any list can be a shopping list: give each thing a store and the list sorts itself by store. Set your stores in 🛒 My stores.",
         "✅ To-dos on the top bar: your main list, your shared lists and every list, one tap away.",
         "📅 Every list has a Started date and a Due date you can pick.",
         "📄 + Add from Claude can now upload a file Claude made (Word or text) as well as paste. Each line becomes a to-do. Free, no AI."]
if '--short' in sys.argv:
    ITEMS = ITEMS[:2] + [ITEMS[3], "In your Health Monitor: any list can be a shopping list sorted by store, every list has a Started and a Due date, and + Add from Claude can upload a text file."]
if '📨 Shared lists: link once' in s:
    print('already there'); sys.exit(0)
i = s.index('const APP_NEWS = [')
m = re.compile(r"\n  \{v: '[^']+', title: [^\n]*?(\]\},?)\n").search(s, i)
assert m, 'no What\'s new entry found'
j = m.start(1)
js = lambda t: "'" + t.replace('\\', '\\\\').replace("'", "\\'") + "'"
s = s[:j] + ', ' + ', '.join(js(t) for t in ITEMS) + s[j:]
open(p, 'w', encoding='utf-8', newline='').write(s); print("added to What's new:", s[m.start():m.start() + 40].strip())

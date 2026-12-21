"""Adds the 1.11.0 What's new note and version (run once, after tools/patch_share_lists.py)."""
import re, sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
if "{v: '1.11.0'" in s:
    print('already there'); sys.exit(0)
a = "  {v: '1.10.0', title:"
b = """  {v: '1.11.0', title: 'Share a to-do list with someone you trust', items: ['📨 Shared lists: link once with someone you trust (one shows a 6-number code, the other types it). Then send them a list, like today\\'s shopping list. It arrives on their Study Buddy with a spoken "Incoming to-do list".', 'You both can change a shared list: tick things off (they get a line through), add, change or delete. Each list has its own chat for talking about it.', '🛒 Any list can be a shopping list: give each thing a store and the list sorts itself by store. Set your stores in 🛒 My stores.', '✅ To-dos on the top bar: your main list, your shared lists and every list, one tap away.', '📅 Every list has a Started date and a Due date you can pick.', '📄 + Add from Claude can now upload a file Claude made (Word or text) as well as paste. Each line becomes a to-do. Free, no AI.']},
""" + a
assert s.count(a) == 1
s = s.replace(a, b)
s, n = re.subn(r"const APP_VERSION = '[^']+'", "const APP_VERSION = '1.11.0'", s); assert n == 1
open(p, 'w', encoding='utf-8').write(s); print('1.11.0 added')

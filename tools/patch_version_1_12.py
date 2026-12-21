"""Study Buddy 1.12.0 (Eric 2026-12-21): version and What's new for 📨 Shared lists and ✅ To-dos on the top bar.
Run after tools/patch_share_lists.py --glue tools/share_lists/glue_study.js on src/template.html and index.html."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NEWS = '  {v: \'1.12.0\', title: \'Share a to-do list with someone you trust\', items: ["📨 Shared lists: link once with someone you trust (one shows a 6-number code, the other types it). Then send them a list, like today\'s shopping list. It arrives on their Study Buddy with a spoken \\"Incoming to-do list\\".", "You both can change a shared list: tick things off (they get a line through), add, change or delete, and sort it by store. Each list has its own chat.", "✅ To-dos on the top bar: your main list, your shared lists and every list, one tap away.", "In your Health Monitor: any list can be a shopping list sorted by store, every list has a Started and a Due date, and + Add from Claude can upload a text file."]},'
for f in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, f); s = open(p, encoding='utf-8', newline='').read()
    if "APP_VERSION = '1.12.0'" in s: continue
    assert s.count("const APP_VERSION = '1.11.0'") == 1 and s.count("const APP_NEWS = [\n") == 1
    s = s.replace("const APP_VERSION = '1.11.0'", "const APP_VERSION = '1.12.0'").replace("const APP_NEWS = [\n", "const APP_NEWS = [\n" + NEWS + "\n", 1)
    open(p, 'w', encoding='utf-8', newline='').write(s); print('patched', f)

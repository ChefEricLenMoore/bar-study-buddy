"""One-time patch: version 1.11.0 and its What's new entry (src/template.html and index.html).
Run after patch_standard_start.py and patch_standard_more.py on a fresh copy of main's files."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NEWS = '  {v: \'1.11.0\', title: \'Where to start, Health Monitor on the top row, your own top bar\', items: ["First time it opens: the terms, then What\'s new, then 📍 Where to start, a short list of first steps with Show me and a tick. All three are always in ℹ️ About This App ▾.", "❤️ Health Monitor is on the top row now, like Greg\'s and Jacen\'s. Tap it, then pick whose: on a computer each person opens in a fresh window; on a phone or tablet on the same screen.", "The ▾ next to your app\'s name opens a menu: My to-dos, My classes, Flashcards, Essays, Health Monitor, Settings and Back up.", "📲 Install this app sits at the top until the app is installed.", "Setup › 🧭 My top bar: add your own buttons (a part of the app or a web page like the State Bar), move, rename, hide or remove them, one step at a time.", "Setup › 🏷 Your Study Buddy\'s name: change the main name and the extra name beside it, with numbered steps.", "◀ ▶ Back and forward arrows sit just left of your app\'s name. The ▾ at the end of the name row opens the full menu.", "📝 Schoolwork task in the ▾ menu: Essay writing (start a new essay or open one you wrote), Quiz me, Flashcards and Notes.", "✍️ Write it here: write your essay right in the app. It saves as you type and shows the word count, spell check, reading level and your AI\'s latest feedback beside it.", "Your top bar can also get a button for any to-do list, any class, or any person\'s Health Monitor."]},'
for f in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, f); s = open(p, encoding='utf-8', newline='').read()
    if "APP_VERSION = '1.11.0'" in s: continue
    old = '1.10.3' if "const APP_VERSION = '1.10.3'" in s else '1.10.2'
    assert s.count("const APP_VERSION = '" + old + "'") == 1 and s.count("const APP_NEWS = [\n") == 1
    s = s.replace("const APP_VERSION = '" + old + "'", "const APP_VERSION = '1.11.0'").replace("const APP_NEWS = [\n", "const APP_NEWS = [\n" + NEWS + "\n", 1)
    open(p, 'w', encoding='utf-8', newline='').write(s); print('patched', f)

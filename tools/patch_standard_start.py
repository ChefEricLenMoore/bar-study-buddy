"""One-time patch (Study Buddy 1.11.0, 2026-12-17, Eric): the same start and top bar as every Study Buddy copy.

- First open, in this order: 📜 Terms › 📰 What's new (first open: the newest three) › 📍 Where to start. What's new
  waits until the terms are agreed (it used to show on top of them). Each of these screens says that it, and
  everything else, is in ℹ️ About This App ▾, which now starts with 📍 Where to start.
- 📲 Install this app in the header, only while the app is not installed.
- ❤️ Health Monitor moves from its box on Today to the top row, like Greg's and Jacen's. It asks whose Health Monitor
  (Paulina first, then Noah, Jacen and anyone added); on a computer each person opens in a fresh window of their own,
  on a phone or tablet on the same screen (the browser's Back comes back here).
- 🧭 My top bar (Setup): add, change, move, hide or remove top-bar buttons, step by step.
- Two name options (Setup › Your Study Buddy's name), step by step: the main name, and the extra name beside it.
Code from Greg's repo (tools/patch_where_to_start.py and tools/patch_top_bar.py, cloned next to this one).
Applied to src/template.html and index.html (then tools/make_demo.py)."""
import importlib.util
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GT = '/home/user/gregs-study-buddy/tools/'


def load(n):
    spec = importlib.util.spec_from_file_location(n, GT + n + '.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


W, T, N = load('patch_where_to_start'), load('patch_top_bar'), load('patch_app_name')


def rep(t, a, b):
    assert t.count(a) == 1, (a[:80], t.count(a))
    return t.replace(a, b)


STEPS = r"""
// Where to start, Paulina's: 8 steps; some tick by themselves.
const WTS_KEY = 'sb_wts', WTS_SEEN = 'sb_wtsSeen';
const WTS_STEPS = [
  {id: 'me', icon: '⚙️', title: 'Check your name and exam date', text: 'Setup: your name, your bar exam date and how the app looks.', show: () => showTab('setup')},
  {id: 'classes', icon: '🎓', title: 'Add your classes', text: 'My classes: your bar subjects or this term\'s law classes.', show: () => showTab('classes')},
  {id: 'cards', icon: '🗂️', title: 'Practise with flashcards', text: 'Flashcards: a few minutes a day adds up.', show: () => showTab('cards')},
  {id: 'todo', icon: '✅', title: 'Add a to-do', text: 'Today › My to-dos: the same lists as in your Health Monitor.', show: () => { showTab('today'); setTimeout(() => { const c = $('tdCard'); if (c) c.scrollIntoView({block: 'start'}); }, 60); }},
  {id: 'health', icon: '❤️', title: 'Open your Health Monitor', text: 'The ❤️ Health Monitor button on the top row.', show: () => hmPickOpen()},
  {id: 'install', icon: '📲', title: 'Put the app on your home screen', text: 'One tap installs it. It opens like any other app and works without internet.', show: () => instGo(), done: () => INSTALLED, when: () => HOSTED},
  {id: 'topbar', icon: '🧭', title: 'Make the top bar yours', text: 'Setup › 🧭 My top bar: add your own buttons, move them, or hide tabs. It walks you through it step by step.', show: () => { showTab('setup'); setTimeout(tbOpen, 150); }, done: () => !!ls.get(TB_KEY)},
  {id: 'link', icon: '🔗', title: 'Link your other devices', text: 'Setup › Sync my devices: one code links your phone, tablet and computer.', show: () => { showTab('setup'); setTimeout(() => { const c = $('syncCard'); if (c) c.scrollIntoView({block: 'start'}); }, 60); }}];
"""

# Install (header) and the Health Monitor picker.
EXTRA_JS = r"""
// 📲 Install this app (header, every copy): shown only while the app is not installed.
const INSTALLED = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const HM_PHONE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let instEvt2 = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEvt2 = e; });
function instShow(){ document.querySelectorAll('[data-inst]').forEach(b => b.classList.toggle('hidden', !HOSTED || INSTALLED)); }
async function instGo(){ if (instEvt2) { const e = instEvt2; instEvt2 = null; try { await e.prompt(); const r = await e.userChoice; if (r && r.outcome === 'accepted') return; } catch(err) {} }
  location.search = '?install'; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-inst]'); if (!b) return; e.preventDefault(); instGo(); });
window.addEventListener('appinstalled', () => document.querySelectorAll('[data-inst]').forEach(b => b.classList.add('hidden')));
instShow();
// ❤️ Health Monitor on the top row (Eric 2026-12-17): pick the person; a computer opens each in a fresh window.
function hmPickOpen(){ hmDraw(); $('hmPick').classList.remove('hidden'); const f = $('hmPick').querySelector('[data-hm]'); if (f) f.focus(); }
$('hmPickClose').onclick = () => $('hmPick').classList.add('hidden');
"""

# The ▾ menu on the app's name (Eric 2026-12-17: the same as Greg's and Jacen's, with Paulina's parts).
MENU_CSS = (".app-h1{margin:0;position:relative}.app-h1>button{font:inherit;border:0;background:none;padding:0;color:inherit;cursor:pointer;text-align:left;min-height:0}"
            ".app-h1>button:hover,.app-h1>button[aria-expanded=true]{color:var(--brand)}"
            ".app-menu{position:absolute;left:0;top:100%;z-index:60;background:var(--card);border:1px solid var(--line);border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.2);"
            "padding:4px;min-width:260px;display:flex;flex-direction:column;font-size:1rem;font-weight:500}.app-menu.hidden{display:none}"
            ".app-menu button{border:0;border-radius:6px;text-align:left;background:none;font-weight:500}.app-menu button:hover{background:var(--brand-soft)}")
MENU_HTML = ('<h1 class="app-h1"><button type="button" id="appMenuBtn" aria-haspopup="menu" aria-expanded="false" aria-controls="appMenu">'
             '<span id="appTitle">Paulina\'s Study Buddy</span> <span aria-hidden="true">▾</span></button>'
             '<span class="app-menu hidden" id="appMenu" role="menu">'
             '<button type="button" role="menuitem" data-am="todo">✅ My to-dos</button>'
             '<button type="button" role="menuitem" data-am="classes">🎓 My classes</button>'
             '<button type="button" role="menuitem" data-am="cards">🗂️ Flashcards</button>'
             '<button type="button" role="menuitem" data-am="essays">✍️ Essays and Writing helper</button>'
             '<button type="button" role="menuitem" data-am="health">❤️ Health Monitor</button>'
             '<button type="button" role="menuitem" data-inst class="inst-menu hidden">📲 Install this app</button>'
             '<button type="button" role="menuitem" data-am="setup">⚙ Settings</button>'
             '<button type="button" role="menuitem" data-am="backup">💾 Back up</button></span></h1>')
MENU_JS = r"""
// The ▾ menu on the app's name (Eric 2026-12-17: the same as Greg's and Jacen's).
(() => { const m = $('appMenu'), b = $('appMenuBtn'), close = () => { m.classList.add('hidden'); b.setAttribute('aria-expanded', 'false'); };
  b.onclick = e => { e.stopPropagation(); const hid = m.classList.toggle('hidden'); b.setAttribute('aria-expanded', String(!hid)); };
  document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#appMenu')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  const to = el => { if (el) setTimeout(() => el.scrollIntoView({block: 'start'}), 60); };
  m.querySelectorAll('[data-am]').forEach(x => x.onclick = () => { close(); const a = x.dataset.am;
    if (a === 'health') return hmPickOpen(); if (a === 'todo') { showTab('today'); return to($('tdCard')); }
    if (a === 'backup') { showTab('setup'); return to($('backupBtn') && $('backupBtn').closest('.card')); } showTab(a); }); })();
"""


def patch(t):
    t = rep(t, '.modal{position:fixed;', W.WTS_CSS + T.TB_CSS + '.hm-tab{color:var(--brand)!important}' + MENU_CSS + '\n.modal{position:fixed;')
    # About This App: Where to start first
    t = rep(t, '<button type="button" class="ab-item" id="abNews">', '<button type="button" class="ab-item" id="abWts">📍 Where to start</button><button type="button" class="ab-item" id="abNews">')
    t = rep(t, "$('abNews').onclick = hook('news');", "$('abWts').onclick = hook('wts'); $('abNews').onclick = hook('news');")
    # header Install button
    t = rep(t, '      <div class="about-wrap" id="aboutWrap">',
            '      <button type="button" class="primary hdr-inst hidden" data-inst title="Install this app on this device">📲<span class="hdr-tx"> Install this app</span></button>\n      <div class="about-wrap" id="aboutWrap">')
    # notes
    i = t.index('<div class="row"><button class="primary" id="termsGo" disabled>Continue</button><span class="small muted">')
    j = t.index('</span></div>', i) + len('</span></div>')
    t = t[:i] + '<div class="row"><button class="primary" id="termsGo" disabled>Continue</button><span class="small muted">Step 1 of 3.</span></div>' + W.ABOUT_HINT + t[j:]
    t = rep(t, '    <div id="newsBody"></div>\n    <div class="row"><button class="primary" id="newsOk">Got it</button></div>',
            '    <div id="newsBody"></div>\n    ' + W.ABOUT_HINT + '\n    <div class="row"><button class="primary" id="newsOk">Got it</button></div>')
    # Health Monitor: the Today box becomes a picker window opened from the top row
    i = t.index('    <div class="card hmcard">')
    j = t.index('</form>', i); j = t.index('</div>', j) + len('</div>\n')
    box = t[i:j]
    t = t[:i] + t[j:]
    box = box.replace('<div class="card hmcard">', '<div class="card stack hmcard">').replace('<h2>❤️ Health Monitor</h2>', '<h2 id="hmPickH">❤️ Whose Health Monitor?</h2>')
    box = box.replace('</form>\n', '</form>\n      <div class="row"><button id="hmPickClose">Close</button></div>\n')
    pick = '<div class="modal hidden" id="hmPick" role="dialog" aria-modal="true" aria-labelledby="hmPickH">\n' + box + '</div>\n'
    t = rep(t, '<div class="modal hidden" id="newsModal"', pick + T.TB_HTML + W.WTS_HTML + '<div class="modal hidden" id="newsModal"')
    t = rep(t, '    <button role="tab" aria-selected="false" data-tab="setup">⚙️ Setup</button>\n  </nav>',
            '    <button role="tab" aria-selected="false" data-tab="health" class="hm-tab" title="Open a Health Monitor">❤️ Health Monitor</button>\n'
            '    <button role="tab" aria-selected="false" data-tab="setup">⚙️ Setup</button>\n  </nav>')
    t = rep(t, "document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));",
            "document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => b.dataset.tab === 'health' ? hmPickOpen() : showTab(b.dataset.tab)));")
    t = rep(t, "function openHealth(who){ const url = 'health/?who=' + who + '#w=health'; let w = null; try { w = window.open(url, 'hm-' + who + '-health'); } catch(e) {}\n  if (w) { try { w.focus(); } catch(e) {} } else location.href = url; }",
            "// a computer: each person in a fresh window of their own; a phone or tablet: the same screen (Eric 2026-12-17)\n"
            "function openHealth(who){ const url = 'health/?who=' + who + '#w=health'; $('hmPick').classList.add('hidden'); if (HM_PHONE) { location.href = url; return; }\n"
            "  let w = null; try { w = window.open(url, 'hm-' + who + '-health', 'popup,width=' + Math.min(1100, (screen.availWidth || 1200) - 40) + ',height=' + Math.min(900, (screen.availHeight || 900) - 40)); } catch(e) {}\n"
            "  if (w) { try { w.focus(); } catch(e) {} } else location.href = url; }")
    # order: terms › What's new (first open: newest three) › Where to start
    t = rep(t, "  ABOUT_HOOKS.news = () => open(LAW_UPDATES, APP_NEWS);\n", "  ABOUT_HOOKS.news = () => open(LAW_UPDATES, APP_NEWS); ABOUT_HOOKS.wts = () => wtsOpen();\n")
    t = rep(t, "    $('newsBody').innerHTML = lawHtml(list); $('newsModal').classList.remove('hidden'); };",
            "    $('newsBody').innerHTML = lawHtml(list); if (!$('termsModal').classList.contains('hidden') || termsDue()) $('newsModal')._wait = true; else $('newsModal').classList.remove('hidden'); };\n"
            "  // the terms show a moment later at start, so ask whether they are due rather than whether they are showing\n"
            "  function termsDue(){ try { const a = termsGet(); return !a || !(a.v >= TERMS_V); } catch(e) { return !ls.get('sb_terms'); } }")
    t = rep(t, "$('newsOk').onclick = () => { $('newsModal').classList.add('hidden'); ls.set('sb_lawSeen', APP_VERSION); };",
            "$('newsOk').onclick = () => { $('newsModal').classList.add('hidden'); ls.set('sb_lawSeen', APP_VERSION); wtsMaybe(); };")
    t = rep(t, "  const seen = ls.get('sb_lawSeen') || '0'; const fresh = LAW_UPDATES.filter(u => newer(u.v, seen));\n  const freshNews = APP_NEWS.filter(n => newer(n.v, seen));   // fixed text written with each update\n  if (fresh.length || freshNews.length) open(fresh, freshNews); }",
            "  const first = !ls.get('sb_lawSeen'), seen = ls.get('sb_lawSeen') || '0'; const fresh = LAW_UPDATES.filter(u => newer(u.v, seen));\n"
            "  const freshNews = first ? APP_NEWS.slice(0, 3) : APP_NEWS.filter(n => newer(n.v, seen));   // fixed text written with each update; the newest three on the first open\n"
            "  if (fresh.length || freshNews.length) open(fresh, freshNews); setTimeout(() => { if (typeof wtsMaybe === 'function') wtsMaybe(); }, 0); }")
    t = rep(t, "$('termsModal').classList.add('hidden'); termsDraw(); };",
            "$('termsModal').classList.add('hidden'); termsDraw(); const n = $('newsModal'); if (n._wait) { n._wait = false; n.classList.remove('hidden'); } else wtsMaybe(); };")
    # top bar card in Setup (before the About card) + the code
    t = rep(t, '    <div class="card" id="aboutCard">', '    ' + T.TB_CARD.replace('data-part="look" ', '') + '    <div class="card" id="aboutCard">')
    places = [['today', '🏠 Today', 'today', ''], ['classes', '🎓 My classes', 'classes', ''], ['plan', '📅 Plan', 'plan', ''], ['cards', '🗂️ Flashcards', 'cards', ''],
              ['mbe', '✅ MBE & MPRE', 'mbe', ''], ['essays', '✍️ Essays and Writing helper', 'essays', ''], ['schoolwork', '📝 Schoolwork task', 'essays', 'writing'], ['quiz', '❓ Quiz me', 'cards', ''], ['pt', '📄 Performance Tests', 'pt', ''],
              ['progress', '📈 Progress', 'progress', ''], ['todo', '✅ My to-dos', 'today', 'todo'], ['myhealth', '❤️ My Health Monitor', 'health', 'paulina'],
              ['sync', '🔗 Sync my devices', 'setup', 'sync']]
    go = ("if (part === 'writing') return swGo('writing'); if (tab === 'health') return openHealth(part || 'paulina'); showTab(tab); const c = part === 'todo' ? $('tdCard') : part === 'sync' ? $('syncCard') : null;"
          " if (c) setTimeout(() => c.scrollIntoView({block: 'start'}), 60);")
    t = N.patch(t, "  buddyFill(); }\nfunction buddyFlash")
    t = rep(t, '<h1 id="appTitle">Paulina\'s Study Buddy</h1>', MENU_HTML)
    k = t.rindex('</body>')   # the last one (an earlier one is inside a Word-export string)
    t = t[:k] + '<script>\n' + EXTRA_JS + MENU_JS + STEPS + W.WTS_JS + T.tb_js('sb_topbar', places, go, ['today', 'setup'], [{'id': 'todos', 'icon': '✅', 'name': 'My to-dos', 'kind': 'app', 'to': 'todo'}]) + '\n</script>\n' + t[k:]
    return t


if __name__ == '__main__':
    for name in ('src/template.html', 'index.html'):
        p = os.path.join(ROOT, name); t = open(p, encoding='utf-8').read()
        assert 'id="wtsModal"' not in t, 'already patched'
        t = patch(t)   # all edits first, so a failed one never leaves a half-written file
        open(p, 'w', encoding='utf-8', newline='').write(t); print('patched', name)

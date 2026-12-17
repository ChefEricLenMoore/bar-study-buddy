"""One-time patch (Study Buddy 1.10.2, 2026-12-17): "ℹ️ About This App ▾" at the top, like Eric's own Study Buddy and
Greg's/Jacen's 1.7.3 (Eric: every copy, as a backup to the automatic updates). Opens only on a click; inside: version,
⬆ Upgrade App (blue when a newer version is out, gray when not), What's new, Terms, More about this app. It takes the
place of the 📜 Terms button at the top (Terms is inside it now). Code from Greg's repo (tools/patch_about_menu.py,
cloned next to this one). Applied to src/template.html and index.html (then tools/make_demo.py)."""
import importlib.util, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('g', '/home/user/gregs-study-buddy/tools/patch_about_menu.py'); g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
def rep(t, a, b):
    assert t.count(a) == 1, (a[:70], t.count(a)); return t.replace(a, b)
JS = g.ABOUT_JS.replace("typeof BUILD_DATE === 'string' && /\\d/.test(BUILD_DATE) ? ' (' + BUILD_DATE + ')'", "/\\d/.test(CONTENT_DATE) ? ' (content ' + CONTENT_DATE + ')'")
assert JS != g.ABOUT_JS
for name in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, name); t = open(p, encoding='utf-8').read()
    t = rep(t, ".hdr-right{display:flex;", g.ABOUT_CSS + ".hdr-right{display:flex;")
    t = rep(t, "#hdrTerms{padding:.4rem .6rem}", "#aboutBtn{padding:.4rem .6rem}")
    t = rep(t, '''      <button type="button" id="hdrTerms" title="Terms and disclaimer" aria-label="Terms and disclaimer">📜<span class="hdr-tx"> Terms</span></button>\n''', '')
    t = rep(t, '''      <select id="jurisPick" aria-label="Which bar exam" title="Which bar exam you are studying for"></select>\n''',
               '''      <select id="jurisPick" aria-label="Which bar exam" title="Which bar exam you are studying for"></select>\n      ''' + g.ABOUT_HTML + '\n')
    t = rep(t, "$('hdrTerms').onclick = termsShow;", "ABOUT_HOOKS.terms = () => termsShow();")
    t = rep(t, '''    <div class="card">\n      <h2>About</h2>''', '''    <div class="card" id="aboutCard">\n      <h2>About</h2>''')
    t = rep(t, "function lawInit(){", JS + "function lawInit(){")
    t = rep(t, "  $('lawBtn').onclick = () => open(LAW_UPDATES);\n",
               "  $('lawBtn').onclick = () => open(LAW_UPDATES);\n  ABOUT_HOOKS.news = () => open(LAW_UPDATES, APP_NEWS);\n"
               "  ABOUT_HOOKS.more = () => { showTab('setup'); setTimeout(() => { const c = $('aboutCard'); if (c) c.scrollIntoView({block: 'start'}); }, 60); };\n")
    t = rep(t, "showLastBackup(); updatesInit(); }", "showLastBackup(); updatesInit(); safeAbInit(); }")
    t = rep(t, "function updatesInit(){", "function safeAbInit(){ try { abInit(); } catch(e) { console.warn('About This App could not start', e); } }\nfunction updatesInit(){")
    open(p, 'w', encoding='utf-8', newline='').write(t); print('patched', name)

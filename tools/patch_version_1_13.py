"""Study Buddy 1.13.0 + family Health Monitor 1.11.0 (Eric 2026-12-21): updates come by themselves, safety copy,
↩ Go back to the last version. The same engine as Greg's and Jacen's (tools/self_update/, RULES 38 there).

Run once from the repo folder (re-runnable: what is already done is left as it is):
  python3 -I tools/patch_version_1_13.py
It (1) gets "Go back" ready (v/missing.html, v/.pin; the version online is kept at each upload by keep_live.mjs),
(2) puts the self-update engine into src/template.html and index.html (study, prefix sb_) and src/health/template.html
(health, prefix hm_), (3) raises the versions and adds What's new, (4) updates both service workers, then you build the
Health Monitor (python -I src/health/build.py "...") and the preview (tools/make_demo.py).
"""
import json, os, re, subprocess, sys, datetime, importlib.util

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
spec = importlib.util.spec_from_file_location('su_build', os.path.join(ROOT, 'tools', 'self_update', 'su_build.py'))
su = importlib.util.module_from_spec(spec); spec.loader.exec_module(su)
PY = sys.executable


def rd(p): return open(p, encoding='utf-8', newline='').read()
def wr(p, s): open(p, 'w', encoding='utf-8', newline='').write(s)


# 1. v/missing.html and v/.pin for "Go back" (the older versions are kept at upload: tools/self_update/keep_live.mjs)
NEW = '1.13.0'
su.prepare(ROOT, 'sb_')

# 2. the engine
for page in ('src/template.html', 'index.html'):
    subprocess.run([PY, '-I', 'tools/patch_self_update.py', page, '--glue', 'tools/self_update/glue_study.js', '--prefix', 'sb_'], check=True)
subprocess.run([PY, '-I', 'tools/patch_self_update.py', 'src/health/template.html', '--glue', 'tools/self_update/glue_health.js', '--prefix', 'hm_', '--no-about'], check=True)

# 3. versions and What's new
ITEMS = ["Your Study Buddy now updates by itself, also while it is open: nobody has to tap Update. It waits until you stop typing and never interrupts a lecture recording. It saves everything first, then a short note says \\\"Updated to …, your things stay.\\\"",
         "Before every update it keeps a safety copy of your things on this device. About This App › 🛟 Bring back my things from before the update adds back anything missing (it never removes anything).",
         "About This App › ↩ Go back to version …: if a new version has a problem, this device goes back to the one before. Your things stay. It moves forward again by itself when a fixed version comes out."]
def news(v, items):
    return "  {v: '%s', title: 'Updates come by themselves, and you can go back', items: [%s]},\n" % (v, ', '.join('"%s"' % i for i in items))
for page, a, b, items in (('src/template.html', '1.12.0', NEW, ITEMS), ('index.html', '1.12.0', NEW, ITEMS),
                          ('src/health/template.html', '1.10.1', '1.11.0', [i.replace('Your Study Buddy', 'Your Health Monitor').replace('About This App › ', 'Setup › ').replace(' or a lecture recording', '').replace(' and never interrupts a lecture recording', '') for i in ITEMS])):
    s = rd(page)
    if "APP_VERSION = '%s'" % b in s:
        continue
    assert s.count("const APP_VERSION = '%s'" % a) == 1 and s.count("const APP_NEWS = [\n") == 1, page
    s = s.replace("const APP_VERSION = '%s'" % a, "const APP_VERSION = '%s'" % b).replace("const APP_NEWS = [\n", "const APP_NEWS = [\n" + news(b, items), 1)
    wr(page, s); print('version', b, page)

# 4. service workers: an older version a device went back to (v/X.html) is a page too, kept under its own name
OLD_SW = ("  const isPage = req.mode === 'navigate' || /\\/(index\\.html)?$/.test(new URL(req.url).pathname) || req.url.endsWith('version.json');\n"
          "  if (isPage) {   // network first (fresh content when online), cache when offline\n"
          "    e.respondWith(Promise.race([fetch(req, {cache: 'no-store'}).then(r => { if (r.ok && !req.url.includes('version.json')) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './' : req, cp)); } return r; }),\n")
NEW_SW = ("  // an older version a device went back to (v/1.2.3.html) is a page too, kept under its own name (Eric 2026-12-21, Go back)\n"
          "  const path = new URL(req.url).pathname, old = /\\/v\\/[\\w.-]+\\.html$/.test(path), list = /\\/(version|versions)\\.json$/.test(path);\n"
          "  const isPage = req.mode === 'navigate' || /\\/(index\\.html)?$/.test(path) || old || list;\n"
          "  if (isPage) {   // network first (fresh content when online), cache when offline\n"
          "    e.respondWith(Promise.race([fetch(req, {cache: 'no-store'}).then(r => { if (r.ok && !list) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(old ? path : req.mode === 'navigate' ? './' : req, cp)); } return r; }),\n")
for p, fb_old, fb_new in (('src/sw.template.js', ".catch(() => caches.match(req).then(r => r || caches.match('./'))));", ".catch(() => caches.match(old ? path : req, {ignoreSearch: old}).then(r => r || caches.match('./'))));"),
                          ('src/health/sw.template.js', ".catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match('./'))));", ".catch(() => caches.match(old ? path : req, {ignoreSearch: true}).then(r => r || caches.match('./'))));")):
    s = rd(p)
    if 'Go back)' in s:
        continue
    assert s.count(OLD_SW) == 1 and s.count(fb_old) == 1, p
    wr(p, s.replace(OLD_SW, NEW_SW).replace(fb_old, fb_new)); print('service worker', p)

# the study page's own sw.js and version.json (its full build needs files only on the laptop)
today = datetime.date.today().isoformat()
wr('sw.js', rd('src/sw.template.js').replace('__VERSION__', NEW + '-' + today))
json.dump({'version': NEW, 'date': today, 'notes': 'Updates come by themselves, and you can go back'}, open('version.json', 'w'))
print('done: now build the Health Monitor and the preview')

import json, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
src = sys.argv[1]; out = sys.argv[2]; mbe_path = sys.argv[3] if len(sys.argv) > 3 else ''
t = open(src, encoding='utf-8').read()
fc = open('/mnt/project-files/bar-flashcards/California Bar Essay Flashcards.html', encoding='utf-8').read()
essays = json.load(open(os.path.join(HERE, 'essays.json'), encoding='utf-8'))
mbe = json.load(open(mbe_path, encoding='utf-8')) if mbe_path and os.path.exists(mbe_path) else []
mbe = [{k: q[k] for k in ('id','subject','topic','stem','choices','answer','explanation','why','rule') if k in q} for q in mbe]
import datetime
PATCH = """<style id="sb-phone">
@media (max-width:760px){
 button{min-height:44px}
 #showSide{top:0;right:0;bottom:auto;width:auto;height:46px;padding:0 14px;writing-mode:horizontal-tb;border-right:0;border-bottom:1px solid var(--line);text-align:left;letter-spacing:0}
 html.noside main{padding:58px 12px 24px}
 .card{padding:16px}.q{font-size:1.15rem}ol.opts li{padding:12px}
 .nav{display:grid!important;grid-template-columns:1fr 1fr 1fr;gap:8px}.nav button{padding:10px 6px}
 .flipbtns{display:grid!important;grid-template-columns:1fr 1fr;gap:8px}
 p.hint{display:none}
}
</style>
<script>
(function(){ var narrow = function(){ return window.innerWidth <= 760; };
  var hide = function(){ if (narrow() && !document.documentElement.classList.contains('noside')) { var b = document.getElementById('sideBtn'); if (b) b.click(); } window.scrollTo(0,0); };
  ['start','showLast'].forEach(function(n){ var f = window[n]; if (typeof f === 'function') window[n] = function(){ var r = f.apply(this, arguments); hide(); return r; }; });
  var g = document.getElementById('go'); if (g) g.setAttribute('onclick','start()');
  var sb = document.getElementById('showSide'); if (sb) sb.textContent = '\u2699 Settings and subjects';
  if (narrow() && !document.getElementById('deck').classList.contains('hidden')) hide();
})();
</script>
"""
k = fc.rindex('</body>'); fc = fc[:k] + PATCH + fc[k:]
t = t.replace('/*__BUILD_DATE__*/', datetime.date.today().isoformat())
def js(o): return json.dumps(o, ensure_ascii=False).replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
X = '/mnt/project-files/bar-extras/'
def ld(n, d):
    f = X + n
    return json.load(open(f, encoding='utf-8')) if os.path.exists(f) else d
t = t.replace("/*__PT__*/[]", js(ld('performance-tests.json', []))).replace("/*__MPRE__*/[]", js(ld('mpre-questions.json', []))).replace("/*__CHECKLISTS__*/[]", js(ld('issue-checklists.json', []))).replace("/*__PTGUIDE__*/null", js(ld('pt-guide.json', None))).replace("/*__MPRERULES__*/null", js(ld('mpre-rules.json', None)))
fb = os.path.join(HERE, 'firebase.json')   # {"projectId": "...", "apiKey": "..."} turns on Sync my devices
sync = json.load(open(fb)) if os.path.exists(fb) else None
if sync: sync = {'projectId': sync['projectId'], 'apiKey': sync['apiKey']}
t = t.replace("/*__SYNC__*/null", js(sync))
# QR codes for "Add a device" (qrcode-generator 2.0.4, MIT, Kazuhiko Arase)
t = t.replace('/*__QRCODE__*/', open(os.path.join(HERE, 'qrcode.js'), encoding='utf-8').read().replace('</', '<\\/'))
t = t.replace("/*__ESSAYS__*/[]", js(essays)).replace("/*__MBE__*/[]", js(mbe)).replace("/*__FLASHCARDS__*/''", js(fc))
if os.path.basename(out) == 'index.html':   # ↩ Go back (Eric 2026-12-21): v/missing.html and v/.pin; the version online is kept at upload (keep_live.mjs)
    import importlib.util
    _spec = importlib.util.spec_from_file_location('su_build', os.path.join(os.path.dirname(HERE), 'tools', 'self_update', 'su_build.py'))
    su = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(su)
    su.prepare(os.path.dirname(os.path.abspath(out)), 'sb_')
open(out, 'w', encoding='utf-8').write(t)
print(out, len(t)//1024, 'KB', len(essays), 'essays', len(mbe), 'mbe')

# PWA files next to the output, when building the site
import re
if os.path.basename(out) == 'index.html':
    import shutil   # the free on-device word maker for lecture sound (vendor/asr + src/asr-worker.js), served as asr/
    shutil.copytree(os.path.join(os.path.dirname(HERE), 'vendor', 'asr'), os.path.join(os.path.dirname(out), 'asr'), dirs_exist_ok=True)
    shutil.copy(os.path.join(HERE, 'asr-worker.js'), os.path.join(os.path.dirname(out), 'asr', 'worker.js'))
    ver = re.search(r"APP_VERSION = '([^']+)'", t).group(1)
    d = os.path.dirname(out)
    open(os.path.join(d, 'sw.js'), 'w').write(open(os.path.join(HERE, 'sw.template.js')).read().replace('__VERSION__', ver + '-' + datetime.date.today().isoformat()))
    json.dump({'version': ver, 'date': datetime.date.today().isoformat(), 'notes': sys.argv[4] if len(sys.argv) > 4 else ''}, open(os.path.join(d, 'version.json'), 'w'))

"""Build the PREVIEW copy of Paulina's Study Buddy at demo/ (and demo/health/) with made-up sample data.

Usage:  python3 -I tools/make_demo.py     (after index.html and health/index.html are built)
Everything the preview saves goes under "demo:" keys (a small shim replaces localStorage on the page and inside the
flashcards frame), sync is off and no service worker is registered, so it can never read or change anyone's real data.
"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHIM = ("(function(){var R;try{R=window.localStorage}catch(e){return}if(!R)return;var P='demo:';"
        "function K(){var o=[];for(var i=0;i<R.length;i++){var k=R.key(i);if(k&&k.indexOf(P)===0)o.push(k.slice(P.length))}return o}"
        "var S={getItem:function(k){return R.getItem(P+k)},setItem:function(k,v){R.setItem(P+k,String(v))},removeItem:function(k){R.removeItem(P+k)},"
        "clear:function(){K().forEach(function(k){R.removeItem(P+k)})},key:function(i){var a=K();return i<a.length?a[i]:null}};"
        "Object.defineProperty(S,'length',{get:function(){return K().length}});"
        "try{Object.defineProperty(window,'localStorage',{value:S,configurable:true})}catch(e){}})();")
BANNER = ('<div class="noprint" style="position:fixed;left:0;right:0;bottom:0;z-index:99;background:#8a5a00;color:#fff;text-align:center;'
          'font:600 13px system-ui;padding:3px;pointer-events:none">PREVIEW · made-up sample data you can change · '
          'separate from the real app and from anyone\'s real data</div>')
def rep(t, a, b, n=1):
    assert t.count(a) == n, (a[:60], t.count(a)); return t.replace(a, b)
def common(t):
    k = t.index('<head>') + len('<head>'); t = t[:k] + '\n<script>' + SHIM + '</script>' + t[k:]
    t = re.sub(r'SYNC_CFG = \{[^}]*\}', 'SYNC_CFG = null', t)
    t = rep(t, "navigator.serviceWorker.register('sw.js')", "Promise.reject(new Error('preview: no service worker'))")
    t = re.sub(r'<title>([^<]*)</title>', lambda m: '<title>PREVIEW · ' + m.group(1) + '</title>', t, count=1)
    k = t.index('<body>') + len('<body>'); return t, k

t = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
t, k = common(t); t = t[:k] + '\n' + BANNER + t[k:]
shim_js = json.dumps('<script>' + SHIM + '</script>')[1:-1].replace('</', '<\\/')
t = rep(t, '\\n<head>\\n', '\\n<head>\\n' + shim_js + '\\n')     # the flashcards frame gets the same shim
t = rep(t, "const ASR_WORKER = 'asr/worker.js';", "const ASR_WORKER = '../asr/worker.js';")   # the word maker's files live once, in asr/
os.makedirs(os.path.join(ROOT, 'demo', 'health'), exist_ok=True)
open(os.path.join(ROOT, 'demo', 'index.html'), 'w', encoding='utf-8').write(t)

h = open(os.path.join(ROOT, 'health', 'index.html'), encoding='utf-8').read()
h, k = common(h)
h = h.replace("'ocr/", "'../../health/ocr/")   # the photo reader's files live once, in health/ocr/
seed = open(os.path.join(ROOT, 'tools', 'demo_seed.html'), encoding='utf-8').read()
h = h[:k] + '\n' + seed + '\n' + BANNER + h[k:]
open(os.path.join(ROOT, 'demo', 'health', 'index.html'), 'w', encoding='utf-8').write(h)
print('demo/index.html', len(t) // 1024, 'KB; demo/health/index.html', len(h) // 1024, 'KB')

"""Build-time half of "updates by itself" and "go back" (Eric 2026-12-21; the same file in every Study Buddy repo).

Used by each app's build script:
  head_snippet(prefix)            goes into the page's <head> (tools/patch_self_update.py): a device that went back to an
                                  older version opens it (v/X.html); that page moves forward when a newer, fixed version is out.
  prepare(site_dir, prefix)       at build: v/missing.html and v/.pin. The older versions are kept when Eric uploads:
                                  keep_live.mjs (firebase.json predeploy) keeps the version online right then as
                                  v/<version>.html (newest 3) and writes versions.json (what "Go back" offers).
  make_starter(app_html, version, prefix, home_url, title)   the downloaded copy ("starter file"): one file to keep on
                                  a computer and open like before. Each time it opens with the internet on it gets the
                                  newest version from home_url, keeps the last two on the computer (works offline,
                                  can go back) and runs it in the same place, so everything saved stays where it was.

Everything someone saves stays in their browser; nothing here moves, changes or deletes saved data.
"""
import json, os, re

VER_RE = re.compile(r"APP_VERSION = '(\d+(?:\.\d+){0,3})'")


def _vkey(v):
    return tuple(int(x) for x in v.split('.'))


def _js(o):
    # JSON that is safe inside a <script>: no "<" at all, and no line separators
    return json.dumps(o, ensure_ascii=False).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')


def head_snippet(prefix):
    """Goes right after <meta charset> (tools/patch_self_update.py puts it in): a device that went back to an older
    version opens that version (v/X.html). The older page itself moves forward when a newer, fixed version is out."""
    assert re.fullmatch(r'[a-z_]+', prefix)
    return ('<script>/* SU-PIN (tools/self_update): this device went back to an older version: open that one. */\n'
            "(function(){try{if(!/^https?:/.test(location.protocol)||window.SB_PINNED||/\\/v\\/[^\\/]*$/.test(location.pathname))return;var k=%s,p=JSON.parse(localStorage.getItem(k)||'null');if(!p||!p.v)return;\n"
            "if(!/^\\d+(\\.\\d+){0,3}$/.test(p.v)){localStorage.removeItem(k);return;}\n"
            "var h=+sessionStorage.getItem(k+'_hop')||0;if(Date.now()-h<15000)return;sessionStorage.setItem(k+'_hop',String(Date.now()));\n"
            "location.replace(location.pathname.replace(/[^/]*$/,'')+'v/'+p.v+'.html'+location.search);}catch(e){}})();\n</script>") % _js(prefix + 'pin')


def pin_snippet(prefix, version, home_url=None):
    """Put at the top of an older version's <head>. home_url=None: on the web (v/X.html, base = the app's folder);
    home_url given: run by the starter file (no base; "Use the newest" opens the file again)."""
    web = home_url is None
    js = r"""(function(){var k=%(k)s,V=%(v)s,WEB=%(web)s,VJ=%(vj)s;window.SB_PINNED={v:V};
function pin(){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
function home(){if(WEB)location.replace(location.pathname.replace(/v\/[^\/]*$/,'')+location.search);else location.reload();}
var p=pin();if(!p||p.v!==V){if(WEB){home();return;}p={v:V,from:V};}
function newest(){try{localStorage.removeItem(k)}catch(e){}home();}
var typed=0,used=0;['input','keydown'].forEach(function(e){addEventListener(e,function(){typed=Date.now()},true)});
['pointerdown','keydown','wheel','touchstart'].forEach(function(e){addEventListener(e,function(){used=Date.now()},{capture:true,passive:true})});
function busy(){if(typeof suBusy==='function'&&window.SU&&SU.cfg)return suBusy();return !document.hidden&&(Date.now()-typed<90000||Date.now()-used<180000);}
function when(){if(busy())return setTimeout(when,10000);try{if(typeof suStash==='function')suStash();if(window.SU&&SU.cfg)SU.cfg.save();}catch(e){}newest();}
function check(){fetch(VJ+(VJ.indexOf('?')<0?'?':'&')+'t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){var n=d&&d.version;
if(typeof n==='string'&&/^\d+(\.\d+){0,3}$/.test(n)&&n.localeCompare(String(p.from),undefined,{numeric:true})>0)when();}).catch(function(){});}
setTimeout(check,800);setInterval(check,1800000);addEventListener('online',check);
function bar(){if(document.getElementById('suPinBar')||!document.body)return;var d=document.createElement('div');d.id='suPinBar';d.setAttribute('role','status');
d.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#fff8e1;color:#4a3b00;border:2px solid #e0b300;border-radius:12px;padding:8px 12px;font:15px/1.4 system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.25);display:flex;gap:10px;align-items:center;flex-wrap:wrap';
var t=document.createElement('span');t.textContent='\u21a9 You went back to version '+V+'. This device stays on it until a fixed version comes out. Your things are all here.';
var b=document.createElement('button');b.type='button';b.textContent='Use the newest version';b.style.cssText='font:inherit;padding:6px 12px;border-radius:8px;border:1px solid #8a6d00;background:#fff;cursor:pointer';b.onclick=newest;
var x=document.createElement('button');x.type='button';x.textContent='\u2715';x.setAttribute('aria-label','Hide this note');x.style.cssText='font:inherit;margin-left:auto;border:0;background:none;cursor:pointer';x.onclick=function(){d.remove()};
d.appendChild(t);d.appendChild(b);d.appendChild(x);document.body.appendChild(d);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bar);else bar();})();""" % {
        'k': _js(prefix + 'pin'), 'v': _js(version), 'web': 'true' if web else 'false', 'vj': _js('version.json' if web else home_url + 'version.json')}
    return ('<base href="../">' if web else '') + '<script>/* SU-PINNED (tools/self_update) */\n' + js + '\n</script>'


def _inject_head(html, snippet):
    m = re.search(r'<head[^>]*>', html, re.I)
    assert m, 'no <head> in the page'
    return html[:m.end()] + '\n' + snippet + html[m.end():]


def prepare(site_dir, prefix):
    """At build: v/missing.html (an old version that is gone sends the device to the newest) and v/.pin, the note an
    older version gets at the top (__V__ = its number). keep_live.mjs uses v/.pin when Eric uploads (see below)."""
    vdir = os.path.join(site_dir, 'v')
    os.makedirs(vdir, exist_ok=True)
    open(os.path.join(vdir, '.pin'), 'w', encoding='utf-8').write(pin_snippet(prefix, '__V__'))
    open(os.path.join(vdir, 'missing.html'), 'w', encoding='utf-8').write(
        '<!doctype html><meta charset="utf-8"><title>Opening the newest version</title>\n'
        '<script>/* An older version that is no longer kept: this device goes back to the newest. Nothing saved is touched. */\n'
        "try{localStorage.removeItem(%s)}catch(e){}location.replace(location.pathname.replace(/v\\/[^\\/]*$/,'')+location.search);</script>\n"
        '<p>Opening the newest version…</p>\n' % _js(prefix + 'pin'))
# The older versions themselves are kept when Eric uploads, not at build: tools/self_update/keep_live.mjs (predeploy)
# downloads the version that is online right then and keeps it as v/<version>.html (newest 3, versions.json). So
# "Go back" only ever offers a version people really had, never a build that was not uploaded.


STARTER = r"""<!doctype html>
<!--
 %(title)s — the copy to keep on this computer.
 Keep this file and open it like before (double-click). Each time it opens with the internet on, it gets the newest
 version by itself from %(home)s and keeps the last two on this computer, so it also works without the internet.
 Everything you save stays in this browser, in the same place as before. Nothing is sent anywhere unless you turn on
 "Link my devices".
-->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>%(title_h)s</title></head>
<body style="font:18px/1.5 system-ui,sans-serif;color:#1d3540;background:#f4f8f9;margin:0;padding:40px 20px;text-align:center">
<p id="suL" role="status">Opening your Study Buddy…</p>
<script>
(function(){
var HOME=%(home_j)s,PFX=%(pfx_j)s,EMBV=%(ver_j)s,EMB=%(app_j)s,PIN=%(pin_j)s;
function msg(t){var e=document.getElementById('suL');if(e)e.textContent=t;}
function cmp(a,b){return String(a).localeCompare(String(b),undefined,{numeric:true});}
function okv(v){return typeof v==='string'&&/^\d+(\.\d+){0,3}$/.test(v);}
function good(h,v){return typeof h==='string'&&h.length>50000&&h.indexOf("APP_VERSION = '"+v+"'")>=0&&/<\/html>\s*$/i.test(h);}
function within(p,ms){return Promise.race([p,new Promise(function(_,no){setTimeout(function(){no(new Error('slow'))},ms)})]);}
function db(){return new Promise(function(ok,no){try{var r=indexedDB.open(PFX+'starter',1);r.onupgradeneeded=function(){r.result.createObjectStore('app')};
r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)};r.onblocked=function(){no(new Error('blocked'))};}catch(e){no(e)}});}
function get(k){return within(db().then(function(d){return new Promise(function(ok){var q=d.transaction('app').objectStore('app').get(k);
q.onsuccess=function(){d.close();ok(q.result||null)};q.onerror=function(){d.close();ok(null)};});}),5000).catch(function(){return null});}
function keep(cur,prev){return within(db().then(function(d){return new Promise(function(ok){var tx=d.transaction('app','readwrite'),s=tx.objectStore('app');
s.put(cur,'cur');if(prev)s.put(prev,'prev');tx.oncomplete=function(){d.close();ok(true)};tx.onerror=tx.onabort=function(){d.close();ok(false)};});}),8000).catch(function(){return false});}
function pin(){try{return JSON.parse(localStorage.getItem(PFX+'pin')||'null')}catch(e){return null}}
function unpin(){try{localStorage.removeItem(PFX+'pin')}catch(e){}}
function run(app,prev,pinned){var h=app.h;window.SB_LOADER={version:app.v,prev:pinned||!prev?'':prev.v,home:HOME};
if(pinned){var m=/<head[^>]*>/i.exec(h);if(m)h=h.slice(0,m.index+m[0].length)+PIN.split('__V__').join(app.v)+h.slice(m.index+m[0].length);}
document.open();document.write(h);document.close();}
Promise.all([get('cur'),get('prev')]).then(function(r){
var cur=r[0],prev=r[1],emb={v:EMBV,h:EMB};
if(prev&&!good(prev.h,prev.v))prev=null;
if(!cur||!good(cur.h,cur.v)){cur=emb;}else if(cmp(EMBV,cur.v)>0){prev=cur;cur=emb;}
var p=pin();
return within(fetch(HOME+'version.json?t='+Date.now(),{cache:'no-store'}).then(function(x){return x.json()}),8000).then(function(d){
var v=d&&d.version;if(!okv(v))return;
if(p&&p.from&&cmp(v,p.from)>0){unpin();p=null;}
if(cmp(v,cur.v)<=0)return;
msg('Getting the newest version ('+v+')… your things stay.');
return within(fetch(HOME+'index.html?t='+Date.now(),{cache:'no-store'}).then(function(x){return x.ok?x.text():null}),30000).then(function(h){
if(!good(h,v))return;var nw={v:v,h:h};return keep(nw,cur).then(function(){prev=cur;cur=nw;});});
}).catch(function(){}).then(function(){
if(p&&p.v&&prev&&prev.v===p.v&&cmp(p.v,cur.v)<0)return run(prev,null,true);
if(p&&p.v&&p.v!==cur.v)unpin();
run(cur,prev,false);});
}).catch(function(){run({v:EMBV,h:EMB},null,false);});
})();
</script>
</body></html>
"""


def make_starter(app_html, version, prefix, home_url, title):
    assert home_url.endswith('/') and (home_url.startswith('https://') or home_url.startswith('http://127.0.0.1')), 'home_url must be https'
    assert VER_RE.search(app_html) and VER_RE.search(app_html).group(1) == version
    pin = pin_snippet(prefix, '__V__', home_url).replace(_js('__V__'), _js('__V__'))
    import html as _h
    return STARTER % {'title': title.replace('--', '-'), 'title_h': _h.escape(title), 'home': home_url, 'home_j': _js(home_url), 'pfx_j': _js(prefix),
                      'ver_j': _js(version), 'app_j': _js(app_html), 'pin_j': _js(pin)}

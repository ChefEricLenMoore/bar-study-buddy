"""One-time patch (1.9.3, Eric's stability check 2026-12-17): when the device runs out of room for the app, saving used
to fail without a word and the change was lost. Now ls.set() says whether it saved, a full device gets a clear banner,
and the app asks the browser to keep its data when space is low. Same as Greg's and Jason's 1.6.1 and the family
Health Monitor 1.8.1. Applied to src/template.html, index.html and demo/index.html."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rep(t, a, b):
    assert t.count(a) == 1, (a[:70], t.count(a)); return t.replace(a, b)
OLD = "const ls = { get(k){ try { return localStorage.getItem(k) } catch(e){ return null } }, set(k,v){ try { localStorage.setItem(k,v) } catch(e){} }, del(k){ try { localStorage.removeItem(k) } catch(e){} } };"
NEW = """// Stability (Eric's check, 2026-12-17): when this device runs out of room for the app, a save used to fail without a word,
// and the change was gone the next time the app opened. Now set() says whether it saved, and a full device gets a clear banner.
const isFull = e => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
function storageFull(){ if (document.getElementById('fullBar')) return; const d = document.createElement('div'); d.id = 'fullBar'; d.setAttribute('role', 'alert');
  d.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:9999;padding:12px 14px;border-radius:10px;background:#7f1d1d;color:#fff;font:inherit;box-shadow:0 4px 18px rgba(0,0,0,.3)';
  d.innerHTML = '⚠ <b>This device is out of room for your Study Buddy, so your last change was not saved.</b> Free up some space on this device, then do it again. <button type="button" style="margin-left:8px">OK</button>';
  d.querySelector('button').onclick = () => d.remove(); (document.body || document.documentElement).appendChild(d); }
const ls = { get(k){ try { return localStorage.getItem(k) } catch(e){ return null } }, set(k,v){ try { localStorage.setItem(k,v); return true } catch(e){ if (isFull(e)) storageFull(); return false } }, del(k){ try { localStorage.removeItem(k) } catch(e){} } };
// Ask the browser to keep this app's saved data even when the device is low on space (it may otherwise clear it).
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {}); } catch(e) {}"""
for name in ('src/template.html', 'index.html', 'demo/index.html'):
    p = os.path.join(ROOT, name)
    t = open(p, encoding='utf-8').read()
    t = rep(t, OLD, NEW)
    t = rep(t, "const APP_VERSION = '1.9.2'", "const APP_VERSION = '1.9.3'")
    open(p, 'w', encoding='utf-8', newline='').write(t)
    print('patched', name)

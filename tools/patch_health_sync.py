"""One-time patch (Health Monitor 1.8.3, Eric 2026-12-17): the same sync fixes as the study page's 1.10.0 (and Greg's/Jacen's
1.7.0) in src/health/sync.js:
- b64 in pieces: past roughly 100 KB of data (photos of lists add up fast) the old one-call version stopped sync for good
  with "Maximum call stack size exceeded".
- Big data split over extra records: one storage record holds at most ~900,000 characters; bigger locked data goes in
  "parts" (own prefix, so they can never collide with the study page's), written before the main record.
- Every call to the storage server has a 60-second time limit, so a connection that never answers can't freeze sync.
Then: python3 -I src/health/build.py "what changed" and python3 -I tools/make_demo.py.
(tools/port_from_greg.py brings Greg's own version of the same fix when the Health Monitor is next re-ported from Greg's.)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from patch_study_classes import rep, OLD_B64, NEW_B64, OLD_GETPUT, NEW_GETPUT
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYNC, TPL = os.path.join(ROOT, 'src', 'health', 'sync.js'), os.path.join(ROOT, 'src', 'health', 'template.html')
FETCH = ("function syncFetch(url, o){ const ac = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => ac && ac.abort(), 60e3);\n"
         "  return Promise.race([fetch(url, Object.assign({}, o || {}, ac ? {signal: ac.signal} : {})), new Promise((ok, no) => setTimeout(() => no(new Error('no answer from the server')), 61e3))]).finally(() => clearTimeout(t)); }\n")
s = open(SYNC, encoding='utf-8').read()
if 'SYNC_PART' in s: print('already patched'); sys.exit()
s = rep(s, OLD_B64, NEW_B64)
s = rep(s, OLD_GETPUT, NEW_GETPUT.replace("'study-buddy-part:'", "'family-health-monitor-part:'").replace('(1.10.0, like', '(Health Monitor 1.8.3, like the study page\'s 1.10.0 and'))
s = rep(s, "await syncPut(k, {keys: merged, devices}, remote.time);", "await syncPut(k, {keys: merged, devices}, remote.time, false, remote.parts);")
s = rep(s, "await syncPut(ok, null, cur.time, true);", "await syncPut(ok, null, cur.time, true, cur.parts);")
s = rep(s, "function syncUrl(id){", "// every call to the storage server has a time limit, so a connection that never answers can't freeze sync (1.8.2)\n" + FETCH + "function syncUrl(id){")
n = s.count('await fetch(syncUrl('); assert n >= 4, n
s = s.replace('await fetch(syncUrl(', 'await syncFetch(syncUrl(')
assert 'fetch(syncUrl(' not in s.replace('syncFetch(syncUrl(', '')
open(SYNC, 'w', encoding='utf-8', newline='').write(s)
t = open(TPL, encoding='utf-8').read()
t = rep(t, "const APP_VERSION = '1.8.2'", "const APP_VERSION = '1.8.3'")
open(TPL, 'w', encoding='utf-8', newline='').write(t)
print('patched src/health/sync.js (' + str(n) + ' calls with a time limit) and set 1.8.3')

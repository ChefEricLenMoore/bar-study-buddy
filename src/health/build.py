"""Build the family Health Monitor (health/ folder of Paulina's Study Buddy).

Usage:  python -I src/health/build.py "what changed"   (writes health/index.html, health/sw.js and health/version.json)
It is the Study Buddy Health Monitor code, with one separate profile per person: health/?who=paulina, ?who=noah, ?who=jacen.
Settings in src/health/settings.json: home_url, idea_to (where "Send a review or suggestion" goes; empty = the person
types the address), mail_default (app, gmail, outlook, yahoo or aol) and my_email. Device linking uses the same
Firebase project as Paulina's Study Buddy (src/firebase.json) and the same firestore.rules.
"""
import datetime, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.dirname(HERE)
OUT = os.path.join(os.path.dirname(SRC), 'health'); os.makedirs(OUT, exist_ok=True)
cfg = json.load(open(os.path.join(HERE, 'settings.json'), encoding='utf-8'))
t = open(os.path.join(HERE, 'template.html'), encoding='utf-8').read()
today = datetime.date.today().isoformat()
def js(o): return json.dumps(o, ensure_ascii=False).replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
fbp = os.path.join(SRC, 'firebase.json'); fb = json.load(open(fbp)) if os.path.exists(fbp) else None
sync_part = open(os.path.join(HERE, 'sync.js'), encoding='utf-8').read().replace('/*__SYNC__*/null', js({'projectId': fb['projectId'], 'apiKey': fb['apiKey']} if fb else None))
t = t.replace('/*__SYNC_PART__*/', sync_part).replace('/*__STARTER__*/null', 'null')
t = t.replace('/*__BUILD_DATE__*/', today).replace('/*__HOME_URL__*/', cfg['home_url']).replace('/*__IDEA_TO__*/', cfg['idea_to']).replace('/*__MAIL_DEFAULT__*/', cfg.get('mail_default', 'app')).replace('/*__MY_EMAIL__*/', cfg.get('my_email', ''))
t = t.replace('/*__QRCODE__*/', open(os.path.join(SRC, 'qrcode.js'), encoding='utf-8').read().replace('</', '<\\/'))
assert '/*__' not in t, 'a placeholder was not filled in'
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(t)
import shutil   # the free on-device text reader for photos of lists (vendor/ocr, Tesseract), served as health/ocr/
shutil.copytree(os.path.join(os.path.dirname(SRC), 'vendor', 'ocr'), os.path.join(OUT, 'ocr'), dirs_exist_ok=True)
ver = re.search(r"APP_VERSION = '([^']+)'", t).group(1)
open(os.path.join(OUT, 'sw.js'), 'w', encoding='utf-8').write(open(os.path.join(HERE, 'sw.template.js'), encoding='utf-8').read().replace('__VERSION__', ver + '-' + today))
json.dump({'version': ver, 'date': today, 'notes': sys.argv[1] if len(sys.argv) > 1 else ''}, open(os.path.join(OUT, 'version.json'), 'w'))
print('health/index.html', len(t) // 1024, 'KB, version', ver)

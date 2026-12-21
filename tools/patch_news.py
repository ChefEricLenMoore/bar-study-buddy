"""📰 Daily news in Speech and alerts (Eric 2026-12-21). Run after patch_basics.py (or patch_study_basics.py).
Code: tools/news_snippet.js (shared). Usage: python3 -I tools/patch_news.py TEMPLATE KEYPREFIX [study]
KEYPREFIX: gsb_ (Greg/Jacen/standard), hm_ (Paulina's Health Monitor), sb_ (Paulina's study app, with 'study').
"""
import sys, pathlib
p, K = sys.argv[1], sys.argv[2]
study = len(sys.argv) > 3 and sys.argv[3] == 'study'
here = pathlib.Path(__file__).resolve().parent
snippet = (here / 'news_snippet.js').read_text(encoding='utf-8')
s = open(p, encoding='utf-8').read()
if 'id="spNews"' in s:
    print('already patched'); sys.exit(0)
HTML = '''      <h3>📰 Daily news</h3>
      <label class="chk"><input type="checkbox" id="spNews"> Read a few news headlines once a day, when the app first opens</label>
      <p class="small muted">Tick as many subjects as you like for a mix. Add your own too.</p>
      <div id="spNewsTopics" class="stack" style="margin-left:1.6rem"></div>
      <label>My own subjects (a comma between them) <input type="text" id="spNewsOwn" maxlength="200" placeholder="e.g. Dodgers, Ceylon cinnamon"></label>
      <label>How many headlines <select id="spNewsN"><option>3</option><option>5</option><option>8</option></select></label>
      <div class="row"><button type="button" id="spNewsNow">▶ Read the news now</button><span class="msg" id="spNewsMsg"></span></div>
      <p class="small muted">Headlines come from Google News's free public feeds. Only your subjects are sent, to look them up.</p>
'''
anchor = '      <label class="chk"><input type="checkbox" id="spChime">'
n = s.count(anchor)
if n != 1: sys.exit(f'anchor found {n} times')
s = s.replace(anchor, HTML + anchor)
if study:
    glue = f'''
const NEWS_GET = () => {{ try {{ return JSON.parse(localStorage.getItem('{K}speech') || '{{}}'); }} catch(e) {{ return {{}}; }} }};
const NEWS_SAVE = patch => {{ try {{ localStorage.setItem('{K}speech', JSON.stringify(Object.assign(NEWS_GET(), patch))); }} catch(e) {{}} }};
const NEWS_APPLY = u => {{ const c = NEWS_GET(); u.rate = +c.rate || .95; u.pitch = +c.pitch || 1; try {{ const v = c.voice && speechSynthesis.getVoices().find(x => x.voiceURI === c.voice); if (v) {{ u.voice = v; u.lang = v.lang; }} }} catch(e) {{}} }};
const NEWS_SHORT = t => String(t).split(' ').slice(0, 18).join(' '), NEWS_LOCAL = '';
'''
    anchor_js = "setTimeout(() => { try { localStorage.setItem('" + K + "boot', '0'); } catch(e) {} }, 4000);"
else:
    glue = "\nconst NEWS_GET = spGet, NEWS_SAVE = spSave, NEWS_APPLY = spApply, NEWS_SHORT = t => spShort(t), NEWS_LOCAL = '';\n"
    anchor_js = '/* Self-repair: this start worked, so reset the failed-start count. */'
i = s.find(anchor_js)
if i < 0: sys.exit('js anchor not found')
code = glue + snippet + f"\nnewsMount(); setTimeout(() => newsDaily('{K}newsDay'), 8000);\n"
s = s[:i] + code + s[i:]
open(p, 'w', encoding='utf-8').write(s)
print('patched', p)

"""Speech and alerts: a switch for everything the app can announce (Eric 2026-12-21). Run after patch_basics.py.

New switches (all OFF by default, short one-detail messages, each said once):
medicine due, low or high blood sugar, readings and meals not logged yet, appointment in an hour,
assignment or exam due tomorrow, a list someone sent me (sayAlert('shared', ...), used by shared lists).
Usage: python3 -I tools/patch_alerts_more.py path/to/template.html [KEYPREFIX]
"""
import sys
p = sys.argv[1]
K = sys.argv[2] if len(sys.argv) > 2 else 'gsb_'
s = open(p, encoding='utf-8').read()
if 'id="spMeds"' in s:
    print('already patched'); sys.exit(0)
def sub(old, new, count=1):
    global s
    n = s.count(old)
    if n != count: sys.exit(f'expected {count} of {old[:60]!r}, found {n}')
    s = s.replace(old, new)

sub('''        <label class="chk"><input type="checkbox" id="spDaily"> Daily update: a short summary of today when the app first opens each day</label>''',
'''        <label class="chk"><input type="checkbox" id="spDaily"> Daily update: a short summary of today when the app first opens each day</label>
        <label class="chk"><input type="checkbox" id="spMeds"> Say when a medicine is due</label>
        <label class="chk"><input type="checkbox" id="spSugar"> Say when a blood sugar reading is low or high</label>
        <label class="chk"><input type="checkbox" id="spLog"> Remind me to log (no breakfast by 10 AM, lunch by 2 PM, dinner by 8 PM, blood pressure by noon)</label>
        <label class="chk"><input type="checkbox" id="spAppt"> Say when an appointment is an hour away</label>
        <label class="chk"><input type="checkbox" id="spDue"> Say when an assignment or exam is due tomorrow</label>
        <label class="chk"><input type="checkbox" id="spShared"> Say when someone sends me a list</label>''')
KEYS_OLD = "['on', 'todo', 'timer', 'daily', 'chime', 'pop']"
KEYS_NEW = "['on', 'todo', 'timer', 'daily', 'meds', 'sugar', 'log', 'appt', 'due', 'shared', 'chime', 'pop']"
sub(KEYS_OLD, KEYS_NEW, 2)
sub("todo: false, timer: false, daily: false, chime: false, pop: false, apps: {}}",
    "todo: false, timer: false, daily: false, meds: false, sugar: false, log: false, appt: false, due: false, shared: false, chime: false, pop: false, apps: {}}")
js = r'''
/* Every minute: things the app can announce, each switched on separately, each said once (Eric 2026-12-21). */
const SP_SAID = 'KPspSaid';
function spOnce(id){ const d = today(); let o = {}; try { o = JSON.parse(ls.get(SP_SAID) || '{}'); } catch(e) {} if (o.d !== d) o = {d, ids: []}; if (o.ids.includes(id)) return false; o.ids.push(id); if (o.ids.length > 300) o.ids = o.ids.slice(-300); ls.set(SP_SAID, JSON.stringify(o)); return true; }
function spTick(){ const c = spGet(); if (!(c.on || c.pop)) return; const now = new Date(), d = today(), hm = n => String(n).padStart(2, '0'), hhmm = hm(now.getHours()) + ':' + hm(now.getMinutes());
  try {
    if (c.meds && typeof medDue === 'function' && S.meds) { const taken = (S.medsTaken || []).filter(t => dstr(new Date(t.when)) === d);
      S.meds.filter(m => medDue(m, d)).forEach(m => (m.times || []).forEach(t => { if (!t || t > hhmm) return; const late = (now - new Date(d + 'T' + t)) / 60000; if (late > 30) return;
        if (taken.some(x => x.med === m.id && (x.time || '') === t)) return; if (spOnce('med:' + m.id + ':' + t)) sayAlert('meds', 'Time for ' + m.name + '.'); })); }
    if (c.sugar && typeof gluLevel === 'function' && S.glucose && S.glucose.length) { const g = [...S.glucose].sort((a, b) => a.when < b.when ? 1 : -1)[0];
      if (g && Date.now() - tOf(g.when) < 30 * 60000) { const [lv, word] = gluLevel(+g.mg); if (lv !== 'good' && spOnce('glu:' + g.id)) sayAlert('sugar', 'Blood sugar ' + word.toLowerCase() + ', ' + g.mg + '.'); } }
    if (c.log) { const meals = (S.meals || []).filter(x => dstr(new Date(x.when)) === d).map(x => String(x.slot || '').toLowerCase());
      [['breakfast', '10:00'], ['lunch', '14:00'], ['dinner', '20:00']].forEach(([slot, by]) => { if (hhmm >= by && hhmm < by.replace(/^(\d\d)/, (h) => hm(+h + 2)) && !meals.includes(slot) && spOnce('log:' + slot)) sayAlert('log', 'No ' + slot + ' logged yet.'); });
      if (hhmm >= '12:00' && hhmm < '14:00' && S.bp && !S.bp.some(x => dstr(new Date(x.when)) === d) && spOnce('log:bp')) sayAlert('log', 'No blood pressure logged yet today.'); }
    if (c.appt && S.appts) S.appts.forEach(a => { const t = tOf(a.when), mins = (t - Date.now()) / 60000; if (mins > 0 && mins <= 60 && String(a.when).length > 10 && spOnce('appt:' + a.id))
      sayAlert('appt', (a.doc ? a.doc + ' visit' : 'Appointment') + ' at ' + new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) + '.'); });
    if (c.due && S.dues) { const tm = dstr(new Date(Date.now() + 864e5)); S.dues.filter(x => !x.done && x.date === tm).slice(0, 3).forEach(x => { if (spOnce('due:' + x.id)) sayAlert('due', 'Due tomorrow: ' + String(x.what || x.title || '').replace(/[.!?]+$/, '') + '.'); }); }
  } catch(e) {}
}
setInterval(spTick, 60000); setTimeout(spTick, 5000);
'''.replace('KP', K)
i = s.find('/* Self-repair: this start worked, so reset the failed-start count. */')
if i < 0: sys.exit('anchor not found (run patch_basics.py first)')
s = s[:i] + js + s[i:]
open(p, 'w', encoding='utf-8').write(s)
print('patched', p)

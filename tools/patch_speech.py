"""🔊 Speech and alerts (Eric 2026-12-22, every web copy): easy to find, the same card everywhere, shared by a person's
Study Buddy and Health Monitor, and nothing read out twice.

- A 🔊 Speech and alerts button at the top of every page (also in the Health Monitor's own bar and the ▾ menu); in Setup it is second in the list.
- The card itself comes from tools/speech/speech.js, one file for every copy: the voice first, then the switches, the news
  (new subject: World money and exchange rates; ➕ add your own subject or app).
- Paulina's Study Buddy and her own Health Monitor (?who=paulina) use one set of choices (localStorage sb_speech).
Works on Greg's/Jacen's/standard template, on Paulina's Health Monitor template and on Paulina's study page (src/template.html
and index.html). Run it again after a change to tools/speech/: it puts the current files in.
Usage: python3 -I tools/patch_speech.py FILE [FILE ...]
"""
import os, re, sys
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'speech')
def rd(n): return open(os.path.join(HERE, n), encoding='utf-8').read()
JS, CSS = rd('speech.js'), rd('speech.css')
EAR = rd('listen.js')   # 🎤 play a station by voice: right after the card's code
EAR_A, EAR_B = EAR.split('\n', 1)[0] + '\n', '// ===== end of 🎤 play a station by voice =====\n'
PHR = rd('phrases.js')   # 🎙 each station's own phrases in Windows Voice Access: only where the Study Buddy Helper is (web.js)
PHR_A, PHR_B = PHR.split('\n', 1)[0] + '\n', '// ===== end of 🎙 voice access phrases =====\n'
WX = rd('../weather/forecast.js')   # 🌤 the weather sentences: the card needs them, so they go in just before it
WX_A, WX_B = WX.split('\n', 1)[0] + '\n', '// ===== end of 🌤 forecast =====\n'
FIRST, END = JS.split('\n', 1)[0] + '\n', '// ===== end of 🔊 speech and alerts =====\n'
CSS_A, CSS_B = '/* 🔊 speech:begin */\n', '/* 🔊 speech:end */\n'
OLD = "/* ===== Speech and alerts, Help and fixes (Eric's notes 2026-12-21; every switch starts OFF) ===== */\n"
BTN = '<button type="button" id="spOpen" class="sp-open" aria-label="Speech and alerts" title="Speech and alerts: pick the voice, and what is read out loud">🔊<span class="hdr-tx"> Speech and alerts</span></button>'
FIX = r"""$('fixApp').onclick = async () => { $('fixMsg').textContent = 'Fixing… the app opens again in a moment. Your things stay.';
  try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch(e) {}
  setTimeout(() => location.reload(), 600); };
"""
NEWS = ("  {v: '%s', title: 'Speech and alerts, easy to find', items: ["
        "'🔊 Speech and alerts is now a button at the top of the app.', "
        "'Pick a voice from the list and you hear it right away. The ones that sound the most like a person come first.', "
        "'Your Study Buddy and your Health Monitor share the same choices on this device. Tick something in one and it is ticked in the other, and nothing is read twice.', "
        "'📰 Daily news: new subject, World money and exchange rates. Pick any number of headlines, or all of them; ⏹ Stop ends the reading. ➕ Add your own subjects, and your own apps under Messages from other apps.', "
        "'▶ Read the news now is on the Today page, with 📰 News topics beside it to pick what you hear.', '🕗 Pick the times for the daily update and the news: any hour of the day, or any time you add. Each time brings new headlines.', '⏰ Alarm clock: your own times and a sound, then the time, your own words or the news if you like, with Stop and Snooze.', '📍 Save your town, and every news update starts with severe weather warnings, earthquakes reported nearby, and the top local stories. It works for any town in the world. New subject: Weather news.', '👪 Family and friends\' towns: add as many as you like to hear their warnings, weather and local news too.', '🌤 A short weather line for your town, 🌙 quiet hours when nothing speaks by itself, and 🔁 Repeat that.', '💬 Show me a message: get your alerts and the news in writing on the screen, instead of or as well as out loud.', 'Everything still starts off until you turn it on.']},\n")

def patch(path):
    s = open(path, encoding='utf-8').read()
    study, family = 'id="sbSpeechCard"' in s, 'const HMP_PEOPLE' in s
    def rep(a, b, n=1):
        nonlocal s
        assert s.count(a) == n, (path, s.count(a), a[:110]); s = s.replace(a, b)
    if FIRST in s:   # already there: put the current files in
        a, b = s.index(FIRST), s.index(END) + len(END); s = s[:a] + JS + s[b:]
        if WX_A in s: a, b = s.index(WX_A), s.index(WX_B) + len(WX_B); s = s[:a] + s[b:]
        if EAR_A in s: a, b = s.index(EAR_A), s.index(EAR_B) + len(EAR_B); s = s[:a] + s[b:]
        if PHR_A in s: a, b = s.index(PHR_A), s.index(PHR_B) + len(PHR_B); s = s[:a] + s[b:]
        a = s.index(FIRST); s = s[:a] + WX + s[a:]
        a = s.index(END) + len(END); s = s[:a] + EAR + (PHR if 'id="vm"' in s else '') + s[a:]
        a, b = s.index(CSS_A), s.index(CSS_B); s = s[:a] + CSS_A + CSS + s[b:]
        open(path, 'w', encoding='utf-8').write(s); print('updated', path); return
    k = s.index('</style>'); s = s[:k] + ('' if s[k - 1] == '\n' else '\n') + CSS_A + CSS + CSS_B + s[k:]

    # ---- the card: its heading stays in the page, speech.js fills in the rest
    a = s.index('      <h2>🔊 Speech and alerts</h2>\n') + len('      <h2>🔊 Speech and alerts</h2>\n')
    m = '      <div class="notice small hidden" id="spHow"></div>\n'; b = s.index(m, a) + len(m); s = s[:a] + s[b:]

    # ---- the old code out, the shared part in
    a = s.index(OLD); m = re.compile(r"\nnewsMount\(\); setTimeout\(\(\) => newsDaily\([^\n]*\), 8000\);\n").search(s, a); old = s[a:m.end()]
    if study:
        code = WX + JS + EAR + r"""// How this copy uses it: Paulina's Health Monitor (health/?who=paulina) has the same address, so both use sb_speech.
SP.start({key: 'sb_speech', said: 'sb_spSaid', box: document.getElementById('sbSpeechCard'), row: 'chk', apps: 'both', from: 'hm_speech', healthNote: 'Study alerts are said by the Study Buddy and the Health Monitor, health alerts by the Health Monitor, while they are open.'});
window.sbSayAlert = SP.alert;
document.getElementById('spOpen').onclick = () => spOpenCard();
function spOpenCard(){ showTab('setup'); const c = document.getElementById('sbSpeechCard'), h = c.querySelector('.fold-h.folded'); if (h) h.click(); SP.show(); }
""" + FIX.replace("$('", "document.getElementById('") + r"""SP.at('daily', slot => { const n = new Date(); if (SP.get().daily) SP.alert('daily', 'Good ' + (n.getHours() < 12 ? 'morning' : n.getHours() < 17 ? 'afternoon' : 'evening') + ', it is ' + n.toLocaleDateString(undefined, {weekday: 'long', month: 'long', day: 'numeric'}) + '.', 'daily:' + slot); }, 2500);
SP.at('news', SP.newsDaily, 8000);
"""
    else:
        a2 = old.index('/* Once a day, when the app opens'); b2 = old.index('const NEWS_GET = '); keep = old[a2:b2]
        def k1(x, y, n=1):
            nonlocal keep
            assert keep.count(x) == n, (path, keep.count(x), x[:90]); keep = keep.replace(x, y)
        keep = re.sub(r" const d = today\(\); if \(ls\.get\((?:'(?:gsb|hm)_spDay'|PFX \+ 'spDay')\) === d\) return; ls\.set\((?:'(?:gsb|hm)_spDay'|PFX \+ 'spDay'), d\);", ' const d = today();', keep); assert 'spDay' not in keep, path
        k1(", parts = [];", ";"); k1("' due today.');", "' due today.', 'daily:' + slot);"); k1("/* Once a day, when the app opens: the daily update", "/* At the times picked in Speech and alerts (or when the app opens): the daily update"); k1("setTimeout(() => { const c = spGet(); if (!(c.on || c.pop) || !(c.todo || c.daily)) return;", "SP.at('daily', slot => { const c = spGet(); if (!(c.on || c.pop) || !(c.todo || c.daily)) return;"); k1("/, '') + '.'), c.daily ? 4000 : 0);", "/, '') + '.', 'todo:' + slot), c.daily ? 4000 : 0);")
        keep = re.sub(r"const SP_SAID = [^\n]*\nfunction spOnce\(id\)[^\n]*\n", '', keep); assert 'function spOnce' not in keep, path
        # "if (spOnce(id)) sayAlert(kind, text)" -> "sayAlert(kind, text, id)"
        k1("if (spOnce('med:' + m.id + ':' + t)) sayAlert('meds', 'Time for ' + m.name + '.');", "sayAlert('meds', 'Time for ' + m.name + '.', 'med:' + m.id + ':' + t);")
        k1("if (lv !== 'good' && spOnce('glu:' + g.id)) sayAlert('sugar', 'Blood sugar ' + word.toLowerCase() + ', ' + g.mg + '.');", "if (lv !== 'good') sayAlert('sugar', 'Blood sugar ' + word.toLowerCase() + ', ' + g.mg + '.', 'glu:' + g.id);")
        k1("&& !meals.includes(slot) && spOnce('log:' + slot)) sayAlert('log', 'No ' + slot + ' logged yet.');", "&& !meals.includes(slot)) sayAlert('log', 'No ' + slot + ' logged yet.', 'log:' + slot);")
        k1("=== d) && spOnce('log:bp')) sayAlert('log', 'No blood pressure logged yet today.');", "=== d)) sayAlert('log', 'No blood pressure logged yet today.', 'log:bp');")
        k1("&& String(a.when).length > 10 && spOnce('appt:' + a.id))", "&& String(a.when).length > 10)"); k1("{hour: 'numeric', minute: '2-digit'}) + '.'); });", "{hour: 'numeric', minute: '2-digit'}) + '.', 'appt:' + a.id); });")
        k1("if (spOnce('due:' + x.id)) sayAlert('due', 'Due tomorrow: ' + String(x.what || x.title || '').replace(/[.!?]+$/, '') + '.');", "sayAlert('due', 'Due tomorrow: ' + String(x.what || x.title || '').replace(/[.!?]+$/, '') + '.', 'due:' + x.id);")
        assert 'spOnce' not in keep, path
        if family: cfg = r"""// How this copy uses it. Paulina's own Health Monitor shares one set of choices with her Study Buddy (the page above this one);
// every other person's Health Monitor keeps its own.
const SP_BOTH = HMP === 'paulina';
SP.start({key: SP_BOTH ? 'sb_speech' : PFX + 'speech', said: SP_BOTH ? 'sb_spSaid' : PFX + 'spSaid', box: document.querySelector('#tab-setup .card[data-part="speech"]'), row: 'chk', apps: SP_BOTH ? 'both' : '', from: 'hm_speech'});
"""
        else: cfg = r"""// How this copy uses it: Study Buddy and the Health Monitor are one app here, so one set of choices serves both.
SP.start({key: 'gsb_speech', said: 'gsb_spSaid', box: document.querySelector('#tab-setup .card[data-part="speech"]'), row: 'chk', apps: 'both'});
"""
        code = WX + JS + EAR + cfg + r"""function spGet(){ return SP.get(); }
function spApply(u){ SP.apply(u); }
function sayAlert(kind, text, id, secs){ return SP.alert(kind, text, id, secs); }
$('spOpen').onclick = () => { go('setup', 'speech'); SP.show(); };
""" + FIX + keep + "SP.at('news', SP.newsDaily, 8000);\n"
    s = s[:a] + code + s[a + len(old):]

    # ---- 🔊 at the top, in the ▾ menu and higher in Setup
    if study:
        rep('      <div class="about-wrap" id="aboutWrap">', '      ' + BTN + '\n      <div class="about-wrap" id="aboutWrap">')
        # its card leaves the bottom row of Setup and comes first
        a = s.index('    <div class="card stack" id="sbSpeechCard">'); b = s.index('    </div>\n', a) + len('    </div>\n'); card = s[a:b]; s = s[:a] + s[b:]
        rep('  <div class="card stack" id="crsCfgCard"', card.replace('    <div class="card stack" id="sbSpeechCard">', '  <div class="card stack" id="sbSpeechCard" style="margin-bottom:1rem">').replace('    </div>\n', '  </div>\n') + '  <div class="card stack" id="crsCfgCard"')
        rep('<button type="button" role="menuitem" data-am="setup">⚙ Settings</button>', '<button type="button" role="menuitem" data-am="speech">🔊 Speech and alerts</button><button type="button" role="menuitem" data-am="setup">⚙ Settings</button>')
        rep("m.querySelectorAll('[data-am]').forEach(x => x.onclick = () => { close(); const a = x.dataset.am;", "m.querySelectorAll('[data-am]').forEach(x => x.onclick = () => { close(); const a = x.dataset.am; if (a === 'speech') return spOpenCard();")
        n = "typeof window.sbSayAlert === 'function' && document.getElementById('spShared') ? "
        rep(n + "t => window.sbSayAlert('shared', t) : null", n + "t => window.sbSayAlert('shared', t, 'shared:' + t, 300) : null")
    else:
        if family: rep('    <span class="pill" id="hdrTimer" title="Study timer">⏱ Not studying</span>\n', '    <span class="pill" id="hdrTimer" title="Study timer">⏱ Not studying</span>\n    ' + BTN + '\n')
        else: rep('    <div class="about-wrap" id="aboutWrap">', '    ' + BTN + '\n    <div class="about-wrap" id="aboutWrap">')
        rep('        <button type="button" role="menuitem" data-am="setup:look">⚙ Settings</button>\n', '        <button type="button" role="menuitem" data-am="setup:speech">🔊 Speech and alerts</button>\n        <button type="button" role="menuitem" data-am="setup:look">⚙ Settings</button>\n')
        rep('    <button data-part="speech"><span>🔊</span>Speech and alerts</button>\n', '')
        m = re.search(r'<div class="subnav" data-sub="setup">\n    <button data-part="[^\n]*\n', s); s = s[:m.end()] + '    <button data-part="speech"><span>🔊</span>Speech and alerts</button>\n' + s[m.end():]
        rep('<div class="hm-right"><button type="button" data-hmgo="report"', '<div class="hm-right"><button type="button" id="hmSpeech" title="Pick the voice, and what is read out loud">🔊 Speech and alerts</button><button type="button" data-hmgo="report"')
        rep("  $('hmTerms').onclick = ", "  $('hmSpeech').onclick = () => { go('setup', 'speech'); SP.show(); };\n  $('hmTerms').onclick = ")
        n = "typeof sayAlert === 'function' && typeof spGet === 'function' ? "
        rep(n + "t => sayAlert('shared', t) : null", n + "t => sayAlert('shared', t, 'shared:' + t, 300) : null")
    # ---- ▶ Read the news now on the Today page: one short line (also on the Health Monitor's own Home and Today)
    if study: rep('<section class="tab" id="tab-today" role="tabpanel">\n', '<section class="tab" id="tab-today" role="tabpanel">\n  <div data-sptoday></div>\n')
    else:
        m = re.search(r'  <div class="card hello">[^\n]*\n', s); s = s[:m.end()] + '  <div data-sptoday></div>\n' + s[m.end():]
        rep('  <div class="subnav" data-sub="health">\n', '  <div data-sptoday id="spHmToday"></div>\n  <div class="subnav" data-sub="health">\n')
        rep("function hmRender(){ if (!$('hmBar')) return;", "function hmRender(){ if (!$('hmBar')) return; $('spHmToday').style.display = ['home', 'today'].includes(hmTabId) && !['settings', 'report'].includes(hmView) ? '' : 'none';")
    # ---- lectures read aloud use the picked voice too
    if not family: rep("const u = new SpeechSynthesisUtterance(parts[i++]); u.rate = .95;", "const u = SP.apply(new SpeechSynthesisUtterance(parts[i++]));")

    v, was = ('1.16.0', '1.15.0') if study else ('1.13.0', '1.11.1') if family else ('1.15.0', '1.13.0')
    rep("APP_VERSION = '%s'" % was, "APP_VERSION = '%s'" % v); rep("const APP_NEWS = [\n", "const APP_NEWS = [\n" + NEWS % v)
    open(path, 'w', encoding='utf-8').write(s); print('patched', path, v)

if __name__ == '__main__':
    for f in sys.argv[1:]: patch(f)

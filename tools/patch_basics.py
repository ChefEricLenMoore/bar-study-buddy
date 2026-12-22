"""Every-app basics from Eric's Offline Notes (2026-12-21), for Study Buddy copies built from this template.

- Setup > Speech and alerts: read things out loud (to-dos due today, study timer, a daily update),
  pick the voice, speed and pitch, a short on/off sound, pop-up notifications. Everything starts OFF.
- Setup > Help and fixes: help links (Word dictation commands, Windows Voice Access, iPhone/iPad and Mac
  Voice Control, Android Voice Access) and a Fix my app button (clears a stuck update, keeps your things).
- Self-repair: if the app fails to start twice in a row, it clears its saved update files and reloads once.
- Install button stays hidden on a device where the app is already installed, even in a browser tab.

Usage: python3 -I tools/patch_basics.py path/to/template.html [KEYPREFIX]
KEYPREFIX defaults to gsb_ (Greg's, Jacen's, standard).
"""
import re, sys

p = sys.argv[1]
K = sys.argv[2] if len(sys.argv) > 2 else 'gsb_'
s = open(p, encoding='utf-8').read()
if 'id="spOn"' in s:
    print('already patched'); sys.exit(0)

def sub1(old, new):
    global s
    n = s.count(old)
    if n != 1:
        sys.exit(f'expected one match for {old[:70]!r}, found {n}')
    s = s.replace(old, new)

# 1. Self-repair guard: first thing in <head>, plain JS so it runs even if the app script breaks.
sub1('<head>\n<meta charset="utf-8">', '''<head>
<meta charset="utf-8">
<script>/* Self-repair: two failed starts in a row = clear saved update files, reload once. Your things stay. */
(function(){try{var k='KP'+'boot',n=+(localStorage.getItem(k)||0);localStorage.setItem(k,String(n+1));
if(n>=2&&!sessionStorage.getItem('KPrepaired'))
/* only when the app's own address answers: with no internet the saved copy is all there is, so it is kept */
fetch(location.pathname.replace(/(v[/])?[^/]*$/,'')+'version.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(){sessionStorage.setItem('KPrepaired','1');localStorage.setItem(k,'0');
var go=function(){location.reload()},w=[];
if(navigator.serviceWorker)w.push(navigator.serviceWorker.getRegistrations().then(function(r){return Promise.all(r.map(function(x){return x.unregister()}))}));
if(window.caches)w.push(caches.keys().then(function(ks){return Promise.all(ks.map(function(x){return caches.delete(x)}))}));
return Promise.all(w).then(go,go);}).catch(function(){});}catch(e){}})();
</script>'''.replace('KP', K))

# 2. Setup menu entries and cards.
sub1('    <button data-part="about"><span>ℹ️</span>About and updates</button>\n  </div>',
     '    <button data-part="speech"><span>🔊</span>Speech and alerts</button>\n'
     '    <button data-part="help"><span>❓</span>Help and fixes</button>\n'
     '    <button data-part="about"><span>ℹ️</span>About and updates</button>\n  </div>')
cards = '''    <div class="card stack" data-part="speech">
      <h2>🔊 Speech and alerts</h2>
      <p class="small muted">Everything here starts off. Turn on only what you want. Saved on this device only.</p>
      <label class="chk"><input type="checkbox" id="spOn"> Read things out loud</label>
      <div id="spMore" class="stack" style="margin-left:1.6rem">
        <label>Voice <select id="spVoice"><option value="">The device's normal voice</option></select></label>
        <label>Speed <input type="range" id="spRate" min="0.6" max="1.4" step="0.05" value="0.95" aria-label="Speaking speed"></label>
        <label>Pitch <input type="range" id="spPitch" min="0.6" max="1.4" step="0.05" value="1" aria-label="Voice pitch"></label>
        <div class="row"><button type="button" id="spTest">▶ Try this voice</button></div>
        <p class="small muted">Tip: voices with "Natural" or "Online" in the name (Edge on Windows) or "Enhanced" (iPhone, Mac) sound the most like a person.</p>
        <label class="chk"><input type="checkbox" id="spTodo"> Read my to-dos due today (once a day, when the app opens)</label>
        <label class="chk"><input type="checkbox" id="spTimer"> Say when a study timer starts and stops</label>
        <label class="chk"><input type="checkbox" id="spDaily"> Daily update: a short summary of today when the app first opens each day</label>
      </div>
      <label class="chk"><input type="checkbox" id="spChime"> Play a short sound when a switch here is turned on or off</label>
      <label class="chk"><input type="checkbox" id="spPop"> Pop-up notifications for the same alerts</label>
      <p class="msg" id="spMsg"></p>
      <h3>Messages from other apps</h3>
      <p class="small muted">Tick the ones you want read out. An app in the browser can't open other apps' messages itself, so ticking one shows the short steps to have this device read them.</p>
      <div class="stack" id="spApps">
        <label class="chk"><input type="checkbox" data-spapp="windows"> Windows notifications</label>
        <label class="chk"><input type="checkbox" data-spapp="facebook"> Facebook and Messenger</label>
        <label class="chk"><input type="checkbox" data-spapp="whatsapp"> WhatsApp</label>
        <label class="chk"><input type="checkbox" data-spapp="signal"> Signal</label>
        <label class="chk"><input type="checkbox" data-spapp="telegram"> Telegram</label>
        <label class="chk"><input type="checkbox" data-spapp="zangi"> Zangi</label>
        <label class="chk"><input type="checkbox" data-spapp="tiktok"> TikTok</label>
        <label class="chk"><input type="checkbox" data-spapp="other"> Other social apps</label>
      </div>
      <div class="notice small hidden" id="spHow"></div>
    </div>
    <div class="card stack" data-part="help">
      <h2>❓ Help and fixes</h2>
      <h3>Talk to your computer instead of typing</h3>
      <ul class="small">
        <li><a href="https://support.microsoft.com/en-us/office/dictate-help-171a9efd-a810-4f76-84b6-7bde8e5db642" target="_blank" rel="noopener">Word Dictate: what you can say</a> (for example "new line", "new paragraph", "delete that", "bold that")</li>
        <li><a href="https://support.microsoft.com/en-us/topic/voice-access-command-list-dac0f091-87ce-454d-8d57-bef38d3d8563" target="_blank" rel="noopener">Windows Voice Access: run the whole computer by voice</a> (for example "click Save", "press Control S"). This is how people who can't type use Windows.</li>
        <li><a href="https://support.apple.com/en-us/111778" target="_blank" rel="noopener">iPhone and iPad Voice Control</a></li>
        <li><a href="https://support.apple.com/guide/mac-help/use-voice-control-mh40719/mac" target="_blank" rel="noopener">Mac Voice Control</a></li>
        <li><a href="https://support.google.com/accessibility/android/answer/6151848" target="_blank" rel="noopener">Android Voice Access</a></li>
      </ul>
      <p class="small muted">Saving by voice: in Word, Dictate types words and does not save. Turn on AutoSave (top left of Word), or with Voice Access say "press Control S".</p>
      <h3>If the app acts up</h3>
      <p class="small">Fix my app clears a stuck update and opens the newest version. Your lists, notes and health numbers stay.</p>
      <div class="row"><button type="button" id="fixApp">🛠 Fix my app</button><span class="msg" id="fixMsg"></span></div>
    </div>
    <div class="card" data-part="about">
      <h2>About</h2>'''
sub1('    <div class="card" data-part="about">\n      <h2>About</h2>', cards)

# 3. speak() uses the chosen voice.
sub1("function speak(t){ try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = .95; speechSynthesis.speak(u); return true; } catch(e) { return false; } }",
     "function speak(t){ try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); spApply(u); speechSynthesis.speak(u); return true; } catch(e) { return false; } }")

# 4. Timer hooks.
m = re.search(r"(function timerStart\(classId\)\{ if \(timerOn\(\)\) return false; ls\.set\((?:'gsb_timer'|PFX \+ 'timer'), [^;]*\); timerDraw\(\);) return true; \}", s)
if not m: sys.exit('timerStart not found')
s = s[:m.start()] + m.group(1) + " sayAlert('timer', 'Study timer started.'); return true; }" + s[m.end():]
m = re.search(r"function timerStop\(\)\{ const t = timerGet\(\); if \(!t\) return 0; ls\.del\((?:'gsb_timer'|PFX \+ 'timer')\); const min = Math\.round\(\(Date\.now\(\) - t\.start\) / 60000\);", s)
if not m: sys.exit('timerStop not found')
s = s[:m.end()] + " sayAlert('timer', 'Study timer stopped after ' + min + (min === 1 ? ' minute.' : ' minutes.'));" + s[m.end():]

# 5. Install: remember an installed device.
inst_old = "function instShow(){ const show = HOSTED && !INSTALLED;"
sub1(inst_old, "function instShow(){ if (INSTALLED) ls.set('KPinstalled', '1'); const show = HOSTED && !INSTALLED && ls.get('KPinstalled') !== '1';".replace('KP', K))
sub1("window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEvt = e; instShow(); });",
     "window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEvt = e; ls.del('KPinstalled'); instShow(); });".replace('KP', K))
sub1("window.addEventListener('appinstalled', () => { instEvt = null; $('instBar').classList.add('hidden');",
     "window.addEventListener('appinstalled', () => { instEvt = null; ls.set('KPinstalled', '1'); instShow(); $('instBar').classList.add('hidden');".replace('KP', K))
s = s.replace("done: () => INSTALLED, when: () => HOSTED}", "done: () => INSTALLED || ls.get('KPinstalled') === '1', when: () => HOSTED}".replace('KP', K), 1)

# 6. The settings code, at the end of the main script.
js = r'''
/* ===== Speech and alerts, Help and fixes (Eric's notes 2026-12-21; every switch starts OFF) ===== */
const SP_KEY = 'KPspeech';
function spGet(){ try { return Object.assign({on: false, voice: '', rate: .95, pitch: 1, todo: false, timer: false, daily: false, chime: false, pop: false, apps: {}}, JSON.parse(ls.get(SP_KEY) || '{}')); } catch(e) { return {on: false}; } }
function spApply(u){ const c = spGet(); u.rate = +c.rate || .95; u.pitch = +c.pitch || 1; try { const v = c.voice && speechSynthesis.getVoices().find(x => x.voiceURI === c.voice); if (v) { u.voice = v; u.lang = v.lang; } } catch(e) {} }
function spChime(up){ if (!spGet().chime) return; try { const A = window.AudioContext || window.webkitAudioContext, a = new A(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = up ? 880 : 440; g.gain.setValueAtTime(.12, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .25); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .26); } catch(e) {} }
/* Spoken alerts stay short (Eric 2026-12-21): one sentence, one detail, never a folder, file path or web address. */
function spShort(t){ t = String(t || '').replace(/https?:\/\/\S+/g, ' ').replace(/[A-Za-z]:\\\S*/g, ' ').replace(/(^|\s)\/(?:[\w.-]+\/)+[\w.-]*/g, ' ').replace(/\S+\.(?:docx?|xlsx?|pdf|txt|html?|jpe?g|png|md)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const ps = t.split(/(?<=[.!?])\s+/); let o = ps[0] || '', i = 1; while (i < ps.length && /\b(Dr|Mr|Mrs|Ms|St|Jr|Sr|No|vs)\.$/i.test(o)) o += ' ' + ps[i++]; t = o; const w = t.split(' '); if (w.length > 14) t = w.slice(0, 14).join(' ').replace(/[,;:]$/, '') + '.'; return t; }
function sayAlert(kind, text){ const c = spGet(); if (!c[kind]) return; text = spShort(text); if (!text) return; if (c.on) speak(text);
  if (c.pop && 'Notification' in window && Notification.permission === 'granted') { try { new Notification(document.title || 'Study Buddy', {body: text}); } catch(e) {} } }
function spVoices(){ const sel = $('spVoice'); if (!sel || !window.speechSynthesis) return; const c = spGet(), vs = speechSynthesis.getVoices();
  sel.innerHTML = '<option value="">The device\'s normal voice</option>' + vs.map(v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join(''); sel.value = c.voice || ''; }
function spDraw(){ const c = spGet(); if (!$('spOn')) return;
  ['on', 'todo', 'timer', 'daily', 'chime', 'pop'].forEach(k => { $('sp' + k[0].toUpperCase() + k.slice(1)).checked = !!c[k]; });
  $('spRate').value = c.rate; $('spPitch').value = c.pitch; $('spMore').classList.toggle('fold-hid', false); spVoices(); }
function spSave(patch){ ls.set(SP_KEY, JSON.stringify(Object.assign(spGet(), patch))); }
(function spWire(){ if (!$('spOn')) return;
  ['on', 'todo', 'timer', 'daily', 'chime', 'pop'].forEach(k => { const b = $('sp' + k[0].toUpperCase() + k.slice(1)); b.onchange = async () => {
    if (k === 'pop' && b.checked) { if (!('Notification' in window)) { b.checked = false; $('spMsg').textContent = 'This browser cannot show pop-ups.'; return; }
      const r = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission(); if (r !== 'granted') { b.checked = false; $('spMsg').textContent = 'Pop-ups are blocked for this app. Allow notifications in the browser settings, then try again.'; return; } }
    spSave({[k]: b.checked}); spChime(b.checked); $('spMsg').textContent = b.checked ? '✓ On.' : 'Off.'; }; });
  $('spVoice').onchange = () => spSave({voice: $('spVoice').value});
  $('spRate').oninput = () => spSave({rate: +$('spRate').value}); $('spPitch').oninput = () => spSave({pitch: +$('spPitch').value});
  $('spTest').onclick = () => { if (!speak('Hello. This is how I will sound when I read things out loud.')) $('spMsg').textContent = 'This browser cannot read out loud.'; };
  const spHow = () => { const ua = navigator.userAgent, on = [...document.querySelectorAll('[data-spapp]')].filter(b => b.checked).map(b => b.parentNode.textContent.trim());
    const box = $('spHow'); box.classList.toggle('hidden', !on.length); if (!on.length) return;
    const how = /iPhone|iPad/.test(ua) ? 'On this iPhone or iPad: Settings › Notifications › Announce Notifications › turn it on, then pick each app (it reads them through AirPods or CarPlay).'
      : /Android/.test(ua) ? 'On this Android phone: Settings › Accessibility › TalkBack (reads everything), or install Google\'s Voice Access. Samsung: Settings › Accessibility › Hearing enhancements › Speak notifications if your phone has it.'
      : /Mac/.test(ua) ? 'On this Mac: System Settings › Accessibility › Spoken Content › turn on "Speak announcements".'
      : 'On this Windows computer: press Windows + Control + Enter to start Narrator; it reads notifications as they pop up. To start it with Windows: Settings › Accessibility › Narrator.';
    box.innerHTML = '<b>To hear ' + esc(on.join(', ')) + ':</b> ' + esc(how); };
  document.querySelectorAll('[data-spapp]').forEach(b => { b.checked = !!(spGet().apps || {})[b.dataset.spapp]; b.onchange = () => { const a = Object.assign({}, spGet().apps || {}); a[b.dataset.spapp] = b.checked; spSave({apps: a}); spChime(b.checked); spHow(); }; });
  spHow();
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = spVoices;
  spDraw();
  $('fixApp').onclick = async () => { $('fixMsg').textContent = 'Fixing… the app opens again in a moment. Your things stay.';
    try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch(e) {}
    setTimeout(() => location.reload(), 600); };
})();
/* Once a day, when the app opens: the daily update and to-dos due today (only if switched on). */
setTimeout(() => { const c = spGet(); if (!(c.on || c.pop) || !(c.todo || c.daily)) return; const d = today(); if (ls.get('KPspDay') === d) return; ls.set('KPspDay', d);
  const due = openTodos().filter(x => x.i.due && x.i.due <= d), parts = [];
  const n = new Date(), hi = 'Good ' + (n.getHours() < 12 ? 'morning' : n.getHours() < 17 ? 'afternoon' : 'evening');
  if (c.daily) sayAlert('daily', hi + ', ' + (due.length || 'no') + ' to-do' + (due.length === 1 ? '' : 's') + ' due today.');
  if (c.todo && due.length) setTimeout(() => sayAlert('todo', 'Next to-do: ' + String(due[0].i.text).replace(/[.!?]+$/, '') + '.'), c.daily ? 4000 : 0);
}, 2500);
/* Self-repair: this start worked, so reset the failed-start count. */
setTimeout(() => ls.set('KPboot', '0'), 4000);
'''.replace('KP', K)
idx = s.rfind('</script>\n<div id="exBig"')
if idx < 0:
    idx = s.rfind('</script>')
s = s[:idx] + js + s[idx:]
open(p, 'w', encoding='utf-8').write(s)
print('patched', p)

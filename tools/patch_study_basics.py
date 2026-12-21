"""Paulina's study app: the same Speech and alerts, Help and fixes, self-repair and Install fix as the
Health Monitors (tools/patch_basics.py is the source of the two Setup cards). Everything starts OFF.
Usage: python3 -I tools/patch_study_basics.py src/template.html  (and index.html)
"""
import re, sys, pathlib
here = pathlib.Path(__file__).resolve().parent
src = (here / 'patch_basics.py').read_text(encoding='utf-8')
cards = re.search(r"cards = '''(.*?)    <div class=\"card\" data-part=\"about\">", src, re.S).group(1)
guard = re.search(r"sub1\('<head>\\n<meta charset=\"utf-8\">', '''(.*?)'''\.replace", src, re.S).group(1).replace('KP', 'sb_')
cards = cards.replace(' data-part="speech"', ' id="sbSpeechCard"').replace(' data-part="help"', ' id="sbHelpCard"')

p = sys.argv[1]
s = open(p, encoding='utf-8').read()
if 'id="spOn"' in s:
    print('already patched'); sys.exit(0)
def sub1(old, new):
    global s
    n = s.count(old)
    if n != 1: sys.exit(f'expected one match for {old[:60]!r}, found {n}')
    s = s.replace(old, new)

sub1('<head>\n<meta charset="utf-8">', guard)
sub1('      </div></details>\n    </div>\n</div>\n</section>',
     '      </div></details>\n    </div>\n</div>\n<div class="grid two" style="margin-top:1rem">\n' + cards + '</div>\n</section>')
sub1("function instShow(){ document.querySelectorAll('[data-inst]').forEach(b => b.classList.toggle('hidden', !HOSTED || INSTALLED)); }",
     "function instShow(){ try { if (INSTALLED) localStorage.setItem('sb_installed', '1'); } catch(e) {} const done = INSTALLED || localStorage.getItem('sb_installed') === '1'; document.querySelectorAll('[data-inst]').forEach(b => b.classList.toggle('hidden', !HOSTED || done)); }\n"
     "window.addEventListener('appinstalled', () => { try { localStorage.setItem('sb_installed', '1'); } catch(e) {} instShow(); });\n"
     "window.addEventListener('beforeinstallprompt', () => { try { localStorage.removeItem('sb_installed'); } catch(e) {} instShow(); });")
js = r'''
/* ===== Speech and alerts, Help and fixes (Eric's notes 2026-12-21; every switch starts OFF) ===== */
(function(){
  const $s = id => document.getElementById(id), KEY = 'sb_speech';
  const esc2 = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const get = () => { try { return Object.assign({on: false, voice: '', rate: .95, pitch: 1, daily: false, shared: false, chime: false, pop: false, apps: {}}, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e) { return {on: false, apps: {}}; } };
  const save = patch => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(get(), patch))); } catch(e) {} };
  const say = t => { try { speechSynthesis.cancel(); const c = get(), u = new SpeechSynthesisUtterance(t); u.rate = +c.rate || .95; u.pitch = +c.pitch || 1; const v = c.voice && speechSynthesis.getVoices().find(x => x.voiceURI === c.voice); if (v) { u.voice = v; u.lang = v.lang; } speechSynthesis.speak(u); return true; } catch(e) { return false; } };
  const chime = up => { if (!get().chime) return; try { const A = window.AudioContext || window.webkitAudioContext, a = new A(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = up ? 880 : 440; g.gain.setValueAtTime(.12, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .25); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .26); } catch(e) {} };
  const spShort = (t) => { t = String(t || '').replace(/https?:\/\/\S+/g, ' ').replace(/[A-Za-z]:\\\S*/g, ' ').replace(/(^|\s)\/(?:[\w.-]+\/)+[\w.-]*/g, ' ').replace(/\S+\.(?:docx?|xlsx?|pdf|txt|html?|jpe?g|png|md)\b/gi, ' ').replace(/\s+/g, ' ').trim(); const ps = t.split(/(?<=[.!?])\s+/); let o = ps[0] || '', i = 1; while (i < ps.length && /\b(Dr|Mr|Mrs|Ms|St|Jr|Sr|No|vs)\.$/i.test(o)) o += ' ' + ps[i++]; t = o; const w = t.split(' '); if (w.length > 14) t = w.slice(0, 14).join(' ').replace(/[,;:]$/, '') + '.'; return t; };  // short: one sentence, one detail, no folder or file paths (Eric 2026-12-21)
  window.sbSayAlert = (kind, text) => { const c = get(); if (!c[kind]) return; text = spShort(text); if (!text) return; if (c.on) say(text); if (c.pop && 'Notification' in window && Notification.permission === 'granted') { try { new Notification(document.title || 'Study Buddy', {body: text}); } catch(e) {} } };
  if (!$s('spOn')) return;
  ['spTodo', 'spTimer'].forEach(id => { const b = $s(id); if (b) b.closest('label').remove(); });   // this app has no to-do list or study timer
  const voices = () => { const sel = $s('spVoice'); if (!window.speechSynthesis) return; sel.innerHTML = '<option value="">The device\'s normal voice</option>' + speechSynthesis.getVoices().map(v => `<option value="${esc2(v.voiceURI)}">${esc2(v.name)} (${esc2(v.lang)})</option>`).join(''); sel.value = get().voice || ''; };
  if (!$s('spShared')) $s('spDaily').closest('label').insertAdjacentHTML('afterend', '<label class="chk"><input type="checkbox" id="spShared"> Say when someone sends me a list</label>');
  const c0 = get(); ['on', 'daily', 'shared', 'chime', 'pop'].forEach(k => { const b = $s('sp' + k[0].toUpperCase() + k.slice(1)); b.checked = !!c0[k];
    b.onchange = async () => { if (k === 'pop' && b.checked) { if (!('Notification' in window)) { b.checked = false; $s('spMsg').textContent = 'This browser cannot show pop-ups.'; return; }
      const r = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission(); if (r !== 'granted') { b.checked = false; $s('spMsg').textContent = 'Pop-ups are blocked for this app. Allow notifications in the browser settings, then try again.'; return; } }
      save({[k]: b.checked}); chime(b.checked); $s('spMsg').textContent = b.checked ? '✓ On.' : 'Off.'; }; });
  $s('spRate').value = c0.rate; $s('spPitch').value = c0.pitch; voices(); if (window.speechSynthesis) speechSynthesis.onvoiceschanged = voices;
  $s('spVoice').onchange = () => save({voice: $s('spVoice').value}); $s('spRate').oninput = () => save({rate: +$s('spRate').value}); $s('spPitch').oninput = () => save({pitch: +$s('spPitch').value});
  $s('spTest').onclick = () => { if (!say('Hello. This is how I will sound when I read things out loud.')) $s('spMsg').textContent = 'This browser cannot read out loud.'; };
  const how = () => { const ua = navigator.userAgent, on = [...document.querySelectorAll('[data-spapp]')].filter(b => b.checked).map(b => b.parentNode.textContent.trim()), box = $s('spHow');
    box.classList.toggle('hidden', !on.length); if (!on.length) return;
    const t = /iPhone|iPad/.test(ua) ? 'On this iPhone or iPad: Settings › Notifications › Announce Notifications › turn it on, then pick each app (it reads them through AirPods or CarPlay).'
      : /Android/.test(ua) ? 'On this Android phone: Settings › Accessibility › TalkBack (reads everything), or install Google\'s Voice Access. Samsung: Settings › Accessibility › Hearing enhancements › Speak notifications if your phone has it.'
      : /Mac/.test(ua) ? 'On this Mac: System Settings › Accessibility › Spoken Content › turn on "Speak announcements".'
      : 'On this Windows computer: press Windows + Control + Enter to start Narrator; it reads notifications as they pop up. To start it with Windows: Settings › Accessibility › Narrator.';
    box.innerHTML = '<b>To hear ' + esc2(on.join(', ')) + ':</b> ' + esc2(t); };
  document.querySelectorAll('[data-spapp]').forEach(b => { b.checked = !!(get().apps || {})[b.dataset.spapp]; b.onchange = () => { const a = Object.assign({}, get().apps || {}); a[b.dataset.spapp] = b.checked; save({apps: a}); chime(b.checked); how(); }; });
  how();
  $s('fixApp').onclick = async () => { $s('fixMsg').textContent = 'Fixing… the app opens again in a moment. Your things stay.';
    try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch(e) {}
    setTimeout(() => location.reload(), 600); };
  setTimeout(() => { const c = get(); if (!c.daily || !(c.on || c.pop)) return; const n = new Date(), d = n.toDateString(); if (localStorage.getItem('sb_spDay') === d) return; localStorage.setItem('sb_spDay', d);
    sbSayAlert('daily', 'Good ' + (n.getHours() < 12 ? 'morning' : n.getHours() < 17 ? 'afternoon' : 'evening') + ', it is ' + n.toLocaleDateString(undefined, {weekday: 'long', month: 'long', day: 'numeric'}) + '.'); }, 2500);
})();
setTimeout(() => { try { localStorage.setItem('sb_boot', '0'); } catch(e) {} }, 4000);
'''
i = s.find('</script>', s.find("function instShow(){"))
s = s[:i] + js + s[i:]
# Long voice names (Windows) must not widen the page on small phones.
fit = '#sbSpeechCard,#sbHelpCard{min-width:0;overflow-wrap:anywhere}#sbSpeechCard select,#sbSpeechCard input:not([type=checkbox]):not([type=radio]){max-width:100%;min-width:0;box-sizing:border-box}'
if fit not in s:
    i = s.index('</style>'); s = s[:i] + fit + s[i:]
open(p, 'w', encoding='utf-8').write(s)
print('patched', p)

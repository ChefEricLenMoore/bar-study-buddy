"""One-time patch (1.9.1, Eric 2026-12-16): an install page for the study app at <address>/?install, for the link in
Paulina's install email (phone, laptop, tablet). Same idea as Greg's 7f52336: where the browser can install by itself,
the big button installs in one tap; elsewhere (iPhone/iPad, Firefox, Samsung without a prompt) it shows that browser's
steps, big, with an arrow toward the menu. Applied to src/template.html and index.html."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rep(t, a, b, n=1):
    assert t.count(a) == n, (a[:70], t.count(a)); return t.replace(a, b)
CSS = """/* Install page (?install), 1.9.1 */
#instPage{position:fixed;inset:0;z-index:2000;background:var(--bg);color:var(--text);overflow:auto;display:flex;align-items:center;justify-content:center;padding:1.2rem}
#instPage.hidden{display:none}.ip-box{max-width:520px;width:100%;text-align:center;display:flex;flex-direction:column;gap:1rem;align-items:center}
.ip-box h1{font-size:2rem;margin:.2rem 0}.ip-lead{font-size:1.3rem;margin:0}.ip-btn{font-size:1.4rem;min-height:72px;width:100%;border-radius:18px}
.ip-steps{font-size:1.25rem;text-align:left;width:100%;background:var(--card);color:var(--text);border:2px solid var(--brand);border-radius:16px;padding:1rem 1.2rem}.ip-steps li{margin:.6rem 0}
@keyframes ipBob{50%{transform:translateY(-10px)}}.ip-arrow{position:fixed;font-size:3.2rem;color:var(--brand);animation:ipBob 1s infinite;z-index:2001}.ip-arrow.top{top:4px}.ip-arrow.bottom{bottom:4px}.ip-arrow.right{right:14px}.ip-arrow.center{left:calc(50% - 1.2rem)}
@media (prefers-reduced-motion:reduce){.ip-arrow{animation:none}}html.calm .ip-arrow{animation:none}
.ip-small{font-size:1rem;color:var(--muted)}.ip-skip{font-size:1.05rem;min-height:44px;background:none;border:0;color:var(--brand);text-decoration:underline}
"""
HTML = """<div class="hidden" id="instPage" role="dialog" aria-modal="true" aria-labelledby="ipH">
  <div class="ip-box">
    <img src="icon-192.png" alt="" width="96" height="96" style="border-radius:22px">
    <h1 id="ipH">Hi Paulina! 👋</h1>
    <p class="ip-lead" id="ipLead">Let's put Study Buddy on this device.</p>
    <button class="primary ip-btn" id="ipGo">📲 Install Study Buddy</button>
    <div id="ipSteps" class="ip-steps hidden"></div>
    <div id="ipArrow" class="hidden" aria-hidden="true"></div>
    <p class="ip-small" id="ipNote">Free · small · works without internet · your flashcards and Health Monitor in one app. Do this once on each device: phone, laptop and tablet.</p>
    <button class="ip-skip" id="ipSkip">Just open it here instead</button>
  </div>
</div>
"""
JS = """// Install page (1.9.1, Eric 2026-12-16): the link in the install email (.../?install) opens one big Install button.
(() => { let evt = null; const q = new URLSearchParams(location.search); if (!q.has('install') || !/^https?:$/.test(location.protocol)) return;
  const $i = id => document.getElementById(id), inst = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const where = () => { const u = navigator.userAgent; if (/iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    if (/SamsungBrowser/.test(u)) return 'samsung'; if (/Android/.test(u)) return /Firefox/.test(u) ? 'androidff' : 'android'; if (/Firefox/.test(u)) return 'ff'; if (/Safari/.test(u) && !/Chrome|Edg/.test(u)) return 'mac'; return 'desktop'; };
  const STEPS = {
    android: ['Tap <b>⋮</b> (three dots, top right of Chrome).', 'Tap <b>Install app</b> or <b>Add to Home screen</b>.', 'Tap <b>Install</b>. The Study Buddy icon appears on your home screen.'],
    samsung: ['Tap <b>☰</b> (three lines, bottom right of Samsung Internet).', 'Tap <b>Add page to</b>, then <b>Home screen</b>.', 'Tap <b>Add</b>. The Study Buddy icon appears on your home screen.'],
    androidff: ['Tap <b>⋮</b> (three dots, at the right end of the address bar).', 'Tap <b>Install</b> or <b>Add to Home screen</b>.', 'Tap <b>Add</b>.'],
    ios: ['Tap the <b>Share</b> button (a square with an arrow pointing up). On an iPad it is at the top right.', 'Scroll down and tap <b>Add to Home Screen</b>.', 'Tap <b>Add</b>. The Study Buddy icon appears on your home screen.'],
    desktop: ['Click the <b>install icon</b> at the right end of the address bar (a small screen with a down arrow), or open the <b>⋮</b> or <b>…</b> menu and choose <b>Install Study Buddy</b> (in Edge: <b>Apps › Install this site as an app</b>).', 'Click <b>Install</b>. It opens in its own window and gets an icon on your Start menu or Dock.'],
    mac: ['In Safari, open the <b>File</b> menu and choose <b>Add to Dock</b>.', 'Click <b>Add</b>.'],
    ff: ['Firefox on a computer can\\'t install apps. Open this same link in <b>Chrome</b> or <b>Edge</b>, then click the install icon at the right end of the address bar.']};
  const ARROW = {android: ['top', 'right', '⬆'], androidff: ['top', 'right', '⬆'], samsung: ['bottom', 'right', '⬇'], ios: ['bottom', 'center', '⬇']};
  const steps = () => { const w = where(), a = ARROW[w]; if (w === 'ios' && /iPad|Macintosh/.test(navigator.userAgent)) a && (a[0] = 'top', a[1] = 'right', a[2] = '⬆');
    $i('ipSteps').innerHTML = '<ol style="margin:0;padding-left:1.4rem">' + (STEPS[w] || STEPS.desktop).map(s => '<li>' + s + '</li>').join('') + '</ol>';
    $i('ipSteps').classList.remove('hidden'); $i('ipGo').classList.toggle('hidden', !evt); const ar = $i('ipArrow'); ar.className = a ? 'ip-arrow ' + a[0] + ' ' + a[1] : 'hidden'; ar.textContent = a ? a[2] : ''; };
  const close = () => { $i('instPage').classList.add('hidden'); $i('ipArrow').className = 'hidden'; history.replaceState(history.state, '', location.pathname + location.hash); };
  const draw = done => { if (inst() || done) { $i('ipLead').textContent = "It's installed! 🎉 Find Study Buddy on your home screen or Start menu."; $i('ipGo').textContent = '✔ Open Study Buddy'; $i('ipGo').classList.remove('hidden'); $i('ipGo').onclick = close; $i('ipSteps').classList.add('hidden'); $i('ipArrow').className = 'hidden'; $i('ipSkip').classList.add('hidden'); return; }
    $i('ipGo').onclick = async () => { if (!evt) { steps(); return; } const e = evt; evt = null; try { await e.prompt(); const r = await e.userChoice; if (r && r.outcome === 'accepted') { draw(true); return; } } catch(x) {} steps(); };
    if (!evt) { const w = where(); if (['androidff', 'ios', 'ff', 'mac'].includes(w)) steps(); else setTimeout(() => { if (!evt && !inst()) steps(); }, 2500); } };
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; if (!$i('instPage').classList.contains('hidden')) $i('ipGo').classList.remove('hidden'); });
  window.addEventListener('appinstalled', () => draw(true));
  $i('instPage').classList.remove('hidden'); $i('ipSkip').onclick = close; draw(); setTimeout(() => $i('ipGo').focus(), 50); })();
"""
NEWS = """  {v: '1.9.1', title: 'Install page', items: ['A simple install page (the link in your install email) with one big Install button, or the exact steps for your phone, tablet or computer.']},
"""
for fn in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, fn); t = open(p, encoding='utf-8').read()
    if 'id="instPage"' in t: print(fn, 'already patched'); continue
    t = rep(t, "#termsModal{z-index:200}   /* above What's new and every other window */\n", "#termsModal{z-index:200}   /* above What's new and every other window */\n" + CSS)
    t = rep(t, '<div class="modal hidden" id="termsModal"', HTML + '<div class="modal hidden" id="termsModal"')
    t = rep(t, "$('hdrTerms').onclick = termsShow;\n", "$('hdrTerms').onclick = termsShow;\n" + JS)
    t = rep(t, "  {v: '1.9.0', title: 'Clearer terms and text colour', items: [", NEWS + "  {v: '1.9.0', title: 'Clearer terms and text colour', items: [")
    t = t.replace("const APP_VERSION = '1.9.0'", "const APP_VERSION = '1.9.1'"); assert "APP_VERSION = '1.9.1'" in t
    open(p, 'w', encoding='utf-8').write(t); print(fn, 'patched')

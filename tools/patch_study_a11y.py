"""One-time patch (1.8.0): accessibility basics, colour-blind modes and a first-launch terms notice for the study app,
matching Greg's Study Buddy 1.3.0. Applied to src/template.html and the built index.html (the study build needs
flashcard files that are not in this repo). The terms text is taken from the Health Monitor (src/health/template.html)."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
h = open(os.path.join(ROOT, 'src/health/template.html'), encoding='utf-8').read()
m = re.search(r'<div class="card stack" data-part="terms">.*?<p class="small" id="termsWhen"></p>\n(.*?)\n    </div>\n    <div class="card" data-part="about">', h, re.S)
TERMS = m.group(1)
TERMS = TERMS.replace('<h3>1. Not medical advice</h3>', '<h3>Study material: not legal advice</h3><p>The flashcards, questions, essays, checklists and model answers were written as a study aid from general black-letter law. They can be wrong, out of date or incomplete, and they are not legal advice. Check anything important against your course materials and the official exam information.</p><h3>1. Not medical advice (Health Monitor)</h3>', 1)
assert 'Study material' in TERMS
def rep(t, a, b, n=1):
    assert t.count(a) == n, (a[:70], t.count(a)); return t.replace(a, b)
CSS = """/* Accessibility (1.8.0, like Greg's 1.3.0): skip link, clear focus, calm motion, big enough targets, colour-blind modes */
.skip{position:absolute;left:-999px;top:0;z-index:100;background:var(--brand);color:#fff;padding:.6rem 1rem;border-radius:0 0 10px 0;font-weight:700}.skip:focus{left:0}
a:focus-visible,[tabindex]:focus-visible,summary:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
button,.btn,input[type=checkbox],input[type=radio]{min-height:24px;min-width:24px}
html.underline a{text-decoration:underline}
html.calm *,html.calm *::before,html.calm *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
html.cb-rg{--ok:#0b62b8;--ok-bg:#e3eefa;--bad:#b35900;--bad-bg:#fdeedd;--warn:#6b5b00;--warn-bg:#fbf5d6}
html.cb-by{--ok:#00796b;--ok-bg:#e0f2ef;--bad:#c2185b;--bad-bg:#fce4ec;--warn:#5d4037;--warn-bg:#efe7e3}
html.cb-mono{--ok:#1a1a1a;--ok-bg:#ececec;--bad:#1a1a1a;--bad-bg:#d6d6d6;--warn:#1a1a1a;--warn-bg:#f4f4f4}
@media (prefers-color-scheme:dark){html.cb-rg{--ok:#7cb8f5;--ok-bg:#132a40;--bad:#ffad5c;--bad-bg:#3d2610}html.cb-by{--ok:#5fd3c0;--ok-bg:#103530;--bad:#ff80ab;--bad-bg:#3d1424}html.cb-mono{--ok:#eee;--ok-bg:#333;--bad:#eee;--bad-bg:#444;--warn:#eee;--warn-bg:#2a2a2a}}
#termsModal{z-index:200}   /* above What's new and every other window */
.draft{border-left:4px solid var(--warn);background:var(--warn-bg);padding:.5rem .8rem;border-radius:8px}
"""
SETUP = """    <div class="card stack" id="a11yCard">
      <h2>♿ Easier to see and use</h2>
      <label>Colour-blind friendly<br><select id="a11yCb"><option value="">Off</option><option value="rg">Red-green (most common)</option><option value="by">Blue-yellow</option><option value="mono">No colour</option></select></label>
      <label class="chk"><input type="checkbox" id="a11yCalm"> <span>Reduce motion (also follows your device's setting)</span></label>
      <label class="chk"><input type="checkbox" id="a11yLine"> <span>Underline links</span></label>
      <p class="small muted">Saved on this device. Works with a keyboard alone (Tab, Enter, Esc closes a window) and with screen readers. This app aims to meet WCAG 2.2 level AA.</p>
      <span class="msg" id="a11yMsg" role="status"></span>
    </div>
    <div class="card stack" id="termsCard">
      <h2>📜 Terms and disclaimer</h2>
      <p class="small" id="termsWhen"></p>
      <details><summary><b>Read the terms and disclaimer</b></summary><div class="small">
""" + TERMS + """
      </div></details>
    </div>
"""
MODAL = """<div class="modal hidden" id="termsModal" role="dialog" aria-modal="true" aria-labelledby="termsH" data-locked="1">
  <div class="card stack" style="max-width:680px"><h2 id="termsH">Before you start</h2>
    <p><b>This is a study aid, not legal advice.</b> Its Health Monitor keeps your own health notes and numbers: it is <b>not medical advice and not for emergencies</b>. Always ask your doctor before you change medicines, food or exercise. In an emergency call 911 (US) or 999 (UK).</p>
    <details><summary><b>Read the full terms and disclaimer</b></summary><div class="small">
""" + TERMS + """
    </div></details>
    <label class="chk"><input type="checkbox" id="termsTick"> <span>I have read this and I agree</span></label>
    <div class="row"><button class="primary" id="termsGo" disabled>Continue</button><span class="small muted">You can read these again any time in Setup › Terms and disclaimer.</span></div>
  </div>
</div>
"""
JS = """
// ===================== ACCESSIBILITY AND TERMS (1.8.0, like Greg's Study Buddy 1.3.0) =====================
// Colour-blind modes, reduce motion and underlined links (sb_a11y), Esc closes a window, and a first-launch notice:
// study aid, not legal advice; Health Monitor not medical advice. Agreed once (sb_terms); shown again when TERMS_V goes up.
const TERMS_V = '2026-12-16';
function a11yGet(){ try { return JSON.parse(ls.get('sb_a11y') || '{}') || {}; } catch(e) { return {}; } }
function a11yApply(){ const a = a11yGet(), h = document.documentElement; ['rg', 'by', 'mono'].forEach(c => h.classList.toggle('cb-' + c, a.cb === c)); h.classList.toggle('calm', !!a.calm); h.classList.toggle('underline', !!a.line);
  if ($('a11yCb')) { $('a11yCb').value = a.cb || ''; $('a11yCalm').checked = !!a.calm; $('a11yLine').checked = !!a.line; } }
function a11ySet(k, v){ const a = a11yGet(); a[k] = v; ls.set('sb_a11y', JSON.stringify(a)); a11yApply(); $('a11yMsg').textContent = '✔ Saved on this device'; }
$('a11yCb').onchange = () => a11ySet('cb', $('a11yCb').value); $('a11yCalm').onchange = () => a11ySet('calm', $('a11yCalm').checked); $('a11yLine').onchange = () => a11ySet('line', $('a11yLine').checked);
a11yApply();
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const m = [...document.querySelectorAll('.modal:not(.hidden)')].filter(x => !x.dataset.locked).pop(); if (m) { m.classList.add('hidden'); e.preventDefault(); } });
function termsGet(){ try { return JSON.parse(ls.get('sb_terms') || 'null'); } catch(e) { return null; } }
function termsDraw(){ const a = termsGet(); $('termsWhen').textContent = a ? 'You agreed on ' + new Date(a.at).toLocaleDateString([], {year: 'numeric', month: 'long', day: 'numeric'}) + '.' : 'Not agreed yet.'; }
$('termsTick').onchange = () => $('termsGo').disabled = !$('termsTick').checked;
$('termsGo').onclick = () => { if (!$('termsTick').checked) return; ls.set('sb_terms', JSON.stringify({v: TERMS_V, at: new Date().toISOString()})); $('termsModal').classList.add('hidden'); termsDraw(); };
termsDraw(); { const a = termsGet(); if (!a || !(a.v >= TERMS_V)) { $('termsModal').classList.remove('hidden'); setTimeout(() => $('termsTick').focus(), 50); } }
"""
for f in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, f); t = open(p, encoding='utf-8').read()
    if 'id="termsModal"' in t: print(f, 'already patched'); continue
    t = rep(t, '.hello{display:flex;', CSS + '.hello{display:flex;')
    k = t.index('<body>') + len('<body>'); t = t[:k] + '\n<a class="skip" href="#main">Skip to the main part</a>' + t[k:]
    t = rep(t, '\n<main>\n', '\n<main id="main" tabindex="-1">\n')
    s = t.index('<section class="tab" id="tab-setup"'); e = t.index('</section>', s); k = s + t[s:e].rstrip().rfind('</div>')
    t = t[:k] + SETUP + t[k:]   # the new cards go after the existing Setup cards
    t = rep(t, '<div class="modal hidden" id="newsModal"', MODAL + '<div class="modal hidden" id="newsModal"')
    k = t.rindex('</script>'); t = t[:k] + JS + t[k:]
    t = rep(t, "const APP_VERSION = '1.7.0'", "const APP_VERSION = '1.8.0'")
    t = rep(t, "const APP_NEWS = [\n", """const APP_NEWS = [
  {v: '1.8.0', title: 'Easier to see and use', items: [
    'Setup › <b>♿ Easier to see and use</b>: colour-blind friendly colours (red-green, blue-yellow or no colour), reduce motion and underlined links.',
    'Works better with a keyboard and screen readers: a Skip link, clear focus, and Esc closes a window.',
    'Setup › <b>📜 Terms and disclaimer</b>: this is a study aid, not legal advice, and the Health Monitor is not medical advice.',
    'Each Health Monitor got the same, plus a note to get medical advice before starting a weight or meal plan.']},
""")
    open(p, 'w', encoding='utf-8').write(t); print(f, 'patched')

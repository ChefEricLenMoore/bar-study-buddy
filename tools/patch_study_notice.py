"""One-time patch (1.9.0, Eric 2026-12-16): the study app's Before you start notice shows the full terms in a scroll box
with the tick and Continue at the bottom, always dark text on a light box (or light on dark); a Text colour choice
(standard black, white in dark mode) with a warning when it is hard to read; a Terms button in the header that opens
the notice again (Close once agreed). Same as Greg's 7f52336 and d77c1a0. Applied to src/template.html and index.html."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rep(t, a, b, n=1):
    assert t.count(a) == n, (a[:70], t.count(a)); return t.replace(a, b)
CSS = """.terms-scroll{max-height:52vh;overflow:auto;border:2px solid var(--line);border-radius:10px;padding:.6rem .9rem;background:var(--card);color:var(--text)}
.terms-agree{border-top:2px solid var(--line);margin-top:1rem;padding-top:.8rem;display:flex;flex-direction:column;gap:.6rem;font-size:1rem}
#termsModal .card{background:var(--card);color:var(--text)}#termsModal .card h2,#termsModal .card h3{color:var(--text)}
"""
A11Y_ROW = """      <label>Text colour<br><select id="a11yInk"><option value="">Black (white in dark mode)</option><option value="#000000">Black</option><option value="#262626">Very dark grey</option><option value="#0b2545">Dark navy</option><option value="#3b2412">Dark brown</option><option value="#123d24">Dark green</option><option value="#ffffff">White</option></select></label>
      <p class="small hidden" id="a11yInkWarn" style="color:var(--bad);font-weight:700" role="status">⚠ This text colour is hard to read on your boxes. Pick a darker one (or white in dark mode).</p>
"""
JS = """// Text colour (Eric 2026-12-16): standard black (white in dark mode); a warning when it is under 4.5:1 on the boxes.
function hexLum(h){ const c = h.replace('#', '').match(/../g).map(x => { const v = parseInt(x, 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
function rgbHex(s){ const m = String(s).match(/\\d+/g); return m ? '#' + m.slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('') : '#ffffff'; }
function inkApply(){ const a = a11yGet(), h = document.documentElement; if (/^#[0-9a-f]{6}$/i.test(a.ink || '')) h.style.setProperty('--text', a.ink); else h.style.removeProperty('--text');
  if (!$('a11yInk')) return; $('a11yInk').value = a.ink || ''; const bg = rgbHex(getComputedStyle(document.querySelector('.card') || document.body).backgroundColor);
  const L1 = hexLum(a.ink || '#000000'), L2 = hexLum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); $('a11yInkWarn').classList.toggle('hidden', !a.ink || ratio >= 4.5); }
$('a11yInk').onchange = () => { a11ySet('ink', $('a11yInk').value); inkApply(); }; inkApply(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', inkApply);
function termsShow(){ const a = termsGet(), ok = !!(a && a.v >= TERMS_V); $('termsTick').checked = ok; $('termsGo').disabled = !ok; $('termsGo').textContent = ok ? 'Close' : 'Continue';
  $('termsModal').classList.remove('hidden'); $('termsModal').querySelector('.terms-scroll').scrollTop = 0; $('termsH').setAttribute('tabindex', '-1'); $('termsH').focus(); }
$('hdrTerms').onclick = termsShow;
"""
NEWS = """  {v: '1.9.0', title: 'Clearer terms and text colour', items: [
    'Before you start now shows the full terms, with the tick box and Continue at the bottom, in clear dark text.',
    '📜 Terms button at the top opens the terms and disclaimer any time.',
    'Setup › Easier to see and use: pick a text colour (black as standard), with a warning if it is hard to read.']},
"""
for fn in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, fn); t = open(p, encoding='utf-8').read()
    if 'terms-scroll' in t: print(fn, 'already patched'); continue
    t = rep(t, "#termsModal{z-index:200}   /* above What's new and every other window */\n", "#termsModal{z-index:200}   /* above What's new and every other window */\n" + CSS)
    # notice: full terms in a scroll box, tick and Continue at the bottom
    i = t.index('<div class="modal hidden" id="termsModal"'); j = t.index('<div class="modal hidden" id="newsModal"', i); m = t[i:j]
    m = rep(m, '<div class="card stack" style="max-width:680px">', '<div class="card stack" style="max-width:720px">')
    m = rep(m, '    <details><summary><b>Read the full terms and disclaimer</b></summary><div class="small">\n', '    <div class="terms-scroll small" tabindex="0" role="region" aria-label="Full terms and disclaimer">\n')
    m = rep(m, '    </div></details>\n    <label class="chk"><input type="checkbox" id="termsTick"> <span>I have read this and I agree</span></label>\n    <div class="row"><button class="primary" id="termsGo" disabled>Continue</button><span class="small muted">You can read these again any time in Setup › Terms and disclaimer.</span></div>\n',
            '    </div>\n    <div class="terms-agree"><label class="chk"><input type="checkbox" id="termsTick"> <span>I have read this and I agree</span></label>\n    <div class="row"><button class="primary" id="termsGo" disabled>Continue</button><span class="small muted">You can read these again any time: 📜 Terms at the top, or Setup › Terms and disclaimer.</span></div></div>\n')
    t = t[:i] + m + t[j:]
    t = rep(t, '<select id="jurisPick" aria-label="Which bar exam"', '<button type="button" id="hdrTerms" title="Terms and disclaimer">📜 Terms</button>\n      <select id="jurisPick" aria-label="Which bar exam"')
    t = rep(t, '      <label class="chk"><input type="checkbox" id="a11yCalm">', A11Y_ROW + '      <label class="chk"><input type="checkbox" id="a11yCalm">')
    t = rep(t, "$('termsGo').onclick = () => { if (!$('termsTick').checked) return; ls.set('sb_terms', JSON.stringify({v: TERMS_V, at: new Date().toISOString()})); $('termsModal').classList.add('hidden'); termsDraw(); };",
            "$('termsGo').onclick = () => { if (!$('termsTick').checked) return; const a = termsGet(); if (!(a && a.v >= TERMS_V)) ls.set('sb_terms', JSON.stringify({v: TERMS_V, at: new Date().toISOString()})); $('termsModal').classList.add('hidden'); termsDraw(); };\n" + JS)
    t = rep(t, "  {v: '1.8.0', title: 'Easier to see and use', items: [", NEWS + "  {v: '1.8.0', title: 'Easier to see and use', items: [")
    t = re.sub(r"const APP_VERSION = '1\.8\.0'", "const APP_VERSION = '1.9.0'", t); assert "APP_VERSION = '1.9.0'" in t
    open(p, 'w', encoding='utf-8').write(t); print(fn, 'patched')

"""Health Monitor side menu: drag to resize, like Eric's own Health Monitor.

Adds a resize bar on the right edge of the left menu (wide screens only):
drag it wider or narrower, drag it far left to fold the menu to icons,
drag it back out to unfold, double-click to reset, arrow keys when focused.
The width is saved on this device. Same numbers as Eric's app:
min 110, max 480, start 270, collapse below 90, arrow step 16.

Usage: python3 -I tools/patch_side_resize.py path/to/template.html
"""
import re, sys

p = sys.argv[1]
s = open(p, encoding='utf-8').read()
if 'id="hmResize"' in s:
    print('already patched'); sys.exit(0)

def sub1(old, new, src, regex=False):
    n = len(re.findall(old, src)) if regex else src.count(old)
    if n != 1:
        sys.exit(f'expected one match for {old!r}, found {n}')
    return re.sub(old, lambda m: new.replace('\\0', m.group(0)), src) if regex else src.replace(old, new)

# CSS: the menu width comes from --side-user (the saved width); folded stays 60px.
s = sub1('  body.hm.hm-col{--side-w:60px}\n',
         '  body.hm{--side-w:var(--side-user,270px)}\n  body.hm.hm-col{--side-w:60px}\n'
         '  body.hm .hm-resize{display:block;position:fixed;top:var(--ftop);bottom:var(--fgap);left:calc(var(--fgap) + var(--side-w,270px) - 4px);width:12px;cursor:col-resize;z-index:48;touch-action:none;background:transparent}\n'
         '  body.hm .hm-resize::after{content:"";position:absolute;top:50%;left:4px;width:4px;height:48px;margin-top:-24px;border-radius:4px;background:var(--brand);opacity:.35}\n'
         '  body.hm .hm-resize:hover::after,body.hm .hm-resize:focus-visible::after,body.hm.hm-resizing .hm-resize::after{opacity:1;top:0;height:100%;margin-top:0}\n'
         '  body.hm.hm-resizing{cursor:col-resize;user-select:none}\n', s)
s = sub1('.hm-bar,.hm-side,.hm-burger,.hm-scrim{display:none}',
         '.hm-bar,.hm-side,.hm-burger,.hm-scrim,.hm-resize{display:none}', s)
s = s.replace('@media print{body.hm .hm-bar,body.hm .hm-side,', '@media print{body.hm .hm-resize,body.hm .hm-bar,body.hm .hm-side,', 1)

# HTML: the bar itself, right after the menu.
s = sub1(r'<nav class="hm-side" id="hmSide" aria-label="Health Monitor menu"></nav>',
         '\\0\n  <div class="hm-resize" id="hmResize" role="separator" aria-orientation="vertical" aria-label="Menu width" tabindex="0" title="Drag to resize · double-click to reset"></div>', s, regex=True)

# JS: after the saved fold-up state is read.
m = re.search(r"if \(ls\.get\((PFX \+ 'hmcol'|'gsb_hmcol')\) === '1'\) document\.body\.classList\.add\('hm-col'\);", s)
if not m:
    sys.exit('could not find the saved menu fold-up line')
colKey = m.group(1)
wKey = "PFX + 'hmw'" if colKey.startswith('PFX') else "'gsb_hmw'"
js = r"""
/* Side menu resize bar (same feel as the laptop Health Monitor). */
(function () {
  const W = { min: 110, max: 480, initial: 270, step: 16, collapseBelow: 90 };
  const clamp = w => { w = Math.round(Number(w)); return Number.isFinite(w) ? Math.min(W.max, Math.max(W.min, w)) : W.initial; };
  const bar = $('hmResize'); if (!bar) return;
  let width = clamp(ls.get(WKEY) || W.initial);
  const show = () => { document.body.style.setProperty('--side-user', width + 'px'); const c = document.body.classList.contains('hm-col'); bar.setAttribute('aria-valuenow', c ? 60 : width); bar.setAttribute('aria-valuemin', W.min); bar.setAttribute('aria-valuemax', W.max); };
  const setCol = c => { if (document.body.classList.contains('hm-col') === c) return; document.body.classList.toggle('hm-col', c); ls.set(CKEY, c ? '1' : '0'); const sd = $('hmSide'); if (sd) sd.classList.toggle('collapsed', c); if (typeof hmRender === 'function') hmRender(); };
  const setW = w => { width = clamp(w); ls.set(WKEY, String(width)); show(); };
  show();
  let startX = 0, startW = 0, raf = 0, last = null;
  bar.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.preventDefault(); bar.setPointerCapture(e.pointerId); startX = e.clientX; startW = document.body.classList.contains('hm-col') ? 60 : width; document.body.classList.add('hm-resizing'); });
  bar.addEventListener('pointermove', e => { if (!bar.hasPointerCapture(e.pointerId)) return; last = startW + e.clientX - startX; if (raf) return; raf = requestAnimationFrame(() => { raf = 0; if (last < W.collapseBelow) setCol(true); else { setCol(false); width = clamp(last); show(); } }); });
  const end = e => { if (!bar.hasPointerCapture(e.pointerId)) return; bar.releasePointerCapture(e.pointerId); document.body.classList.remove('hm-resizing'); if (!document.body.classList.contains('hm-col')) setW(width); };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', () => { setCol(false); setW(W.initial); });
  bar.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
    const c = document.body.classList.contains('hm-col');
    if (e.key === 'ArrowRight') { if (c) setCol(false); else setW(width + W.step); }
    else if (!c) { if (width - W.step < W.min) setCol(true); else setW(width - W.step); }
  });
})();
""".replace('WKEY', wKey).replace('CKEY', colKey)
s = s[:m.end()] + js + s[m.end():]
open(p, 'w', encoding='utf-8').write(s)
print('patched', p)

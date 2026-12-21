"""Big "Add a device" code (Eric 2026-12-21, every copy): + Add a device opens a pop-up in the middle of the screen
with the 6-digit code in very large numbers and the QR code, over a dimmed page. ✕, Esc or a tap outside closes it.

Usage (re-runnable: a page that has it already is left as it is):
  python3 -I tools/patch_big_code.py src/template.html [more pages ...]
"""
import sys

CSS_MARK = '/* BIG-CODE */'
CSS = (CSS_MARK + '#inviteView:not(.hidden){position:fixed;inset:0;margin:auto;width:min(92vw,480px);height:fit-content;'
       'max-height:92vh;overflow:auto;z-index:9500;background:var(--card);color:var(--text);border-width:3px;'
       'box-shadow:0 0 0 100vmax rgba(0,0,0,.55),0 12px 40px rgba(0,0,0,.35);padding:1.2rem 1rem}'
       '#inviteView .invite-code{font-size:clamp(2.8rem,13vw,4.2rem);letter-spacing:.12em;margin:.4rem 0;white-space:nowrap;'
       'color:var(--brand-dark)}#inviteView h3{font-size:1.35rem}#inviteClose{font-size:1.3rem;min-width:2.8rem;min-height:2.8rem}')
JS_MARK = '<!-- BIG-CODE -->'
JS = (JS_MARK + '<script>(function(){function open_(){var v=document.getElementById("inviteView");return v&&!v.classList.contains("hidden")?v:null}'
      'function shut(){var b=document.getElementById("inviteClose");if(b)b.click()}'
      'document.addEventListener("keydown",function(e){if(e.key==="Escape"&&open_())shut()});'
      'document.addEventListener("pointerdown",function(e){var v=open_();if(v&&!v.contains(e.target)&&!document.getElementById("inviteAsk").offsetParent)shut()},true);'
      '})();</script>\n')


def patch(s):
    if CSS_MARK not in s:
        i = s.index('.invite-code{')
        j = s.index('}', i) + 1
        s = s[:j] + '\n' + CSS + s[j:]
    if JS_MARK not in s:
        k = s.find('<!-- SELF-UPDATE:BEGIN')
        if k < 0:
            k = s.rindex('</body>')
        s = s[:k] + JS + s[k:]
    return s


for p in sys.argv[1:]:
    old = open(p, encoding='utf-8', newline='').read()
    new = patch(old)
    if new != old:
        open(p, 'w', encoding='utf-8', newline='').write(new)
    print(('big code put in ' if new != old else 'already there: ') + p)

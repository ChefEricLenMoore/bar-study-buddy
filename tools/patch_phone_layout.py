"""One-time patch (Study Buddy 1.10.1, 2026-12-17): the study page's top row was jumbled on a phone.
The tab names (Today, My classes, Plan ...) sat on top of each other: since 1.8.0 every button has min-width:24px
(accessibility), and an explicit min-width lets a flex item shrink below its text, so the nine tabs were squeezed into
the phone's width instead of scrolling. Now the tabs keep their full size and slide sideways, a soft fade shows there
are more tabs on that side, and the open tab is slid into view. Also fixes the other phone-size problems found in the
same check (see CHANGELOG 1.10.1). Applied to src/template.html, index.html and demo/index.html."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rep(t, a, b):
    assert t.count(a) == 1, (a[:70], t.count(a)); return t.replace(a, b)
EDITS = [
 # 1. Tabs keep their size and scroll sideways; fade on the side that has more.
 (".tabs button[aria-selected=true]{color:var(--brand);border-bottom-color:var(--brand)}",
  ".tabs button[aria-selected=true]{color:var(--brand);border-bottom-color:var(--brand)}\n"
  "/* 1.10.1: tabs keep their full size and slide sideways on a phone (min-width:24px above let them squeeze on top of each other) */\n"
  ".tabs button{flex:0 0 auto;min-width:max-content}"
  ".tabs.more-r{-webkit-mask-image:linear-gradient(to right,#000 82%,transparent);mask-image:linear-gradient(to right,#000 82%,transparent)}"
  ".tabs.more-l{-webkit-mask-image:linear-gradient(to right,transparent,#000 14%);mask-image:linear-gradient(to right,transparent,#000 14%)}"
  ".tabs.more-l.more-r{-webkit-mask-image:linear-gradient(to right,transparent,#000 14%,#000 82%,transparent);mask-image:linear-gradient(to right,transparent,#000 14%,#000 82%,transparent)}"),
 ("  ls.set('sb_tab', t); window.scrollTo(0, 0); }\ndocument.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));",
  "  ls.set('sb_tab', t); window.scrollTo(0, 0); tabsInView(); }\n"
  "document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));\n"
  "// 1.10.1: on a phone the tabs slide sideways. Keep the open tab in view and fade the side that has more tabs.\n"
  "function tabsEdges(){ const n = document.querySelector('.tabs'); if (!n) return; const max = n.scrollWidth - n.clientWidth;\n"
  "  n.classList.toggle('more-l', n.scrollLeft > 2); n.classList.toggle('more-r', n.scrollLeft < max - 2); }\n"
  "function tabsInView(){ const n = document.querySelector('.tabs'), b = n && n.querySelector('button[aria-selected=true]'); if (!b) return;\n"
  "  const l = b.offsetLeft - n.offsetLeft, r = l + b.offsetWidth; if (l < n.scrollLeft + 24) n.scrollLeft = Math.max(0, l - 24); else if (r > n.scrollLeft + n.clientWidth - 24) n.scrollLeft = r - n.clientWidth + 24; tabsEdges(); }\n"
  "{ const n = document.querySelector('.tabs'); if (n) { n.addEventListener('scroll', tabsEdges, {passive: true}); window.addEventListener('resize', tabsInView); } }"),

 # 2. Progress tab was wider than a phone (the page zoomed out): a grid's boxes could not shrink below a wide table,
 #    so the table's own sideways scroll never kicked in. Boxes may now shrink; tables scroll inside their box.
 (".grid{display:grid;gap:1rem}.grid.two{grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}",
  ".grid{display:grid;gap:1rem}.grid.two{grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))}.grid>*{min-width:0}"),

 # 3. Setup › About you: a "stack" box lays its parts one under the other, but a label is an inline box, so the
 #    name, exam date and the three number boxes ran together on one line with their labels out of place.
 (".stack>*+*{margin-top:.6rem}", ".stack>*+*{margin-top:.6rem}.stack>label:not(.chk){display:block}"),
 # 4. Phone turned sideways: the top part took more than a third of the short screen. Hide the subtitle and tighten it.
 ("@media (max-width:600px){.steps li{flex-wrap:wrap}",
  "@media (orientation:landscape) and (max-height:520px){#appSub{display:none}.top{padding-top:max(.3rem,env(safe-area-inset-top))}.logo{width:34px;height:34px;font-size:19px}.tabs{margin-top:.2rem}.tabs button{padding:.4rem .75rem}}\n@media (max-width:600px){.steps li{flex-wrap:wrap}"),

 # 5. Phone: the app's name was cut to "Pau…". The Terms button shows just 📜 on a phone (it still says
 #    "Terms and disclaimer" to screen readers) and the name may take two lines, so the whole name shows.
 ('<button type="button" id="hdrTerms" title="Terms and disclaimer">📜 Terms</button>',
  '<button type="button" id="hdrTerms" title="Terms and disclaimer" aria-label="Terms and disclaimer">📜<span class="hdr-tx"> Terms</span></button>'),
 ("@media (orientation:landscape) and (max-height:520px){",
  "@media (max-width:600px){.hdr-tx{display:none}#hdrTerms{padding:.4rem .6rem}#appTitle{white-space:normal;overflow:visible;text-overflow:clip;line-height:1.15}.hdr-right{flex-shrink:0}}\n@media (orientation:landscape) and (max-height:520px){"),
]
VER = [("const APP_VERSION = '1.10.0'", "const APP_VERSION = '1.10.1'")]
for name in ('src/template.html', 'index.html', 'demo/index.html'):
    p = os.path.join(ROOT, name)
    t = open(p, encoding='utf-8').read()
    for a, b in EDITS + VER:
        t = rep(t, a, b)
    open(p, 'w', encoding='utf-8', newline='').write(t)
    print('patched', name)

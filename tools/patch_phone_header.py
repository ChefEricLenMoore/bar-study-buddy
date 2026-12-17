"""One-time patch (1.11.0, 2026-12-17): on a phone the top of the app has more in it now (◀ ▶, the name, the extra
name, ▾, 📲 Install, ℹ️ About This App), so it takes two lines there: the logo and the name row on the first, the
count, Install and About on the second. Before this the right-hand buttons never shrank and squeezed the name row
to nothing, and on a phone with wider letters the page came out a few pixels wider than the screen.
Run after patch_standard_start/more (src/template.html and index.html)."""
CSS = ("@media (max-width:600px){.top .brand{flex-wrap:wrap;row-gap:.35rem}.top .brand .grow{flex:1 1 calc(100% - 3rem);min-width:0}"
       ".top .hdr-right{flex:1 1 100%;flex-shrink:1;min-width:0;max-width:100%;justify-content:flex-end;flex-wrap:wrap}"
       ".top .hdr-right .pill{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis}.title-row{min-width:0}.hdr-buddy{max-width:100%}}\n")
for p in ('src/template.html', 'index.html'):
    s = open(p, encoding='utf-8', newline='').read()
    if CSS in s: continue
    i = s.index('</style>'); s = s[:i] + CSS + s[i:]
    open(p, 'w', encoding='utf-8', newline='').write(s); print('patched', p)

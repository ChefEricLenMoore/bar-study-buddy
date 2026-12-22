"""🌤 Puts the way to the weather screen into a page (Eric 2026-12-22, every copy): the ▾ menu, and the top of the Speech and alerts card.

The screen itself is a page of its own: tools/weather/build.py. Running this again only refreshes the code between the markers.
Usage: python3 -I tools/patch_weather.py PAGE.html [ANOTHER.html ...]   (Greg's src/template.html; Paulina's src/template.html, index.html and
       src/health/template.html). It raises the version and adds the What's new line once.
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) < 2: sys.exit(__doc__)
BEGIN, END = '<!-- WEATHER-LINK:BEGIN (tools/patch_weather.py) -->', '<!-- WEATHER-LINK:END -->'
TITLE = 'Say a word, hear the weather'
ITEMS = ['🌤 New Weather screen: say "weather", or touch one big button, and it tells you the weather out loud. Open it from the ▾ menu or from Speech and alerts.',
         'You choose the words it listens for, the town, a woman\\\'s or a man\\\'s voice, and what it tells you.',
         '⚠ A slider sets how strongly it gives weather warnings, from not spoken up to an alarm that repeats until you touch "I heard it". Always keep your phone\\\'s own emergency alerts on.',
         '☑ Speech and alerts › What the weather tells me: tick what you want to hear, such as rain, wind and tomorrow. ▶ Hear my weather now reads it once.']
CARD = '''      <div class="wx-link"><button type="button" id="wxOpen" data-wx="">🌤 Weather screen</button></div>\n'''
code = open(os.path.join(HERE, 'weather', 'link.js'), encoding='utf-8').read()
assert '</script' not in code.lower() and '/*__' not in code
block = BEGIN + '\n<script>\n' + code.rstrip() + '\n</script>\n' + END
for page in sys.argv[1:]:
    s = open(page, encoding='utf-8').read()
    if BEGIN in s: a, b = s.index(BEGIN), s.index(END) + len(END); s = s[:a] + block + s[b:]
    else:
        mark = '<!-- EXPLAIN:BEGIN' if '<!-- EXPLAIN:BEGIN' in s else '</body>\n'   # Paulina's Health Monitor has no lines under its options
        if s.count(mark) != 1: sys.exit('no single place for the code: ' + page)
        s = s.replace(mark, block + '\n' + mark)
    if 'id="wxOpen"' not in s:
        h = '      <h2>🔊 Speech and alerts</h2>\n'
        assert s.count(h) == 1, page; s = s.replace(h, h + (CARD if '<!-- EXPLAIN:BEGIN' in s else CARD.replace('</button>', '</button> <span class="small muted">A screen of its own: say a word, or touch one big button, and hear the weather. This app stays open beside it.</span>')))
        s, n = re.subn(r'( *)(<button type="button" role="menuitem" data-am="(?:setup:)?speech">🔊 Speech and alerts</button>)', lambda m: m[0] + '\n' + (m[1] or '        ') + '<button type="button" role="menuitem" data-wx="">🌤 Weather screen</button>', s)
        assert n == 1, (page, 'menu', n)
    if "title: '%s'" % TITLE not in s:
        m = re.search(r"const APP_VERSION = '(\d+)\.(\d+)\.\d+'", s)
        if not m or s.count('const APP_NEWS = [\n') != 1: sys.exit('version or news not found in ' + page)
        v = '%s.%d.0' % (m[1], int(m[2]) + 1); s = s[:m.start()] + "const APP_VERSION = '%s'" % v + s[m.end():]
        s = s.replace('const APP_NEWS = [\n', "const APP_NEWS = [\n  {v: '%s', title: '%s', items: [%s]},\n" % (v, TITLE, ', '.join("'%s'" % x for x in ITEMS)))
        print('version', v)
    open(page, 'w', encoding='utf-8').write(s); print('weather link in', page)

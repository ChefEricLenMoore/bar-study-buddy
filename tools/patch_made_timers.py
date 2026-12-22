"""⏰ My schedule on every made remote, with the overlap list (Eric 2026-12-21; ELM Computer View's RULES 51 and 57; every web copy).

Puts tools/made_timers/timers.js and timers.css into a page that has the remote control. Run it again after every change to
those two files: it replaces what it put in before.
Usage: python3 -I tools/patch_made_timers.py FILE [FILE ...]
"""
import os, sys
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'made_timers')
def rd(n): return open(os.path.join(HERE, n), encoding='utf-8').read()
END = '// ===== end of my schedule =====\n'
CSS_END = '/* end of my schedule */\n'
NEWS = ("  {v: '%s', title: 'Timers on the remotes you make', items: ["
        "'⏰ My schedule: every remote you make can now press one of its buttons by itself, at the time and on the days you pick. Open the remote and tap ⏰ My schedule, then + Add a time.', "
        "'The APPNAME must be open on that device at that time, with the device awake. If it was closed, it tells you what it missed and you can do it then.', "
        "'When two timers overlap, a list lets you tap the one to keep. Every overlap stays in the list, so you can change your mind.']},\n")

def patch(path):
    s = open(path, encoding='utf-8').read(); health = "const KEY = PFX + 'state'" in s
    app = 'Health Monitor' if health else 'Study Buddy'
    def once(a, b):
        nonlocal s
        assert s.count(a) == 1, (path, s.count(a), a[:80]); s = s.replace(a, b)
    js = rd('timers.js').replace('__APP__', app); css = rd('timers.css') + CSS_END
    first, cfirst = js.split('\n', 1)[0] + '\n', css.split('\n', 1)[0] + '\n'
    if first in s:   # put in before: only the shared part is renewed
        a = s.index(first); b = s.index(END, a) + len(END); s = s[:a] + js + s[b:]
        a = s.index(cfirst); b = s.index(CSS_END, a) + len(CSS_END); s = s[:a] + css + s[b:]
    else:
        mark = '// ===================== BACK AND FORWARD'
        once(mark, js + '\n' + mark)
        once('/* The joystick (ELM RULES 27)', css + '/* The joystick (ELM RULES 27)')
        once("'hx', 'remotes'", "'hx', 'remotes', 'rmTimers', 'rmPicks'")
        help_ = '<p class="small muted hidden" id="remoteMadeHelp">'
        once(help_, '<div id="mtBox" class="stack hidden"></div><span id="mtQuiet" class="hidden"></span>\n          ' + help_)
        once('<span class="small muted" id="ctlStatus"></span>', '<span class="small muted" id="ctlStatus"></span>\n      <span class="small hidden" id="mtHere"></span>')
        once("  rmDarkLabel(); }\nfunction rmClose()", "  rmDarkLabel(); mtDraw(); }\nfunction rmClose()")
        once("function rmClose(){ rmOpen = null; teach = null;", "function rmClose(){ rmOpen = null; teach = null; mtForm = null;")
        once("  if (rmOpen && !teach) rmShow(rmOpen.to, rmOpen.remoteId); }", "  if (rmOpen && !teach) rmShow(rmOpen.to, rmOpen.remoteId); mtHere(); }")
        # a deleted button or remote takes its timers along
        once("""if (!confirm('Delete the "' + b.name + '" button?')) return; r.buttons""", """if (!confirm('Delete the "' + b.name + '" button' + (S.rmTimers.some(t => t.btn === bid) ? ' and its timers' : '') + '?')) return; mtDropOf(r.id, bid); r.buttons""")
        once("' and all its buttons?')) return; remove('remotes', r.id);", "' and all its buttons' + (S.rmTimers.some(t => t.remote === r.id) ? ' and timers' : '') + '?')) return; mtDropOf(r.id); remove('remotes', r.id);")
        once("  else if (cmd.c === 'teach') teachRecStart(cmd);", "  else if (cmd.c === 'sched') mtSync();   // new timers for this device: fetch them now\n  else if (cmd.c === 'teach') teachRecStart(cmd);")
        once("x.state[me] = {dark: !!darkEl, t: Date.now()};", "x.state[me] = {dark: !!darkEl, mt: 1, t: Date.now()};")
        once("safeStart('remote listener', ctlPoll);", "safeStart('remote listener', ctlPoll); safeStart('my schedule', mtInit);")
        v, was = ('1.12.0', '1.11.1') if health else ('1.14.0', '1.13.0')
        once("APP_VERSION = '%s'" % was, "APP_VERSION = '%s'" % v)
        once("const APP_NEWS = [\n", "const APP_NEWS = [\n" + (NEWS % v).replace('APPNAME', app))
    open(path, 'w', encoding='utf-8').write(s); print('patched', path)

if __name__ == '__main__':
    for p in sys.argv[1:]: patch(p)

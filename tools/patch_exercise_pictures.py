"""Exercise pictures + free workout choices (Eric 2026-12-17): a small moving picture on the right of every built-in move
(tap = big, tap again = small), more programs (chair yoga, seated cardio), My workouts (Chair Tai Chi first, make, name,
rename, delete your own), the free online exercise library, your own moves, and Find videos.
Usage: python -I tools/patch_exercise_pictures.py path/to/template.html   (the Health Monitor template of any copy)
The drawings are the ones in Eric's own Health Monitor (client/src/chairRoutine.jsx), in plain JS."""
import os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
path = sys.argv[1]
t = open(path, encoding='utf-8').read()
if 'exfDraw(' in t:
    print('already patched'); sys.exit(0)
engine = open(os.path.join(here, 'exercise_pictures', 'engine.js'), encoding='utf-8').read()
block = open(os.path.join(here, 'exercise_pictures', 'block.js'), encoding='utf-8').read()
def one(old, new, s):
    n = s.count(old)
    if n != 1: raise SystemExit(f'expected 1 match, found {n}: {old[:70]!r}')
    return s.replace(old, new)
# 1. CSS
css = ('.exrow{display:flex;gap:.6rem;align-items:flex-start}.exrow>.exmain{flex:1}'
       '.exthumb{flex:none;display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px;min-height:0;border-radius:10px;background:transparent;font-size:.75rem;color:var(--muted)}'
       '.exfig{margin:0}.exthumb svg{display:block;height:auto;border-radius:8px;background:var(--brand-soft)}.exthumb-big{width:100%}.exthumb-big svg{width:100%!important;max-width:420px}'
       '#exBig{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:10px;z-index:2500}'
       '#exBigIn{background:var(--card);color:var(--text);border-radius:14px;padding:12px;width:min(460px,100%);max-height:100%;overflow:auto}'
       '.exboxes{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:.6rem;align-items:start;margin:.4rem 0}'
       '.exbox{border:2px solid var(--line);border-radius:12px;background:var(--card);padding:.45rem .6rem}.exbox[open]{border-color:var(--brand)}.exbox>summary{cursor:pointer;list-style-position:outside;margin-left:1rem}.exbox-h{display:inline-flex;flex-direction:column;gap:0;vertical-align:top}'
       '.exbox-new{border-style:dashed}.exbox-new>button{width:100%;text-align:left;border:0;background:none;min-height:56px}.exkind{display:block;margin:-.2rem 0 .3rem}'
       '.exboxes-bar{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:.4rem;align-items:center}.exarrange{width:100%;border:2px dashed var(--brand);border-radius:12px;padding:.5rem .7rem;background:var(--card)}.exarr-row{margin:.15rem 0}.exarr-row label{display:flex;gap:.4rem;align-items:center;min-height:44px}'
       '.exsub{border-top:1px solid var(--line);margin-top:.4rem;padding-top:.3rem}.exsub>summary{cursor:pointer;min-height:40px;display:list-item}.extag{display:inline-block;font-size:.75rem;padding:0 .4rem;border-radius:999px;background:var(--brand-soft);color:var(--brand-dark);white-space:nowrap}'
       '.exfly{display:flex;flex-wrap:wrap;gap:.35rem;margin:.35rem 0;padding:.4rem;border:1px solid var(--line);border-radius:10px;background:var(--brand-soft)}'
       '.exdbq input[type=search]{flex:1;min-width:12rem}.exownform textarea{width:100%}#exWs{margin:.3rem 0}#exWTools{gap:.35rem;margin:.2rem 0 .4rem}'
       '.fig-limb,.fig-body{stroke:var(--text);stroke-width:6;stroke-linecap:round}.fig-body{stroke-width:8}.fig-head{fill:none;stroke:var(--text);stroke-width:5}.fig-hand{fill:var(--text)}'
       '.fig-chair{stroke:var(--muted);stroke-width:5;stroke-linecap:round;opacity:.45}.fig-chair-back{fill:rgba(127,127,127,.12);stroke:var(--muted);stroke-width:4;opacity:.45}.fig-floor{stroke:var(--line);stroke-width:3}'
       '.fig-finger{stroke:var(--text);stroke-width:9;stroke-linecap:round}.fig-palm{fill:rgba(127,127,127,.15);stroke:var(--text);stroke-width:5;stroke-linejoin:round}.fig-pillow{fill:#e8c26a;stroke:#9a7a2a;stroke-width:2}\n')
t = one('.exmine{padding-left:1.4rem}', css + '.exmine{padding-left:1.4rem}', t)
# 2. Markup: My workouts + Exercise ideas
a = t.index('<h3 id="hmChair">'); b = t.index('</details>', t.index('<details id="exIdeas">')) + len('</details>')
t = t[:a] + '''<div id="exWrap"><h3 id="hmChair">🪑 My workouts</h3>
      <p class="small plannote" role="note">🩺 Not medical advice. Check with your doctor or physical therapist before you start new exercises. Go slowly, and stop if anything hurts or you feel dizzy, faint or short of breath.</p>
      <p class="small muted">Chair Tai Chi is ready for you, free. Inside it are more kinds of moves: stretch, strength, seated cardio, balance, breathing, and hands and feet. Tap <b>＋ Build my own workout</b> to make your own from any of them. Tap a box to open it, a move's name for its steps, and a small picture to see it big. <b>⚙ Arrange my list</b> hides, shows and orders the boxes.</p>
      <div class="exboxes" id="exWs"></div>
      <div class="row"><span class="small muted" id="chairStreak"></span> <span class="msg" id="chairMsg" role="status"></span></div>
      <details id="exIdeas"><summary><b>💡 More moves: your own, the free library and videos</b></summary>
        <p class="small muted">Write your own moves, or find more in the free library, then add them to any of your workouts.</p>
        <form class="row" action="https://www.youtube.com/results" method="get" target="_blank" rel="noopener noreferrer"><input type="search" name="search_query" placeholder="Find videos of any workout, e.g. chair yoga" aria-label="Find videos of any workout" style="flex:1;min-width:12rem" required><button type="submit">🎬 Find videos</button></form>
        <div class="exboxes" id="exKinds"></div>
      </details></div>''' + t[b:]
t = one('</body>', '<div id="exBig" class="hidden" role="dialog" aria-modal="true" aria-label="Bigger picture"><div id="exBigIn"></div></div>\n</body>', t)
# 3. Script: engine + block replace the old exercise block
a = t.index('// Exercise ideas (Eric 2026-12-16)'); b = t.index('function weekNumbers(')
t = t[:a] + engine + block + t[b:]
# 4. Logging names the workout
t = re.sub(r"\$\('chairDone'\)\.onclick = \(\) => \{.*?\n", lambda m: "// ✓ I did it today is now on each workout box (data-exdone).\n", t, count=1, flags=re.S)
t = one("const didToday = chairDays.includes(td); $('chairDone').dataset.today = didToday ? '1' : ''; $('chairDone').textContent = didToday ? '✓ Done today. Great job!' : '✓ I did my workout today'; renderExercises();", "renderExercises();", t)
# 5. Health menu label
t = t.replace("hmIt('weight', 'hmChair', '🪑', 'Chair workout', 'Chair Tai Chi and other gentle moves you pick')", "hmIt('weight', 'hmChair', '🪑', 'My workouts', 'Chair Tai Chi, chair yoga and your own workouts, with pictures')")
# 6. A menu link into a rolled-up box (e.g. Health › My workouts while nothing is logged yet) rolls that box down,
#    so the person never lands on an empty spot.
t = one("  if (el && el.tagName === 'DETAILS') el.open = true;",
  "  if (el && el.tagName === 'DETAILS') el.open = true;\n  const fc = el && el.closest('.card.folded'), fh = fc && fc.querySelector(':scope > .fold-h');\n  if (fh && typeof foldSet === 'function') { foldSet(fh.dataset.fold, false); foldApply(); }", t)
open(path, 'w', encoding='utf-8').write(t)
print('patched', path)

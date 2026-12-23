"""Not having this meal today (Eric 2026-12-22), for every Health Monitor copy built from this template: Greg's, Jacen's,
the standard copy, and Paulina's family Health Monitor (bar-study-buddy src/health/). Same as Eric's own Health Monitor.
- Add a meal: tick Breakfast, Lunch or Dinner and nothing reminds about it today. Kept per person and synced
  (S.mealSkips). It is never saved as a meal, and the next day starts fresh.
- Meal reminders on/off, for meals only. Pills, blood pressure and blood sugar reminders are not touched.
- Say a reading: "I'm not having lunch today".
Run after patch_doctors.py: python -I tools/patch_meal_skip.py src/template.html   (stops if any text is not found once)
"""
import sys

path = sys.argv[1]
s = open(path, encoding="utf-8").read()


def rep(a, b, count=1):
    global s
    n = s.count(a)
    if n != count:
        sys.exit(f"expected {count} of: {a[:90]!r}, found {n}")
    s = s.replace(a, b)


if 'id="mealSkip"' in s:
    sys.exit("already patched")

rep("'hx', 'doctors', 'checkins'", "'hx', 'doctors', 'mealSkips', 'checkins'", 2)

rep("""      <div class="row meal-when"><label>Meal <select id="mealSlot">""", """      <fieldset id="mealSkip" style="border:1px solid var(--line);border-radius:10px;padding:.4rem .8rem .6rem;margin:0">
        <legend><b>Not having this meal today</b></legend>
        <div class="row"><label><input type="checkbox" data-skip="breakfast"> Breakfast</label><label><input type="checkbox" data-skip="lunch"> Lunch</label><label><input type="checkbox" data-skip="dinner"> Dinner</label></div>
        <p class="small muted" style="margin:.3rem 0">A ticked meal has no reminders today. It is not saved as a meal, and tomorrow starts fresh.</p>
        <label class="small"><input type="checkbox" id="mealRemOn"> Meal reminders <span class="muted">(only meals; pills, blood pressure and blood sugar are not changed)</span></label>
      </fieldset>
      <div class="row meal-when"><label>Meal <select id="mealSlot">""")

rep("function renderHealth(){ renderDoctors(); [", "function renderHealth(){ renderDoctors(); renderMealSkips(); [")

rep("""// ---- Say a reading (Eric 2026-12-21""", """// ---- Not having this meal today (Eric 2026-12-22): for the reminders only, never a meal; the next day starts fresh ----
const SKIP_SLOTS = ['breakfast', 'lunch', 'dinner'];
const skipsToday = slot => S.mealSkips.filter(x => x.date === today() && x.slot === slot && (WHO_ACTIVE || !x.who));   // outside the Health Monitor everyone's items are together
const mealSkipped = slot => skipsToday(slot).length > 0;
function mealSkipSet(slot, on){ const mine = skipsToday(slot);
  if (!on) { mine.forEach(x => remove('mealSkips', x.id)); return ''; } if (mine.length) return '';
  const r = touch({id: uid(), date: today(), slot}); S.mealSkips.push(r); save(); return r.id; }
function renderMealSkips(){ const box = $('mealSkip'); if (!box) return;
  box.querySelectorAll('[data-skip]').forEach(c => { c.checked = mealSkipped(c.dataset.skip); }); $('mealRemOn').checked = !S.profile.mealRemOff; }
$('mealSkip').querySelectorAll('[data-skip]').forEach(c => c.onchange = () => { mealSkipSet(c.dataset.skip, c.checked); renderMealSkips(); });
$('mealRemOn').onchange = () => { S.profile.mealRemOff = !$('mealRemOn').checked; touch(S.profile); save(); };
setInterval(renderMealSkips, 60000);   // a page left open past midnight
const SKIP_MEAL = '(?:breakfast|lunch|dinner|supper)';
const SKIP_RE = new RegExp("\\\\b(?:please\\\\s+)?(?:(?:i|we)(?:'m|'re|'ll| am| are| will)?\\\\s+)?(?:just\\\\s+)?(?:no|skip|skipped|skipping|(?:turn|switch) off|not (?:having|eating|going to have|going to eat|gonna have|gonna eat)|won't (?:have|eat|be having|be eating)|will not (?:have|eat|be having|be eating)|didn't (?:have|eat)|did not (?:have|eat))\\\\s+(?:my\\\\s+|the\\\\s+|any\\\\s+)?(" + SKIP_MEAL + "(?:\\\\s*(?:,|and|or)\\\\s*(?:my\\\\s+)?" + SKIP_MEAL + ")*)(?:\\\\s+reminders?)?(?:\\\\s+(?:for\\\\s+)?(?:today|tonight|this (?:morning|afternoon|evening)))?(?=\\\\s*(?:$|[.,;!]|(?:and|but)\\\\b))", 'i');
const NOT_EATEN = /\\b(?:no|skip(?:ped|ping)?|not (?:having|eating)|(?:didn|won)['\\u2019]t (?:have|eat))\\s*$/;
function parseSkip(text){ const t = String(text || '').replace(/[\\u2018\\u2019]/g, "'"), m = t.match(SKIP_RE); if (!m) return null; const said = m[1].toLowerCase().replace(/supper/g, 'dinner');
  return {slots: SKIP_SLOTS.filter(x => said.includes(x)), rest: (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\\s+/g, ' ').replace(/^[\\s.,;!]+|[\\s.,;!]+$/g, '').replace(/^(?:and|but)\\b\\s*/i, '')}; }
// ---- Say a reading (Eric 2026-12-21""")
rep("function sayParse(text){ const base = String(text || '').trim()", "function sayParse(text){ const skip = parseSkip(text), base = (skip ? skip.rest : String(text || '')).trim()")
rep("  const m = low.match(SAY_MEAL_RE);\n", "  if (skip) out.push({kind: 'skip', slots: skip.slots, text: 'Not having ' + skip.slots.join(' or ') + ' today: no reminders for it'});\n  const mm = low.match(SAY_MEAL_RE), m = mm && !NOT_EATEN.test(low.slice(0, mm.index)) ? mm : null;   // \"I skipped lunch yesterday\" is not a meal\n")
rep("  for (const it of items) {\n    if (it.kind === 'bp')", "  for (const it of items) {\n    if (it.kind === 'skip') it.slots.forEach(x => { const id = mealSkipSet(x, true); if (id) made.push(['mealSkips', id]); });\n    if (it.kind === 'bp')")
rep("""        <li><b>Pills:</b> "medications\"""", """        <li><b>Not having a meal:</b> "I'm not having lunch today" stops today's reminders for it. No meal is saved.</li>
        <li><b>Pills:</b> "medications\"""")

# ---- the reminder itself ----
rep("&& !meals.includes(slot)) sayAlert('log', 'No ' + slot", "&& !meals.includes(slot) && !S.profile.mealRemOff && !mealSkipped(slot)) sayAlert('log', 'No ' + slot")

# ---- What's new: ships in the same version as the doctors ----
LAST = "'Doctor visits: the Doctor or clinic box now offers your doctors to pick from.'"
rep(LAST, LAST + ", " + ", ".join(repr(x) for x in [
    "🍽 Not having this meal today: tick it where you add a meal, or say \"I'm not having lunch today\". That meal's reminders stop for the day, and no meal is saved.",
    "🔔 Meal reminders can be turned off on their own, in the same place. Pills, blood pressure and blood sugar reminders stay as they are."]))
open(path, "w", encoding="utf-8").write(s)
print("patched", path)

"""Meals look like Eric's own Health Monitor (Eric 2026-12-21: "I need everyone's to look like mine").
Same order and names as his "Add a meal or snack": ⭐ My saved meals, 📷 Photos of my meal, Meal + Time eaten + Now,
Main dish / Side dishes / Dessert / Drink (each with an amount and unit), what it cost and where, 💾 Save meal,
⭐ Save as one of my meals. Every copy (Greg, Jacen, standard; Paulina's through tools/port_from_greg.py).
Run after tools/patch_hm_130.py:  python -I tools/patch_meal_layout.py src/template.html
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


if 'id="mealMain"' in s:
    sys.exit("already patched")

start = s.index('      <h2>🍽️ Meals</h2>\n')
end = s.index('      <span class="msg" id="mealMsg"></span>\n')
old = s[start:end]
ai_start = old.index('      <details id="mealAi"')
ai_end = old.index('</details>', ai_start) + len('</details>\n')
ai = old[ai_start:ai_end]
UNITS = ''.join(f'<option>{u}</option>' for u in ['', 'serving', 'plate', 'bowl', 'cup', 'piece', 'slice', 'sandwich', 'oz', 'g', 'tbsp', 'can', 'bottle', 'glass'])
amt = lambda k, label: (f'<input type="number" id="mealAmt{k}" placeholder="Amt" min="0" max="1000" step="0.25" style="width:5.5rem" inputmode="decimal" aria-label="{label} amount">'
                        f'<select id="mealUnit{k}" aria-label="{label} unit">{UNITS.replace("<option></option>", "<option value=\"\">unit</option>")}</select>')
new = f'''      <h2>🍽️ Add a meal or snack</h2>
      <details id="mealSavedBox" class="meal-fold"><summary class="btn">⭐ My saved meals (<span id="mealSavedN">0</span>)</summary><div id="favMeals"></div></details>
      <details id="mealPhotoBox" class="meal-fold trk-photo"><summary class="btn">📷 Photos of my meal</summary>
      <div class="row"><label class="btn" for="mealPhoto" style="cursor:pointer">📷 Take or add a photo</label><input type="file" id="mealPhoto" accept="image/*" capture="environment" class="hidden">
        <span id="mealPhotoShow" class="hidden"><img id="mealPhotoImg" alt="Meal photo" class="mealpic"> <button class="link" id="mealPhotoX">Remove photo</button></span></div>
      <textarea id="mealDesc" data-mic="own" rows="2" placeholder="Describe it in your own words (for example: a big plate of spaghetti with meat sauce and garlic bread)"></textarea>
      <div class="row mp-big"><button id="mealSpeak" aria-pressed="false">🎤 Say what you ate</button><span class="small muted" id="mealSpeakMsg">Tap, then say it, like "a big plate of spaghetti with meat sauce and two slices of garlic bread".</span></div>
{ai}      </details>
      <div class="row meal-when"><label>Meal <select id="mealSlot"><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Late night</option><option>Snack</option><option>Drink</option></select></label>
        <label>Time eaten <span class="small muted" id="mealAtNow">(now)</span><span class="row" style="gap:.3rem"><input type="datetime-local" id="mealAt" style="max-width:100%"><button type="button" id="mealAtNowBtn">Now</button></span></label></div>
      <label class="meal-part">Main dish<span class="row"><input type="text" id="mealWhat" list="mealPastMain" placeholder="e.g. Turkey sandwich" style="flex:1;min-width:10rem">{amt('Main', 'Main dish')}</span></label>
      <label class="meal-part">Side dishes (commas)<span class="row"><input type="text" id="mealSides" list="mealPastSide" placeholder="e.g. Green beans 1 cup, Mashed potatoes" style="flex:1;min-width:10rem"></span></label>
      <label class="meal-part">Dessert<span class="row"><input type="text" id="mealDessert" list="mealPastDessert" style="flex:1;min-width:10rem">{amt('Dessert', 'Dessert')}</span></label>
      <label class="meal-part">Drink<span class="row"><input type="text" id="mealDrink" list="mealPastDrink" placeholder="e.g. Water" style="flex:1;min-width:10rem">{amt('Drink', 'Drink')}</span></label>
      <datalist id="mealPastMain"></datalist><datalist id="mealPastSide"></datalist><datalist id="mealPastDessert"></datalist><datalist id="mealPastDrink"></datalist>
      <div id="mealAllergy" class="small trk-allergy" aria-live="polite"></div>
      <div id="mealEst" class="small trk-est"></div>
      <div class="row"><label>💲 What it cost (optional) <input type="number" id="mealCost" placeholder="e.g. 14.50" min="0" max="10000" step="0.01" style="width:8rem" inputmode="decimal"></label><label style="flex:1">Where (optional) <input type="text" id="mealPlace" placeholder="e.g. Olive Garden, or home" style="width:100%"></label><label>Carbs (g), if you know <input type="number" id="mealCarbs" min="0" max="500" style="width:7rem" inputmode="numeric"></label></div>
      <div class="row"><button class="primary" id="mealAdd">💾 Save meal</button></div>
      <p class="small muted">Nothing is kept until you press Save: the dish, sides, dessert, drink and amounts are all saved together as one meal.</p>
      <div class="row"><button class="link" id="mealSaveFav">⭐ Save as one of my meals</button></div>
'''
s = s[:start] + new + s[end:]
rep('''      <span class="msg" id="mealMsg"></span>
      <div id="favMeals"></div>
''', '''      <span class="msg" id="mealMsg"></span>
''')

# The words of every part count for the estimate (the description when there is one, so nothing counts twice).
rep("""function mealEstText(){ return $('mealDesc').value.trim() || $('mealWhat').value.trim(); }""",
    """function mealAmtText(k){ const a = $('mealAmt' + k).value, u = $('mealUnit' + k).value; return a ? a + (u ? ' ' + u : '') + ' ' : ''; }
function mealParts(){ return {main: $('mealWhat').value.trim(), sides: $('mealSides').value.split(',').map(x => x.trim()).filter(Boolean), dessert: $('mealDessert').value.trim(), drink: $('mealDrink').value.trim()}; }
function mealPartsText(){ const p = mealParts(); return [p.main && mealAmtText('Main') + p.main, ...p.sides, p.dessert && mealAmtText('Dessert') + p.dessert, p.drink && mealAmtText('Drink') + p.drink].filter(Boolean).join(', '); }
function mealEstText(){ return $('mealDesc').value.trim() || mealPartsText(); }""")
rep("""function mealFromForm(){ const w = $('mealWhat').value.trim() || $('mealDesc').value.trim().slice(0, 60); if (!w) { flashMsg('mealMsg', 'Type what you ate first, or describe it.', true); return null; }
  const m = {what: w, carbs: +$('mealCarbs').value || null}, d = $('mealDesc').value.trim(); if (d) m.desc = d;""",
    """function mealFromForm(){ const p = mealParts(), w = [p.main, ...p.sides, p.dessert, p.drink].filter(Boolean).join(' · ') || $('mealDesc').value.trim().slice(0, 60); if (!w) { flashMsg('mealMsg', 'Type at least one food or drink, or describe it.', true); return null; }
  const m = {what: w, carbs: +$('mealCarbs').value || null}, d = $('mealDesc').value.trim(); if (d) m.desc = d;
  // The parts, like Eric's Health Monitor (2026-12-21): main dish, sides, dessert, drink, their amounts, cost and where.
  const sfx = k => { const a = mealAmtText(k).trim(); return a ? ' (' + a + ')' : ''; };
  if (p.main) m.main = p.main + sfx('Main'); if (p.sides.length) m.sides = p.sides; if (p.dessert) m.dessert = p.dessert + sfx('Dessert'); if (p.drink) m.drink = p.drink + sfx('Drink');
  const cost = +$('mealCost').value; if (cost > 0) m.cost = Math.round(cost * 100) / 100; if ($('mealPlace').value.trim()) m.place = $('mealPlace').value.trim();""")
rep("""function mealFormClear(){ $('mealDesc').value = $('mealAiText').value = '';""",
    """function mealFormClear(){ ['mealSides', 'mealDessert', 'mealDrink', 'mealCost', 'mealPlace', 'mealAmtMain', 'mealAmtDessert', 'mealAmtDrink', 'mealUnitMain', 'mealUnitDessert', 'mealUnitDrink'].forEach(i => { $(i).value = ''; }); $('mealPhotoBox').open = false; $('mealDesc').value = $('mealAiText').value = '';""")
# Saved meals: the count on the button, the parts come back when logged, and the time is now unless changed.
rep("""  $('favMeals').innerHTML = fav.length ? '<div class="small"><b>⭐ My regular meals</b> (tap to log it again)</div><div class="row">'""",
    """  $('mealSavedN').textContent = fav.length;
  { const past = k => [...new Set(newest(S.meals).flatMap(m => k === 'sides' ? (m.sides || []) : [m[k]]).filter(Boolean))].slice(0, 30).map(x => `<option value="${esc(x)}">`).join('');
    $('mealPastMain').innerHTML = past('main'); $('mealPastSide').innerHTML = past('sides'); $('mealPastDessert').innerHTML = past('dessert'); $('mealPastDrink').innerHTML = past('drink'); }
  $('favMeals').innerHTML = fav.length ? '<div class="small">Tap one to log it now (as the meal and time picked below).</div><div class="row">'""")
rep("""S.meals.push(touch({id: uid(), when: new Date($('mealAt').value || Date.now()).toISOString(), slot: $('mealSlot').value, what: f.what, carbs: f.carbs || null})); save(); renderHealth(); flashMsg('mealMsg', '✔ Logged ' + f.what); };""",
    """const fw = $('mealAt').dataset.set && $('mealAt').value ? new Date($('mealAt').value).toISOString() : now();
    if (!sameNear('meals', fw, x => x.slot === $('mealSlot').value && x.what === f.what, 30)) S.meals.push(touch(Object.assign({id: uid(), when: fw, slot: $('mealSlot').value, what: f.what, carbs: f.carbs || null}, ...['main', 'sides', 'dessert', 'drink', 'cal', 'prot', 'fat', 'sodium', 'est', 'place'].filter(k => f[k] != null).map(k => ({[k]: f[k]}))))); save(); renderHealth(); flashMsg('mealMsg', '✔ Logged ' + f.what); };""")
# Now button and "(now)" for the time eaten.
rep("""setInterval(() => LIVE_AT.forEach(i => {""",
    """$('mealAtNowBtn').onclick = () => { $('mealAt').dataset.set = ''; $('mealAt').value = localDT(new Date()); $('mealAtNow').textContent = '(now)'; };
$('mealAt').addEventListener('input', () => { $('mealAtNow').textContent = $('mealAt').dataset.set ? '' : '(now)'; });
setInterval(() => LIVE_AT.forEach(i => {""")
rep("""function atOf(i){ const b = $(i), v = b.dataset.set && b.value ? new Date(b.value) : new Date(); b.dataset.set = '';""",
    """function atOf(i){ const b = $(i), v = b.dataset.set && b.value ? new Date(b.value) : new Date(); b.dataset.set = ''; if (i === 'mealAt') $('mealAtNow').textContent = '(now)';""")
# Today's meals list shows the parts on their own lines like Eric's.
rep("""<span class="t"><b>${esc(m.slot)}</b> · ${esc(m.what)}""",
    """<span class="t"><b>${esc(m.slot)}</b> · ${esc(m.main || m.what)}${m.main && (m.sides || []).length ? ' <span class="small muted">with ' + esc(m.sides.join(', ')) + '</span>' : ''}${m.main && m.dessert ? ' <span class="small muted">· dessert: ' + esc(m.dessert) + '</span>' : ''}${m.main && m.drink ? ' <span class="small muted">· drink: ' + esc(m.drink) + '</span>' : ''}${m.cost ? ' <span class="small muted">· $' + esc(m.cost.toFixed(2)) + (m.place ? ' at ' + esc(m.place) : '') + '</span>' : m.place ? ' <span class="small muted">· ' + esc(m.place) + '</span>' : ''}""")
# Style: the two fold-out buttons and the labelled parts.
rep("</style>", """.meal-fold > summary{list-style:none;display:inline-block;cursor:pointer;margin:.15rem 0}.meal-fold > summary::-webkit-details-marker{display:none}.meal-fold[open]{border:1px solid var(--line);border-radius:12px;padding:.5rem}
.meal-part{display:flex;flex-direction:column;gap:.2rem}.meal-when{align-items:flex-end}
</style>""", 1)

open(path, "w", encoding="utf-8").write(s)
print("patched", path)

"""'A better plate' under each meal, like Eric's Health Monitor (Eric 2026-12-21).
Rules copied from health-monitor server/src/meals.js (betterMeal): each item Keep / Smaller / Swap / Add,
following the diabetes plate method. Rule-based, on the device, no AI. Re-runnable.
Usage: python3 -I tools/patch_better_plate.py TEMPLATE"""
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
if 'function betterMealOf' in s:
    print('already', p); sys.exit(0)

JS = r'''
// ----- A better plate (Eric 2026-12-21): copied from Eric's Health Monitor rules. General guidance, not medical advice. -----
const BP_HAS = (t, w) => w.some(x => new RegExp('\\b' + x, 'i').test(t || ''));
const BP_DRINK = ['coffee', 'tea', 'juice', 'soda', 'water', 'lemonade', 'coke', 'pepsi', 'drink', 'shake', 'smoothie'];
const BP_DESSERT = ['pudding', 'donut', 'doughnut', 'cake', 'cookie', 'ice cream', 'brownie', 'candy', 'dessert', 'cobbler', 'pastry'];
const BP_CARB = ['pie', 'roll', 'bread', 'toast', 'cereal', 'pebbles', 'stuffing', 'potato', 'fries', 'biscuit', 'cracker', 'donut', 'rice', 'pasta', 'noodle', 'tortilla', 'bun', 'pancake', 'waffle', 'chips', 'sandwich'];
const BP_PROT = ['egg', 'turkey', 'chicken', 'chili', 'beef', 'pork', 'ham', 'fish', 'salmon', 'tuna', 'yogurt', 'peanut butter', 'steak', 'bean', 'tofu', 'cheese'];
const BP_VEG = ['salad', 'vegetable', 'veggie', 'broccoli', 'green bean', 'spinach', 'carrot', 'lettuce', 'tomato', 'cauliflower', 'zucchini', 'pepper', 'cucumber', 'asparagus', 'cabbage', 'greens', 'squash'];
const BP_SWEET = ['chocolate', 'banana', 'juice', 'soda', 'coke', 'pepsi', 'lemonade', 'sweet', 'peach', 'shake', 'smoothie'];
const BP_BIG = /\b(1\.5|2|3|4)\s*(servings?|cups?)\b|\b(1[0-9]|[2-9][0-9])\s*oz\b|\bfull\b/i;
const BP_TYPE = {Breakfast: 'breakfast', Lunch: 'lunch', Dinner: 'dinner', 'Late night': 'lateNight', Snack: 'snack'};
const BP_ADD_PROT = {breakfast: '2 eggs (scrambled or boiled)', lunch: 'Grilled chicken or turkey (3–4 oz)', dinner: 'Grilled chicken, fish or lean meat (3–4 oz)', lateNight: 'Greek yogurt or a cheese stick', snack: 'A cheese stick or a handful of nuts'};
const BP_ADD_VEG = {breakfast: 'A side of sautéed spinach and tomatoes, or fresh berries', lunch: 'Side salad with light dressing', dinner: 'Steamed green beans or broccoli (fill half the plate)', lateNight: 'Baby carrots or cucumber slices', snack: 'Baby carrots or cucumber slices'};
const bpShort = t => String(t).replace(/\s*\(.*\)\s*$/, '').replace(/\s*[-–]?\s*\d+(\.\d+)?\s*(servings?|cups?|oz|slices?|pieces?|count)\b.*$/i, '').trim() || String(t);
function bpParts(m){
  if (m.main || m.dessert || m.drink || (m.sides || []).length) return {main: m.main || null, sides: m.sides || [], dessert: m.dessert || null, drink: m.drink || null};
  const o = {main: null, sides: [], dessert: null, drink: null};
  for (const p of String(m.what || '').split(/\s*[·,\n]\s*|\s+and\s+/).map(x => x.trim()).filter(Boolean)) {
    const drink = BP_HAS(p, BP_DRINK) || (/\bmilk\b/i.test(p) && !/with milk/i.test(p)), sweet = BP_HAS(p, BP_DESSERT) || (/\bpie\b/i.test(p) && !/pot pie/i.test(p));
    if (drink && !o.drink) o.drink = p; else if (sweet && !o.dessert) o.dessert = p; else if (!o.main) o.main = p; else o.sides.push(p); }
  return o; }
function betterMealOf(m){
  const x = bpParts(m), type = BP_TYPE[m.slot] || 'dinner', food = [x.main, ...x.sides].filter(Boolean).join(' '), all = [food, x.dessert, x.drink].filter(Boolean).join(' ');
  const potOnly = /potato salad/i.test(food) && !BP_HAS(food.replace(/potato salad/gi, ''), BP_VEG);
  const a = {hasVeg: BP_HAS(food, BP_VEG) && !potOnly, hasProt: BP_HAS(food, BP_PROT), sweet: !!x.drink && BP_HAS(x.drink, BP_SWEET), onlyDessert: !x.main && !!x.dessert,
    drinkOnly: !x.main && !x.dessert && !!x.drink, vague: /\bdinner\b|\bmeal\b/i.test(food) && !BP_HAS(food, [...BP_CARB, ...BP_PROT, ...BP_VEG])};
  const isP = t => BP_HAS(t, BP_PROT), isV = t => BP_HAS(t, BP_VEG) && !/potato salad/i.test(t), isC = t => BP_HAS(t, BP_CARB) || /potato salad/i.test(t), big = t => BP_BIG.test(t), out = [];
  if (!food && !x.dessert && !x.drink) return [];
  if (a.vague) return [{part: 'Plate', text: "Details weren't recorded. Aim for ½ vegetables, ¼ lean protein, ¼ starch, and water.", change: 'add'}];
  if (a.onlyDessert) { out.push({part: 'Main', text: BP_ADD_PROT[type], change: 'add'}, {part: 'Side', text: BP_ADD_VEG[type], change: 'add'}, {part: 'Dessert', text: 'A small piece of ' + bpShort(x.dessert) + ' after the meal, or fresh berries', change: 'smaller'}); }
  else if (a.drinkOnly) out.push({part: 'Food', text: 'Add a small meal: ' + BP_ADD_PROT[type].toLowerCase() + ' and ' + BP_ADD_VEG[type].toLowerCase(), change: 'add'});
  else {
    let carb = false;
    if (x.main) {
      if (isP(x.main)) { out.push({part: 'Main', text: big(x.main) ? bpShort(x.main) + ', one serving instead of a large one' : x.main, change: big(x.main) ? 'smaller' : 'keep'}); if (isC(x.main)) carb = true; }
      else if (isC(x.main)) { out.push({part: 'Main', text: bpShort(x.main) + ', half the usual amount', change: 'smaller'}); carb = true; }
      else out.push({part: 'Main', text: x.main, change: 'keep'}); }
    for (const sd of x.sides) {
      if (isV(sd) || isP(sd)) out.push({part: 'Side', text: sd, change: 'keep'});
      else if (isC(sd) && !carb) { out.push({part: 'Side', text: big(sd) ? bpShort(sd) + ', one small serving' : sd, change: big(sd) ? 'smaller' : 'keep'}); carb = true; }
      else if (isC(sd)) out.push({part: 'Side', text: 'Swap ' + bpShort(sd) + ' for ' + BP_ADD_VEG[type].toLowerCase(), change: 'swap'});
      else out.push({part: 'Side', text: sd, change: 'keep'}); }
    if (!a.hasProt) out.push({part: 'Add', text: BP_ADD_PROT[type], change: 'add'});
    if (!a.hasVeg && !out.some(o => o.change === 'swap')) out.push({part: 'Add', text: BP_ADD_VEG[type], change: 'add'});
    if (x.dessert) out.push({part: 'Dessert', text: 'Fresh berries, or half a portion of ' + bpShort(x.dessert), change: 'swap'}); }
  if (x.drink) out.push(a.sweet ? {part: 'Drink', text: 'Water, unsweetened tea or black coffee instead of ' + bpShort(x.drink), change: 'swap'} : {part: 'Drink', text: x.drink, change: 'keep'});
  else if (!a.drinkOnly) out.push({part: 'Drink', text: 'Water', change: 'add'});
  return out; }
const BP_BADGE = {keep: ['✓', 'Keep'], smaller: ['↓', 'Smaller'], swap: ['⇄', 'Swap'], add: ['+', 'Add']};
function betterPlateHtml(m){ const b = betterMealOf(m); if (!b.length) return '';
  return '<div class="better-plate"><b class="small">🍽 A better plate</b><ul>' + b.map((r, i) => '<li>' + (r.change === 'add' && r.part !== 'Plate' && r.part !== 'Food'
    ? '<button type="button" class="chg chg-add chg-btn" data-bpadd="' + esc(m.id) + '" data-bpi="' + i + '" aria-label="Add ' + esc(r.text) + ' to this meal" title="Add this to the meal"><span aria-hidden="true">+</span> Add</button>'
    : '<span class="chg chg-' + r.change + '"><span aria-hidden="true">' + BP_BADGE[r.change][0] + '</span> ' + BP_BADGE[r.change][1] + '</span>') + ' <b>' + esc(r.part) + ':</b> ' + esc(r.text) + '</li>').join('') + '</ul></div>'; }
function wireBetterPlate(box){ box.querySelectorAll('[data-bpadd]').forEach(b => b.onclick = () => {
  const m = S.meals.find(x => x.id === b.dataset.bpadd); if (!m) return; const r = betterMealOf(m)[+b.dataset.bpi]; if (!r) return;
  const x = bpParts(m); if (r.part === 'Main' && !x.main) m.main = r.text; else if (r.part === 'Drink' && !x.drink) m.drink = r.text; else { if (!m.main && x.main) Object.assign(m, x); m.sides = [...(m.sides || []), r.text]; }
  m.what = [m.main, ...(m.sides || []), m.dessert, m.drink].filter(Boolean).join(' · '); touch(m); save(); renderHealth(); }); }
'''
CSS = ('.better-plate{margin:.35rem 0 .1rem;padding:.35rem .5rem;border-left:3px solid var(--brand,#2563eb);background:rgba(37,99,235,.05);border-radius:4px;min-width:0;overflow-wrap:anywhere}'
       '.better-plate ul{margin:.2rem 0 0;padding-left:0;list-style:none}.better-plate li{margin:.15rem 0;font-size:.92rem}'
       '.chg{display:inline-block;font-size:.78rem;font-weight:700;padding:.05rem .4rem;border-radius:999px;border:1px solid currentColor;margin-right:.15rem;white-space:nowrap}'
       '.chg-keep{color:#047857}.chg-smaller{color:#b45309}.chg-swap{color:#7c3aed}.chg-add{color:#1d4ed8}.chg-btn{background:none;cursor:pointer;font:inherit;font-size:.78rem;font-weight:700;min-height:28px}')

old = "['food']))}</span>${xBtn(m.id)}</div>`).join('')"
assert s.count(old) == 1, 'meal row marker'
s = s.replace(old, "['food']))}${betterPlateHtml(m)}</span>${xBtn(m.id)}</div>`).join('')")
old2 = "  wireDeletes($('mealToday'), 'meals');"
assert s.count(old2) == 1
s = s.replace(old2, old2 + " wireBetterPlate($('mealToday'));")
anchor = 'function mealFromForm(){'
assert s.count(anchor) == 1
s = s.replace(anchor, JS.strip() + '\n' + anchor)
i = s.index('</style>'); s = s[:i] + CSS + s[i:]
open(p, 'w', encoding='utf-8').write(s)
print('patched', p)

"""One-time patch (1.9.4, Eric 2026-12-17): "✅ My to-dos" on the Today page. Eric's rule for every copy: wherever a
person's to-do list lives, it can always be reached from their Study Buddy, and every copy has a clear "Make a new list".
Paulina's to-do lists live in her Health Monitor (health/?who=paulina, saved in hm_paulina_state on this device). This
card reads and changes that SAME list (no second copy): tick done, add a to-do, make a new list, open all lists, add from
a photo. The Health Monitor sees each change at once (it listens for storage changes) and syncs it to her other devices.
Applied to src/template.html and index.html; demo/index.html is rebuilt from index.html by tools/make_demo.py."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rep(t, a, b):
    assert t.count(a) == 1, (a[:70], t.count(a)); return t.replace(a, b)
HTML_AT = '    <div class="tiles" id="tiles"></div>\n'
CARD = '''    <div class="card" id="tdCard">
      <h2>✅ My to-dos</h2>
      <p class="small muted" style="margin:.2rem 0 .5rem">The same lists as in your Health Monitor. A change here shows there too.</p>
      <div id="tdList"></div>
      <div class="row" style="margin-top:.5rem"><input type="text" id="tdNew" placeholder="Something to do" maxlength="200" aria-label="Something to do" style="flex:1;min-width:10rem"><button class="primary" id="tdAdd">Add</button></div>
      <div class="row" style="margin-top:.5rem"><button id="tdMake">➕ Make a new list</button><button id="tdPhoto">📷 Add from a photo</button><button id="tdAll">📋 All my lists</button></div>
      <div class="row hidden" id="tdMakeRow" style="margin-top:.4rem"><input type="text" id="tdMakeName" placeholder="Name of the new list" maxlength="80" aria-label="Name of the new list" style="flex:1;min-width:10rem"><button class="primary" id="tdMakeGo">Make it</button></div>
      <p class="small muted" id="tdMsg" aria-live="polite"></p>
    </div>
'''
JS_AT = "hmDraw();\n"
JS = r"""hmDraw();

// ===================== ✅ MY TO-DOS (1.9.4, Eric 2026-12-17) =====================
// The to-do lists Paulina keeps in her Health Monitor (hm_paulina_state › projects), shown and changed right here. One
// list, not a copy: each change is saved straight into the Health Monitor's own record, stamped like the Health Monitor
// stamps it (so its device sync merges it the same way), and an open Health Monitor window picks it up at once.
const TD_WHO = 'paulina', TD_KEY = 'hm_' + TD_WHO + '_state';
const tdId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// null = the record is there but can't be read: then nothing is written, so the Health Monitor's data is never replaced.
function tdRead(){ const raw = ls.get(TD_KEY); if (!raw) return {projects: [], gone: {}};
  try { const o = JSON.parse(raw); if (!o || typeof o !== 'object') return null; if (!Array.isArray(o.projects)) o.projects = []; if (!o.gone || typeof o.gone !== 'object') o.gone = {}; return o; } catch(e) { return null; } }
function tdSave(o, p){ const t = new Date().toISOString(); if (p) p.at = t; o.updated = t; return ls.set(TD_KEY, JSON.stringify(o)); }
function tdSay(t){ document.getElementById('tdMsg').textContent = t; }
function tdDue(d){ if (!d) return ''; const td = today(); if (d < td) return '<span class="small" style="color:var(--bad,#b42318);font-weight:600">· late</span>';
  if (d === td) return '<span class="small" style="color:#9a6700;font-weight:600">· due today</span>';
  const x = new Date(d + 'T12:00:00'); return '<span class="small muted">· due ' + esc(x.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'})) + '</span>'; }
function tdDraw(){ const box = document.getElementById('tdList'); if (!box) return; const o = tdRead();
  if (!o) { box.innerHTML = '<p class="small muted">Your to-do lists could not be read here. Open them with 📋 All my lists.</p>'; return; }
  const open = []; o.projects.forEach(p => (p.items || []).forEach(i => { if (i && !i.sect && !i.done && !(o.gone || {})[i.id]) open.push({p, i}); }));
  open.sort((a, b) => (a.i.due || '9999') < (b.i.due || '9999') ? -1 : (a.i.due || '9999') > (b.i.due || '9999') ? 1 : String(b.i.added || '').localeCompare(String(a.i.added || '')));
  box.innerHTML = open.length ? open.slice(0, 8).map(({p, i}) => `<label class="item" style="display:flex;gap:.6rem;align-items:flex-start;padding:.35rem 0"><input type="checkbox" data-tdp="${esc(p.id)}" data-tdi="${esc(i.id)}" style="width:22px;height:22px" aria-label="Done: ${esc(i.text)}"><span>${esc(i.text)} <span class="small muted">· ${esc(p.title || 'My list')}</span> ${tdDue(i.due)}</span></label>`).join('')
    + (open.length > 8 ? `<p class="small muted">and ${open.length - 8} more in 📋 All my lists</p>` : '')
    : '<p class="small muted">Nothing to do. Add something below, or make a new list.</p>';
  box.querySelectorAll('[data-tdp]').forEach(c => c.onchange = () => { const o2 = tdRead(); if (!o2) { tdDraw(); return; }
    const p = o2.projects.find(x => x.id === c.dataset.tdp), i = p && (p.items || []).find(x => x.id === c.dataset.tdi); if (!i) { tdDraw(); return; }
    i.done = true; i.doneAt = new Date().toISOString(); if (tdSave(o2, p)) tdSay('✔ Done: ' + i.text); setTimeout(tdDraw, 300); }); }
function tdInit(){ if (!document.getElementById('tdCard')) return;
  const openHm = part => { const url = 'health/?who=' + TD_WHO + '#w=projects' + (part ? '&p=' + part : ''); let w = null; try { w = window.open(url, 'hm-' + TD_WHO + '-projects'); } catch(e) {}
    if (w) { try { w.focus(); } catch(e) {} } else location.href = url; };
  document.getElementById('tdAll').onclick = () => openHm('');
  document.getElementById('tdPhoto').onclick = () => openHm('photos');
  document.getElementById('tdAdd').onclick = () => { const inp = document.getElementById('tdNew'), v = inp.value.trim().slice(0, 200); if (!v) { inp.focus(); return; }
    const o = tdRead(); if (!o) { tdSay('Could not add it here. Use 📋 All my lists.'); return; }
    let p = o.projects.find(x => x.title === 'My to-dos'); const t = new Date().toISOString();
    if (!p) { p = {id: tdId(), title: 'My to-dos', items: [], created: t}; o.projects.push(p); }
    if (!Array.isArray(p.items)) p.items = [];
    p.items.push({id: tdId(), text: v, done: false, added: t, due: null});
    if (tdSave(o, p)) { inp.value = ''; tdSay('✔ Added to "My to-dos".'); } tdDraw(); inp.focus(); };
  document.getElementById('tdNew').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('tdAdd').click(); });
  document.getElementById('tdMake').onclick = () => { document.getElementById('tdMakeRow').classList.remove('hidden'); tdSay(''); document.getElementById('tdMakeName').focus(); };
  document.getElementById('tdMakeGo').onclick = () => { const inp = document.getElementById('tdMakeName'), name = inp.value.trim().slice(0, 80); if (!name) { inp.focus(); return; }
    const o = tdRead(); if (!o) { tdSay('Could not make it here. Use 📋 All my lists.'); return; }
    const p = {id: tdId(), title: name, items: [], created: new Date().toISOString()}; o.projects.unshift(p);
    if (tdSave(o, p)) { inp.value = ''; document.getElementById('tdMakeRow').classList.add('hidden'); tdSay('✔ New list "' + name + '" made. Add to it in 📋 All my lists (type, photo or Claude).'); } tdDraw(); };
  document.getElementById('tdMakeName').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('tdMakeGo').click(); });
  window.addEventListener('storage', e => { if (e.key === null || e.key === TD_KEY || e.key === 'demo:' + TD_KEY) tdDraw(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tdDraw(); });
  tdDraw(); }
try { tdInit(); } catch(e) { console.warn('my to-dos', e); }
"""
for name in ('src/template.html', 'index.html'):
    p = os.path.join(ROOT, name)
    t = open(p, encoding='utf-8').read()
    t = rep(t, HTML_AT, CARD + HTML_AT)
    t = rep(t, JS_AT, JS)
    t = rep(t, "const APP_VERSION = '1.9.3'", "const APP_VERSION = '1.9.4'")
    open(p, 'w', encoding='utf-8', newline='').write(t)
    print('patched', name)

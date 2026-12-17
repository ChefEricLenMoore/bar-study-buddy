"""One-time patch (1.11.0, 2026-12-17, Eric): Paulina's gets the rest of the standard layout from Greg's/Jacen's:
the name row (◀ ▶, name, extra-name list, separate ▾ menu), 📝 Schoolwork task fly-out (Essay writing ▸ New essay +
saved essays, Quiz me, Flashcards, Notes), ✍️ Write it here, and top-bar buttons for My to-dos, each to-do list,
each class and each Health Monitor person. Uses Greg's patch files (gregs-study-buddy/tools) so every copy matches.
Usage: python3 -I tools/patch_standard_more.py   (patches src/template.html and index.html)"""
import os, sys, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GT = os.path.join(os.path.dirname(ROOT), 'gregs-study-buddy', 'tools')
def load(n):
    s = importlib.util.spec_from_file_location(n, os.path.join(GT, n + '.py')); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
NR, SW, PAD = load('patch_name_row'), load('patch_schoolwork'), load('patch_essay_pad')

def rep(t, a, b):
    assert t.count(a) == 1, (a[:80], t.count(a))
    return t.replace(a, b, 1)

NAV_JS = r"""// ===== BACK AND FORWARD (Eric 2026-12-17, every copy): ◀ ▶ just left of the name. Each window keeps its own list of screens. =====
var NAV = [], NAV_I = -1, NAV_BUSY = false;
function navDraw(){ document.querySelectorAll('[data-nav=back]').forEach(b => { b.disabled = !(NAV_I > 0 || current !== 'today'); b.title = 'Back'; });
  document.querySelectorAll('[data-nav=fwd]').forEach(b => { b.disabled = NAV_I >= NAV.length - 1; b.title = 'Forward'; }); }
function navNote(t){ if (NAV_BUSY) return navDraw(); if (NAV[NAV_I] === t) return navDraw(); NAV = NAV.slice(0, NAV_I + 1); NAV.push(t); if (NAV.length > 60) NAV.shift(); NAV_I = NAV.length - 1; navDraw(); }
function navGo(t){ NAV_BUSY = true; try { showTab(t); } finally { NAV_BUSY = false; } navDraw(); }
function navBack(){ if (NAV_I > 0) { NAV_I--; return navGo(NAV[NAV_I]); } if (current !== 'today') showTab('today'); }
function navFwd(){ if (NAV_I < NAV.length - 1) { NAV_I++; navGo(NAV[NAV_I]); } }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-nav]'); if (!b || b.disabled) return; if (b.dataset.nav === 'back') navBack(); else navFwd(); });
document.addEventListener('keydown', e => { if (!e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowLeft') { e.preventDefault(); navBack(); } else if (e.key === 'ArrowRight') { e.preventDefault(); navFwd(); } });
navNote(current); navDraw();
"""

BAR_GO = ("const to = el => { if (el) setTimeout(() => el.scrollIntoView({block: 'start'}), 60); };"
          " if (k === 'writing') { showTab('essays'); to($('wrCard')); } else if (k === 'cards') showTab('cards'); else if (k === 'notes') showTab('classes');"
          " else if (k === 'quiz') { showTab('cards'); }")
BAR_DOCS = """const SW_DOCS = () => esOf(null).map(e => [e.id, (esWork(e) ? '💼 ' : '🎓 ') + (e.title || 'Essay')]);
function swDoc(id){ showTab('essays'); esOpen(id); }
function swNewDoc(){ showTab('essays'); esKind(); }   // School (AI tutors) or Work (AI drafts for you to check)
"""
ITEMS = r"""// Paulina's own items for the top bar (Eric 2026-12-17): every to-do list, every class, every Health Monitor person.
const TB_LISTS = () => { let lists = []; try { lists = (tdRead().projects || []).filter(p => p && p.id); } catch(e) {}
  let ppl = {}; try { ppl = Object.assign({}, HM_STD, hmAdded()); } catch(e) {}
  return [].concat(lists.map(p => ['list:' + p.id, '📋 ' + (p.title || p.name || 'List')]),
    (M.classes || []).map(c => ['course:' + c.id, '🎓 ' + (c.name || 'Class')]),
    Object.entries(ppl).map(([k, n]) => ['hm:' + k, '❤️ Health: ' + n])); };
function tbOpenItem(to){ const i = to.indexOf(':'), k = to.slice(0, i), id = to.slice(i + 1);
  if (k === 'list') { const url = 'health/?who=' + TD_WHO + '#w=projects'; if (HM_PHONE) location.href = url; else if (!window.open(url, 'sb-hm-' + TD_WHO)) location.href = url; }
  else if (k === 'course') { showTab('classes'); setTimeout(() => { const d = document.querySelector('[data-clsbox="' + CSS.escape(id) + '"]'); if (d) d.scrollIntoView({block: 'start'}); }, 80); }
  else if (k === 'hm') openHealth(id); }   // computer: its own window; phone/tablet: same screen
"""

def patch(t):
    if 'function swGo(' in t: return t
    # 1. name row: ◀ ▶  name  extra-name list  ▾ (the menu opens under the ▾)
    i = t.index('<div class="title-row"><h1 class="app-h1">'); j = t.index('</div>', i)
    row = t[i:j]
    m0 = row.index('<span class="app-menu hidden" id="appMenu"'); m1 = row.index('</span></h1>') + len('</span>')
    menu = row[m0:m1]
    sel0 = row.index('<label for="hdrBuddy"'); sel = row[sel0:]
    menu = menu.replace('<button type="button" role="menuitem" data-am="essays">✍️ Essays and Writing helper</button>',
                        '<button type="button" role="menuitem" data-am="essays">✍️ Essays and Writing helper</button>' + SW.sw_menu())
    assert 'swBtn' in menu
    new = ('<div class="title-row">' + NR.ARROWS + '<h1 class="app-h1"><span id="appTitle">Paulina\'s Study Buddy</span></h1>' + sel
           + '<span class="app-menu-wrap">' + NR.MENU_BTN + menu + '</span>')
    t = t[:i] + new + t[j:]
    t = rep(t, '.app-menu{position:absolute;left:0;', '.app-menu-wrap{position:relative;display:inline-flex}.navarrows{display:inline-flex;gap:4px;align-self:center}.navarrows button{min-width:40px;padding:.35rem .5rem;font-size:1rem;line-height:1}.navarrows button:disabled{opacity:.35;cursor:default}\n'
            + NR.NAV_CSS + '\n' + SW.SW_CSS + PAD.PAD_CSS + '@media (max-width:600px){.app-menu-wrap .app-menu{left:auto;right:0}}\n.app-menu{position:absolute;left:0;')
    t = rep(t, "  ls.set('sb_tab', t); window.scrollTo(0, 0); tabsInView(); }", "  ls.set('sb_tab', t); window.scrollTo(0, 0); tabsInView(); if (typeof navNote === 'function') navNote(t); }")
    # 2. the ▾ menu: the Schoolwork fly-out closes with it
    # 3. top bar: My to-dos on from the start; lists, classes, Health people; Schoolwork task and Quiz me
    # 4. ✍️ Write it here, the same as Greg's/Jacen's (Paulina's keeps her writing in M)
    js = PAD.PAD_JS.replace('S.essays', 'M.essays').replace('touch(x); save();', 'mTouch(x); mSave();')
    t = rep(t, """<button class="primary big" data-esedit>2 · 📄 Open in my editor (Word)</button>""",
               """<button class="primary big" data-eswrite>2 · ✍️ Write it here</button><button data-esedit>📄 Or open it in Word or Pages</button>""")
    t = rep(t, "B('[data-esplan]').onclick = () => esPlan(e.id); B('[data-esedit]')", "B('[data-eswrite]').onclick = () => esWrite(e.id); B('[data-esplan]').onclick = () => esPlan(e.id); B('[data-esedit]')")
    t = rep(t, "function esFeedback(id){ const e = M.essays.find(x => x.id === id); if (!e) return;", "function esFeedback(id, fromPad){ const e = M.essays.find(x => x.id === id); if (!e) return;")
    t = rep(t, "const B = s => $('esBody').querySelector(s); B('[data-esback]').onclick = () => esOpen(id); B('[data-espick]')",
               "if (e.draft) $('esDraft').value = e.draft; const B = s => $('esBody').querySelector(s); B('[data-esback]').onclick = () => fromPad ? esWrite(id) : esOpen(id); B('[data-espick]')")
    t = rep(t, "M.essays.push(e); mSave(); renderWriting(); folderSoon(); esOpen(e.id); }; }", "M.essays.push(e); mSave(); renderWriting(); folderSoon(); esWrite(e.id); }; }")
    t = rep(t, "$('esClose').onclick = () => { $('esModal').classList.add('hidden'); ES = null; };", "$('esClose').onclick = () => { esFlush(); $('esModal').classList.add('hidden'); ES = null; };")
    t = rep(t, "function esShow(h, html, cls){ ", "function esShow(h, html, cls){ $('esModal').classList.remove('es-wide'); ")
    k = t.rindex('</body>')
    t = t[:k] + '<script>\n' + NAV_JS + SW.sw_js(BAR_GO) + BAR_DOCS + ITEMS + js + '</script>\n' + t[k:]
    return t

if __name__ == '__main__':
    for f in ('src/template.html', 'index.html'):
        p = os.path.join(ROOT, f); s = open(p, encoding='utf-8', newline='').read(); out = patch(s)
        open(p, 'w', encoding='utf-8', newline='').write(out); print('patched', f)

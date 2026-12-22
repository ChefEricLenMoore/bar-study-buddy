"""✍️ Essays open in the person's own writing program, and what they save is read back (Eric 2026-12-21, Offline Notes 23; every copy).

One file per essay in the folder picked for this computer (<course>/Writing/<title>.docx) with the words typed in the app too;
the app notices each save and reads it in; a file somebody saved is never written over. Each person picks their program
(Word, Google Docs, Pages, LibreOffice, another). Code: tools/word_files/ (word.js, docx.js), the same for every web copy.
Runs on Greg's/Jacen's/standard template and on Paulina's study page (src/template.html and index.html). Safe to run again.
Usage: python3 -I tools/patch_word_files.py FILE [FILE ...]
"""
import os, re, sys
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'word_files')
def rd(n): return open(os.path.join(HERE, n), encoding='utf-8').read()

WF_GREG = r"""// How this copy names its things for the shared "write in your own program" part below (tools/word_files/word.js)
const wfClassDir = c => { const nm = x => mirName(x.name + (x.term ? ' (' + x.term + ')' : '')), n = nm(c), k = S.classes.filter(x => nm(x).toLowerCase() === n.toLowerCase()).indexOf(c); return k > 0 ? n + ' ' + (k + 1) : n; };   // the same folder names as mirWanted
const WF = {key: 'gsb_writer', ok: () => MIR_OK, phone: () => ['ios', 'android'].includes(instWhere()), linked: async () => !!MIR.h, root: async () => MIR.h && MIR.perm === 'granted' ? MIR.h : null, rootName: async () => MIR.h ? MIR.h.name : '', stamp: async () => MIR.stamp || '',
  ask: async () => { try { MIR.perm = await MIR.h.requestPermission({mode: 'readwrite'}); } catch(e) { MIR.perm = 'prompt'; } mirDraw(); if (MIR.perm === 'granted') mirSoon(1500); return MIR.perm === 'granted'; }, pick: mirPick,
  list: () => S.essays, save: e => { touch(e); save(); }, draw: () => { renderWriting(); }, paras: esParas, toast, msg: (id, t, bad) => { if ($(id)) flashMsg(id, t, bad); }, file: t => mirName(t),
  dir: e => { const c = S.classes.find(x => x.id === e.cls); return c ? wfClassDir(c) + '/Writing' : esWork(e) ? 'Work writing' : e.cls ? 'Writing from removed classes' : 'Writing'; },
  recGet: id => lecIdb('dir', 'readonly', s => s.get(id)), recPut: r => lecIdb('dir', 'readwrite', s => s.put(r)), recDel: id => lecIdb('dir', 'readwrite', s => s.delete(id)), recs: async () => (await lecIdb('dir', 'readonly', s => s.getAll()) || []).filter(r => /^w:/.test(r.id)),
  // a file made before 1.12.0 (no mark inside): known by the old list of files the app wrote
  legacy: async (e, root) => { const p = wfPlace(e); if (S.essays.some(x => x !== e && wfPlace(x).toLowerCase() === p.toLowerCase())) return null;
    for (const path of [p + '.docx', 'Writing from removed classes/' + wfName(p) + '.docx']) { const was = await lecIdb('mir', 'readonly', s => s.get(path)), h = was && await wfHandle(root, path); if (!h) continue; const f = await h.getFile(); return {path, h, untouched: f.size === was.size && f.lastModified === was.mt}; }
    return null; }};
"""
WF_PAULINA = r"""// How this copy names its things for the shared "write in your own program" part below (tools/word_files/word.js)
const WF = {key: 'sb_writer', ok: () => FOLDER_OK, phone: () => mWhere() !== 'computer', linked: async () => !!await folderHandle(), root: async () => { if (folderState !== 'on') return null; return folderHandle(); }, rootName: async () => ((await folderHandle()) || {}).name || '', stamp: async () => ((await folderMisc('folder')) || {}).stamp || '',
  ask: async () => { try { const h = await folderHandle(); if (h && await h.requestPermission({mode: 'readwrite'}) === 'granted') { folderState = 'on'; folderDraw(); folderSoon(); return true; } } catch(e) {} return false; }, pick: folderPick,
  list: () => M.essays, save: e => { mTouch(e); mSave(); folderSoon(); }, draw: () => { renderWriting(); }, paras: e => esDocParas(e, new Date(e.made || 0)), toast: mToast, msg: mMsg, file: t => fName(t),
  dir: e => { const c = M.classes.find(x => x.id === e.cls); return c ? fName(c.name + (c.term ? ' (' + c.term + ')' : '')) + '/Writing' : esWork(e) ? 'Work writing' : 'Other writing'; },
  recGet: folderMisc, recPut: folderMiscPut, recDel: id => lecIdb('misc', 'readwrite', s => s.delete(id)), recs: async () => (await lecIdb('misc', 'readonly', s => s.getAll()) || []).filter(r => /^w:/.test(r.id)),
  // a file made before 1.14.0 (no mark inside): known by the old list of files the app wrote
  legacy: async (e, root) => { const p = wfPlace(e); if (M.essays.some(x => x !== e && wfPlace(x).toLowerCase() === p.toLowerCase())) return null; const path = p + '.docx', sig = (((await folderMisc('fidx')) || {}).files || {})[path], h = sig && await wfHandle(root, path); return h ? {path, h, untouched: await folderSame(h, sig)} : null; }};
"""

NEWS = ("  {v: '%s', title: 'Write in your own program, and it comes back by itself', items: ["
        "'✍️ Essays: pick the program you write in (Word, Google Docs, Pages, LibreOffice or another). You can change it any time.', "
        "'On a computer with Chrome or Edge, each essay has its own file in your course folder, with your title, assignment, plan and everything you typed. Open it, write, save. Study Buddy reads what you saved by itself.', "
        "'The list of essays shows how many words each one has and when you last saved it. Opening an essay again uses the same file.', "
        "'A file you saved is never written over. If you wrote in both places, both are kept and you pick.', "
        "'On a phone or tablet, or with Google Docs: write there, then tap 📥 Bring my file back.']},\n")

def patch(path):
    s = open(path, encoding='utf-8').read()
    if 'function wfOne(' in s: print('already patched', path); return
    paulina = 'const FOLDER_OK' in s
    def rep(a, b, n=1):
        nonlocal s
        assert s.count(a) == n, (path, s.count(a), a[:100]); s = s.replace(a, b)

    # ---- the Word file: the words typed in the app go in, and a mark says which essay it is
    rep("function docxMake(paras){ const x", "function docxMake(paras, essay){ const x")
    rep("""ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'}""",
        """ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' + (essay ? '<Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/>' : '') + '</Types>'}""")
    rep("""Target="word/document.xml"/></Relationships>'},""",
        """Target="word/document.xml"/>' + (essay ? '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties" Target="docProps/custom.xml"/>' : '') + '</Relationships>'},
    ...(essay ? [{name: 'docProps/custom.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="StudyBuddyEssay"><vt:lpwstr>' + x(essay) + '</vt:lpwstr></property></Properties>'}] : []),""")
    # reading: one part of the file, then its words
    a = s.index("async function docxText(buf){"); m = re.compile(r"\n  throw new Error\('no text'\); \}\n").search(s, a); old = s[a:m.end()]
    new = old.replace("async function docxText(buf){", "async function docxPart(buf, part){").replace("if (name === 'word/document.xml')", "if (name === part)").replace("throw new Error('no text'); }", "return null; }")
    i = new.index("      const un = s => s.replace("); j = new.index("\n", new.index("return xml.replace(", i)); new = new[:i] + "      return xml; }" + new[j:]
    s = s.replace(old, new + rd('docx.js'))

    E, SAVE = ('M', 'mSave();') if paulina else ('S', 'save();')
    if paulina:
        rep("paras.push(['h', esWork(e) ? 'My document' : 'My essay'], ['', '']); return paras; }",
            "paras.push(['h', esWork(e) ? 'My document' : 'My essay'], ...String(e.draft || '').split('\\n').map(l => ['', l])); return paras; }")
        a = s.index('// "Open in my editor": a real Word file.'); b = s.index("$('esClose').onclick"); s = s[:a] + s[b:]
    else:
        rep("paras.push(['h', esWork(e) ? 'My document' : 'My essay'], ['', '']);", "paras.push(['h', esWork(e) ? 'My document' : 'My essay'], ...String(e.draft || '').split('\\n').map(l => ['', l]));")
        a = s.index("  if (e.feedback && e.feedback.length) { const f = e.feedback[e.feedback.length - 1]; paras.push(['h', 'Latest feedback from my AI'])"); b = s.index("  return paras; }", a); s = s[:a] + s[b:]
        rep('// "Open in my editor": a real Word file. On iPhone and iPad it goes to the Share sheet (pick Pages or Word); elsewhere it downloads.\n', "// What goes in the essay's file: title, course, date, assignment, plan, then the words written so far.\n")
        a = s.index("async function esEditor(id){"); b = s.index("// ----- tiny Word (.docx) writer", a); s = s[:a] + s[b:]

    # ---- the essay's screens
    rep("<button data-esedit>📄 Or open it in Word or Pages</button>", "<button class=\"primary big\" data-esedit>${wfBtn()}</button><button data-esbring>📥 Bring my file back</button>")
    rep("B('[data-esedit]').onclick = () => esEditor(e.id);", "B('[data-esedit]').onclick = () => esEditor(e.id); B('[data-esbring]').onclick = () => wfBring(e.id); wfBar(e.id);")
    a = s.index("esShow(e.title || 'Writing', `", s.index("function esOpen(id){")) + len("esShow(e.title || 'Writing', `"); s = s[:a] + '<div id="wfBar" style="display:flex;flex-direction:column;gap:.4rem"></div>' + s[a:]
    rep('<div class="es-pad"><div><textarea id="esPad"', '<div id="wfBar" style="display:flex;flex-direction:column;gap:.4rem"></div><div class="es-pad"><div><textarea id="esPad"')
    rep("<li>Want it in Word or Pages? Tap <b>📄 Open in Word or Pages</b>.</li>", "<li>Want to write in your own program? Tap <b>${wfBtn()}</b>. Write and save there; Study Buddy reads what you saved.</li>")
    rep("<button data-esword>📄 Open in Word or Pages</button>", "<button data-esword>${wfBtn()}</button>")
    rep("  $('esModal').classList.add('es-wide');\n  const pad = $('esPad')", "  $('esModal').classList.add('es-wide'); wfBar(id);\n  const pad = $('esPad')")
    # the lists: how many words, and when the file was last saved
    rep("${esc(esWhat(e))} · ${e.outline ? 'plan saved' : 'no plan yet'}", "${esc(esWhat(e))} · ${esc(wfLine(e))} · ${e.outline ? 'plan saved' : 'no plan yet'}")
    rep("""<span class="small muted">${e.outline ? 'Plan saved' : 'No plan yet'} · ${(e.feedback || []).length} feedback</span></button>`).join('') : '<p class="empty">No""" if not paulina else """<span class="small muted">${e.outline ? 'Plan saved' : 'No plan yet'} · ${(e.feedback || []).length} feedback</span></button>`).join('') : '<p class="empty">Nothing yet.""",
        """<span class="small muted">${esc(wfLine(e))} · ${e.outline ? 'plan saved' : 'no plan yet'} · ${(e.feedback || []).length} feedback</span></button>`).join('') : '<p class="empty">""" + ('Nothing yet.' if paulina else 'No'))

    # ---- the folder: essays are looked after by word.js now, everything else as before
    if paulina:
        rep("      for (const e of M.essays.filter(x => x.cls === c.id)) W(d + '/Writing/' + fName(e.title || 'Essay') + '.docx', e); }\n    for (const e of M.essays.filter(x => !M.classes.some(c => c.id === x.cls))) W((esWork(e) ? 'Work writing' : 'Other writing') + '/' + fName(e.title || 'Writing') + '.docx', e);\n", "    }\n")
        rep("typeof v === 'string' ? enc.encode(v) : new Uint8Array(await docxMake(esDocParas(v, new Date(v.made || 0))).arrayBuffer());", "enc.encode(v);")
        rep("    const idx = (await folderMisc('fidx'))", "    const badWord = await wfAll();   // the essays: made once, read back after each save (tools/word_files)\n    const idx = (await folderMisc('fidx'))")
        rep("for (const [path, crc] of Object.entries(old)) { if (files[path]) continue;", "for (const [path, crc] of Object.entries(old)) { if (files[path]) continue; if (/\\.docx$/i.test(path)) { if (badWord) files[path] = crc; continue; }   // essays: never removed from here\n     ")
        rep("await folderMiscPut({id: 'folder', h});", "const was = await folderMisc('folder'); let same = false; try { same = !!(was && was.h && await was.h.isSameEntry(h)); } catch(e) {}\n    await folderMiscPut({id: 'folder', h, stamp: same ? was.stamp || '' : mUid()});")
        rep("x.draft = ES_T.v; mTouch(x); mSave(); }", "x.draft = ES_T.v; mTouch(x); mSave(); folderSoon(); }")
        rep("It is a one-way copy of what the app holds (never read back), rewritten", "It is a one-way copy of what the app holds (never read back, except the essays: see tools/word_files), rewritten")
    else:
        rep("    esOf(c.id).forEach(e => { const p = esParas(e), sig = mirSig(JSON.stringify(p.slice(3))); put(dir + '/Writing/' + uniq(dir + '/Writing', mirName(e.title || 'Essay')) + '.docx', sig, () => docxMake(p)); }); }\n", "  }\n")
        a = s.index("  S.essays.filter(e => !S.classes.some(c => c.id === e.cls)).forEach(e => { const dir ="); b = s.index("  return want; }", a); s = s[:a] + s[b:]
        rep("  try { const want = await mirWanted(), had = new Map();", "  try { const badWord = await wfAll();   // the essays: made once, read back after each save (tools/word_files)\n    const want = await mirWanted(), had = new Map();")
        rep("    for (const [path, h] of had) { if (want.has(path)) continue;\n", "    for (const [path, h] of had) { if (want.has(path)) continue; if (/\\.docx$/i.test(path)) { if (!badWord) await lecIdb('mir', 'readwrite', s => s.delete(path)); continue; }   // essays: never removed from here\n")
        rep("if (r && r.h) { MIR.h = r.h;", "if (r && r.h) { MIR.h = r.h; MIR.stamp = r.stamp || '';")
        rep("  MIR.h = h; MIR.perm = 'granted'; await lecIdb('dir', 'readwrite', s => s.put({id: 'root', h}))", "  let same = false; try { same = !!(MIR.h && await MIR.h.isSameEntry(h)); } catch(e) {}\n  MIR.stamp = same ? MIR.stamp || '' : uid(); MIR.h = h; MIR.perm = 'granted'; await lecIdb('dir', 'readwrite', s => s.put({id: 'root', h, stamp: MIR.stamp}))")
        rep("so it isn't offered there.\n", "so it isn't offered there.\n// The essays are the exception: they are read back after the person saves them (tools/word_files).\n")
        rep("""The draft itself is not kept.\n""", """The draft is kept with the essay.\n""")
    mark = "document.addEventListener('visibilitychange', () => { if (document.hidden) esFlush(); }); window.addEventListener('pagehide', esFlush);\n"
    rep(mark, mark + (WF_PAULINA if paulina else WF_GREG) + rd('word.js'))
    # ---- what's new, and the version
    v, was = ('1.14.0', '1.13.0') if paulina else ('1.12.0', '1.11.1')
    if "APP_VERSION = '%s'" % was in s:
        s = s.replace("APP_VERSION = '%s'" % was, "APP_VERSION = '%s'" % v, 1); rep("const APP_NEWS = [\n", "const APP_NEWS = [\n" + NEWS % v)
    open(path, 'w', encoding='utf-8').write(s); print('patched', path)

if __name__ == '__main__':
    for p in sys.argv[1:]: patch(p)

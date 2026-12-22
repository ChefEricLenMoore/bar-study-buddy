/* Glue between the spoken helpers (gregs-study-buddy tools/helpers/helpers.js) and Paulina's study app: Quiz me out loud from
   the bar flashcards, own flashcards and lecture notes; breaks for the class timers; deadline reminders. Put in by
   gregs-study-buddy tools/patch_helpers.py --glue tools/helpers/glue_study.js --only-code (src/template.html and index.html). */
(function () {
  if (typeof M === 'undefined' || typeof SP === 'undefined' || !window.BuddyHelpers || !document.getElementById('crsTimers')) return;
  const BH = window.BuddyHelpers, by = id => document.getElementById(id);
  let bar = null;   // the bar flashcards live inside the flashcards page: read them once, only when a quiz is set up
  const barCards = () => { if (bar) return bar; bar = []; try { const at = FLASHCARDS_HTML.indexOf('const BAR = ['), line = at < 0 ? '' : FLASHCARDS_HTML.slice(at + 12, FLASHCARDS_HTML.indexOf('];\n', at) + 1);
      if (line) bar = JSON.parse(line).filter(c => c.q && c.a && (!c.j || c.j === J())).map(c => ({id: c.id, q: c.q, a: c.a, deck: 'Bar: ' + (c.s || 'All'), next: null})); } catch (e) { console.warn('bar cards', e); } return bar; };
  const name = id => { const c = M.classes.find(x => x.id === id); return c ? c.name : ''; };
  const place = (id, title, after) => { const c = document.createElement('div'); c.className = 'card stack'; c.id = id + 'Card'; c.style.marginTop = '1rem'; c.innerHTML = '<h2>' + title + '</h2><div id="' + id + '"></div>'; after.after(c); return c; };
  const b = document.createElement('div'); b.id = 'bhBreaks'; by('crsTimers').after(b);
  const q = place('bhQuiz', '❓ Quiz me out loud', by('crsCard')); place('bhDue', '📅 Deadline reminders', q);
  const show = id => { showTab('classes'); setTimeout(() => by(id).scrollIntoView({block: 'start'}), 90); };
  BH.init({
    key: 'sb_helpers', get: k => ls.get(k), set: (k, v) => ls.set(k, v), ...BH.speech(SP),
    cards: async () => M.cards.map(c => ({id: c.id, q: c.front, a: c.back, deck: c.deck || name(c.cls) || 'My cards', next: c.next})).concat(barCards()),
    gradeCard: (id, ok) => { const c = M.cards.find(x => x.id === id); if (!c) return; c.box = ok ? Math.min(5, (c.box || 1) + 1) : 1; c.next = dstr(new Date(Date.now() + MC_BOX_DAYS[c.box] * 864e5)); mTouch(c); mSave(); },
    addCard: null,
    notes: async () => M.lectures.filter(l => !l.live).sort((a, b) => a.start < b.start ? 1 : -1).map(l => ({id: l.id, title: (l.title || 'Lecture') + (name(l.cls) ? ' (' + name(l.cls) + ')' : ''), text: async () => ((await lecGet(l.id)) || {}).text || ''})),
    dues: async () => M.dues, openDue: () => { showTab('classes'); },
    timer: {get: crsTGet, start: t => { crsTStart(t && t.cls, t && t.kind); crsRender(); }, stop: () => { const t = crsTGet(); crsTStop(); crsRender(); return t ? {cls: t.cls, kind: t.kind} : null; }}
  });
  BH.mount('breaks', b); BH.mount('quiz', by('bhQuiz')); BH.mount('due', by('bhDue'));
  const oldGo = swGo; swGo = function (k) { if (k !== 'quiz') return oldGo(k); if (!by('bhQuiz')._bhBusy()) BH.mount('quiz', by('bhQuiz')); show('bhQuizCard'); };
})();

/* Glue between the talking tutor (gregs-study-buddy tools/tutor/ai.js, tutor.js) and Paulina's study app. Flashcards (the bar cards
   and her own), lecture notes and the voice come from the spoken helpers' glue. Put in by gregs-study-buddy tools/patch_tutor.py
   --glue tools/helpers/glue_tutor.js --only-code (src/template.html and index.html). */
(function () {
  const BH = window.BuddyHelpers, by = id => document.getElementById(id); if (!BH || !BH.adapter() || typeof M === 'undefined' || !by('bhQuizCard')) return; const H = BH.adapter();
  const card = document.createElement('div'); card.className = 'card stack'; card.id = 'btTutorCard'; card.style.marginTop = '1rem'; card.innerHTML = '<h2>🎧 Talking tutor</h2><div id="btTutor"></div>'; by('bhQuizCard').before(card); const el = by('btTutor');
  BuddyAI.init({}); BuddyTutor.init({cards: H.cards, notes: H.notes, gradeCard: H.gradeCard, voice: H.voice,
    places: async () => M.tutor, savePlace: async p => { const id = 'tutor:' + p.lesson, o = M.tutor.find(x => x.id === id); if (o) mTouch(Object.assign(o, p)); else M.tutor.push(mTouch(Object.assign({id}, p))); mSave(); },
    quietOthers: () => { BH.stop(by('bhQuiz')); BH.hush(); }});
  const old = swGo; swGo = function (k) { if (k !== 'tutor') return old.apply(this, arguments); if (!BuddyTutor.busy()) BuddyTutor.mount(el); showTab('classes'); setTimeout(() => card.scrollIntoView({block: 'start'}), 90); };
  BuddyTutor.mount(el);
})();

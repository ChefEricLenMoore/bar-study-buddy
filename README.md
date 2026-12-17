# Paulina's Study Buddy

A California Bar Exam study app: 246 rule flashcards with spaced repetition, 158 MBE practice questions, 79 MPRE questions, 13 original timed essay questions, 3 Performance Tests, 13 issue checklists with a copy-paste grading prompt for ChatGPT or Gemini, a countdown study plan, and a progress dashboard.

**Open it:** https://chefericlenmoore.github.io/bar-study-buddy/

- Works offline after the first visit, and installs like an app (Safari: Share › Add to Home Screen; Chrome/Edge: Install).
- Progress stays in the browser on each device. **Sync my devices** (Setup) keeps her laptop, phone and tablet in step through an encrypted Firebase copy, paired like ELM Computer View's *Add a device* (6-digit code or QR, then Allow on the first device); see [SYNC-SETUP.md](SYNC-SETUP.md). Back up / Restore files still work too.
- **🎓 My classes** (1.10.0): bar subjects or a law school term, lecture recording (words, and the sound as a backup that can be turned into words on the device), flashcards and notes from her own AI, practice by parts, and on a computer with Chrome or Edge each class saved as a folder. **✍️ Writing helper** (Essays tab): School = her AI tutors and never writes it; Work = her AI drafts it for her to check. Source: `tools/study_classes/`, applied by `tools/patch_study_classes.py`; test: `node tools/study_classes_test.mjs`.
- **My study schedule** (Plan tab): study times on chosen days with reminders, like ELM Computer View's *My schedule*.
- **Health Monitor** (Today): one for Paulina, Noah and Jacen, plus **+ Add a person**. Each is separate (own data and settings). Lives in `health/`; source in `src/health/` (build: `python -I src/health/build.py "what changed"`). Bring Greg's changes over with `python3 -I tools/port_from_greg.py` (Greg's repo cloned next to this one). Before merging, `node tools/load_test.mjs . --start 'health/?who=paulina' --prefix hm_paulina_` and `node tools/load_test.mjs . --plain` must pass, and so must `node tools/study_classes_test.mjs` (they also run on every pull request).
- **Preview with made-up data:** https://chefericlenmoore.github.io/bar-study-buddy/demo/ (built by `python3 -I tools/make_demo.py`; saves only under `demo:` keys, no sync, so it never touches real data).
- How to use it: [USER-GUIDE.md](USER-GUIDE.md). What changed in each version: [CHANGELOG.md](CHANGELOG.md).
- Updates: publish a new `index.html` (and bump `APP_VERSION` in `src/template.html`); installed copies pick it up on their next online visit.

Made by Eric Moore · ELM Creative Productions. Study content was written with Claude from general black-letter law; it is a study aid, not legal advice.

## Rules this app keeps (Eric, 2026-12-17; same as Greg's and Jacen's RULES 22-27)
- **A helper, never a way to cheat.** The Writing helper asks **School or bar study** or **Work** first. For school and bar study, the AI prompts coach: explain, outline, quiz and give feedback, and they may show a worked example on a different, made-up topic, but they never write the work. For real work, the AI is an assistant and may draft it for her to check, with a reminder to leave out real names and private details.
- Flashcard and writing prompts tell the AI not to make up cases or citations.
- Everything stays on her devices unless she turns on sync, and then it is only sent locked (encrypted). A lecture's sound never leaves the device that recorded it; its words are made on that device, free (no paid AI).
- A lecture is never lost to a dropout: the sound is saved while recording, so the words can be made later.
- A folder on the computer is only ever a copy; the app never overwrites a file she changed there.
- Keep it simple for people who aren't technical: few choices per screen, plain words, one step at a time, with a "How this works" box.
- **Every screen fits a phone**, upright and turned sideways, a small phone (320 wide) too: nothing piles up, nothing is wider than the screen. The load test checks every tab at those sizes (2026-12-17).
- **Every copy lets the person name their Study Buddy** (a fun name next to the name at the top, or her own in Setup), and has **ℹ️ About This App** at the top with ⬆ Upgrade App: blue when a newer version is out, gray when not. Menus open only on a click, never when the mouse passes over them (Eric 2026-12-17).
- **One standard layout for every copy and every future app** (Eric 2026-12-17, same as Greg's and Jacen's RULES 34; the default once Eric OKs it): first open = **Terms › What's new › 📍 Where to start**, each saying everything is in **ℹ️ About This App ▾**; **📲 Install this app** only while not installed; a **▾ menu on the app's name**; **❤️ Health Monitor on the top row** (a computer opens each person in a fresh window, a phone or tablet on the same screen); **🧭 My top bar** in Setup (add, change, move, hide, remove, step by step; Today and Setup always stay); **two name options** with numbered steps (the main name and the extra name beside it); plain step-by-step instructions wherever something new is used.
- **Health › My workouts (same as Greg's and Jacen's RULES 35-37).** Chair Tai Chi with a picture beside every move is the free standard everyone gets; Stretch, Strength, Seated cardio, Balance, Breathing and Hands and feet sit inside it as drop-downs, Chair yoga is its own box. Tap a small picture = big, tap the big one = small again. People build their own workouts (each a new box, any kinds mixed, tagged). ⚙ Arrange my list: checkboxes only HIDE boxes (never delete), Bring back the defaults, reorder. Free extras: own moves, the free exercise library (public-domain words; its photos are not used), Find videos. Goes to every copy and the standard version.

## Files
- `index.html` – the whole app (built). `sw.js`, `manifest.webmanifest`, icons, `version.json` – install/offline/update support.
- `asr/` – the free on-device word maker for lecture sound (copied from `vendor/asr/` plus `src/asr-worker.js`; see `vendor/asr/README.md`).
- `firestore.rules` – security rules for the sync database. `SYNC-SETUP.md` – one-time Firebase setup and how sync works.
- `src/` – build sources: `template.html` (app code), `essays.json` (essay questions + grader checklists), `qrcode.js` (QR code library, MIT), `build.py` (reads `src/firebase.json` if present to turn on sync; combines template, flashcards, MBE, essays and the bar-extras data (PTs, MPRE, checklists) into `index.html`).

## Terms and disclaimer (updated 2026-12-17)
The app shows its terms the first time it opens, and again whenever they change; nobody can use it until they tick "I have read this and I agree". They can be read again any time from the name menu and her Health Monitor's Setup › Terms and disclaimer. The terms version is `TERMS_V` (src/template.html and src/health/template.html); raising it shows the terms again to everyone.

The terms cover, in plain words: 1. not medical advice, not a medical device, no doctor relationship, keep using your sensor's or cuff's own app and alarms; 2. not for emergencies (911 / 999 / 112), reminders can be late or missed; 3. your information stays on your own devices and the makers never get, see or sell it; 4. use at your own risk; 5. other services' own terms; 6. changes; 7. limit of liability; 8. settling disagreements (US and UK); 9. who can use it (adults, or with a parent or guardian); 10. the rest of the terms still applies if one part can't be used.

Developer note (Eric, 2026-12-17): before the app is ever offered to the public, Eric will have an attorney review these terms. The app itself never tells anyone to look for an attorney.

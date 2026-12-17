# Paulina's Study Buddy

A California Bar Exam study app: 246 rule flashcards with spaced repetition, 158 MBE practice questions, 79 MPRE questions, 13 original timed essay questions, 3 Performance Tests, 13 issue checklists with a copy-paste grading prompt for ChatGPT or Gemini, a countdown study plan, and a progress dashboard.

**Open it:** https://chefericlenmoore.github.io/bar-study-buddy/

- Works offline after the first visit, and installs like an app (Safari: Share › Add to Home Screen; Chrome/Edge: Install).
- Progress stays in the browser on each device. **Sync my devices** (Setup) keeps her laptop, phone and tablet in step through an encrypted Firebase copy, paired like ELM Computer View's *Add a device* (6-digit code or QR, then Allow on the first device); see [SYNC-SETUP.md](SYNC-SETUP.md). Back up / Restore files still work too.
- **My study schedule** (Plan tab): study times on chosen days with reminders, like ELM Computer View's *My schedule*.
- **Health Monitor** (Today): one for Paulina, Noah and Jacen, plus **+ Add a person**. Each is separate (own data and settings). Lives in `health/`; source in `src/health/` (build: `python -I src/health/build.py "what changed"`). Bring Greg's changes over with `python3 -I tools/port_from_greg.py` (Greg's repo cloned next to this one). Before merging, `node tools/load_test.mjs . --start 'health/?who=paulina' --prefix hm_paulina_` and `node tools/load_test.mjs . --plain` must pass (they also run on every pull request).
- **Preview with made-up data:** https://chefericlenmoore.github.io/bar-study-buddy/demo/ (built by `python3 -I tools/make_demo.py`; saves only under `demo:` keys, no sync, so it never touches real data).
- How to use it: [USER-GUIDE.md](USER-GUIDE.md). What changed in each version: [CHANGELOG.md](CHANGELOG.md).
- Updates: publish a new `index.html` (and bump `APP_VERSION` in `src/template.html`); installed copies pick it up on their next online visit.

Made by Eric Moore · ELM Creative Productions. Study content was written with Claude from general black-letter law; it is a study aid, not legal advice.

## Files
- `index.html` – the whole app (built). `sw.js`, `manifest.webmanifest`, icons, `version.json` – install/offline/update support.
- `firestore.rules` – security rules for the sync database. `SYNC-SETUP.md` – one-time Firebase setup and how sync works.
- `src/` – build sources: `template.html` (app code), `essays.json` (essay questions + grader checklists), `qrcode.js` (QR code library, MIT), `build.py` (reads `src/firebase.json` if present to turn on sync; combines template, flashcards, MBE, essays and the bar-extras data (PTs, MPRE, checklists) into `index.html`).

## Terms and disclaimer (updated 2026-12-17)
The app shows its terms the first time it opens, and again whenever they change; nobody can use it until they tick "I have read this and I agree". They can be read again any time from the name menu and her Health Monitor's Setup › Terms and disclaimer. The terms version is `TERMS_V` (src/template.html and src/health/template.html); raising it shows the terms again to everyone.

The terms cover, in plain words: 1. not medical advice, not a medical device, no doctor relationship, keep using your sensor's or cuff's own app and alarms; 2. not for emergencies (911 / 999 / 112), reminders can be late or missed; 3. your information stays on your own devices and the makers never get, see or sell it; 4. use at your own risk; 5. other services' own terms; 6. changes; 7. limit of liability; 8. settling disagreements (US and UK); 9. who can use it (adults, or with a parent or guardian); 10. the rest of the terms still applies if one part can't be used.

Developer note (Eric, 2026-12-17): before the app is ever offered to the public, Eric will have an attorney review these terms. The app itself never tells anyone to look for an attorney.

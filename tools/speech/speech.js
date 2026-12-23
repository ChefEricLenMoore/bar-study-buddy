/* ===== 🔊 SPEECH AND ALERTS (Eric's notes 2026-12-21, one shared part since 2026-12-22; every switch starts OFF) =====
   One file for every copy: Greg's, Jacen's, the standard copy, Paulina's (Study Buddy and Health Monitor) and Eric's own
   Study Buddy (web/static/speech_core.js). Source of truth: gregs-study-buddy tools/speech/speech.js; tools/patch_speech.py
   puts it into a page. Eric's own Health Monitor has the same card in React (client/src/speechAlerts.jsx): change both.
   - The voice comes first, then the switches, the daily news, and messages from other apps.
   - One person's Study Buddy and Health Monitor share the same choices: tick one in either app and the other shows it.
   - Every alert with an id is said once, by whichever app gets there first, also with both open.
   Start it with SP.start({key, said, row, apps, note, news, server, local}):
     key     localStorage name of the choices            said    localStorage name of what was said today
     row     class of a tick-box line                     apps    'both' (shared with the other app) or ''
     news    a same-site /api/news, or ''                 server  '/api/speech' when the two apps live at two addresses
     from    an older localStorage name whose choices are taken over once                how   text for "Messages from other apps" */
const SP = (() => {
  const STD = {on: false, voice: '', rate: .95, pitch: 1, daily: false, todo: false, timer: false, due: false, shared: false, meds: false, sugar: false, log: false, appt: false,
    news: false, newsTopics: ['top'], newsOwn: '', newsMine: [], newsSrc: [], srcMine: [], newsN: 5, newsAll: false, newsEach: false, dailyWhen: ['open'], dailyMine: [], newsWhen: ['open'], newsMineT: [], alarm: false, alarmWhen: [], alarmMine: [], alarmSound: 'chime', alarmTime: false, alarmNews: false, alarmText: '', weather: false, wxt: false, wxtWhen: [], wxtMine: [], wxItems: ['temp', 'sky'], mild: false, warnNow: false, town: '', place: null, towns: [], newsFrom: 'town', quiet: false, quietFrom: '22:00', quietTo: '07:00', chime: false, pop: false, apps: {}, appsMine: [], stations: [], ear: false, volTimes: []};
  const DAILY = [['daily', 'Daily update: a short hello and what is on today'], ['todo', 'My to-dos due today']];
  const STUDY = [['due', 'Tell me when something is due tomorrow'], ['timer', 'Tell me when a study timer starts and stops'], ['shared', 'Tell me when someone sends me a list']];
  const HEALTH = [['meds', 'Tell me when a medicine is due'], ['appt', 'Tell me when an appointment is coming up'], ['sugar', 'Tell me when a blood sugar reading is low or high'],
    ['log', 'Remind me to log (no breakfast by 10 AM, lunch by 2 PM, dinner by 8 PM, blood pressure by noon)']];
  const OTHER = [['windows', 'Windows notifications'], ['facebook', 'Facebook and Messenger'], ['whatsapp', 'WhatsApp'], ['signal', 'Signal'], ['telegram', 'Telegram'], ['zangi', 'Zangi'], ['tiktok', 'TikTok'], ['other', 'Other social apps']];
  const TOPICS = [['top', 'Top stories', ''], ['us', 'National news (my country)', 'NATION'], ['world', 'World', 'WORLD'], ['weathernews', 'Weather news (storms, forecasts, climate)', '?weather (storm OR forecast OR hurricane OR tornado OR climate)'], ['currency', 'World money and exchange rates', '?currency exchange rates'], ['ai', 'AI (artificial intelligence)', '?artificial intelligence'],
    ['tech', 'Technology', 'TECHNOLOGY'], ['science', 'Science', 'SCIENCE'], ['health', 'Health', 'HEALTH'], ['diabetes', 'Diabetes and heart health', '?diabetes OR "blood pressure" research'],
    ['business', 'Business', 'BUSINESS'], ['money', 'Money and saving', '?personal finance'], ['sports', 'Sports', 'SPORTS'], ['ent', 'Entertainment', 'ENTERTAINMENT'],
    ['politics', 'Politics', '?politics'], ['education', 'Education and college', '?education college students'], ['food', 'Food and cooking', '?food cooking chefs'], ['travel', 'Travel', '?travel']];
  /* More switches from other parts of the app, added BEFORE SP.start: SP.extra('checkin', 'Evening check-in', {group: 'Study', times: ['20:00']}).
     The switch starts off and is shared like the others. times = give it its own list of times (these ones ticked); then SP.at('checkin', slot => …) runs at each one. */
  const EXTRA = [];
  function extra(k, label, o) { o = o || {}; if (EXTRA.some(x => x.k === k)) return; EXTRA.push({k, label, group: o.group || 'More', times: o.times, title: o.title || 'When'}); STD[k] = false; if (o.times) { STD[k + 'When'] = o.times; STD[k + 'Mine'] = []; WHEN[k] = k + 'Mine'; } }
  let C = {key: 'speech', said: 'speech_said', row: 'chk'}, box = null, serverOn = false, pending = null, edits = 0;
  const $s = id => document.getElementById(id), KINDS = () => ['on', ...[...DAILY, ...STUDY, ...HEALTH].map(x => x[0]), 'news', 'chime', 'pop'];
  const esc2 = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const rd = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
  const wr = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); return true; } catch (e) { return false; /* full */ } };
  const get = () => Object.assign({}, STD, rd(C.key));
  // ↶ Undo my changes puts back what was there when the page was opened: only what was changed here, never the other app's changes.
  let olds = {};
  function save(patch) { const c = get(); Object.keys(patch).forEach(k => { if (!(k in olds)) olds[k] = c[k] === undefined ? null : c[k]; }); edits++; const el = touched, kept = wr(C.key, Object.assign(rd(C.key), patch)); if (C.server) { pending = Object.assign(pending || {}, patch); wr(C.key + '_pend', pending); push().then(() => savedNote(el, kept || !pending)); } else savedNote(el, kept); undoDraw(); if ($s('spSaveMsg')) $s('spSaveMsg').textContent = ''; }

  /* "✓ Saved" right beside what was changed (Eric 2026-12-23: "if it auto saves, it should say auto saves"). It is said only when it is true. */
  let touched = null, typed = null, okTimer = 0;
  function savedNote(el, kept) { const home = [box, vtBox].find(b => b && el && b.contains(el)), row = home && el.closest('label,.sp-voice'); if (!row || !home.contains(row)) return; let s = $s('spOk'); if (!s) { s = document.createElement('span'); s.id = 'spOk'; s.className = 'small sp-ok'; s.setAttribute('role', 'status'); }
    s.textContent = !kept ? 'Not saved: this browser has no room left' : pending ? 'Kept here. Saves as soon as the app answers' : '✓ Saved'; row.appendChild(s); clearTimeout(okTimer); okTimer = setTimeout(() => s.remove(), 5000); }
  const touch = el => { touched = el; setTimeout(() => { if (touched === el) touched = null; }); };
  // Something typed counts when the box is left. A page that is refreshed or closed before that keeps it too.
  const keepTyped = () => { const el = typed; typed = null; if (el && el.isConnected) el.dispatchEvent(new Event('change', {bubbles: true})); };

  // ----- the two apps at two addresses on one computer: the choices are kept by the computer (see /api/speech) -----
  const call = async (path, method, body) => { const r = await fetch(C.server + path, {method, headers: Object.assign(body ? {'Content-Type': 'application/json'} : {}, C.headers ? C.headers() : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store', keepalive: !!body && JSON.stringify(body).length < 20000});   // keepalive: a save still arrives when the page closes
    if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  // One save after the other: an older one that is slow never lands on top of a newer one. What was not sent yet is kept over a refresh.
  let line = Promise.resolve(); const push = () => (line = line.then(pushOne));
  async function pushOne() { const p = pending && Object.assign({}, pending), at = edits; if (!p) return; try { await call('', 'POST', {patch: p}); serverOn = true; if (at === edits) { pending = null; localStorage.removeItem(C.key + '_pend'); } } catch (e) { /* kept here, sent with the next look */ } }
  async function pull() { if (!C.server) return; if (pending) await push(); const was = edits;
    try { const j = await call('', 'GET'); serverOn = true; if (was !== edits || pending) return; const now = JSON.stringify(rd(C.key)); if (JSON.stringify(j.prefs || {}) !== now) { wr(C.key, j.prefs || {}); draw(); } } catch (e) { serverOn = false; } }

  // ----- said once: true for the first app or window that asks. secs = how long it counts (nothing = the rest of the day) -----
  const day = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function claimHere(id, secs) { let o = rd(C.said); if (o.d !== day()) o = {d: day(), ids: [], at: {}}; o.at = o.at || {}; o.ids = o.ids || [];
    if (secs ? Date.now() - (o.at[id] || 0) < secs * 1000 : o.ids.includes(id)) return false;
    if (secs) o.at[id] = Date.now(); else o.ids = o.ids.concat(id).slice(-300); wr(C.said, o); return true; }
  async function claim(id, secs) {
    if (C.server) { try { const j = await call('/claim', 'POST', {id, day: day(), secs: secs || 0}); return !!j.first; } catch (e) { /* on its own: this page decides */ } }
    // The answer goes out at once, but the winner keeps the lock a moment: another window sees what was saved here a little later.
    if (navigator.locks) try { return await new Promise((done, no) => navigator.locks.request('sp:' + C.said, async () => {
      const first = claimHere(id, secs); done(first); if (first) await new Promise(r => setTimeout(r, 250)); }).catch(no)); } catch (e) { /* older browser */ }
    return claimHere(id, secs); }

  // ----- the voice -----
  const voices = () => { try { return speechSynthesis.getVoices(); } catch (e) { return []; } };
  /* The browser's list of voices is empty at first and arrives a moment after it is first asked for. Something said in that moment came
     out in the device's own voice, a man's on Windows (Eric 2026-12-22). So the list is asked for at the start, and talking waits for it. */
  let voicesLate = false, waiting = [];
  const listIn = () => voicesLate || voices().length > 0;
  function whenVoices(fn) { if (listIn() && !waiting.length) return fn(); waiting.push(fn); if (waiting.length > 1) return; const t0 = Date.now(), tick = setInterval(() => { if (Date.now() - t0 > 3000) voicesLate = true; if (!listIn()) return; clearInterval(tick); const l = waiting; waiting = []; l.forEach(f => f()); }, 50); }
  // The picked voice is not on this device, or needs the internet: another one of the same kind (a woman's for a woman's), in the same language.
  const MAN = /\b(male|david|mark|guy|andrew|brian|christopher|eric|roger|steffan|davis|jason|tony|alex|fred|ralph|daniel|oliver|arthur|gordon|james|george|ryan|thomas|william|rishi|aaron|evan|nathan|tom|lee|brandon|jacob|liam|aman|ravi|prabhat|connor|mitchell|wayne|luke|eddy|reed|rocko|grandpa|junior)\b/i;
  const WOMAN = /\b(female|zira|aria|jenny|michelle|emma|ava|ana|samantha|allison|susan|joelle|zoe|nicky|noelle|sara|jane|nancy|karen|moira|tessa|victoria|fiona|serena|kate|martha|catherine|hazel|sonia|libby|maisie|natasha|clara|heather|linda|google us english|amber|ashley|cora|elizabeth|monica|kathy|vicki|neerja|emily|molly|luna|leah|heera|veena|tara|isha|flo|sandy|shelley|grandma)\b/i;
  /* Female or male, shown beside each name in every voice list (Eric 2026-12-22: "it doesn't say male or female"). A browser doesn't tell, so it goes
     by the names that are known, and says nothing about the others. */
  const voiceKind = n => { n = String(n || ''); return /\bfemale\b/i.test(n) ? 'female' : /\bmale\b/i.test(n) ? 'male' : WOMAN.test(n) ? 'female' : MAN.test(n) ? 'male' : ''; };
  const voiceTag = n => { const k = voiceKind(n); return k && !new RegExp('\\b' + k + '\\b', 'i').test(n) ? ', ' + k : ''; };
  /* The dry computer voice (Eric 2026-12-22: "one thing I want to disclude"). It is the normal voice of Windows, so it also spoke whenever no voice
     was picked. It is in no list and never a stand-in; it only speaks on a device that has no other voice for the language, so a warning is still heard. */
  const DRY = /\bmicrosoft david\b/i, goodVoices = () => { const l = voices(), g = l.filter(x => !DRY.test(x.name)); return g.length ? g : l; };
  const human = v => /natural|online|neural|enhanced|premium|google/i.test(v.name);
  function likeIt(name, here) { const want = voiceKind(name) === 'male' ? 'male' : 'female', me = (navigator.language || 'en').slice(0, 2).toLowerCase(), rank = x => (x.lang === navigator.language ? 0 : 2) + (human(x) ? 0 : 1);
    return goodVoices().filter(x => String(x.lang).slice(0, 2).toLowerCase() === me && (!here || x.localService) && voiceKind(x.name) === want).sort((a, b) => rank(a) - rank(b))[0]; }
  function normal() { const l = voices(), d = l.find(x => x.default) || l.find(x => DRY.test(x.name)), two = x => String(x.lang).slice(0, 2).toLowerCase(); return d && DRY.test(d.name) ? likeIt('female') || goodVoices().find(x => two(x) === two(d)) : null; }   // null: the device's own voice is fine
  function apply(u, lang) { const c = get(), two = l => String(l || '').slice(0, 2).toLowerCase(), l = goodVoices(); u.rate = +c.rate || .95; u.pitch = +c.pitch || 1; let v = (c.voice && (l.find(x => x.voiceURI === c.voice || x.name === c.voice) || likeIt(c.voice))) || normal();
    if (lang && two(lang) !== two(v ? v.lang : navigator.language)) { v = l.find(x => x.lang === lang) || l.find(x => two(x.lang) === two(lang)); u.lang = lang; }   // a headline in another language gets a voice for it, when the device has one
    if (v) { u.voice = v; u.lang = v.lang; } return u; }
  // Some browsers stay silent until the page is touched once: then it is said at the first press or key.
  const onTouch = fn => { const go = () => { ['pointerdown', 'keydown'].forEach(e => removeEventListener(e, go, true)); setTimeout(fn, 50); }; ['pointerdown', 'keydown'].forEach(e => addEventListener(e, go, true)); };
  // Alerts waiting for their turn behind a headline (a medicine): when the headline is cut off, they are still said.
  const queued = []; const unqueue = t => { const i = queued.indexOf(t); if (i >= 0) queued.splice(i, 1); };
  function cutOff() { const left = queued.splice(0); try { speechSynthesis.cancel(); } catch (e) { /* none */ } left.forEach(t => say(t, true)); }
  // A voice from the internet that can't be reached: said again, once, with a like one that is on the device.
  const NET = /network|synthesis|unavailable/; function backup(t) { const u = apply(new SpeechSynthesisUtterance(t), langOf.get(t)), v = u.voice && !u.voice.localService && likeIt(u.voice.name, true); if (!v) return null; u.voice = v; u.lang = v.lang; return u; }
  function say(t, wait) { if (!listIn() || waiting.length) { whenVoices(() => say(t, wait)); return true; } try { if (!wait) { queued.length = 0; speechSynthesis.cancel(); } const u = apply(new SpeechSynthesisUtterance(t), langOf.get(t)); if (wait) { queued.push(t); u.onstart = u.onend = () => unqueue(t); } u.onerror = e => { if (e.error !== 'canceled') unqueue(t); if (e.error === 'not-allowed') onTouch(() => say(t, true)); const b = NET.test(e.error || '') && backup(t); if (b) speechSynthesis.speak(b); }; speechSynthesis.speak(u); return true; } catch (e) { return false; } }
  function chime(up) { if (!get().chime) return; try { const A = window.AudioContext || window.webkitAudioContext, a = new A(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = up ? 880 : 440; g.gain.setValueAtTime(.12, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .25); o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .26); } catch (e) { /* no sound */ } }
  /* Spoken alerts stay short (Eric 2026-12-21): one sentence, one detail, never a folder, file path or web address. */
  function short(t) { t = String(t || '').replace(/https?:\/\/\S+/g, ' ').replace(/[A-Za-z]:\\\S*/g, ' ').replace(/(^|\s)\/(?:[\w.-]+\/)+[\w.-]*/g, ' ').replace(/\S+\.(?:docx?|xlsx?|pdf|txt|html?|jpe?g|png|md)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    const ps = t.split(/(?<=[.!?])\s+/); let o = ps[0] || '', i = 1; while (i < ps.length && /\b(Dr|Mr|Mrs|Ms|St|Jr|Sr|No|vs)\.$/i.test(o)) o += ' ' + ps[i++]; t = o; const w = t.split(' '); if (w.length > 14) t = w.slice(0, 14).join(' ').replace(/[,;:]$/, '') + '.'; return t; }
  const popOk = () => 'Notification' in window && Notification.permission === 'granted';
  /* 💬 The written way (Eric 2026-12-22): a message inside the app that stays until it is closed, with the whole list for the news.
     When the browser allows it, the device shows a notification too, so it is seen with another window in front. */
  function note(title, lines) { let w = $s('spNotes'); if (!w) { w = document.createElement('div'); w.id = 'spNotes'; w.className = 'sp-notes'; w.setAttribute('role', 'log'); w.setAttribute('aria-label', 'Messages from this app'); document.body.appendChild(w); }
    const t = new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}), n = document.createElement('div'); n.className = 'sp-note';
    n.innerHTML = `<div class="sp-note-h"><b>💬 ${esc2(title)}</b> <span>${esc2(t)}</span><button type="button" aria-label="Close this message">✕ Close</button></div>` + (lines.length > 1 ? `<ol tabindex="0" aria-label="${esc2(title)}">${lines.map(x => `<li>${esc2(x)}</li>`).join('')}</ol>` : `<p>${esc2(lines[0])}</p>`);
    n.querySelector('button').addEventListener('click', () => n.remove()); w.prepend(n); while (w.children.length > 6) w.lastChild.remove(); }
  function pop(title, lines) { note(title, lines); if (popOk()) try { new Notification(title, {body: lines.length > 3 ? lines.slice(0, 3).join('\n') + '\n… ' + (lines.length - 3) + ' more in the app' : lines.join('\n')}); } catch (e) { /* blocked */ } }
  /* 🌙 Quiet hours (Eric 2026-12-22): nothing speaks by itself then; written messages still come. The alarm clock the person set
     and a low or high blood sugar are the exceptions. What was held back comes when the quiet hours end, if its day or time is not over. */
  const quietNow = c => { if (!c.quiet || !c.quietFrom || !c.quietTo || c.quietFrom === c.quietTo) return false; const t = nowT(); return c.quietFrom < c.quietTo ? t >= c.quietFrom && t < c.quietTo : t >= c.quietFrom || t < c.quietTo; };
  let lastSaid = '';   // for 🔁 Repeat that
  // Something longer (a summary, a quiz question): each line read one after the other with ⏹ Stop and 🔁 Repeat that, and/or shown as one message. id = once a day.
  async function read(kind, title, lines, id) { if (C.server) await pull(); const c = get(), loud = c.on && !quietNow(c); lines = lines.map(x => String(x).trim()).filter(Boolean); if (!c[kind] || !lines.length || !(loud || c.pop)) return false; if (id && !await claim(id)) return false;
    if (c.pop) pop(title, lines); if (loud) sayList([title.replace(/[.!?]*$/, '.'), ...lines], true); return true; }
  // Says (and/or pops up) one alert if its switch is on. With an id it is said once, whichever app is first.
  async function alert(kind, text, id, secs) { if (C.server) await pull(); const c = get(); text = short(text); if (!c[kind] || !text || !(c.on || c.pop)) return false; const loud = c.on && (kind === 'sugar' || !quietNow(c)); if (!loud && !c.pop) return false;
    if (id && !await claim(id, secs)) return false;
    if (loud) { lastSaid = text; say(text, true); } if (c.pop) pop(document.title || 'Study Buddy', [text]);
    if (kind === 'daily') { const w = await weatherOnce(c); if (w.length) { if (loud) w.forEach(x => say(x, true)); if (c.pop) pop('Weather', w); } } return true; }

  /* ----- 🌤 weather (Eric 2026-12-22): one short line, once a day, with the first daily update or news. Open-Meteo: free, no account.
     Only the town (or, when the person presses 📍, a rounded location) is sent. ----- */
  const getJ = async u => { const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  const STATE = {AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'};
  const ALSO = {uk: 'united kingdom', 'great britain': 'united kingdom', britain: 'united kingdom', usa: 'united states', 'u.s.': 'united states', 'u.k.': 'united kingdom', uae: 'united arab emirates', holland: 'netherlands'};
  // Any town in the world. More than one by that name: all of them come back, and the person picks.
  // A zip or postal code works too (Eric 2026-12-22). The same number can be a code in several countries: this device's country wins, and "75001, France" asks for another one.
  const HERE = () => (/-([A-Z]{2})$/.exec(navigator.language || '') || [])[1] || '', isZip = t => /^(?=.*\d)[a-z\d][a-z\d -]{1,9}$/i.test(t);
  // How a saved town is written (Eric 2026-12-22): "Visalia, CA. 93293"; without a zip code "Visalia, CA"; other countries in full.
  const townText = p => { if (!p || !p.full) return ''; const st = p.us && Object.keys(STATE).find(k => STATE[k] === p.full.split(', ')[1]); return st ? `${p.name}, ${st}${p.zip ? '. ' + p.zip : ''}` : p.full + (p.zip ? ' ' + p.zip : ''); };
  const geoFind = async q => (await getJ('https://geocoding-api.open-meteo.com/v1/search?count=100&language=en&format=json&name=' + encodeURIComponent(q))).results || [];
  // People type "San Antonio, Texas." and "San Antonio Texas" (Eric 2026-12-22): a period or a missing comma must not matter.
  const tidyTown = t => { t = t.trim().replace(/\s+/g, ' ').replace(/[.,;\s]+$/, '').split(',').map((x, i) => i ? x.replace(/\./g, '').trim() : x.trim()).join(', '); if (t.includes(',')) return t;
    const w = t.split(' '); for (const n of [2, 1]) { const end = w.slice(-n).join(' ').replace(/\./g, ''); if (w.length > n && (STATE[end] || Object.values(STATE).some(x => x.toLowerCase() === end.toLowerCase()))) return w.slice(0, -n).join(' ') + ', ' + end; } return t; };
  const asPlace = (x, zip) => ({name: x.name, full: [x.name, x.admin1, x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude, cc: String(x.country_code || '').toLowerCase(), country: x.country || '', us: x.country_code === 'US', zip});
  async function findTowns(t) { t = tidyTown(t); const plain = x => x.replace(/\./g, '').toLowerCase(), both = /^\D+?[\s,.]+(\d{5}(?:-\d{4})?)$/.exec(t); if (both) t = both[1] + ', US';   // "Visalia, CA. 93293": the zip code says it all
    const [typed, ...more] = t.split(',').map(x => x.trim()), zip = isZip(typed), us5 = zip && /^(\d{5})[ -]\d{4}$/.exec(typed), name = us5 ? us5[1] : typed; let found = await geoFind(name);
    if (!found.length && zip && name.includes(' ')) found = await geoFind(name.split(' ')[0]);   // "LS1 4DY": the first half is the area
    if (zip && !more.some(Boolean) && found.some(x => x.country_code === HERE())) found = found.filter(x => x.country_code === HERE());
    const want = more.filter(Boolean).map(x => ALSO[x.toLowerCase()] || (STATE[x.toUpperCase()] || x).toLowerCase());
    let l = found.filter(x => want.every(w => [x.admin1, x.admin2, x.country, x.country_code].some(y => String(y || '').toLowerCase() === w))); const same = zip ? [] : l.filter(x => plain(x.name) === plain(name)); if (same.length) l = same; const seen = new Set();
    return l.map(x => asPlace(x, zip ? name.toUpperCase() : '')).filter(x => !seen.has(x.full) && seen.add(x.full)).slice(0, 30); }
  /* A list of towns while the person types (Eric 2026-12-22: "if I started typing in Homeland, shouldn't there be a scroll list for any town named Homeland?").
     Picking one fills the box with that exact town. Without internet there is no list, and typing still works. */
  const TOWNBOX = {spTown: 'Save town', spFamTown: '➕ Add', spEdTown: 'Save'}, picked = new Map(); let typing = 0, sugg = null;
  async function suggest(t) { const plain = x => String(x || '').replace(/\./g, '').toLowerCase(), [n, ...more] = tidyTown(t).split(',').map(x => x.trim()), w = plain(more.join(' ')), found = (await geoFind(n)).filter(x => !x.feature_code || /^PPL/.test(x.feature_code));
    const seen = new Set(), l = found.filter(x => (isZip(n) || plain(x.name).startsWith(plain(n))) && (!w || [x.admin1, x.country, x.country_code].some(y => plain(y).startsWith(w)) || plain(STATE[w.toUpperCase()]) === plain(x.admin1) || ALSO[w] === plain(x.country))).map(x => asPlace(x, isZip(n) ? n.toUpperCase() : ''));
    return l.filter(p => !seen.has(p.full) && seen.add(p.full)).map((p, i) => [p, (plain(p.name) === plain(n) ? 0 : 2) + (p.cc === HERE().toLowerCase() ? 0 : 1), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]).slice(0, 40); }
  function suggEnd() { typing++; if (!sugg) return; sugg.el.remove(); sugg.i.removeAttribute('aria-activedescendant'); sugg.i.setAttribute('aria-expanded', 'false'); sugg = null; }
  function suggPick(n) { const {i, l} = sugg, p = l[n], t = townText(p) || p.full; suggEnd(); picked.set(t, p); i.value = t; i.focus(); const m = $s({spTown: 'spTownMsg', spFamTown: 'spFamMsg', spEdTown: 'spEdMsg'}[i.id]); if (m) m.textContent = p.full + '. Now press ' + TOWNBOX[i.id] + '.'; }
  function suggMark(n) { const o = [...sugg.el.children]; sugg.at = (n + o.length) % o.length; o.forEach((x, k) => x.setAttribute('aria-selected', String(k === sugg.at))); o[sugg.at].scrollIntoView({block: 'nearest'}); sugg.i.setAttribute('aria-activedescendant', o[sugg.at].id); }
  async function suggType(i) { const t = i.value.trim(), me = ++typing; if (t.length < 3) { suggEnd(); return; } await new Promise(r => setTimeout(r, 300)); if (me !== typing) return; let l = []; try { l = await suggest(t); } catch (e) { /* no list */ }
    if (me !== typing || !i.isConnected || i.value.trim() !== t) return; suggEnd(); if (!l.length || document.activeElement !== i) return;
    const el = document.createElement('div'); el.className = 'sp-sugg'; el.id = 'spSugg'; el.setAttribute('role', 'listbox'); el.setAttribute('aria-label', 'Towns'); el.innerHTML = l.map((p, k) => `<div role="option" id="spSugg${k}" aria-selected="false" data-sugg="${k}">${esc2(p.full)}${p.zip ? ' ' + esc2(p.zip) : ''}</div>`).join('');
    // pressed, not clicked: the box keeps the cursor, and a finger can still scroll the list
    el.addEventListener('mousedown', e => e.preventDefault()); el.addEventListener('click', e => { const o = e.target.closest('[data-sugg]'); if (o) suggPick(+o.dataset.sugg); });
    i.closest('.sp-add').after(el); i.setAttribute('aria-expanded', 'true'); i.setAttribute('aria-controls', 'spSugg'); sugg = {i, l, el, at: -1}; }
  function suggWire(el) { el.addEventListener('input', e => { if (TOWNBOX[e.target.id]) suggType(e.target); });
    el.addEventListener('focusin', e => { if (TOWNBOX[e.target.id]) { e.target.setAttribute('role', 'combobox'); e.target.setAttribute('aria-autocomplete', 'list'); e.target.setAttribute('autocomplete', 'off'); if (!sugg) e.target.setAttribute('aria-expanded', 'false'); } });
    el.addEventListener('focusout', e => { if (TOWNBOX[e.target.id]) setTimeout(() => { if (sugg && document.activeElement !== sugg.i) suggEnd(); }, 200); });
    el.addEventListener('keydown', e => { if (!TOWNBOX[e.target.id]) return; if (e.key === 'Enter' && !(sugg && sugg.at >= 0)) return suggEnd(); if (!sugg) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') suggMark(sugg.at < 0 ? (e.key === 'ArrowDown' ? 0 : -1) : sugg.at + (e.key === 'ArrowDown' ? 1 : -1)); else if (e.key === 'Escape') suggEnd(); else if (e.key === 'Enter') suggPick(sugg.at); else return; e.preventDefault(); e.stopPropagation(); }, true); }
  // 📍 Use my location: the name of the nearest town, so the person sees which place was found (U.S. National Weather Service; other countries have no name here).
  async function nameHere(p) { try { const r = (await getJ(`https://api.weather.gov/points/${p.lat.toFixed(4)},${p.lon.toFixed(4)}`)).properties.relativeLocation.properties, st = STATE[r.state]; return r.city && st ? {town: r.city + ', ' + r.state, place: Object.assign({}, p, {name: r.city, full: r.city + ', ' + st + ', United States', cc: 'us', country: 'United States', us: true})} : null; } catch (e) { return null; } }
  /* The town's zip codes in a drop-down beside it (Eric 2026-12-22): "Visalia, CA" may be right and still not say which part of town. Never guessed; no list (no internet, a country
     without one): the drop-down stays away and the zip code can still be typed. */
  const zipList = new Map(); let zipNow = '';
  async function zipsOf(p) { if (!zipList.has(p.full)) { const l = (await geoFind(p.name)).find(x => x.name === p.name && [x.name, x.admin1, x.country].filter(Boolean).join(', ') === p.full); zipList.set(p.full, l && l.postcodes ? [...l.postcodes].sort() : []); } return zipList.get(p.full); }
  async function zipDraw(c) { const row = $s('spZipRow'), sel = $s('spZip'), p = c.place, full = zipNow = p && p.us && p.full || ''; let l = zipList.get(full) || [];
    if (full && !zipList.has(full) && box.offsetParent) { row.hidden = true; try { l = await zipsOf(p); } catch (e) { l = []; } if (zipNow !== full || !sel.isConnected) return; }
    const zip = (get().place || {}).zip || '', all = zip && !l.includes(zip) ? [zip, ...l] : l, h = '<option value="">Pick your zip code</option>' + all.map(z => `<option value="${esc2(z)}">${esc2(z)}</option>`).join('');
    row.hidden = !l.length; $s('spZipOf').textContent = 'Zip code in ' + (p ? p.name : ''); if (sel.dataset.h !== h) { sel.innerHTML = h; sel.dataset.h = h; } if (document.activeElement !== sel) sel.value = zip; }
  // Looks a town up and hands it to done(); with several by the same name it asks which one.
  async function pickTown(text, m, done) { if (picked.has(text)) return done(picked.get(text)); m.textContent = 'Looking for it…'; let l; try { l = await findTowns(text); } catch (e) { m.textContent = "Couldn't look it up right now. Check the internet and try again."; return; }
    if (!l.length) { m.textContent = 'Nothing found for that. Try the town with its state or country, like Fresno, CA or Leeds, UK, or its zip code.'; return; } if (l.length === 1) return done(l[0]);
    m.innerHTML = '<b>Which one?</b> ' + l.map((x, i) => `<button type="button" data-pick="${i}">${esc2(x.full)}</button>`).join(' '); m.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => done(l[+b.dataset.pick]))); m.querySelector('button').focus(); }
  /* What the weather tells is ticked too (Eric 2026-12-22: "all of them", and only the ones he ticks are on). The sentences are tools/weather/forecast.js. */
  const wxOn = c => Forecast.ITEMS.map(i => i[0]).filter(k => (Array.isArray(c.wxItems) ? c.wxItems : STD.wxItems).includes(k));
  async function weatherLine(c, t) { const p = t ? t.place : c.place, on = wxOn(c); if (!p || !on.length) return '';
    try { const l = (await Forecast.lines(p, on)).map(x => x.text); return l.length ? `${t ? who(t) + ' weather' : 'Weather' + (p.name ? ' for ' + p.name : '')}: ${l.join(' ')}` : ''; } catch (e) { return ''; } }
const who = t => t.label ? `${t.label}'s town, ${t.place.name}` : t.place.name;   // family and friends: whose town it is comes first
  const towns = (c, k) => (c.towns || []).filter(t => t.place && t[k]);
  const at4 = p => p ? p.lat + ',' + p.lon : '', whose = (l, of) => Object.assign(l, {of});   // of: which town each line is about
  const weatherAll = async c => { const all = [...(c.weather && c.place ? [null] : []), ...towns(c, 'wx')], l = (await Promise.all(all.map(t => weatherLine(c, t)))).map((x, i) => [x, at4((all[i] || c).place)]).filter(x => x[0]); return whose(l.map(x => x[0]), l.map(x => x[1])); };
  /* The person's own town first, its warnings and its weather, and only then family and friends' towns, one after the other
     (Eric 2026-12-22: "I think it should start with the weather currently here"). mark: what is written in front of a warning. */
  function homeFirst(c, near, w, mark) { const l = [...near.lines.map((x, i) => [(mark || '') + x, near.of[i]]), ...w.map((x, i) => [x, (w.of || [])[i]])], order = [...new Set([at4(c.place), ...l.map(x => x[1])])];
    return order.flatMap(p => l.filter(x => x[1] === p).map(x => x[0])); }
  async function weatherOnce(c) { if (!((c.weather && c.place) || towns(c, 'wx').length) || doneHere('weather')) return []; const w = await weatherAll(c); if (!w.length || !await claim('weather')) return []; wxTold = Date.now(); return w; }
  /* 🌤 The everyday weather by itself, at the times the person picks (Eric 2026-12-22: "I want to hear the actual weather, whether it's calm or freezing"):
     my own town first, then the family towns with Weather ticked. Not again when an update told it a moment ago. */
  let wxTold = 0;
  async function weatherAt(slot) { const id = 'wxt:' + slot; let c = get(); if (!c.wxt || !(c.on || c.pop) || doneHere(id) || !(c.place || towns(c, 'wx').length) || !wxOn(c).length) return true; if (midNews()) return false;
    const w = await weatherAll(Object.assign({}, c, {weather: true})); if (!w.length) return false; c = get(); if (!c.wxt) return true; if (midNews()) return false; if (!await claim(id) || Date.now() - wxTold < 600000) return true;
    await claim('weather'); wxTold = Date.now(); if (c.pop) pop('Weather', w); if (c.on && !quietNow(c)) w.forEach(x => say(x, true)); return true; }

  /* ----- 📰 daily news (Eric 2026-12-21): each person ticks a mix of subjects and adds their own. Free Google News feeds, no AI, no cost. ----- */
  const EDITIONS = {en: 'au bw ca et gh in ie ke my na nz ng pk ph sg za tz ug gb us zw', de: 'de at ch', 'es-419': 'ar cl co cu mx pe ve', es: 'es', fr: 'be fr ma sn', it: 'it', nl: 'nl', no: 'no', pl: 'pl', 'pt-BR': 'br', 'pt-PT': 'pt', ro: 'ro', sv: 'se', cs: 'cz', sk: 'sk', sl: 'si', hu: 'hu', lt: 'lt', lv: 'lv', el: 'gr', bg: 'bg', ru: 'ru', sr: 'rs', uk: 'ua', tr: 'tr', he: 'il', ar: 'ae sa lb eg', th: 'th', vi: 'vn', id: 'id', ja: 'jp', ko: 'kr', bn: 'bd', 'zh-CN': 'cn', 'zh-TW': 'tw', 'zh-HK': 'hk'};
  const HOME = {q: '&hl=en-US&gl=US&ceid=US:en', lang: 'en-US'}, langOf = new Map();
  function edition(p) { const cc = p && p.cc, l = cc && Object.keys(EDITIONS).find(k => EDITIONS[k].split(' ').includes(cc)); if (!l || cc === 'us') return HOME; const C2 = cc.toUpperCase(); return {q: `&hl=${l === 'en' ? 'en-' + C2 : l}&gl=${C2}&ceid=${C2}:${l}`, lang: l === 'en' ? 'en-' + C2 : l === 'es-419' ? 'es-MX' : l}; }
  const newsUrl = (code, ed) => { const Q = (ed || HOME).q; return /^geo:/.test(code) ? 'https://news.google.com/rss/headlines/section/geo/' + encodeURIComponent(code.slice(4)) + '?' + Q.slice(1) : !code ? 'https://news.google.com/rss?' + Q.slice(1) : code[0] === '?' ? 'https://news.google.com/rss/search?q=' + encodeURIComponent(code.slice(1) + ' when:1d') + Q
    : 'https://news.google.com/rss/headlines/section/topic/' + code + '?' + Q.slice(1); };
  // The first free helper gives at most 10 stories a subject, so when more are wanted the full feed is tried first.
  async function feed(url, many) { const e = encodeURIComponent(url), tries = C.news ? [[C.news + '?url=' + e, 'xml']] : [['https://api.rss2json.com/v1/api.json?rss_url=' + e, 'json'], ['https://api.allorigins.win/raw?url=' + e, 'xml']]; if (many) tries.reverse();
    for (const [u, kind] of tries) { try { const r = await fetch(u); if (!r.ok) continue;
      if (kind === 'json') { const j = await r.json(); if (j && j.items) return j.items.map(x => x.title); continue; }
      const t = [...new DOMParser().parseFromString(await r.text(), 'text/xml').querySelectorAll('item > title')].map(x => x.textContent); if (t.length) return t; } catch (e2) { /* the next way */ } }
    return []; }
  const clean = t => String(t || '').replace(/\s+-\s+[^-]{2,40}$/, '').replace(/\s+/g, ' ').trim();   // drop " - Source name"
  const topicsOn = c => Array.isArray(c.newsTopics) && (c.newsTopics.length || String(c.newsOwn || '').trim() || srcOn(c).length) ? c.newsTopics : ['top'];
  /* 📡 News sources (Eric 2026-12-22): the newest headlines of one station or paper, found by its web address in the same free
     Google News feeds. Everybody picks their own outlet: only Eric's two apps start with one by name (sources: in SP.start, as
     [web address, name, number of its live player at iHeart]). Added ones are in srcMine, ticked ones in newsSrc. */
  const ready = () => C.sources || [], isReady = site => ready().some(s => s[0] === site);
  const srcAll = c => [...ready(), ...(c.srcMine || []).filter(x => x && x.site && !isReady(x.site)).map(x => { const f = found.get(x.site) || {}; return [x.site, x.name || x.site, x.live || f.live, x.page || f.page, x.stream || f.stream]; })];
  const srcOn = c => srcAll(c).map(x => x[0]).filter(x => (c.newsSrc || []).includes(x)), srcCode = site => '?site:' + site, isSrc = code => code.startsWith('?site:');
  const srcClean = (cd, h) => isSrc(cd) ? h.split(' | ')[0].trim() : h;   // "Story | Station | Show": only the story is read
  function srcDraw(c) { const on = srcOn(c), h = srcAll(c).map(([site, name, live, page, stream]) => `<span class="sp-own"><label class="${C.row} sp-tick"><input type="checkbox" data-src="${esc2(site)}"> ${esc2(name)}</label>${live ? `<button type="button" data-live="${esc2(live)}" data-livename="${esc2(name)}">▶ Play live</button>` : stream ? `<button type="button" data-stream="${esc2(stream)}" data-livename="${esc2(name)}" data-page="${esc2(page || '')}">▶ Play live</button>` : page ? `<button type="button" data-stopen="${esc2(page)}" title="Opens its page in its own window">▶ Play live</button>` : ''}${isReady(site) ? '' : `<button type="button" data-srcx="${esc2(site)}" aria-label="Remove ${esc2(name)}" title="Remove ${esc2(name)}">✕</button>`}</span>`).join('');
    document.querySelectorAll('[data-srclist]').forEach(el => { if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } el.querySelectorAll('[data-src]').forEach(b => { b.checked = on.includes(b.dataset.src); }); }); }
  async function srcAdd() { const n = $s('spSrcName'), u = $s('spSrcUrl'), m = $s('spSrcMsg'), url = webUrl(u.value); if (!url) { m.textContent = 'Type its web address, like www.paper.com.'; return u.focus(); }
    const site = new URL(url).hostname.replace(/^www\./, ''), name = n.value.trim() || site, c = get(), first = [...(c.newsSrc || []).filter(x => x !== site), site];
    save(isReady(site) ? {newsSrc: first} : {newsSrc: first, srcMine: [...(c.srcMine || []).filter(x => x.site !== site), {name, site}]}); n.value = u.value = ''; draw(); m.textContent = '✓ Added ' + name + '. Looking for its headlines…';
    const [l] = await Promise.all([feed(newsUrl(srcCode(site), edition(c.place))).catch(() => []), isReady(site) ? null : srcLive(site, name)]); m.textContent = '✓ Added ' + name + '. ' + (l.length ? 'Its headlines come through.' : "No headlines from it were found just now. Check its web address if that doesn't change."); }
  // A radio station (looked up in the free list, by its web address) also gets ▶ Play live: iHeart's own player, or its own page.
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const srcHit = async (site, name) => radioRows(await radio('name=' + encodeURIComponent(name === site ? site.split('.')[0] : name)), '').filter(x => !x.find && host(x.url) === site).sort((a, b) => !!b.live - !!a.live || !!b.stream - !!a.stream)[0];
  /* Stations added before the volume slider was there open their own page. Once they are on the screen their player is looked up, one
     time per page. What is found stays in this page only: nothing the person saved is changed. */
  const found = new Map(); let seeking = false;
  async function seek(c) { if (seeking || navigator.onLine === false) return; const l = [...(c.srcMine || []).filter(x => x && x.site && !isReady(x.site)).map(x => [x.site, x.name || x.site, x]), ...(c.stations || []).map(x => [host(x.url), x.name, x])].filter(([k, , x]) => k && !x.live && !x.stream && !found.has(k)).slice(0, 12); if (!l.length) return;
    seeking = true; let some = false; try { for (const [k, name] of l) { if (found.has(k)) continue; found.set(k, {}); const h = await srcHit(k, name); if (h && (h.live || h.stream)) { found.set(k, {live: h.live, stream: h.stream, page: h.url}); some = true; } } } catch (e) { /* no list right now: they open their own page */ } seeking = false; if (some) draw(); }
  async function srcLive(site, name) {
    try { const hit = await srcHit(site, name); if (!hit) return;
      const l = get().srcMine || []; if (l.some(x => x.site === site)) { save({srcMine: l.map(x => x.site === site ? Object.assign({}, x, hit.live ? {live: hit.live} : hit.stream ? {stream: hit.stream, page: hit.url} : {page: hit.url}) : x)}); draw(); } } catch (e) { /* no list right now: the headlines still work */ } }
  document.addEventListener('change', e => { const b = e.target, site = b.dataset && b.dataset.src; if (!site) return; const l = (get().newsSrc || []).filter(x => x !== site); if (b.checked) l.push(site); save({newsSrc: l}); chime(b.checked); draw(); });
  document.addEventListener('click', e => { const q = x => e.target.closest && e.target.closest(x), x = q('[data-srcx]'), l = q('[data-live]'), sm = q('[data-stream]'); if (l) return play(l.dataset.live, l.dataset.livename); if (sm) return playStream(sm.dataset.stream, sm.dataset.livename, sm.dataset.page);
    if (x) { const c = get(), site = x.dataset.srcx; save({newsSrc: (c.newsSrc || []).filter(y => y !== site), srcMine: (c.srcMine || []).filter(y => y.site !== site)}); draw(); } if (q('[data-liveoff]')) playOff(); });
  /* ▶ The station's own player: the one iHeart gives to put on other pages (its Embed button). It stays at the bottom of the
     screen on every page of the app until ✕ is pressed. One at a time, and reading out loud stops first. */
  let pl = null;
  function playOff() { const o = pl; pl = null; if (o) { clearInterval(o.dog); clearTimeout(o.again); clearTimeout(o.wait); (o.late || []).forEach(clearTimeout); if (o.audio) { o.audio.pause(); o.audio.removeAttribute('src'); o.audio.load(); } } const b = $s('spPlay'); if (b) b.remove(); }
  function playBox(name, middle) { stop(); playOff(); vtTick(); const b = document.createElement('div'); b.id = 'spPlay'; b.className = 'sp-play'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', name + ', live');
    b.innerHTML = `<div class="sp-play-h"><button type="button" class="sp-play-m" title="Drag to move it. Or press an arrow key." aria-label="Move the player: drag it, or press an arrow key">✥</button><b>📻 ${esc2(name)}</b><button type="button" class="sp-play-s"></button><button type="button" data-liveoff title="Stop and close" aria-label="Stop and close">✕</button></div><div class="sp-row"><button type="button" class="sp-play-r"></button><div class="sp-vol" hidden><label for="spVol" title="Only the radio. Everything else keeps its own sound."><b>🔉 Radio<span class="sp-w"> volume</span></b></label><input type="range" id="spVol" min="0" max="100" step="1"><span id="spVolN" aria-hidden="true"></span></div></div><div class="sp-play-in">${middle}</div>`; document.body.appendChild(b);
    const v = $s('spVol'); v.value = vol(); volSay(); v.addEventListener('input', () => { volPut(+v.value, Date.now()); volSay(); volSet(); }); b.querySelector('.sp-play-r').addEventListener('click', () => { if (pl && pl.flip) pl.flip(); }); round(false); boxPlace(b); return b; }
  // ▶ / ⏸ as a small round button in the small bar, where the player's own button can't be seen (Eric 2026-12-22). It shows what the player says it does.
  function round(on) { const r = document.querySelector('#spPlay .sp-play-r'); if (!r) return; r.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="${on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l14 8-14 8z'}"/></svg>`; r.title = on ? 'Pause' : 'Play'; r.setAttribute('aria-label', on ? 'Pause the radio' : 'Play the radio'); }
  /* The player can be dragged anywhere on the screen (by its top line, or ✥ and the arrow keys) and made into a small bar; the sound goes
     on (Eric 2026-12-22: it covered too much). Both are kept on this device. It never ends up outside the screen. */
  const boxAt = o => { const k = C.said + '_box'; if (o) wr(k, Object.assign(rd(k), o)); return rd(k); };
  function boxFit() { const b = $s('spPlay'); if (!b) return; const {x, y} = boxAt(), set = (l, t, bo) => { b.style.left = l; b.style.top = t; b.style.bottom = bo; }; if (typeof x !== 'number' || typeof y !== 'number') return set('', '', '');
    const w = innerWidth - b.offsetWidth, h = innerHeight - b.offsetHeight; set(Math.max(0, Math.min(w, x * w)) + 'px', Math.max(0, Math.min(h, y * h)) + 'px', 'auto'); }
  // Where it is, as a part of the free room: 0 = left or top edge, 1 = right or bottom edge. So it stays in its corner when the window or the player changes size.
  function boxMove(b, l, t) { const w = innerWidth - b.offsetWidth, h = innerHeight - b.offsetHeight, part = (v, room) => room > 0 ? Math.max(0, Math.min(1, v / room)) : 0; boxAt({x: part(l, w), y: part(t, h)}); boxFit(); }
  function boxPlace(b) { const head = b.querySelector('.sp-play-h'), m = b.querySelector('.sp-play-m'), sz = b.querySelector('.sp-play-s');
    const size = () => { const small = !!boxAt().small; b.classList.toggle('sp-small', small); sz.textContent = small ? '⤢ Bigger' : '➖ Smaller'; sz.setAttribute('aria-expanded', String(!small)); b.querySelector('.sp-play-in').inert = small; boxFit(); };
    sz.addEventListener('click', () => { boxAt({small: !boxAt().small}); size(); });
    let from = null; const end = () => { from = null; b.classList.remove('sp-drag'); };
    head.addEventListener('pointerdown', e => { if (e.button || (e.target.closest('button') && !e.target.closest('.sp-play-m'))) return; const r = b.getBoundingClientRect(); from = {x: e.clientX - r.left, y: e.clientY - r.top}; head.setPointerCapture(e.pointerId); b.classList.add('sp-drag'); });
    head.addEventListener('pointermove', e => { if (from) boxMove(b, e.clientX - from.x, e.clientY - from.y); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => head.addEventListener(t, end));
    m.addEventListener('keydown', e => { const d = {ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24]}[e.key]; if (!d) return; e.preventDefault(); const r = b.getBoundingClientRect(); boxMove(b, r.left + d[0], r.top + d[1]); });
    size(); if (window.ResizeObserver) new ResizeObserver(boxFit).observe(b); }
  window.addEventListener('resize', boxFit);
  /* 🔉 The radio's own volume (Eric 2026-12-22: KFI came in much louder than the study sound, and the computer's volume turns both down).
     Kept on this device only, one for all stations. It starts at half. iHeart's player takes it through the open player.js messages that it
     offers to the page it is in; a station's own sound is played right here. iPhones let only their own buttons change the volume: no slider there. */
  let volMem = null;   // only when the browser has no room left: then it counts until the page closes
  const volRd = () => volMem || rd(C.said + '_vol'), volPut = (v, at) => { volMem = wr(C.said + '_vol', {v, at}) ? null : {v, at}; };
  const vol = () => { const v = volRd().v; return typeof v === 'number' && v >= 0 && v <= 100 ? v : 50; }, volSay = () => { const v = $s('spVol'); $s('spVolN').textContent = v.value + '%'; v.setAttribute('aria-valuetext', v.value + ' percent'); };
  const canVol = () => { try { const a = new Audio(); a.volume = .3; return Math.abs(a.volume - .3) < .01; } catch (e) { return false; } }, volShow = () => { const b = document.querySelector('#spPlay .sp-vol'); if (b) b.hidden = !canVol(); };
  const IH = 'https://www.iheart.com', tellIt = (method, value, listener) => { try { pl.frame.contentWindow.postMessage(JSON.stringify({context: 'player.js', version: '0.0.11', method, value, listener}), IH); } catch (e) { /* closed */ } };
  function volSet() { if (!pl) return; if (pl.audio) pl.audio.volume = vol() / 100; else if (pl.ready) tellIt('setVolume', vol()); }
  window.addEventListener('message', e => { if (!pl || !pl.frame || e.source !== pl.frame.contentWindow || e.origin !== IH || typeof e.data !== 'string') return; let m; try { m = JSON.parse(e.data); } catch (er) { return; } if (!m || m.context !== 'player.js') return;
    if (m.event === 'ready') { pl.ready = true; ['play', 'pause', 'ended', 'timeupdate'].forEach(t => tellIt('addEventListener', t, 'sp')); volSet(); volShow(); if (pl.now) { pl.now = false; tellIt('play'); } }
    if (m.event === 'timeupdate') { pl.moved = Date.now(); vtSoon(); return; }
    if (['play', 'pause', 'ended'].includes(m.event)) { clearTimeout(pl.wait); round(pl.on = m.event === 'play'); }
    if (m.event === 'ended' && pl.back) { pl.on = true; pl.back(); }   // live radio has no end: the internet dropped
    if (m.event === 'play') { const o = pl; volSet(); o.late.forEach(clearTimeout); o.late = [300, 1200, 4000].map(t => setTimeout(() => { if (pl === o) volSet(); }, t)); } });   // it can go back to its own volume when it starts
  function play(id, name, now) { if (!/^[\w-]+$/.test(id)) return;
    const b = playBox(name, `<iframe sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms" allow="autoplay; encrypted-media" title="${esc2(name)}, live player"></iframe><p class="small">${now ? 'No sound? Press ▶ in the player.' : 'Press ▶ in the player to listen.'} It needs the internet.</p>`);
    pl = {frame: b.querySelector('iframe'), late: [], now}; const o = pl, load = () => { o.ready = false; o.frame.src = `${IH}/live/${id}/?embed=true`; }; load();
    // No answer from the player: a pause loads it again, which stops the sound; a play makes the player big, so its own ▶ can be pressed.
    o.flip = () => { clearTimeout(o.wait); const on = o.on; if (o.ready) tellIt(on ? 'pause' : 'play'); else o.now = !on; o.wait = setTimeout(() => { if (pl !== o || o.on !== on) return; if (on) { o.on = o.now = false; round(false); load(); } else if (boxAt().small) b.querySelector('.sp-play-s').click(); }, on ? 2500 : 9000); };
    // The internet dropped while it played: the player doesn't always come back by itself, so it is loaded again. Never after a pause.
    o.back = () => { if (pl !== o || !o.on || navigator.onLine === false || Date.now() - (o.got || 0) < 15000) return false; o.got = Date.now(); clearTimeout(o.wait); o.now = true; load(); return true; };
    o.quit = () => { o.on = o.now = false; round(false); }; }
  // For an app that can hear whether the station really sounds (the laptop's Study Buddy): start it again, or give up and show ▶.
  const radioBack = () => !!(pl && pl.back && pl.back() !== false), radioQuit = () => { if (pl && pl.quit) pl.quit(); };
  // Does the station really play? A browser can hold back the sound of a page that nobody has clicked since it loaded. on = what the player says, moving = its clock runs.
  const playState = () => pl ? {on: !!pl.on, moving: pl.audio ? !pl.audio.paused && pl.audio.currentTime > 0 : Date.now() - (pl.moved || 0) < 5000} : {on: false, moving: false};
  // A station that is not on iHeart: its own sound, with ▶ and ⏹. When the internet drops it comes back by itself; when it can't play, its own page is one touch away.
  function playStream(url, name, page) { page = webUrl(page); if (!okStream(url)) return page && stOpen(page);
    const b = playBox(name, `<div class="sp-play-b"><button type="button" id="spPlayGo"></button><span id="spPlayMsg" role="status"></span></div>${page ? `<p class="small"><a href="${esc2(page)}" target="_blank" rel="noopener noreferrer">Its own page ↗</a></p>` : ''}`), a = new Audio(), o = pl = {audio: a, on: false, tries: 0, at: 0, last: 0};
    const go = $s('spPlayGo'), say2 = t => { const m = $s('spPlayMsg'); if (pl === o && m) m.textContent = t; }, face = () => { go.textContent = o.on ? '⏹ Stop' : '▶ Play'; round(o.on); };
    const quiet = () => { a.pause(); a.removeAttribute('src'); a.load(); };
    const off = t => { o.on = false; clearTimeout(o.again); quiet(); face(); say2(t); };
    const start = () => { if (pl !== o || !o.on) return; clearTimeout(o.again); o.again = 0; o.at = Date.now(); o.last = 0; a.src = url; volSet(); const p = a.play(); if (p) p.catch(e => { if (pl === o && o.on && e.name === 'NotAllowedError') off('Press ▶ to listen.'); }); };
    const lost = () => { if (pl !== o || !o.on || o.again) return; if (navigator.onLine === false) { quiet(); return say2('No internet. It starts again when the internet is back.'); } if (++o.tries > 5) return off("It won't play right now." + (page ? ' Try its own page.' : '')); say2('Trying to get it…'); o.again = setTimeout(start, Math.min(15000, 1000 * 2 ** (o.tries - 1))); };
    a.preload = 'none'; a.addEventListener('playing', () => { if (pl === o && o.on) say2('Playing live.'); }); a.addEventListener('error', () => { if (a.getAttribute('src')) lost(); }); a.addEventListener('ended', lost);
    a.addEventListener('timeupdate', () => { vtSoon(); if (a.currentTime > o.last) { o.at = Date.now(); if (a.currentTime > 20) o.tries = 0; o.last = a.currentTime; } });
    o.back = () => { if (o.on) { o.tries = 0; start(); } }; o.dog = setInterval(() => { if (o.on && !o.again && Date.now() - o.at > 20000) { o.at = Date.now(); lost(); } }, 5000);   // no sound for 20 seconds: get it again
    go.addEventListener('click', () => { if (o.on) return off('Stopped.'); o.on = true; o.tries = 0; face(); say2('Starting…'); start(); });
    o.flip = () => go.click(); volSet(); volShow(); go.click(); }
  window.addEventListener('online', () => { if (pl && pl.back) pl.back(); });

  /* ----- 📻 Radio volume times (Eric 2026-12-23): a list in Setup of hours of the day, each with its own volume, for whatever station plays.
     - Each time counts once a day. The slider moved by hand after it (or from ELM, or by voice) stays until the next time in the list.
     - volTimes = [{t: '22:00', v: 10, s: when it was added}]: a time never counts for an hour that had already passed when it was added.
     - Asleep, or closed at that hour: the latest time that passed counts as soon as the app is back, before a station makes a sound.
     - It only moves the radio's own volume. It never starts or stops a station. ----- */
  let vtBox = null, vtAt = 0;
  const vtList = c => { const seen = new Set(); return (Array.isArray(c.volTimes) ? c.volTimes : []).filter(x => x && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.t) && typeof x.v === 'number' && x.v >= 0 && x.v <= 100 && !seen.has(x.t) && seen.add(x.t)).sort((a, b) => a.t < b.t ? -1 : 1); };
  const vtWhen = (t, now, days) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, +t.slice(0, 2), +t.slice(3)).getTime(); };
  // A moment in the future (the device's clock was wrong) counts as none, so the list can't get stuck.
  const vtPast = (x, now) => typeof x === 'number' && x <= now + 60000 ? x : 0;
  function vtLast(l, now) { let best = null; l.forEach(x => [0, -1].forEach(d => { const at = vtWhen(x.t, now, d); if (at <= now && at > vtPast(x.s, now) && (!best || at > best.at)) best = {at, v: x.v, t: x.t}; })); return best; }
  function vtTick() { vtAt = Date.now(); const last = vtLast(vtList(get()), vtAt); if (last && last.at > vtPast(volRd().at, vtAt)) volPut(last.v, last.at);
    const v = $s('spVol'); if (v && +v.value !== vol()) { v.value = vol(); volSay(); volSet(); } vtNote(); }   // also when another window of the app moved it
  // A window behind others has a slow clock; the playing station still reports, so the time is looked at then too.
  const vtSoon = () => { if (Date.now() - vtAt > 5000) vtTick(); };
  const vtHour = t => clock(t) + (t === '00:00' ? ' (midnight)' : t === '12:00' ? ' (noon)' : ''), vtPct = v => v + '%' + (v ? '' : ' (silent)');
  const vtHours = (off, mine) => [...new Set([...QUICK, ...(mine ? [mine] : [])])].sort().map(t => `<option value="${t}"${off.includes(t) && t !== mine ? ' disabled' : ''}>${vtHour(t)}</option>`).join('');
  const vtVols = mine => [...new Set([...Array.from({length: 21}, (_, i) => i * 5), ...(mine === undefined ? [] : [mine])])].sort((a, b) => a - b).map(v => `<option value="${v}">${vtPct(v)}</option>`).join('');
  function vtMount(el) { if (!el || (vtBox && vtBox.isConnected)) return; const no = !canVol();
    el.insertAdjacentHTML('beforeend', `<p class="small muted">Pick a time and a volume. Every day at that time the radio changes to that volume by itself, whichever station you play in this app. Add as many times as you like.</p>
      ${no ? '<p class="small"><b>This device lets only its own buttons change the volume, so this list can\'t work here.</b> It works on a computer and on Android phones and tablets.</p>' : ''}
      <div class="sp-voice sp-vt"><span class="sp-vp"><label for="spVtH"><b>Time</b></label><select id="spVtH">${vtHours([])}</select></span><span class="sp-vp"><label for="spVtV"><b>Volume</b></label><select id="spVtV">${vtVols()}</select></span><button type="button" id="spVtAdd">➕ Add this time</button></div>
      <p class="small" id="spVtMsg" role="status"></p><p class="small sp-group"><b>My times</b></p><div id="spVtList" data-noexplain></div><p class="small" id="spVtNow"></p>
      <p class="small muted"><b>Auto saves:</b> every change is saved by itself. You can still move the radio's volume by hand: that stays until the next time in this list. The app has to be open for the radio to change. A time never starts or stops a station, and everything else on this device keeps its own sound.</p>`);
    vtBox = el; $s('spVtH').value = '22:00'; $s('spVtV').value = '10'; if (no) el.querySelectorAll('select,button').forEach(x => { x.disabled = true; });
    const put = (l, m) => { save({volTimes: l}); $s('spVtMsg').textContent = m; draw(); vtNote(); };
    $s('spVtAdd').addEventListener('click', () => { const t = $s('spVtH').value, v = +$s('spVtV').value, l = vtList(get()), had = l.find(x => x.t === t); put(had ? l.map(x => x === had ? Object.assign({}, x, {v}) : x) : [...l, {t, v, s: Date.now()}], `✓ ${vtHour(t)}: ${vtPct(v)}.` + (had ? ' That time was in your list, so its volume is changed.' : '')); });
    el.addEventListener('input', e => touch(e.target), true); el.addEventListener('change', e => touch(e.target), true);
    $s('spVtList').addEventListener('change', e => { const b = e.target, k = b.dataset.vth || b.dataset.vtv, l = vtList(get()); if (!l.some(x => x.t === k)) return draw();   // taken away in the other window meanwhile
      if (b.dataset.vtv) return put(l.map(x => x.t === k ? Object.assign({}, x, {v: +b.value}) : x), `✓ ${vtHour(k)}: ${vtPct(+b.value)}.`);
      const t = b.value; if (l.some(x => x.t === t)) return draw(); put(l.map(x => x.t === k ? {t, v: x.v, s: Date.now()} : x), `✓ Moved from ${vtHour(k)} to ${vtHour(t)}.`); const n = el.querySelector(`[data-vth="${t}"]`); if (n) n.focus(); });
    $s('spVtList').addEventListener('click', e => { const b = e.target.closest('[data-vtx]'); if (!b) return; const k = b.dataset.vtx; put(vtList(get()).filter(x => x.t !== k), `${vtHour(k)} is taken off the list.`); (el.querySelector('[data-vtx]') || $s('spVtH')).focus(); });
    vtDraw(get()); vtNote(); }
  function vtDraw(c) { const el = vtBox && vtBox.isConnected && $s('spVtList'); if (!el) return; const l = vtList(c), ts = l.map(x => x.t), no = !canVol() ? ' disabled' : '';
    const h = l.map(x => `<div class="sp-voice sp-vt sp-vr"><select data-vth="${x.t}" aria-label="Time"${no}>${vtHours(ts, x.t)}</select><select data-vtv="${x.t}" aria-label="Volume at ${clock(x.t)}"${no}>${vtVols(x.v)}</select><button type="button" data-vtx="${x.t}" aria-label="Remove ${clock(x.t)}" title="Remove ${clock(x.t)}">✕</button></div>`).join('') || '<p class="small">No times yet. The radio keeps the volume you give it.</p>';
    if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } l.forEach(x => { el.querySelector(`[data-vth="${x.t}"]`).value = x.t; const v = el.querySelector(`[data-vtv="${x.t}"]`); if (document.activeElement !== v || +v.value !== x.v) v.value = String(x.v); }); }
  function vtNote() { const el = vtBox && vtBox.isConnected && $s('spVtNow'); if (!el) return; const l = vtList(get()), now = Date.now(), next = l.map(x => ({x, at: vtWhen(x.t, now, 0) > now ? vtWhen(x.t, now, 0) : vtWhen(x.t, now, 1)})).sort((a, b) => a.at - b.at)[0];
    const t = !l.length || !canVol() ? '' : `The radio's volume is ${vol()}% now. Next change: ${vtPct(next.x.v)} at ${vtHour(next.x.t)}${new Date(next.at).getDate() === new Date(now).getDate() ? '' : ' tomorrow'}.`; if (el.textContent !== t) el.textContent = t; }
  // ➕ Lists a person can add to (Eric 2026-12-22): own subjects and own apps are tick boxes like the ready-made ones, with ✕ to take one away.
  const ownSubjects = c => String(c.newsOwn || '').split(',').map(x => x.trim()).filter(Boolean);   // the ticked ones
  const mineNews = c => [...new Set([...(c.newsMine || []), ...ownSubjects(c)])], mineApps = c => c.appsMine || [];
  const ownRow = (kind, name) => `<span class="sp-own"><label class="${C.row} sp-tick"><input type="checkbox" data-own="${kind}" value="${esc2(name)}"> ${esc2(name)}</label><button type="button" data-ownx="${kind}" value="${esc2(name)}" aria-label="Remove ${esc2(name)}" title="Remove ${esc2(name)}">✕</button></span>`;
  function ownDraw(c) { [['news', mineNews(c), x => ownSubjects(c).includes(x)], ['apps', mineApps(c), x => !!(c.apps || {})['own:' + x]]].forEach(([kind, list, on]) => { const h = list.map(x => ownRow(kind, x)).join('');
    document.querySelectorAll(`[data-ownlist="${kind}"]`).forEach(el => { if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } el.querySelectorAll('[data-own]').forEach(b => { b.checked = on(b.value); }); }); }); }
  function ownSet(kind, name, on, gone) { const c = get();
    if (kind === 'news') { const list = mineNews(c), t = ownSubjects(c).filter(x => x !== name); if (on) t.push(name); save({newsOwn: t.join(', '), newsMine: gone ? list.filter(x => x !== name) : [...new Set([...list, name])]}); }
    else { const a = Object.assign({}, c.apps); if (gone) delete a['own:' + name]; else a['own:' + name] = on; save({apps: a, appsMine: gone ? mineApps(c).filter(x => x !== name) : [...new Set([...mineApps(c), name])]}); }
    draw(); }
  function ownAdd(kind, i) { const was = kind === 'news' ? mineNews(get()) : mineApps(get());
    i.value.split(',').map(x => x.replace(/\s+/g, ' ').trim().slice(0, 60)).filter(Boolean).forEach(x => ownSet(kind, was.find(y => y.toLowerCase() === x.toLowerCase()) || x, true)); i.value = ''; i.focus(); }
  // How many headlines: one from each ticked subject and source (Eric 2026-12-23), any number the person types, or every one there is (Eric 2026-12-22: no upper limit).
  // Headlines already given today, so a later reading brings only new ones (the news changes all day).
  async function heads(add) { let o = rd(C.said + '_news'); if (o.d !== day()) o = {d: day(), h: []}; if (add) { o.h = [...new Set([...o.h, ...add])].slice(-2000); wr(C.said + '_news', o); }
    if (C.server) try { const j = await call('/heads', 'POST', {day: day(), add: add || []}); return new Set([...o.h, ...(j.heads || [])]); } catch (e) { /* this page's own list */ } return new Set(o.h); }
  /* ----- 📍 near the person's town (Eric 2026-12-22): at the start of every news update, whatever is ticked: official severe weather
     warnings (National Weather Service, U.S.), earthquakes people nearby are likely to have felt (U.S. Geological Survey, the last 24 hours), then the two top local stories.
     A warning is read every time while it lasts; an earthquake once a day by itself. When a check fails it says so in writing, never "no warnings". ----- */
  const miles = (a, b, c2, d) => { const R = Math.PI / 180, h = Math.sin((c2 - a) * R / 2) ** 2 + Math.cos(a * R) * Math.cos(c2 * R) * Math.sin((d - b) * R / 2) ** 2; return 7918 * Math.asin(Math.sqrt(h)); };
  const hour = t => new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
  const until = x => { const e = new Date(x || NaN); return isNaN(e) ? '' : ' until ' + hour(e) + (e.toDateString() === new Date().toDateString() ? '' : ' ' + e.toLocaleDateString([], {weekday: 'long'})); };
  const RANK = ['Extreme', 'Severe', 'Moderate', 'Minor'], sevOk = (v, mild) => { const i = RANK.indexOf(v); return i >= 0 && i < (mild ? 4 : 2); };
  const byWorst = l => { const seen = new Set(); return l.filter(a => a.event && !seen.has(a.event.toLowerCase()) && seen.add(a.event.toLowerCase())).sort((a, b) => RANK.indexOf(a.severity) - RANK.indexOf(b.severity)); };
  async function usWarnings(p, mild) { const j = await getJ(`https://api.weather.gov/alerts/active?point=${(+p.lat).toFixed(4)},${(+p.lon).toFixed(4)}`);
    return (j.features || []).map(f => f.properties).filter(a => a && a.status === 'Actual' && a.messageType !== 'Cancel' && sevOk(a.severity, mild)).map(a => ({event: a.event, severity: a.severity, end: a.ends || a.expires})); }
  /* Every other country: Alert-Hub.org, the free public hub that collects the official warnings of about 150 countries (the CAP format of the World
     Meteorological Organization's members). It lists a country's newest warnings; each one's own map area decides whether the town is inside. */
  const caps = new Map(), HUB = 'https://cap-alerts.s3.amazonaws.com/';
  const xml = async u => { const r = await fetch(u, {signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined}); if (!r.ok) throw new Error(String(r.status)); return new DOMParser().parseFromString(await r.text(), 'text/xml'); };
  const tag = (el, n) => [...el.getElementsByTagNameNS('*', n)], txt = (el, n) => { const x = tag(el, n)[0]; return x ? x.textContent.trim() : ''; };
  const inside = (lat, lon, poly) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, o] = poly[i], [b, q] = poly[j]; if ((o > lon) !== (q > lon) && lat < (b - a) * (lon - o) / (q - o) + a) hit = !hit; } return hit; };
  async function capRead(u) { if (caps.has(u)) return caps.get(u); const d = await xml(u), infos = tag(d, 'info'), me = (navigator.language || 'en').slice(0, 2).toLowerCase(), by = l => infos.filter(i => txt(i, 'language').toLowerCase().startsWith(l)), best = [by(me), by('en'), infos].find(l => l.length) || [];
    const o = {id: txt(d, 'identifier'), old: txt(d, 'references').split(/\s+/).map(x => x.split(',')[1]).filter(Boolean), off: txt(d, 'status') !== 'Actual' || txt(d, 'msgType') === 'Cancel',
      infos: best.filter(i => sevOk(txt(i, 'severity'), true) && !/AllClear/.test(txt(i, 'responseType'))).map(i => ({event: txt(i, 'event'), severity: txt(i, 'severity'), from: txt(i, 'onset') || txt(i, 'effective'), end: txt(i, 'expires'),
        polys: tag(i, 'polygon').map(x => x.textContent.trim().split(/\s+/).map(y => y.split(',').map(Number))), rounds: tag(i, 'circle').map(x => x.textContent.trim().split(/[\s,]+/).map(Number))}))}; caps.set(u, o); return o; }
  async function worldWarnings(p, mild) { if (!p.cc) return null; const cc = p.cc === 'gb' ? 'uk' : p.cc, d = await xml(`${HUB}country-${p.cc}-lang-en/rss.xml`).catch(e => { if (/^40[34]$/.test(e.message)) return null; throw e; }); if (!d) return null;
    const rows = tag(d, 'item').map(i => ({src: txt(i, 'sourceFeed'), u: txt(i, 'preservationCopy'), t: Date.parse(txt(i, 'pubDate'))})).filter(x => x.src.startsWith(cc + '-') && x.u.startsWith('https://')); if (!rows.length) return null;   // nothing from this country's own services
    const en = new Set(rows.filter(x => /-en$/.test(x.src)).map(x => x.src.slice(0, -3))), use = rows.filter(x => /-en$/.test(x.src) || !en.has(x.src.replace(/-\w\w$/, ''))).filter(x => !(Date.now() - x.t > 4 * 864e5)).slice(0, 60);
    const got = await Promise.all(use.map(x => capRead(x.u).catch(() => null))); if (use.length && got.every(x => !x)) throw new Error('none'); const old = new Set(got.flatMap(x => x ? x.old : []));
    return got.filter(x => x && !x.off && !old.has(x.id)).flatMap(x => x.infos).filter(i => sevOk(i.severity, mild) && Date.parse(i.end) > Date.now() && (i.polys.some(q => inside(+p.lat, +p.lon, q)) || i.rounds.some(([a, o, km]) => miles(+p.lat, +p.lon, a, o) * 1.609 <= km))); }
  const warnings = (p, mild) => p.us || (p.us === undefined && !p.cc) ? usWarnings(p, mild) : worldWarnings(p, mild);   // mild: milder notices too, like a wind advisory
  async function quakes(p, here, told, ids) { const j = await getJ(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${p.lat}&longitude=${p.lon}&maxradiuskm=480&minmagnitude=3.5&orderby=magnitude&limit=50&starttime=${new Date(Date.now() - 864e5).toISOString().slice(0, 19)}`);
    return (j.features || []).map(f => ({id: 'quake:' + f.id, m: f.properties.mag, t: f.properties.time, far: miles(p.lat, p.lon, f.geometry.coordinates[1], f.geometry.coordinates[0])})).filter(q => (q.far <= 50 || (q.m >= 5 && q.far <= 150) || q.m >= 6.5) && !told.has(q.id)).slice(0, 2)
      .map(q => { ids.push(q.id); const mi = p.us !== false || p.cc === 'gb'; return `magnitude ${q.m.toFixed(1)}, ${Math.max(1, Math.round(mi ? q.far : q.far * 1.609))} ${mi ? 'miles' : 'kilometers'} from ${here}, at ${hour(q.t)}${new Date(q.t).toDateString() === new Date().toDateString() ? '' : ' yesterday'}.`; }); }
  // The person's own town first, then family and friends' towns.
  async function nearby(c, fresh) { const out = {lines: [], ids: [], keys: [], of: [], bad: false, none: []}, all = [...(c.place ? [{place: c.place}] : []), ...towns(c, 'warn')]; if (!all.length) return out; const told = fresh ? await heads() : new Set();
    const got = await Promise.all(all.map(async t => { const p = t.place, own = p === c.place, here = p.name || 'your area', pre = own ? '' : who(t) + ': ', ids = [];
      const [w, q] = await Promise.all([warnings(p, c.mild), quakes(p, here, told, ids)].map(x => x.catch(() => { out.bad = true; return []; }))); if (w === null && !out.none.includes(p.country || here)) out.none.push(p.country || here);
      const top = byWorst(w || []).slice(0, own ? 5 : 2); return {ids, p: at4(p), k: [...top.map(a => 'warn:' + (p.full || here) + ':' + a.event + until(a.end)), ...q.map((x, i) => ids[i] + ':' + (p.full || here))], l: [...top.map(a => own ? `${a.event} for ${here}${until(a.end)}.` : `${pre}${a.event}${until(a.end)}.`), ...q.map(x => pre + (pre ? 'earthquake report, ' : 'Earthquake report: ') + x)]}; }));
    const seen = new Set(); got.forEach(g => { out.ids.push(...g.ids); g.l.forEach((x, i) => { if (!seen.has(x)) { seen.add(x); out.lines.push(x); out.keys.push(g.k[i]); out.of.push(g.p); } }); }); return out; }
  /* ⚠ Warnings as they happen (Eric 2026-12-22: "if something severe was happening, like a tornado, I would hear about those warnings"):
     while the app is open it looks every 5 minutes (15 for a town outside the U.S., whose list is a big file) for each family town with Warnings
     ticked, and for the person's own town when warnNow is on. Each warning is told once. In quiet hours it is only written; it is said when they end, if it still lasts. */
  let looks = 0, looking = false;
  async function watch() { if (looking) return; looking = true; try { if (C.server) await pull(); const c = get(), far = looks++ % 3 !== 0, now = p => p && !(far && p.us === false), loud = c.on && !quietNow(c); if (!loud && !c.pop) return;
      const near = await nearby({place: c.warnNow && now(c.place) ? c.place : null, towns: (c.towns || []).filter(t => now(t.place))}, true), l = [];
      for (let i = 0; i < near.lines.length; i++) if (await claim(near.keys[i] + (loud ? '' : ':written'))) l.push([near.lines[i], near.of[i]]); if (!l.length) return;
      if (near.ids.length) heads(near.ids); if (c.pop) pop('⚠ Warning', l.map(x => x[0]));
      // It comes out of the blue, so a warning for somebody else's town first says that it isn't for here (Eric 2026-12-22 took one for his own weather).
      if (loud) { let far1 = false; l.forEach(([x, p]) => { if (c.place && p !== at4(c.place) && !far1) { far1 = true; say(`This is not for ${c.place.name || 'your town'}.`, true); } say(x, true); }); } } catch (e) { /* the next look */ } finally { looking = false; } }
  const checks = near => (near.bad ? " Couldn't check for some warnings right now." : '') + (near.none.length ? ' Official warnings are not available here for ' + near.none.join(', ') + '.' : '');
  const localCode = p => p && p.full ? 'geo:' + p.full.split(', ').slice(0, p.us ? 2 : 3).join(', ') : '';
  const howMany = c => c.newsAll || c.newsEach ? Infinity : Math.max(1, Math.floor(+c.newsN) || 5);
  async function headlines(fresh) { const c = get(), want = topicsOn(c), n = howMany(c), codes = TOPICS.filter(t => want.includes(t[0])).map(t => t[2]);
    String(c.newsOwn || '').split(',').map(x => x.trim()).filter(Boolean).forEach(x => codes.push('?' + x)); srcOn(c).forEach(x => codes.push(srcCode(x)));
    // Subjects looked up by English words stay with an English edition; the rest follow the town's country (or the U.S. when picked).
    const ed = c.newsFrom === 'us' ? HOME : edition(c.place), edOf = cd => isSrc(cd) ? (ready().some(x => srcCode(x[0]) === cd) ? HOME : ed) : cd[0] === '?' && !/^en/.test(ed.lang) ? HOME : ed, mark = (h, l) => { langOf.set(h, l); return h; }, fam = towns(c, 'news');
    const lists = await Promise.all(codes.map(async cd => { const e = edOf(cd); return (await feed(newsUrl(cd, e), !c.newsEach && n > 10 * codes.length)).map(x => mark(srcClean(cd, clean(x)), e.lang)); }));
    const near = await Promise.all([c.place, ...fam.map(t => t.place)].map(async p => { const e = edition(p); return localCode(p) ? (await feed(newsUrl(localCode(p), e))).map(x => [clean(x), e.lang]) : []; }));
    const out = [], seen = new Set(), old = fresh ? await heads() : seen; let any = 0;
    // The two top local stories, then one from each family or friend's town.
    const local = []; near.forEach((l, k) => { let left = k ? 1 : 2; any += l.length; l.forEach(([h, lang]) => { const pre = k ? who(fam[k - 1]) + ': ' : '', id = h.toLowerCase(); if (h && left && !seen.has(id) && !(fresh && old.has((pre + h).toLowerCase()))) { left--; seen.add(id); local.push(mark(pre + h, lang)); } }); });
    // One from each: the first headline of every list that was not given yet, so a subject never drops out because its top story was heard before.
    if (c.newsEach) lists.forEach(l => { any += l.length; const h = l.find(x => x && !seen.has(x.toLowerCase()) && !(fresh && old.has(x.toLowerCase()))); if (h) { seen.add(h.toLowerCase()); out.push(h); } });
    else for (let i = 0; out.length < n && lists.some(l => i < l.length); i++) lists.forEach(l => { const h = l[i], id = h && h.toLowerCase(); if (!h) return; any++; if (out.length < n && !seen.has(id) && !(fresh && old.has(id))) { seen.add(id); out.push(h); } });
    const all = [...local, ...out]; all.any = any; all.short = !c.newsEach && out.length < n; return all; }
  // Reads one headline after the other, with a ⏹ Stop button on the screen the whole time. One at a time, so an alert (a medicine) is heard between two headlines and not after the last one.
  let reading = null;
  function stopButton(on) { let b = $s('spBar'); if (!b && on) { b = document.createElement('div'); b.id = 'spBar'; b.className = 'sp-bar'; b.innerHTML = '<button type="button" id="spStop" data-newsstop>⏹ Stop reading</button><button type="button" data-newspause>⏸ Pause</button><button type="button" data-newsrepeat>🔁 Repeat that</button>'; document.body.appendChild(b); } if (b) { b.hidden = !on; $s('spStop').hidden = !on; } pauseDraw(); }
  /* ⏸ Pause and ▶ Carry on (Eric 2026-12-22). The voice's own pause is not used: many voices ignore it or never start again, and
     it would hold back an alert. The reading is cut off, and Carry on starts with the headline it was in. */
  function pauseDraw() { document.querySelectorAll('[data-newspause]').forEach(b => { b.disabled = !reading; b.textContent = reading && reading.paused ? '▶ Carry on' : '⏸ Pause'; }); }
  function pause() { if (!reading || !reading.u) return; if (reading.paused) reading.go(); else reading.hold(); pauseDraw(); }
  function stop(keep) { if (reading) reading.heard(); reading = null; stopButton(false); if (keep !== true) queued.length = 0; cutOff(); }   // keep: ⏹ ends the news, not a medicine alert waiting behind it
  function sayNews(hs, wait, last, first) { first = first || []; const lead = first.length + 1;
    sayList([...first, 'Here is your news.', ...hs.map(h => { const t = short(h.replace(/[.!?]*$/, '.')); langOf.set(t, langOf.get(h)); return t; }), ...(last ? [last] : [])], wait, n => { const h = lower(hs.slice(0, Math.max(0, n - lead))); if (h.length) heads(h); }); }
  function sayList(list, wait, heard) { if (!wait || reading) stop(); let i = 0; const me = reading = {heard: () => { if (heard) heard(i); }, paused: false,
      hold: () => { me.paused = Date.now(); me.u.onend = me.u.onerror = null; i = Math.max(0, i - 1); cutOff(); }, go: () => { me.paused = false; setTimeout(next, 60); },
      again: () => { if (me.paused) { me.go(); return pauseDraw(); } me.u.onend = me.u.onerror = null; i = Math.max(0, i - 1); cutOff(); setTimeout(next, 60); }}; stopButton(true);
    const next = () => { if (reading !== me || me.paused) return; if (!listIn()) return whenVoices(next); if (i >= list.length) { me.heard(); reading = null; stopButton(false); return; }
      try { lastSaid = list[i]; const u = me.u = apply(new SpeechSynthesisUtterance(list[i]), langOf.get(list[i++])); u.onend = next; u.onerror = e => { if (reading !== me) return; if (e.error === 'not-allowed') { i--; onTouch(next); } else if (/cancel|interrupt/.test(e.error || '')) { reading = null; stopButton(false); } else { const b = NET.test(e.error || '') && backup(list[i - 1]); if (!b) return next(); me.u = b; b.onend = next; b.onerror = next; speechSynthesis.speak(b); } }; speechSynthesis.speak(u); } catch (e) { reading = null; stopButton(false); } };
    next(); }
  // 🔁 Repeat that: the headline being read again and then on with the rest; afterwards, the last thing that was said.
  function repeat() { if (reading && reading.u) return reading.again(); if (lastSaid) say(lastSaid); else document.querySelectorAll('[data-newsmsg]').forEach(m => { m.textContent = 'Nothing has been read yet.'; }); }
  const count = n => n + (n === 1 ? ' headline.' : ' headlines.');
  const allThere = (hs, c) => hs.short && !c.newsAll ? 'That is all the news there is right now.' : '';   // fewer stories than asked for
  const lower = hs => hs.map(h => h.toLowerCase()), noSubject = c => !(c.newsTopics || []).length && !ownSubjects(c).length;
  // ▶ Read the news now: works with every switch off, from the card or from the Today page (Eric 2026-12-22).
  const noTown = c => c.place ? '' : ' Local warnings and local news are off until you save your town in Speech and alerts.';
  async function newsNow() { const say1 = t => document.querySelectorAll('[data-newsmsg]').forEach(m => { m.textContent = t; }); say1('Getting the news…'); const c = get(), [hs, near, w] = await Promise.all([headlines(), nearby(c), weatherAll(c)]);
    if (!hs.length && !near.lines.length) { say1("Couldn't get the news right now. Check the internet and try again."); return; }
    say1('✓ ' + count(hs.length) + ' ' + (noSubject(c) ? 'No subject is ticked, so these are the top stories. ' : '') + allThere(hs, c) + checks(near) + noTown(c)); if (near.ids.length) heads(near.ids);
    if (c.pop) { heads(lower(hs)); pop("Today's news", [...homeFirst(c, near, w, '⚠ '), ...hs]); } sayNews(hs, false, allThere(hs, c), homeFirst(c, near, w)); }
  // ▶ Hear it now, beside each person: their town just this once, whatever is ticked (Eric 2026-12-22: they are not in his morning updates unless he asks).
  async function townNow(t, say1) { say1('Getting the news for ' + t.place.name + '…'); const c = get(), p = t.place, e = edition(p);
    const [near, w, l] = await Promise.all([nearby({mild: c.mild, towns: [Object.assign({}, t, {warn: true})]}), weatherLine(c, t), localCode(p) ? feed(newsUrl(localCode(p), e)) : []]);
    const hs = l.map(clean).filter(Boolean).slice(0, 3).map(h => { const x = short(h.replace(/[.!?]*$/, '.')); langOf.set(x, e.lang); return x; }), all = [...near.lines, ...(w ? [w] : []), ...(hs.length ? ['Local news for ' + p.name + '.', ...hs] : [])];
    if (!all.length) { say1("Couldn't get anything for " + p.name + ' right now. Check the internet and try again.'); return; }
    say1('✓ ' + p.name + ': ' + [w ? 'the weather' : '', hs.length ? count(hs.length).replace('.', '') : ''].filter(Boolean).join(' and ') + (near.lines.length ? ', and warnings' : near.bad || near.none.length ? '' : ', no warnings') + '.' + checks(near)); if (c.pop) pop('News for ' + p.name, all); sayList(all); }
  // At each time the person picked. It counts as given only when there are headlines, so a time without internet is tried again.
  const doneHere = id => { const o = rd(C.said); return o.d === day() && (o.ids || []).includes(id); };
  // The news at a set time waits (ten minutes, then looks again) for a reading that is going on or was paused a moment ago.
  const midNews = () => !!reading && (!reading.paused || Date.now() - reading.paused < 600000);
  async function newsDaily(slot) { slot = slot || 'open'; let c = get(); if (!c.news || !(c.on || c.pop) || doneHere('news:' + slot)) return true; if (midNews()) return false;
    const [hs, near] = await Promise.all([headlines(true), nearby(c, true)]); if (!hs.any && !near.lines.length) return false; c = get(); if (!c.news) return true; if (midNews()) return false; if (!await claim('news:' + slot)) return true;
    const w = await weatherOnce(c), first = homeFirst(c, near, w), loud = c.on && !quietNow(c); if (near.ids.length) heads(near.ids);
    if (c.pop) { heads(lower(hs)); pop("Today's news", [...homeFirst(c, near, w, '⚠ '), ...(checks(near) ? [checks(near).trim()] : []), ...(hs.length ? hs : ['No new headlines since the last time.'])]); }
    if (loud) { if (hs.length) sayNews(hs, true, allThere(hs, c), first); else [...first, 'No new headlines since the last time.'].forEach(t => say(t, true)); } return true; }

  /* ----- 🕗 when (Eric 2026-12-22): the daily update and the news each have a list of times, as many as the person wants.
     'open' = when the app first opens that day. Closed through several times: only the latest one is given at the next opening. ----- */
  const QUICK = Array.from({length: 24}, (_, h) => String(h).padStart(2, '0') + ':00'), WHEN = {daily: 'dailyMine', news: 'newsMineT', alarm: 'alarmMine', wxt: 'wxtMine'}, jobs = [];
  const clock = t => { const [h, m] = t.split(':'); return new Date(2000, 0, 1, +h, +m).toLocaleTimeString([], m === '00' ? {hour: 'numeric'} : {hour: 'numeric', minute: '2-digit'}); };
  const when = (c, k) => Array.isArray(c[k + 'When']) ? c[k + 'When'] : STD[k + 'When'];
  const nowT = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  // k = 'daily' or 'news'; fn(slot) gives it, and answers false when it should be tried again in ten minutes; wait = a moment after opening.
  function at(k, fn, wait) { jobs.push({k, fn, from: Date.now() + (wait || 0), opened: '', last: '', slot: '', again: 0}); if (jobs.length === 1) setInterval(tickTimes, 10000); setTimeout(tickTimes, (wait || 0) + 20); }
  async function tickTimes() { for (const j of jobs) { if (j.busy || Date.now() < j.from) continue; j.busy = true;
    try { if (C.server && j.last !== day() + ' ' + nowT()) await pull(); const d = day(), stamp = d + ' ' + nowT(), list = when(get(), j.k), first = !j.last; let slot = '';
      const due = list.filter(t => t !== 'open' && d + ' ' + t <= stamp && (first || j.last < d + ' ' + t)).sort().pop();   // the latest time passed since the last look
      if (due) slot = due; else if (j.opened !== d && (first || document.hasFocus()) && list.includes('open')) slot = 'open';
      if (first || document.hasFocus()) j.opened = d; j.last = stamp;
      if (!slot && j.slot && j.day === d && Date.now() > j.again) slot = j.slot;
      if (slot) { const q = get(), ok = j.k !== 'alarm' && !q.pop && quietNow(q) ? false : await j.fn(slot); if (ok === false) { j.slot = slot; j.day = d; j.again = Date.now() + 600000; } else { j.slot = ''; const c = get(); if (first && slot !== 'open' && list.includes('open') && c[j.k] && (c.on || c.pop)) await claim(j.k + ':open'); } }
    } catch (e) { /* the next look */ } j.busy = false; } }
  const whenRow = (k, t, mine) => `<span class="sp-own"><label class="${C.row} sp-tick"><input type="checkbox" data-when="${k}" value="${t}"> ${t === 'open' ? 'When the app first opens each day' : clock(t)}</label>${mine ? `<button type="button" data-whenx="${k}" value="${t}" aria-label="Remove ${clock(t)}" title="Remove ${clock(t)}">✕</button>` : ''}</span>`;
  const whenHtml = (k, title) => `<details class="sp-when"><summary>🕗 <b>${title}:</b> <span data-whensum="${k}"></span></summary>${k === 'alarm' || k === 'wxt' || EXTRA.some(x => x.k === k) ? '' : `<div data-whenopen="${k}"></div>`}<div data-whenlist="${k}" class="sp-hours"></div>
      <div class="sp-voice sp-add"><label for="spT_${k}"><b>➕ Add a time</b></label><input type="time" id="spT_${k}"><button type="button" data-whenadd="${k}">Add</button></div>
      <p class="small muted">${k === 'alarm' ? 'Tick as many as you like.' : 'Tick as many as you like. The app has to be open at that time. If it is closed, you get the latest one when you next open it that day.'}</p></details>`;
  function whenDraw(c) { Object.keys(WHEN).forEach(k => { const el = box.querySelector(`[data-whenlist="${k}"]`); if (!el) return; const on = when(c, k), mine = [...new Set([...(c[WHEN[k]] || []), ...on])].filter(t => /^\d\d:\d\d$/.test(t) && !QUICK.includes(t));
    const o = box.querySelector(`[data-whenopen="${k}"]`); if (o && !o.innerHTML) o.innerHTML = whenRow(k, 'open'); if (o) o.querySelector('input').checked = on.includes('open');
    const h = [...QUICK, ...mine].sort().map(t => whenRow(k, t, mine.includes(t))).join(''); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
    el.querySelectorAll('input').forEach(b => { b.checked = on.includes(b.value); });
    box.querySelector(`[data-whensum="${k}"]`).textContent = (on.includes('open') ? ['when the app first opens'] : []).concat(on.filter(t => t !== 'open').sort().map(clock)).join(', ') || 'no time picked yet'; }); }
  function whenSet(k, t, on, gone) { const c = get(), l = when(c, k).filter(x => x !== t), m = (c[WHEN[k]] || []).filter(x => x !== t); if (on) l.push(t); if (!gone && t !== 'open' && !QUICK.includes(t)) m.push(t); save({[k + 'When']: l, [WHEN[k]]: m}); draw(); }

  /* ----- ⏰ alarm clock (Eric 2026-12-22): its own times and a sound, then if wanted the time, the person's own words and the news.
     Stop and Snooze. It works with the other switches off, and never rings late: a time missed by more than five minutes is let go. ----- */
  const SOUNDS = [['chime', 'Gentle chime'], ['bell', 'Bell'], ['beep', 'Beeps']]; let ringing = null, audio = null;
  function tone(kind) { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); const t0 = audio.currentTime;
      const n = (f, t, len, type, v) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t0 + t); g.gain.linearRampToValueAtTime(v, t0 + t + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + t + len); o.connect(g); g.connect(audio.destination); o.start(t0 + t); o.stop(t0 + t + len + .05); };
      if (kind === 'beep') [0, .25, .5].forEach(t => n(1000, t, .16, 'square', .15)); else if (kind === 'bell') [[660, .4], [1320, .2], [1980, .1]].forEach(([f, v]) => n(f, 0, 1.8, 'sine', v)); else [[659, 0], [784, .3], [1047, .6]].forEach(([f, t]) => n(f, t, 1, 'sine', .35)); } catch (e) { /* no sound here */ } }
  function alarmEnd() { if (!ringing) return; clearInterval(ringing.beat); clearTimeout(ringing.then); ringing.el.remove(); const back = ringing.back; ringing = null; if (back && back.isConnected) back.focus(); }
  function ring(title) { alarmEnd(); stop(); const c = get(), el = document.createElement('div'), me = ringing = {el, back: document.activeElement}, after = c.alarmTime || c.alarmNews || String(c.alarmText || '').trim();
    el.className = 'sp-alarm'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', 'Alarm clock'); el.innerHTML = `<p><b>⏰ ${esc2(title)}</b></p><div><button type="button" data-alarmstop>⏹ Stop</button><button type="button" data-alarmsnooze>💤 Snooze 10 minutes</button></div>`; document.body.appendChild(el);
    el.querySelector('[data-alarmstop]').addEventListener('click', () => { alarmEnd(); stop(); }); el.querySelector('[data-alarmsnooze]').addEventListener('click', () => { alarmEnd(); stop(); setTimeout(() => ring(title), 600000); }); el.querySelector('button').focus();
    if (popOk() && document.hidden) try { new Notification('⏰ ' + title); } catch (e) { /* blocked */ }
    tone(c.alarmSound); me.beat = setInterval(() => tone(c.alarmSound), 2500);
    me.then = setTimeout(async () => { if (ringing !== me) return; clearInterval(me.beat); if (!after) return alarmEnd();
      if (c.alarmTime) say('It is ' + new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) + '.', true); if (String(c.alarmText || '').trim()) say(String(c.alarmText).trim(), true);
      if (c.alarmNews) { const [hs, near] = await Promise.all([headlines(true), nearby(c)]); if (ringing === me) { alarmEnd(); if (hs.length || near.lines.length) sayNews(hs, true, allThere(hs, c), near.lines); } } }, after ? 12000 : 300000); }
  async function alarmDue(slot) { const c = get(), n = new Date(), late = n.getHours() * 60 + n.getMinutes() - (+slot.slice(0, 2) * 60 + +slot.slice(3)); if (!c.alarm || late > 5 || !await claim('alarm:' + slot)) return true; ring('Alarm: ' + clock(slot)); return true; }
  const alarmHtml = () => `<h3>⏰ Alarm clock</h3>
      ${tick('alarm', '<b>Turn on the alarm clock</b>')}<p class="msg small" id="spAlarmMsg" role="status"></p>${whenHtml('alarm', 'Ring at')}
      <div class="sp-voice"><label for="spAlarmSound">Sound</label><select id="spAlarmSound">${SOUNDS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select><button type="button" id="spAlarmTry">▶ Try the alarm</button></div>
      <p class="small sp-group"><b>After the sound</b> (tick any, or none for just the alarm)</p>${tick('alarmTime', 'Say what time it is')}${tick('alarmNews', 'Read the news')}
      <div class="sp-voice sp-add"><label for="spAlarmText">Say my own words</label><input type="text" id="spAlarmText" maxlength="200" placeholder="e.g. Time to get up"></div>
      <p class="small muted">It rings only while this app is open and the device is awake. For anything you can't miss, use your phone's own alarm too.</p>`;

  /* ----- 📻 radio and TV stations (Eric 2026-12-22): for the person's own town and each family town. A click opens the station's
     own page in a separate window, or the player iHeart gives for other pages (play). Radio: Radio Browser, a free public list anyone may use.
     TV: the iptv-org database (public domain): only its station names, towns and official websites are used.
     iHeart's terms don't let other apps copy its station list or link past its front page, so there is just a link to that page. ----- */
  const RADIO = ['all', 'de1', 'de2', 'fi1', 'at1'], NETS = 'ABC NBC CBS Fox PBS TheCW Univision Telemundo UniMas AztecaUS EstrellaTV'.split(' ');
  const webUrl = u => { u = String(u || '').trim(); if (u && !/^[a-z][a-z\d+.-]*:/i.test(u)) u = 'https://' + u; try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : ''; } catch (e) { return ''; } };
  const lookUp = q => 'https://www.google.com/search?q=' + encodeURIComponent(q);
  async function radio(q) { for (const h of RADIO) { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000), res = await fetch(`https://${h}.api.radio-browser.info/json/stations/search?hidebroken=true&order=clickcount&reverse=true&limit=200&${q}`, {signal: c.signal}); clearTimeout(t); if (res.ok) return await res.json(); } catch (e) { /* the next copy of the list */ } } throw new Error('radio'); }
  // The sound itself, for a station that is not on iHeart: only over https and as plain radio, which every browser can play.
  const okStream = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || '')) && !/ihrhls\.com|\.(m3u8?|pls|asx)([?#]|$)/i.test(u), streamOf = x => !x.hls && okStream(x.url_resolved || x.url) ? x.url_resolved || x.url : '';
  // News and talk stations first, then the most listened to. Each one once.
  function radioRows(l, town) { const seen = new Set(), talk = x => /news|talk|public radio|npr|information/i.test(x.tags + ' ' + x.name);
    return l.map(x => ({name: String(x.name || '').replace(/\s+/g, ' ').trim().slice(0, 70), url: webUrl(x.homepage), talk: talk(x), live: (/^https?:\/\/stream\.revma\.ihrhls\.com\/zc(\d+)/.exec(x.url_resolved || x.url || '') || [])[1], stream: streamOf(x)})).filter(x => { const k = x.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), u = x.url && 'u:' + x.url; if (!k || seen.has(k) || (u && seen.has(u))) return false; seen.add(k); if (u) seen.add(u); return true; })
      .map(x => Object.assign(x, x.url ? {} : {url: lookUp(x.name + ' radio ' + town + ' listen live'), find: true})).sort((a, b) => b.talk - a.talk).slice(0, 40); }
  async function radioNear(p) { let l = await radio(`geo_lat=${p.lat}&geo_long=${p.lon}&geo_distance=80000`), wide = ''; const area = (p.full || '').split(', ');
    if (l.length < 3 && p.cc) { const more = await radio(`countrycode=${p.cc.toUpperCase()}&tag=news` + (area.length > 2 ? '&state=' + encodeURIComponent(area[1]) : '')); l = l.concat(more); wide = area.length > 2 ? area[1] : p.country; } return {rows: radioRows(l, p.name), wide}; }
  function csv(t) { const out = []; let row = [], f = '', q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; } else if (ch === '"') q = true; else if (ch === ',') { row.push(f); f = ''; } else if (ch === '\n') { row.push(f.replace(/\r$/, '')); out.push(row); row = []; f = ''; } else f += ch; }
    if (f || row.length) { row.push(f); out.push(row); } const h = out.shift() || []; return out.map(x => Object.fromEntries(h.map((k, i) => [k, x[i] || '']))); }
  let tvBook = null;
  const tvLoad = () => tvBook || (tvBook = Promise.all(['cities', 'feeds', 'channels'].map(async f => { const res = await fetch(`https://raw.githubusercontent.com/iptv-org/database/master/data/${f}.csv`); if (!res.ok) throw new Error(String(res.status)); return csv(await res.text()); }))
    .then(([cities, feeds, ch]) => ({cities, feeds, ch: new Map(ch.filter(x => !x.closed && x.is_nsfw !== 'TRUE').map(x => [x.id, x]))})).catch(e => { tvBook = null; throw e; }));
  // The town's own stations (known town by town in the U.S. and a few other countries), or else the country's news channels.
  async function tvNear(p) { const b = await tvLoad(), cc = p.cc === 'gb' ? 'UK' : String(p.cc || '').toUpperCase(), state = p.us && Object.keys(STATE).find(k => STATE[k] === (p.full || '').split(', ')[1]), plain = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const town = b.cities.find(x => x.country === cc && plain(x.name) === plain(p.name) && (!state || x.subdivision === 'US-' + state)), at = town ? 'ct/' + town.code : '', rows = new Map();
    if (at) b.feeds.forEach(f => { const c = b.ch.get(f.channel); if (!c || !f.broadcast_area.split(';').includes(at)) return; const net = NETS.indexOf(f.channel.split('.')[0]), own = f.is_main === 'TRUE' && c.website && /general|news/.test(c.categories); if (net < 0 && !own) return;
      const sign = own ? c.name : f.name, had = rows.get(sign); if (had && had.n <= net) return; rows.set(sign, {name: own ? sign : `${sign} (${c.name})`, n: own ? 50 : net, url: own ? webUrl(c.website) : lookUp(`${sign} ${c.name} ${p.name} live news`), find: !own}); });
    if (rows.size) return {rows: [...rows.values()].filter(x => x.url).sort((x, y) => x.n - y.n).slice(0, 30), wide: ''};
    const seen = new Set(); return {wide: p.country || cc, rows: b.feeds.filter(f => f.is_main === 'TRUE' && f.broadcast_area.split(';').includes('c/' + cc)).map(f => b.ch.get(f.channel)).filter(c => c && c.country === cc && /news/.test(c.categories) && webUrl(c.website) && !seen.has(c.website) && seen.add(c.website)).map(c => ({name: c.name, url: webUrl(c.website)})).slice(0, 40)}; }
  const stKey = x => (x.town || '') + '|' + x.url, stTowns = c => [c.place && c.place.name ? {t: c.place.name, p: c.place, label: 'Mine, ' + c.place.name} : null, ...(c.towns || []).filter(t => t.place).map(t => ({t: t.place.name, p: t.place, label: who(t)}))].filter(Boolean);
  // Opened from a click only, so the browser allows it. Reading out loud stops, so the two don't talk over each other.
  function stOpen(url) { url = webUrl(url); if (!url) return; stop(); window.open(url, '_blank', 'noopener,popup,width=980,height=760'); }
  function stKeep(x, on) { const l = (get().stations || []).filter(y => stKey(y) !== stKey(x)); if (on) l.push(Object.assign({name: x.name, url: x.url, town: x.town || ''}, x.live ? {live: x.live} : x.stream ? {stream: x.stream} : {})); save({stations: l}); draw(); }
  const stBtn = (x, f = (!x.live && !x.stream && found.get(host(x.url))) || x) => `<button type="button" class="sp-st" ${f.live ? `data-live="${esc2(f.live)}" data-livename="${esc2(x.name)}" title="Opens its player at the bottom of the screen"` : f.stream ? `data-stream="${esc2(f.stream)}" data-livename="${esc2(x.name)}" data-page="${esc2(x.url)}" title="Plays at the bottom of the screen"` : `data-stopen="${esc2(x.url)}" title="Opens in its own window"`}>▶ ${esc2(x.name)}${x.find ? ' <span class="small">(finds its page)</span>' : ''}</button>`;
  const stMine = (c, x) => (c.stations || []).map((s, i) => [s, i]).filter(([s]) => x === undefined || (s.town || '') === x);
  // The kept ones, under their towns: on the card (with ✕) and in the menu on the Today page.
  function stKept(c, bare) { const names = [...new Set((c.stations || []).map(s => s.town || ''))].sort(); return names.map(n => `<p class="small sp-group"><b>${esc2(n || 'Anywhere')}</b></p><div class="sp-topics">` + stMine(c, n).map(([s, i]) => `<span class="sp-own">${stBtn(s)}${bare ? '' : `<button type="button" data-stx="${i}" aria-label="Remove ${esc2(s.name)}" title="Remove ${esc2(s.name)}">✕</button>`}</span>`).join('') + '</div>').join(''); }
  // Every station of this person that can be played live: the ready ones, the added news sources and the kept stations (listen.js).
  function stationList() { const c = get();
    return [...srcAll(c).filter(x => x[2] || x[3] || x[4]).map(([site, name, live, page, stream]) => ({name, host: site, live, stream, url: page})), ...(c.stations || []).filter(x => x && x.name && (x.live || x.stream || x.url)).map(x => Object.assign({}, x, {host: host(x.url)}))]; }
  /* Plays one of them without a click (asked for by voice). One without a known player is looked up first; else its own page opens. Browsers
     may block a window that nobody clicked for: then the same page is one touch away. */
  async function playStation(s) { let f = s; if (!f.live && !f.stream) { await Promise.race([seek({stations: [s]}), new Promise(r => setTimeout(r, 8000))]); f = Object.assign({}, s, found.get(host(s.url))); }
    if (f.live) return play(f.live, s.name, true); if (f.stream) return playStream(f.stream, s.name, s.url); const u = webUrl(s.url); if (!u) return; stop();
    let w = null; try { w = window.open(u, '_blank', 'popup,width=980,height=760'); if (w) w.opener = null; } catch (e) { /* blocked */ }
    if (!w) playBox(s.name, `<p><a href="${esc2(u)}" target="_blank" rel="noopener noreferrer"><b>▶ Open its page to listen</b></a></p>`); }
  const radioOn = () => !!$s('spPlay');
  const stHtml = () => `<h3>📻 Radio and TV stations</h3>
      <p class="small muted">Click a station and it opens in its own window, or its player opens at the bottom of the screen. Press ➕ to keep one: it is then also under 📰 News topics on the Today page.</p>
      ${tick('ear', '<b>🎤 Play by voice:</b> say “play” and the name of one of your stations')}
      <p class="small" data-ear role="status"></p>
      <p class="small muted">It listens only while this app is open on the screen, and stops while a station plays. Your browser may send what the microphone hears to its maker (Google, Apple or Microsoft) to work out the words; this app keeps none of it. Some phones beep when listening starts, and an app like this can't turn that off.</p>
      <p class="small muted">The radio can change its volume by itself at the times you pick: see <b>📻 Radio volume times</b>, listed right after Speech and alerts.</p>
      <div id="spStKept"></div><div id="spStTowns"></div>
      <div class="sp-voice sp-add"><label for="spStFind"><b>🔎 Find radio by name</b></label><input type="text" id="spStFind" maxlength="80" placeholder="e.g. its call letters"><button type="button" id="spStFindGo">Find</button></div><div id="spStFound" role="status"></div>
      <div class="sp-voice sp-add"><label for="spStName"><b>➕ Add a station</b></label><input type="text" id="spStName" maxlength="80" placeholder="Its name"><input type="text" id="spStUrl" maxlength="500" inputmode="url" aria-label="Its web address" placeholder="Its web address, e.g. www.station.com"><select id="spStTown" aria-label="For which town"></select><button type="button" id="spStAdd">Add</button></div>
      <p class="small" id="spStMsg" role="status"></p>
      <p class="small muted">Some stations play only inside their own country. If one won't play, that is usually why. The lists are free public ones (<a href="https://www.radio-browser.info/" target="_blank" rel="noopener noreferrer">Radio Browser</a> for radio, <a href="https://github.com/iptv-org/database" target="_blank" rel="noopener noreferrer">iptv-org</a> for TV), so a station can be missing: add it yourself. For more radio, open <a href="https://www.iheart.com/" target="_blank" rel="noopener noreferrer">iHeart</a>.</p>`;
  const stFound = new Map();
  function stDraw(c) { const k = $s('spStKept'), w = $s('spStTowns'), sel = $s('spStTown'); if (!k) return; const h = stKept(c), l = stTowns(c); if (k.dataset.h !== h) { k.innerHTML = h; k.dataset.h = h; }
    const t = l.length ? l.map((x, i) => `<details class="sp-when" data-sttown="${i}"><summary>📻 <b>${esc2(x.label)}</b></summary><div></div></details>`).join('') : '<p class="small">Save your town above, and family towns if you like: each one then gets its list of stations here.</p>';
    if (w.dataset.h !== t) { w.innerHTML = t; w.dataset.h = t; } w.querySelectorAll('details[open]').forEach(d => stShow(d, l[+d.dataset.sttown]));
    const o = l.map(x => `<option value="${esc2(x.t)}">${esc2(x.t)}</option>`).join('') + '<option value="">Any town</option>'; if (sel.dataset.h !== o) { sel.innerHTML = o; sel.dataset.h = o; } }
  function stShow(d, x) { if (!x) return; const id = x.p.lat + ',' + x.p.lon, el = d.querySelector('div'); let f = stFound.get(id);
    if (!f) { f = {}; stFound.set(id, f); [['radio', radioNear], ['tv', tvNear]].forEach(([k, fn]) => fn(x.p).then(v => { f[k] = v; }, () => { f[k] = {fail: true}; stFound.delete(id); }).then(() => { if (d.isConnected && d.open) stFill(el, f, x); })); } stFill(el, f, x); }
  function stFill(el, f, x) { const have = new Set((get().stations || []).map(stKey)); const part = (k, title) => { const v = f[k]; return `<p class="small sp-group"><b>${title}</b></p>` + (!v ? '<p class="small">Looking for stations…</p>' : v.fail ? "<p class=\"small\">Couldn't get this list right now. Close this town and open it again to try once more.</p>" : !v.rows.length ? '<p class="small">None found. Add yours below.</p>'
      : (v.wide ? `<p class="small muted">${k === 'tv' ? 'No list for this town, so these are news channels from ' : 'Few stations list this town, so these include news stations from '}${esc2(v.wide)}.</p>` : '') + '<div class="sp-topics">' + v.rows.map((s, i) => `<span class="sp-own">${stBtn(s)}${have.has(stKey({town: x.t, url: s.url})) ? '<span class="small">✓ kept</span>' : `<button type="button" data-stkeep="${k}:${i}" aria-label="Keep ${esc2(s.name)}" title="Keep ${esc2(s.name)}">➕</button>`}</span>`).join('') + '</div>'); };
    const h = part('radio', '📻 Radio') + part('tv', '📺 TV'); el._st = {f, x}; if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; } }
  // Some stations are listed without their place, so the town's list misses them: they are found by name.
  async function stFind() { const i = $s('spStFind'), el = $s('spStFound'), t = i.value.trim(); if (!t) return i.focus(); el.innerHTML = '<p class="small">Looking for it…</p>';
    let rows; try { rows = radioRows(await radio('name=' + encodeURIComponent(t)), '').slice(0, 20); } catch (e) { el.innerHTML = "<p class=\"small\">Couldn't look it up right now. Try again in a moment.</p>"; return; }
    el._st = rows; el.innerHTML = !rows.length ? '<p class="small">No station by that name. You can add it below with its web address.</p>' : '<p class="small">Press ➕ to keep one under the town picked below.</p><div class="sp-topics">' + rows.map((x, k) => `<span class="sp-own">${stBtn(x)}<button type="button" data-stkeepf="${k}" aria-label="Keep ${esc2(x.name)}" title="Keep ${esc2(x.name)}">➕</button></span>`).join('') + '</div>'; }
  function stAdd() { const n = $s('spStName'), u = $s('spStUrl'), m = $s('spStMsg'), url = webUrl(u.value), name = n.value.trim(); if (!name) { m.textContent = 'Type its name first.'; return n.focus(); } if (!url) { m.textContent = "Type its web address, like www.station.com."; return u.focus(); }
    stKeep({name, url, town: $s('spStTown').value}, true); n.value = u.value = ''; m.textContent = '✓ Added ' + name + '.'; }
  document.addEventListener('click', e => { const q = x => e.target.closest && e.target.closest(x), o = q('[data-stopen]'), k = q('[data-stkeep]'), x = q('[data-stx]'); if (o) return stOpen(o.dataset.stopen);
    if (k) { const st = k.closest('details').querySelector('div')._st, [kind, i] = k.dataset.stkeep.split(':'), s = st.f[kind].rows[+i]; stKeep({name: s.name, url: s.url, live: s.live, stream: s.stream, town: st.x.t}, true); const m = $s('spStMsg'); if (m) m.textContent = '✓ Kept ' + s.name + '.'; }
    const kf = q('[data-stkeepf]'); if (kf) { const s = $s('spStFound')._st[+kf.dataset.stkeepf]; stKeep({name: s.name, url: s.url, live: s.live, stream: s.stream, town: $s('spStTown').value}, true); $s('spStMsg').textContent = '✓ Kept ' + s.name + '.'; }
    if (x) save({stations: (get().stations || []).filter((y, i) => i !== +x.dataset.stx)}), draw();
    if (q('[data-stgo]')) { menuClose(); const b = $s('spOpen'); if (b) b.click(); setTimeout(() => { const h = $s('spStKept'); if (h) { const t = h.previousElementSibling.previousElementSibling; t.style.scrollMarginTop = (box.style.scrollMarginTop || '120px'); t.scrollIntoView({block: 'start'}); } }, 900); } });

  /* ----- the Today page: one short line, and 📰 News topics, a drop-down over the page whose groups open to the side
     (inside the menu on a phone). The same choices as in the card. Keyboard: Tab, Enter, arrows, Esc (Eric 2026-12-22). ----- */
  const GROUPS = [['News', ['top', 'us', 'world', 'politics', 'weathernews']], ['Money', ['currency', 'business', 'money']], ['Science and tech', ['ai', 'tech', 'science']], ['Health', ['health', 'diabetes']], ['Life and fun', ['sports', 'ent', 'food', 'travel', 'education']]];
  let menu = null, opener = null;
  const topicRow = id => `<label class="${C.row} sp-tick"><input type="checkbox" data-news="${id}"> ${TOPICS.find(t => t[0] === id)[1]}</label>`;
  function topicSet(id, on) { const l = (get().newsTopics || []).filter(x => x !== id); if (on) l.push(id); save({newsTopics: l}); draw(); }
  function today(el) { if (!el || el.dataset.sp) return; el.dataset.sp = '1'; el.classList.add('sp-today');
    el.innerHTML = '<button type="button" data-newsnow>▶ Read the news now</button><button type="button" data-newsstop>⏹ Stop</button><button type="button" data-newspause disabled>⏸ Pause</button><button type="button" data-newsrepeat>🔁 Repeat that</button><button type="button" data-newsmenu aria-expanded="false">📰 News topics ▾</button><span class="small" data-newsmsg role="status"></span>'; }
  function menuClose(back) { if (!menu) return; menu.remove(); menu = null; opener.setAttribute('aria-expanded', 'false'); if (back) opener.focus(); }
  function groupOpen(g, on) { menu.querySelectorAll('[data-grp]').forEach(b => { const me = b === g && on, f = b.nextElementSibling; b.setAttribute('aria-expanded', String(me)); f.hidden = !me; f.classList.remove('sp-left'); f.style.top = '';
      if (me && getComputedStyle(f).position === 'absolute') { if (f.getBoundingClientRect().right > document.documentElement.clientWidth - 4) f.classList.add('sp-left'); const low = f.getBoundingClientRect().bottom - innerHeight + 8; if (low > 0) f.style.top = -low + 'px'; } }); }
  function menuOpen(b) { menuClose(); opener = b; b.setAttribute('aria-expanded', 'true'); menu = document.createElement('div'); menu.className = 'sp-menu'; menu.id = 'spMenu'; menu.setAttribute('role', 'group'); menu.setAttribute('aria-label', 'News topics');
    menu.innerHTML = [...GROUPS.map(([t, ids]) => [t, ids.map(topicRow).join('')]), ['My own subjects', '<div data-ownlist="news"></div><label class="small" for="spMenuOwn"><b>➕ Add my own subject</b></label><div class="sp-voice sp-add"><input type="text" id="spMenuOwn" maxlength="200" placeholder="e.g. Dodgers"><button type="button" data-ownadd="spMenuOwn">Add</button></div>'], ['News sources', '<div data-srclist></div>'], ['📻 Radio and TV', '<div data-stmenu></div><button type="button" data-stgo>🔎 Find or add stations</button>']]
      .map(([t, h], i) => `<div class="sp-grp"><button type="button" data-grp="${i}" aria-expanded="false" aria-controls="spFly${i}"><span>${t}</span> <span class="small" data-grpn></span> <span aria-hidden="true">▸</span></button><div class="sp-fly" id="spFly${i}" role="group" aria-label="${t}" hidden>${h}</div></div>`).join('') + '<button type="button" data-menudone>✓ Done</button>';
    document.body.appendChild(menu); const r = b.getBoundingClientRect(), w = menu.offsetWidth; menu.style.left = Math.max(8, Math.min(r.left, document.documentElement.clientWidth - w - 8)) + scrollX + 'px'; menu.style.top = r.bottom + 4 + scrollY + 'px'; draw(); menu.querySelector('[data-grp]').focus(); }
  document.addEventListener('click', e => { const t = e.target.closest ? e.target : null; if (!t) return; const q = x => t.closest(x);
    if (q('[data-newsnow]')) return void newsNow(); if (q('[data-newsrepeat]')) return void repeat(); if (q('[data-newspause]')) return void pause(); if (q('[data-newsstop]')) { stop(true); return void document.querySelectorAll('[data-newsmsg]').forEach(m => { m.textContent = ''; }); }
    const m = q('[data-newsmenu]'); if (m) return void (menu && opener === m ? menuClose(true) : menuOpen(m)); if (!menu) return;
    const g = q('[data-grp]'); if (g) return groupOpen(g, g.getAttribute('aria-expanded') !== 'true'); if (q('[data-menudone]')) return menuClose(true); if (t.isConnected && !menu.contains(t)) menuClose(); });
  document.addEventListener('focusin', e => { if (menu && !menu.contains(e.target) && e.target !== opener) menuClose(); });
  document.addEventListener('keydown', e => { if (!menu || !(menu.contains(e.target) || e.target === opener)) return; const f = e.target.closest('.sp-fly'), g = e.target.closest('[data-grp]'), typing = e.target.type === 'text', go = l => { const i = l.indexOf(e.target), n = l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length]; if (n) n.focus(); };
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (f) { const b = f.previousElementSibling; b.focus(); groupOpen(b, false); } else menuClose(true); }
    else if (g && e.key === 'ArrowRight') { e.preventDefault(); groupOpen(g, true); const i = g.nextElementSibling.querySelector('input'); if (i) i.focus(); }
    else if (f && !typing && e.key === 'ArrowLeft') { e.preventDefault(); const b = f.previousElementSibling; b.focus(); groupOpen(b, false); }
    else if (!typing && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); go([...(f ? f.querySelectorAll('input,button') : menu.querySelectorAll('[data-grp],[data-menudone]'))]); } }, true);
  document.addEventListener('change', e => { const b = e.target; if (b.dataset && b.dataset.news) topicSet(b.dataset.news, b.checked); if (b.dataset && b.dataset.own) { ownSet(b.dataset.own, b.value, b.checked); chime(b.checked); } });
  document.addEventListener('click', e => { const q = x => e.target.closest && e.target.closest(x), x = q('[data-ownx]'), a = q('[data-ownadd]'); if (x) ownSet(x.dataset.ownx, x.value, false, true); if (a) ownAdd('news', $s(a.dataset.ownadd)); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'spMenuOwn') { e.preventDefault(); ownAdd('news', e.target); } });

  // ----- the card -----
  const tick = (k, t) => `<label class="${C.row} sp-tick"><input type="checkbox" data-sp="${k}" id="sp${k[0].toUpperCase() + k.slice(1)}"> ${t}</label>`;
  const group = (title, list) => list.length ? `<p class="small sp-group"><b>${title}</b></p>` + list.map(x => tick(...x)).join('') : '';
  function html() { const skip = C.skip || [], keep = l => l.filter(x => !skip.includes(x[0]));
    return `<p class="small muted">${C.apps === 'both' ? 'Everything here starts off. Turn on only what you want. <b>Your Study Buddy and your Health Monitor share these choices</b> on this device: change one here and it changes there too, and nothing is read twice.' : 'Everything here starts off. Turn on only what you want. Saved on this device only.'}</p>
      <h3>🗣 Pick a voice</h3>
      <div class="sp-voice"><label for="spVoice"><b>Voice</b></label><select id="spVoice"></select><button type="button" id="spTest">▶ Try this voice</button></div>
      <div class="sp-voice"><button type="button" id="spNewsNow" data-newsnow>▶ Read the news now</button><button type="button" id="spNewsStop" data-newsstop>⏹ Stop</button><button type="button" data-newspause disabled>⏸ Pause</button><button type="button" data-newsrepeat>🔁 Repeat that</button><span class="small" id="spNewsMsg" data-newsmsg role="status"></span></div>
      <p class="small muted">Pick a voice from the list and you hear it right away. The ones at the top of the list sound the most like a person.</p>
      <div class="sp-voice"><label for="spRate">Speed</label><input type="range" id="spRate" min="0.6" max="1.4" step="0.05"></div>
      <div class="sp-voice"><label for="spPitch">Pitch</label><input type="range" id="spPitch" min="0.6" max="1.4" step="0.05"></div>
      <h3>🔔 Turn on what you want</h3>
      <p class="small muted">First pick how you want to get them. Tick one, or both.</p>
      <div class="sp-main"><div>${tick('on', '<b>🔊 Read things out loud</b>')}<p class="small muted">The main on and off switch for the voice. Off means nothing is read to you by itself.</p></div>
        <div>${tick('pop', '<b>💬 Show me a message</b>')}<p class="small muted">The main on and off switch for written messages on the screen. They stay until you close them.</p></div></div>
      <p class="small muted">Then tick what you want to know about.</p>
      ${group('Every day', keep(DAILY))}${whenHtml('daily', 'When to give me these')}${group('To-dos and study', keep(STUDY))}${group('Health', keep(HEALTH))}${C.healthNote ? `<p class="small muted">${C.healthNote}</p>` : ''}
      ${[...new Set(EXTRA.map(x => x.group))].map(g => `<p class="small sp-group"><b>${g}</b></p>` + EXTRA.filter(x => x.group === g).map(x => tick(x.k, x.label) + (x.times ? whenHtml(x.k, x.title) : '')).join('')).join('')}
      <p class="small sp-group"><b>Weather</b></p>${tick('weather', 'The weather in my town, once a day, with the first daily update or news')}${tick('wxt', 'The weather by itself, at the times I pick: my town first, then family and friends with Weather ticked')}${whenHtml('wxt', 'When to tell me the weather')}
      <p class="small">What the weather tells me, for my town and for family and friends:</p><div class="sp-main" id="spWx">${Forecast.ITEMS.map(([k, n]) => `<label class="${C.row} sp-tick"><input type="checkbox" data-wxi="${k}"> ${n}</label>`).join('')}</div>
      <p><button type="button" id="spWxHear">▶ Hear my weather now</button></p><p class="msg small" id="spWxMsg" role="status"></p>
      ${tick('mild', 'Milder weather notices too, like a wind advisory, in my news updates')}${tick('warnNow', 'Tell me right away about a severe weather warning or an earthquake near my town')}<div class="small" id="spWarnOff" role="alert"></div>
      <p class="small sp-group"><b>Quiet hours</b></p>${tick('quiet', 'Nothing speaks by itself during these hours')}
      <div class="sp-voice sp-hush"><label for="spQuietFrom">From</label><input type="time" id="spQuietFrom"><label for="spQuietTo">to</label><input type="time" id="spQuietTo"></div>
      <p class="small muted">Your own alarm clock still rings, a low or high blood sugar is still said, and written messages still show.</p>
      <p class="small sp-group"><b>Extras</b></p>${tick('chime', 'Play a short sound when a switch here is turned on or off')}
      <p class="msg small" id="spMsg" role="status"></p>
      <h3>📰 Daily news</h3>
      ${tick('news', 'Give me the news headlines by itself')}<p class="msg small" id="spNewsOnMsg" role="status"></p>
      <p class="small sp-group"><b>📍 Mine and family and friends' towns</b></p><p class="small sp-group"><b>Mine</b> (where I live)</p><p class="small muted">Start typing and pick your town from the list that comes up. You can also type it yourself, like Fresno, CA, with or without a period, or your zip code. Every news update then starts with severe weather warnings, earthquakes reported nearby in the last day, and the two top local stories.</p>
      <div class="sp-voice sp-add"><label for="spTown">Town or zip code</label><input type="text" id="spTown" maxlength="80" placeholder="Type a town and state, or a zip code"><button type="button" id="spTownSet">Save town</button><button type="button" id="spTownGps">📍 Use my location</button></div>
      <div class="sp-voice sp-add" id="spZipRow" hidden><label for="spZip" id="spZipOf">Zip code</label><select id="spZip"></select></div>
      <p class="small" id="spTownMsg" role="status"></p>
      <div class="sp-voice"><label for="spNewsFrom">Headlines from</label><select id="spNewsFrom"><option value="town">The country I live in, in its language</option><option value="us">The U.S., in English</option></select></div>
      <details class="sp-when" id="spFamily" open><summary>👪 <b>Family and friends</b> (where they live). Now: <span id="spFamSum"></span></summary>
        <p class="small muted">Add a town for each person, as many as you like, anywhere in the world. ▶ Hear it now reads a town just this once. You hear only what you tick here, and your own town always comes first. Warnings are severe weather and earthquakes: with this app open, it looks every 5 minutes (15 outside the U.S.).</p><div id="spFamList" data-noexplain></div>
        <p class="small sp-group"><b>➕ Add a person</b></p><div class="sp-voice sp-add"><label for="spFamName">Name (if you like)</label><input type="text" id="spFamName" maxlength="40" placeholder="e.g. My sister Ana"></div>
        <div class="sp-voice sp-add" id="spFamPickRow" hidden><label for="spFamPick">Their town</label><select id="spFamPick"></select></div>
        <div class="sp-voice sp-add"><label for="spFamTown" id="spFamTownOf">Their town or zip code</label><input type="text" id="spFamTown" maxlength="80" placeholder="Type a town and state, or a zip code"></div><div class="sp-fam-t"><span>What I want to hear about it:</span>${[['spFamWarn', 'Warnings, right away'], ['spFamWx', 'Weather, in my updates'], ['spFamNews', 'Local news, in my updates']].map(([i, n]) => `<label class="${C.row} sp-tick"><input type="checkbox" id="${i}" checked> ${n}</label>`).join('')}</div><button type="button" id="spFamAdd">➕ Add</button><p class="small" id="spFamMsg" role="status"></p></details>
      <p class="small muted">Only the towns are sent, to look things up, never the names you type: to <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> for the weather, Google News for local stories, and the U.S. Geological Survey for earthquakes. Warnings come from the U.S. National Weather Service, and for other countries from <a href="https://www.alert-hub.org/" target="_blank" rel="noopener noreferrer">Alert-Hub.org</a>, a free hub of official warnings. Not every country sends its warnings there; the app says so when yours does not. Your device's location is used only if you press 📍, and your device asks you first; it is rounded to a few miles before it is sent to look up the nearest town.</p>
      <p class="small muted">Earthquakes are reports after the shaking, not early warnings. This does not replace your phone's emergency alerts, because the app has to be open.</p>
      ${whenHtml('news', 'When to give me the news')}
      <p class="small muted">Each time brings new headlines, not the ones you already had that day.</p>
      <p class="small sp-group"><b>Subjects</b></p>
      <p class="small muted">Tick as many subjects as you like for a mix. Add your own too.</p>
      <div id="spNewsTopics" class="sp-topics">${TOPICS.map(([id, label]) => `<label class="${C.row} sp-tick"><input type="checkbox" data-news="${id}"> ${label}</label>`).join('')}</div>
      <div data-ownlist="news" class="sp-topics"></div>
      <div class="sp-voice sp-add"><label for="spNewsOwn"><b>➕ Add my own subject</b></label><input type="text" id="spNewsOwn" maxlength="200" placeholder="e.g. Dodgers, Ceylon cinnamon"><button type="button" id="spNewsAdd">Add</button></div>
      <p class="small sp-group"><b>News sources</b></p>
      <p class="small muted">Pick your own station or paper: add it by its web address, and tick it to hear its own newest headlines with your news. A radio station also gets ▶ Play live when its live page is known.</p>
      <div data-srclist class="sp-topics"></div>
      <div class="sp-voice sp-add"><label for="spSrcUrl"><b>➕ Add a news source</b></label><input type="text" id="spSrcName" maxlength="60" aria-label="Its name" placeholder="Its name"><input type="text" id="spSrcUrl" maxlength="200" inputmode="url" placeholder="Its web address, e.g. www.paper.com"><button type="button" id="spSrcAdd">Add</button></div>
      <p class="small" id="spSrcMsg" role="status"></p>
      <div class="sp-many" role="radiogroup" aria-labelledby="spNewsHow"><p class="small sp-group" id="spNewsHow"><b>How many headlines</b></p>
        <label class="${C.row} sp-tick"><input type="radio" name="spNewsHow" id="spNewsEach"> One from each subject and news source I ticked</label>
        <div class="sp-voice"><label class="${C.row} sp-tick"><input type="radio" name="spNewsHow" id="spNewsSome"> This many in all:</label><input type="number" id="spNewsN" min="1" step="1" inputmode="numeric" aria-label="How many headlines in all"></div>
        <label class="${C.row} sp-tick"><input type="radio" name="spNewsHow" id="spNewsAll"> Every headline there is (this can take many minutes)</label>
        <p class="small muted">Warnings, weather and local stories are read as well, before these.</p></div>
      <p class="small muted">Headlines come from Google News's free public feeds. Only your subjects are sent, to look them up.</p>
      ${stHtml()}
      ${alarmHtml()}
      <h3>💬 Messages from other apps</h3>
      <p class="small muted">Tick the ones you want read out. An app in the browser can't open other apps' messages itself, so ticking one shows the short steps to have this device read them.</p>
      <div id="spApps" class="sp-topics">${OTHER.map(([id, label]) => `<label class="${C.row} sp-tick"><input type="checkbox" data-spapp="${id}"> ${label}</label>`).join('')}</div>
      <div data-ownlist="apps" class="sp-topics"></div>
      <div class="sp-voice sp-add"><label for="spAppsOwn"><b>➕ Add another app</b></label><input type="text" id="spAppsOwn" maxlength="200" placeholder="e.g. Discord"><button type="button" id="spAppsAdd">Add</button></div>
      <div class="notice small hidden" id="spHow" hidden></div>
      ${C.bar === false ? '' : `<div class="sp-save"><button type="button" id="spSaveAll">💾 Save settings</button><span class="small"><b>Auto saves:</b> every change is saved by itself.</span><button type="button" id="spClose">Close</button><button type="button" id="spUndo" disabled>↶ Undo my changes (nothing yet)</button><span class="small" id="spSaveMsg" role="status"></span></div>`}`; }
  /* 💾 The same line as in the Health Monitor's Settings (Eric 2026-12-22). Every tick is saved at once; the button checks that it really was. */
  async function saveAll() { const m = $s('spSaveMsg'); m.textContent = 'Saving…'; if (pending) await push(); let ok = true; try { const k = C.key + '_try'; localStorage.setItem(k, '1'); localStorage.removeItem(k); } catch (e) { ok = false; } m.textContent = !ok ? 'Not saved: this browser has no room left for the app.' : pending ? "Kept on this page. It saves by itself as soon as the app answers again." : '✓ Saved'; }
  function undoAll() { const back = olds; olds = {}; if (Object.keys(back).length) save(back); olds = {}; draw(); undoDraw(); $s('spSaveMsg').textContent = '✓ Your changes are undone.'; }
  function undoDraw() { const b = $s('spUndo'); if (!b) return; const c = get(), some = Object.keys(olds).some(k => JSON.stringify(olds[k]) !== JSON.stringify(c[k] === undefined ? null : c[k])); b.disabled = !some; b.textContent = '↶ Undo my changes' + (some ? '' : ' (nothing yet)'); }
  function show() { if (box) setTimeout(() => { const top = [...document.querySelectorAll('header,nav')].filter(x => /sticky|fixed/.test(getComputedStyle(x).position)).reduce((m, x) => { const r = x.getBoundingClientRect(); return (parseFloat(getComputedStyle(x).top) || 0) <= 5 && r.width > innerWidth / 2 && r.height < innerHeight / 2 ? Math.max(m, r.height) : m; }, 0); box.style.scrollMarginTop = top + 8 + 'px'; box.scrollIntoView({block: 'start'}); }, 80); }   // after 🔊 at the top: straight to the card
  function fillVoices() { const sel = $s('spVoice'); if (!sel) return; const c = get(), vs = goodVoices(), me = (navigator.language || 'en').slice(0, 2).toLowerCase();
    const mine = v => String(v.lang || '').toLowerCase().startsWith(me), saved = DRY.test(c.voice) ? 'male' : c.voice || '', short = ['female', 'male'];   // Eric 2026-12-22: "Let's just choose between male and female"
    const opt = v => `<option value="${esc2(v.voiceURI)}">${esc2(v.name)} (${esc2(v.lang)})${voiceTag(v.name)}</option>`, grp = (t, l) => l.length ? `<optgroup label="${t}">${l.map(opt).join('')}</optgroup>` : '';
    const h = `<option value="female">A female voice</option><option value="male">A male voice</option><option value="">The device's normal voice</option>` + grp('Sound the most like a person', vs.filter(v => mine(v) && human(v))) + grp('More voices', vs.filter(v => mine(v) && !human(v))) + grp('Other languages', vs.filter(v => !mine(v)))
      + (saved && !short.includes(saved) && !vs.some(v => v.voiceURI === saved) ? `<option value="${esc2(saved)}">${esc2(saved.split(':').pop())} (not in this browser)</option>` : '');
    if (sel.dataset.h !== h) { sel.innerHTML = h; sel.dataset.h = h; } sel.value = saved; }
  function how() { const b = $s('spHow'), c = get(), a = c.apps || {}, on = OTHER.filter(([id]) => a[id]).map(x => x[1]).concat(mineApps(c).filter(x => a['own:' + x])), ua = navigator.userAgent; b.hidden = !on.length; b.classList.toggle('hidden', !on.length); if (!on.length) return;
    b.innerHTML = '<b>To hear ' + esc2(on.join(', ')) + ':</b> ' + esc2(C.how || (/iPhone|iPad/.test(ua) ? 'On this iPhone or iPad: Settings › Notifications › Announce Notifications › turn it on, then pick each app (it reads them through AirPods or CarPlay).'
      : /Android/.test(ua) ? "On this Android phone: Settings › Accessibility › TalkBack (reads everything), or install Google's Voice Access. Samsung: Settings › Accessibility › Hearing enhancements › Speak notifications if your phone has it."
      : /Mac/.test(ua) ? 'On this Mac: System Settings › Accessibility › Spoken Content › turn on "Speak announcements".'
      : 'On this Windows computer: press Windows + Control + Enter to start Narrator; it reads notifications as they pop up. To start it with Windows: Settings › Accessibility › Narrator.')); }
  // Shows the saved choices; called again when the other app or window changes one. Never touches a box being typed in.
  const known = c => [c.place, ...(c.towns || []).map(t => t.place)].filter((p, i, l) => p && p.name && l.findIndex(q => q && townText(q) === townText(p)) === i);
  // Each person as a plain sentence, and ✏️ Edit for when they move (Eric 2026-12-22).
  const livesIn = t => { const p = t.place, at = (p.us && p.full ? p.full.replace(/, United States$/, '') : p.full || p.name) + (p.zip ? ' ' + p.zip : ''); return t.label ? `${t.label} ${/\s(and|&)\s/i.test(t.label) ? 'live' : 'lives'} in ${at}` : at; };
  // Their phone, address and notes (Eric 2026-12-22): kept with the choices on this device, never looked up and never sent.
  const famMore = t => { const tel = String(t.phone || '').replace(/[^\d+*#,;]/g, ''); return (t.phone ? `<p class="small sp-fam-m">📞 ${tel ? `<a href="tel:${esc2(tel)}">${esc2(t.phone)}</a>` : esc2(t.phone)}</p>` : '') + (t.addr ? `<p class="small sp-fam-m">🏠 ${esc2(t.addr)}</p>` : '') + (t.notes ? `<details class="sp-fam-n"><summary>📝 Notes about ${esc2(t.label || t.place.name)}</summary><p class="small sp-fam-m">${esc2(t.notes)}</p></details>` : ''); };
  const famTyped = () => { const f = document.querySelector('#spFamList .sp-fam-f'); return !!f && [...f.querySelectorAll('input,textarea')].some(x => x.value !== x.defaultValue); };
  const famKey = t => JSON.stringify([t.label, t.place.full, t.place.zip, t.place.lat, t.place.lon]); let famEdit = '', famDrop = '';
  const famForm = (t, i) => `<div class="sp-fam-f"><div class="sp-voice sp-add"><label for="spEdName">Name</label><input type="text" id="spEdName" maxlength="40" value="${esc2(t.label || '')}"></div><div class="sp-voice sp-add"><label for="spEdTown">Town or zip code</label><input type="text" id="spEdTown" maxlength="80" value="${esc2(townText(t.place))}"></div><div class="sp-voice sp-add"><label for="spEdPhone">Phone</label><input type="text" inputmode="tel" id="spEdPhone" maxlength="60" autocomplete="off" value="${esc2(t.phone || '')}"></div><div class="sp-voice sp-add"><label for="spEdAddr">Address</label><input type="text" id="spEdAddr" maxlength="200" autocomplete="off" value="${esc2(t.addr || '')}"></div>
    <label for="spEdNotes">📝 Notes about this person</label><textarea id="spEdNotes" rows="6" maxlength="5000">\n${esc2(t.notes || '')}</textarea><p class="small muted">The phone, address and notes stay on this device. They are never sent anywhere.</p><div class="sp-voice"><button type="button" data-fams="${i}">Save</button><button type="button" data-famc>Cancel</button></div><p class="small" id="spEdMsg" role="status"></p></div>`;
  function famSave() { const key = famEdit, at = l => l.findIndex(t => famKey(t) === key), old = (get().towns || [])[at(get().towns || [])], label = $s('spEdName').value.trim(), t = $s('spEdTown').value.trim(), m = $s('spEdMsg'), more = {phone: $s('spEdPhone').value.trim(), addr: $s('spEdAddr').value.trim(), notes: $s('spEdNotes').value.trim()}; if (!old) { famEdit = ''; return draw(); }
    if (!t) { m.textContent = 'Type their town or zip code first.'; return; }
    // Looked up again in the list when the answer is back: the other app may have changed it meanwhile.
    const done = p => { const l = (get().towns || []).slice(), i = at(l); if (i < 0) { $s('spFamMsg').textContent = 'That person is no longer in the list, so nothing was changed.'; } else { l[i] = Object.assign({}, l[i], more, {label, place: p}); save({towns: l}); $s('spFamMsg').textContent = '✓ Saved: ' + livesIn(l[i]) + '.'; } if (famEdit === key) famEdit = ''; draw(); const b = i >= 0 && document.querySelector(`[data-fame="${i}"]`); if (b) b.focus(); };
    if (t === townText(old.place)) return done(old.place); const have = known(get()).find(p => townText(p).toLowerCase() === t.toLowerCase()); return have ? done(have) : pickTown(t, m, done); }
  function famDraw(c) { const l = c.towns || []; $s('spFamSum').textContent = l.length ? l.map(t => (t.label ? t.label + ', ' : '') + t.place.name).join(' · ') : 'none yet';
    const h = l.map((t, i) => `<div class="sp-fam"><span class="sp-own"><button type="button" data-fame="${i}" aria-label="Edit ${esc2(t.label || t.place.name)}">✏️ Edit</button><b>${esc2(livesIn(t))}</b><button type="button" data-famx="${i}" aria-label="Remove ${esc2(t.place.name)}" title="Remove ${esc2(t.place.name)}">✕</button></span>${famMore(t)}<span class="sp-fam-t"><button type="button" data-famn="${i}" aria-label="Hear the news for ${esc2(t.label || t.place.name)} now">▶ Hear it now</button>${[['warn', 'Warnings, right away'], ['wx', 'Weather, in my updates'], ['news', 'Local news, in my updates']].map(([k, n]) => `<label class="${C.row} sp-tick"><input type="checkbox" data-fam="${i}" data-famk="${k}"> ${n}</label>`).join('')}</span>${famKey(t) === famEdit ? famForm(t, i) : famKey(t) === famDrop ? `<div class="sp-voice"><span>Take ${esc2(t.label || t.place.name)} off this list?</span><button type="button" data-famy="${i}">Yes, remove</button><button type="button" data-famc>No, keep</button></div>` : ''}</div>`).join('');
    // The towns already typed, mine first, so a relative's town that is in the list is picked and not typed again.
    const o = known(c).map((p, i) => `<option value="${i}">${esc2(townText(p))}</option>`).join(''), pick = $s('spFamPick'), all = '<option value="">Pick a town you already have…</option>' + o; if (pick.dataset.h !== all && document.activeElement !== pick) { pick.innerHTML = all; pick.dataset.h = all; } $s('spFamPickRow').hidden = !o; $s('spFamTownOf').textContent = o ? 'Or type a new town or zip code' : 'Their town or zip code';
    const el = $s('spFamList'); if (el.dataset.h !== h) { const same = el.dataset.k === famEdit, f = document.activeElement, was = same && famEdit ? [...el.querySelectorAll('.sp-fam-f input,.sp-fam-f textarea')].map(x => [x.id, x.value, x === f && x.selectionStart]) : []; el.innerHTML = h; el.dataset.h = h; el.dataset.k = famEdit;
      was.forEach(([id, v, at]) => { const x = $s(id); if (!x) return; x.value = v; if (at !== false) { x.focus(); try { x.setSelectionRange(at, at); } catch (e) { /* no cursor */ } } }); } el.querySelectorAll('[data-fam]').forEach(b => { b.checked = !!(l[+b.dataset.fam] || {})[b.dataset.famk]; }); }
  function draw() { const c = get(), on = c.newsTopics || [], wx = wxOn(c); document.querySelectorAll('[data-wxi]').forEach(b => { b.checked = wx.includes(b.dataset.wxi); }); document.querySelectorAll('[data-news]').forEach(b => { b.checked = on.includes(b.dataset.news); }); ownDraw(c); srcDraw(c); if (menu || (box && box.isConnected && box.offsetParent)) seek(c);
    if (menu) menu.querySelectorAll('[data-grp]').forEach(b => { const n = b.nextElementSibling.querySelectorAll('input:checked').length; b.querySelector('[data-grpn]').textContent = n ? n + ' on' : ''; }); const sm = menu && menu.querySelector('[data-stmenu]'); if (sm) sm.innerHTML = stKept(c, true);
    document.dispatchEvent(new Event('sp:draw'));   // listen.js
    vtDraw(c); if (!box || !box.isConnected) return; const put = (el, v) => { if (el && document.activeElement !== el) el.value = v; };
    box.querySelectorAll('[data-sp]').forEach(b => { b.checked = !!c[b.dataset.sp]; });
    box.querySelectorAll('[data-spapp]').forEach(b => { b.checked = !!(c.apps || {})[b.dataset.spapp]; });
    put($s('spRate'), c.rate); put($s('spPitch'), c.pitch); whenDraw(c); put($s('spQuietFrom'), c.quietFrom); put($s('spQuietTo'), c.quietTo); put($s('spTown'), townText(c.place) || c.town); put($s('spNewsFrom'), c.newsFrom); famDraw(c); stDraw(c); zipDraw(c); townNote(c.place ? '✓ Weather for ' + (townText(c.place) || 'your location') + '.' : 'No town saved: local warnings, local news and the weather line are off.'); put($s('spAlarmSound'), c.alarmSound); put($s('spAlarmText'), c.alarmText); put($s('spNewsN'), String(c.newsN || 5)); $s(c.newsAll ? 'spNewsAll' : c.newsEach ? 'spNewsEach' : 'spNewsSome').checked = true; fillVoices(); how(); }
  // Only when the town itself changed: a redraw (the other app ticked something) must not take away the question or the zip codes on the screen.
  const townNote = t => { const m = $s('spTownMsg'); if (m.dataset.t !== t) { m.dataset.t = t; m.textContent = t; } };
  const msg = t => { const m = $s('spMsg'); if (m) m.textContent = t; };
  const TRY = 'Hello. This is how I will sound when I read things out loud.';
  /* Turning warnings off (Eric 2026-12-22): first say what is given up, then let the person choose. Nothing changes until they do. */
  function askOff(el, b, where, off) { b.checked = true; el.innerHTML = `<b>Are you sure you want warnings off for ${esc2(where)}?</b> This app will not tell you right away about a tornado, a flood or a bad storm there. It never touches your phone's own emergency alerts. Please never turn those off. <button type="button" data-keep>Keep warnings on</button> <button type="button" data-off>Turn them off anyway</button>`;
    const end = t => { el.textContent = t; b = b.isConnected ? b : null; if (b) b.focus(); }; el.querySelector('[data-keep]').onclick = () => end('✓ Warnings stay on.'); el.querySelector('[data-off]').onclick = () => { off(); draw(); end('Warnings are off for ' + where + '.'); }; el.querySelector('[data-keep]').focus(); }
  function mount(el) { if (!el || (box && box.isConnected)) return; el.insertAdjacentHTML('beforeend', html()); box = el; suggWire(el); if (window.IntersectionObserver) new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) seek(get()); }).observe(el);
    box.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('change', async () => { const k = b.dataset.sp; if (k === 'warnNow') { if (!b.checked) return askOff($s('spWarnOff'), b, (get().place || {}).name || 'my town', () => { save({warnNow: false}); chime(false); }); $s('spWarnOff').textContent = ''; }
let more = ''; if (k === 'pop' && b.checked) { save({pop: true}); let ok = popOk(); try { if (!ok && 'Notification' in window && Notification.permission !== 'denied') ok = await Notification.requestPermission() === 'granted'; } catch (e) { /* inside the app only */ }
        if (!ok) more = ' Messages show inside this app. To see them with another window in front, allow notifications for this app in the browser settings.'; }
      save({[k]: b.checked}); chime(b.checked); if (k === 'weather') draw(); const c = get(), quiet = b.checked && !['on', 'pop', 'chime', 'quiet'].includes(k) && !c.on && !c.pop, t = !b.checked ? 'Off.' : k === 'wxt' && b.checked && !c.place && !towns(c, 'wx').length ? '✓ On. Now type your town below.' : k === 'wxt' && b.checked && !when(c, 'wxt').length ? '✓ On. Now pick a time under it.' : quiet ? '✓ On. Also tick “Read things out loud” or “Show me a message” above, or both, so it can reach you.' : '✓ On.' + more;
      if (/^alarm/.test(k)) { $s('spAlarmMsg').textContent = !b.checked ? 'Off.' : k === 'alarm' && !when(c, 'alarm').length ? '✓ On. Now pick a time below.' : '✓ On.'; msg(''); } else if (k === 'news') { $s('spNewsOnMsg').textContent = t + (b.checked && !c.place ? ' Type your town below for local warnings and local news. Without it, they are off.' : ''); msg(''); } else msg(t); }));
    box.querySelectorAll('[data-spapp]').forEach(b => b.addEventListener('change', () => { save({apps: Object.assign({}, get().apps, {[b.dataset.spapp]: b.checked})}); chime(b.checked); how(); }));
    const sample = () => { if (!say(TRY)) msg('This browser cannot read out loud.'); };
    $s('spVoice').addEventListener('change', () => { save({voice: $s('spVoice').value}); sample(); }); $s('spTest').addEventListener('click', sample);
    $s('spRate').addEventListener('input', () => save({rate: +$s('spRate').value})); $s('spPitch').addEventListener('input', () => save({pitch: +$s('spPitch').value}));
    box.addEventListener('change', e => { const b = e.target; if (b.dataset.when) { whenSet(b.dataset.when, b.value, b.checked); chime(b.checked); } });
    box.addEventListener('click', e => { const x = e.target.closest('[data-whenx]'), a = e.target.closest('[data-whenadd]'); if (x) whenSet(x.dataset.whenx, x.value, false, true);
      if (a) { const i = $s('spT_' + a.dataset.whenadd); if (/^\d\d:\d\d$/.test(i.value)) { whenSet(a.dataset.whenadd, i.value, true); i.value = ''; } else i.focus(); } });
    [['news', 'spNewsOwn', 'spNewsAdd'], ['apps', 'spAppsOwn', 'spAppsAdd']].forEach(([k, i, b]) => { $s(b).addEventListener('click', () => ownAdd(k, $s(i))); $s(i).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ownAdd(k, $s(i)); } }); });
    $s('spSrcAdd').addEventListener('click', srcAdd); ['spSrcName', 'spSrcUrl'].forEach(i => $s(i).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); srcAdd(); } }));
    if ($s('spSaveAll')) { $s('spSaveAll').addEventListener('click', saveAll); $s('spUndo').addEventListener('click', undoAll); $s('spClose').addEventListener('click', () => { const t = document.querySelector('[role=tab][data-tab="today"]'); if (t) t.click(); }); }
    $s('spNewsN').addEventListener('change', () => { const n = Math.floor(+$s('spNewsN').value) >= 1 ? Math.floor(+$s('spNewsN').value) : get().newsN || 5; $s('spNewsN').value = n; save({newsN: n, newsAll: false, newsEach: false}); draw(); });   // typing a number picks it
    $s('spNewsN').addEventListener('input', () => { const n = Math.floor(+$s('spNewsN').value); if (n >= 1) { save({newsN: n, newsAll: false, newsEach: false}); draw(); } });   // saved while it is typed
    ['spNewsEach', 'spNewsSome', 'spNewsAll'].forEach(i => $s(i).addEventListener('change', () => { save({newsAll: i === 'spNewsAll', newsEach: i === 'spNewsEach'}); draw(); }));
    ['From', 'To'].forEach(k => $s('spQuiet' + k).addEventListener('change', e => { if (e.target.value) save({['quiet' + k]: e.target.value}); }));
    const town = () => { const t = $s('spTown').value.trim(), m = $s('spTownMsg'); if (!t) { save({town: '', place: null}); return draw(); }
      return pickTown(t, m, async p => { save({town: townText(p), place: p}); draw(); $s('spTown').value = townText(p); const w = await weatherLine(get()), n = await warnings(p).catch(() => []); m.textContent = '✓ ' + townText(p) + ' is saved. ' + w + (n === null ? ' Official weather warnings are not available here for ' + (p.country || p.name) + '. Everything else works.' : ''); }); };
    const famAdd = () => { const t = $s('spFamTown').value.trim(), m = $s('spFamMsg'); if (!t) { m.textContent = 'Type their town or zip code first.'; return; } const have = known(get()).find(p => townText(p).toLowerCase() === t.toLowerCase()), add = p => { save({towns: [...(get().towns || []), {label: $s('spFamName').value.trim(), place: p, warn: $s('spFamWarn').checked, wx: $s('spFamWx').checked, news: $s('spFamNews').checked}]}); $s('spFamName').value = $s('spFamTown').value = $s('spFamPick').value = ''; draw(); m.textContent = '✓ Added ' + townText(p) + '. For a phone number, address or notes, press ✏️ Edit beside the name.'; }; return have ? add(have) : pickTown(t, m, add); };
    $s('spFamPick').addEventListener('change', () => { const p = known(get())[+$s('spFamPick').value]; if ($s('spFamPick').value === '' || !p) return; $s('spFamTown').value = townText(p); $s('spFamMsg').textContent = 'Now press ➕ Add.'; });
    $s('spFamAdd').addEventListener('click', famAdd); $s('spFamTown').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); famAdd(); } }); $s('spNewsFrom').addEventListener('change', () => save({newsFrom: $s('spNewsFrom').value}));
    $s('spStFindGo').addEventListener('click', stFind); $s('spStFind').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); stFind(); } });
    $s('spStAdd').addEventListener('click', stAdd); $s('spStUrl').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); stAdd(); } });
    $s('spStTowns').addEventListener('toggle', e => { if (e.target.open && e.target.dataset.sttown) stShow(e.target, stTowns(get())[+e.target.dataset.sttown]); }, true);
    $s('spFamList').addEventListener('change', e => { const b = e.target, l = (get().towns || []).map(t => Object.assign({}, t)); const i = +b.dataset.fam, k = b.dataset.famk, put = on => { const n = (get().towns || []).map(t => Object.assign({}, t)), j = n.findIndex(t => famKey(t) === key); if (j < 0) return; n[j][k] = on; save({towns: n}); chime(on); }; if (!l[i]) return; const key = famKey(l[i]);
      if (k === 'warn' && !b.checked) askOff($s('spFamMsg'), b, l[i].label ? `${l[i].label}'s town, ${l[i].place.name}` : l[i].place.name, () => put(false)); else { if (k === 'warn') $s('spFamMsg').textContent = ''; put(b.checked); } });
    $s('spWx').addEventListener('change', e => { const b = e.target, on = wxOn(get()).filter(k => k !== b.dataset.wxi); if (b.checked) on.push(b.dataset.wxi); save({wxItems: on}); chime(b.checked); $s('spWxMsg').textContent = on.length ? '' : 'Nothing is ticked, so the weather is left out.'; });
    $s('spWxHear').addEventListener('click', async () => { const m = $s('spWxMsg'), c = get(); if (!c.place) { m.textContent = 'Save your town first, under Daily news.'; return; } if (!wxOn(c).length) { m.textContent = 'Tick what you want to hear first.'; return; } m.textContent = 'Getting the weather…'; const w = await weatherLine(c); m.textContent = w || "Couldn't get the weather right now. Check the internet and try again."; if (w) say(w); });
    $s('spFamList').addEventListener('click', e => { const b = e.target.closest('[data-famx]'); if (e.target.closest('[data-famx],[data-fame]') && famTyped()) { $s('spEdMsg').textContent = 'Press Save or Cancel here first, so nothing you typed is lost.'; $s('spEdMsg').scrollIntoView({block: 'center'}); return; } if (b) { const t = (get().towns || [])[+b.dataset.famx]; famEdit = ''; famDrop = t ? famKey(t) : ''; draw(); return; }   // asks first: ✕ sits beside Edit
      if (e.target.closest('[data-famy]')) { const l = get().towns || [], i = l.findIndex(t => famKey(t) === famDrop); famDrop = ''; if (i >= 0) save({towns: l.filter((t, k) => k !== i)}); return draw(); }
      const hn = e.target.closest('[data-famn]'); if (hn) { const t = (get().towns || [])[+hn.dataset.famn]; if (t) townNow(t, x => { $s('spFamMsg').textContent = x; }); return; }
      const ed = e.target.closest('[data-fame]'); if (ed) { const t = (get().towns || [])[+ed.dataset.fame]; famDrop = ''; famEdit = t ? famKey(t) : ''; draw(); if ($s('spEdTown')) $s('spEdTown').focus(); } else if (e.target.closest('[data-fams]')) famSave(); else if (e.target.closest('[data-famc]')) { famEdit = famDrop = ''; draw(); } });
    $s('spFamList').addEventListener('keydown', e => { if (e.key === 'Enter' && /^spEd/.test(e.target.id) && e.target.tagName === 'INPUT') { e.preventDefault(); famSave(); } });
    $s('spTownSet').addEventListener('click', town); $s('spTown').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); town(); } });
    $s('spZip').addEventListener('change', () => { const c = get(); if (!c.place) return; const p = Object.assign({}, c.place, {zip: $s('spZip').value}); save({place: p, town: townText(p)}); draw(); $s('spTownMsg').textContent = '✓ ' + townText(p) + ' is saved.'; });
    $s('spTownGps').addEventListener('click', () => { const m = $s('spTownMsg'), no = () => { m.textContent = 'Your location is not available. Type your town or zip code instead.'; }; if (!navigator.geolocation) return no(); m.textContent = 'Asking your device…';
      navigator.geolocation.getCurrentPosition(async g => { const p = {name: '', full: '', lat: +g.coords.latitude.toFixed(1), lon: +g.coords.longitude.toFixed(1)}, near = await nameHere(p); save(near || {town: '', place: p}); $s('spTown').value = near ? near.town : ''; draw();
        const w = await weatherLine(get()); m.textContent = (near ? '✓ Found you near ' + near.town + '. Not right? Type your town or zip code. ' : '✓ Your location is saved. ') + w; }, no, {timeout: 15000}); });
    $s('spAlarmSound').addEventListener('change', () => { save({alarmSound: $s('spAlarmSound').value}); tone($s('spAlarmSound').value); }); $s('spAlarmText').addEventListener('change', () => save({alarmText: $s('spAlarmText').value})); $s('spAlarmTry').addEventListener('click', () => ring('This is how the alarm sounds'));
    try { speechSynthesis.addEventListener('voiceschanged', fillVoices); } catch (e) { /* no voices here */ }
    box.addEventListener('input', e => { touch(e.target); typed = /^(text|number|time)$/.test(e.target.type) && !e.target.closest('.sp-fam-f') ? e.target : null; }, true);
    box.addEventListener('change', e => { touch(e.target); if (typed === e.target) typed = null; }, true);
    draw(); }
  // Choices made before the two apps shared them: keep everything that was turned on or changed in either one.
  function adopt(old, now) { const add = {}; Object.keys(STD).forEach(k => { const same = v => v === undefined || JSON.stringify(v) === JSON.stringify(STD[k]); if (!same(old[k]) && same(now[k])) add[k] = old[k]; }); return add; }
  async function start(cfg) { C = Object.assign(C, cfg); voices(); if (C.server) { const p = rd(C.key + '_pend'); if (Object.keys(p).length) pending = Object.assign(p, pending || {}); }
    window.addEventListener('pagehide', keepTyped); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keepTyped(); });
    if (C.from && C.from !== C.key && localStorage.getItem(C.from) && !localStorage.getItem(C.key + '_moved')) { const add = adopt(rd(C.from), rd(C.key)); if (Object.keys(add).length) wr(C.key, Object.assign(rd(C.key), add)); try { localStorage.setItem(C.key + '_moved', '1'); } catch (e) { /* full */ } }
    at('alarm', alarmDue); at('wxt', weatherAt, 9000); setTimeout(watch, C.watchAfter || 90000); setInterval(watch, 300000); mount(C.box); vtMount(C.volBox); vtTick(); setInterval(vtTick, 10000); document.addEventListener('visibilitychange', () => { if (!document.hidden) vtTick(); }); document.querySelectorAll('[data-sptoday]').forEach(today);
    window.addEventListener('storage', e => { if (e.key === C.key) draw(); if (e.key === C.said + '_vol') vtTick(); });
    if (C.server) { try { const s = C.key + '_joined'; if (!localStorage.getItem(s)) { const mine = rd(C.key); await call('/join', 'POST', {prefs: mine}); localStorage.setItem(s, '1'); } } catch (e) { /* on its own for now */ }
      await pull(); const look = () => { if (document.visibilityState === 'visible') pull(); }; window.addEventListener('focus', look); document.addEventListener('visibilitychange', look);
      setInterval(() => { if (box && box.offsetParent !== null) look(); }, 4000); } }
  return {findTowns, suggest, townText, warnings, start, extra, read, whenVoices, quietNow: () => quietNow(get()), at, today, mount, vtMount, show, stop, get, save, apply, say, short, alert, claim, draw, stationList, playStation, playState, radioBack, radioQuit, radioOn, voiceKind, voiceTag, goodVoices, likeIt, newsDaily, watch, day, adopt, STD};
})();
// ===== end of 🔊 speech and alerts =====

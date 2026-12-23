/* 🌤 The weather screen (Eric 2026-12-22): say a word or touch one big button, and the weather is said out loud in the same calm order.
   A page of its own, so nothing private is on it. Towns and official warnings come from speech.js (SP), the sentences from forecast.js.
   The microphone is only on while this screen is open, in front, waiting, and "Listen" is ticked; never while it speaks (it would hear itself). */
(() => {
  const $ = id => document.getElementById(id), SR = window.SpeechRecognition || window.webkitSpeechRecognition, synth = window.speechSynthesis;
  const STD = {place: null, words: ['AccuWeather', 'weather'], items: Forecast.ITEMS.map(x => x[0]), voice: 'woman', rate: .85, warn: 1, listen: true, ready: false};
  const rd = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
  let S = Object.assign({}, STD, rd(WX.key)); if (!Array.isArray(S.words)) S.words = STD.words; if (!Array.isArray(S.items)) S.items = STD.items;
  if (!S.place) for (const k of WX.from) { const p = rd(k).place; if (p && isFinite(p.lat) && isFinite(p.lon)) { S.place = p; break; } }   // the town already saved in Speech and alerts
  // Family and friends' towns come from Speech and alerts, read fresh each time. They start as "Weather" is ticked there; a tick made here counts for this screen only.
  const famKey = t => t.place.lat + ',' + t.place.lon, famAll = () => { for (const k of WX.from) { const l = rd(k).towns; if (Array.isArray(l) && l.length) return l.filter(t => t && t.place && isFinite(t.place.lat) && isFinite(t.place.lon)); } return []; };
  const famOn = t => { const v = (S.fam || {})[famKey(t)]; return v === undefined ? !!t.wx : v; }, famName = t => t.label ? `${t.label}'s town, ${t.place.name}` : t.place.name;
  const save = p => { Object.assign(S, p); try { localStorage.setItem(WX.key, JSON.stringify(S)); } catch (e) { $('wordMsg').textContent = "This browser isn't letting the screen save your choices. They last until you close it."; } };
  let view = '', speaking = false, touched = false, run = 0, homeTimer = 0;
  const show = v => { view = v; ['home', 'talk', 'setup'].forEach(x => { $(x).hidden = x !== v; }); scrollTo(0, 0); clearTimeout(homeTimer); if (v === 'home') { state(); warnCheck(); } listen(); };

  // ----- the voice. Browsers don't say if a voice is a woman's or a man's, so the well-known names are listed; the calm ones first. -----
  const WOMEN = 'ava,samantha,allison,jenny,aria,michelle,joelle,zoe,susan,nicky,noelle,google us english,zira,emma,ana,sara,jane,nancy,amber,ashley,cora,elizabeth,monica,victoria,kathy,vicki,karen,moira,tessa,fiona,serena,kate,martha,catherine,hazel,sonia,libby,maisie,natasha,clara,heather,linda,google uk english female'.split(',');
  const MEN = 'andrew,brian,christopher,eric,evan,nathan,aaron,tom,guy,steffan,roger,alex,david,mark,davis,jason,tony,brandon,jacob,fred,ralph,daniel,oliver,arthur,gordon,james,george,ryan,thomas,william,liam,rishi,lee,google uk english male'.split(',');
  const nameHas = (v, n) => new RegExp('(^|[^a-z])' + n + '($|[^a-z])').test(v.name.toLowerCase()), rank = (v, l) => { const i = l.findIndex(n => nameHas(v, n)); return i < 0 ? 999 : i; };
  const kind = v => ({female: 'woman', male: 'man'})[SP.voiceKind(v.name)] || '';   // the same names as in Speech and alerts
  const voices = () => { try { return synth ? SP.goodVoices() : []; } catch (e) { return []; } }, tag = v => String(v.lang || '').replace('_', '-').toLowerCase();
  const human = v => /natural|online|neural|enhanced|premium|google/i.test(v.name) ? 0 : 1;
  function pickVoice() { const all = voices(), own = all.find(v => v.voiceURI === S.voice); if (own) return own; const want = S.voice === 'man' || SP.voiceKind(S.voice) === 'male' ? 'man' : 'woman', l = want === 'man' ? MEN : WOMEN;
    const score = v => (tag(v) === 'en-us' ? 0 : 5000) + rank(v, l) * 2 + human(v), good = all.filter(v => tag(v).startsWith('en') && kind(v) === want).sort((a, b) => score(a) - score(b)); return good[0] || all.find(v => tag(v) === 'en-us' && v.default) || all.find(v => tag(v) === 'en-us') || null; }
  // Says one thing, then calls next(true), or next(false) when no sound came out. A guard goes on when the browser never says it has finished.
  // The list of voices is empty for a moment after the page opens. Something said then comes out in the device's own voice, so the first words wait for it, 3 seconds at most.
  let noList = false; voices();
  function say(t, next) { if (!synth) return next(false); const me = run, from = Date.now(), ready = () => { if (me !== run) return; if (!voices().length && !noList) { if (Date.now() - from < 3000) return void setTimeout(ready, 50); noList = true; } speak(t, next); }; ready(); }
  function speak(t, next) { let over = false, started = false; const u = new SpeechSynthesisUtterance(t), v = pickVoice(), go = ok => { if (over) return; over = true; clearTimeout(guard); next(ok); };
    u.rate = +S.rate || .85; u.lang = v ? v.lang : 'en-US'; if (v) u.voice = v; speak.now = u;   // kept: Chrome can drop an utterance nobody holds, and then never says it ended
    const guard = setTimeout(() => { try { synth.cancel(); } catch (e) { /* none */ } go(started); }, 5000 + t.length * 170 / u.rate); u.onstart = () => { started = true; }; u.onend = () => go(true); u.onerror = () => go(false);
    try { synth.resume(); synth.speak(u); } catch (e) { go(false); } }
  const hush = () => { run++; try { if (synth) synth.cancel(); } catch (e) { /* none */ } };
  // Browsers only allow sound after a touch. The first touch also unlocks the voice, because the weather itself takes a moment to arrive.
  function firstTouch() { if (touched) return; touched = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } catch (e) { /* no voice */ } }

  // ----- the weather -----
  const WARN = [[/tornado|thunder|hurricane|tropical|storm surge|typhoon|cyclone/i, 'A big storm may be coming.'], [/flood|tsunami/i, 'There may be a lot of water outside.'], [/heat/i, 'It is going to be very hot.'], [/fire|red flag/i, 'It is dry and windy, and fires could start.'], [/snow|\bice\b|blizzard|winter storm|winter weather/i, 'A lot of snow or ice may be coming.'], [/winter|cold|freez|chill/i, 'It is going to be very cold.'], [/wind/i, 'It is going to be very windy.']];
  const until = x => { const e = new Date(x || NaN); return isNaN(e) ? '' : ' until ' + (e.toDateString() === new Date().toDateString() ? '' : e.toLocaleDateString('en-US', {weekday: 'long'}) + ' at ') + e.toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}); };
  const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
  let warnAt = 0, warned = [], warnBad = '';
  async function warnings() { const p = S.place; if (!p) return []; if (Date.now() - warnAt < 240000) return warned; let l = [], bad = '';
    try { const w = await limit(SP.warnings(p), 15000), seen = new Set(); if (w === null) bad = 'Official weather warnings are not available here for this country.'; l = (w || []).filter(a => a.event && !seen.has(a.event) && seen.add(a.event)).sort((a, b) => (a.severity === 'Extreme' ? 0 : 1) - (b.severity === 'Extreme' ? 0 : 1)).slice(0, 3); warnAt = Date.now(); }
    catch (e) { bad = "Couldn't check for severe weather warnings just now."; } if (p !== S.place) return []; warned = l; warnBad = bad; warnDraw(); return l; }
  function warnDraw() { const el = $('warnNote'); el.hidden = !(warned.length || warnBad); el.textContent = warned.length ? '⚠ Warning: ' + warned.map(a => a.event + until(a.end)).join('. ') + '.' : warnBad; }
  function warnCheck() { warnings().then(speakUp).catch(() => {}); }
  // How strongly a warning is said (Eric 2026-12-22: a slider, from gentle all the way up). 3 and 4 also speak up by themselves when a new warning comes.
  const LEVELS = [['Not spoken', 'Warnings are only written on the first screen.'], ['Gentle words', 'It says calmly what may be coming, and to tell somebody near you.'], ['Read in full', 'It reads the official warning with the weather.'],
    ['Firm', 'It says “Attention!” and reads the warning twice. It also speaks up by itself when a new warning comes, while this screen is open.'], ['Can\'t miss it', 'An alarm sound, then the warning, over and over until someone touches “I heard it”. It speaks up by itself, while this screen is open.']];
  const level = () => Math.min(4, Math.max(0, Math.round(+S.warn) || 0)), fullLines = l => l.map(a => `Weather warning: ${a.event}${until(a.end)}.`);
  const gentle = l => [...new Set(l.map(a => (WARN.find(x => x[0].test(a.event)) || [0, 'The weather may be strong.'])[1]))].join(' ') + ' Please go and tell somebody near you now.';
  const warnLines = (l, n = level()) => !l.length || !n ? [] : n === 1 ? [gentle(l)] : n === 2 ? fullLines(l) : ['Attention! Attention!', ...fullLines(l), 'Again.', ...fullLines(l), 'Please take care now.'];
  let audio = null;
  // Our own sound on purpose: never a copy of the official emergency tones, so nobody can mistake one for the other.
  function siren() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); const t0 = audio.currentTime; for (let i = 0; i < 6; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = t0 + i * .3; o.type = 'square'; o.frequency.value = i % 2 ? 660 : 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .27); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + .28); } } catch (e) { /* no sound */ } }
  const TOLD = WX.key + '_told', idOf = a => a.event + '|' + (a.end || ''), told = () => { const l = rd(TOLD).ids; return Array.isArray(l) ? l : []; };
  const tellDone = l => { try { localStorage.setItem(TOLD, JSON.stringify({ids: [...new Set([...told(), ...l.map(idOf)])].slice(-60)})); } catch (e) { /* full */ } };
  // Firm and up: a warning that nobody has heard yet is said at once. Never over the setup page or while it is speaking.
  function speakUp() { if (level() < 3 || !touched || speaking || view === 'setup') return; const seen = told(), l = warned.filter(a => !seen.includes(idOf(a))); if (l.length) alarm(l, level()); }
  function alarm(l, n, example) { hush(); const me = run, began = Date.now(); speaking = true; show('talk'); $('pic').textContent = '⚠️'; $('again').hidden = true; $('stop').hidden = n === 4; $('heard').hidden = n !== 4;
    const li = []; $('lines').textContent = ''; [...(example ? ['This is only an example.'] : []), ...(warnLines(l, n))].forEach(t => li.push(line(t))); if (!example) tellDone(l);
    const round = () => { if (me !== run) return; let i = 0; if (n === 4) siren(); const next = () => { if (me !== run) return; li.forEach(x => x.classList.remove('on')); if (i < li.length) { li[i].classList.add('on'); say(li[i++].textContent, () => setTimeout(next, 250)); return; }
        // the loudest one goes on: every 10 seconds, and after 10 minutes with nobody there every 2 minutes
        if (n === 4) setTimeout(round, Date.now() - began < 600000 ? 10000 : 120000); else { speaking = false; homeTimer = setTimeout(() => { if (view === 'talk') example ? openSetup() : show('home'); }, example ? 1500 : 20000); listen(); } }; setTimeout(next, n === 4 ? 2000 : 100); };
    after = example ? 'setup' : 'home'; round(); }
  let after = 'home';
  let last = null;   // {at, key, pic, lines}
  const keyOf = () => JSON.stringify([S.place.lat, S.place.lon, S.items]);
  async function weather() { const k = keyOf(); if (last && last.key === k && Date.now() - last.at < 600000) return last;
    try { const w = await Forecast.load(S.place, S.items); last = {at: Date.now(), key: k, pic: w.pic, lines: w.lines.map(x => x.text)}; return last; }
    catch (e) { if (last && last.key === k && Date.now() - last.at < 3 * 36e5) return Object.assign({}, last, {old: true}); throw e; } }
  // After the person's own town: a short weather for each family town that is ticked, how it is now and if rain or snow is coming.
  const famLast = new Map();
  async function family() { const seen = new Set([famKey(S)]), l = famAll().filter(t => famOn(t) && !seen.has(famKey(t)) && seen.add(famKey(t)));
    return (await Promise.all(l.map(async t => { const k = famKey(t), c = famLast.get(k); let x = c && Date.now() - c.at < 600000 ? c.lines : null;
      if (!x) try { x = (await limit(Forecast.load(t.place, ['temp', 'sky', 'rain']), 10000)).lines.map(y => y.text); famLast.set(k, {at: Date.now(), lines: x}); } catch (e) { x = ["I can't get that weather right now."]; }
      return ['Now ' + famName(t) + '.', ...x]; }))).flat(); }
  function line(t) { const li = document.createElement('li'); li.textContent = t; $('lines').append(li); return li; }

  async function tell() { if (!S.place) return openSetup(); hush(); const me = run; speaking = true; show('talk'); after = 'home'; $('again').hidden = $('stop').hidden = false; $('heard').hidden = true; $('lines').textContent = ''; $('pic').textContent = '🌤️'; line('One moment.');
    let l, pic = '🌤️', more = null; const warnP = warnings().catch(() => []), famP = family().catch(() => []);
    try { const w = await weather(); pic = w.pic; l = ['Here is the weather' + (S.place.name ? ' for ' + S.place.name : '') + '.', ...(w.old ? ['This is from ' + new Date(w.at).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}) + '.'] : []), ...w.lines]; more = famP; }   // the family towns are added when the person's own weather has been said: it never waits for theirs
    catch (e) { l = ["I can't get the weather right now.", 'We can try again in a little while.']; }
    const w4 = await limit(warnP, 6000).catch(() => warned); if (me !== run) return; const seen = told(), fresh = w4.some(a => !seen.includes(idOf(a)));
    if (level() === 4 && fresh) { alarm(w4, 4); after = 'tell'; return; }   // the alarm first, the weather as soon as someone has touched “I heard it”
    l.splice(1, 0, ...warnLines(w4, level() > 2 && !fresh ? 2 : level())); if (w4.length && level()) tellDone(w4);
    $('pic').textContent = pic; $('lines').textContent = ''; const li = l.map(line); let i = 0, silent = 0;
    const next = ok => { if (me !== run) return; if (ok === false) silent++; if (i) li[i - 1].classList.remove('on');
      if (i >= li.length && more) { const p = more; more = null; p.then(f => { if (me !== run) return; li.push(...[...f, 'That is all the weather.'].map(line)); next(); }); return; }
      if (i >= li.length) { speaking = false; if (silent >= li.length) line('No sound came out. Turn the sound up, then touch Again.'); homeTimer = setTimeout(() => { if (view === 'talk') show('home'); }, 20000); listen(); return; }
      const now = li[i++]; now.classList.add('on'); try { now.scrollIntoView({block: 'nearest'}); } catch (e) { /* older browser */ } say(now.textContent, ok2 => setTimeout(() => next(ok2), 350)); };
    next(); }

  // ----- listening -----
  const squash = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
  /* When does it count? (Eric 2026-12-22: it went off while people only talked about the weather: "I wouldn't want it to just keep spouting it off".)
     'sure': a word spelled out letter by letter, anywhere in what was said. Nobody does that in passing, and some people always spell.
     'alone': every word on the list, when it is asked for by itself ("AccuWeather", "weather", "what's the weather please"), not inside other talk.
     "Accu weather" and "accurate weather" are what a speech recognizer makes of AccuWeather; "actual weather" and "a cold weather" are not. */
  const ACCU = /^a(cc?u|k+u|c?qu[ea])\p{L}{0,5}weather$/u, LETTER = {ay: 'a', bee: 'b', see: 'c', sea: 'c', cee: 'c', dee: 'd', ee: 'e', aitch: 'h', tea: 't', tee: 't', you: 'u', are: 'r', ar: 'r'};
  const FILL = new Set('the please hey hi hello ok okay um uh whats what is hows how like tell me say hear read play show give check can could i you we want to my a today now again more mom mommy mama dad daddy'.split(' '));
  function spelled(w) { const out = []; let s = '', n = 0; const end = () => { if (n > 2) out.push(s); s = ''; n = 0; };   // n: real single letters, so "you see" alone is never spelling
    for (let i = 0; i < w.length; i++) { const two = w[i] === 'double' && w[i + 1]; if (two === 'you' || two === 'u') { s += 'w'; n++; i++; } else if (two && two.length === 1) { s += two + two; n++; i++; } else if (w[i].length === 1) { s += w[i]; n++; } else if (LETTER[w[i]] && s) s += LETTER[w[i]]; else end(); } end(); return out; }
  function hears(t) { const w = String(t || '').split(/[\s.\-]+/).map(squash).filter(Boolean), want = S.words.map(squash).filter(Boolean), accu = want.includes('accuweather'), used = new Set();
    if (spelled(w).some(s => want.some(x => s.includes(x)) || (accu && /ac+uweather/.test(s)))) return 'sure';
    for (let i = 0; i < w.length; i++) { let s = ''; for (let k = i; k < w.length && k < i + 6; k++) { s += w[k]; if (want.includes(s) || (accu && ACCU.test(s))) { for (let j = i; j <= k; j++) used.add(j); } } }
    return used.size && w.every((x, i) => used.has(i) || FILL.has(x)) ? 'alone' : ''; }
  let mic = null, micOn = false, denied = '', fails = 0, micTimer = 0, askTimer = 0, lock = null;
  const may = () => S.listen && SR && S.words.length && touched && !denied && !document.hidden && (view === 'home' || (view === 'talk' && !speaking));
  function micOff() { clearTimeout(micTimer); clearTimeout(askTimer); const r = mic; mic = null; micOn = false; if (r) try { r.abort(); } catch (e) { /* already off */ } }
  function listen() { if (view !== 'talk') speaking = false; if (!may()) { micOff(); wake(); return state(); } wake(); if (mic) return; clearTimeout(micTimer); micTimer = setTimeout(start, view === 'talk' ? 1500 : 500); state(); }   // after it has spoken: long enough not to hear its own last words
  async function start() { if (!may() || mic) return; const r = new SR(), began = Date.now(); mic = r; r.lang = /^en/i.test(navigator.language) ? navigator.language : 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 3;
    // where the browser can work out words on the device itself, nothing is sent out
    try { if (SR.available && 'processLocally' in r && await SR.available({langs: [r.lang], processLocally: true}) === 'available') r.processLocally = true; } catch (e) { /* the usual way */ }
    if (mic !== r) return; let bad = ''; const at = [];
    r.onstart = () => { if (mic === r) { micOn = true; state(); } };
    r.onresult = e => { if (mic !== r) return; fails = 0; clearTimeout(askTimer); const go = () => { if (may()) { micOff(); tell(); } }, l = e.results, n = l.length - 1, alts = i => Array.from(l[i], x => hears(x.transcript)), said = i => String(l[i][0].transcript).trim().toLowerCase();
      for (let i = e.resultIndex; i <= n; i++) { at[i] = Date.now(); if (alts(i).includes('sure')) return go(); }
      // a word that was said: only when nothing else is said just before it or just after it
      if (n < 0 || !alts(n).includes('alone')) return; const talk = n > 0 && Date.now() - (at[n - 1] || 0) < 1500 && !alts(n - 1).includes('alone') && !said(n).startsWith(said(n - 1)); if (!talk) askTimer = setTimeout(go, l[n].isFinal ? 700 : 1300); };
    r.onerror = e => { bad = e.error; };
    r.onend = () => { clearTimeout(old); if (mic !== r) return; mic = null; micOn = false; if (bad === 'not-allowed' || bad === 'service-not-allowed' || bad === 'audio-capture') { denied = bad; return listen(); }
      fails = Date.now() - began < 1500 || bad === 'network' ? fails + 1 : 0; clearTimeout(micTimer); micTimer = setTimeout(start, fails ? Math.min(60000, 500 * 2 ** fails) : 250); state(); };
    const old = setTimeout(() => { if (mic === r) try { r.stop(); } catch (e) { /* ending */ } }, 240000);   // a fresh start now and then: a very long session piles up words
    try { r.start(); } catch (e) { clearTimeout(old); mic = null; fails++; micTimer = setTimeout(start, Math.min(60000, 500 * 2 ** fails)); } }
  // One microphone, one listener: while this screen listens or speaks, the app beside it doesn't listen (tools/speech/listen.js waits for this browser lock).
  let ours = null;
  function own(want) { if (!navigator.locks) return; if (want && !ours) { const o = ours = {}; navigator.locks.request('sbMic', {steal: true}, () => new Promise(done => { o.free = done; if (ours !== o) done(); })).catch(() => { if (ours === o) ours = null; }); } else if (!want && ours) { const o = ours; ours = null; if (o.free) o.free(); } }
  async function wake() { const want = may() || speaking; own(want); try { if (want && !lock && navigator.wakeLock && !document.hidden) { lock = 'asking'; const w = await navigator.wakeLock.request('screen'); lock = w; w.addEventListener('release', () => { if (lock === w) lock = null; }); if (!(may() || speaking)) w.release(); } else if (!want && lock && lock.release) lock.release(); } catch (e) { lock = null; } }
  // Listening on and off, right under the big circle (Eric 2026-12-22). It is the same choice as the tick in set up.
  function earDraw() { const b = $('ear'), t = S.listen ? '🎤 Listening is on' : '🔇 Listening is off'; b.hidden = !SR || !S.words.length; b.setAttribute('aria-checked', String(!!S.listen)); if (b.textContent !== t) b.textContent = t; }
  function state() { if (view !== 'home') return; earDraw(); const w = S.words[0], el = $('state'), put = (a, b) => { const h = a + '|' + b; if (el.dataset.h === h) return; el.dataset.h = h; el.textContent = a; const s = document.createElement('small'); s.textContent = b; el.append(s); };
    if (!touched) put('👋 Hello', S.listen && SR && S.words.length ? 'Touch the circle once to start.' : 'Touch the circle.');
    else if (!S.listen || !S.words.length || !SR) put('🌤 Weather', 'Touch the circle.');
    else if (denied) put('🎤 The microphone is off', 'Touch the circle.');
    else if (fails > 3) put("🎤 I can't hear right now", 'Touch the circle.');
    else put('🎤 Listening', 'Say “' + w + '”'); }

  // ----- set up -----
  function townDraw() { const p = S.place; $('townNow').textContent = p ? '✓ ' + (SP.townText(p) || p.name || 'Your saved location') : 'No town yet. Type yours here.'; }
  function townSet(p) { save({place: p}); last = null; warnAt = 0; warned = []; warnBad = ''; $('town').value = ''; $('townList').textContent = ''; $('townMsg').textContent = ''; townDraw(); warnCheck(); }
  let typing = 0;
  async function towns(find, t) { const me = ++typing; $('townMsg').textContent = 'Looking for it…'; let l; try { l = await limit(find(t), 12000); } catch (e) { if (me === typing) $('townMsg').textContent = "Couldn't look it up right now. Check the internet and try again."; return; }
    if (me !== typing) return; $('townList').textContent = ''; $('townMsg').textContent = l.length ? 'Pick your town from the list.' : 'Nothing found for that. Try the town with its state or country, or its zip code.';
    l.slice(0, 30).forEach(p => { const b = document.createElement('button'); b.type = 'button'; b.textContent = p.full + (p.zip ? ' ' + p.zip : ''); b.onclick = () => townSet(p); $('townList').append(b); }); }
  function famDraw() { const l = famAll().filter(t => !S.place || famKey(t) !== famKey(S)); $('fams').textContent = ''; $('famMsg').textContent = l.length ? 'Your own town always comes first. Then it says how it is now in each town ticked here. Warnings for these towns come from Speech and alerts, not from this screen.' : "To hear a family member's or friend's town after yours, add it in Speech and alerts first.";
    l.forEach(t => { const b = document.createElement('label'), i = document.createElement('input'); b.className = 'tick'; i.type = 'checkbox'; i.checked = famOn(t); i.onchange = () => save({fam: Object.assign({}, S.fam, {[famKey(t)]: i.checked})}); b.append(i, ' ' + famName(t)); $('fams').append(b); }); }
  function wordDraw() { $('words').textContent = ''; S.words.forEach(w => { const s = document.createElement('span'), b = document.createElement('button'); s.className = 'chip'; s.textContent = w; b.type = 'button'; b.textContent = '✕'; b.setAttribute('aria-label', 'Remove ' + w); b.onclick = () => { save({words: S.words.filter(x => x !== w)}); wordDraw(); $('wordMsg').textContent = S.words.length ? '' : 'No words left, so it won\'t listen. The big circle still works.'; }; s.append(b); $('words').append(s); }); }
  function wordAdd() { const w = $('word').value.replace(/\s+/g, ' ').trim(); if (!w) return $('word').focus(); if (!squash(w)) { $('wordMsg').textContent = 'Type a word made of letters.'; return; } if (!S.words.some(x => squash(x) === squash(w))) save({words: [...S.words, w]}); $('word').value = ''; $('wordMsg').textContent = '✓ It listens for “' + w + '” now.'; wordDraw(); }
  function voiceDraw() { const sel = $('voice'), vs = voices().filter(v => tag(v).startsWith('en')), by = (a, b) => (tag(a) === 'en-us' ? 0 : 1) - (tag(b) === 'en-us' ? 0 : 1) || human(a) - human(b) || a.name.localeCompare(b.name);
    const opt = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; }, grp = (n, l) => { if (!l.length) return; const g = document.createElement('optgroup'); g.label = n; l.sort(by).forEach(v => g.append(opt(v.voiceURI, v.name.replace(/^Microsoft /, '') + (v.name.includes(v.lang) ? '' : ' (' + v.lang + ')') + SP.voiceTag(v.name)))); sel.append(g); };
    sel.textContent = ''; sel.append(opt('woman', 'A calm American woman'), opt('man', 'A calm American man')); grp("Women's voices", vs.filter(v => kind(v) === 'woman')); grp("Men's voices", vs.filter(v => kind(v) === 'man')); grp('Other voices on this device', vs.filter(v => !kind(v)));
    sel.value = S.voice; if (sel.selectedIndex < 0) sel.value = SP.voiceKind(S.voice) === 'male' ? 'man' : 'woman';
    const v = pickVoice(), auto = S.voice === 'woman' || S.voice === 'man'; $('voiceMsg').textContent = !synth ? "This browser can't speak. The words still show on the screen." : !voices().length ? '' : auto && (!v || kind(v) !== S.voice || tag(v) !== 'en-us') ? "This device doesn't have a voice marked that way, so it uses " + (v ? '“' + v.name + '”' : 'its normal voice') + ". You can add or change voices in the device's own speech settings." : ''; }
  const hear = () => { hush(); say('Here is the weather. It is sunny, with a light wind.', () => {}); };
  function warnSays() { const [n, t] = LEVELS[+$('warn').value]; $('warnSays').innerHTML = '<b></b> '; $('warnSays').firstChild.textContent = n + '.'; $('warnSays').append(t); $('warn').setAttribute('aria-valuetext', n); $('warnHear').hidden = +$('warn').value === 0; }
  function openSetup() { hush(); show('setup'); townDraw(); famDraw(); wordDraw(); voiceDraw(); $('listen').checked = S.listen; $('listen').disabled = !SR; $('rate').value = S.rate; $('warn').value = level(); warnSays(); $('offAsk').hidden = true;
    $('listenHelp').textContent = !SR ? "This browser can't listen. Use Chrome or Edge, or just touch the big circle." : (denied ? 'The microphone is blocked for this page. Allow it in the browser\'s site settings (the icon beside the address), then open this screen again. ' : '') + 'It can only hear while this screen is open and lit, not when the device is locked. Your browser may send what the microphone hears to its maker (Google, Apple or Microsoft) to work out the words. This app keeps none of it. Some Android devices beep when listening starts, and an app like this can\'t turn that off: if it bothers anyone, untick Listen and use the big circle.';
    $('items').textContent = ''; Forecast.ITEMS.forEach(([k, t]) => { const l = document.createElement('label'), i = document.createElement('input'); l.className = 'tick'; i.type = 'checkbox'; i.checked = S.items.includes(k); i.onchange = () => { save({items: Forecast.ITEMS.map(x => x[0]).filter(x => x === k ? i.checked : S.items.includes(x))}); }; l.append(i, ' ' + t); $('items').append(l); }); }

  $('tell').onclick = () => { firstTouch(); denied = ''; fails = 0; tell(); };
  $('again').onclick = () => { firstTouch(); tell(); };
  $('stop').onclick = $('heard').onclick = () => { hush(); speaking = false; if (after === 'setup') openSetup(); else if (after === 'tell') tell(); else show('home'); };
  $('openSetup').onclick = () => { firstTouch(); openSetup(); };
  $('done').onclick = () => { if (!S.place) { $('townMsg').textContent = 'Pick a town first.'; $('town').focus(); return; } firstTouch(); hush(); denied = ''; fails = 0; save({ready: true}); show('home'); };
  $('town').oninput = () => { const t = $('town').value.trim(), me = ++typing; if (t.length < 3) { $('townList').textContent = ''; $('townMsg').textContent = ''; return; } setTimeout(() => { if (me === typing) towns(SP.suggest, t); }, 350); };
  $('townFind').onclick = () => { const t = $('town').value.trim(); if (t) towns(SP.findTowns, t); else $('town').focus(); }; $('town').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('townFind').click(); } };
  $('wordAdd').onclick = wordAdd; $('word').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); wordAdd(); } };
  $('ear').onclick = () => { firstTouch(); denied = ''; fails = 0; save({listen: !S.listen}); listen(); };
  $('listen').onchange = () => save({listen: $('listen').checked});
  // Turning warnings off is allowed, but never by accident (Eric 2026-12-22): it says what is given up first. Until "anyway" is pressed they stay on.
  const offAsk = on => { $('offAsk').hidden = !on; };
  $('warn').oninput = () => { const n = +$('warn').value; warnSays(); if (n) save({warn: n}); offAsk(!n && level() > 0); };
  $('warn').onchange = () => { if (!$('offAsk').hidden) $('offKeep').focus(); };
  $('offKeep').onclick = () => { $('warn').value = level() || 1; warnSays(); offAsk(false); $('warn').focus(); };
  $('offYes').onclick = () => { save({warn: 0}); offAsk(false); $('warn').focus(); };
  $('warnHear').onclick = () => { firstTouch(); alarm([{event: 'Severe Thunderstorm Warning', severity: 'Severe'}], level(), true); };
  $('voice').onchange = () => { firstTouch(); save({voice: $('voice').value}); voiceDraw(); hear(); }; $('rate').onchange = () => { firstTouch(); save({rate: +$('rate').value}); hear(); }; $('hear').onclick = () => { firstTouch(); hear(); };
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', () => { if (view === 'setup' && document.activeElement !== $('voice')) voiceDraw(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'home') warnCheck(); listen(); }); addEventListener('pagehide', () => { hush(); micOff(); });
  setInterval(() => { if ((!document.hidden || level() > 2) && view !== 'setup' && !speaking) warnCheck(); }, 300000);
  // opened from its own icon: no way from here into the rest of the app
  // opens with no internet too, also when the app itself was never opened on this device: the app's own offline copy holds this page
  try { if (navigator.serviceWorker && /^http/.test(location.protocol) && !/[?&]demo=1/.test(location.search)) navigator.serviceWorker.getRegistration().then(r => r || navigator.serviceWorker.register(new URL('sw.js', $('backRow').querySelector('a').href))).catch(() => {}); } catch (e) { /* it works without */ }
  // opened from the app: the app is still running beside this page, so going back closes this one instead of starting the app twice
  // ✕ Close at the top of the first screen, and ← Back at the top of set up (Eric 2026-12-22: there was no way out to be seen).
  $('shut').onclick = () => { hush(); micOff(); $('backRow').querySelector('a').click(); };
  $('setBack').onclick = () => { if (S.place) $('done').click(); else $('shut').click(); };
  $('backRow').querySelector('a').onclick = e => { let o = null; try { o = window.opener && !window.opener.closed && window.opener.location.origin === location.origin ? window.opener : null; } catch (err) { /* another site */ }
    if (o) { e.preventDefault(); o.focus(); window.close(); } };
  if (/[?&]icon=1/.test(location.search) || (window.matchMedia && matchMedia('(display-mode: standalone)').matches && !document.referrer)) { $('shut').hidden = $('backRow').hidden = true; if (!S.place) $('setBack').hidden = true; $('iconHelp').hidden = true; }
  if (S.ready && S.place) show('home'); else openSetup();
  window.WeatherScreen = {hears, pickVoice};
})();

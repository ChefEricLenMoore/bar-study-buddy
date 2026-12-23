/* ===== 🎤 PLAY A STATION BY VOICE (Eric 2026-12-22): say "play" and a station's name, and its live player starts =====
   Goes right after speech.js in every copy (tools/patch_speech.py, tools/copy_speech.py); the weather screen doesn't have it.
   - Off until the person ticks "ear". It listens only while the app is open, on the screen, silent, and no station is playing.
   - The stations are the person's own (SP.stationList): the ones they kept or added. No station is named in this file.
   - It acts only when the request is all that was said ("play KTST", "can you play K-Rock please"), not inside other talk.
   - One microphone, one listener: any other part of the app that starts the microphone comes first, and so does the weather
     screen (the browser lock "sbMic"). Study Buddy and Health Monitor open together: SP.claim lets one of them answer. */
const Ear = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const squash = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
  const words = t => String(t || '').toLowerCase().replace(/\bdouble[\s-]?(you|u)\b/g, 'w').split(/[\s\-–—_,;:!?/&+"“”()]+/).map(squash).filter(Boolean);

  // ----- what was said -----
  // What a speech recognizer writes when somebody says single letters.
  const LETTER = {ay: 'a', hey: 'a', bee: 'b', be: 'b', see: 'c', sea: 'c', cee: 'c', dee: 'd', ee: 'e', ef: 'f', eff: 'f', gee: 'g', aitch: 'h', eye: 'i', aye: 'i', jay: 'j', kay: 'k', okay: 'k', ok: 'k', el: 'l', ell: 'l', em: 'm', en: 'n', oh: 'o', owe: 'o', pee: 'p', pea: 'p', cue: 'q', queue: 'q', are: 'r', ar: 'r', ess: 's', tea: 't', tee: 't', you: 'u', vee: 'v', ex: 'x', why: 'y', zee: 'z', zed: 'z'};
  const ASK = new Set('the please hey hi hello ok okay um uh so now can could would will you i we want wanna like to go ahead and study buddy'.split(' '));
  const REST = new Set('the a my please now for me us station radio live on am fm again some thanks thank you channel news'.split(' '));
  const PLAIN = new Set('radio now news talk live station am fm the music sports online hd stream public local country classic rock hits oldies jazz pop'.split(' '));
  const CALL = /\b([KWCX][A-Z]{2,3})(?=\b|[-\s]?(?:AM|FM)\b)/g;

  // Every way a station may be asked for: its whole name, each part of it, its call letters, its nickname, its number.
  function names(st) {
    const out = new Set(), name = String(st.name || ''), add = (x, own) => { const s = squash(x); if (s.length > 2 && !(PLAIN.has(s) && !own) && !/^\d{1,2}$/.test(s)) out.add(s); };
    add(name, true);
    const parts = name.split(/\s+[-–—|]\s+|[,;|()/"“”:]+/).map(x => x.trim()).filter(Boolean);
    parts.forEach(p => { add(p); const w = p.split(/\s+/).filter(x => !/^(am|fm|hd\d?|radio|the|live|online)$/i.test(x)), num = /^\d+([.,]\d+)?$/; add(w.join(' ')); const own = w.filter(x => !num.test(x)); add(own.join(' '));
      const nick = own.filter(x => !new RegExp(CALL.source).test(x)); add(nick.join(' ')); while (nick.length > 1 && PLAIN.has(squash(nick[nick.length - 1]))) nick.pop(); add(nick.join(' ')); if (PLAIN.has(squash(nick.join(' ')))) add('the ' + nick.join(' '));
      w.filter(x => /^\d{2,4}([.,]\d)?$/.test(x)).forEach(x => add(x)); });
    for (const m of name.matchAll(CALL)) { add(m[1]); add(m[0]); }
    const site = /^([kwcx][a-z]{2,3})(?=am|fm|\d|-|$)/.exec(st.host || ''); if (site) add(site[1]);
    return [...out];
  }
  // Can all of these words be split into the station's names and small words, with at least one name in it?
  function fits(w, set) {
    const n = w.length, seen = new Map();
    const go = i => { if (i === n) return 0; if (seen.has(i)) return seen.get(i); let best = REST.has(w[i]) ? go(i + 1) : -1, plain = '', spelled = '';
      for (let k = i; k < n && k < i + 9; k++) { plain += w[k]; spelled += LETTER[w[k]] || w[k]; if (set.has(plain) || set.has(spelled)) { const r = go(k + 1); if (r >= 0) best = Math.max(best, r + k - i + 1); } }
      seen.set(i, best); return best; };
    return go(0); }
  // The station that was asked for, or null.
  function hears(text, list) {
    const w = words(text); let i = 0;
    while (i < w.length && ASK.has(w[i])) i++;
    if (w[i] === 'play') i++; else if (/^(put|turn)$/.test(w[i] || '') && w[i + 1] === 'on') i += 2; else return null;
    const rest = w.slice(i); if (!rest.length) return null;
    let best = null, most = 0; for (const st of list) { const n = fits(rest, new Set(names(st))); if (n > most) { most = n; best = st; } }
    return best; }

  // ----- the microphone -----
  const TICK = 1000, others = new Set(), streams = new Set();
  let mic = null, micOn = false, state = 'off', asked = false, fails = 0, notBefore = 0, wait = 0, hold = null, granted = null;
  const list = () => SP.stationList(), on = () => !!SP.get().ear;
  // Another part of the app may listen along for words of its own: {hears(text) → what to do, or null; go(what); ready() → may it (optional)}. A station comes first.
  let other = null; const also = x => { other = x; look(); }, some = () => list().length > 0 || !!other && (!other.ready || !!other.ready());
  const quiet = () => { try { return !(window.speechSynthesis && speechSynthesis.speaking); } catch (e) { return true; } };
  function busy() { for (const s of streams) if (!s.getAudioTracks().some(t => t.readyState === 'live')) streams.delete(s); return others.size > 0 || streams.size > 0; }
  const may = () => on() && !!SR && !document.hidden && granted !== 'denied' && some() && !SP.radioOn() && quiet() && !busy();
  const put = s => { if (s !== state) { state = s; draw(); } };

  // Any other listening in this page comes first: ours stops before theirs starts, and waits until theirs has ended.
  const start0 = SR && SR.prototype && SR.prototype.start;
  if (start0) SR.prototype.start = function (...a) {
    if (this === mic) return start0.apply(this, a);
    others.add(this); off(); const done = () => { others.delete(this); this.removeEventListener('end', done); };
    if (this.addEventListener) this.addEventListener('end', done); else setTimeout(done, 60000);
    try { return start0.apply(this, a); } catch (e) { if (e.name !== 'InvalidStateError') done(); throw e; } };
  const md = navigator.mediaDevices, gum = md && md.getUserMedia;
  if (gum) try { md.getUserMedia = async function (c) { if (!c || !c.audio) return gum.call(md, c); const key = {}; others.add(key); off();
    try { const s = await gum.call(md, c); streams.add(s); return s; } finally { others.delete(key); } }; } catch (e) { /* the browser doesn't let it be wrapped */ }

  function off() { clearTimeout(wait); const r = mic; mic = null; micOn = false; if (r) try { r.abort(); } catch (e) { /* already off */ } if (hold) { hold.abort(); hold = null; } }
  // Asks for the browser lock, and starts when it is ours. The weather screen takes it away when it needs the microphone.
  function look() {
    if (!may()) { if (mic || hold) off(); return put(!on() ? 'off' : !SR ? 'cannot' : granted === 'denied' ? 'denied' : !some() ? 'none' : 'resting'); }
    if (granted !== 'granted' && !asked) return put('touch');   // the first time after opening: wait for a touch, never ask out of the blue
    if (hold || Date.now() < notBefore) return;
    const h = hold = new AbortController();
    const mine = () => new Promise(res => { h.signal.addEventListener('abort', res); if (hold === h) begin(h); else res(); });
    if (navigator.locks) navigator.locks.request('sbMic', {signal: h.signal}, mine).catch(e => { if (hold !== h) return; off(); if (e.name !== 'AbortError') { notBefore = Date.now() + 5000; } put('resting'); });
    else mine(); }
  async function begin(h) {
    const r = new SR(), began = Date.now(); mic = r; r.lang = /^en/i.test(navigator.language) ? navigator.language : 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 3;
    // where the browser can work out words on the device itself, nothing is sent out
    try { if (SR.available && 'processLocally' in r && await SR.available({langs: [r.lang], processLocally: true}) === 'available') r.processLocally = true; } catch (e) { /* the usual way */ }
    if (mic !== r || hold !== h) return;
    let bad = ''; const at = [];
    r.onstart = () => { if (mic === r) { micOn = true; granted = 'granted'; put('on'); } };
    r.onresult = e => { if (mic !== r) return; fails = 0; clearTimeout(wait); const l = e.results, n = l.length - 1; if (n < 0) return; for (let i = e.resultIndex; i <= n; i++) at[i] = Date.now();
      const said = i => String(l[i][0].transcript).trim().toLowerCase(), hit = i => { for (const x of Array.from(l[i])) { const s = hears(x.transcript, list()); if (s) return s; const o = other && (!other.ready || other.ready()) && other.hears(x.transcript); if (o) return {other: o}; } return null; };
      const st = hit(n); if (!st) return;
      const talk = n > 0 && Date.now() - (at[n - 1] || 0) < 1500 && !hit(n - 1) && !said(n).startsWith(said(n - 1));   // said in the middle of talking: not a request
      if (!talk) wait = setTimeout(() => { if (mic === r && may()) go(st); }, l[n].isFinal ? 600 : 1200); };
    r.onerror = e => { bad = e.error; };
    r.onend = () => { clearTimeout(old); if (mic !== r) return; const short = Date.now() - began < 1500; off();
      if (bad === 'not-allowed' || bad === 'service-not-allowed' || bad === 'audio-capture') { granted = 'denied'; return look(); }
      // "aborted", and not by us: another page has the microphone now. It keeps it; this one tries again in a minute, or when it is used.
      fails = short || bad === 'network' ? fails + 1 : 0; notBefore = Date.now() + (bad === 'aborted' ? 60000 : fails ? Math.min(60000, 500 * 2 ** fails) : 250);
      put(fails > 3 ? 'trouble' : 'resting'); if (!fails) setTimeout(look, 300); };
    const old = setTimeout(() => { if (mic === r) try { r.stop(); } catch (e) { /* ending */ } }, 240000);   // a fresh start now and then: a very long session piles up words
    try { r.start(); } catch (e) { clearTimeout(old); fails++; notBefore = Date.now() + Math.min(60000, 500 * 2 ** fails); off(); } }

  async function go(st) { off(); notBefore = Date.now() + (st.other ? 300 : 3000); if (st.other) { if (await SP.claim('ear:other:' + JSON.stringify(st.other), 1)) await other.go(st.other); } else if (await SP.claim('ear:play:' + st.name, 6)) SP.playStation(st); look(); }
  // From outside (the laptop's Voice Access opens the app with ?play=NAME): the same names count.
  async function ask(text) { const st = hears('play ' + text, list()); if (st && await SP.claim('ear:play:' + st.name, 6)) SP.playStation(st); return st ? st.name : ''; }

  // ----- what the person sees: a line under the switch, a 🎤 on the 🔊 button while it really listens -----
  function draw() {
    const first = list()[0], ex = first ? '“play ' + (names(first).filter(x => /^[kwcx][a-z]{2,3}$/.test(x))[0] || '').toUpperCase() + '”' : '', say = ex.length > 8 ? ex : first ? '“play ' + first.name.replace(/\s*\(.*/, '') + '”' : '';
    const t = {off: '', cannot: "This browser can't listen. Chrome and Edge can.", denied: "🔇 The microphone is blocked for this app. Allow it in the browser's site settings (the icon beside the address), then open the app again.",
      none: 'No stations yet. Add one here first, then say “play” and its name.', touch: '👆 Click or touch anywhere once, and it starts listening.', on: '🎤 Listening.' + (say ? ' Say ' + say + '.' : ''), resting: 'Not listening at this moment. It starts again by itself after the voice or another microphone is done, or when you close the station.', trouble: "🔇 It can't hear right now. It keeps trying. Listening needs the internet."}[state];
    document.querySelectorAll('[data-ear]').forEach(el => { if (el.textContent !== t) el.textContent = t; });
    document.documentElement.classList.toggle('sp-hearing', state === 'on'); }

  const touch = () => { asked = true; };
  document.addEventListener('pointerdown', touch, true); document.addEventListener('keydown', touch, true);
  document.addEventListener('visibilitychange', look); window.addEventListener('focus', () => { notBefore = 0; look(); }); window.addEventListener('pagehide', off);
  document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.sp === 'ear') { asked = true; fails = 0; notBefore = 0; if (granted === 'denied') granted = null; setTimeout(look, 0); } });
  document.addEventListener('sp:draw', draw);
  (async () => { try { const p = await navigator.permissions.query({name: 'microphone'}); granted = p.state; p.onchange = () => { granted = p.state; notBefore = 0; look(); }; } catch (e) { /* the first touch decides */ } setInterval(look, TICK); look(); })();
  return {hears, names, ask, also, get state() { return state; }};
})();
// ===== end of 🎤 play a station by voice =====

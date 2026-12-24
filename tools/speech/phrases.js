/* ===== 🎙 STATIONS GET THEIR OWN VOICE ACCESS PHRASES (Eric 2026-12-22): add a radio station, and "Play NAME" works from across the room =====
   Windows Voice Access hears "Play NAME", "Start NAME", "Stop NAME" and "Close NAME" also when this app is covered or closed.
   One file for every copy, after listen.js. How a copy reaches Windows is its own part: web.js here (the Study Buddy Helper),
   web/static/speech.js in Eric's Study Buddy.
   - It is one tick under "Play by voice". It never turns Voice Access on, and never listens itself.
   - A station that is added gets its phrases, one that is removed loses them. Only what THIS browser set up is ever removed.
   o = {key, change(names, dropped) → {state}, text(state) → what to show instead for a state of its own (optional)} */
const Phrases = o => {
  const MOST = 25, KEY = o.key + '_phrases', rd = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch (e) { return []; } };
  const wr = l => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { /* a full browser: the phrases still work */ } };
  const plain = t => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^A-Za-z0-9]+/g, ' ').trim(), fits = t => /[A-Za-z]/.test(t) && t.length > 1 && t.length <= 40 && t.split(' ').length <= 6;
  // The shortest name that plays exactly this station: its call letters, else its name without the town and the number.
  function sayable(st, list) { const name = String(st.name || ''), first = name.replace(/\(.*?\)/g, ' ').split(/\s+[-–—|]\s+|[,;|/:]+/)[0], call = /\b[KWCX][A-Z]{2,3}(?=\b|[-\s]?(?:AM|FM)\b)/.exec(name), site = /^([kwcx][a-z]{2,3})(?=am|fm|\d|-|$)/.exec(st.host || '');
    const tries = [call && call[0], site && site[1].toUpperCase(), plain(first.replace(/\b(AM|FM|HD\d?)\b|\b\d+([.,]\d+)?\b/gi, ' ')), plain(first), plain(name)];
    return tries.find(t => t && fits(t) && Ear.hears('play ' + t, list) === st) || ''; }
  function names() { const list = SP.stationList(), out = [], left = []; list.slice(0, MOST).forEach(st => { const t = sayable(st, list); if (!t) left.push(st.name); else if (!out.some(x => x.toLowerCase() === t.toLowerCase())) out.push(t); }); return {out, left: [...left, ...list.slice(MOST).map(x => x.name)]}; }
  const on = () => !SP.get().phrOff;
  let busy = false, again = false, last = '', state = '', left = [], timer = 0, tries = 0;
  async function look(force) { if (busy) { again = true; return; } busy = true; clearTimeout(timer);
    try { const n = names(), want = on() ? n.out : [], had = rd(), drop = had.filter(x => !want.some(y => y.toLowerCase() === x.toLowerCase())), sig = JSON.stringify([want, drop]); left = on() ? n.left : [];
      if (!force && sig === last && state === 'ok') return;
      if (!want.length && !drop.length) { state = on() ? 'none' : ''; last = sig; return; }
      wr([...new Set([...had, ...want])]);   // written down first: a page closed right now still knows what it set up
      state = (await o.change(want, drop)).state || 'busy';
      if (state === 'ok') { tries = 0; last = sig; wr(want); } }
    catch (e) { state = e.state || 'busy'; }
    finally { busy = false; draw(); if (again) { again = false; soon(); } else if (state === 'busy' && tries < 6) { tries++; timer = setTimeout(look, 5000 * 2 ** tries); } } }
  const soon = () => { clearTimeout(timer); timer = setTimeout(look, 800); };
  const TEXT = {none: 'No stations yet. Add one here, and its phrases are set up by themselves.', busy: 'Setting up the phrases…', off: 'Turn on Voice Access in Windows first: <b>Settings</b>, <b>Accessibility</b>, <b>Speech</b>, <b>Voice access</b>. Then open this app again, and the phrases are set up by themselves.',
    language: 'These phrases are in English, and Voice Access is set to another language.', unknown: "Windows keeps its phrases in a way this app doesn't know, perhaps after an update. Nothing was changed. You can still add a phrase yourself in the settings of Voice Access."};
  function draw() { const p = document.querySelector('p[data-ear]'); if (!p) return; let box = document.getElementById('spPhr');
    if (!box) { box = document.createElement('div'); box.id = 'spPhr'; const tick = p.previousElementSibling; box.innerHTML = `<label class="${tick ? tick.className : ''}"><input type="checkbox" id="spPhrOn"> <span><b>🎙 From across the room:</b> each station gets its own phrases in Windows Voice Access</span></label><p class="small" id="spPhrMsg" role="status"></p>`; (p.nextElementSibling || p).after(box);   // after what "Play by voice" says about its microphone
      box.querySelector('#spPhrOn').addEventListener('change', e => { SP.save({phrOff: !e.target.checked}); tries = 0; state = 'busy'; draw(); look(true); }); }
    const c = box.querySelector('#spPhrOn'), m = box.querySelector('#spPhrMsg'), l = rd(); if (c.checked !== on()) c.checked = on();
    const h = !on() ? (state === 'busy' ? TEXT.busy : '') : state === 'ok' && l.length ? `✓ Say “Play ${l[0]}” or “Stop ${l[0]}”, also when this app is covered. Voice Access has to be on.` + (l.length > 1 ? ` Ready: ${l.join(', ')}.` : '') + (left.length ? ` <span class="muted">Without a phrase, because the name is too hard to tell apart: <span data-phrleft></span>.</span>` : '')
      : (o.text && o.text(state)) || TEXT[state] || '';
    if (m.dataset.h !== h) { m.innerHTML = h; m.dataset.h = h; } const w = m.querySelector('[data-phrleft]'); if (w) w.textContent = left.join(', '); }   // names come from outside: only ever as text
  document.addEventListener('sp:draw', () => { draw(); soon(); });
  window.addEventListener('focus', () => { if (state && state !== 'ok') { tries = 0; soon(); } });   // Voice Access or the helper may have been turned on just now
  draw(); timer = setTimeout(look, 3000);
  return {look, names, get state() { return state; }}; };
// ===== end of 🎙 voice access phrases =====

/* ===== 🎚 VOLUME MIXER (Eric 2026-12-22): the sliders of the Windows volume mixer, beside Speech and alerts =====
   One file for every copy. How a copy reaches Windows is its own part: web.js here, web/static/volume.js in Eric's Study Buddy.
   - Windows is always the truth: nothing is stored here. While the drop-down is open it looks every second and a half, so a
     slider moved in Windows moves here too. Closed, or not on the screen: it asks nothing.
   o = {look() → [{id, name, volume, mute, whole}], move(id, {volume, mute}), say(name, how) → the program's name or '',
        ready() → may it listen, setup(error) → true when it drew something of its own instead, tell(text, bad)} */
const VolMix = o => {
  const at = id => document.getElementById(id), box = at('vm'), btn = at('vmBtn'), drop = at('vmDrop'), rows = at('vmRows'), msg = at('vmMsg');
  const ICONS = [['system sounds', '🔔'], ['study buddy', '🎓'], ['claude', '✳️'], ['chrome', '🌐'], ['edge', '🌀'], ['firefox', '🦊'], ['teams', '👥'], ['camo', '📷'], ['photo', '🖼️'], ['notification', '💬'], ['voice', '🗣️'], ['health', '❤️']];
  const icon = a => a.whole ? '💻' : (ICONS.find(([w]) => a.name.toLowerCase().includes(w)) || ['', '🎵'])[1];
  const lines = new Map();   // id → its row on the screen
  const held = new Map();    // id → until when Windows' answer is left alone: the person is moving this slider
  const next = new Map();    // id → the newest change that still has to go to Windows
  let timer = null, sending = false, looking = false;
  const say = t => { if (msg.textContent !== t) msg.textContent = t; msg.hidden = !t; }, isOpen = () => !drop.hidden, hold = id => held.set(id, Date.now() + 1500);
  const show = (line, volume, mute) => { line.volume = volume; line.mute = mute; line.range.value = volume; line.out.textContent = volume; line.row.classList.toggle('off', mute);
    line.muteBtn.textContent = mute ? '🔇' : volume > 50 ? '🔊' : '🔉'; line.muteBtn.setAttribute('aria-pressed', String(mute)); line.muteBtn.title = mute ? 'Turn the sound on' : 'Mute'; };
  async function send() { if (sending) return; sending = true;
    while (next.size) { const [id, what] = next.entries().next().value; next.delete(id); hold(id);   // one at a time, and only the newest place of each slider
      try { await o.move(id, what); say(''); } catch (e) { held.delete(id); say(e.message); } }
    sending = false; }
  const change = (id, what) => { hold(id); next.set(id, {...next.get(id), ...what}); send(); };
  function make(app) { const el = (tag, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; return x; };
    const row = el('div', 'vm-row' + (app.whole ? ' all' : '')), pic = el('span'), name = el('span', 'vm-name'), muteBtn = el('button', 'ghost vm-mute'), range = el('input'), out = el('output');
    pic.textContent = icon(app); pic.setAttribute('aria-hidden', 'true'); muteBtn.type = 'button'; Object.assign(range, {type: 'range', min: 0, max: 100, step: 1}); row.append(pic, name, muteBtn, range, out);
    const line = {row, name, muteBtn, range, out, volume: app.volume, mute: app.mute};
    range.addEventListener('input', () => { const volume = +range.value, on = line.mute && volume > line.volume;   // turned up: the person wants to hear it
      show(line, volume, on ? false : line.mute); change(app.id, on ? {volume, mute: false} : {volume}); });
    muteBtn.addEventListener('click', () => { show(line, line.volume, !line.mute); change(app.id, {mute: line.mute}); });
    return line; }
  function draw(apps) { say(apps.some(a => a.whole) ? '' : 'No speaker or headphones found.');
    const there = new Set(apps.map(a => a.id)); for (const [id, line] of lines) if (!there.has(id)) { line.row.remove(); lines.delete(id); held.delete(id); }
    apps.forEach((app, i) => { let line = lines.get(app.id); if (!line) { line = make(app); lines.set(app.id, line); }
      if (line.name.textContent !== app.name) { line.name.textContent = app.name; line.range.setAttribute('aria-label', app.name + ' volume'); line.muteBtn.setAttribute('aria-label', 'Mute ' + app.name); }
      if (rows.children[i] !== line.row) rows.insertBefore(line.row, rows.children[i] || null);
      if ((held.get(app.id) || 0) <= Date.now() && !next.has(app.id)) show(line, app.volume, app.mute); }); }
  const clear = () => { for (const line of lines.values()) line.row.remove(); lines.clear(); held.clear(); next.clear(); };
  async function look() { if (looking || !isOpen() || document.hidden) return; looking = true;
    try { const apps = await o.look(); if (isOpen()) { if (o.setup) o.setup(null); draw(apps); } }
    catch (e) { if (isOpen()) { if (o.setup && o.setup(e)) { clear(); say(''); } else say(e.message); } }
    looking = false; }
  function open(on) { if (on === isOpen()) return; drop.hidden = !on; btn.setAttribute('aria-expanded', String(on)); clearInterval(timer); timer = null; if (!on) return;
    drop.style.left = '0px'; const past = drop.getBoundingClientRect().right - document.documentElement.clientWidth + 8; if (past > 0) drop.style.left = -past + 'px';   // never past the edge of the window
    look(); timer = setInterval(look, 1500); }
  btn.addEventListener('click', () => open(!isOpen()));
  document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) open(false); }, true);
  document.addEventListener('focusin', e => { if (!box.contains(e.target)) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { open(false); btn.focus(); } });
  document.addEventListener('visibilitychange', look);
  // 🎤 "Lower Firefox", "turn up the Claude volume", "mute Teams": the microphone of "Play by voice" (Ear) hears it. A name that has no slider does nothing.
  const HOW = {lower: 'lower', 'turn down': 'lower', raise: 'raise', 'turn up': 'raise', mute: 'mute', unmute: 'unmute'};
  Ear.also({ready: o.ready,
    hears(text) { const m = /^(?:please |hey |ok(?:ay)? |study buddy )*(lower|raise|turn (?:down|up)|mute|unmute) (?:the |my )?(.+?)(?: volume| sound)?(?: please)?$/.exec(String(text || '').toLowerCase().replace(/[.,!?]/g, '').replace(/\s+/g, ' ').trim()); return m && m[2].length <= 40 ? {change: HOW[m[1]], name: m[2]} : null; },
    async go({change: how, name}) { try { const app = await o.say(name, how); if (app) { o.tell('🎚 ' + app + ': ' + how); look(); } } catch (e) { o.tell(e.message, true); } }});
  return {look, open};
};
// A spoken name → its slider and where it goes: the whole name counts first, then a word of it ("Chrome" is Google Chrome). Small steps when it is quiet.
VolMix.pick = (apps, name, how) => { const n = name.toLowerCase(), low = a => a.name.toLowerCase();
  let same = ['computer', 'laptop', 'whole computer', 'whole laptop', 'everything'].includes(n) ? apps.filter(a => a.whole) : apps.filter(a => !a.whole && low(a) === n); if (!same.length) same = apps.filter(a => !a.whole && (' ' + low(a) + ' ').includes(' ' + n + ' '));
  return same.map(a => ({id: a.id, name: a.name, what: how === 'mute' || how === 'unmute' ? {mute: how === 'mute'} : how === 'raise' ? {volume: Math.min(100, a.volume + (a.volume < 20 ? 5 : 10)), mute: false} : {volume: Math.max(0, a.volume - (a.volume <= 20 ? 5 : 10))}})); };
// ===== end of 🎚 volume mixer =====

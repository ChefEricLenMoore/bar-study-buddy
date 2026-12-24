/* ===== 🎚 VOLUME MIXER, web copies: through the Study Buddy Helper on this computer (opener.cmd, sound.cs) =====
   A web page can't reach the Windows sliders. The helper, set up once per computer, answers on 127.0.0.1 only and only to the
   Study Buddies. Nothing is asked of it before the person opens the drop-down, so no question of the browser comes out of the blue. */
document.addEventListener('DOMContentLoaded', () => {   // after every part of the page: the helper's setup (word.js) can come later in it
  const box = document.getElementById('vm'); if (!box || !HOSTED || !wfWin()) return;   // Windows computers only; hidden everywhere else
  box.hidden = false;
  const PORTS = window.VM_PORTS || [47611, 47612, 47613], KEY = WF.key + '_mixer', set = document.getElementById('vmSet');   // KEY: 'got' = helper downloaded, 'on' = it has worked here
  const state = v => v === undefined ? ls.get(KEY) : v !== ls.get(KEY) && ls.set(KEY, v);
  let port = 0, step = '', asked = false, starting = 0, version = 0, renew = false;   // renew: the setup is open to get the newer helper, while the sliders of the old one still work
  const access = async () => { try { return (await navigator.permissions.query({name: 'loopback-network'})).state; } catch (e) { return ''; } };   // '' = this browser doesn't tell
  async function ask(p, path, post, ms) { const r = await fetch('http://127.0.0.1:' + p + '/v1/' + path, {method: post ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(ms)});
    const d = await r.json(); if (r.status === 409) throw new Error('other'); if (r.status === 503) return {busy: true}; if (!d.ok) throw new Error('refused'); return d; }
  async function call(path, post) { let d = null;
    if (port) try { d = await ask(port, path, post, 12000); } catch (e) { port = 0; }
    if (!d) { const wait = await access() === 'granted' ? 6000 : 60000;   // the browser may be asking the person: give them time to read
      const one = p => ask(p, path, post, wait).then(x => { port = p; return x; });
      try { d = await one(PORTS[0]); } catch (e) { if (await access() !== 'denied') try { d = await Promise.any(PORTS.slice(1).map(one)); } catch (e2) { /* nobody there */ } } }
    if (!d) throw Object.assign(new Error('The Study Buddy Helper is not answering.'), {away: true, denied: await access() === 'denied'});
    if (d.busy) throw new Error("Windows sound isn't answering right now. Trying again…");
    state('on'); if (wfHelp() !== 'skip') wfHelp('on'); if (d.v && d.v !== version) { version = d.v; if (renew && version >= 3) { renew = false; draw(''); } phr.look(); } return d; }   // the same helper opens the essays

  /* 🎙 Each station's phrases in Windows Voice Access (phrases.js), and the way back: a phrase asks the helper, and the helper asks this page.
     Only names go to the helper. It checks them, and makes by itself what a phrase opens. */
  const not = state => Object.assign(new Error(state), {state}), known = async () => state() === 'on' && await access() !== 'prompt';   // known: it worked here before, so the browser asks nothing out of the blue
  const phr = Phrases({key: WF.key,
    async change(names, drop) { if (!await known()) throw not('setup');
      const d = await call('look').catch(e => { throw not(e.away ? 'away' : 'busy'); }); if (!(d.v >= 3)) throw not('older');
      const r = await call('phrases?set=' + encodeURIComponent(names.join(',')) + '&drop=' + encodeURIComponent(drop.join(',')), true); if (r.state === 'ok') line(); return r; },
    text: s => ({setup: 'It needs the Study Buddy Helper on this computer, one time. <button type="button" data-phrset>Set it up</button>', older: 'The Study Buddy Helper on this computer is an older one. <button type="button" data-phrset>Get the new one</button>', away: 'The Study Buddy Helper isn’t running. <button type="button" data-phrset>Start it</button>'})[s]});
  document.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('[data-phrset]'))) return; const old = phr.state === 'older'; box.scrollIntoView({block: 'center'}); V.open(true); if (old) { renew = true; draw('get'); } });
  // One page of this browser keeps a request waiting at the helper. When it closes, the next one takes over.
  const lines = {on: false};
  function line() { if (lines.on || !navigator.locks) return; lines.on = true; navigator.locks.request('sbPlayLine', async () => { let seen = 0, fails = 0;
      for (;;) { const from = Date.now(); try { if (!port) await call('look'); const d = await ask(port, 'wait?seen=' + seen, false, 40000); if (d.busy) throw new Error('busy'); fails = 0;
            if (d.id) { seen = d.id; if (d.do === 'stop') halt(); else if (d.do === 'play') { tabs.postMessage('stop'); play(d.say); } }
            else if (Date.now() - from < 2000) await new Promise(r => setTimeout(r, 5000)); }
          catch (e) { fails++; port = 0; await new Promise(r => setTimeout(r, Math.min(60000, 1000 * 2 ** fails))); } } }).catch(() => { lines.on = false; }); }
  const play = name => { const st = Ear.hears('play ' + name, SP.stationList()); if (st) SP.playStation(st); };   // only one of the person's own stations
  const tabs = new BroadcastChannel('sbPlayLine'), here = () => { const x = document.querySelector('#spPlay [data-liveoff]'); if (x) x.click(); };
  tabs.onmessage = e => { if (e.data === 'stop') here(); }; const halt = () => { here(); tabs.postMessage('stop'); };   // the station can play in another tab
  // Opened by a phrase, because no page was open: play=NAME. 
  { const u = new URL(location.href), n = u.searchParams.get('play'); if (n) { u.searchParams.delete('play'); history.replaceState(history.state, '', u); setTimeout(() => play(n.slice(0, 40)), 1200); } }
  setTimeout(async () => { try { if (await known() && (await call('look')).v >= 3) line(); } catch (e) { /* the phrases say what is missing */ } }, 4000);

  const V = VolMix({
    async look() { if (state() !== 'on' && !asked && await access() !== 'granted') throw Object.assign(new Error(''), {away: true}); return (await call('look')).apps; },
    async move(id, w) { const d = await call('move?id=' + id + (w.volume === undefined ? '' : '&volume=' + w.volume) + (w.mute === undefined ? '' : '&mute=' + +w.mute), true); if (!d.there) throw new Error('That program has closed.'); },
    async say(name, how) { const hits = VolMix.pick((await call('look')).apps, name, how); for (const h of hits) await this.move(h.id, h.what); return hits.length ? hits[0].name : ''; },
    ready: () => state() === 'on',
    setup(e) { if (!e) { if (!renew) draw(''); return false; } if (!e.away) return false; draw(e.denied ? 'denied' : starting > Date.now() ? 'starting' : state() === 'on' ? 'start' : state() === 'got' ? (asked ? 'again' : 'open') : 'get'); return true; },
    tell: t => (typeof toast === 'function' ? toast : mToast)(esc(t)) });

  // One step on the screen at a time, one button to press
  const TRY = '<button type="button" class="primary big" data-vm="try">✓ I did it</button>', ALLOW = '<p>If the browser asks about <b>other apps and services on this device</b>, press <b>Allow</b>.</p>';
  const PAGES = {
    get: `<p>A small helper lets Study Buddy move the Windows sliders. You set it up <b>one time</b>, in 2 steps.</p><p><b>Step 1 of 2.</b> Press this button. If the browser asks, pick <b>Keep</b>.</p><button type="button" class="primary big" data-vm="get">⬇ Get the helper</button><p class="small"><button type="button" data-vm="try">I already have it</button></p>`,
    open: `<p><b>Step 2 of 2.</b> At the <b>top right</b> of this window, press the download button. Then click <b>Study Buddy Helper</b>.</p>${wfPicTop()}<p>Windows asks if you are sure. Press <b>Run</b>.</p>${wfPicRun()}<p>A small window says <b>Done</b> and closes. Then press this:</p>${TRY}${ALLOW}<details class="small"><summary>I don't see that</summary><p><b>No download button?</b> Hold down the Ctrl key and press the letter J. Click Study Buddy Helper there, and press Run.</p><p><b>A blue screen?</b> Press <b>More info</b>, then <b>Run anyway</b>.</p><p><button type="button" data-vm="get">⬇ Get the helper again</button></p></details>`,
    again: `<p><b>The helper didn't answer.</b> Open <b>Study Buddy Helper</b> from your downloads, press <b>Run</b>, and wait until it says <b>Done</b>.</p>${TRY}${ALLOW}<p class="small"><button type="button" data-vm="get">⬇ Get the helper again</button></p>`,
    start: `<p>The helper isn't running on this computer.</p><button type="button" class="primary big" data-vm="start">▶ Start it</button><p>If the browser asks to open <b>Study Buddy Helper</b>, tick <b>Always allow</b> and press <b>Open</b>.</p><p class="small"><button type="button" data-vm="get">⬇ Set it up again</button></p>`,
    starting: '<p>Starting the helper… it can take up to half a minute.</p>',
    denied: `<p>The browser is blocking the helper.</p><p>Press the small button at the <b>left end of the address</b>, turn on <b>Apps on device</b>, then press this:</p>${TRY}<p class="small">In the installed app, that button is under the <b>⋮</b> at the top right.</p>` };
  function draw(s) { if (s === step) return; step = s; set.innerHTML = PAGES[s] || ''; set.hidden = !s; }
  set.addEventListener('click', e => { const b = e.target.closest('[data-vm]'); if (!b) return; const w = b.dataset.vm;
    if (w === 'get') { download(new Blob([WF_OPENER.replace(/\r?\n/g, '\r\n')], {type: 'application/octet-stream'}), 'Study Buddy Helper.cmd'); state('got'); asked = false; step = ''; draw('open'); }
    if (w === 'try') { asked = true; if (!state()) state('got'); b.disabled = true; b.textContent = 'Looking…'; step = ''; V.look(); }
    if (w === 'start') { starting = Date.now() + 30000; wfLaunch('sound'); draw('starting'); V.look(); } });
});
// ===== end of 🎚 volume mixer, web copies =====

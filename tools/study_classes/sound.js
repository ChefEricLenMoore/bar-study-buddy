// ===================== THE LECTURE'S SOUND, AND TURNING IT INTO WORDS ON THIS DEVICE (Eric 2026-12-17; same as Greg's/Jacen's 1.7.0) =====================
// While a lecture is recorded, its sound is saved on this device too, in pieces of a few minutes (each piece plays on its own).
// So nothing is lost when live words can't be made: no internet, the phone or browser blocks speech to text, or the app was
// out of sight. "Turn the sound into words" then runs a free speech-to-text model (Whisper) right on the device: no paid AI,
// the sound never leaves the device; the model is downloaded once (then it works without internet).
// The sound stays on the device that recorded it (too big to sync); the words it makes sync like any lecture.
const ASR_WORKER = 'asr/worker.js';   // the preview copy (demo/) points one folder up
const AUD_OK = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
const AUD_SEG_MS = 5 * 60e3, AUD_SLICE_MS = 10e3, AUD_BPS = 32000;
const audMetaGet = id => lecIdb('aud', 'readonly', s => s.get(id));
const audMetaAll = () => lecIdb('aud', 'readonly', s => s.getAll());
const audMetaPut = m => lecIdb('aud', 'readwrite', s => s.put(m));
async function audMetaSet(id, ch){ const m = await audMetaGet(id); if (!m) return null; Object.assign(m, ch); await audMetaPut(m); return m; }
const audRange = id => IDBKeyRange.bound([id, 0, 0], [id, Infinity, Infinity]);
function audDel(id){ return lecIdb('chunk', 'readwrite', s => { s.delete(audRange(id)); }).then(() => lecIdb('aud', 'readwrite', s => s.delete(id))); }
const audExt = mime => /mp4|m4a|aac/.test(mime || '') ? 'm4a' : /ogg/.test(mime || '') ? 'ogg' : 'webm';
const fmtMB = b => b < 104858 ? '0.1 MB' : (b / 1048576 < 10 ? (b / 1048576).toFixed(1) : Math.round(b / 1048576)) + ' MB';
// the pieces of the sound, each a file that plays on its own
async function audPieces(id){ const m = await audMetaGet(id); if (!m) return [];
  const rows = await lecIdb('chunk', 'readonly', s => s.getAll(audRange(id))) || [], by = [];
  rows.forEach(r => { (by[r.seg] = by[r.seg] || []).push(r); });
  return by.filter(Boolean).map(a => new Blob(a.sort((x, y) => x.part - y.part).map(r => r.blob), {type: (m.mime || 'audio/webm').split(';')[0]})); }
function audMime(){ const ok = m => { try { return MediaRecorder.isTypeSupported(m); } catch(e) { return false; } };
  return ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(ok) || ''; }
async function audOpen(R){ if (!AUD_OK) return false;
  try { R.stream = await navigator.mediaDevices.getUserMedia({audio: {channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true}}); }
  catch(e) { R.audErr = e && e.name || 'error'; return false; }
  if (REC !== R || R.stopping) { R.stream.getTracks().forEach(x => x.stop()); return false; }
  R.mime = audMime(); R.seg = -1;
  R.am = {id: R.lec.id, cls: R.cls, start: R.lec.start, mime: R.mime, segs: 0, bytes: 0, rec: true, gap: false, savedAt: now(), done: []};
  try { await audMetaPut(R.am); } catch(e) { R.am = null; R.stream.getTracks().forEach(x => x.stop()); R.stream = null; return false; }
  R.stream.getAudioTracks().forEach(tr => tr.addEventListener('ended', () => audLost(R)));
  audSeg(R); return true; }
function audLost(R){ if (REC !== R || R.stopping) return; R.audDead = true;
  if (!document.hidden) audRevive(R); }
// a new piece: the old recorder is stopped (its last bit is saved) and a new one starts on the same microphone
function audSeg(R){ const old = R.mr; if (old && old.state !== 'inactive') { try { old.stop(); } catch(e) {} }
  R.mr = null; if (!R.stream || R.stopping) return;
  let mr; try { mr = new MediaRecorder(R.stream, Object.assign({audioBitsPerSecond: AUD_BPS}, R.mime ? {mimeType: R.mime} : {})); } catch(e) { try { mr = new MediaRecorder(R.stream); } catch(x) { R.audDead = true; return; } }
  const seg = ++R.seg; let part = 0;
  mr.ondataavailable = e => { if (!e.data || !e.data.size) return; const row = {id: R.am.id, seg, part: part++, blob: e.data};
    R.audSaving = R.audSaving.then(() => lecIdb('chunk', 'readwrite', s => s.put(row))).then(() => {
      R.am.bytes += e.data.size; R.am.segs = Math.max(R.am.segs, seg + 1); R.am.savedAt = now(); if (!R.am.mime && e.data.type) R.am.mime = e.data.type;
      if (R.audFail) { R.audFail = false; if (!R.saveFail) recSay(''); } return audMetaPut(R.am); })
    .catch(() => { if (!R.audFail) { R.audFail = true; recSay("This device is full, so the sound can't be saved right now. Live words are still being saved.", true); } }); };
  mr.onerror = () => { if (R.mr === mr) { R.audDead = true; audRevive(R); } };
  try { mr.start(AUD_SLICE_MS); } catch(e) { R.audDead = true; return; }
  if (!R.am.mime && mr.mimeType) R.am.mime = mr.mimeType;
  R.mr = mr; R.segT0 = Date.now(); R.audDead = false; }
// The device stopped the microphone (a call came in, the app went out of sight on a phone): start again when possible.
async function audRevive(R){ if (!R.am || R.stopping || R.reviving) return;
  const live = R.stream && R.stream.getAudioTracks().some(x => x.readyState === 'live');
  if (live && !R.audDead && R.mr && R.mr.state === 'recording') return;
  R.reviving = true; R.gap = true;
  try { if (R.stream) R.stream.getTracks().forEach(x => x.stop());
    R.stream = await navigator.mediaDevices.getUserMedia({audio: {channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true}});
    if (REC !== R || R.stopping) { R.stream.getTracks().forEach(x => x.stop()); return; }
    R.stream.getAudioTracks().forEach(tr => tr.addEventListener('ended', () => audLost(R))); audSeg(R); }
  catch(e) { R.audDead = true; recSay('The device stopped the microphone. Live words still save if they can; tap ⏹ Stop and record again if needed.', true); }
  finally { R.reviving = false; } }
// stop: the last bit of sound is saved before the lecture is finished
async function audClose(R){ const mr = R.mr; R.mr = null;
  if (mr && mr.state !== 'inactive') await new Promise(ok => { const t = setTimeout(ok, 3000); mr.addEventListener('stop', () => { clearTimeout(t); setTimeout(ok, 0); }, {once: true}); try { mr.stop(); } catch(e) { clearTimeout(t); ok(); } });
  if (R.stream) R.stream.getTracks().forEach(x => x.stop()); R.stream = null;
  await R.audSaving.catch(() => {});
  if (R.am) { R.am.rec = false; R.am.gap = !!R.gap; await audMetaPut(R.am).catch(() => {}); if (!R.am.bytes) await audDel(R.am.id).catch(() => {}); } }

// ----- listening to the saved sound -----
let AP = null;   // {urls, i, el}
function audPlayStop(){ if (!AP) return; try { AP.el.pause(); } catch(e) {} AP.urls.forEach(u => URL.revokeObjectURL(u)); AP = null; }
async function audListen(id, box){ audPlayStop(); const pcs = await audPieces(id).catch(() => []); if (!pcs.length) { mToast("The sound isn't on this device any more.", 6000); return; }
  const el = document.createElement('audio'); el.controls = true; el.preload = 'metadata'; el.style.width = '100%';
  const lbl = document.createElement('p'); lbl.className = 'small muted'; lbl.style.margin = '0';
  AP = {urls: pcs.map(b => URL.createObjectURL(b)), i: 0, el};
  const go = i => { AP.i = i; el.src = AP.urls[i]; lbl.textContent = pcs.length > 1 ? 'Part ' + (i + 1) + ' of ' + pcs.length + ' (about ' + Math.round(AUD_SEG_MS / 60000) + ' minutes each). The next part plays by itself.' : ''; };
  el.onended = () => { if (AP && AP.el === el && AP.i + 1 < AP.urls.length) { go(AP.i + 1); el.play().catch(() => {}); } };
  go(0); box.replaceChildren(el, lbl); el.play().catch(() => {}); }
function audDraw(l, am, noWords){ const box = $('lecSnd'); if (!box) return;
  const run = ASR && ASR.id === l.id;
  box.innerHTML = `<p class="small" style="margin:0"><b>🔊 The sound</b> <span class="muted">· on this device only · ${fmtMB(am.bytes)}</span></p><div id="lecSndPlay"></div>`
    + `<div class="row"><button data-sndplay>▶ Listen</button><button class="${noWords || am.gap || l.needWords ? 'primary' : ''}" data-sndwords ${run ? 'disabled' : ''}>${noWords ? '📝 Turn the sound into words' : l.needWords || am.gap ? '📝 Turn the sound into words (the whole lecture)' : '🔁 Make the words again from the sound'}</button><button class="danger" data-snddel>🗑 Delete the sound only</button></div><p class="small muted" id="asrMsg" style="margin:0" aria-live="polite"></p>`
    + `<p class="small muted" style="margin:0">The sound stays on this device only. The first time you turn sound into words, the free word maker downloads once (about ${asrModel().mb} MB). After that it works without the internet, and the sound never leaves this device.</p>`;
  const B = s => box.querySelector(s);
  B('[data-sndplay]').onclick = () => audListen(l.id, B('#lecSndPlay'));
  B('[data-sndwords]').onclick = e => { const b = e.currentTarget;
    if (!noWords && !(l.needWords || am.gap) && !b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Tap again: the words are made again from the sound and replace these'; setTimeout(() => { if (b.isConnected && !b.disabled) audDraw(l, am, noWords); }, 6000); return; }
    asrRun(l.id); };
  const del = B('[data-snddel]'); del.onclick = () => { if (!del.dataset.arm) { del.dataset.arm = 1; del.textContent = noWords ? 'Tap again: no words were made yet, the sound is gone for good' : 'Tap again to delete the sound (the words stay)'; setTimeout(() => { if (del.isConnected) { delete del.dataset.arm; del.textContent = '🗑 Delete the sound only'; } }, 5000); return; }
    if (ASR && ASR.id === l.id) ASR.stop = true; audPlayStop(); audDel(l.id).then(() => { folderSoon(); mToast('The sound was deleted. ' + (noWords ? '' : 'The words are kept.'), 5000); lecOpen(l.id); }).catch(() => mToast("Couldn't delete the sound. Try again.", 6000)); };
  if (run) asrShow(); }

// ----- turning the sound into words, on this device -----
let ASR = null, ASRW = null;   // the job; the worker that holds the speech-to-text model
function asrModel(){ const en = /^en\b/i.test(navigator.language || 'en'), small = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  return {name: 'Xenova/whisper-' + (small ? 'tiny' : 'base') + (en ? '.en' : ''), mb: small ? 40 : 80}; }
function asrShow(){ const m = document.getElementById('asrMsg'); if (m && ASR && $('lecBody').dataset.lec === ASR.id) m.textContent = ASR.msg || ''; }
function asrSay(t){ if (ASR) { ASR.msg = t; asrShow(); } }
function asrWorker(){ if (ASRW) return ASRW;
  const w = new Worker(ASR_WORKER, {type: 'module'}), wait = new Map(); let n = 0, up = false;
  ASRW = {w, ask: (msg, onProgress) => new Promise((ok, no) => { const job = ++n; wait.set(job, {ok, no, onProgress}); w.postMessage(Object.assign({job}, msg), msg.audio ? [msg.audio.buffer] : []); }),
    end(why){ try { w.terminate(); } catch(e) {} wait.forEach(x => x.no(new Error(why || 'stopped'))); wait.clear(); if (ASRW === this) ASRW = null; }};
  w.onmessage = e => { const m = e.data || {}, x = wait.get(m.job); if (!x) return;
    if (m.type === 'dl') { x.onProgress && x.onProgress(m); return; }
    if (m.type === 'ready') up = true; wait.delete(m.job); m.type === 'err' ? x.no(new Error(m.msg || 'failed')) : x.ok(m); };
  w.onerror = e => { e.preventDefault && e.preventDefault(); const a = ASRW; if (a) a.end(up ? 'crash' : 'wfail'); };
  return ASRW; }
// one piece of sound → 16,000 samples a second, one channel (what Whisper reads)
async function asrDecode(blob){ const AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
  try { const buf = await blob.arrayBuffer(), ab = await new Promise((ok, no) => { const p = ac.decodeAudioData(buf, ok, no); if (p && p.then) p.then(ok, no); });
    if (!ab.length) return new Float32Array(0);
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, off = new OAC(1, Math.max(1, Math.ceil(ab.duration * 16000)), 16000);
    const src = off.createBufferSource(); src.buffer = ab; src.connect(off.destination); src.start(0); const r = await off.startRendering(); return new Float32Array(r.getChannelData(0)); }
  finally { try { ac.close(); } catch(e) {} } }
async function asrRun(id){ if (ASR) { mToast(ASR.id === id ? 'Already turning this sound into words.' : 'Another lecture is being turned into words. Wait for it to finish.', 6000); return; }
  if (REC && REC.lec.id === id) return;
  if (typeof Worker !== 'function' || !(window.AudioContext || window.webkitAudioContext)) { mToast("This browser can't turn sound into words. Try Chrome, Edge or Safari.", 8000); return; }
  const l = M.lectures.find(x => x.id === id); let am = await audMetaGet(id).catch(() => null); if (!l || !am) return;
  const model = asrModel(); ASR = {id, msg: '', stop: false, wake: null};
  const J = ASR; audDraw(l, am, !l.words); if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then(w => { if (ASR === J) J.wake = w; else w.release().catch(() => {}); }).catch(() => {});
  try {
    asrSay('Getting the word maker ready…'); const W = asrWorker();
    await W.ask({type: 'load', model: model.name}, p => { if (p.total) asrSay('Downloading the word maker, one time only (about ' + model.mb + ' MB): ' + Math.min(100, Math.round(p.loaded / p.total * 100)) + '%. After this it works without the internet.'); });
    if (J.stop) throw new Error('stopped');
    const pcs = await audPieces(id); if (!pcs.length) throw new Error('nosound');
    if (am.model !== model.name || !Array.isArray(am.done) || am.done.length > pcs.length) am.done = [];   // pieces done earlier are kept (it goes on where it stopped)
    for (let i = 0; i < pcs.length; i++) { if (typeof am.done[i] === 'string') continue; if (J.stop) throw new Error('stopped');
      asrSay('Turning the sound into words: part ' + (i + 1) + ' of ' + pcs.length + '… Keep Study Buddy open on the screen.' + (pcs.length > 1 ? ' Parts done so far are kept.' : ''));
      let text = ''; try { const pcm = await asrDecode(pcs[i]); if (pcm.length > 8000) text = ((await W.ask({type: 'run', audio: pcm})).text || '').trim(); }
      catch(e) { if (J.stop || /stopped/.test(e.message)) throw e; if (!ASRW) throw new Error('crash'); text = '[Part ' + (i + 1) + ' of the sound could not be read.]'; }
      am = await audMetaGet(id); if (!am) throw new Error('nosound'); am.done = am.done || []; am.done[i] = text.replace(/\s*\[(BLANK_AUDIO|MUSIC|Music|NO SPEECH)\]\s*/g, ' ').trim(); am.model = model.name; await audMetaPut(am); }
    const text = am.done.filter(Boolean).join('\n\n').trim(), x = M.lectures.find(y => y.id === id);
    if (!x) throw new Error('gone');
    if (!text) { asrSay(''); am.done = []; await audMetaPut(am); mToast('No speech was found in the sound.', 8000); return; }
    await lecPut({id, text, savedAt: now(), live: false});
    am.done = []; am.gap = false; await audMetaPut(am);
    Object.assign(x, {words: lecWords(text), textAt: now(), needWords: false}); delete x.cards; mTouch(x); mSave(); if (current === 'classes') mineRender(); lecCloudSoon();
    ASR = null; if (!$('lecModal').classList.contains('hidden') && $('lecBody').dataset.lec === id) lecOpen(id, '✔ Done. These words were made from the saved sound.');
    else mToast('✔ The words for “' + esc(x.title || 'Lecture') + '” are ready.', 8000); }
  catch(e) { const m = e && e.message || '';
    const say = /stopped/.test(m) ? '' : m === 'wfail' ? "The word maker couldn't start in this browser. Update the browser, or use Chrome, Edge or Safari. Your sound is safe." : m === 'nosound' ? "The sound isn't on this device any more." : m === 'gone' ? 'This lecture was deleted.'
      : m === 'crash' || /memory|OOM|Aborted/i.test(m) ? "This device ran out of memory while making the words. Close other apps and try again; parts already done are kept. A computer is faster for long lectures."
      : !navigator.onLine || /fetch|network|load|download|Failed/i.test(m) ? 'The word maker needs the internet once to download (about ' + model.mb + ' MB). Connect to Wi-Fi and tap again. Your sound is safe.'
      : "Couldn't make the words (" + m.slice(0, 120) + '). Your sound is safe; try again.';
    if (ASRW && (/stopped|crash/.test(m) || /memory/i.test(m))) ASRW.end();
    if (ASR === J) ASR = null; const l2 = M.lectures.find(y => y.id === id); if (l2 && $('lecBody').dataset.lec === id) { await lecOpen(id); const mm = document.getElementById('asrMsg'); if (mm) { mm.textContent = say; mm.style.color = say ? 'var(--bad)' : ''; } }
    else if (say) mToast(say, 9000); }
  finally { if (ASR === J) ASR = null; try { J.wake && J.wake.release().catch(() => {}); } catch(e) {} } }
document.addEventListener('visibilitychange', () => { if (ASR && !document.hidden && 'wakeLock' in navigator && !ASR.wake) { const J = ASR; navigator.wakeLock.request('screen').then(w => { if (ASR === J) J.wake = w; else w.release().catch(() => {}); }).catch(() => {}); } });

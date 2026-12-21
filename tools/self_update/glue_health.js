// ⟳ Self-update glue for the family Health Monitor (health/?who=...). It has no About This App menu, so it checks for a
// newer version itself: 4 seconds after opening, every 30 minutes, when the internet comes back and when it is shown again.
const HU = {latest: '', at: 0, busy: false};
function huCheck(){ if (HU.busy) return; HU.busy = true;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => ctl && ctl.abort(), 15000);
  fetch(UPDATE_URL + '?t=' + Date.now(), {cache: 'no-store', signal: ctl ? ctl.signal : undefined}).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(d => { const v = d && typeof d.version === 'string' ? d.version.trim() : ''; if (/^\d+(\.\d+){0,3}$/.test(v)) { HU.latest = v; HU.at = Date.now(); } })
    .catch(() => {}).then(() => { clearTimeout(t); HU.busy = false; suAfterCheck(); }); }
suStart({prefix: 'hm_', db: PFX + 'safety', version: APP_VERSION, hosted: HOSTED, ours: OURS,
  newer: () => !!HU.latest && HU.latest.localeCompare(APP_VERSION, undefined, {numeric: true}) > 0, latest: () => HU.latest,
  save: () => save(), busy: () => typeof REC !== 'undefined' && !!REC, swUpdate: () => (swReg ? swReg.update() : null),
  merge: (k, a, b) => (k === KEY ? JSON.stringify(mergeState(JSON.parse(a), JSON.parse(b))) : null),
  toast: t => toast(esc(t), 6000), mount: 'updMsg'});
window.addEventListener('online', huCheck);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - HU.at > 30 * 60e3) huCheck(); });
setTimeout(huCheck, 4000); setInterval(() => { if (!document.hidden) huCheck(); }, 30 * 60e3);

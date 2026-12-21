// ---- where things live in Paulina's study app: the hub is at the top of 🎓 My classes; her to-do lists are the ones
// in her Health Monitor (hm_paulina_state › projects, the same record the ✅ My to-dos card on Today uses) ----
function crsShow(t, id){ showTab(t); setTimeout(() => { const el = $(id); if (el) el.scrollIntoView({block: 'start'}); }, 80); }
function crsGo(sec){ crsShow('classes', sec || 'crsCard'); }
function crsGoClasses(){ crsShow('classes', 'classList'); }
function crsGoSetup(){ crsCfgDraw(); crsShow('setup', 'crsCfgCard'); }
function crsTodoGet(cid){ const o = tdRead(); return o && o.projects.find(p => p.cls === cid && !o.gone[p.id]) || null; }
function crsTodoMake(c){ const o = tdRead(); if (!o) { mToast('Your to-do lists could not be read here. Open them in ✅ My to-dos.'); return; }
  const p = {id: tdId(), title: c.name + ' to-dos', cls: c.id, items: [], created: now()}; o.projects.push(p); tdSave(o, p); tdDraw(); }
function crsTodoTick(cid, iid, on){ const o = tdRead(), p = o && o.projects.find(x => x.cls === cid), i = p && (p.items || []).find(x => x.id === iid); if (!i) return;
  i.done = on; i.doneAt = on ? now() : null; tdSave(o, p); tdDraw(); }
function crsTodoAdd(cid, text, due){ const o = tdRead(), p = o && o.projects.find(x => x.cls === cid); if (!p) return; if (!Array.isArray(p.items)) p.items = [];
  p.items.push({id: tdId(), text, done: false, added: now(), due}); tdSave(o, p); tdDraw(); }
function crsTodoOpen(){ const url = 'health/?who=' + TD_WHO + '#w=projects'; let w = null; try { w = window.open(url, 'hm-' + TD_WHO + '-projects'); } catch(e) {} if (w) { try { w.focus(); } catch(e) {} } else location.href = url; }
// her app has no study timer of its own: the two named buttons keep theirs here (this device), and a finished one
// goes into the synced class time log and her Progress minutes
const CRS_TKEY = 'sb_crs_timer';
function crsTGet(){ try { return JSON.parse(ls.get(CRS_TKEY) || 'null'); } catch(e) { return null; } }
function crsTStart(cls, kind){ if (crsTGet()) return false; ls.set(CRS_TKEY, JSON.stringify({start: Date.now(), cls: cls || '', kind: kind || ''})); return true; }
function crsTStop(){ const t = crsTGet(); if (!t) return 0; ls.del(CRS_TKEY); const min = Math.round((Date.now() - t.start) / 60000);
  if (min >= 1) { M.sessions.push(mTouch({id: mUid(), date: dstr(new Date(t.start)), min, cls: t.cls, kind: t.kind || '', start: new Date(t.start).toISOString()})); mSave(); try { act('minutes', min); } catch(e) {} }
  return min; }
function crsTTxt(){ const t = crsTGet(); if (!t) return ''; const s = Math.floor((Date.now() - t.start) / 1000); return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
setInterval(() => { if (crsTGet()) crsTick(crsTTxt()); }, 1000);
addEventListener('storage', e => { if (e.key === CRS_TKEY && current === 'classes') crsRender(); });
function crsDueClass(d){ const days = Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / 864e5); return days < 0 ? 'due-late' : days <= 3 ? 'due-soon' : ''; }
function crsDueText(d){ const days = Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / 864e5); return days < 0 ? (-days) + ' day' + (days === -1 ? '' : 's') + ' late' : days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days'; }
function crsFmtMin(m){ m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
function crsH12(){ return true; }

/* ===================== 📨 Shared lists, 🛒 shopping by store, ✅ To-dos on the top bar (Eric 2026-12-21) =====================
 Glue between ShareLists (sharelists.js) and the Study Buddy code (Greg's, Jacen's, standard copy, Paulina's Health
 Monitor). Source: gregs-study-buddy tools/share_lists/glue_gsb.js, put in by tools/patch_share_lists.py.
 - 📨 Shared lists: send a list to a trusted person, both edit it, chat about it, spoken "Incoming to-do list" alert.
 - 🛒 Any list can be a shopping list: each item gets a store, the list is sorted by store, ticked items get a line.
 - 📅 Every list has a "Started" date (date picker) and a separate "Due" date.
 - ✅ To-dos ▾ on the top bar: the main list (All my to-dos), shared lists and every separate list, one tap away.
 - 📄 + Add from Claude can upload a file (Word or text) as well as paste, and splits it into to-dos. Free, no AI. */
(function () {
  if (typeof S === 'undefined' || !document.getElementById('projOne')) return;
  const P = typeof PFX === 'string' ? PFX : 'gsb_';
  const SLX = window.ShareLists, ok = !!SLX;
  const nm = () => (typeof HMP_NAME === 'string' && HMP_NAME) || (S.profile && S.profile.name) || '';
  const st = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  if (ok) SLX.init({
    cfg: typeof SYNC_CFG !== 'undefined' ? SYNC_CFG : null, get: st, set: put,
    linksKey: P + 'trust', cacheKey: 'sharedlists_cache_' + P, seenKey: 'sharedlists_seen_' + P,   // links sync between your devices; the copy and "seen" stay on this device
    myName: nm, defaultStores: typeof SHARE_STORES !== 'undefined' ? SHARE_STORES : [],
    localLists: () => S.projects.map(p => ({id: p.id, title: p.title, items: (p.items || []).filter(i => !i.sect).map(i => ({text: i.text, store: i.store || '', done: !!i.done}))})),
    copyToMine: l => { const t = now(), p = touch({id: uid(), title: l.title, shop: l.items.some(i => i.store), created: (l.day || today()) + 'T12:00:00', due: l.day || null,
        items: l.items.map(i => ({id: uid(), text: i.text, store: i.store || '', done: !!i.done, added: t}))}); S.projects.unshift(p); save(); if (current === 'projects') renderProjects(); },
    speak: t => typeof speak === 'function' ? speak(t) : false,
    // Setup › 🔊 Speech and alerts › "Say when someone sends me a list" (starts off) is the one switch for this
    sayAlert: typeof sayAlert === 'function' && typeof spGet === 'function' ? t => sayAlert('shared', t) : null,
    alertOn: typeof sayAlert === 'function' && typeof spGet === 'function' ? () => !!spGet().shared : null,
    onBadge: n => drawTb(n),
    onLinksChanged: () => { if (typeof syncRun === 'function') setTimeout(() => syncRun('edit'), 300); }});
  const stores = () => ok ? SLX.stores() : [];
  const day = iso => { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return String(iso).slice(0, 10); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const nice = d => d ? new Date(d + 'T12:00:00').toLocaleDateString([], {month: 'short', day: 'numeric', year: 'numeric'}) : '';

  // ---------- one list: dates, shopping by store, send ----------
  const origShow = projShow;
  projShow = function (id) { origShow(id); const p = S.projects.find(x => x.id === id); if (!p || openProj !== id) return;
    let m = document.getElementById('slProjMeta'); if (!m) { m = document.createElement('div'); m.id = 'slProjMeta'; m.className = 'stack'; $('projCount').after(m); }
    m.innerHTML = `<div class="row small"><label>📅 Started <input type="date" id="slStarted" value="${esc(day(p.created))}" aria-label="Date this list was started"></label>
      <label>⏰ Due <input type="date" id="slDue" value="${esc(p.due || '')}" aria-label="Due date for this list"></label>${p.due ? `<span class="${dueClass(p.due)}">${esc(dueText(p.due))}</span>` : ''}</div>
      <div class="row small"><label class="chk"><input type="checkbox" id="slShop"${p.shop ? ' checked' : ''}> 🛒 Shopping list (sort by store)</label>${ok ? '<button type="button" id="slStores">🛒 My stores</button><button type="button" id="slSendThis">📨 Send to a trusted person</button>' : ''}</div>`;
    $('slStarted').onchange = e => { if (!e.target.value) return; p.created = e.target.value + 'T12:00:00'; touch(p); save(); projShow(id); };
    $('slDue').onchange = e => { p.due = e.target.value || null; touch(p); save(); projShow(id); };
    $('slShop').onchange = e => { p.shop = e.target.checked; touch(p); save(); projShow(id); };
    if (ok) { $('slStores').onclick = () => SLX.open({name: 'stores'}); $('slSendThis').onclick = () => { let cur = null; SLX.open({name: 'send', title: p.title, day: p.due || today(),
      text: p.items.filter(i => !i.sect && !i.done).map(i => { const pre = (i.store || '') !== (cur || '') && i.store ? i.store + ':\n' : ''; cur = i.store || ''; return pre + i.text; }).join('\n')}); }; }
    if (!p.shop) return;
    // Shopping list: grouped by store, in the order of My stores; ticked items go to the bottom of their store with a line through.
    const sts = stores(), used = [...new Set(p.items.map(i => i.store).filter(Boolean))], all = sts.concat(used.filter(u => !sts.some(s => s.toLowerCase() === u.toLowerCase())));
    const ord = s => { const i = all.findIndex(x => x.toLowerCase() === String(s || '').toLowerCase()); return s ? (i < 0 ? 500 : i) : 999; };
    const its = p.items.filter(i => !i.sect), keys = [...new Set(its.map(i => i.store || ''))].sort((a, b) => ord(a) - ord(b));
    const opts = sel => '<option value="">No store</option>' + all.map(s => `<option${s === sel ? ' selected' : ''}>${esc(s)}</option>`).join('');
    $('projItems').innerHTML = its.length ? keys.map(k => `<div class="sect">${k ? '🛒 ' + esc(k) : 'No store yet'}</div>` + its.filter(i => (i.store || '') === k).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0)).map(i =>
        `<div class="item ${i.done ? 'done' : ''}"><input type="checkbox" data-sit="${esc(i.id)}" ${i.done ? 'checked' : ''} aria-label="Done: ${esc(i.text)}"><span class="t">${esc(i.text)}</span><select data-sst="${esc(i.id)}" aria-label="Store for ${esc(i.text)}" style="max-width:9rem">${opts(i.store || '')}</select><button class="x" data-six="${esc(i.id)}" aria-label="Delete ${esc(i.text)}">✕</button></div>`).join('')).join('')
      : '<p class="empty">This list is empty. Add something above.</p>';
    const find = x => p.items.find(i => i.id === x);
    $('projItems').querySelectorAll('[data-sit]').forEach(c => c.onchange = () => { const i = find(c.dataset.sit); i.done = c.checked; i.doneAt = c.checked ? now() : null; touch(p); save(); projShow(id); });
    $('projItems').querySelectorAll('[data-sst]').forEach(s => s.onchange = () => { const i = find(s.dataset.sst); i.store = s.value; touch(p); save(); projShow(id); });
    $('projItems').querySelectorAll('[data-six]').forEach(b => b.onclick = () => { p.items = p.items.filter(x => x.id !== b.dataset.six); touch(p); save(); projShow(id); });
    // the Add box gets a store picker too
    let pick = document.getElementById('slAddStoreL'); if (!pick) { pick = document.createElement('select'); pick.id = 'slAddStoreL'; pick.setAttribute('aria-label', 'Store for the new item'); $('itemAdd').before(pick); }
    const keep = pick.value; pick.innerHTML = opts(keep); pick.value = keep; };
  // A new item on a shopping list goes into the store picked next to Add.
  $('itemAdd').addEventListener('click', () => { const p = S.projects.find(x => x.id === openProj), pk = document.getElementById('slAddStoreL'); if (!p || !p.shop || !pk || !pk.value) return;
    const last = p.items[p.items.length - 1]; if (last && !last.store && !last.sect) { last.store = pk.value; touch(p); save(); projShow(p.id); } }, false);
  const origHome = renderProjects;
  renderProjects = function () { origHome(); const sp = document.getElementById('slAddStoreL'); if (sp && !openProj) sp.remove();
    document.querySelectorAll('#projList [data-proj]').forEach(b => { const p = S.projects.find(x => x.id === b.dataset.proj); if (!p || b.querySelector('.sl-dates')) return;
      const s = document.createElement('span'); s.className = 'small muted sl-dates'; s.style.display = 'block';
      s.textContent = (p.shop ? '🛒 ' : '') + (p.created ? 'Started ' + nice(day(p.created)) : '') + (p.due ? ' · Due ' + nice(p.due) : ''); b.appendChild(s); });
    const row = $('projNew') && $('projNew').parentElement; if (ok && row && !document.getElementById('slHomeBtn')) { const b = document.createElement('button'); b.id = 'slHomeBtn'; b.className = 'big'; b.type = 'button'; b.textContent = '📨 Shared lists'; b.onclick = () => SLX.open(); row.appendChild(b); } };
  // keep the store picker away from ordinary lists
  const origBack = $('projBack').onclick; $('projBack').onclick = e => { const sp = document.getElementById('slAddStoreL'); if (sp) sp.remove(); return origBack && origBack(e); };

  // ---------- 📄 upload a list Claude made (Word or text file) into + Add from Claude ----------
  const pt = document.getElementById('pasteText');
  if (pt && !document.getElementById('pasteFile')) { const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<label class="btn" for="pasteFile" style="cursor:pointer">📄 Upload a file instead</label><input type="file" id="pasteFile" accept="${typeof docxText === 'function' ? '.docx,' : ''}.txt,.md,.csv,text/plain" class="hidden"><span class="small muted">Claude can give you the list as a file (${typeof docxText === 'function' ? 'Word or text' : 'a text file'}). Save it, then upload it here. Each line becomes one to-do.</span>`;
    (pt.closest('label') || pt).after(row);
    document.getElementById('pasteFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try { const txt = /\.docx$/i.test(f.name) && typeof docxText === 'function' ? await docxText(await f.arrayBuffer()) : await f.text();
        pt.value = /^\s*title\s*:/i.test(txt) ? txt : 'Title: ' + f.name.replace(/\.[^.]+$/, '') + '\n' + txt; if (typeof pastePreview === 'function') pastePreview(); }
      catch (x) { if (typeof toast === 'function') toast("Couldn't read that file. Open it, copy all the words and paste them instead.", 6000); } }; }

  // ---------- ✅ To-dos ▾ on the top bar (every copy) ----------
  let unread = 0;
  function openMain() { if (typeof tbGo === 'function') return tbGo('projects', 'todos'); go('projects'); setTimeout(() => { const c = $('todoAll'); if (c) c.scrollIntoView({block: 'start'}); }, 60); }
  function drawTb(n) { if (n != null) unread = n; const nav = document.querySelector('.tabs'); if (!nav) return;
    let b = document.getElementById('slTbBtn'); if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'slTbBtn'; b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); b.onclick = e => { e.stopPropagation(); menu(); }; }
    const today_ = nav.querySelector('button[data-tab="today"]'); if (b.parentElement !== nav || b.previousElementSibling !== today_) { if (today_) today_.after(b); else nav.prepend(b); }
    if (!document.getElementById('slTbCss')) { const st = document.createElement('style'); st.id = 'slTbCss'; st.textContent = '@media (max-width: 900px){#slTbBtn .sl-tbw{display:none}}'; document.head.appendChild(st); }
    b.setAttribute('aria-label', 'To-dos' + (unread ? ', ' + unread + ' new' : '')); b.innerHTML = '✅<span class="sl-tbw"> To-dos</span> ▾' + (unread ? ` <span class="sl-new" style="background:var(--bad,#b42318);color:#fff;border-radius:8px;padding:0 .35rem;font-size:.8rem">${unread} new</span>` : ''); b.title = 'My main to-do list, shared lists and every list'; }
  function menu() { let m = document.getElementById('slTbMenu'); const b = document.getElementById('slTbBtn');
    if (m) { m.remove(); b.setAttribute('aria-expanded', 'false'); return; }
    m = document.createElement('div'); m.id = 'slTbMenu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'To-do lists');
    const r = b.getBoundingClientRect(); m.style.cssText = `position:fixed;top:${Math.round(r.bottom + 4)}px;left:${Math.round(Math.max(6, Math.min(r.left, innerWidth - 300)))}px;z-index:8000;min-width:260px;max-width:92vw;max-height:70vh;overflow:auto;background:var(--card,#fff);color:var(--text,#14232b);border:2px solid var(--line,#b9d3e1);border-radius:12px;padding:.35rem;box-shadow:0 8px 30px rgba(0,0,0,.25);display:grid;gap:.2rem`;
    const lists = S.projects.map(p => { const left = (p.items || []).filter(i => !i.sect && !i.done).length; return [p.id, (p.shop ? '🛒 ' : '📋 ') + p.title + ' (' + left + ' left)']; });
    m.innerHTML = '<button type="button" role="menuitem" data-m="main"><b>✅ All my to-dos (main list)</b></button>' + (ok ? `<button type="button" role="menuitem" data-m="shared">📨 Shared lists${unread ? ' (' + unread + ' new)' : ''}</button>` : '')
      + lists.map(([id, t]) => `<button type="button" role="menuitem" data-m="list" data-id="${esc(id)}">${esc(t)}</button>`).join('') + '<button type="button" role="menuitem" data-m="new">➕ Make a new list</button>';
    m.querySelectorAll('button').forEach(x => { x.style.cssText = 'text-align:left;min-height:44px;font:inherit;border:0;border-radius:8px;background:transparent;color:inherit;padding:.35rem .6rem;cursor:pointer'; x.onmouseenter = () => x.style.background = 'var(--brand-soft,#e3f0f5)'; x.onmouseleave = () => x.style.background = 'transparent';
      x.onclick = () => { m.remove(); b.setAttribute('aria-expanded', 'false'); const k = x.dataset.m;
        if (k === 'main') openMain(); else if (k === 'shared') SLX.open(); else if (k === 'new') { go('projects'); setTimeout(() => $('projNew').click(), 60); } else { go('projects'); setTimeout(() => projShow(x.dataset.id), 60); } }; });
    document.body.appendChild(m); b.setAttribute('aria-expanded', 'true'); const first = m.querySelector('button'); if (first) first.focus();
    m.addEventListener('keydown', e => { const bs = [...m.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
      if (e.key === 'Escape') { m.remove(); b.setAttribute('aria-expanded', 'false'); b.focus(); } else if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); } }); }
  document.addEventListener('click', e => { const m = document.getElementById('slTbMenu'); if (m && !m.contains(e.target)) { m.remove(); const b = document.getElementById('slTbBtn'); if (b) b.setAttribute('aria-expanded', 'false'); } });
  if (typeof tbApply === 'function') { const o = tbApply; tbApply = function () { o.apply(this, arguments); drawTb(); }; }
  // ---------- Setup › 👪 My group and trusted people (Eric 2026-12-21: create your own group in Setup, every copy) ----------
  (function () { const tab = document.getElementById('tab-setup'); if (!ok || !tab || document.getElementById('slSetupCard')) return;
    const c = document.createElement('div'); c.className = 'card stack'; c.id = 'slSetupCard';
    c.innerHTML = '<h2 style="margin:0">👪 My group and trusted people</h2><p class="small">Create your own group (a family or a team) or link one person you trust, then send each other to-do lists, like a shopping list. Everyone in a group sees the same lists and chat.</p><div class="row"><button type="button" class="primary" id="slSetupGo">👪 Set up my group</button><button type="button" id="slSetupLists">📨 Shared lists</button></div>';
    const after = tab.querySelector('.subnav'); if (after) after.after(c); else tab.prepend(c);
    document.getElementById('slSetupGo').onclick = () => SLX.open({name: 'people'}); document.getElementById('slSetupLists').onclick = () => SLX.open(); })();
  drawTb(ok ? SLX.unread() : 0);
  // Opened from another page with #…sl=<list id> (open that list) or #…slopen=1 (open Shared lists).
  const h = /[#&]sl=([\w-]+)/.exec(location.hash), so = /[#&]slopen=1/.test(location.hash);
  if (h) setTimeout(() => { go('projects'); setTimeout(() => projShow(h[1]), 80); }, 400); else if (so && ok) setTimeout(() => SLX.open(), 400);
})();

/* ===================== 📨 Shared lists and ✅ To-dos on the top bar, Paulina's Study Buddy page (Eric 2026-12-21) =====================
 Paulina's to-do lists live in her Health Monitor (health/?who=paulina, hm_paulina_state). This page uses the same
 shared-lists engine and the SAME saved links and copy as her Health Monitor (hm_paulina_trust), so a list sent to her
 is announced here too ("Incoming to-do list"), and she can send one from here. Put in by tools/patch_share_lists.py
 --glue tools/share_lists/glue_study.js (source of the engine: gregs-study-buddy tools/share_lists/sharelists.js). */
(function () {
  const WHO = typeof TD_WHO === 'string' ? TD_WHO : 'paulina', P = 'hm_' + WHO + '_', SLX = window.ShareLists;
  const st = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const hm = () => { try { return JSON.parse(st(P + 'state') || '{}') || {}; } catch (e) { return {}; } };
  const lists = () => (hm().projects || []).filter(p => p && p.id);
  const nm = () => ((hm().profile || {}).name) || WHO.charAt(0).toUpperCase() + WHO.slice(1);
  const hmUrl = h => 'health/?who=' + WHO + '#w=projects' + (h || '');
  const openHm = h => { const u = hmUrl(h); let w = null; if (!(typeof HM_PHONE !== 'undefined' && HM_PHONE)) { try { w = window.open(u, 'hm-' + WHO + '-health'); } catch (e) {} } if (!w) location.href = u; else try { w.focus(); } catch (e) {} };
  const ok = !!SLX && SLX.init({
    cfg: typeof SYNC_CFG !== 'undefined' ? SYNC_CFG : null, get: st, set: put,
    linksKey: P + 'trust', cacheKey: 'sharedlists_cache_' + P, seenKey: 'sharedlists_seen_' + P,
    myName: nm, defaultStores: [],
    localLists: () => lists().map(p => ({id: p.id, title: p.title, items: (p.items || []).filter(i => !i.sect).map(i => ({text: i.text, store: i.store || '', done: !!i.done}))})),
    copyToMine: l => { if (typeof tdRead !== 'function') throw new Error('open your Health Monitor to copy it'); const o = tdRead(); if (!o) throw new Error("your lists can't be read here");
      const t = new Date().toISOString(), id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const p = {id: id(), title: l.title, shop: l.items.some(i => i.store), created: (l.day || t.slice(0, 10)) + 'T12:00:00', due: l.day || null, items: l.items.map(i => ({id: id(), text: i.text, store: i.store || '', done: !!i.done, added: t}))};
      o.projects.unshift(p); tdSave(o, p); if (typeof tdDraw === 'function') tdDraw(); },
    speak: t => typeof speak === 'function' ? speak(t) : false,
    // Setup › 🔊 Speech and alerts › "Say when someone sends me a list" (sb_speech 'shared', starts off) is the one switch for this,
    // once that page has the switch; until then the Shared lists window keeps its own switch (also starts off)
    sayAlert: typeof window.sbSayAlert === 'function' && document.getElementById('spShared') ? t => window.sbSayAlert('shared', t) : null,
    alertOn: typeof window.sbSayAlert === 'function' && document.getElementById('spShared') ? () => { try { return !!JSON.parse(localStorage.getItem('sb_speech') || '{}').shared; } catch (e) { return false; } } : null,
    onBadge: n => drawTb(n)});
  let unread = 0;
  function drawTb(n) { if (n != null) unread = n; const nav = document.querySelector('.tabs'); if (!nav) return;
    let b = document.getElementById('slTbBtn'); if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'slTbBtn'; b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); b.onclick = e => { e.stopPropagation(); menu(); }; }
    const t = nav.querySelector('button[data-tab="today"]'); if (b.parentElement !== nav || b.previousElementSibling !== t) { if (t) t.after(b); else nav.prepend(b); }
    if (!document.getElementById('slTbCss')) { const st = document.createElement('style'); st.id = 'slTbCss'; st.textContent = '@media (max-width: 900px){#slTbBtn .sl-tbw{display:none}}'; document.head.appendChild(st); }
    b.setAttribute('aria-label', 'To-dos' + (unread ? ', ' + unread + ' new' : '')); b.innerHTML = '✅<span class="sl-tbw"> To-dos</span> ▾' + (unread ? ` <span style="background:var(--bad,#b42318);color:#fff;border-radius:8px;padding:0 .35rem;font-size:.8rem">${unread} new</span>` : ''); b.title = 'My main to-do list, shared lists and every list'; }
  function close(m, b) { m.remove(); b.setAttribute('aria-expanded', 'false'); }
  function menu() { let m = document.getElementById('slTbMenu'); const b = document.getElementById('slTbBtn'); if (m) return close(m, b);
    m = document.createElement('div'); m.id = 'slTbMenu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'To-do lists');
    const r = b.getBoundingClientRect(); m.style.cssText = `position:fixed;top:${Math.round(r.bottom + 4)}px;left:${Math.round(Math.max(6, Math.min(r.left, innerWidth - 300)))}px;z-index:8000;min-width:260px;max-width:92vw;max-height:70vh;overflow:auto;background:var(--card,#fff);color:var(--text,#14232b);border:2px solid var(--line,#b9d3e1);border-radius:12px;padding:.35rem;box-shadow:0 8px 30px rgba(0,0,0,.25);display:grid;gap:.2rem`;
    const e = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    m.innerHTML = '<button type="button" role="menuitem" data-m="main"><b>✅ All my to-dos (main list)</b></button>' + (ok ? `<button type="button" role="menuitem" data-m="shared">📨 Shared lists${unread ? ' (' + unread + ' new)' : ''}</button>` : '')
      + lists().map(p => `<button type="button" role="menuitem" data-m="list" data-id="${e(p.id)}">${p.shop ? '🛒' : '📋'} ${e(p.title)} (${(p.items || []).filter(i => !i.sect && !i.done).length} left)</button>`).join('') + '<button type="button" role="menuitem" data-m="new">➕ Make a new list</button>';
    m.querySelectorAll('button').forEach(x => { x.style.cssText = 'text-align:left;min-height:44px;font:inherit;border:0;border-radius:8px;background:transparent;color:inherit;padding:.35rem .6rem;cursor:pointer'; x.onmouseenter = () => x.style.background = 'var(--brand-soft,#eee)'; x.onmouseleave = () => x.style.background = 'transparent';
      x.onclick = () => { close(m, b); const k = x.dataset.m; if (k === 'main') openHm('&p=todos'); else if (k === 'shared') SLX.open(); else if (k === 'list') openHm('&sl=' + x.dataset.id);
        else { if (typeof showTab === 'function') showTab('today'); const mk = document.getElementById('tdMake'); if (mk) { mk.click(); mk.scrollIntoView({block: 'center'}); } } }; });
    document.body.appendChild(m); b.setAttribute('aria-expanded', 'true'); const f = m.querySelector('button'); if (f) f.focus();
    m.addEventListener('keydown', ev => { const bs = [...m.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
      if (ev.key === 'Escape') { close(m, b); b.focus(); } else if (ev.key === 'ArrowDown') { ev.preventDefault(); bs[(i + 1) % bs.length].focus(); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); } }); }
  document.addEventListener('click', ev => { const m = document.getElementById('slTbMenu'); if (m && !m.contains(ev.target)) close(m, document.getElementById('slTbBtn')); });
  if (typeof tbApply === 'function') { const o = tbApply; tbApply = function () { o.apply(this, arguments); drawTb(); }; }
  // a "📨 Shared lists" button on the Today to-do card
  const row = document.getElementById('tdAll'); if (ok && row && !document.getElementById('slTdBtn')) { const x = document.createElement('button'); x.id = 'slTdBtn'; x.type = 'button'; x.textContent = '📨 Shared lists'; x.onclick = () => SLX.open(); row.after(x); }
  // ---------- Setup › 👪 My group and trusted people (Eric 2026-12-21: create your own group in Setup, every copy) ----------
  (function () { const tab = document.getElementById('tab-setup'); if (!ok || !tab || document.getElementById('slSetupCard')) return;
    const c = document.createElement('div'); c.className = 'card stack'; c.id = 'slSetupCard';
    c.innerHTML = '<h2 style="margin:0">👪 My group and trusted people</h2><p class="small">Create your own group (a family or a team) or link one person you trust, then send each other to-do lists, like a shopping list. Everyone in a group sees the same lists and chat.</p><div class="row"><button type="button" class="primary" id="slSetupGo">👪 Set up my group</button><button type="button" id="slSetupLists">📨 Shared lists</button></div>';
    const after = tab.querySelector('.subnav'); if (after) after.after(c); else tab.prepend(c);
    document.getElementById('slSetupGo').onclick = () => SLX.open({name: 'people'}); document.getElementById('slSetupLists').onclick = () => SLX.open(); })();
  drawTb(ok ? SLX.unread() : 0);
})();

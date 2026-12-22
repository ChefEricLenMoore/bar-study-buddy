/* 🌤 Opens the weather screen (tools/weather/) from any button or link with data-wx. It opens beside the app, so the app's own
   timers, alarm clock and glucose or medicine alerts keep running. data-wx="" finds the page itself; or give its address. */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-wx]'); if (!b) return;
  e.preventDefault();
  let url = b.dataset.wx;
  if (!url) {
    const here = new URL(/^https?:$/.test(location.protocol) ? location.href : HOME_URL);   // a copy kept as a file uses the page online
    url = here.origin + here.pathname.replace(/(demo\/)?(health\/)?(v\/)?[^/]*$/, '') + 'weather/' + (/\/demo\//.test(here.pathname) ? '?demo=1' : '');
  }
  const menu = document.getElementById('appMenu'), mb = document.getElementById('appMenuBtn');
  if (menu && menu.contains(b)) { menu.classList.add('hidden'); if (mb) mb.setAttribute('aria-expanded', 'false'); }
  const w = window.open(url, 'weatherScreen');
  if (w) { try { w.focus(); } catch (err) { /* it is open */ } } else location.href = url;
});

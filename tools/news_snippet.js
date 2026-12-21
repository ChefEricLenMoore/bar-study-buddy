/* 📰 Daily news in Speech and alerts (Eric 2026-12-21): each person ticks a mix of subjects and adds their own.
   Free Google News feeds, no AI, no cost. A few short headlines, one per message. Off until switched on.
   Needs: NEWS_GET() prefs, NEWS_SAVE(patch), NEWS_APPLY(utterance), NEWS_SHORT(text), NEWS_LOCAL (a same-site /api/news, or '') */
const NEWS_TOPICS = [['top', 'Top stories', ''], ['us', 'U.S.', 'NATION'], ['world', 'World', 'WORLD'], ['ai', 'AI (artificial intelligence)', '?artificial intelligence'],
  ['tech', 'Technology', 'TECHNOLOGY'], ['science', 'Science', 'SCIENCE'], ['health', 'Health', 'HEALTH'], ['diabetes', 'Diabetes and heart health', '?diabetes OR "blood pressure" research'],
  ['business', 'Business', 'BUSINESS'], ['money', 'Money and saving', '?personal finance'], ['sports', 'Sports', 'SPORTS'], ['ent', 'Entertainment', 'ENTERTAINMENT'],
  ['politics', 'Politics', '?politics'], ['education', 'Education and college', '?education college students'], ['food', 'Food and cooking', '?food cooking chefs'], ['travel', 'Travel', '?travel']];
const NEWS_Q = '&hl=en-US&gl=US&ceid=US:en';
function newsUrl(code){ if (!code) return 'https://news.google.com/rss?' + NEWS_Q.slice(1);
  if (code[0] === '?') return 'https://news.google.com/rss/search?q=' + encodeURIComponent(code.slice(1) + ' when:1d') + NEWS_Q;
  return 'https://news.google.com/rss/headlines/section/topic/' + code + '?' + NEWS_Q.slice(1); }
async function newsFeed(url){
  const tries = NEWS_LOCAL ? [[NEWS_LOCAL + '?url=' + encodeURIComponent(url), 'xml']] : [['https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(url), 'json'], ['https://api.allorigins.win/raw?url=' + encodeURIComponent(url), 'xml']];
  for (const [u, kind] of tries) { try { const r = await fetch(u); if (!r.ok) continue;
    if (kind === 'json') { const j = await r.json(); if (j && j.items) return j.items.map(x => x.title); continue; }
    const doc = new DOMParser().parseFromString(await r.text(), 'text/xml'); const t = [...doc.querySelectorAll('item > title')].map(x => x.textContent); if (t.length) return t; } catch(e) {} }
  return []; }
const newsClean = t => String(t || '').replace(/\s+-\s+[^-]{2,40}$/, '').replace(/\s+/g, ' ').trim();   // drop " - Source name"
async function newsHeadlines(){ const c = NEWS_GET(), want = (c.newsTopics && c.newsTopics.length) ? c.newsTopics : ['top'], n = +c.newsN || 5;
  const codes = NEWS_TOPICS.filter(t => want.includes(t[0])).map(t => t[2]);
  String(c.newsOwn || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 5).forEach(x => codes.push('?' + x));
  const lists = await Promise.all(codes.map(cd => newsFeed(newsUrl(cd)))), out = [], seen = new Set();
  for (let i = 0; out.length < n && i < 30; i++) lists.forEach(l => { const h = l[i] && newsClean(l[i]); if (h && out.length < n && !seen.has(h.toLowerCase())) { seen.add(h.toLowerCase()); out.push(h); } });
  return out; }
async function newsRead(msgEl){ if (msgEl) msgEl.textContent = 'Getting the news…'; const hs = await newsHeadlines();
  if (!hs.length) { if (msgEl) msgEl.textContent = "Couldn't get the news right now. Check the internet and try again."; return false; }
  if (msgEl) msgEl.textContent = '✓ ' + hs.length + ' headlines.';
  const c = NEWS_GET();
  if (c.pop && 'Notification' in window && Notification.permission === 'granted') { try { new Notification('Today\'s news', {body: hs.slice(0, 3).join('\n')}); } catch(e) {} }
  if (!c.on && msgEl == null) return true;
  try { speechSynthesis.cancel(); ['Here is your news.'].concat(hs.map(h => NEWS_SHORT(h.replace(/[.!?]*$/, '.')))).forEach(t => { const u = new SpeechSynthesisUtterance(t); NEWS_APPLY(u); speechSynthesis.speak(u); }); } catch(e) {}
  return true; }
function newsMount(){ const box = document.getElementById('spNewsTopics'); if (!box || box.dataset.ready) return; box.dataset.ready = '1'; const c = NEWS_GET(), on = (c.newsTopics && c.newsTopics.length) ? c.newsTopics : ['top'];
  box.innerHTML = NEWS_TOPICS.map(([id, label]) => `<label class="chk"><input type="checkbox" data-news="${id}"${on.includes(id) ? ' checked' : ''}> ${label}</label>`).join('');
  box.querySelectorAll('[data-news]').forEach(b => b.addEventListener('change', () => NEWS_SAVE({newsTopics: [...box.querySelectorAll('[data-news]:checked')].map(x => x.dataset.news)})));
  const own = document.getElementById('spNewsOwn'), num = document.getElementById('spNewsN'), sw = document.getElementById('spNews'), now = document.getElementById('spNewsNow'), msg = document.getElementById('spNewsMsg');
  own.value = c.newsOwn || ''; own.addEventListener('change', () => NEWS_SAVE({newsOwn: own.value.trim()}));
  num.value = String(c.newsN || 5); num.addEventListener('change', () => NEWS_SAVE({newsN: +num.value}));
  sw.checked = !!c.news; sw.addEventListener('change', () => { NEWS_SAVE({news: sw.checked}); msg.textContent = sw.checked ? '✓ On. The news is read once a day, when the app first opens.' : 'Off.'; });
  now.addEventListener('click', () => newsRead(msg)); }
function newsDaily(dayKey){ const c = NEWS_GET(); if (!c.news || !(c.on || c.pop)) return; const d = new Date().toDateString(); try { if (localStorage.getItem(dayKey) === d) return; localStorage.setItem(dayKey, d); } catch(e) { return; } newsRead(null); }

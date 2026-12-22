// Two-person test for 📨 Shared lists (Eric 2026-12-21). Made-up people and a fake storage server: nothing goes online.
// Usage: node tools/share_lists_test.mjs site site-jacen     (or any two built copies; a copy may be "dir@start@prefix")
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [A, B] = (process.argv.slice(2).length ? process.argv.slice(2) : ['site', 'site-jacen']).map(s => { const [d, start = '', pfx = ''] = s.split('@'); return {root: resolve(d), start, pfx}; });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
function serve(root) { return new Promise(ok => { const s = createServer(async (req, res) => { const p = decodeURIComponent(new URL(req.url || '/', 'http://x').pathname), f = normalize(join(root, p.endsWith('/') ? p + 'index.html' : p));
  if (!f.startsWith(root) || !existsSync(f)) return void res.writeHead(404).end(); res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' }).end(await readFile(f)); }).listen(0, () => ok('http://127.0.0.1:' + s.address().port + '/')); }); }
const docs = new Map(); let clock = 0;
async function fake(route) { const req = route.request(), u = new URL(req.url()), path = u.pathname;
  if (req.method() === 'GET') { const d = docs.get(path); return d ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) }) : route.fulfill({ status: 404, body: '{}' }); }
  if (req.method() === 'PATCH') { const cur = docs.get(path), want = u.searchParams.get('currentDocument.updateTime'), none = u.searchParams.get('currentDocument.exists') === 'false';
    if ((none && cur) || (want && (!cur || cur.updateTime !== want))) return route.fulfill({ status: 400, body: 'FAILED_PRECONDITION' });
    const f = JSON.parse(req.postData() || '{}').fields; if (!/^[0-9a-f]{64}$/.test(path.split('/').pop())) problems.push('slot name is not a 64-character hash: ' + path);
    if (Object.keys(f).some(k => !['v', 'at', 'd', 'iv', 'moved'].includes(k))) problems.push('a field the storage rules refuse: ' + Object.keys(f));
    const d = { name: path, fields: f, updateTime: new Date(Date.UTC(2026, 0, 1) + ++clock).toISOString() }; docs.set(path, d); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) }); }
  return route.fulfill({ status: 405 }); }
const problems = [], results = []; const check = (c, m) => { results.push((c ? '✔ ' : '✘ ') + m); if (!c) problems.push(m); };
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
async function person(cp, name, quiet) { const base = await serve(cp.root), ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  await ctx.route('https://firestore.googleapis.com/**', fake); await ctx.route(u => !u.href.startsWith(base) && !u.href.startsWith('https://firestore.googleapis.com/'), r => r.abort());
  await ctx.addInitScript(() => { window.__said = []; window.speechSynthesis.speak = u => window.__said.push(u.text); localStorage.setItem('sharedlists_voice', '1'); });
  const page = await ctx.newPage(); page.on('pageerror', e => problems.push(name + ': page error: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) problems.push(name + ': console error: ' + m.text()); });
  await page.goto(base + cp.start, { waitUntil: 'load' }); await page.waitForFunction(() => window.ShareLists && typeof S !== 'undefined');
  await page.evaluate(n => { document.querySelectorAll('#termsModal,#newsModal,#wtsModal,#instPage').forEach(e => e.classList.add('hidden')); if (S.profile) S.profile.name = n; }, name);
  // turn on Setup › Speech and alerts › "Say when someone sends me a list" (it starts off), the app's own way
  if (!quiet) await page.evaluate(() => { if (typeof SP === 'object' && SP.save) SP.save({on: true, shared: true}); else if (typeof spGet === 'function' && typeof SP_KEY !== 'undefined') ls.set(SP_KEY, JSON.stringify(Object.assign(spGet(), {on: true, shared: true})));
    else if (typeof window.sbSpeechSet === 'function') window.sbSpeechSet({on: true, shared: true}); });
  page.who = await page.evaluate(() => (typeof HMP_NAME === 'string' && HMP_NAME) || S.profile.name);
  return page; }
const pat = await person(A, 'Pat'), sam = await person(B, 'Sam');
// top bar
check(await pat.$('#slTbBtn') !== null, 'the top bar has ✅ To-dos');
await pat.click('#slTbBtn'); const menu = await pat.textContent('#slTbMenu');
check(/All my to-dos \(main list\)/.test(menu) && /Shared lists/.test(menu) && /Make a new list/.test(menu), 'its menu has the main list, shared lists and Make a new list');
await pat.keyboard.press('Escape');
// link two people
await pat.evaluate(() => ShareLists.open({name: 'people'})); await pat.click('[data-act=invite]');
await pat.waitForSelector('#slCard .sl-code'); const code = (await pat.textContent('#slCard .sl-code')).replace(/\D/g, '');
check(/^\d{6}$/.test(code), 'Pat sees a 6-number code');
await sam.evaluate(() => ShareLists.open({name: 'people'})); await sam.fill('#slJoin', code); await sam.click('[data-act=join]');
await pat.waitForSelector('[data-act=allow]', { timeout: 15000 }); check((await pat.textContent('#slCard')).includes(sam.who), 'Pat is asked to allow Sam by name');
await pat.click('[data-act=allow]');
await sam.waitForFunction(() => ShareLists.people().length === 1, null, { timeout: 15000 });
check(await pat.evaluate(() => ShareLists.people()[0].name) === sam.who && await sam.evaluate(() => ShareLists.people()[0].name) === pat.who, 'both are linked, each sees the other by name');
check(await pat.evaluate(() => JSON.parse(localStorage.getItem((typeof PFX === 'string' ? PFX : 'gsb_') + 'trust')).links[0].id) === await sam.evaluate(() => JSON.parse(localStorage.getItem((typeof PFX === 'string' ? PFX : 'gsb_') + 'trust')).links[0].id), 'both worked out the same secret');
check([...docs.values()].every(d => !/Milk|Pat|Sam/.test(JSON.stringify(d.fields.d)) || d.fields.iv.stringValue === 'trust' || d.fields.iv.stringValue === ''), 'the storage holds no readable list words');
// stores + send a pasted list (like a Facebook message)
await pat.evaluate(() => ShareLists.setStores(['WinCo', 'Walmart']));
await pat.evaluate(() => ShareLists.open({name: 'send'}));
await pat.fill('#slTitle', 'Shopping for Saturday'); await pat.fill('#slText', 'Walmart:\nPaper towels\nWinCo:\n- Milk\n- Eggs\nBread');
await pat.click('[data-act=send]'); await pat.waitForSelector('.sl-it');
check(await docs.size > 0 && [...docs.values()].every(d => !/Milk/.test(JSON.stringify(d.fields))), 'the list is locked before it is stored (no "Milk" in storage)');
const heads = await pat.$$eval('#slCard h3', h => h.map(x => x.textContent));
check(heads[0].includes('WinCo') && heads[1].includes('Walmart'), 'the list is sorted by store in My stores order (' + heads.slice(0, 2).join(', ') + ')');
// Sam gets it with a spoken alert
await sam.evaluate(() => ShareLists.close()); await sam.evaluate(() => ShareLists.sync('test'));
await sam.waitForFunction(() => __said.some(t => /Incoming to-do list/.test(t)), null, { timeout: 10000 });
check((await sam.evaluate(() => __said.join(' | '))).includes('Incoming to-do list from ' + pat.who + '.'), 'Sam hears "Incoming to-do list from Pat."');
check(await sam.$('#slBanner') !== null, 'Sam sees a banner with Open it');
check((await sam.textContent('#slTbBtn')).includes('1 new'), 'Sam\'s top bar says 1 new');
await sam.click('#slBanner [data-sl=open]'); await sam.waitForSelector('.sl-it');
// both edit at the same time: Sam ticks Milk, Pat adds Butter
await sam.click('.sl-it:has-text("Milk") input[type=checkbox]');
await pat.fill('#slAdd', 'Butter'); await pat.selectOption('#slAddStore', 'WinCo'); await pat.click('[data-act=additem]');
await pat.waitForTimeout(1500); await sam.waitForTimeout(500);
await pat.evaluate(() => ShareLists.sync('t')); await sam.evaluate(() => ShareLists.sync('t')); await pat.evaluate(() => ShareLists.sync('t'));
const state = async p => p.evaluate(() => { const l = ShareLists.lists()[0].list; return Object.values(l.items).filter(i => !i.del).map(i => i.text + (i.done ? '✓' : '')).sort().join(','); });
const ps = await state(pat), ss = await state(sam);
check(ps === ss && ps.includes('Milk✓') && ps.includes('Butter'), 'two people changing the list at once lose nothing (' + ps + ')');
await sam.evaluate(() => { const x = ShareLists.lists()[0]; ShareLists.open({name: 'list', K: x.link.id, id: x.list.id}); });
check(await sam.$('.sl-it.sl-done:has-text("Milk")') !== null, 'a ticked item gets a line through it');
// chat
await sam.fill('#slSay', 'Which bread?'); await sam.click('[data-act=chat]'); await sam.waitForTimeout(1200);
await pat.evaluate(() => ShareLists.close()); await pat.evaluate(() => ShareLists.sync('t'));
await pat.waitForFunction(() => __said.some(t => /New message from/.test(t)), null, { timeout: 8000 }).catch(() => {});
check((await pat.evaluate(() => __said.join(' | '))).includes('New message from ' + sam.who + '.'), 'Pat hears there is a new message about the list');
// local lists: shopping by store + dates + copy to mine
await sam.evaluate(() => { const x = ShareLists.lists()[0]; ShareLists.open({name: 'list', K: x.link.id, id: x.list.id}); });
await sam.click('[data-act=copy]'); await sam.evaluate(() => ShareLists.close());
const pid = await sam.evaluate(() => S.projects[0].id);
await sam.evaluate(id => { go('projects'); projShow(id); }, pid);
check(await sam.isChecked('#slShop') && (await sam.$$eval('#projItems .sect', s => s.map(x => x.textContent))).some(t => t.includes('WinCo')), 'a copied list is a shopping list grouped by store');
await sam.fill('#slStarted', '2026-12-01'); await sam.dispatchEvent('#slStarted', 'change'); await sam.fill('#slDue', '2026-12-24'); await sam.dispatchEvent('#slDue', 'change');
check(await sam.evaluate(id => { const p = S.projects.find(x => x.id === id); return p.created.startsWith('2026-12-01') && p.due === '2026-12-24'; }, pid), 'a list keeps its picked Started date and its Due date');
await sam.click('#projBack'); check((await sam.textContent('#projList')).includes('Due Dec 24, 2026'), 'the list card shows its dates');
// paste a file
check(await sam.$('#pasteFile') !== null, '+ Add from Claude has Upload a file');
// spoken alerts start off (Eric's rule); the switch turns them on
check(await sam.evaluate(() => typeof spGet !== 'function' || (spGet().shared === true)), 'the spoken alert is on through Speech and alerts for this test (it starts off)');
check(await (await person(A, 'New', true)).evaluate(() => typeof spGet !== 'function' || spGet().shared === false), 'on a fresh install, Say when someone sends me a list starts off');
// 👪 a family group of three: Pat creates it in Setup, adds Sam and a third person; one list reaches everyone
await pat.evaluate(() => { go('setup'); }); check(await pat.$('#slSetupCard') !== null, 'Setup has 👪 My group and trusted people');
await pat.click('#slSetupGo'); await pat.fill('#slGroup', 'Our family'); await pat.click('[data-act=group]');
await pat.waitForSelector('#slCard .sl-code'); let gcode = (await pat.textContent('#slCard .sl-code')).replace(/\D/g, '');
await sam.evaluate(() => ShareLists.open({name: 'people'})); await sam.fill('#slJoin', gcode); await sam.click('[data-act=join]');
await pat.waitForSelector('[data-act=allow]', { timeout: 15000 }); check((await pat.textContent('#slCard')).includes('to join Our family'), 'Pat is asked to let Sam join Our family');
await pat.click('[data-act=allow]'); await sam.waitForFunction(() => ShareLists.people().some(p => p.group), null, { timeout: 15000 });
const kid = await person(A, 'Kim'); await kid.evaluate(() => localStorage.setItem('sharedlists_voice', '1'));
await pat.evaluate(() => ShareLists.open({name: 'people'})); await pat.click('#slCard [data-addto]');
await pat.waitForSelector('#slCard .sl-code'); gcode = (await pat.textContent('#slCard .sl-code')).replace(/\D/g, '');
await kid.evaluate(() => ShareLists.open({name: 'people'})); await kid.fill('#slJoin', gcode); await kid.click('[data-act=join]');
await pat.waitForSelector('[data-act=allow]', { timeout: 15000 }); await pat.click('[data-act=allow]');
await kid.waitForFunction(() => ShareLists.people().some(p => p.group), null, { timeout: 15000 });
const gid = async p => p.evaluate(() => ShareLists.people().find(x => x.group).id);
check((await gid(pat)) === (await gid(sam)) && (await gid(sam)) === (await gid(kid)), 'all three share one group');
const gK = await gid(sam);
await sam.evaluate(async K => { ShareLists.open({name: 'send', K}); }, gK); await sam.fill('#slTitle', 'Party supplies'); await sam.fill('#slText', 'Plates\nCups'); await sam.click('[data-act=send]'); await sam.waitForSelector('.sl-it');
await kid.evaluate(() => { window.__said = []; ShareLists.sync('t'); });
await kid.waitForFunction(() => __said.some(t => /Incoming to-do list/.test(t)), null, { timeout: 10000 }).catch(() => {});
check((await kid.evaluate(() => __said.join('|'))).includes('Incoming to-do list from ' + sam.who), 'the third person hears "Incoming to-do list from ' + sam.who + '"');
await pat.evaluate(() => ShareLists.sync('t')); await pat.waitForFunction(() => ShareLists.lists().some(x => x.list.title === 'Party supplies'), null, { timeout: 40000 }).catch(() => {});
check(await pat.evaluate(() => ShareLists.lists().some(x => x.list.title === 'Party supplies')), 'everyone in the group gets the list');
for (const r of results) console.log(r);
if (problems.length) { console.log('\nPROBLEMS:\n' + problems.join('\n')); process.exitCode = 1; } else console.log('\nAll shared-list checks passed.');
await browser.close(); process.exit();

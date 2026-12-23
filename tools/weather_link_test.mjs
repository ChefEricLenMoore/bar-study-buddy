// 🌤 The way to the weather screen, and back, in a built copy (Eric 2026-12-22). It opens beside the app, the app keeps running,
// and both still open with no internet: the saved copy of one never takes the place of the other. Runs before every upload.
// Use: node tools/weather_link_test.mjs <site folder> [--start health/ --who NAME] [--no-offline]
import { createServer } from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i < 0 ? '' : args.splice(i, 2)[1]; }, who = opt('who'), start = opt('start') + (who ? '?who=' + who : ''), offline = !args.includes('--no-offline'), root = path.resolve(args.filter(a => a !== '--no-offline')[0] || 'site');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, a) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.normalize(path.join(root, p));
  if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); a.end(fs.readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}/`;
let bad = 0; const ok = (yes, name) => { console.log((yes ? 'ok   ' : 'FAIL ') + name); if (!yes) bad++; };
const tries = process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }];
let b; for (const t of tries) { try { b = await chromium.launch(t); break; } catch (e) { /* the next browser */ } } if (!b) throw new Error('No Chrome-type browser found.');
const c = await b.newContext(), errs = []; await c.route(u => !u.href.startsWith(base), r => r.abort());
c.on('page', p => p.on('pageerror', e => errs.push(e.message)));
try {
  const app = await c.newPage(); await app.goto(base + start); await app.waitForFunction(() => document.querySelectorAll('[data-wx]').length > 1, null, { timeout: 30000 });
  { const have = fs.readFileSync(path.join(root, 'weather/index.html'), 'utf8'); for (const f of ['speech/speech.js', 'weather/forecast.js']) ok(have.includes(fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8').trim()), 'the weather screen holds the current ' + f); }
  await app.evaluate(() => { window.__alive = 1; });
  for (const [n, name] of [[0, 'the ▾ menu'], [1, 'the Speech and alerts card']]) {
    const [w] = await Promise.all([c.waitForEvent('page'), app.evaluate(i => document.querySelectorAll('[data-wx]')[i].click(), n)]); await w.waitForSelector('#backRow', { state: 'attached', timeout: 20000 });
    ok(/\/weather\/(\?demo=1)?$/.test(w.url()) && await w.evaluate(() => !!window.WeatherScreen), name + ' opens the weather screen');
    ok(await app.evaluate(() => window.__alive === 1), 'the app keeps running beside it');
    await Promise.all([w.waitForEvent('close'), w.evaluate(() => { document.getElementById('shut').click(); })]); ok(w.isClosed(), '✕ Close closes it and the app is still there');
  }
  const keys = await app.evaluate(() => Object.keys(localStorage).filter(k => /weather/.test(k))); ok(!/demo/.test(start) || keys.every(k => k.startsWith('demo:')), 'the preview copy keeps its choices apart');
  if (offline) {
    await app.evaluate(() => navigator.serviceWorker.ready); await app.reload(); await app.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
    const w = await c.newPage(); await w.goto(base + 'weather/?icon=1'); await w.waitForFunction(() => window.WeatherScreen); await w.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await w.reload(); await w.waitForFunction(() => navigator.serviceWorker.controller && window.WeatherScreen); await w.waitForTimeout(500);
    await new Promise(r => { server.close(r); server.closeAllConnections(); });
    await app.goto(base + start); ok(await app.evaluate(() => !window.WeatherScreen && !!document.querySelector('[data-wx]')), 'no internet: the app still opens as the app');
    await w.goto(base + 'weather/?icon=1'); ok(await w.evaluate(() => !!window.WeatherScreen), 'no internet: the weather screen still opens as the weather screen');
    await w.goto(base + 'weather/'); ok(await w.evaluate(() => !!window.WeatherScreen), 'no internet: also without its own icon');
  }
  ok(!errs.length, 'no errors ' + errs.join(' | '));
} catch (e) { ok(false, e.message); }
await b.close(); server.close(); console.log(bad ? bad + ' FAILED' : 'All good'); process.exit(bad ? 1 : 0);

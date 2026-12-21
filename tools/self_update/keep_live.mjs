// ↩ Go back (Eric 2026-12-21; the same file in every Study Buddy repo): keep the version that is online right now.
// Runs on Eric's laptop just before every upload (firebase.json predeploy), so the version people have been using
// stays reachable as v/<version>.html after the new one goes up. Keeps the newest 3 and writes versions.json (what
// "↩ Go back to version …" offers). Only versions that were really online are ever offered.
//
// Usage:  node tools/self_update/keep_live.mjs SITE_FOLDER WEB_ADDRESS
//   e.g.  node tools/self_update/keep_live.mjs site gregs-study-buddy.web.app
// In firebase.json give the address WITHOUT "https://": on Windows the Firebase CLI runs predeploy commands through
// cross-env-shell, which path-normalizes the whole line; a ":" makes Node prefix ".\" to it (so "node" is not found)
// and every "/" becomes "\". So the address is taken with or without https://, and "\" is read as "/".
// It never stops an upload: if the web address can't be reached, it keeps what it already has and says so.
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [dirArg, addrArg] = process.argv.slice(2);
let home = (addrArg || '').replace(/\\/g, '/');
if (home && !/^https?:\/\//i.test(home)) home = 'https://' + home.replace(/^\/+/, '');
if (home && !home.endsWith('/')) home += '/';
if (!dirArg || !/^https?:\/\/[^/]+\/.*$/.test(home)) { console.error('Usage: node tools/self_update/keep_live.mjs SITE_FOLDER WEB_ADDRESS'); process.exit(2); }
const dir = resolve(dirArg), vdir = join(dir, 'v'), KEEP = 3;
const VER = /APP_VERSION = '(\d+(?:\.\d+){0,3})'/;
const cmp = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const now = (VER.exec(readFileSync(join(dir, 'index.html'), 'utf8')) || [])[1];
if (!now || !existsSync(join(vdir, '.pin'))) { console.error('Build first: no version in ' + join(dir, 'index.html') + ' or no v/.pin.'); process.exit(2); }

try {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
  const r = await fetch(home + 'index.html?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal }); clearTimeout(t);
  const live = r.ok ? await r.text() : '';
  const v = (VER.exec(live) || [])[1];
  if (!v || !/<\/html>\s*$/i.test(live)) console.log('keep_live: the online page was not readable; keeping what is already here.');
  else if (cmp(v, now) >= 0) console.log('keep_live: version ' + v + ' is online (this upload is ' + now + '); nothing older to keep.');
  else if (existsSync(join(vdir, v + '.html'))) console.log('keep_live: version ' + v + ' is already kept.');
  else {
    const m = /<head[^>]*>/i.exec(live);
    if (!m) throw new Error('no <head> in the online page');
    const pin = readFileSync(join(vdir, '.pin'), 'utf8').split('"__V__"').join(JSON.stringify(v));
    writeFileSync(join(vdir, v + '.html'), live.slice(0, m.index + m[0].length) + '\n' + pin + live.slice(m.index + m[0].length));
    console.log('keep_live: kept version ' + v + ' (online now) as v/' + v + '.html for "Go back".');
  }
} catch (e) { console.log('keep_live: could not reach ' + home + ' (' + e.message + '); keeping what is already here.'); }

const kept = readdirSync(vdir).filter(f => /^\d+(\.\d+){0,3}\.html$/.test(f)).map(f => f.slice(0, -5)).filter(v => cmp(v, now) < 0).sort((a, b) => cmp(b, a));
for (const v of kept.slice(KEEP)) unlinkSync(join(vdir, v + '.html'));
writeFileSync(join(dir, 'versions.json'), JSON.stringify({ list: kept.slice(0, KEEP).map(v => ({ v, file: 'v/' + v + '.html' })) }));
console.log('keep_live: "Go back" offers ' + (kept.slice(0, KEEP).join(', ') || 'nothing yet') + '.');

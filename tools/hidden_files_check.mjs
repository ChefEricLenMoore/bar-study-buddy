// Stops an upload that would put hidden files online (.git, .github, .env ...).
// The whole repo folder is the "public" folder here, so only the "ignore" list in firebase.json keeps them out.
// Usage: node tools/hidden_files_check.mjs     (runs before every upload; firebase.json "predeploy")
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hosting = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf8')).hosting;
// the parts of a glob that the ignore list uses: "**/" any folders (or none), "**" anything, "*" within one name
const toRegex = g => new RegExp('^' + g.split(/(\*\*\/|\*\*|\*)/).map(p =>
  p === '**/' ? '(?:[^/]+/)*' : p === '**' ? '.*' : p === '*' ? '[^/]*' : p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('') + '$');

let bad = [], seen = 0;
for (const site of [hosting].flat()) {
  const ignore = (site.ignore || []).map(toRegex), pub = path.join(root, site.public);
  const kept = rel => !ignore.some(r => r.test(rel));
  const walk = (dir, hidden) => {
    for (const e of fs.readdirSync(path.join(pub, dir), { withFileTypes: true })) {
      if (e.name === 'node_modules') continue;
      const rel = dir ? dir + '/' + e.name : e.name, hid = hidden || e.name.startsWith('.');
      if (e.isDirectory()) walk(rel, hid);
      else if (hid) { seen++; if (kept(rel)) bad.push(site.target + ': ' + rel); }
    }
  };
  walk('', false);
  for (const rel of ['.git/HEAD', '.git/config', '.github/x.yml', '.env', 'health/.git/HEAD']) if (kept(rel)) bad.push(site.target + ': ' + rel + ' (would go online)');
}
if (bad.length) { console.error('STOP: hidden files would go online. Add them to "ignore" in firebase.json:\n' + bad.slice(0, 10).join('\n') + (bad.length > 10 ? '\n... ' + bad.length + ' in all' : '')); process.exit(1); }
console.log('No hidden files go online (' + seen + ' looked at).');

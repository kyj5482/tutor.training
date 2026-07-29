#!/usr/bin/env node
// Verifies every generated link resolves inside docs/ and stays RELATIVE.
// GitHub Pages serves this repo under /<repo>/, so an absolute "/foo" 404s there
// while looking fine locally — that class of bug has to be caught by a test.
const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, '..', '..', 'docs');

function walkFiles(dir, acc = []) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walkFiles(p, acc);
    else acc.push(p);
  }
  return acc;
}

if (!fs.existsSync(DIST)) {
  console.error('docs/ not built — run `node web/build.js` first');
  process.exit(1);
}

const files = walkFiles(DIST);
const pages = files.filter(f => f.endsWith('.html'));
const existing = new Set(files.map(f => path.relative(DIST, f).split(path.sep).join('/')));

const problems = [];
let checked = 0;

for (const page of pages) {
  const rel = path.relative(DIST, page).split(path.sep).join('/');
  const dir = path.posix.dirname(rel);
  const html = fs.readFileSync(page, 'utf8');
  const re = /(?:href|src)="([^"#]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    const raw = m[1];
    if (/^(https?:|mailto:|data:|javascript:)/i.test(raw)) continue;
    if (raw.startsWith('/')) { problems.push(`${rel} → "${raw}" is ABSOLUTE (breaks under /<repo>/)`); continue; }
    checked++;
    const target = path.posix.normalize(path.posix.join(dir, raw));
    if (target.startsWith('..')) { problems.push(`${rel} → "${raw}" escapes docs/ (${target})`); continue; }
    if (!existing.has(target)) problems.push(`${rel} → "${raw}" → ${target} DOES NOT EXIST`);
  }
}

// Every athlete's five tabs must exist and cross-link.
const NAV = ['index.html', 'calendar.html', 'progress.html', 'season.html', 'yearbook.html'];
for (const d of new Set([...existing].filter(p => /^athletes\/[^/]+\/index\.html$/.test(p)).map(p => path.posix.dirname(p)))) {
  for (const n of NAV) if (!existing.has(`${d}/${n}`)) problems.push(`${d} is missing tab page ${n}`);
}

console.log(`checked ${checked} relative links across ${pages.length} pages`);
if (problems.length) {
  console.error(`\n❌ ${problems.length} problem(s):`);
  for (const p of problems.slice(0, 40)) console.error('  ' + p);
  process.exit(1);
}
console.log('✅ every link is relative and resolves');

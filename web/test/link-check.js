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

// Every athlete's five app destinations must exist — the tab bar links to all of
// them from every screen, and the service worker precaches them by name.
const NAV = ['index.html', 'timer.html', 'log.html', 'progress.html', 'more.html'];
const athleteDirs = [...new Set([...existing].filter(p => /^athletes\/[^/]+\/index\.html$/.test(p)).map(p => path.posix.dirname(p)))];
for (const d of athleteDirs) {
  for (const n of NAV) if (!existing.has(`${d}/${n}`)) problems.push(`${d} is missing tab page ${n}`);
}
// Season plan and Yearbook moved under More; they are still real pages.
for (const d of athleteDirs) {
  for (const n of ['season.html', 'yearbook.html']) {
    if (!existing.has(`${d}/${n}`)) problems.push(`${d} is missing ${n} (linked from More)`);
  }
}

// ---------- the guided run needs its list ----------
//
// The run is painted INTO the step list: the clock runtime finds it by slug and
// date. A clock carrying a `steps` payload with no matching list on the page is a
// session with no controls and no visible current step — the athlete taps Start
// and nothing happens. Two lists is as bad: the runtime decorates the first and
// leaves the second frozen on the plan. Neither shows up as a broken link, so it
// is checked here, where the built HTML is already open.
for (const page of pages) {
  const rel = path.relative(DIST, page).split(path.sep).join('/');
  const html = fs.readFileSync(page, 'utf8');
  // The open tag runs over several lines and its data-steps payload is long, so
  // match to the end of the tag rather than assuming any particular spacing.
  // Attribute values are escaped, so the first ">" really is the tag's end.
  const clocks = [...html.matchAll(/<div class="clock[^"]*" data-clock[^>]*>/g)].map(m => m[0]);
  for (const tag of clocks) {
    if (!/data-steps=/.test(tag)) continue;
    const slug = (tag.match(/data-slug="([^"]+)"/) || [])[1];
    const date = (tag.match(/data-date="([^"]+)"/) || [])[1];
    if (!slug || !date) { problems.push(`${rel}: a clock with steps has no slug/date to pair a list with`); continue; }
    const lists = [...html.matchAll(new RegExp(`data-run-list data-slug="${slug}" data-date="${date}"`, 'g'))];
    if (lists.length !== 1) {
      problems.push(`${rel}: clock for ${slug}/${date} carries steps but the page has ${lists.length} matching step list(s) — the guided run needs exactly 1`);
    }
  }
  // Every row of a rendered list needs the slot the controls are injected into,
  // or the current step comes up with no buttons on it. Matched on the full
  // element, since the inlined clock runtime also mentions the attribute in the
  // selector it looks the slot up with.
  const rows = (html.match(/<li data-step="\d+">/g) || []).length;
  const slots = (html.match(/<div class="live" data-step-live><\/div>/g) || []).length;
  if (rows && slots !== rows) {
    problems.push(`${rel}: ${rows} step row(s) but ${slots} live slot(s) — every row needs one for its controls`);
  }
}

// ---------- PWA assets ----------
// An installable app is only installable if all four of these ship, and the
// manifest/SW paths are the one place a relative path is written by hand.
for (const f of ['manifest.webmanifest', 'sw.js', 'icons/icon.svg', 'icons/icon-maskable.svg']) {
  if (!existing.has(f)) problems.push(`missing PWA asset ${f}`);
}
if (existing.has('manifest.webmanifest')) {
  const mf = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.webmanifest'), 'utf8'));
  for (const key of ['start_url', 'scope']) {
    if (!String(mf[key]).startsWith('.')) problems.push(`manifest ${key} "${mf[key]}" is not relative (breaks under /<repo>/)`);
  }
  for (const ic of mf.icons || []) {
    checked++;
    if (!existing.has(ic.src)) problems.push(`manifest icon "${ic.src}" DOES NOT EXIST`);
  }
}
if (existing.has('sw.js')) {
  const sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  const shell = JSON.parse((sw.match(/var SHELL=(\[[^;]*\]);/) || [, '[]'])[1]);
  if (!shell.length) problems.push('sw.js precaches nothing — the app would not work offline');
  for (const u of shell) {
    checked++;
    if (u.startsWith('/')) { problems.push(`sw.js precaches ABSOLUTE "${u}"`); continue; }
    const t = u.replace(/^\.\//, '');
    if (t === '' || t.endsWith('/')) continue;         // './' is the directory index
    if (!existing.has(t)) problems.push(`sw.js precaches "${u}" → ${t} DOES NOT EXIST`);
  }
}

console.log(`checked ${checked} relative links across ${pages.length} pages`);
if (problems.length) {
  console.error(`\n❌ ${problems.length} problem(s):`);
  for (const p of problems.slice(0, 40)) console.error('  ' + p);
  process.exit(1);
}
console.log('✅ every link is relative and resolves');

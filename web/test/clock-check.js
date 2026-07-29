#!/usr/bin/env node
// Verifies the training clock's arithmetic — the part that becomes a permanent
// record in logs/<date>.md.
//
// There is no headless browser in this environment, so CLOCK_JS is run against a
// minimal stub of the handful of browser globals it touches. That is enough,
// because the interesting logic is pure: segments in, a frontmatter block out.
// A wrong duration here writes a wrong number into a kid's training history.
const { CLOCK_JS } = require('../lib/clock');

// ---------- browser stub ----------

const store = new Map();
const noop = () => {};
const el = () => ({
  dataset: {}, classList: { toggle: noop }, style: {}, hidden: false,
  textContent: '', value: '', innerHTML: '',
  querySelector: () => el(), querySelectorAll: () => [], addEventListener: noop,
});

const win = {
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  },
  addEventListener: noop,
  setInterval: noop,
  setTimeout: noop,
  confirm: () => true,
  matchMedia: () => ({ matches: false }),
  navigator: {},
  document: {
    addEventListener: noop,
    getElementById: () => null,
    querySelectorAll: () => [],
    querySelector: () => el(),
  },
};
win.window = win;

// The clock reads Date.now() and formats local wall-clock times; both are real here.
const runner = new Function('window', 'document', 'localStorage', 'navigator', 'setInterval', 'setTimeout', 'Date', CLOCK_JS);
runner(win, win.document, win.localStorage, win.navigator, win.setInterval, win.setTimeout, Date);

const K = win.ttClock;
if (!K) { console.error('clock did not expose window.ttClock'); process.exit(1); }

// ---------- assertions ----------

const problems = [];
const check = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) problems.push(`${name}: got ${g}, want ${w}`);
};

const MIN = 60000;
// A fixed wall-clock start so clock_in/clock_out are predictable: 17:05 local.
const start = new Date(2026, 6, 29, 17, 5, 0, 0).getTime();
const at = (m) => start + m * MIN;

// One unbroken hour.
const simple = { segments: [{ s: at(0), e: at(60) }], done: true, plannedMin: 60 };
check('state(finished)', K.state(simple), 'done');
check('elapsed(60 min)', K.elapsed(simple, at(999)), 60 * MIN);
check('minutes(60 min)', K.minutes(K.elapsed(simple, at(999))), 60);
check('logBlock(simple)', K.logBlock(simple),
  'clock_in: 17:05\nclock_out: 18:05\nduration_min: 60\nplanned_min: 60');

// Paused in the middle: the 15-minute gap must NOT count as training, but
// clock_in/clock_out still bracket the real session.
const paused = {
  segments: [{ s: at(0), e: at(20) }, { s: at(35), e: at(65) }],
  done: true, plannedMin: 60,
};
check('elapsed(paused) excludes the gap', K.elapsed(paused, at(999)), 50 * MIN);
check('logBlock(paused)', K.logBlock(paused),
  'clock_in: 17:05\nclock_out: 18:10\nduration_min: 50\nclock_pauses: 1\nplanned_min: 60');

// Still running: elapsed grows with now, and the state says so.
const running = { segments: [{ s: at(0), e: at(10) }, { s: at(15), e: null }], done: false, plannedMin: null };
check('state(running)', K.state(running), 'running');
check('elapsed(running at +25)', K.elapsed(running, at(25)), 20 * MIN);
check('state(paused)', K.state({ segments: [{ s: at(0), e: at(5) }], done: false }), 'paused');
check('state(idle)', K.state(null), 'idle');

// No plan: the block must simply omit planned_min rather than emit a null.
check('logBlock(unplanned)', K.logBlock({ segments: [{ s: at(0), e: at(45) }], done: true, plannedMin: null }),
  'clock_in: 17:05\nclock_out: 17:50\nduration_min: 45');

// Readout formatting: mm:ss under an hour, h:mm:ss over it.
check('hhmmss(0)', K.hhmmss(0), '0:00');
check('hhmmss(9.5 min)', K.hhmmss(9.5 * MIN), '9:30');
check('hhmmss(1h02m03s)', K.hhmmss(3723000), '1:02:03');

// A tap-start-tap-stop mis-tap must never write "0 min" into a log file.
check('minutes(3 s) floors at 1', K.minutes(3000), 1);

// Round trip through the store, since that is what survives a page reload.
K.put('jaei-kim', '2026-07-29', paused);
check('rec() round-trips', K.rec('jaei-kim', '2026-07-29'), paused);
K.put('jaei-kim', '2026-07-29', null);
check('rec() after clear', K.rec('jaei-kim', '2026-07-29'), null);

// ---------- report ----------

console.log('checked the clock: elapsed, pauses, log block, formatting, storage');
if (problems.length) {
  console.error(`\n❌ ${problems.length} problem(s):`);
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
console.log('✅ clock arithmetic is correct');

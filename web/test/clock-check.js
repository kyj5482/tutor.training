#!/usr/bin/env node
// Verifies the training clock and its guided step runner — the parts that become
// a permanent record in logs/<date>.md.
//
// There is no headless browser in this environment, so CLOCK_JS is run against a
// minimal stub of the handful of browser globals it touches. That is enough,
// because the interesting logic is pure: segments in, a frontmatter block out.
// A wrong duration here writes a wrong number into a kid's training history.
//
// The stub also captures the delegated click handler, so button flows are
// replayed as real taps. The step legs that end up in a log file are created in
// that handler, and testing the arithmetic alone would leave the flow unchecked.
const { CLOCK_JS } = require('../lib/clock');

// ---------- browser stub ----------

const store = new Map();
const noop = () => {};
const el = () => ({
  dataset: {}, classList: { toggle: noop }, style: {}, hidden: false,
  textContent: '', value: '', innerHTML: '',
  querySelector: () => el(), querySelectorAll: () => [], addEventListener: noop,
});

// The delegated click handler is captured so taps can be replayed below: the
// button flow is where step legs are actually created, and testing only the
// arithmetic would leave "what does Still on step do to the record" unchecked.
let onClick = noop;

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
  // Starting a guided run from Schedule hands off to Timer, so the navigation is
  // observable rather than a real page load.
  location: { href: '' },
  document: {
    addEventListener: (ev, fn) => { if (ev === 'click') onClick = fn; },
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

// ---------- the step runner ----------
//
// Legs are measured in ELAPSED ms, not wall-clock, so pausing can never charge a
// step for a break. The per-step actuals end up in a kid's log file as a claim
// about which sets ran long, so each rule gets its own assertion.

const STEPS = [{ t: 'Warm-up 600 choice', s: 720 }, { t: 'Main 6x200 @3:20', s: 1680 }, { t: 'Cool-down 200 easy', s: 240 }];
const S = (n) => n * 1000;

// Three steps, each ticked off exactly on its estimate.
const clean = {
  segments: [{ s: at(0), e: at(44) }], done: true, plannedMin: 44,
  run: { id: 'x', legs: [
    { i: 0, s: 0, e: S(720), auto: false, ro: false, re: false },
    { i: 1, s: S(720), e: S(2400), auto: false, ro: false, re: false },
    { i: 2, s: S(2400), e: S(2640), auto: false, ro: false, re: false },
  ] },
};
check('spentOn(step 1)', K.spentOn(clean.run, 1, S(2640)), S(1680));
check('resultOf(on estimate)', K.resultOf(clean.run, 1, STEPS, S(2640)), 'on est');
// The whole point of tiling the legs: the parts must add back up to the total.
check('legs sum to duration',
  [0, 1, 2].reduce((t, i) => t + K.spentOn(clean.run, i, S(2640)), 0), S(2640));

// A step that ran long and was recovered with "Still on step": the flag the
// athlete set is what gets reported, not a guess from the durations.
const behind = { segments: [{ s: at(0), e: at(50) }], done: true, plannedMin: 44,
  run: { id: 'x', legs: [
    { i: 0, s: 0, e: S(720), auto: false, ro: false, re: false },
    { i: 1, s: S(720), e: S(2700), auto: false, ro: false, re: true },
    { i: 2, s: S(2700), e: S(3000), auto: false, ro: false, re: false },
  ] } };
check('resultOf(came back to it)', K.resultOf(behind.run, 1, STEPS, S(3000)), 'behind');
// A step the clock walked past is NOT the same as one the athlete ticked off.
check('resultOf(rolled over)',
  K.resultOf({ legs: [{ i: 0, s: 0, e: S(720), auto: false, ro: true, re: false }] }, 0, STEPS, S(720)),
  'rolled over');
check('resultOf(never reached)', K.resultOf(clean.run, 5, STEPS, S(2640)), 'not done');
// Comfortably outside the 15s tolerance in both directions.
check('resultOf(over)',
  K.resultOf({ legs: [{ i: 2, s: 0, e: S(400), auto: false, ro: false, re: false }] }, 2, STEPS, S(400)), 'over');
check('resultOf(faster)',
  K.resultOf({ legs: [{ i: 2, s: 0, e: S(150), auto: false, ro: false, re: false }] }, 2, STEPS, S(150)), 'faster');
// Tolerance: touching the wall 10s off the estimate is "on est", not a miss.
check('resultOf(within tolerance)',
  K.resultOf({ legs: [{ i: 2, s: 0, e: S(250), auto: false, ro: false, re: false }] }, 2, STEPS, S(250)), 'on est');

// The log block carries the step table, and its counts distinguish confirmed
// steps from ones the clock rolled past.
const block = K.logBlock(behind, STEPS);
check('logBlock counts steps', /steps_total: 3\nsteps_confirmed: 3\nsteps_behind: 1/.test(block), true);
check('logBlock has a step table', /\| # \| Step \| Est \| Actual \| Result \|/.test(block), true);
check('logBlock names the behind step', /\| 2 \| Main 6x200 @3:20 \| 28:00 \| 33:00 \| behind \|/.test(block), true);
// Without a run the block is unchanged — an unguided session must not sprout an
// empty table.
check('logBlock(no run) is plain', K.logBlock(simple, STEPS).indexOf('|'), -1);

// advance(): a phone that slept must catch the cursor up, and a paused clock
// must never roll a step over — there is no elapsed time to spend.
K.put('t', '2026-07-30', { segments: [{ s: at(0), e: null }], done: false, plannedMin: 44,
  run: { id: 'x', legs: [{ i: 0, s: 0, e: null, auto: false, ro: false, re: false }] } });
K.advance('t', '2026-07-30', STEPS, at(41));      // past steps 1 and 2 (12 + 28 min)
check('advance() rolls through slept-past steps', K.openLeg(K.rec('t', '2026-07-30').run).i, 2);
check('advance() marks them rolled over', K.legsFor(K.rec('t', '2026-07-30').run, 0)[0].ro, true);
// The last step is never rolled off — it runs over in plain view instead.
K.advance('t', '2026-07-30', STEPS, at(300));
check('advance() never runs off the end', K.openLeg(K.rec('t', '2026-07-30').run).i, 2);

K.put('t', '2026-07-31', { segments: [{ s: at(0), e: at(60) }], done: false, plannedMin: 44,
  run: { id: 'x', legs: [{ i: 0, s: 0, e: null, auto: false, ro: false, re: false }] } });
K.advance('t', '2026-07-31', STEPS, at(600));
check('advance() ignores a paused clock', K.openLeg(K.rec('t', '2026-07-31').run).i, 0);

// A step the athlete came back to waits for them: they have already said the
// estimate was wrong, so rolling them forward again would fight them.
K.put('t', '2026-08-01', { segments: [{ s: at(0), e: null }], done: false, plannedMin: 44,
  run: { id: 'x', legs: [{ i: 1, s: 0, e: null, auto: false, ro: false, re: true }] } });
K.advance('t', '2026-08-01', STEPS, at(300));
check('advance() waits on a step you returned to', K.openLeg(K.rec('t', '2026-08-01').run).i, 1);
K.put('t', '2026-07-30', null); K.put('t', '2026-07-31', null); K.put('t', '2026-08-01', null);

// ---------- the button flow ----------
//
// Replaying real taps through the delegated handler, because the legs that end up
// in a log file are created here, not in the arithmetic helpers.

const SLUG = 'btn', DAY = '2026-08-05';
// A clock widget, minus the parts the handler never touches.
const widget = {
  dataset: { slug: SLUG, date: DAY, plannedMin: '44', steps: JSON.stringify(STEPS), planId: 'p1' },
  querySelector: () => el(),
};
const tap = (act) => onClick({
  target: { closest: (sel) => (sel === '[data-clock-btn]'
    ? { dataset: { clockBtn: act }, closest: () => widget, textContent: '' }
    : null) },
});
const run = () => (K.rec(SLUG, DAY) || {}).run;

if (onClick === noop) problems.push('the click handler was never registered');

K.put(SLUG, DAY, null);
tap('start');
check('start opens a run on step 0', K.openLeg(run()).i, 0);
check('start stamps the plan id', run().id, 'p1');

tap('step-done');
check('step-done advances the cursor', K.openLeg(run()).i, 1);
check('step-done closes the previous leg', K.legsFor(run(), 0)[0].e != null, true);
// Ticking a step off is a confirmation, so it must NOT be marked rolled over.
check('a confirmed step is not rolled over', K.legsFor(run(), 0)[0].ro, false);

// "Still on step": the clock had moved on by itself, and the athlete says they
// were not done. The stint that never happened is removed and the time is handed
// back to the step they were really on.
K.put(SLUG, DAY, null);
tap('start');
K.advance(SLUG, DAY, STEPS, Date.now() + 13 * MIN);   // step 0's 12 min estimate lapses
check('auto-advance flags the new leg', K.openLeg(run()).auto, true);
const legsBefore = run().legs.length;
tap('step-back');
check('step-back reopens the real step', K.openLeg(run()).i, 0);
check('step-back marks it as returned to', K.openLeg(run()).re, true);
check('step-back clears the rolled-over flag', K.openLeg(run()).ro, false);
check('step-back removes the phantom leg', run().legs.length, legsBefore - 1);
check('the returned-to step reports behind', K.resultOf(run(), 0, STEPS, 20 * MIN), 'behind');

// Finishing mid-run closes the open leg on the clock's own timeline, so the
// per-step actuals still sum to duration_min.
tap('finish');
const fin = K.rec(SLUG, DAY);
check('finish marks the record done', K.state(fin), 'done');
check('finish leaves no open leg', K.openLeg(fin.run), null);
const total = K.elapsed(fin, Date.now());
check('legs still sum to the total after finishing',
  [0, 1, 2].reduce((t, i) => t + K.spentOn(fin.run, i, total), 0) <= total, true);

// Done on the LAST step finishes the session rather than walking off the end.
K.put(SLUG, DAY, null);
tap('start'); tap('step-done'); tap('step-done'); tap('step-done');
check('done on the last step finishes', K.state(K.rec(SLUG, DAY)), 'done');
check('and never creates a fourth leg', K.rec(SLUG, DAY).run.legs.length, 3);

// A run belongs to the plan it started from: if the week file changed, the old
// per-step record must be dropped, not remapped onto different sets.
K.put(SLUG, DAY, null);
tap('start'); tap('step-done');
widget.dataset.planId = 'p2';
tap('pause'); tap('start');
check('an edited plan resets the run', run().id, 'p2');
check('and starts over at step 0', K.openLeg(run()).i, 0);
widget.dataset.planId = 'p1';

// Pause/resume must not consume a step: a break is not training time.
K.put(SLUG, DAY, null);
tap('start'); tap('pause'); tap('start');
check('pause/resume keeps the same step', K.openLeg(run()).i, 0);
check('pause/resume adds a clock segment', K.rec(SLUG, DAY).segments.length, 2);

// Start must never move the athlete off the screen they pressed it on. The run
// opens in place, on whichever screen the clock lives.
K.put(SLUG, DAY, null);
win.location.href = '';
tap('start');
check('start never navigates away', win.location.href, '');
check('start opens the run in place', K.openLeg(run()).i, 0);
check('start runs the clock', K.state(K.rec(SLUG, DAY)), 'running');

// Restart step: the step's countdown starts over and the training clock keeps
// running. The athlete is still in the water, so those minutes were really swum
// and duration_min must stay a measurement.
K.put(SLUG, DAY, null);
tap('start');
// Backdate the session by 20 minutes so a reset of the clock is unmistakable —
// start and restart otherwise land in the same millisecond and a wiped segment
// would look identical to an untouched one.
const rs = K.rec(SLUG, DAY);
const segsBefore = rs.segments[0].s - 20 * MIN;
rs.segments[0].s = segsBefore;
K.put(SLUG, DAY, rs);
tap('restart');
const re = K.rec(SLUG, DAY);
check('restart keeps the session running', K.state(re), 'running');
check('restart never touches the clock segments', re.segments.length, 1);
check('restart keeps the original start time', re.segments[0].s, segsBefore);
// The measured training time must carry straight on through a restart.
check('restart leaves the elapsed time alone',
  K.elapsed(re, Date.now()) >= 20 * MIN, true);
check('restart stays on the same step', K.openLeg(re.run).i, 0);
// A second stint, not a replacement: the time already spent stays on the record.
check('restart splits the leg rather than replacing it', K.legsFor(re.run, 0).length, 2);
check('restart closes the earlier stint', K.legsFor(re.run, 0)[0].e != null, true);
check('restart does not flag the step as rolled over', K.legsFor(re.run, 0)[0].ro, false);
// The point of splitting: the step's actual still counts every minute on it, so
// the legs keep tiling the clock's timeline and still sum to duration_min.
const rEnd = { segments: [{ s: at(0), e: at(30) }], done: true, plannedMin: 44,
  run: { id: 'x', legs: [
    { i: 0, s: 0, e: S(600), auto: false, ro: false, re: false },
    { i: 0, s: S(600), e: S(1800), auto: false, ro: false, re: false },
  ] } };
check('a restarted step still counts all its minutes', K.spentOn(rEnd.run, 0, S(1800)), S(1800));
check('a restarted step is not reported as behind', K.resultOf(rEnd.run, 0, STEPS, S(1800)), 'over');
check('a restarted step reports once in the log', (K.logBlock(rEnd, STEPS).match(/\n\| 1 \|/g) || []).length, 1);

// An unplanned session has no step to restart, and a tap must not invent a run.
K.put(SLUG, DAY, null);
delete widget.dataset.steps;
tap('start'); tap('restart');
check('restart without a run does nothing', K.rec(SLUG, DAY).run, undefined);
widget.dataset.steps = JSON.stringify(STEPS);
// Nothing started yet: restart must not create a record out of nothing.
K.put(SLUG, DAY, null);
tap('restart');
check('restart on an idle clock does nothing', K.rec(SLUG, DAY), null);

K.put(SLUG, DAY, null);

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

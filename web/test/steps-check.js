#!/usr/bin/env node
// Verifies the plan → steps split (web/lib/steps.js).
//
// Two things are worth a test here, and both are honesty rules rather than
// cosmetics:
//
//   1. The steps must sum to EXACTLY the minutes the plan authored. A "90 min"
//      session whose steps add up to 84 shows the athlete a plan nobody wrote.
//   2. A coaching or safety instruction must never become a timed step. The plan
//      files carry lines like "Stop that set and tell your coach the same day";
//      turning that into step 4 of 6 with a countdown against it is the one
//      failure mode in this file that actually matters.
//
// It also runs the real week files, because that is the input that ships.
const fs = require('fs');
const path = require('path');
const S = require('../lib/steps');
const M = require('../lib/metrics');
const { readMd } = require('../lib/md');

const problems = [];
const check = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) problems.push(`${name}: got ${g}, want ${w}`);
};

// ---------- the split ----------

const sess = (title, minutes, body, type = 'Swim') => ({ title, minutes, type, body });

const swim = S.planSteps([sess('Swim 60 min', 60, [
  '**Warm-up** 400 choice',
  '**Main** 8 x 100 Free @1:15 (EN3, target 1:08), rest 45s',
  '- Goal: back-half 50 within +2s of the front half',
  '**Cool-down** 200 easy',
].join('\n'))]);

check('three sets → three steps', swim.steps.length, 3);
check('steps sum to the planned total', swim.steps.reduce((a, b) => a + b.estMin, 0), 60);
check('scaled flag set', swim.scaled, true);
// "- Goal: ..." hangs off the Main set as its coaching note, not a fourth step.
check('bullet attaches to its set', swim.steps[1].notes.length, 1);
// Cycle time drives the proportions: 8 x 75s is the biggest block of the three.
check('the main set is the longest step',
  swim.steps[1].estMin > swim.steps[0].estMin && swim.steps[1].estMin > swim.steps[2].estMin, true);

// An authored per-step duration is pinned, never rescaled to make a total fit.
const dry = S.planSteps([sess('Dryland 40 min', 40, [
  '- Bike or run 12 min easy to start',
  '- Goblet squat 3x12 / split squat 3x10 each leg',
  '- Push-up 3x12 / band row 3x15',
  '- Ankle and hip mobility 6 min',
  '- **Stop any exercise that hurts a knee or a shoulder and tell your coach the same day.**',
].join('\n'), 'Dryland')]);

check('dryland bullets become steps (instruction excluded)', dry.steps.length, 4);
check('authored 12 min is pinned', dry.steps[0].estMin, 12);
check('authored 6 min is pinned', dry.steps[3].estMin, 6);
check('dryland steps sum to the planned total', dry.steps.reduce((a, b) => a + b.estMin, 0), 40);
check('the safety line is kept as a note', dry.notes.length, 1);

// No header duration → the estimates are the sets' own sizes and `scaled` says so.
const loose = S.planSteps([sess('Swim (individual)', null, [
  '**Warm-up** 400 choice',
  '**Main** 8 x 100 Free @1:15',
].join('\n'))]);
check('no planned total → not scaled', loose.scaled, false);
check('no planned total → still gets steps', loose.steps.length, 2);

// Two sessions on one day are split within each, so neither borrows the other's
// minutes.
const both = S.planSteps([
  sess('Swim 60 min', 60, '**Warm-up** 400 choice\n**Main** 8 x 100 Free @1:15'),
  sess('Dryland 30 min', 30, '- Plank 3x45s\n- Band pulls 3x15', 'Dryland'),
]);
check('multi-session day flagged', both.multi, true);
check('multi-session day sums to both headers', both.steps.reduce((a, b) => a + b.estMin, 0), 90);
check('first session keeps its own 60',
  both.steps.slice(0, 2).reduce((a, b) => a + b.estMin, 0), 60);

// Every step gets at least a minute even when the sets outnumber them.
const tiny = S.planSteps([sess('Dryland 3 min', 3, '- A 3x10\n- B 3x10\n- C 3x10\n- D 3x10', 'Dryland')]);
check('no step is ever zero minutes', tiny.steps.every(s => s.estMin >= 1), true);
check('short session cannot claim to be exact', tiny.scaled, false);

// A rest day has no steps at all rather than an empty run.
check('no sessions → no steps', S.planSteps([]).steps.length, 0);

// ---------- instruction filtering ----------

for (const line of [
  'Stop any exercise that hurts a knee or a shoulder and tell your coach the same day.',
  'If your breaststroke kick feels sore in the knees, stop that set.',
  'Goal: back-half 50 within +2s of the front half',
  'Try to match your stroke count on the first and last one',
]) check(`instruction is not a step: "${line.slice(0, 34)}…"`, S.looksTimed(line), false);

for (const line of [
  'Plank 3x45s / streamline jumps 3x10',
  'Ankle and hip mobility 6 min',
  'Bike or run 12 min easy',
]) check(`exercise is a step: "${line.slice(0, 34)}"`, S.looksTimed(line), true);

// ---------- the real week files ----------

const DATA = path.join(__dirname, '..', '..', 'data', 'athletes');
let sessions = 0;
const BAD_STEP = /\bhurts?\b|\bpain\b|tell your coach|stop (any|that|the)\b/i;

if (fs.existsSync(DATA)) {
  for (const slug of fs.readdirSync(DATA)) {
    const seasons = path.join(DATA, slug, 'seasons');
    if (!fs.existsSync(seasons)) continue;
    for (const season of fs.readdirSync(seasons)) {
      const wdir = path.join(seasons, season, 'weeks');
      if (!fs.existsSync(wdir)) continue;
      for (const f of fs.readdirSync(wdir).filter(x => x.endsWith('.md'))) {
        const plan = M.parseWeekPlan({ file: f, ...readMd(path.join(wdir, f)) });
        for (const s of plan.sessions) {
          const where = `${slug}/${season}/${f} — ${s.title}`;
          const p = S.planSteps([s]);
          sessions++;
          if (!p.steps.length) { problems.push(`${where}: no steps parsed from a planned session`); continue; }
          const sum = p.steps.reduce((a, b) => a + b.estMin, 0);
          if (s.minutes && sum !== s.minutes) problems.push(`${where}: steps sum to ${sum} min, header says ${s.minutes}`);
          if (s.minutes && !p.scaled) problems.push(`${where}: has a ${s.minutes} min header but is not marked scaled`);
          for (const x of p.steps) {
            if (BAD_STEP.test(x.detail)) problems.push(`${where}: a safety/coaching line became step ${x.i + 1} — "${x.short}"`);
            if (!x.short) problems.push(`${where}: step ${x.i + 1} has an empty label`);
          }
        }
      }
    }
  }
}

// ---------- report ----------

console.log(`checked the step split: pinning, totals, instruction filtering, ${sessions} real session(s)`);
if (problems.length) {
  console.error(`\n❌ ${problems.length} problem(s):`);
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
console.log('✅ every session\'s steps add up to its planned minutes');

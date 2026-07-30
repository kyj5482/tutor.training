// A planned session → an ordered list of timed steps, so the app can walk the
// athlete through the day one set at a time instead of showing a bare stopwatch.
//
// Where the minutes come from, and why it matters:
//
//   * The ONLY authored duration is the one in the day header ("Swim 90 min").
//     Per-step minutes are never invented out of nothing and never presented as
//     measurements — they are that authored total *divided up*.
//   * A step that states its own minutes ("Ankle and hip mobility 6 min") is
//     PINNED to that number. It was authored, so it is not ours to rewrite —
//     stretching a written 12 min into 16 to make a total balance would put a
//     number on screen that the plan never said.
//   * Every other step gets a relative weight, best signal first: reps x cycle
//     time ("8 x 50 @1:15" = 8 x 75s), else the swim distance at a nominal pace,
//     else an equal share. Weights only ever decide proportions between
//     unpinned steps, so the nominal pace never leaks into a displayed number.
//   * Those weights are scaled to the minutes the pinned steps leave over, so
//     the steps sum to EXACTLY the planned total. A runner adding up to 84
//     minutes under a "90 min" header would quietly contradict the plan the
//     athlete agreed to.
//   * If the header carries no duration — or the pinned steps already fill it —
//     the weights are used as-is and the result is flagged `scaled: false`. The
//     UI then says the total is derived rather than planned.
//
// The measured numbers stay the clock's: `duration_min` and the per-step actuals
// the browser records. Everything here is labelled "est".

const { parseDistance } = require('./metrics');

// Swim pace used only to size a set that states no cycle time (a straight
// "600 choice"). Proportions are all it can affect — see the note above.
const SEC_PER_METER = 0.9;
// A step with no timing signal at all (most dryland exercises) gets an equal
// share of the session, which is what an even split of the total amounts to.
const DEFAULT_STEP_SEC = 240;
const SHORT_LEN = 46;

// "@1:15" → 75, "@45" → 45, "@3:20" → 200. Cycle times are per rep.
function cycleSeconds(text) {
  const m = String(text).match(/@\s*(?:(\d{1,3}):(\d{2})|(\d{2,3}))\b/);
  if (!m) return null;
  if (m[1] != null) return Number(m[1]) * 60 + Number(m[2]);
  return Number(m[3]);
}

function repCount(text) {
  const m = String(text).match(/(\d+)\s*[x×]\s*\d/i);
  return m ? Number(m[1]) : null;
}

// A step's own authored duration, if it states one. Pinned, never rescaled.
function statedMinutes(text) {
  const m = String(text).match(/\b(\d+)\s*min\b/i);
  return m ? Number(m[1]) : null;
}

// Relative size of one step, in seconds. Best available signal wins.
function weightSeconds(text, sessionType) {
  const t = String(text);
  const stated = statedMinutes(t);
  if (stated) return stated * 60;

  const cycle = cycleSeconds(t);
  const reps = repCount(t);
  if (cycle && reps) return cycle * reps;
  if (cycle) return cycle;

  // Dryland reps ("3x12") are not distances — metrics.js draws the same line,
  // and letting parseDistance loose on them would read 36 metres of squats.
  if (sessionType !== 'Dryland') {
    const dist = parseDistance(t).total;
    if (dist) return Math.round(dist * SEC_PER_METER);
  }
  return DEFAULT_STEP_SEC;
}

// A label for the step list and for the row it writes into the training log.
function shorten(s) {
  const clean = String(s)
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\|/g, '/')          // a pipe would break the log's markdown table
    .trim();
  if (clean.length <= SHORT_LEN) return clean;
  const cut = clean.slice(0, SHORT_LEN);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > 20 ? cut.slice(0, sp) : cut).replace(/[,;(]$/, '')}…`;
}

// Safety and coaching instructions. These are never steps, however many numbers
// they contain — "Stop that set and tell your coach the same day" as step 4 of 6,
// with a countdown against it, would be an outright misreading of the plan. The
// pain rule in CLAUDE.md makes this the one classification worth over-applying,
// so the test runs before any timing signal is considered.
const INSTRUCTION_RE = new RegExp([
  'stop\\s+(any|that|the)\\b', '\\bif\\s+(it|you|any|your)\\b', '\\btell\\s+your\\b',
  'hurts?\\b', '\\bpain\\b', '\\bsore\\b', '\\bgoal\\b', '\\bremember\\b',
  '\\btry\\s+to\\b', '\\bfocus\\s+on\\b', '\\bdo\\s+not\\b', "\\bdon'?t\\b",
].join('|'), 'i');

// Does this bullet describe something you spend time doing, or is it a coaching
// note? "Ankle and hip mobility 6 min" is a step; "Stop any exercise that hurts
// a knee" is an instruction and must never become a timed step.
function looksTimed(text) {
  const t = String(text);
  if (INSTRUCTION_RE.test(t)) return false;
  return /\d+\s*[x×]\s*\d|\b\d+\s*min\b|\b\d+\s*s(ec)?\b|\b\d{2,4}\b/i.test(t);
}

// Largest-remainder split of `totalMin` across `weights`, every step at least a
// minute, and the parts sum to the total exactly.
//
// `pins[i]` is a minute count the plan wrote down for step i. Those are placed
// first and never adjusted; only the rest share what is left over. Returns
// { mins, exact } — `exact` false means the parts do not sum to totalMin (no
// total was given, or the pins alone already meet or exceed it), and the caller
// must not claim they do.
function distribute(weights, totalMin, pins = []) {
  const n = weights.length;
  if (!n) return { mins: [], exact: false };

  const out = weights.map((w, i) => (pins[i] ? pins[i] : Math.max(1, Math.round(w / 60))));
  const free = [];
  let pinned = 0;
  for (let i = 0; i < n; i++) { if (pins[i]) pinned += pins[i]; else free.push(i); }

  // Nothing to solve: no total to hit, no free steps to move, or the authored
  // per-step minutes already account for the session on their own.
  const budget = totalMin - pinned;
  if (!totalMin || !free.length || budget < free.length) {
    return { mins: out, exact: Boolean(totalMin) && out.reduce((a, b) => a + b, 0) === totalMin };
  }

  const sum = free.reduce((a, i) => a + weights[i], 0) || free.length;
  const raw = free.map(i => (weights[i] / sum) * budget);
  free.forEach((i, k) => { out[i] = Math.max(1, Math.floor(raw[k])); });
  let left = budget - free.reduce((a, i) => a + out[i], 0);

  const order = free
    .map((i, k) => ({ i, frac: raw[k] - Math.floor(raw[k]) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; left > 0; k++) { out[order[k % free.length].i]++; left--; }
  // The floor-at-one clamp can push the sum past the budget on a very short
  // session; take the minutes back off the largest free steps.
  while (left < 0) {
    let big = -1;
    for (const i of free) if (out[i] > 1 && (big < 0 || out[i] > out[big])) big = i;
    if (big < 0) break;
    out[big]--; left++;
  }
  return { mins: out, exact: out.reduce((a, b) => a + b, 0) === totalMin };
}

// A signature of the step list. A run recorded in the browser is only replayed
// against the plan it started from — if the week file was edited since, the old
// per-step record would be pinned to the wrong sets, so it is dropped instead.
function planId(steps) {
  let h = 5381;
  for (const s of steps) {
    const t = `${s.short}|${s.estMin}`;
    for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  }
  return `${steps.length}-${h.toString(36)}`;
}

// One session's body → raw steps (no minutes yet) + session-level notes.
function readSession(session) {
  const type = session.type || 'Swim';
  const lines = String(session.body || '').split('\n');
  // Swim sets are "**Label** …" with "- …" bullets hanging off them as coaching
  // notes; dryland is bullets all the way down, and there each bullet IS a step.
  const labelled = lines.some(l => /^\*\*/.test(l.trim()));
  const steps = [];
  const notes = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || /^#{1,6}\s/.test(line)) continue;

    const bold = line.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    if (bold) {
      steps.push({ label: bold[1].trim(), detail: bold[2].trim(), notes: [], type, title: session.title });
      continue;
    }
    const bullet = line.match(/^-\s+(.*)$/);
    if (bullet) {
      const text = bullet[1].trim();
      if (labelled && steps.length) { steps[steps.length - 1].notes.push(text); continue; }
      if (!labelled && looksTimed(text)) {
        steps.push({ label: '', detail: text, notes: [], type, title: session.title });
        continue;
      }
      notes.push(text);
      continue;
    }
    if (steps.length) steps[steps.length - 1].notes.push(line);
    else notes.push(line);
  }
  return { steps, notes };
}

// The day's planned sessions → the guided step list.
//   { steps, plannedMin, totalEstMin, scaled, id, multi }
// `steps[i]` = { i, label, detail, short, notes, estMin, estSec, type, title }
function planSteps(sessions) {
  const list = (sessions || []).filter(s => s && s.body != null);
  if (!list.length) return { steps: [], plannedMin: 0, totalEstMin: 0, scaled: false, id: '', multi: false, notes: [] };

  const steps = [];
  const notes = [];
  let exact = true;
  // Each session's own header minutes are split within that session, so a
  // 90 min swim plus a 40 min dryland day never borrows time from one to the
  // other.
  for (const s of list) {
    const read = readSession(s);
    notes.push(...read.notes);
    const texts = read.steps.map(x => `${x.label} ${x.detail}`);
    const weights = read.steps.map((x, i) => weightSeconds(texts[i], x.type));
    const pins = texts.map(statedMinutes);
    const split = distribute(weights, s.minutes || 0, pins);
    if (!split.exact) exact = false;
    read.steps.forEach((x, i) => {
      steps.push({
        ...x, estMin: split.mins[i], estSec: split.mins[i] * 60,
        pinned: Boolean(pins[i]), short: shorten(texts[i]),
      });
    });
  }
  steps.forEach((s, i) => { s.i = i; });

  const plannedMin = list.reduce((x, s) => x + (s.minutes || 0), 0);
  const totalEstMin = steps.reduce((x, s) => x + s.estMin, 0);
  return {
    steps,
    plannedMin,
    totalEstMin,
    // Only true when every session's steps add up to its own header minutes, so
    // "they add up to 90 min" is never printed next to steps that don't.
    scaled: exact && Boolean(plannedMin) && totalEstMin === plannedMin,
    id: planId(steps),
    multi: list.length > 1,
    notes,
  };
}

// The compact form handed to the browser: label + estimate, nothing else. It
// rides on a data attribute of every clock, so the run can be driven and written
// up from any screen the clock appears on.
function stepsPayload(plan) {
  return (plan.steps || []).map(s => ({ t: s.short, s: s.estSec }));
}

module.exports = {
  planSteps, stepsPayload, distribute, weightSeconds, statedMinutes,
  shorten, looksTimed, planId,
};

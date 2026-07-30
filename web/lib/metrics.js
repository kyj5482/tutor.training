// Derives the calendar + KPI model from the markdown data.
//
// Honesty rules baked in here, because these numbers drive a kid's motivation:
//   * Planned volume comes from weeks/<id>.md (warm-up + main + cool-down).
//   * Logged volume is only counted for a day that HAS a log file. If that day is
//     also in the week plan we use the plan's distance (it includes warm-up and
//     cool-down, which logs never restate); otherwise we parse the log's `plan:`
//     line. `completed: false` counts as 0.
//   * Nothing is estimated for a day with no log. A missing log is a gap, not a zero
//     we invented — the UI says "no log" rather than showing 0 as an achievement.
const path = require('path');
const D = require('./dates');
const { parseFrontmatter, extractTables, bulletsUnder } = require('./md');

const STROKES = [
  { key: 'Free', re: /\bfree(style)?\b/i },
  { key: 'Back', re: /\bback(stroke)?\b/i },
  { key: 'Breast', re: /\bbreast(stroke)?\b/i },
  { key: 'Fly', re: /\b(fly|butterfly)\b/i },
  { key: 'IM', re: /\b(IM|individual medley)\b/ },
  { key: 'Drill/Other', re: /.*/ },
];
const ZONES = ['EN1', 'EN2', 'EN3', 'SP'];

function strokeOf(text) {
  for (const s of STROKES) if (s.re.test(text)) return s.key;
  return 'Drill/Other';
}

function zoneOf(text) {
  const m = String(text).match(/\b(EN1|EN2|EN3|SP1|SP2|SP)\b/);
  if (!m) return null;
  return m[1].startsWith('SP') ? 'SP' : m[1];
}

// A set line → { total, byStroke, byZone }. Swim only; dryland has no distance.
function parseDistance(text) {
  const res = { total: 0, byStroke: {}, byZone: {} };
  const lines = String(text || '').split('\n');
  for (const raw of lines) {
    let line = raw.trim();
    if (!line) continue;
    // Only set-ish lines: "**Main** ...", "- 6x50 ...", or a bare set line.
    line = line.replace(/^\*\*([^*]+)\*\*\s*/, '');
    line = line.replace(/^-\s+/, '');
    if (/^#{1,6}\s/.test(raw)) continue;
    for (const chunk of line.split(/\s\+\s|\s\/\s/)) {
      const zone = zoneOf(chunk);
      // Drop parentheticals, cycle times, rest, and target callouts — they are
      // full of numbers that are not distances.
      const clean = chunk
        .replace(/\([^)]*\)/g, ' ')
        .replace(/@\s*\d+(?::\d+)?(?:\.\d+)?/g, ' ')
        .replace(/\brest\s+\d+(?::\d+)?s?\b/gi, ' ')
        .replace(/\b(?:target|split)s?\b[^,;]*/gi, ' ')
        .replace(/\b\d+:\d+(?:\.\d+)?\b/g, ' ')
        .replace(/\b\d+(?:\.\d+)?\s*s\b/gi, ' ');       // "33s", "30s" holds
      let meters = 0;
      const reps = clean.match(/(\d+)\s*[x×]\s*(\d{2,4})\b/i);
      if (reps) {
        meters = Number(reps[1]) * Number(reps[2]);
      } else {
        const lone = clean.match(/\b(\d{2,4})\b/);
        if (lone && Number(lone[1]) >= 25) meters = Number(lone[1]);
      }
      if (!meters) continue;
      const stroke = strokeOf(chunk);
      res.total += meters;
      res.byStroke[stroke] = (res.byStroke[stroke] || 0) + meters;
      if (zone) res.byZone[zone] = (res.byZone[zone] || 0) + meters;
    }
  }
  return res;
}

function mergeBuckets(into, from) {
  for (const [k, v] of Object.entries(from)) into[k] = (into[k] || 0) + v;
  return into;
}

// ---------- week plan → sessions on dates ----------

function parseWeekPlan(weekFile) {
  const { meta, body } = weekFile;
  const id = meta.week || path.basename(weekFile.file || '', '.md');
  const wk = D.parseWeekId(id);
  const monday = wk ? D.mondayOfISOWeek(wk.year, wk.week) : null;
  const sessions = [];
  const lines = body.split('\n');
  let cur = null;
  const flush = () => {
    if (!cur) return;
    const text = cur.lines.join('\n');
    const dist = cur.type === 'Dryland' ? { total: 0, byStroke: {}, byZone: {} } : parseDistance(text);
    sessions.push({
      date: cur.date, weekId: id, day: cur.day, type: cur.type, minutes: cur.minutes,
      title: cur.title, note: cur.note, meters: dist.total,
      byStroke: dist.byStroke, byZone: dist.byZone, body: text,
    });
    cur = null;
  };
  for (const line of lines) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) {
      flush();
      const title = h[1];
      // "Tuesday 7/28 — Swim 45 min (individual, taper)"
      const m = title.match(/^([A-Za-z]+)\s*(?:(\d{1,2})\/(\d{1,2}))?\s*[—–-]?\s*(.*)$/);
      const dayName = m ? m[1] : '';
      const offset = D.dayNameOffset(dayName);
      let date = null;
      if (monday && offset != null) date = D.fmtISO(D.addDays(monday, offset));
      if (monday && m && m[2]) {                     // trust the written date if present
        for (let i = 0; i < 7; i++) {
          const cand = D.addDays(monday, i);
          if (cand.getUTCMonth() + 1 === Number(m[2]) && cand.getUTCDate() === Number(m[3])) {
            date = D.fmtISO(cand);
            break;
          }
        }
      }
      const rest = m ? m[4] : title;
      const type = /dryland|gym|land/i.test(rest) ? 'Dryland' : /swim|pool/i.test(rest) ? 'Swim' : 'Other';
      const mins = rest.match(/(\d+)\s*min/i);
      cur = {
        date, day: dayName, type, minutes: mins ? Number(mins[1]) : null,
        title, note: (rest.match(/\(([^)]*)\)/) || [, ''])[1], lines: [],
      };
      continue;
    }
    if (cur) cur.lines.push(line);
  }
  flush();
  return { id, meta, sessions };
}

// ---------- log → what actually happened ----------

const PAIN_RE = /\b(pain|hurts?|hurting|sore|ache|aching|injur\w*|tweak\w*|strain\w*)\b/i;

function parseLog(logFile) {
  const { meta, body } = logFile;
  const date = meta.date || path.basename(logFile.file || '', '.md');
  const reps = [];
  for (const t of extractTables(body)) {
    const head = t.header.map(h => h.toLowerCase());
    const iRep = head.findIndex(h => /rep|set/.test(h));
    const iTgt = head.findIndex(h => /target/.test(h));
    const iAct = head.findIndex(h => /actual/.test(h));
    if (iRep < 0 || iAct < 0) continue;
    for (const row of t.rows) {
      const label = (row[iRep] || '').replace(/\*/g, '').trim();
      const actual = D.timeToSeconds(row[iAct]);
      if (actual == null) continue;
      const targetRaw = iTgt >= 0 ? row[iTgt] : '';
      const target = D.timeToSeconds(targetRaw);
      const bound = boundOf(targetRaw);
      const dm = label.match(/(\d{2,4})\s*(?:m|y|yd)?\s*([A-Za-z]+)?/);
      reps.push({
        label, target, targetHigh: bound, actual,
        distance: dm ? Number(dm[1]) : null,
        stroke: strokeOf(label),
        note: (row[head.length - 1] || '').trim(),
        spec: dm ? `${dm[1]} ${strokeOf(label)}` : label,
        hit: bound != null ? actual <= bound + 0.05 : null,
      });
    }
  }
  const wentWell = bulletsUnder(body, /went well|잘한/i);
  const toImprove = bulletsUnder(body, /improve|보완/i);
  const notes = bulletsUnder(body, /body|notes|컨디션/i);
  const painText = [body].join(' ');
  const painHit = PAIN_RE.test(painText) && !/no (shoulder )?(pain|issues?)|no pain|무통/i.test(painText.match(new RegExp(`[^.]*${PAIN_RE.source}[^.]*`, 'i'))?.[0] || '');
  // Clock fields come from the in-app training clock, pasted into the log by the
  // athlete (see web/lib/clock.js). They are the only measured duration we have —
  // `session:` states what was planned, `duration_min` what actually happened —
  // so when both exist the UI shows them side by side rather than picking one.
  // The steps_* keys come from the Timer's guided run. `behind` is the count of
  // sets the athlete told the app ran long (they tapped "Still on step"), which
  // is the one number here that reflects a judgement they made themselves.
  const clock = meta.clock_in || meta.duration_min ? {
    in: meta.clock_in || null,
    out: meta.clock_out || null,
    minutes: meta.duration_min ? Number(meta.duration_min) : null,
    pauses: meta.clock_pauses ? Number(meta.clock_pauses) : 0,
    plannedMinutes: meta.planned_min ? Number(meta.planned_min) : null,
    steps: meta.steps_total ? {
      total: Number(meta.steps_total),
      confirmed: meta.steps_confirmed ? Number(meta.steps_confirmed) : 0,
      behind: meta.steps_behind ? Number(meta.steps_behind) : 0,
      missed: meta.steps_missed ? Number(meta.steps_missed) : 0,
    } : null,
  } : null;
  return {
    date, weekId: meta.week || D.isoWeekId(D.parseISO(date)),
    session: meta.session || '', planText: meta.plan || '',
    completed: (meta.completed || '').toLowerCase(),      // true | partial | false
    condition: meta.condition ? Number(meta.condition) : null,
    type: /dryland/i.test(meta.session || '') ? 'Dryland' : 'Swim',
    minutes: (String(meta.session || '').match(/(\d+)\s*min/i) || [, null])[1],
    clock,
    reps, wentWell, toImprove, notes, pain: painHit,
  };
}

// Upper bound of a target: "43–45s" → 45, "1:12" → 72.
function boundOf(raw) {
  if (!raw) return null;
  const s = String(raw).replace(/\*/g, '').trim();
  const range = s.match(/^(\d+(?::\d+)?(?:\.\d+)?)\s*[–—~-]\s*(\d+(?::\d+)?(?:\.\d+)?)\s*s?$/);
  if (range) return D.timeToSeconds(range[2]);
  return D.timeToSeconds(s);
}

// ---------- the day timeline ----------

function buildTimeline(seasons) {
  const days = new Map();
  const touch = (date) => {
    if (!days.has(date)) {
      days.set(date, {
        date, weekId: D.isoWeekId(D.parseISO(date)), month: date.slice(0, 7),
        planned: [], log: null, plannedMeters: 0, loggedMeters: 0,
        plannedMinutes: 0, loggedMinutes: 0,
        byStroke: {}, byZone: {}, condition: null, completed: null, pain: false,
        clock: null, season: null,
      });
    }
    return days.get(date);
  };

  for (const s of seasons) {
    for (const w of s.weekPlans) {
      for (const sess of w.sessions) {
        if (!sess.date) continue;
        const d = touch(sess.date);
        d.season = s.season;
        d.planned.push(sess);
        d.plannedMeters += sess.meters;
        d.plannedMinutes += sess.minutes || 0;
      }
    }
    for (const l of s.logEntries) {
      const d = touch(l.date);
      d.season = d.season || s.season;
      d.log = l;
      d.condition = l.condition;
      d.completed = l.completed;
      d.pain = d.pain || l.pain;
      d.clock = l.clock;
      // A clocked duration is measured; the `session:` line is what was intended.
      // Prefer the measurement when there is one.
      d.loggedMinutes += Number((l.clock && l.clock.minutes) || l.minutes || 0);
      if (l.completed === 'false') continue;
      // Prefer the plan's distance for that day (it includes warm-up/cool-down).
      const fromPlan = d.planned.reduce((a, p) => a + p.meters, 0);
      let dist;
      if (fromPlan > 0) {
        dist = {
          total: fromPlan,
          byStroke: d.planned.reduce((a, p) => mergeBuckets(a, p.byStroke), {}),
          byZone: d.planned.reduce((a, p) => mergeBuckets(a, p.byZone), {}),
        };
        d.volumeSource = 'plan';
        // "partial" means the session was cut short, and the log never says by how
        // much. We credit the plan's distance but mark it approximate rather than
        // inventing a discount — the day panel and the charts say so.
        if (l.completed === 'partial') d.approx = true;
      } else {
        dist = parseDistance(l.planText);
        d.volumeSource = 'log';
      }
      d.loggedMeters += dist.total;
      mergeBuckets(d.byStroke, dist.byStroke);
      mergeBuckets(d.byZone, dist.byZone);
    }
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- aggregation ----------

const EMPTY = () => ({
  sessions: 0, days: 0, meters: 0, minutes: 0, plannedSessions: 0, approxDays: 0,
  conditionSum: 0, conditionN: 0, repsHit: 0, repsN: 0, byStroke: {}, byZone: {},
});

function aggregate(days, fromISO, toISO) {
  const a = EMPTY();
  a.from = fromISO; a.to = toISO;
  for (const d of days) {
    if (d.date < fromISO || d.date > toISO) continue;
    a.plannedSessions += d.planned.length;
    if (!d.log) continue;
    a.days += 1;
    a.sessions += 1;
    a.meters += d.loggedMeters;
    if (d.approx) a.approxDays += 1;
    a.minutes += d.loggedMinutes;
    if (d.condition != null) { a.conditionSum += d.condition; a.conditionN += 1; }
    for (const r of d.log.reps) if (r.hit != null) { a.repsN += 1; if (r.hit) a.repsHit += 1; }
    mergeBuckets(a.byStroke, d.byStroke);
    mergeBuckets(a.byZone, d.byZone);
  }
  a.condition = a.conditionN ? a.conditionSum / a.conditionN : null;
  a.onTarget = a.repsN ? a.repsHit / a.repsN : null;
  a.adherence = a.plannedSessions ? Math.min(1, a.sessions / a.plannedSessions) : null;
  return a;
}

function delta(now, prev, key) {
  const a = now[key], b = prev[key];
  if (a == null || b == null) return null;
  return { now: a, prev: b, abs: a - b, pct: b === 0 ? null : (a - b) / b };
}

// Consecutive ISO weeks (ending with the current or the most recent) that have
// at least one logged session. Week streak, not day streak — a swimmer training
// 3x/week should never see a "broken streak" for resting on Wednesday.
function weekStreak(days, todayISO) {
  const logged = new Set(days.filter(d => d.log).map(d => d.weekId));
  const t = D.parseISO(todayISO);
  let cursor = D.isoWeek(t);
  let start = D.mondayOfISOWeek(cursor.year, cursor.week);
  if (!logged.has(cursor.id)) {                     // current week not started yet
    start = D.addDays(start, -7);
    if (!logged.has(D.isoWeekId(start))) return 0;
  }
  let n = 0;
  while (logged.has(D.isoWeekId(start))) { n += 1; start = D.addDays(start, -7); }
  return n;
}

// Drops leading weeks that have neither a plan nor a log, so a new athlete sees a
// short honest chart instead of a long row of zeros that reads as failure.
// Keeps at least `min` weeks so the current week always has context beside it.
function trimLeadingEmpty(series, min = 4) {
  let i = 0;
  while (i < series.length - min && !series[i].logged && !series[i].planned && !series[i].sessions && !series[i].plannedSessions) i++;
  return series.slice(i);
}

function weeklySeries(days, todayISO, count) {
  const out = [];
  const t = D.parseISO(todayISO);
  const cur = D.isoWeek(t);
  let monday = D.mondayOfISOWeek(cur.year, cur.week);
  for (let i = 0; i < count; i++) {
    const start = D.addDays(monday, -7 * (count - 1 - i));
    const end = D.addDays(start, 6);
    const a = aggregate(days, D.fmtISO(start), D.fmtISO(end));
    out.push({
      weekId: D.isoWeekId(start), start: D.fmtISO(start), end: D.fmtISO(end),
      logged: a.meters, planned: days.filter(d => d.date >= D.fmtISO(start) && d.date <= D.fmtISO(end))
        .reduce((s, d) => s + d.plannedMeters, 0),
      sessions: a.sessions, plannedSessions: a.plannedSessions,
      condition: a.condition, onTarget: a.onTarget,
      isCurrent: D.isoWeekId(start) === cur.id,
    });
  }
  return out;
}

function monthlySeries(days, todayISO, count) {
  const t = D.parseISO(todayISO);
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const first = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
    const a = aggregate(days, D.fmtISO(first), D.fmtISO(last));
    out.push({
      month: D.fmtISO(first).slice(0, 7), label: MONTHS[first.getUTCMonth()],
      meters: a.meters, sessions: a.sessions, condition: a.condition,
      isCurrent: i === 0,
    });
  }
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Practice times for one rep spec ("100 Free") over time, with its target.
function paceSeries(days) {
  const bySpec = new Map();
  for (const d of days) {
    if (!d.log) continue;
    for (const r of d.log.reps) {
      if (!r.distance) continue;
      const key = `${r.distance} ${r.stroke}`;
      if (!bySpec.has(key)) bySpec.set(key, []);
      bySpec.get(key).push({ date: d.date, label: r.label, actual: r.actual, target: r.target, targetHigh: r.targetHigh, note: r.note });
    }
  }
  return [...bySpec.entries()]
    .map(([spec, points]) => ({
      spec,
      points: points.sort((a, b) => a.date.localeCompare(b.date)),
      best: points.reduce((m, p) => (m == null || p.actual < m ? p.actual : m), null),
      target: points.map(p => p.target).filter(v => v != null).slice(-1)[0] ?? null,
    }))
    .sort((a, b) => b.points.length - a.points.length || a.spec.localeCompare(b.spec));
}

function nextMeet(seasonPlan, todayISO) {
  if (!seasonPlan) return null;
  const meets = [];
  for (const t of extractTables(seasonPlan.body)) {
    const head = t.header.map(h => h.toLowerCase());
    const iMeet = head.findIndex(h => /meet/.test(h));
    const iWhen = head.findIndex(h => /when|date/.test(h));
    const iStat = head.findIndex(h => /status/.test(h));
    if (iMeet < 0 || iWhen < 0) continue;
    for (const row of t.rows) {
      const m = (row[iWhen] || '').match(/(\d{4})-(\d{2})-(\d{2})/);
      if (!m) continue;
      meets.push({
        name: (row[iMeet] || '').replace(/\*/g, '').trim(),
        date: m[0], when: (row[iWhen] || '').trim(),
        status: iStat >= 0 ? (row[iStat] || '').replace(/\*/g, '').trim() : '',
      });
    }
  }
  meets.sort((a, b) => a.date.localeCompare(b.date));
  const future = meets.find(m => m.date >= todayISO);
  if (!future) return null;
  const days = Math.round((D.parseISO(future.date) - D.parseISO(todayISO)) / 86400000);
  return { ...future, daysOut: days };
}

// Retrospective prompts derived from the deltas — questions, never verdicts.
// The athlete answers them in the next log or in weekly feedback.
function reflectionPrompts(k) {
  const out = [];
  const pct = v => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
  const wk = k.compare.week;
  // A week with nothing logged yet isn't a decline to explain — the prompt for that
  // is "which day are you doing them", further down.
  if (wk && wk.meters && wk.meters.prev > 0 && wk.meters.now > 0) {
    if (wk.meters.pct <= -0.2) out.push(`Distance is ${pct(wk.meters.pct)} vs the same point last week. Was that the plan (taper, rest) or a session that slipped?`);
    if (wk.meters.pct >= 0.25) out.push(`Distance jumped ${pct(wk.meters.pct)} vs the same point last week. Did your condition scores hold up, or did fatigue show?`);
  }
  if (wk && wk.condition && wk.condition.abs <= -0.6) {
    out.push(`Average condition dropped ${wk.condition.abs.toFixed(1)} points vs last week. What is taking the energy — sleep, team practice, school?`);
  }
  if (wk && wk.onTarget && wk.onTarget.abs >= 0.15) {
    out.push(`You hit target on ${Math.round(wk.onTarget.now * 100)}% of your reps, up from ${Math.round(wk.onTarget.prev * 100)}%. Which change made that happen? Write it down so you can repeat it.`);
  }
  if (k.adherence.thisWeek != null && k.adherence.thisWeek < 1 && k.plannedRemaining > 0) {
    out.push(`${k.plannedRemaining} planned session${k.plannedRemaining > 1 ? 's' : ''} left this week. Which day are you doing them?`);
  }
  if (k.missedLogs.length) {
    out.push(`${k.missedLogs.length} planned day${k.missedLogs.length > 1 ? 's' : ''} in the last 3 weeks have no log (${k.missedLogs.slice(0, 3).join(', ')}). Logging it — even a bad day — is what makes the rest of this page true.`);
  }
  if (k.pbPractice) {
    out.push(`Your best practice ${k.pbPractice.spec} is ${D.secondsToTime(k.pbPractice.best)}. What does the next step down feel like?`);
  }
  return out.slice(0, 4);
}

function buildKpis(days, todayISO, seasonPlan, seasons) {
  const t = D.parseISO(todayISO);
  const cur = D.isoWeek(t);
  const monWeek = D.mondayOfISOWeek(cur.year, cur.week);
  const lastMon = D.addDays(monWeek, -7);

  const thisWeek = aggregate(days, D.fmtISO(monWeek), D.fmtISO(D.addDays(monWeek, 6)));
  const lastWeek = aggregate(days, D.fmtISO(lastMon), D.fmtISO(D.addDays(lastMon, 6)));
  // Week-over-week compares like with like: this week SO FAR against last week up
  // to the same weekday. Comparing a two-day-old week to a finished one reads as a
  // collapse that never happened.
  const dow = (t.getUTCDay() + 6) % 7;
  const thisWeekToDate = aggregate(days, D.fmtISO(monWeek), todayISO);
  const lastWeekToDate = aggregate(days, D.fmtISO(lastMon), D.fmtISO(D.addDays(lastMon, dow)));

  const mFirst = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1));
  const dayOfMonth = t.getUTCDate();
  const pFirst = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1));
  const pSame = new Date(Date.UTC(pFirst.getUTCFullYear(), pFirst.getUTCMonth(), Math.min(dayOfMonth, new Date(Date.UTC(pFirst.getUTCFullYear(), pFirst.getUTCMonth() + 1, 0)).getUTCDate())));
  const thisMonth = aggregate(days, D.fmtISO(mFirst), todayISO);
  const lastMonth = aggregate(days, D.fmtISO(pFirst), D.fmtISO(pSame));

  const yFirst = new Date(Date.UTC(t.getUTCFullYear() - 1, t.getUTCMonth(), 1));
  const yearAgo = aggregate(days, D.fmtISO(D.addDays(t, -364 - 6)), D.fmtISO(D.addDays(t, -364)));
  const last30 = aggregate(days, D.fmtISO(D.addDays(t, -29)), todayISO);
  const prev30 = aggregate(days, D.fmtISO(D.addDays(t, -59)), D.fmtISO(D.addDays(t, -30)));
  const yearAgo30 = aggregate(days, D.fmtISO(D.addDays(t, -393)), D.fmtISO(D.addDays(t, -364)));

  const loggedDays = days.filter(d => d.log);
  const lastTwo = loggedDays.slice(-2);
  const seasonStart = seasons.length ? seasonStartISO(seasons[0].season) : null;
  const seasonToDate = seasonStart ? aggregate(days, seasonStart, todayISO) : aggregate(days, '0000-01-01', todayISO);

  const plannedThisWeek = days.filter(d => d.date >= D.fmtISO(monWeek) && d.date <= D.fmtISO(D.addDays(monWeek, 6)) && d.planned.length);
  const plannedRemaining = plannedThisWeek.filter(d => d.date >= todayISO && !d.log).length;
  const missedLogs = days
    .filter(d => d.planned.length && !d.log && d.date < todayISO && d.date >= D.fmtISO(D.addDays(t, -21)))
    .map(d => d.date);

  const pace = paceSeries(days);
  const pbPractice = pace.length && pace[0].best != null ? { spec: pace[0].spec, best: pace[0].best } : null;

  const k = {
    today: todayISO,
    currentWeek: cur.id,
    streakWeeks: weekStreak(days, todayISO),
    thisWeek, lastWeek, thisWeekToDate, lastWeekToDate, thisMonth, lastMonth,
    last30, prev30, seasonToDate,
    weekDayIndex: dow,
    compare: {
      week: {
        meters: delta(thisWeekToDate, lastWeekToDate, 'meters'),
        sessions: delta(thisWeekToDate, lastWeekToDate, 'sessions'),
        condition: delta(thisWeek, lastWeek, 'condition'),
        onTarget: delta(thisWeek, lastWeek, 'onTarget'),
      },
      month: {
        meters: delta(thisMonth, lastMonth, 'meters'),
        sessions: delta(thisMonth, lastMonth, 'sessions'),
      },
      year: {
        meters: delta(last30, yearAgo30, 'meters'),
        sessions: delta(last30, yearAgo30, 'sessions'),
      },
      rolling30: {
        meters: delta(last30, prev30, 'meters'),
        sessions: delta(last30, prev30, 'sessions'),
      },
    },
    adherence: { thisWeek: thisWeek.adherence, lastWeek: lastWeek.adherence, season: seasonToDate.adherence },
    lastSession: lastTwo.length ? lastTwo[lastTwo.length - 1] : null,
    prevSession: lastTwo.length > 1 ? lastTwo[0] : null,
    plannedRemaining,
    missedLogs,
    pbPractice,
    nextMeet: nextMeet(seasonPlan, todayISO),
    painDays: days.filter(d => d.pain).map(d => d.date),
  };
  k.reflections = reflectionPrompts(k);
  return k;
}

function seasonStartISO(season) {
  const span = String(season).match(/^(\d{4})-(\d{4})$/);
  if (span) return `${span[1]}-09-01`;
  const year = String(season).match(/^(\d{4})$/);
  return year ? `${year[1]}-01-01` : null;
}

module.exports = {
  STROKES: STROKES.map(s => s.key), ZONES, MONTHS,
  parseDistance, parseWeekPlan, parseLog, buildTimeline, aggregate,
  weeklySeries, monthlySeries, paceSeries, buildKpis, seasonStartISO, weekStreak,
  trimLeadingEmpty,
};

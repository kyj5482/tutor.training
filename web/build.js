#!/usr/bin/env node
// tutor.training static site builder
// Reads data/athletes/** and writes HTML to docs/ (GitHub Pages, main branch /docs).
// No dependencies; every generated link is RELATIVE. UI language: English.
const fs = require('fs');
const path = require('path');

const D = require('./lib/dates');
const { esc, mdToHtml, readMd, extractTables } = require('./lib/md');
const M = require('./lib/metrics');
const { CSS, THEME_JS, THEME_HEAD_JS } = require('./lib/theme');
const { CHART_JS } = require('./lib/chart-runtime');
const C = require('./lib/components');
const { CLOCK_JS, clockWidget } = require('./lib/clock');
const { planSteps, stepsPayload } = require('./lib/steps');
const PWA = require('./lib/pwa');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'data', 'athletes');
const DIST = path.join(ROOT, 'docs');

// "Today" drives every KPI comparison. Overridable so a build is reproducible
// and so the demo data can be inspected at a fixed date: TT_TODAY=2026-07-29.
const TODAY = process.env.TT_TODAY && /^\d{4}-\d{2}-\d{2}$/.test(process.env.TT_TODAY)
  ? process.env.TT_TODAY
  : D.fmtISO(new Date());

// ---------- load ----------

function listDir(dir, filter) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => !f.startsWith('.') && (!filter || filter(f))).sort();
}

function loadAthletes() {
  return listDir(DATA).map(slug => {
    const base = path.join(DATA, slug);
    const profile = readMd(path.join(base, 'profile.md'));
    const seasons = listDir(path.join(base, 'seasons')).map(season => {
      const sdir = path.join(base, 'seasons', season);
      const planFile = path.join(sdir, 'season-plan.md');
      const load = (sub) => listDir(path.join(sdir, sub), f => f.endsWith('.md'))
        .map(f => ({ file: f, ...readMd(path.join(sdir, sub, f)) }));
      const weeks = load('weeks');
      const logs = load('logs');
      return {
        season, dir: sdir,
        plan: fs.existsSync(planFile) ? readMd(planFile) : null,
        weeks, logs,
        feedback: load('feedback'),
        records: listDir(path.join(sdir, 'yearbook', 'records'), f => f.endsWith('.md'))
          .map(f => ({ file: f, ...readMd(path.join(sdir, 'yearbook', 'records', f)) })),
        photos: listDir(path.join(sdir, 'yearbook', 'photos')),
        weekPlans: weeks.map(M.parseWeekPlan),
        logEntries: logs.map(M.parseLog),
      };
    }).reverse(); // newest season first
    const pbs = parsePBs(profile.body);
    const days = M.buildTimeline(seasons);
    const byDate = new Map(days.map(d => [d.date, d]));
    const kpis = M.buildKpis(days, TODAY, seasons.length ? seasons[0].plan : null, seasons);
    return { slug, profile, seasons, pbs, days, byDate, kpis };
  });
}

function parsePBs(body) {
  const out = [];
  for (const t of extractTables(body)) {
    const head = t.header.map(h => h.toLowerCase());
    const iEv = head.findIndex(h => /event/.test(h));
    const iCo = head.findIndex(h => /course/.test(h));
    const iTi = head.findIndex(h => /time/.test(h));
    const iDa = head.findIndex(h => /date/.test(h));
    const iMe = head.findIndex(h => /meet/.test(h));
    if (iEv < 0 || iTi < 0) continue;
    for (const r of t.rows) {
      const sec = D.timeToSeconds(r[iTi]);
      if (sec == null) continue;
      out.push({
        event: r[iEv], course: iCo >= 0 ? r[iCo] : '', time: r[iTi], seconds: sec,
        date: iDa >= 0 ? r[iDa] : '', meet: iMe >= 0 ? r[iMe] : '',
      });
    }
  }
  return out;
}

// ---------- page shell ----------

// The five app destinations. Five is the ceiling for a bottom tab bar; Season
// plan and Yearbook are browsed monthly, not daily, so they live under More.
const NAV = [
  { key: 'schedule', label: 'Schedule', icon: '▤', file: 'index.html' },
  { key: 'timer', label: 'Timer', icon: '◷', file: 'timer.html' },
  { key: 'log', label: 'Log', icon: '✎', file: 'log.html' },
  { key: 'progress', label: 'Progress', icon: '▦', file: 'progress.html' },
  { key: 'more', label: 'More', icon: '⋯', file: 'more.html' },
];

// Every path in a page derives from one `depth`, so no '../' is ever hand-counted.
function page({ title, depth, who, nav, navBase = '', crumb, body, script = '', athleteHref }) {
  const home = '../'.repeat(depth) || './';
  const tabLinks = (cls) => NAV.map(n =>
    `<a href="${navBase}${n.file}"${n.key === nav ? ' aria-current="page"' : ''}>
      <span class="ico" aria-hidden="true">${n.icon}</span>${n.label}</a>`).join('');
  const tabbar = nav
    ? `<nav class="tabbar" aria-label="Main">${tabLinks()}</nav>`
    : '';
  const rail = nav ? `<nav class="rail" aria-label="Main">${tabLinks()}</nav>` : '';
  // The clock's running state has to be visible from every screen, not only Timer.
  const pip = nav
    ? `<a class="livepip" id="live-pip" href="${navBase}timer.html" hidden>
        <span class="bulb"></span><span data-pip-text>0:00</span></a>`
    : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>${esc(title)} · tutor.training</title>
${PWA.pwaHead(depth)}
<script>${THEME_HEAD_JS}</script>
<style>${CSS}</style></head><body>
<div class="app">
<header class="appbar">
  ${who
    ? `<a class="who" href="${athleteHref || `${home}athletes.html`}">
         <span class="mark" aria-hidden="true">🏊</span>${esc(who)}<span class="caret" aria-hidden="true">▾</span></a>`
    : `<a class="who" href="${home}index.html"><span class="mark" aria-hidden="true">🏊</span>tutor.training</a>`}
  <span class="spacer"></span>
  ${pip}
  <button class="icon-btn" id="theme-toggle" type="button" aria-label="Switch colour mode">☾</button>
</header>
<div class="shell">
${rail}
<main>${crumb ? `<div class="crumb">${crumb}</div>` : ''}${body}
<footer>A growth record built by athletes, parents, and coaches together</footer>
</main>
</div>
${tabbar}
</div>
<script>${THEME_JS}</script>
<script>${CHART_JS}</script>
<script>${CLOCK_JS}</script>
<script>${PWA.pwaClientJs(`${home}sw.js`)}</script>
${script ? `<script>${script}</script>` : ''}
</body></html>`;
}

function write(rel, html) {
  const file = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

// ---------- shared helpers ----------

const MON = M.MONTHS;
function niceDate(iso) {
  const d = D.parseISO(iso);
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
function dowShort(iso) {
  return C.DOW[(D.parseISO(iso).getUTCDay() + 6) % 7];
}
function seasonLabel(a, s) {
  return `${s.season} season`;
}
function currentPhaseName(plan) {
  if (!plan) return null;
  const m = plan.body.match(/^###\s+(.+?)\s*[—–-]\s*\*\*(?:In progress|진행 중)\*\*/mi);
  return m ? m[1].replace(/\*\*/g, '').replace(/^\d+\.\s*/, '').trim() : null;
}

// ---------- landing ----------

function buildIndex(athletes) {
  const cards = athletes.map(a => {
    const s = a.seasons[0];
    const k = a.kpis;
    const phase = s ? currentPhaseName(s.plan) : null;
    const next = a.days.find(d => d.date >= TODAY && d.planned.length);
    return `<div class="card">
      <div class="card-head">
        <h3 style="font-size:1.15rem"><a href="athletes/${a.slug}/index.html">${esc(a.profile.meta.name)}</a></h3>
        <span class="badge">${esc(a.profile.meta.country)}</span>
        ${k.streakWeeks > 1 ? `<span class="badge hot">${k.streakWeeks}-week streak</span>` : ''}
      </div>
      <p class="muted" style="margin:.2em 0">${s ? esc(seasonLabel(a, s)) : 'no season yet'}${phase ? ` · ${esc(phase)}` : ''}</p>
      ${k.nextMeet ? `<p style="margin:.3em 0;font-weight:600">${esc(k.nextMeet.name)} — ${k.nextMeet.daysOut === 0 ? 'today' : `${k.nextMeet.daysOut} days out`}</p>` : ''}
      <div class="kpi-row" style="margin:12px 0 4px">
        ${C.tile({ label: 'This week', value: C.fmtMeters(k.thisWeekToDate.meters),
          delta: k.thisWeekToDate.sessions && k.lastWeekToDate.meters > 0 ? { ...k.compare.week.meters, unit: 'm' } : null,
          deltaLabel: k.thisWeekToDate.sessions && k.lastWeekToDate.meters > 0 ? 'vs this day last week' : '' })}
        ${C.tile({ label: 'Sessions logged', value: String(k.thisWeek.sessions), unit: k.thisWeek.plannedSessions ? `of ${k.thisWeek.plannedSessions}` : '', deltaLabel: k.plannedRemaining ? `${k.plannedRemaining} to go` : 'week complete' })}
      </div>
      <p class="muted" style="margin:.6em 0 0">${next ? `Next up: <strong>${esc(dowShort(next.date))} ${esc(niceDate(next.date))}</strong> — ${next.planned.map(p => esc(p.type)).join(' + ')}` : 'Nothing planned yet — use <code>plan-week</code>'}</p>
      <p style="margin:12px 0 0"><a class="btn primary block" href="athletes/${a.slug}/index.html">Open ${esc(a.profile.meta.name.split(' ')[0])}’s schedule</a></p>
    </div>`;
  }).join('');
  const body = `<h1>Who is training?</h1>
      <p class="sub">Plan your own week, clock your sessions, and watch the numbers move.</p>
      <div class="grid">${cards}</div>
      <div class="card">
        <h3>Install the app</h3>
        <p class="muted" style="margin:.2em 0 0" id="install-hint">Add tutor.training to your home screen
          and the timer keeps working even with no signal at the pool.</p>
        <div class="btn-row"><button class="btn primary" id="install-app" type="button" hidden>Install</button></div>
        <p class="muted" style="margin:10px 0 0">On iPhone: Share → <strong>Add to Home Screen</strong>.</p>
      </div>`;
  // Two names for one page: index.html is the PWA start_url, athletes.html is
  // what the app bar's athlete switcher links back to from inside an athlete.
  write('index.html', page({ title: 'Athletes', depth: 0, body }));
  write('athletes.html', page({ title: 'Switch athlete', depth: 0, body }));
}

// ---------- Schedule (home) ----------

// The one screen the athlete opens on a pool deck: what is happening now, the
// button that starts it, and the week around it. Charts live on Progress — this
// screen answers "what am I doing and when", and nothing else.
function buildSchedule(a) {
  const k = a.kpis;
  const s = a.seasons[0];
  const base = `athletes/${a.slug}`;
  const today = a.byDate.get(TODAY);
  const upcoming = a.days.filter(d => d.date > TODAY && d.planned.length).slice(0, 4);

  const plannedMin = today ? today.planned.reduce((x, p) => x + (p.minutes || 0), 0) : 0;
  // Today's plan as an ordered run, right here in the now-card: Start must never
  // move the athlete off the screen they pressed it on, and the run happens in the
  // list itself, so Schedule carries the same list Timer does rather than sending
  // them somewhere else to see what step they are on.
  const plan = planSteps(today ? today.planned : []);
  const clock = clockWidget({
    slug: a.slug, date: TODAY, plannedMin: plannedMin || null,
    plannedLabel: plannedMin ? `${plannedMin} min planned` : 'Unplanned session',
    steps: plan.steps.length ? stepsPayload(plan) : null, planId: plan.id,
  });
  // One list per clock: the runtime finds it by slug+date, so this must be the
  // only one on the page for today (Timer renders its own, on its own page).
  const runList = plan.steps.length ? C.stepList(plan, { slug: a.slug, date: TODAY }) : '';

  // The now-card is the only card on the screen with a filled primary button.
  let nowCard;
  if (today && today.planned.length) {
    nowCard = `<div class="now">
      <p class="when"><span>Today</span><span>${esc(dowShort(TODAY))} ${esc(niceDate(TODAY))}</span>
        ${today.log ? '<span class="badge good">✓ logged</span>' : ''}</p>
      <div class="figure">${plannedMin || '—'}<span class="unit"> min planned</span></div>
      <p class="what">${today.planned.map(p => esc(p.type) + (p.meters ? ` · ${C.fmtMeters(p.meters)}` : '')).join(' + ')}</p>
      ${today.planned.map(p => p.note).filter(Boolean).length
        ? `<p class="muted" style="margin:.2em 0 0">${esc(today.planned.map(p => p.note).filter(Boolean).join(' · '))}</p>` : ''}
      ${plan.steps.length
        ? `<p class="muted" style="margin:.4em 0 0">${plan.steps.length} steps, below. Start the clock and
           the one you are on moves to the middle of the list with its buttons on it. Each step's time
           is an estimate${plan.scaled
             ? `, your ${plan.plannedMin} planned minutes${plan.multi ? ' across both sessions' : ''} shared out`
             : ` from the sets themselves — about ${plan.totalEstMin} min in total`}.</p>`
        : ''}
      ${clock}
      ${runList}
      <p class="muted" style="margin:14px 0 0"><a href="#day-${TODAY}">See today’s sets →</a></p>
    </div>`;
  } else if (today && today.log) {
    nowCard = `<div class="now">
      <p class="when"><span>Today</span><span>${esc(dowShort(TODAY))} ${esc(niceDate(TODAY))}</span>
        <span class="badge good">✓ logged</span></p>
      <div class="figure">${C.fmtMeters(today.loggedMeters)}</div>
      <p class="what">Unplanned session — logged anyway. That counts.</p>
      ${clock}
    </div>`;
  } else {
    const next = upcoming[0];
    nowCard = `<div class="now">
      <p class="when"><span>Today</span><span>${esc(dowShort(TODAY))} ${esc(niceDate(TODAY))}</span></p>
      <div class="figure">Rest<span class="unit"> day</span></div>
      <p class="what">${next
        ? `Next session: ${esc(dowShort(next.date))} ${esc(niceDate(next.date))} — ${next.planned.map(p => esc(p.type) + (p.minutes ? ` ${p.minutes} min` : '')).join(' + ')}`
        : 'Nothing planned this week yet — plan it with the <code>plan-week</code> skill.'}</p>
      ${clock}
      <p class="muted" style="margin:14px 0 0">Training anyway? Start the clock — an unplanned
        session still counts.</p>
    </div>`;
  }

  const painAlert = k.painDays.length && k.painDays[k.painDays.length - 1] >= D.fmtISO(D.addDays(D.parseISO(TODAY), -14))
    ? `<div class="alert"><p class="t">A recent log mentions pain or soreness (${esc(k.painDays.slice(-2).join(', '))})</p>
       <p style="margin:0">Talk to your coach and your parents before the next hard session. Nothing on this page matters more than that.</p></div>`
    : '';

  // Two tiles only — "am I on track this week". The long view is on Progress.
  const noneYet = k.thisWeekToDate.sessions === 0;
  const weekTiles = `<div class="kpi-row">
    ${C.tile({
      label: 'Sessions this week', value: String(k.thisWeek.sessions),
      unit: k.thisWeek.plannedSessions ? `/ ${k.thisWeek.plannedSessions} planned` : '',
      meter: k.adherence.thisWeek != null ? { pct: k.adherence.thisWeek, state: k.adherence.thisWeek < 0.5 ? 'warn' : '' } : null,
      deltaLabel: k.plannedRemaining ? `${k.plannedRemaining} session${k.plannedRemaining > 1 ? 's' : ''} left` : 'week complete',
    })}
    ${C.tile({
      label: 'Distance this week', value: C.fmtMeters(k.thisWeek.meters),
      delta: noneYet || k.lastWeekToDate.meters === 0 ? null : { ...k.compare.week.meters, unit: 'm' },
      deltaLabel: noneYet
        ? `nothing logged yet — last week had ${C.fmtMeters(k.lastWeekToDate.meters)} by this day`
        : k.lastWeekToDate.meters === 0 ? 'nothing logged by this day last week — you are ahead'
        : `vs ${C.fmtMeters(k.lastWeekToDate.meters)} by this day last week`,
      note: k.thisWeek.approxDays ? 'includes a session logged as partly done' : '',
    })}
    ${C.tile({
      label: 'Weeks in a row', value: String(k.streakWeeks), unit: k.streakWeeks === 1 ? 'week' : 'weeks',
      note: k.streakWeeks === 0 ? 'Log one session to start a streak.'
        : noneYet ? 'One session this week keeps the streak alive.' : 'Streak is alive — nice.',
    })}
  </div>`;

  const cal = calendarSection(a);

  const upNext = upcoming.length
    ? `<h2>Up next</h2>${upcoming.map(d => C.sessionCard(d, {
        todayISO: TODAY, href: `#day-${d.date}`,
      })).join('')}`
    : '';

  const lastFb = s && s.feedback.length ? s.feedback[s.feedback.length - 1] : null;
  const carry = lastFb ? require('./lib/md').bulletsUnder(lastFb.body, /carry/i) : [];

  const body = `<h1>My Schedule</h1>
    <p class="sub">${s ? esc(seasonLabel(a, s)) : ''}${currentPhaseName(s && s.plan) ? ` · ${esc(currentPhaseName(s.plan))}` : ''}${k.nextMeet ? ` · ${esc(k.nextMeet.name)} in ${k.nextMeet.daysOut} days` : ''}</p>
    ${painAlert}
    ${nowCard}
    ${weekTiles}
    ${cal.html}
    ${upNext}
    <h2>Day detail</h2>
    ${cal.dayPanels}
    ${carry.length ? `<div class="card"><h3>Carrying into this week</h3>
      <p class="muted" style="margin:0 0 6px">From ${esc(lastFb.file.replace(/\.md$/, ''))} feedback</p>
      <ul class="tight">${carry.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <p class="muted" style="margin-top:10px"><a href="seasons/${s.season}/feedback/${esc(lastFb.file.replace(/\.md$/, ''))}.html">Read the feedback →</a></p></div>` : ''}`;

  write(`${base}/index.html`, page({
    title: `${a.profile.meta.name} — schedule`, depth: 2, nav: 'schedule',
    who: a.profile.meta.name, body, script: cal.script,
  }));
}

// ---------- calendar section (used by Schedule) ----------

// Returns the toolbar + grids, the day panels, and the script that switches
// between them. Split out so the Schedule screen reads as a list of sections.
function calendarSection(a) {
  const dated = a.days.filter(d => d.planned.length || d.log).map(d => d.date);
  const bounds = dated.length
    ? { from: dated[0], to: dated[dated.length - 1] }
    : { from: TODAY, to: TODAY };
  const from = bounds.from < TODAY ? bounds.from : TODAY;
  const to = bounds.to > TODAY ? bounds.to : TODAY;

  const months = [];
  let cur = new Date(Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, 1));
  const end = new Date(Date.UTC(Number(to.slice(0, 4)), Number(to.slice(5, 7)) - 1, 1));
  while (cur <= end) {
    months.push(D.fmtISO(cur).slice(0, 7));
    cur = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() + 1, 1));
  }
  const weeks = [];
  let wcur = D.mondayOfISOWeek(D.isoWeek(D.parseISO(from)).year, D.isoWeek(D.parseISO(from)).week);
  const wend = D.parseISO(to);
  while (wcur <= wend) { weeks.push(D.isoWeekId(wcur)); wcur = D.addDays(wcur, 7); }

  const currentMonth = TODAY.slice(0, 7);
  const currentWeek = D.isoWeekId(D.parseISO(TODAY));
  const monthIdx = Math.max(0, months.indexOf(currentMonth));
  const weekIdx = Math.max(0, weeks.indexOf(currentWeek));

  const monthPanels = months.map((m, i) => {
    const [y, mm] = m.split('-').map(Number);
    return `<div class="cal-panel" data-view="month" data-index="${i}" data-title="${MON[mm - 1]} ${y}"${i === monthIdx ? '' : ' hidden'}>
      ${C.monthGrid(m, a.byDate, TODAY)}</div>`;
  }).join('');

  const weekPanels = weeks.map((w, i) => {
    const wk = D.parseWeekId(w);
    const mon = D.mondayOfISOWeek(wk.year, wk.week);
    const sun = D.addDays(mon, 6);
    const plan = a.seasons.flatMap(s => s.weekPlans).find(p => p.id === w);
    const meta = plan ? plan.meta : {};
    const agg = M.aggregate(a.days, D.fmtISO(mon), D.fmtISO(sun));
    const plannedM = a.days.filter(d => d.date >= D.fmtISO(mon) && d.date <= D.fmtISO(sun)).reduce((x, d) => x + d.plannedMeters, 0);
    return `<div class="cal-panel" data-view="week" data-index="${i}" data-title="${w} · ${niceDate(D.fmtISO(mon))}–${niceDate(D.fmtISO(sun))}"${i === weekIdx ? '' : ' hidden'}>
      ${meta.focus ? `<p class="status-line" style="margin-top:0">🎯 ${esc(meta.focus)}${meta.phase ? ` <span class="badge">${esc(meta.phase)}</span>` : ''}</p>` : ''}
      <p class="muted" style="margin:0 0 10px">${agg.sessions} of ${agg.plannedSessions || '–'} sessions logged · ${agg.approxDays ? '~' : ''}${C.fmtMeters(agg.meters)} of ${C.fmtMeters(plannedM)} planned${agg.condition != null ? ` · avg condition ${C.fmtCond(agg.condition)}` : ''}${agg.approxDays ? ` · ${agg.approxDays} session${agg.approxDays > 1 ? 's' : ''} logged as partly done, so the real distance is lower` : ''}</p>
      ${C.weekStrip(w, a.byDate, TODAY)}
      ${plan ? `<p class="muted" style="margin-top:10px"><a href="seasons/${a.seasons.find(s => s.weekPlans.some(p => p.id === w)).season}/weeks/${w}.html">Full week plan →</a></p>` : ''}
    </div>`;
  }).join('');

  const dayDates = [...new Set(a.days.filter(d => d.planned.length || d.log).map(d => d.date).concat([TODAY]))].sort();
  const dayPanels = dayDates.map(iso => {
    const day = a.byDate.get(iso) || { date: iso, planned: [], log: null, plannedMeters: 0, loggedMeters: 0, pain: false, completed: null, condition: null };
    const season = a.seasons.find(s => s.logEntries.some(l => l.date === iso) || s.weekPlans.some(p => p.sessions.some(x => x.date === iso)));
    const weekId = D.isoWeekId(D.parseISO(iso));
    const hasWeek = season && season.weekPlans.some(p => p.id === weekId);
    const hasLog = season && season.logEntries.some(l => l.date === iso);
    return `<div class="day-slot" data-day-panel="${iso}"${iso === TODAY ? '' : ' hidden'}>${C.dayDetail(day, {
      todayISO: TODAY,
      weekHref: hasWeek ? `seasons/${season.season}/weeks/${weekId}.html` : null,
      logHref: hasLog ? `seasons/${season.season}/logs/${iso}.html` : null,
    })}</div>`;
  }).join('');

  const script = `
(function(){
  var views={month:${JSON.stringify(months)},week:${JSON.stringify(weeks)}};
  var idx={month:${monthIdx},week:${weekIdx}};
  var view='week';
  var title=document.getElementById('cal-title');
  function panels(v){return document.querySelectorAll('.cal-panel[data-view="'+v+'"]');}
  function render(){
    document.querySelectorAll('.seg button').forEach(function(b){
      b.setAttribute('aria-pressed',String(b.dataset.view===view));});
    ['month','week'].forEach(function(v){
      panels(v).forEach(function(p){p.hidden=!(v===view&&Number(p.dataset.index)===idx[v]);});});
    var active=document.querySelector('.cal-panel[data-view="'+view+'"]:not([hidden])');
    title.textContent=active?active.dataset.title:'';
    var i=idx[view],n=views[view].length;
    document.getElementById('cal-prev').disabled=i<=0;
    document.getElementById('cal-next').disabled=i>=n-1;
    document.getElementById('cal-today').hidden=false;
  }
  document.querySelectorAll('.seg button').forEach(function(b){
    b.addEventListener('click',function(){view=b.dataset.view;render();});});
  document.getElementById('cal-prev').addEventListener('click',function(){
    if(idx[view]>0){idx[view]--;render();}});
  document.getElementById('cal-next').addEventListener('click',function(){
    if(idx[view]<views[view].length-1){idx[view]++;render();}});
  document.getElementById('cal-today').addEventListener('click',function(){
    idx.month=${monthIdx};idx.week=${weekIdx};render();selectDay(${JSON.stringify(TODAY)});});

  function selectDay(iso){
    document.querySelectorAll('[data-day-panel]').forEach(function(p){
      p.hidden=p.dataset.dayPanel!==iso;});
    document.querySelectorAll('.cal-cell[data-day]').forEach(function(c){
      c.setAttribute('aria-pressed',String(c.dataset.day===iso));});
    var open=document.querySelector('[data-day-panel]:not([hidden])');
    if(open&&window.ttDrawCharts)window.ttDrawCharts();
    return open;
  }
  document.addEventListener('click',function(e){
    var cell=e.target.closest?e.target.closest('.cal-cell[data-day]'):null;
    var link=e.target.closest?e.target.closest('a[href^="#day-"]'):null;
    var iso=cell?cell.dataset.day:(link?link.getAttribute('href').slice(5):null);
    if(!iso)return;
    if(link)e.preventDefault();
    var open=selectDay(iso);
    if(open)open.scrollIntoView({behavior:'smooth',block:'nearest'});
  });
  /* A document page links back as index.html#day-2026-07-20; the panels are
     hidden by default, so the hash has to be applied, not just scrolled to. */
  var hash=(location.hash||'').match(/^#day-(\d{4}-\d{2}-\d{2})$/);
  render();
  if(hash){
    var open=selectDay(hash[1]);
    if(open)open.scrollIntoView({block:'start'});
  }
})();`;

  const html = `<div class="cal-toolbar">
      <div class="seg" role="group" aria-label="Calendar view">
        <button type="button" data-view="week" aria-pressed="true">Week</button>
        <button type="button" data-view="month" aria-pressed="false">Month</button>
      </div>
      <div class="cal-nav">
        <button type="button" id="cal-prev" aria-label="Previous">‹</button>
        <span class="cal-title" id="cal-title">${esc(currentWeek)}</span>
        <button type="button" id="cal-next" aria-label="Next">›</button>
        <button type="button" id="cal-today" hidden>Today</button>
      </div>
    </div>
    <div class="card">${monthPanels}${weekPanels}${C.calLegend()}</div>`;

  return { html, dayPanels, script };
}

// ---------- Timer ----------

// Read at arm's length, with wet hands, from a pool deck: one number, two
// buttons, and nothing that needs scrolling to act on.
function buildTimer(a) {
  const base = `athletes/${a.slug}`;
  const today = a.byDate.get(TODAY);
  const plannedMin = today ? today.planned.reduce((x, p) => x + (p.minutes || 0), 0) : 0;
  const planLine = today && today.planned.length
    ? `${today.planned.map(p => esc(p.type)).join(' + ')}${plannedMin ? ` · ${plannedMin} min planned` : ''}${today.plannedMeters ? ` · ${C.fmtMeters(today.plannedMeters)}` : ''}`
    : 'No session planned for today — an unplanned session still counts.';

  // The guided run: today's sets in order, each with a share of the planned
  // minutes. This is the screen the athlete has open on the pool deck, so the
  // list sits in the same card as the clock — during a session the list IS the
  // runner, and the total above it stays pinned while the steps scroll.
  const plan = planSteps(today ? today.planned : []);
  const hasSteps = plan.steps.length > 0;

  const stage = `<div class="timer-stage${hasSteps ? ' with-steps' : ''}">
    <p class="muted" style="margin:0 0 4px">${esc(dowShort(TODAY))} ${esc(niceDate(TODAY))}</p>
    <p style="margin:0 0 10px;font-weight:600">${planLine}</p>
    ${clockWidget({
      slug: a.slug, date: TODAY, plannedMin: plannedMin || null,
      plannedLabel: plannedMin ? `${plannedMin} min planned` : '', big: true,
      steps: hasSteps ? stepsPayload(plan) : null, planId: plan.id,
    })}
    ${hasSteps ? C.stepList(plan, { slug: a.slug, date: TODAY }) : ''}
  </div>`;

  // The estimates are the plan's own minutes divided up, and the wording has to
  // keep saying so — a kid reading "12 min" on a set should know it is a share of
  // the 90 the plan asked for, not a rule somebody timed.
  const estNote = hasSteps
    ? (plan.scaled
      ? `Each step's time is an estimate — your ${plan.plannedMin} planned minutes${plan.multi ? ' across both sessions' : ''}, split across the ${plan.steps.length} steps. They add up to ${plan.plannedMin} min.`
      : `Each step's time is an estimate from the set itself (this day's plan has no total), and they add up to about ${plan.totalEstMin} min.`)
    : '';

  // The list itself is up in the stage — one list per day per page, because the
  // runtime finds it by slug and date. So this card explains how the run works
  // and nothing more.
  const sets = hasSteps
    ? `<div class="card">
         <h3>How the steps work</h3>
         <p class="sub" style="margin:.2em 0 0">${esc(estNote)} Tick a step off when you touch the
           wall; the next one waits, resting, until you tap <strong>Start step</strong> — that
           rest counts on the step you just finished, which is where you really spent it.
           If a step's time runs out first the list moves on by itself, and if you were still
           swimming, <strong>Still on step</strong> hands the time back and tells your log that
           set ran long. Want another go at the set you are on? <strong>Restart step</strong>
           starts its time over and your training clock keeps running.</p>
       </div>`
    : today && today.planned.length
      ? `<h2>Today’s sets</h2><div class="card">${today.planned.map(C.sessionBlock).join('')}</div>`
      : '';

  // Clock records that already made it into a log file — the permanent ones.
  const clocked = a.days.filter(d => d.log && d.log.clock).slice(-8).reverse();
  const history = clocked.length
    ? `<h2>Clocked sessions</h2>
       <p class="sub">Saved in your log files. Times still sitting in the browser are on the
         card above until you paste them into a log.</p>
       ${C.rowList(clocked.map(d => C.row({
         title: `${esc(dowShort(d.date))} ${esc(niceDate(d.date))}`,
         sub: `${esc(d.log.clock.in || '')}${d.log.clock.out ? `–${esc(d.log.clock.out)}` : ''}${d.log.clock.pauses ? ` · ${d.log.clock.pauses} pause${d.log.clock.pauses > 1 ? 's' : ''}` : ''}`,
         value: d.log.clock.minutes ? `${d.log.clock.minutes} min` : '',
         badge: d.log.clock.plannedMinutes && d.log.clock.minutes
           ? `<span class="badge${d.log.clock.minutes >= d.log.clock.plannedMinutes ? ' good' : ' warn'}">${d.log.clock.minutes >= d.log.clock.plannedMinutes ? 'full' : 'short'} of ${d.log.clock.plannedMinutes}′</span>`
           : '',
       })))}`
    : '';

  const body = `<h1>Timer</h1>
    <p class="sub">${hasSteps
      ? 'Tap start and follow the steps. The time is kept on this device, even offline.'
      : 'Tap start when you get in the water, finish when you get out. The time is kept on this device, even offline.'}</p>
    ${stage}
    <div class="card">
      <h3>How this reaches your training log</h3>
      <ol class="tight" style="margin:6px 0 0">
        <li>Finish the session — the elapsed time is saved on this device.</li>
        <li>Tap <strong>Copy for log</strong>.${hasSteps
          ? ' It copies your total <em>and</em> a table of every step: what it was estimated at, what it actually took, and which ones you had to come back to.'
          : ''}</li>
        <li>Run the <code>training-log</code> skill and paste it in. It goes into
          <code>logs/${esc(TODAY)}.md</code> and becomes part of your record.</li>
      </ol>
    </div>
    ${sets}
    ${history}`;

  write(`${base}/timer.html`, page({
    title: `${a.profile.meta.name} — timer`, depth: 2, nav: 'timer',
    who: a.profile.meta.name, body,
  }));
}

// ---------- Log ----------

function buildLog(a) {
  const base = `athletes/${a.slug}`;
  const k = a.kpis;
  const logged = a.days.filter(d => d.log).slice().reverse();

  const rows = logged.map(d => {
    const season = a.seasons.find(s => s.logEntries.some(l => l.date === d.date));
    const st = C.statusOf(d, TODAY);
    const bits = [
      d.log.type || 'Swim',
      d.log.clock && d.log.clock.minutes ? `${d.log.clock.minutes} min clocked` : (d.log.minutes ? `${d.log.minutes} min` : ''),
      d.condition != null ? `condition ${C.fmtCond(d.condition)}` : '',
      d.log.reps.length ? `${d.log.reps.length} timed rep${d.log.reps.length > 1 ? 's' : ''}` : '',
    ].filter(Boolean).join(' · ');
    return C.row({
      title: `${esc(dowShort(d.date))} ${esc(niceDate(d.date))}`,
      sub: esc(bits),
      value: d.loggedMeters ? `${d.approx ? '~' : ''}${C.fmtMeters(d.loggedMeters)}` : '',
      badge: d.pain ? '<span class="badge crit">body flag</span>'
        : st && st.dot !== 'done' ? `<span class="badge warn">${esc(st.label.replace('Logged — ', ''))}</span>` : '',
      href: season ? `seasons/${season.season}/logs/${d.date}.html` : null,
    });
  });

  const todayDay = a.byDate.get(TODAY);
  const todayCard = todayDay && todayDay.log
    ? `<div class="card"><h3>Today is logged ✓</h3>
        <p class="muted" style="margin:.2em 0 0">${esc(todayDay.log.session || '')}${todayDay.loggedMeters ? ` · ${C.fmtMeters(todayDay.loggedMeters)}` : ''}</p></div>`
    : `<div class="card"><h3>Write today’s log</h3>
        <p class="muted" style="margin:.2em 0 0">Memory right after practice is the most accurate.
          Run the <code>training-log</code> skill and it will ask you a few short questions.
          ${todayDay && todayDay.planned.length ? 'Today’s plan is already in the file it starts from.' : ''}</p>
        <div class="btn-row"><a class="btn" href="timer.html">Open the timer</a></div></div>`;

  const missed = k.missedLogs.length
    ? `<h2>Missing logs</h2>
       <p class="sub">Planned days in the last 3 weeks with no log. Writing one — even a bad
         day — is what makes every number on Progress true.</p>
       ${C.rowList(k.missedLogs.slice().reverse().map(iso => C.row({
         title: `${esc(dowShort(iso))} ${esc(niceDate(iso))}`,
         sub: (a.byDate.get(iso).planned.map(p => esc(p.type) + (p.minutes ? ` ${p.minutes} min` : '')).join(' + ')),
         badge: '<span class="badge crit">no log</span>',
       })))}`
    : '';

  const body = `<h1>Training log</h1>
    <p class="sub">${logged.length} session${logged.length === 1 ? '' : 's'} written so far.</p>
    ${todayCard}
    ${missed}
    ${rows.length ? `<h2>Every session</h2>${C.rowList(rows)}` : '<div class="card"><p class="empty">No logs yet. Your first one starts the streak.</p></div>'}`;

  write(`${base}/log.html`, page({
    title: `${a.profile.meta.name} — log`, depth: 2, nav: 'log',
    who: a.profile.meta.name, body,
  }));
}

// ---------- More ----------

function buildMore(a) {
  const base = `athletes/${a.slug}`;
  const s = a.seasons[0];
  const p = a.profile.meta;

  const pbCard = a.pbs.length
    ? `<h2>Personal bests</h2><div class="card">
        <div class="table-wrap"><table>
        <thead><tr><th>Event</th><th>Course</th><th class="num">Time</th><th>Date</th></tr></thead>
        <tbody>${a.pbs.map(x => `<tr><td>${esc(x.event)}</td><td>${esc(x.course)}</td>
          <td class="num"><strong>${esc(x.time)}</strong></td><td>${esc(x.date)}</td></tr>`).join('')}</tbody>
        </table></div>
        <p class="card-note">Practice targets on your weekly plans are computed from these.</p></div>`
    : '';

  const docCount = a.seasons.reduce((n, x) => n + x.weeks.length + x.logs.length + x.feedback.length, 0);

  const body = `<h1>More</h1>
    <p class="sub">${esc(p.name)} · ${esc(p.country)}${p.birth_year ? ` · born ${esc(String(p.birth_year))}` : ''}${s ? ` · ${esc(seasonLabel(a, s))}` : ''}</p>
    ${C.rowList([
      C.row({ title: 'Season plan', sub: 'The year in phases, meets, and every document', value: `${docCount} docs`, href: 'season.html' }),
      C.row({ title: 'Yearbook', sub: 'Meet results and moments of the year', href: 'yearbook.html' }),
      C.row({ title: 'Switch athlete', sub: 'Back to the athlete list', href: '../../index.html' }),
    ])}
    ${pbCard}
    <h2>App</h2>
    <div class="card">
      <h3>Install on your phone</h3>
      <p class="muted" style="margin:.2em 0 0" id="install-hint">Installed, the timer opens instantly
        and works with no signal in the pool building.</p>
      <div class="btn-row"><button class="btn primary" id="install-app" type="button" hidden>Install</button></div>
      <p class="muted" style="margin:10px 0 0">On iPhone: Share → <strong>Add to Home Screen</strong>.
        On Android: menu → <strong>Install app</strong>.</p>
    </div>
    <div class="card">
      <h3>Where the data lives</h3>
      <p class="muted" style="margin:.2em 0 0">Every plan, log, and piece of feedback is a markdown
        file in this repository — written by the <code>plan-week</code>, <code>training-log</code>,
        and <code>training-feedback</code> skills. This app only reads them. Clock times are the one
        exception: they sit in this browser until you paste them into a log.</p>
    </div>`;

  write(`${base}/more.html`, page({
    title: `${a.profile.meta.name} — more`, depth: 2, nav: 'more',
    who: a.profile.meta.name, body,
  }));
}

function consistencyCard(a) {
  const wk = M.trimLeadingEmpty(M.weeklySeries(a.days, TODAY, 12), 4);
  const rows = wk.map(w => {
    const mon = D.parseISO(w.start);
    return {
      label: w.weekId.replace(/^\d{4}-W/, 'W'),
      cells: Array.from({ length: 7 }, (_, i) => {
        const iso = D.fmtISO(D.addDays(mon, i));
        const day = a.byDate.get(iso);
        if (!day || (!day.planned.length && !day.log)) return { label: `${iso} · rest`, value: 0, planned: false, logged: false };
        return {
          label: `${iso} · ${dowShort(iso)}`,
          value: day.log ? day.loggedMeters : 0,
          planned: day.planned.length > 0,
          logged: !!day.log,
        };
      }),
    };
  });
  const totalDays = rows.reduce((x, r) => x + r.cells.filter(c => c.logged).length, 0);
  return `<h2>Consistency</h2>
  <div class="card">${C.chart({
    title: `Training days, last ${wk.length} week${wk.length === 1 ? '' : 's'}`,
    note: 'Darker = longer session. A dot marks a planned day with no log yet.',
    emptyMessage: 'No training days logged yet. One logged session lights up one square.',
    spec: {
      type: 'heat', fmt: 'm', dow: C.DOW,
      rows: rows.map(r => ({ label: r.label, cells: r.cells })),
    },
    table: {
      header: ['Week', 'Days logged', 'Distance', 'Sessions planned'],
      rows: wk.map(w => [w.weekId, String(w.sessions), C.fmtMeters(w.logged), String(w.plannedSessions)]),
    },
  })}
  <p class="muted" style="margin-top:12px">${totalDays} training day${totalDays === 1 ? '' : 's'} in the last ${wk.length} week${wk.length === 1 ? '' : 's'} · ${a.kpis.streakWeeks} week${a.kpis.streakWeeks === 1 ? '' : 's'} in a row with at least one session.</p>
  </div>`;
}

// ---------- Progress ----------

function buildProgress(a) {
  const base = `athletes/${a.slug}`;
  const k = a.kpis;
  const wk = M.weeklySeries(a.days, TODAY, 12);
  const mo = M.monthlySeries(a.days, TODAY, 12);
  const pace = M.paceSeries(a.days);

  // A comparison needs a real baseline. Where the previous period has no data
  // (a new athlete, or a first season), the tile says so instead of showing a
  // delta against zero — "+3,550 m vs a year ago" would be a meaningless win.
  const withBase = (d) => (d && d.prev > 0 ? { ...d, unit: 'm' } : null);
  const sessDelta = k.lastSession && k.prevSession
    ? { abs: k.lastSession.loggedMeters - k.prevSession.loggedMeters,
        pct: k.prevSession.loggedMeters ? (k.lastSession.loggedMeters - k.prevSession.loggedMeters) / k.prevSession.loggedMeters : null,
        unit: 'm' }
    : null;
  const compareTiles = `
    ${C.tile({ label: 'Last session', value: k.lastSession ? C.fmtMeters(k.lastSession.loggedMeters) : '–',
      delta: sessDelta,
      deltaLabel: k.prevSession ? `vs ${niceDate(k.prevSession.date)}` : '',
      note: k.lastSession ? `logged ${niceDate(k.lastSession.date)}` : 'no sessions logged yet' })}
    ${C.tile({ label: 'This week so far', value: C.fmtMeters(k.thisWeekToDate.meters),
      delta: k.thisWeekToDate.sessions ? withBase(k.compare.week.meters) : null,
      deltaLabel: !k.thisWeekToDate.sessions ? 'nothing logged yet this week'
        : k.lastWeekToDate.meters > 0 ? `vs ${C.fmtMeters(k.lastWeekToDate.meters)} by this day last week`
        : 'no sessions by this day last week',
      note: k.lastWeek.meters > 0 ? `last week finished on ${C.fmtMeters(k.lastWeek.meters)}` : '',
      spark: { values: wk.map(w => w.logged) } })}
    ${C.tile({ label: 'Month to date', value: C.fmtMeters(k.thisMonth.meters),
      delta: withBase(k.compare.month.meters),
      deltaLabel: k.lastMonth.meters > 0 ? 'vs the same point last month' : 'first month with logs',
      spark: { values: mo.map(m => m.meters) } })}
    ${C.tile({ label: 'Last 30 days', value: C.fmtMeters(k.last30.meters),
      delta: withBase(k.compare.rolling30.meters),
      deltaLabel: k.prev30.meters > 0 ? 'vs the 30 days before that' : '',
      note: k.compare.year.meters && k.compare.year.meters.prev > 0
        ? `a year ago: ${C.fmtMeters(k.compare.year.meters.prev)}`
        : 'no data from a year ago yet — this becomes your year-over-year baseline' })}
    ${C.tile({ label: 'Season to date', value: C.fmtMeters(k.seasonToDate.meters),
      note: `${k.seasonToDate.sessions} session${k.seasonToDate.sessions === 1 ? '' : 's'} · ${k.seasonToDate.days} training day${k.seasonToDate.days === 1 ? '' : 's'}` })}`;

  const moTrim = (() => {
    let i = 0;
    while (i < mo.length - 3 && mo[i].meters === 0 && mo[i].sessions === 0) i++;
    return mo.slice(i);
  })();
  const monthChart = C.chart({
    title: `Distance by month, last ${moTrim.length} month${moTrim.length === 1 ? '' : 's'}`,
    note: 'Each bar is what you logged that month. The current month is still filling up, so its bar is lighter.',
    height: 240,
    emptyMessage: 'No logged sessions yet. Every log you write adds to a bar here.',
    spec: {
      type: 'columns', fmt: 'm', tickFmt: 'mShort',
      x: moTrim.map(m => m.label), xFull: moTrim.map(m => m.month),
      series: [{ name: 'Logged', values: moTrim.map(m => m.meters), slot: 1, dim: moTrim.map(m => m.isCurrent) }],
      extra: moTrim.map(m => [{ name: 'sessions', value: String(m.sessions) }]),
    },
    table: {
      header: ['Month', 'Distance', 'Sessions', 'Avg condition'],
      rows: moTrim.map(m => [m.month, C.fmtMeters(m.meters), String(m.sessions), C.fmtCond(m.condition)]),
    },
  });

  const strokeRows = buildStrokeRows(a);
  const strokeChart = strokeRows.rows.length ? C.chart({
    title: 'Where the distance went, by stroke',
    note: 'Cumulative over the season, this month, and this week — so you can see whether a weak stroke is actually getting time.',
    legend: strokeRows.legend,
    spec: { type: 'stack', fmt: 'm', rows: strokeRows.rows },
    table: { header: ['Period', ...strokeRows.keys, 'Total'], rows: strokeRows.tableRows },
  }) : '';

  const zoneRows = buildZoneRows(a);
  const zoneChart = zoneRows.rows.length ? C.chart({
    title: 'Training zones',
    note: 'EN1 aerobic · EN2 threshold · EN3 race pace · SP sprint. Only distance from sets that named a zone.',
    legend: zoneRows.legend,
    spec: { type: 'stack', fmt: 'm', rows: zoneRows.rows },
    table: { header: ['Period', ...zoneRows.keys, 'Total'], rows: zoneRows.tableRows },
  }) : '';

  const wkTrim = M.trimLeadingEmpty(wk, 4);
  const adherenceChart = C.chart({
    title: `Sessions logged vs planned, last ${wkTrim.length} weeks`,
    note: 'The habit metric. Logging a session you cut short still counts — an honest log is what makes every other number here true.',
    height: 220,
    emptyMessage: 'Nothing planned or logged yet.',
    legend: [{ name: 'Logged', color: 'var(--series-1)' }, { name: 'Planned', color: 'var(--deemph)' }],
    spec: {
      type: 'columns', fmt: 'int',
      x: wkTrim.map(w => w.weekId.replace(/^\d{4}-W/, 'W')),
      xFull: wkTrim.map(w => `${w.weekId} · ${niceDate(w.start)}–${niceDate(w.end)}`),
      series: [
        { name: 'Logged', values: wkTrim.map(w => w.sessions), slot: 1 },
        { name: 'Planned', values: wkTrim.map(w => w.plannedSessions), color: 'var(--deemph)' },
      ],
    },
    table: {
      header: ['Week', 'Logged', 'Planned'],
      rows: wkTrim.map(w => [w.weekId, String(w.sessions), String(w.plannedSessions)]),
    },
  });

  // Practice times: one chart per rep spec with 2+ points, most-logged first.
  const paceCharts = pace.filter(p => p.points.length >= 2).slice(0, 3).map(p => {
    const pts = p.points;
    return `<div class="card">${C.chart({
      title: `${p.spec} — practice times`,
      note: 'Lower is faster. The line is what you actually swam; the flat rule is the target from your PB.',
      height: 250,
      spec: {
        type: 'line', fmt: 'time',
        x: pts.map(x => niceDate(x.date)), xFull: pts.map(x => `${x.date} · ${x.label}`),
        baseline: p.target, baselineLabel: `target ${D.secondsToTime(p.target)}`,
        series: [{ name: p.spec, values: pts.map(x => x.actual), slot: 1 }],
        extra: pts.map(x => x.note ? [{ name: x.note, value: '' }] : []),
      },
      table: {
        header: ['Date', 'Rep', 'Target', 'Actual', 'Note'],
        rows: pts.map(x => [x.date, x.label, x.target != null ? D.secondsToTime(x.target) : '–', D.secondsToTime(x.actual), x.note || '']),
      },
    })}
    <p class="muted" style="margin:10px 0 0">Best in practice: <strong>${esc(D.secondsToTime(p.best))}</strong> · ${pts.length} timed reps logged</p></div>`;
  }).join('');

  const pbCard = a.pbs.length ? `<div class="card"><h3>Personal bests</h3>
    <p class="card-note">Meet times. Practice times above are measured against targets derived from these.</p>
    <div class="table-wrap"><table><thead><tr><th>Event</th><th>Course</th><th class="num">Time</th><th>Date</th><th>Meet</th></tr></thead>
    <tbody>${a.pbs.map(p => `<tr><td>${esc(p.event)}</td><td>${esc(p.course)}</td><td class="num"><strong>${esc(p.time)}</strong></td><td>${esc(p.date)}</td><td>${esc(p.meet)}</td></tr>`).join('')}</tbody></table></div></div>` : '';

  const body = `<h1>Progress</h1>
    <p class="sub">Better than yesterday, last week, last month, last year — the comparisons that make a habit visible.</p>
    <div class="kpi-row">${compareTiles}</div>
    <h2>Volume over time</h2>
    <div class="card">${monthChart}</div>
    ${strokeChart ? `<h2>What you actually trained</h2><div class="card">${strokeChart}</div>` : ''}
    ${zoneChart ? `<div class="card">${zoneChart}</div>` : ''}
    <h2>Keeping the promise</h2>
    <div class="card">${adherenceChart}</div>
    ${consistencyCard(a)}
    ${paceCharts ? `<h2>Are the times moving?</h2>${paceCharts}` : ''}
    ${pbCard}
    ${k.reflections.length ? `<div class="card"><h3>Use this for your retrospective</h3>
      <p class="card-note">When a week goes well or badly, these are the questions the data raises.</p>
      <ul class="reflect">${k.reflections.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}`;

  write(`${base}/progress.html`, page({
    title: `${a.profile.meta.name} — progress`, depth: 2, nav: 'progress',
    who: a.profile.meta.name, body,
  }));
}

const STROKE_SLOTS = { Free: 1, Back: 2, Breast: 3, Fly: 4, IM: 5, 'Drill/Other': 6 };
const ZONE_SLOTS = { EN1: 1, EN2: 2, EN3: 3, SP: 4 };

function periodAggs(a) {
  const t = D.parseISO(TODAY);
  const cur = D.isoWeek(t);
  const mon = D.mondayOfISOWeek(cur.year, cur.week);
  const mFirst = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1));
  const seasonStart = a.seasons.length ? M.seasonStartISO(a.seasons[0].season) : null;
  return [
    { label: 'This week', agg: M.aggregate(a.days, D.fmtISO(mon), D.fmtISO(D.addDays(mon, 6))) },
    { label: 'This month', agg: M.aggregate(a.days, D.fmtISO(mFirst), TODAY) },
    { label: 'Season', agg: M.aggregate(a.days, seasonStart || '0000-01-01', TODAY) },
  ];
}

function buildStrokeRows(a) {
  const periods = periodAggs(a);
  const keys = M.STROKES.filter(s => periods.some(p => (p.agg.byStroke[s] || 0) > 0));
  if (!keys.length) return { rows: [], legend: [], keys: [], tableRows: [] };
  return {
    keys,
    legend: keys.map(k => ({ name: k, color: `var(--series-${STROKE_SLOTS[k] || 6})` })),
    rows: periods.filter(p => p.agg.meters > 0).map(p => ({
      label: p.label,
      segments: keys.map(k => ({ name: k, value: p.agg.byStroke[k] || 0, slot: STROKE_SLOTS[k] || 6, onDark: true })),
    })),
    tableRows: periods.map(p => [p.label, ...keys.map(k => C.fmtMeters(p.agg.byStroke[k] || 0)), C.fmtMeters(p.agg.meters)]),
  };
}

function buildZoneRows(a) {
  const periods = periodAggs(a);
  const keys = M.ZONES.filter(z => periods.some(p => (p.agg.byZone[z] || 0) > 0));
  if (!keys.length) return { rows: [], legend: [], keys: [], tableRows: [] };
  return {
    keys,
    legend: keys.map(k => ({ name: k, color: `var(--series-${ZONE_SLOTS[k]})` })),
    rows: periods.filter(p => keys.some(k => (p.agg.byZone[k] || 0) > 0)).map(p => ({
      label: p.label,
      segments: keys.map(k => ({ name: k, value: p.agg.byZone[k] || 0, slot: ZONE_SLOTS[k], onDark: true })),
    })),
    tableRows: periods.map(p => [p.label, ...keys.map(k => C.fmtMeters(p.agg.byZone[k] || 0)),
      C.fmtMeters(keys.reduce((x, k) => x + (p.agg.byZone[k] || 0), 0))]),
  };
}

// ---------- season plan, documents, yearbook ----------

function buildSeasonPage(a) {
  const base = `athletes/${a.slug}`;
  const sections = a.seasons.map((s, idx) => {
    const phase = currentPhaseName(s.plan);
    const goal = s.plan ? s.plan.meta.goal : '';
    const seasonStart = M.seasonStartISO(s.season);
    const agg = M.aggregate(a.days, seasonStart || '0000-01-01', TODAY);
    const links = (items, sub, label) => items.length
      ? `<h4>${label}</h4><ul class="tight">` + items.slice().reverse().map(it => {
          const name = it.file.replace(/\.md$/, '');
          const extra = it.meta.focus || it.meta.coach_grade || it.meta.session || '';
          return `<li><a href="seasons/${s.season}/${sub}/${name}.html">${name}</a>${extra ? ` — <span class="muted">${esc(extra)}</span>` : ''}</li>`;
        }).join('') + '</ul>'
      : '';
    return `<h2>${esc(seasonLabel(a, s))}${idx === 0 ? ' <span class="badge accent">current</span>' : ''}</h2>
      ${goal ? `<p style="font-weight:600">🎯 ${esc(goal)}${phase ? ` <span class="badge">${esc(phase)}</span>` : ''}</p>` : ''}
      <div class="kpi-row">
        ${C.tile({ label: 'Distance logged', value: C.fmtMeters(agg.meters) })}
        ${C.tile({ label: 'Training days', value: String(agg.days) })}
        ${C.tile({ label: 'Plan adherence', value: agg.adherence == null ? '–' : C.fmtPct(agg.adherence), meter: agg.adherence == null ? null : { pct: agg.adherence } })}
        ${C.tile({ label: 'Reps on target', value: agg.onTarget == null ? '–' : C.fmtPct(agg.onTarget), note: agg.repsN ? `${agg.repsHit} of ${agg.repsN}` : '' })}
      </div>
      ${s.plan ? `<div class="card">${mdToHtml(s.plan.body)}</div>` : ''}
      <div class="card"><h3>Documents</h3>
        ${links(s.weeks, 'weeks', 'Weekly plans')}
        ${links(s.logs, 'logs', 'Training logs')}
        ${links(s.feedback, 'feedback', 'Coach feedback')}
      </div>`;
  }).join('');

  write(`${base}/season.html`, page({
    title: `${a.profile.meta.name} — season plan`, depth: 2, nav: 'more',
    who: a.profile.meta.name,
    body: `<h1>Season plan</h1>
      <p class="sub">The year in phases, plus every plan, log, and piece of feedback.</p>${sections}`,
  }));
}

function buildDocs(a) {
  // Relative depths, counted once so they can't drift:
  //   athletes/<slug>/seasons/<season>/season-plan.html  → 4 dirs deep, athlete is 2 up
  //   athletes/<slug>/seasons/<season>/<sub>/<name>.html  → 5 dirs deep, athlete is 3 up
  const up = (n) => '../'.repeat(n);
  for (const s of a.seasons) {
    const base = `athletes/${a.slug}/seasons/${s.season}`;
    const shell = (depth, extra) => {
      const toAthlete = up(depth - 2);
      const toRoot = up(depth);
      return {
        depth, navBase: toAthlete,
        who: a.profile.meta.name, athleteHref: `${up(depth)}athletes.html`,
        crumb: `<a href="${toRoot}index.html">Athletes</a> / <a href="${toAthlete}index.html">${esc(a.profile.meta.name)}</a> / ${extra}`,
        toAthlete,
      };
    };
    const renderDocs = (items, sub, titlePrefix, navKey) => {
      for (const it of items) {
        const name = it.file.replace(/\.md$/, '');
        const meta = Object.entries(it.meta).map(([k, v]) => `<strong>${esc(k)}</strong> ${esc(v)}`).join(' · ');
        const sh = shell(5, titlePrefix);
        write(`${base}/${sub}/${name}.html`, page({
          title: `${titlePrefix} ${name}`, nav: navKey, ...sh,
          body: `<h1>${titlePrefix} — ${esc(name)}</h1><p class="muted">${meta}</p>
            <p class="muted"><a href="${sh.toAthlete}index.html${/^\d{4}-\d{2}-\d{2}$/.test(name) ? `#day-${name}` : ''}">See this ${sub === 'logs' ? 'day' : 'week'} in the schedule →</a></p>
            ${mdToHtml(it.body)}`,
        }));
      }
    };
    renderDocs(s.weeks, 'weeks', 'Weekly plan', 'schedule');
    renderDocs(s.logs, 'logs', 'Training log', 'log');
    renderDocs(s.feedback, 'feedback', 'Coach feedback', 'more');
    if (s.plan) {
      write(`${base}/season-plan.html`, page({
        title: `${a.profile.meta.name} season plan`, nav: 'more', ...shell(4, 'Season plan'),
        body: `<h1>Season plan — ${esc(seasonLabel(a, s))}</h1>${mdToHtml(s.plan.body)}`,
      }));
    }
    copyPhotos(s, base);
  }
}

function copyPhotos(s, base) {
  for (const ph of s.photos) {
    const src = path.join(s.dir, 'yearbook', 'photos', ph);
    const dst = path.join(DIST, base, 'photos', ph);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

function buildYearbook(a) {
  const base = `athletes/${a.slug}`;
  const seasons = a.seasons.map(s => ({
    season: s.season,
    slides: s.records.map(r => ({
      title: r.meta.title || r.file.replace(/\.md$/, ''),
      date: r.meta.date || '',
      photo: r.meta.photo && s.photos.includes(r.meta.photo)
        ? `seasons/${s.season}/photos/${r.meta.photo}` : null,
      html: mdToHtml(r.body),
    })),
  }));
  const slides = seasons.flatMap(s => s.slides).sort((x, y) => String(y.date).localeCompare(String(x.date)));
  const body = `<h1>Yearbook</h1>
    <p class="sub">Meet results and moments of the year. Parents: drop photos into
      <code>yearbook/photos/</code> and stories into <code>yearbook/records/*.md</code>.</p>
    ${slides.length === 0 ? '<div class="card"><p class="empty">No records yet. Save the moment from your first meet!</p></div>' : `
    <div class="yb-controls">
      <button id="prev" type="button" aria-label="Previous">◀</button>
      <button id="play" type="button">▶ Play</button>
      <button id="next" type="button" aria-label="Next">▶</button>
      <span class="muted" id="pos"></span>
    </div>
    <div class="yb-stage"><img id="yb-img" alt=""></div>
    <div class="yb-caption"><h3 id="yb-title" style="margin:0"></h3><div id="yb-body"></div></div>`}`;
  const script = slides.length ? `
(function(){
  var slides=${JSON.stringify(slides)},i=0,timer=null;
  var img=document.getElementById('yb-img');
  function show(n){i=(n+slides.length)%slides.length;var s=slides[i];
    img.style.display=s.photo?'':'none';if(s.photo)img.src=s.photo;
    img.alt=s.title;
    document.getElementById('yb-title').textContent=(s.date?s.date+' — ':'')+s.title;
    document.getElementById('yb-body').innerHTML=s.html;
    document.getElementById('pos').textContent=(i+1)+' / '+slides.length;}
  document.getElementById('prev').onclick=function(){show(i-1);};
  document.getElementById('next').onclick=function(){show(i+1);};
  document.getElementById('play').onclick=function(){
    if(timer){clearInterval(timer);timer=null;this.textContent='▶ Play';}
    else{timer=setInterval(function(){show(i+1);},5000);this.textContent='⏸ Pause';show(i+1);}};
  show(0);
})();` : '';
  write(`${base}/yearbook.html`, page({
    title: `${a.profile.meta.name} — yearbook`, depth: 2, nav: 'more',
    who: a.profile.meta.name, body, script,
  }));
}

// ---------- run ----------

fs.rmSync(DIST, { recursive: true, force: true });
const athletes = loadAthletes();
buildIndex(athletes);
for (const a of athletes) {
  buildSchedule(a);
  buildTimer(a);
  buildLog(a);
  buildProgress(a);
  buildMore(a);
  buildSeasonPage(a);
  buildYearbook(a);
  buildDocs(a);
}

// ---------- app packaging ----------

// The offline shell: the root, plus every athlete's five app screens. Kept to the
// screens a swimmer needs at the pool — the document pages fall back to the
// network and are cached as they get read.
const SHELL = ['./', './index.html', './athletes.html', './icons/icon.svg']
  .concat(athletes.flatMap(a => NAV.map(n => `./athletes/${a.slug}/${n.file}`)));

write('manifest.webmanifest', PWA.manifest());
write('icons/icon.svg', PWA.ICON);
write('icons/icon-maskable.svg', PWA.ICON_MASKABLE);
// The version is the build date, so a deploy retires the installed shell.
write('sw.js', PWA.serviceWorker(TODAY.replace(/-/g, ''), SHELL));

fs.writeFileSync(path.join(DIST, '.nojekyll'), '');
console.log(`✅ built docs/ for ${athletes.length} athlete(s) · today = ${TODAY} · ${SHELL.length} shell files precached`);

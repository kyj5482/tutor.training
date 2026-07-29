// Server-rendered chart shells + KPI/calendar components.
// Each chart figure carries its spec in data-chart (drawn by chart-runtime.js) and
// a server-rendered <table> twin, so every value is reachable without JS or hover.
const { esc, inline } = require('./md');
const D = require('./dates');

let uid = 0;
const nextId = (p) => `${p}-${++uid}`;

function fmtMeters(v) {
  if (v == null) return '–';
  return v >= 10000 ? `${(v / 1000).toFixed(1)} km` : `${Math.round(v).toLocaleString('en-US')} m`;
}
function fmtPct(v) { return v == null ? '–' : `${Math.round(v * 100)}%`; }
function fmtCond(v) { return v == null ? '–' : `${Math.round(v * 10) / 10}/5`; }
const FMT = { m: fmtMeters, mShort: fmtMeters, int: v => (v == null ? '–' : Math.round(v).toLocaleString('en-US')), pct: fmtPct, cond: fmtCond, time: D.secondsToTime, min: v => (v == null ? '–' : `${v} min`) };
const applyFmt = (name, v) => (FMT[name] || FMT.int)(v);

// ---------- chart figure ----------

// An all-zero chart is bare axes with no marks — worse than saying so in words.
function hasData(spec) {
  if (!spec) return false;
  if (spec.type === 'stack') return (spec.rows || []).some(r => r.segments.some(s => s.value > 0));
  if (spec.type === 'heat') return (spec.rows || []).some(r => r.cells.some(c => c && c.value > 0));
  if (spec.type === 'spark') return (spec.values || []).filter(v => v != null).length > 1;
  return (spec.series || []).some(s => s.values.some(v => v != null && v !== 0));
}

function emptyChart({ title, note, message }) {
  return `<figure class="chart"><div class="card-head"><h3>${esc(title)}</h3></div>
    ${note ? `<p class="card-note">${esc(note)}</p>` : ''}
    <p class="empty">${esc(message || 'Nothing logged yet — this chart fills in as you log sessions.')}</p></figure>`;
}

function chart({ title, note, spec, legend, table, height, emptyMessage }) {
  if (!hasData(spec)) return emptyChart({ title, note, message: emptyMessage });
  const id = nextId('tbl');
  const legendHtml = legend && legend.length > 1
    ? `<div class="legend">${legend.map(l => `<span class="item"><span class="${l.kind === 'line' ? 'stroke' : 'swatch'}" style="background:${l.color}"></span>${esc(l.name)}</span>`).join('')}</div>`
    : '';
  const tableHtml = table
    ? `<div class="table-wrap chart-table" id="${id}"><table><caption class="visually-hidden">${esc(title)}</caption>
        <thead><tr>${table.header.map((h, i) => `<th${i ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${table.rows.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
    : '';
  return `<figure class="chart" data-chart='${esc(JSON.stringify({ height, ...spec }))}'>
    <div class="card-head">
      <h3>${esc(title)}</h3>
      ${table ? `<button class="table-toggle" data-table-for="${id}" hidden>Table view</button>` : ''}
    </div>
    ${note ? `<p class="card-note">${esc(note)}</p>` : ''}
    ${legendHtml}
    <div><svg class="viz" role="img" aria-label="${esc(title)}"></svg></div>
    ${tableHtml}
  </figure>`;
}

// ---------- KPI tile ----------

// delta: { abs, pct, prev } · goodDirection: 'up' | 'down' | null (neutral)
function tile({ label, value, unit, delta, deltaLabel, goodDirection = 'up', spark, meter, note }) {
  let deltaHtml = '';
  if (delta && delta.abs != null && isFinite(delta.abs)) {
    const zero = Math.abs(delta.abs) < 1e-9;
    const up = delta.abs > 0;
    const good = goodDirection === null ? null : (up === (goodDirection === 'up'));
    const cls = zero || good === null ? '' : good ? ' up' : ' down';
    const arrow = zero ? '→' : up ? '↑' : '↓';
    // With no previous value there is no percentage to state; fall back to the
    // absolute change in the tile's own unit rather than printing a bare number.
    const text = delta.text != null ? delta.text
      : delta.pct != null && isFinite(delta.pct) ? `${Math.abs(Math.round(delta.pct * 100))}%`
      : delta.unit === 'm' ? fmtMeters(Math.abs(delta.abs))
      : String(Math.abs(Math.round(delta.abs * 10) / 10));
    deltaHtml = `<span class="delta${cls}"><span class="arrow" aria-hidden="true">${arrow}</span> ${esc(zero ? 'same' : text)} <span class="muted">${esc(deltaLabel || '')}</span></span>`;
  } else if (deltaLabel) {
    deltaHtml = `<span class="delta muted">${esc(deltaLabel)}</span>`;
  }
  const sparkHtml = spark && spark.values.filter(v => v != null).length > 1
    ? `<figure class="chart spark" data-chart='${esc(JSON.stringify({ type: 'spark', height: 30, values: spark.values }))}'>
        <svg class="viz" role="img" aria-label="${esc(label)} trend, last ${spark.values.length} ${esc(spark.unit || 'periods')}"></svg></figure>`
    : '';
  const meterHtml = meter
    ? `<span class="meter${meter.state ? ' ' + meter.state : ''}"><span style="width:${Math.max(0, Math.min(100, Math.round(meter.pct * 100)))}%"></span></span>`
    : '';
  return `<div class="tile">
    <span class="label">${esc(label)}</span>
    <span class="value">${esc(value)}${unit ? `<span class="unit"> ${esc(unit)}</span>` : ''}</span>
    ${meterHtml}${deltaHtml}${note ? `<span class="delta muted">${esc(note)}</span>` : ''}${sparkHtml}
  </div>`;
}

// ---------- calendar ----------

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function statusOf(day, todayISO) {
  if (day.pain) return { dot: 'pain', label: 'Body flag — talk to your coach' };
  if (day.log) {
    if (day.completed === 'partial') return { dot: 'partial', label: 'Logged — partly done' };
    if (day.completed === 'false') return { dot: 'missed', label: 'Logged — not completed' };
    return { dot: 'done', label: 'Done + logged' };
  }
  if (day.planned.length && day.date < todayISO) return { dot: 'missed', label: 'Planned, no log' };
  if (day.planned.length) return { dot: 'planned', label: 'Planned' };
  return null;
}

function cell(dateISO, day, { todayISO, outOfRange, compact }) {
  const d = D.parseISO(dateISO);
  const dnum = d.getUTCDate();
  const st = day ? statusOf(day, todayISO) : null;
  const has = day && (day.planned.length || day.log);
  const cls = ['cal-cell'];
  if (outOfRange) cls.push('out');
  if (dateISO === todayISO) cls.push('today');
  if (!has) cls.push('rest');
  const chips = has
    ? (day.planned.length
        ? day.planned.map(s => `<span class="cal-chip ${s.type === 'Dryland' ? 'dry' : 'swim'}">${esc(s.type === 'Dryland' ? 'Dryland' : 'Swim')}${s.minutes ? ` ${s.minutes}′` : ''}</span>`).join('')
        : `<span class="cal-chip swim">${esc(day.log.type === 'Dryland' ? 'Dryland' : 'Swim')}${day.log.minutes ? ` ${day.log.minutes}′` : ''}</span>`)
    : '';
  const vol = day && day.log && day.loggedMeters
    ? `<span class="cal-vol">${day.approx ? '~' : ''}${fmtMeters(day.loggedMeters)}</span>`
    : (day && day.plannedMeters && !day.log ? `<span class="cal-vol">plan ${fmtMeters(day.plannedMeters)}</span>` : '');
  const aria = `${dateISO}${st ? ' — ' + st.label : ' — rest day'}`;
  const tag = has ? 'button' : 'div';
  return `<${tag} class="${cls.join(' ')}"${has ? ` data-day="${dateISO}" aria-pressed="false"` : ''} aria-label="${esc(aria)}">
    <span class="dnum">${dnum}${compact ? '' : ''}</span>
    ${st ? `<span class="cal-dots"><span class="dot ${st.dot}" title="${esc(st.label)}"></span>${day.log && day.log.condition ? `<span class="muted" style="font-size:.66rem">c${day.log.condition}</span>` : ''}</span>` : ''}
    ${chips}${vol}
  </${tag}>`;
}

function monthGrid(monthISO, byDate, todayISO) {
  const [y, m] = monthISO.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const start = D.addDays(first, -lead);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = D.addDays(start, i);
    const iso = D.fmtISO(d);
    if (i >= 35 && d.getUTCMonth() !== m - 1) break;
    cells.push(cell(iso, byDate.get(iso), {
      todayISO, outOfRange: d.getUTCMonth() !== m - 1, compact: true,
    }));
  }
  return `<div class="cal-grid" role="grid">${DOW.map(d => `<div class="cal-dow" role="columnheader">${d}</div>`).join('')}${cells.join('')}</div>`;
}

function weekStrip(weekId, byDate, todayISO) {
  const wk = D.parseWeekId(weekId);
  const monday = D.mondayOfISOWeek(wk.year, wk.week);
  const cells = [];
  for (let i = 0; i < 7; i++) {
    const iso = D.fmtISO(D.addDays(monday, i));
    cells.push(cell(iso, byDate.get(iso), { todayISO }));
  }
  return `<div class="week-strip" role="grid">${DOW.map((d, i) => {
    const iso = D.fmtISO(D.addDays(monday, i));
    return `<div class="cal-dow" role="columnheader">${d} <span style="opacity:.7">${D.parseISO(iso).getUTCDate()}</span></div>`;
  }).join('')}${cells.join('')}</div>`;
}

function calLegend() {
  return `<div class="legend" style="margin-top:10px">
    <span class="item"><span class="dot done"></span>Done + logged</span>
    <span class="item"><span class="dot partial"></span>Partly done</span>
    <span class="item"><span class="dot missed"></span>Planned, no log</span>
    <span class="item"><span class="dot planned"></span>Coming up</span>
  </div>`;
}

// ---------- day detail ----------

function sessionBlock(s) {
  // Set lines are markdown; coaches bold the key instruction inside them
  // ("**first 2 reps at 1:13**"), so run inline formatting on the rest of the
  // line too — otherwise the asterisks show up literally.
  const sets = s.body.split('\n').filter(l => l.trim()).map(l => {
    const b = l.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    if (b) return `<p class="set"><b>${inline(b[1])}</b> ${inline(b[2])}</p>`;
    if (/^-\s+/.test(l)) return `<p class="set muted">• ${inline(l.replace(/^-\s+/, ''))}</p>`;
    return `<p class="set">${inline(l.trim())}</p>`;
  }).join('');
  return `<div class="session${s.type === 'Dryland' ? ' dry' : ''}">
    <h4>${esc(s.type)}${s.minutes ? ` · ${s.minutes} min` : ''}${s.meters ? ` · ${fmtMeters(s.meters)}` : ''}</h4>
    ${s.note ? `<p class="muted" style="margin:0">${esc(s.note)}</p>` : ''}
    ${sets}
  </div>`;
}

function dayDetail(day, { todayISO, weekHref, logHref }) {
  const d = D.parseISO(day.date);
  const nice = `${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][(d.getUTCDay() + 6) % 7]}, ${d.getUTCDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const st = statusOf(day, todayISO);
  const log = day.log;
  const repRows = log && log.reps.length
    ? `<div class="table-wrap"><table><thead><tr><th>Rep</th><th class="num">Target</th><th class="num">Actual</th><th class="num">Δ</th><th>Note</th></tr></thead><tbody>${
        log.reps.map(r => {
          const diff = r.targetHigh != null ? r.actual - r.targetHigh : null;
          const badge = r.hit == null ? '' : r.hit ? '<span class="badge good">on target</span>' : '<span class="badge warn">over</span>';
          return `<tr><td>${esc(r.label)}</td><td class="num">${esc(r.target != null ? D.secondsToTime(r.target) : '–')}</td>
            <td class="num"><strong>${esc(D.secondsToTime(r.actual))}</strong></td>
            <td class="num">${diff == null ? '–' : `${diff > 0 ? '+' : ''}${(Math.round(diff * 10) / 10)}s`} ${badge}</td>
            <td>${esc(r.note || '')}</td></tr>`;
        }).join('')}</tbody></table></div>`
    : '';
  return `<div class="card day-panel" id="day-${day.date}">
    <div class="card-head">
      <h3>${esc(nice)}</h3>
      ${st ? `<span class="badge${st.dot === 'done' ? ' good' : st.dot === 'partial' ? ' warn' : st.dot === 'missed' ? ' crit' : ''}">${esc(st.label)}</span>` : '<span class="badge">Rest day</span>'}
      ${day.date === todayISO ? '<span class="badge accent">Today</span>' : ''}
    </div>
    ${day.pain ? `<div class="alert"><p class="t">Body flag in this log</p><p style="margin:0">Talk to your coach and your parents before the next session.</p></div>` : ''}
    ${day.planned.length ? `<h4 style="margin:14px 0 0">Plan${weekHref ? ` <a class="muted" href="${weekHref}" style="font-weight:400;font-size:.8rem">week plan →</a>` : ''}</h4>${day.planned.map(sessionBlock).join('')}` : ''}
    ${log ? `<h4 style="margin:16px 0 4px">Log${logHref ? ` <a class="muted" href="${logHref}" style="font-weight:400;font-size:.8rem">full log →</a>` : ''}</h4>
      <p class="status-line">${esc(log.session)}${log.condition ? ` · condition ${log.condition}/5` : ''}${day.loggedMeters ? ` · ${fmtMeters(day.loggedMeters)}${day.approx ? '<span class="muted" style="font-weight:400"> (plan distance — this session was cut short)</span>' : ''}` : ''}</p>
      ${repRows}
      ${log.wentWell.length ? `<h4 style="margin:12px 0 2px">What went well</h4><ul class="tight">${log.wentWell.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      ${log.toImprove.length ? `<h4 style="margin:12px 0 2px">What to improve</h4><ul class="tight">${log.toImprove.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`
      : day.planned.length
        ? `<p class="empty">No log for this day yet.${day.date <= todayISO ? ' Write it with the <code>training-log</code> skill — memory right after practice is the most accurate.' : ''}</p>`
        : '<p class="empty">Nothing planned. Rest is part of the plan too.</p>'}
  </div>`;
}

module.exports = {
  chart, hasData, tile, monthGrid, weekStrip, calLegend, dayDetail, sessionBlock,
  statusOf, fmtMeters, fmtPct, fmtCond, applyFmt, DOW,
};

// Date helpers shared by the builder. All arithmetic is UTC so the ISO week
// never shifts with the machine's timezone.

function parseISO(s) {
  const [y, m, d] = String(s).trim().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fmtISO(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(d, n) {
  const x = new Date(d.getTime());
  x.setUTCDate(x.getUTCDate() + n);
  return x;
}

// ISO 8601 week (Monday start, week 1 contains Jan 4).
function isoWeek(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dow = (d.getUTCDay() + 6) % 7;           // Mon=0
  d.setUTCDate(d.getUTCDate() - dow + 3);        // Thursday of this week
  const year = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return { year, week, id: `${year}-W${String(week).padStart(2, '0')}` };
}

function isoWeekId(date) {
  return isoWeek(date).id;
}

function mondayOfISOWeek(year, week) {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dow = (jan4.getUTCDay() + 6) % 7;
  const firstMonday = addDays(jan4, -dow);
  return addDays(firstMonday, (week - 1) * 7);
}

function parseWeekId(id) {
  const m = String(id).match(/^(\d{4})-W(\d{1,2})$/);
  if (!m) return null;
  return { year: Number(m[1]), week: Number(m[2]) };
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function dayNameOffset(name) {
  const i = DAY_NAMES.findIndex(d => d.toLowerCase() === String(name).trim().toLowerCase());
  return i < 0 ? null : i;
}

// Season folder name for a date, per the country rule:
//   USA — USA Swimming season, 9/1–8/31 → "2025-2026"
//   KOR — calendar year → "2026"
function seasonFor(dateISO, country) {
  const d = parseISO(dateISO);
  const y = d.getUTCFullYear();
  if (String(country).toUpperCase() === 'KOR') return String(y);
  return d.getUTCMonth() + 1 >= 9 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

// "m:ss.hh" | "ss.hh" | "43–45s" (range → midpoint) → seconds, or null.
function timeToSeconds(raw) {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/\*/g, '');
  if (!s) return null;
  const range = s.match(/^(\d+(?::\d+)?(?:\.\d+)?)\s*[–—~-]\s*(\d+(?::\d+)?(?:\.\d+)?)\s*s?$/);
  if (range) {
    const a = timeToSeconds(range[1]);
    const b = timeToSeconds(range[2]);
    return a != null && b != null ? (a + b) / 2 : null;
  }
  s = s.replace(/\s*(s|sec|secs)$/i, '');
  const mmss = s.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/);
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2]);
  const plain = s.match(/^(\d+(?:\.\d+)?)$/);
  return plain ? Number(plain[1]) : null;
}

// Swim convention: always two decimals ("34.00", not "34"), m:ss.hh over a minute.
function secondsToTime(sec) {
  if (sec == null || !isFinite(sec)) return '';
  const sign = sec < 0 ? '-' : '';
  const v = Math.abs(sec);
  if (v < 60) return `${sign}${v.toFixed(2)}`;
  const m = Math.floor(v / 60);
  const rest = v - m * 60;
  return `${sign}${m}:${rest < 10 ? '0' : ''}${rest.toFixed(2)}`;
}

module.exports = {
  parseISO, fmtISO, addDays, isoWeek, isoWeekId, mondayOfISOWeek, parseWeekId,
  DAY_NAMES, dayNameOffset, seasonFor, timeToSeconds, secondsToTime,
};

// Design tokens + global CSS.
//
// The chart palette is the validated reference instance (see the dataviz skill).
// Both modes were run through scripts/validate_palette.js against the real
// surfaces used here — light #ffffff, dark #14181d — and both pass every check:
//   light  categorical 6 slots: CVD worst adjacent ΔE 9.1, normal-vision 19.6,
//          contrast WARN on aqua/yellow/magenta → relief rule satisfied (every
//          chart ships direct labels + a table view)
//   dark   categorical 6 slots: CVD 8.4, normal-vision 19.3, contrast all ≥ 3:1
//   ordinal blue ramps validated with --ordinal in both modes
// Do not add a 7th series hue or restep these by eye; re-run the validator.

const CSS = `
:root{
  color-scheme:light;
  --surface-1:#ffffff;
  --surface-2:#f4f7fa;
  --page:#eef3f8;
  --text-primary:#0b1620;
  --text-secondary:#4c5b68;
  --text-muted:#6f7f8d;
  --grid:#e4eaf0;
  --axis:#c3ccd5;
  --border:rgba(11,22,32,.10);
  --shadow:0 1px 2px rgba(11,22,32,.06),0 8px 24px rgba(11,22,32,.05);

  --brand:#0e3a5c;
  --brand-ink:#ffffff;
  --accent:#2a78d6;

  --series-1:#2a78d6;
  --series-2:#eb6834;
  --series-3:#1baf7a;
  --series-4:#eda100;
  --series-5:#e87ba4;
  --series-6:#008300;
  --deemph:#c3ccd5;

  --seq-100:#cde2fb;
  --seq-250:#86b6ef;
  --seq-350:#5598e7;
  --seq-450:#2a78d6;
  --seq-600:#184f95;

  --good:#0ca30c;
  --good-text:#006300;
  --warning:#fab219;
  --serious:#ec835a;
  --critical:#d03b3b;
  --critical-text:#a92e2e;
}
@media (prefers-color-scheme:dark){
  :root:where(:not([data-theme="light"])){
    color-scheme:dark;
    --surface-1:#14181d;
    --surface-2:#1b2127;
    --page:#0d1013;
    --text-primary:#ffffff;
    --text-secondary:#b6c2cd;
    --text-muted:#8b98a5;
    --grid:#242b33;
    --axis:#333c45;
    --border:rgba(255,255,255,.12);
    --shadow:0 1px 2px rgba(0,0,0,.5),0 8px 24px rgba(0,0,0,.35);
    --brand:#0b2233;
    --brand-ink:#e8f2fa;
    --accent:#3987e5;
    --series-1:#3987e5;--series-2:#d95926;--series-3:#199e70;
    --series-4:#c98500;--series-5:#d55181;--series-6:#008300;
    --deemph:#3f4a55;
    --seq-100:#184f95;--seq-250:#256abf;--seq-350:#3987e5;--seq-450:#5598e7;--seq-600:#9ec5f4;
    --good-text:#0ca30c;--critical-text:#e66767;
  }
}
:root[data-theme="dark"]{
  color-scheme:dark;
  --surface-1:#14181d;--surface-2:#1b2127;--page:#0d1013;
  --text-primary:#ffffff;--text-secondary:#b6c2cd;--text-muted:#8b98a5;
  --grid:#242b33;--axis:#333c45;--border:rgba(255,255,255,.12);
  --shadow:0 1px 2px rgba(0,0,0,.5),0 8px 24px rgba(0,0,0,.35);
  --brand:#0b2233;--brand-ink:#e8f2fa;--accent:#3987e5;
  --series-1:#3987e5;--series-2:#d95926;--series-3:#199e70;
  --series-4:#c98500;--series-5:#d55181;--series-6:#008300;
  --deemph:#3f4a55;
  --seq-100:#184f95;--seq-250:#256abf;--seq-350:#3987e5;--seq-450:#5598e7;--seq-600:#9ec5f4;
  --good-text:#0ca30c;--critical-text:#e66767;
}

*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0;background:var(--page);color:var(--text-primary);
  font-family:system-ui,-apple-system,"Segoe UI","Noto Sans KR",sans-serif;
  line-height:1.6;font-size:16px;
}
a{color:var(--accent)}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* ---------- app shell ---------- */
.topbar{
  position:sticky;top:0;z-index:30;background:var(--brand);color:var(--brand-ink);
  display:flex;align-items:center;gap:16px;padding:10px 18px;
}
.topbar .brand{color:var(--brand-ink);text-decoration:none;font-weight:700;letter-spacing:-.01em;white-space:nowrap}
.topbar .who{font-size:.85rem;opacity:.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.topbar .spacer{flex:1}
.icon-btn{
  background:rgba(255,255,255,.12);color:var(--brand-ink);border:0;border-radius:9px;
  min-width:38px;min-height:38px;padding:0 10px;font-size:1rem;cursor:pointer;line-height:1;
}
.icon-btn:hover{background:rgba(255,255,255,.22)}

.tabs{
  display:flex;gap:2px;overflow-x:auto;background:var(--surface-1);
  border-bottom:1px solid var(--border);padding:0 12px;position:sticky;top:58px;z-index:20;
  scrollbar-width:none;
}
.tabs::-webkit-scrollbar{display:none}
.tabs a{
  padding:12px 14px;text-decoration:none;color:var(--text-secondary);font-size:.92rem;
  font-weight:600;white-space:nowrap;border-bottom:2px solid transparent;
}
.tabs a:hover{color:var(--text-primary)}
.tabs a[aria-current="page"]{color:var(--accent);border-bottom-color:var(--accent)}

main{max-width:1080px;margin:0 auto;padding:20px 16px 72px}
h1{font-size:1.45rem;letter-spacing:-.02em;margin:.2em 0 .1em}
h2{font-size:1.1rem;letter-spacing:-.01em;margin:2em 0 .6em}
h3{font-size:1rem;margin:1.4em 0 .4em}
.sub{color:var(--text-secondary);font-size:.9rem;margin:.2em 0 1.2em}
.crumb{font-size:.82rem;color:var(--text-muted);margin-bottom:10px}
.crumb a{color:var(--text-muted)}

.card{
  background:var(--surface-1);border:1px solid var(--border);border-radius:14px;
  padding:18px 20px;margin:14px 0;box-shadow:var(--shadow);
}
.card>h2:first-child,.card>h3:first-child{margin-top:0}
.card-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:2px}
.card-head h3{margin:0}
.card-note{color:var(--text-muted);font-size:.82rem;margin:.2em 0 0}

.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.cols{display:grid;grid-template-columns:1fr;gap:14px}
@media(min-width:820px){.cols.two{grid-template-columns:1fr 1fr}}

.badge{
  display:inline-block;border-radius:99px;padding:1px 10px;font-size:.75rem;font-weight:700;
  background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border);
  vertical-align:middle;
}
.badge.accent{background:var(--accent);color:#fff;border-color:transparent}
.badge.good{color:var(--good-text);border-color:currentColor;background:transparent}
.badge.warn{color:var(--text-primary);border-color:var(--warning);background:transparent}
.badge.crit{color:var(--critical-text);border-color:currentColor;background:transparent}
.muted{color:var(--text-muted);font-size:.86rem}

/* ---------- tables ---------- */
.table-wrap{overflow-x:auto;margin:10px 0}
table{border-collapse:collapse;width:100%;font-size:.9rem}
th,td{border-bottom:1px solid var(--grid);padding:7px 10px;text-align:left;vertical-align:top}
th{color:var(--text-secondary);font-size:.8rem;text-transform:uppercase;letter-spacing:.04em;font-weight:700}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
tbody tr:hover{background:var(--surface-2)}

/* ---------- KPI tiles ---------- */
.kpi-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(158px,1fr));gap:12px;margin:14px 0}
.tile{
  background:var(--surface-1);border:1px solid var(--border);border-radius:14px;
  padding:14px 16px;box-shadow:var(--shadow);display:flex;flex-direction:column;gap:2px;
}
.tile .label{font-size:.78rem;color:var(--text-secondary);font-weight:600}
.tile .value{font-size:1.75rem;font-weight:650;letter-spacing:-.03em;line-height:1.15}
.tile .value .unit{font-size:.9rem;font-weight:600;color:var(--text-secondary);letter-spacing:0}
.tile .delta{font-size:.8rem;color:var(--text-secondary);font-variant-numeric:tabular-nums}
.tile .delta.up{color:var(--good-text)}
.tile .delta.down{color:var(--critical-text)}
.tile .delta .arrow{font-weight:700}
.tile .spark{margin-top:6px}
.hero{
  background:var(--surface-1);border:1px solid var(--border);border-radius:16px;
  padding:20px 22px;box-shadow:var(--shadow);
}
.hero .figure{font-size:3rem;font-weight:650;letter-spacing:-.035em;line-height:1}
.hero .figure .unit{font-size:1.1rem;font-weight:600;color:var(--text-secondary);letter-spacing:0}

/* ---------- meter ---------- */
.meter{display:block;width:100%;height:10px;border-radius:99px;background:var(--seq-100);overflow:hidden;margin:8px 0 4px}
.meter>span{display:block;height:100%;border-radius:99px;background:var(--seq-450)}
.meter.warn>span{background:var(--warning)}
.meter.crit>span{background:var(--critical)}

/* ---------- charts ---------- */
figure.chart{margin:0}
figure.chart figcaption{font-size:.82rem;color:var(--text-muted);margin-top:6px}
svg.viz{display:block;width:100%;height:auto;overflow:visible}
svg.viz text{font-family:inherit;fill:var(--text-secondary)}
svg.viz .tick{font-size:11px;fill:var(--text-muted);font-variant-numeric:tabular-nums}
svg.viz .axis{stroke:var(--axis);stroke-width:1}
svg.viz .gridline{stroke:var(--grid);stroke-width:1}
svg.viz .dlabel{font-size:11px;font-weight:700;fill:var(--text-primary);font-variant-numeric:tabular-nums}
svg.viz .baseline-label{font-size:10px;fill:var(--text-muted)}
svg.viz .hit{fill:transparent;cursor:pointer}
svg.viz .mark{transition:opacity .12s}
svg.viz .mark.dim{opacity:.35}
svg.viz .crosshair{stroke:var(--axis);stroke-width:1;pointer-events:none;opacity:0}
svg.viz .ring{stroke:var(--surface-1);stroke-width:2}
.legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin:8px 0 2px;font-size:.8rem;color:var(--text-secondary)}
.legend .item{display:inline-flex;align-items:center;gap:6px}
.legend .swatch{width:11px;height:11px;border-radius:3px;flex:none}
.legend .stroke{width:14px;height:2px;border-radius:2px;flex:none}
.chart-tip{
  position:fixed;z-index:60;pointer-events:none;opacity:0;transform:translate(-50%,-100%);
  background:var(--surface-1);color:var(--text-primary);border:1px solid var(--border);
  border-radius:10px;padding:8px 10px;box-shadow:var(--shadow);font-size:.82rem;
  min-width:120px;max-width:250px;transition:opacity .1s;
}
.chart-tip .tip-head{font-weight:700;font-size:.78rem;color:var(--text-secondary);margin-bottom:4px}
.chart-tip .tip-row{display:flex;align-items:center;gap:7px;line-height:1.45}
.chart-tip .tip-key{width:12px;height:2px;border-radius:2px;flex:none}
.chart-tip .tip-val{font-weight:700;font-variant-numeric:tabular-nums}
.chart-tip .tip-name{color:var(--text-secondary)}
.table-toggle{
  background:transparent;border:1px solid var(--border);color:var(--text-secondary);
  border-radius:8px;padding:4px 10px;font-size:.78rem;font-weight:600;cursor:pointer;
}
.table-toggle:hover{color:var(--text-primary);background:var(--surface-2)}
.chart-table[hidden]{display:none}

/* ---------- calendar ---------- */
.cal-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0}
.seg{display:inline-flex;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:2px}
.seg button{
  background:transparent;border:0;border-radius:8px;padding:7px 14px;font-size:.85rem;
  font-weight:600;color:var(--text-secondary);cursor:pointer;min-height:36px;
}
.seg button[aria-pressed="true"]{background:var(--surface-1);color:var(--text-primary);box-shadow:var(--shadow)}
.cal-nav{display:inline-flex;gap:6px;align-items:center}
.cal-nav button{
  background:var(--surface-1);border:1px solid var(--border);color:var(--text-primary);
  border-radius:9px;min-width:38px;min-height:38px;font-size:1rem;cursor:pointer;
}
.cal-nav button:hover{background:var(--surface-2)}
.cal-title{font-weight:700;font-size:1rem;min-width:9.5em}

.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}
.cal-dow{
  font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);
  font-weight:700;text-align:center;padding:2px 0;
}
.cal-cell{
  position:relative;background:var(--surface-1);border:1px solid var(--border);border-radius:10px;
  min-height:88px;padding:6px 7px;display:flex;flex-direction:column;gap:4px;
  text-align:left;font:inherit;color:inherit;cursor:pointer;
}
.cal-cell:hover{background:var(--surface-2)}
.cal-cell.out{opacity:.4}
.cal-cell.rest{background:var(--surface-2);cursor:default}
.cal-cell.today{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
.cal-cell[aria-pressed="true"]{box-shadow:0 0 0 2px var(--accent) inset}
.cal-cell .dnum{font-size:.78rem;font-weight:700;color:var(--text-secondary);font-variant-numeric:tabular-nums}
.cal-cell.today .dnum{color:var(--accent)}
.cal-chip{
  display:block;font-size:.7rem;font-weight:700;border-radius:6px;padding:2px 5px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.cal-chip.swim{background:var(--seq-100);color:var(--text-primary)}
.cal-chip.dry{background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border)}
.cal-vol{margin-top:auto;font-size:.68rem;color:var(--text-muted);font-variant-numeric:tabular-nums}
.cal-dots{display:flex;gap:3px;align-items:center}
.dot{width:7px;height:7px;border-radius:99px;flex:none}
.dot.done{background:var(--good)}
.dot.partial{background:var(--warning)}
.dot.missed{background:var(--critical)}
.dot.planned{background:var(--deemph)}
.dot.pain{background:var(--critical)}
@media(max-width:640px){
  .cal-cell{min-height:64px;padding:5px}
  .cal-chip{font-size:.62rem}
  .cal-vol{display:none}
}

/* week strip */
.week-strip{display:grid;grid-template-columns:repeat(7,1fr);gap:8px}
.week-strip .cal-cell{min-height:150px}
@media(max-width:720px){.week-strip{grid-template-columns:repeat(2,1fr)}}

/* day detail */
.day-panel{scroll-margin-top:120px}
.session{border-left:3px solid var(--seq-450);padding:2px 0 2px 12px;margin:12px 0}
.session.dry{border-left-color:var(--deemph)}
.session h4{margin:0 0 2px;font-size:.95rem}
.session .set{margin:4px 0;font-size:.9rem}
.session .set b{color:var(--text-primary)}
.status-line{display:flex;align-items:center;gap:8px;font-size:.86rem;font-weight:600;margin:6px 0}
.alert{
  border:1px solid var(--critical);border-left-width:4px;border-radius:10px;
  padding:12px 14px;margin:12px 0;background:var(--surface-1);
}
.alert .t{font-weight:700;color:var(--critical-text)}
.reflect{list-style:none;padding:0;margin:8px 0 0}
.reflect li{
  position:relative;padding:10px 12px 10px 34px;margin:8px 0;background:var(--surface-2);
  border-radius:10px;font-size:.9rem;
}
.reflect li::before{content:"?";position:absolute;left:12px;top:10px;font-weight:800;color:var(--accent)}
.empty{color:var(--text-muted);font-size:.9rem;padding:8px 0}
ul.tight{margin:6px 0;padding-left:1.2em}
ul.tight li{margin:3px 0}
footer{text-align:center;color:var(--text-muted);font-size:.78rem;padding:28px 16px}

/* ---------- yearbook ---------- */
.yb-stage{position:relative;background:#000;border-radius:12px;overflow:hidden;aspect-ratio:8/5}
.yb-stage img{width:100%;height:100%;object-fit:contain}
.yb-caption{background:var(--surface-1);border:1px solid var(--border);border-top:0;padding:14px 18px;border-radius:0 0 12px 12px}
.yb-controls{display:flex;gap:8px;margin:14px 0;align-items:center}
.yb-controls button{
  background:var(--accent);color:#fff;border:0;border-radius:9px;padding:9px 18px;
  font-size:.95rem;font-weight:600;cursor:pointer;min-height:40px;
}
.yb-controls button:hover{filter:brightness(.92)}

@media print{
  .topbar,.tabs,.cal-toolbar,.table-toggle,.chart-tip{display:none}
  .card,.tile{box-shadow:none;break-inside:avoid}
  .chart-table{display:block!important}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

// Theme toggle — runs before paint so there is no flash.
const THEME_HEAD_JS = `
(function(){try{var t=localStorage.getItem('tt-theme');
if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();
`;

const THEME_JS = `
(function(){
  var btn=document.getElementById('theme-toggle');if(!btn)return;
  function eff(){var a=document.documentElement.getAttribute('data-theme');
    return a||(window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');}
  function paint(){var d=eff()==='dark';btn.textContent=d?'☀':'☾';
    btn.setAttribute('aria-label',d?'Switch to light mode':'Switch to dark mode');}
  btn.addEventListener('click',function(){var next=eff()==='dark'?'light':'dark';
    document.documentElement.setAttribute('data-theme',next);
    try{localStorage.setItem('tt-theme',next);}catch(e){}
    paint();window.dispatchEvent(new Event('tt-theme-change'));});
  paint();
})();
`;

module.exports = { CSS, THEME_JS, THEME_HEAD_JS };

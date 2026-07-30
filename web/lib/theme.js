// Design tokens + global CSS. The spec these implement is web/DESIGN.md.
//
// Brand values were read from Connecteam's live stylesheet and given roles here
// (navy #201C44, blue #2998FF, mustard #FEC006). One deliberate divergence:
// their bright blue is 2.99:1 on white AND carries white text at 2.99:1, so it
// is decoration only — text-bearing surfaces use --accent (#1672C7, 4.92:1).
//
// The chart palette is the validated reference instance (see the dataviz skill),
// re-run against THESE surfaces — light #ffffff, dark #181430:
//   light  categorical 6: CVD worst adjacent ΔE 9.1, normal-vision 19.6,
//          contrast WARN on aqua/yellow/magenta → relief rule satisfied (every
//          chart ships direct labels + a table view)
//   dark   categorical 6: CVD 8.4, normal-vision 19.3, contrast all ≥ 3:1
//   ordinal light #86b6ef→#184f95 (light end 2.11:1) and dark #256abf→#9ec5f4
//          (3.29:1) both PASS --ordinal. These 4 steps are exactly the 4 bins
//          the heatmap draws; the previous 5-step ramps FAILED (light end
//          1.32:1, and a 0.049 ΔL gap in dark).
// Do not add a 7th series hue or restep these by eye; re-run the validator.

const CSS = `
:root{
  color-scheme:light;
  --surface-1:#ffffff;
  --surface-2:#eaf0f8;
  --page:#f2f7fd;
  --text-primary:#201c44;
  --text-secondary:#495057;
  --text-muted:#436984;
  --grid:#dfe8f3;
  --axis:#b9c8d8;
  --border:rgba(32,28,68,.10);
  --shadow-sm:0 10px 20px rgba(11,56,88,.10);
  --shadow-md:0 15px 30px rgba(11,56,88,.15);
  --shadow:var(--shadow-sm);

  --brand:#201c44;
  --brand-ink:#ffffff;
  --brand-ink-quiet:rgba(255,255,255,.72);
  --accent:#1672c7;
  --accent-strong:#0f5ba3;
  --accent-bright:#2998ff;
  --accent-quiet:#eaf5ff;
  --accent-ink:#ffffff;
  --highlight:#fec006;
  --highlight-ink:#201c44;
  --live:#0e8f14;

  --radius-sm:5px;
  --radius-md:10px;
  --radius-lg:16px;
  --radius-xl:30px;

  --series-1:#2a78d6;
  --series-2:#eb6834;
  --series-3:#1baf7a;
  --series-4:#eda100;
  --series-5:#e87ba4;
  --series-6:#008300;
  --deemph:#b9c8d8;

  /* Ordinal ramp — exactly the four bins the heatmap draws, in bin order.
     Four tokens, not five: a fifth would be a step nothing renders, and the
     validator was run on these four. See DESIGN.md §2.5. */
  --seq-1:#86b6ef;
  --seq-2:#5598e7;
  --seq-3:#2a78d6;
  --seq-4:#184f95;

  --good:#0e8f14;
  --good-text:#0e8f14;
  --warning:#fec006;
  --serious:#ec6f00;
  --critical:#be3a49;
  --critical-text:#be3a49;
}
@media (prefers-color-scheme:dark){
  :root:where(:not([data-theme="light"])){
    color-scheme:dark;
    --surface-1:#211d40;
    --surface-2:#2a2650;
    --page:#181430;
    --text-primary:#ffffff;
    --text-secondary:#b8c4d9;
    --text-muted:#8e9bb5;
    --grid:#332e5c;
    --axis:#453f72;
    --border:rgba(255,255,255,.14);
    --shadow-sm:0 10px 20px rgba(0,0,0,.45);
    --shadow-md:0 15px 30px rgba(0,0,0,.5);
    --shadow:var(--shadow-sm);
    --brand:#201c44;
    --brand-ink:#ffffff;
    --accent:#6bb4ff;
    --accent-strong:#8cc5ff;
    --accent-bright:#2998ff;
    --accent-quiet:#26224a;
    --accent-ink:#141034;
    --live:#89e58e;
    --series-1:#3987e5;--series-2:#d95926;--series-3:#199e70;
    --series-4:#c98500;--series-5:#d55181;--series-6:#008300;
    --deemph:#4d477d;
    --seq-1:#256abf;--seq-2:#3987e5;--seq-3:#6da7ec;--seq-4:#9ec5f4;
    --good-text:#89e58e;--critical:#ff9e9e;--critical-text:#ff9e9e;--warning:#fedf82;
  }
}
:root[data-theme="dark"]{
  color-scheme:dark;
  --surface-1:#211d40;--surface-2:#2a2650;--page:#181430;
  --text-primary:#ffffff;--text-secondary:#b8c4d9;--text-muted:#8e9bb5;
  --grid:#332e5c;--axis:#453f72;--border:rgba(255,255,255,.14);
  --shadow-sm:0 10px 20px rgba(0,0,0,.45);--shadow-md:0 15px 30px rgba(0,0,0,.5);
  --shadow:var(--shadow-sm);
  --brand:#201c44;--brand-ink:#ffffff;
  --accent:#6bb4ff;--accent-strong:#8cc5ff;--accent-bright:#2998ff;
  --accent-quiet:#26224a;--accent-ink:#141034;--live:#89e58e;
  --series-1:#3987e5;--series-2:#d95926;--series-3:#199e70;
  --series-4:#c98500;--series-5:#d55181;--series-6:#008300;
  --deemph:#4d477d;
  --seq-1:#256abf;--seq-2:#3987e5;--seq-3:#6da7ec;--seq-4:#9ec5f4;
  --good-text:#89e58e;--critical:#ff9e9e;--critical-text:#ff9e9e;--warning:#fedf82;
}

*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0;background:var(--page);color:var(--text-primary);
  font-family:"Inter",system-ui,-apple-system,"Segoe UI","Noto Sans KR",sans-serif;
  line-height:1.6;font-size:16px;
  overscroll-behavior-y:none;
}
h1,h2,h3,h4,.display{
  font-family:"Plus Jakarta Sans","Inter",system-ui,-apple-system,"Segoe UI","Noto Sans KR",sans-serif;
}
a{color:var(--accent)}
button{font-family:inherit}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* ---------- app shell ---------- */
.app{min-height:100vh;display:flex;flex-direction:column}
.appbar{
  position:sticky;top:0;z-index:40;background:var(--brand);color:var(--brand-ink);
  display:flex;align-items:center;gap:10px;padding:0 8px 0 12px;min-height:56px;
}
.appbar .who{
  display:inline-flex;align-items:center;gap:7px;color:var(--brand-ink);text-decoration:none;
  font-weight:700;font-size:1rem;letter-spacing:-.01em;padding:8px 10px;border-radius:var(--radius-md);
  min-height:44px;
}
.appbar .who:hover{background:rgba(255,255,255,.12)}
.appbar .who .caret{opacity:.7;font-size:.7rem}
.appbar .mark{font-size:1.1rem;line-height:1}
.appbar .spacer{flex:1}
.appbar .livepip{
  display:inline-flex;align-items:center;gap:6px;font-size:.78rem;font-weight:700;
  background:rgba(255,255,255,.14);border-radius:var(--radius-xl);padding:5px 12px;
  color:var(--brand-ink);text-decoration:none;
}
.appbar .livepip .bulb{width:8px;height:8px;border-radius:99px;background:var(--live);flex:none}
.icon-btn{
  background:transparent;color:var(--brand-ink);border:0;border-radius:var(--radius-md);
  min-width:44px;min-height:44px;padding:0 10px;font-size:1.05rem;cursor:pointer;line-height:1;
}
.icon-btn:hover{background:rgba(255,255,255,.14)}

.shell{flex:1;display:flex;align-items:stretch;width:100%}
main{
  flex:1;min-width:0;max-width:1080px;margin:0 auto;
  padding:18px 16px calc(84px + env(safe-area-inset-bottom));
}

/* bottom tab bar — the primary nav on phones */
.tabbar{
  position:fixed;left:0;right:0;bottom:0;z-index:40;
  background:var(--surface-1);border-top:1px solid var(--border);
  display:flex;padding-bottom:env(safe-area-inset-bottom);
}
.tabbar a{
  flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
  min-height:56px;padding:6px 2px 8px;text-decoration:none;color:var(--text-muted);
  font-size:.68rem;font-weight:700;letter-spacing:.01em;position:relative;
}
.tabbar a .ico{font-size:1.15rem;line-height:1.1}
.tabbar a[aria-current="page"]{color:var(--accent)}
.tabbar a[aria-current="page"]::before{
  content:"";position:absolute;top:0;left:22%;right:22%;height:3px;
  background:var(--accent);border-radius:0 0 var(--radius-sm) var(--radius-sm);
}
.rail{display:none}

@media(min-width:900px){
  .tabbar{display:none}
  .rail{
    display:flex;flex-direction:column;gap:4px;width:76px;flex:none;
    background:var(--surface-1);border-right:1px solid var(--border);
    padding:12px 6px;position:sticky;top:56px;align-self:flex-start;
    height:calc(100vh - 56px);
  }
  .rail a{
    display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 2px;
    border-radius:var(--radius-md);text-decoration:none;color:var(--text-muted);
    font-size:.66rem;font-weight:700;text-align:center;line-height:1.2;
  }
  .rail a .ico{font-size:1.2rem;line-height:1.1}
  .rail a:hover{background:var(--surface-2);color:var(--text-primary)}
  .rail a[aria-current="page"]{background:var(--accent-quiet);color:var(--accent)}
  main{padding-bottom:40px}
}

h1{font-size:1.45rem;letter-spacing:-.02em;margin:.1em 0 .1em}
h2{font-size:1.1rem;letter-spacing:-.01em;margin:1.8em 0 .5em}
h3{font-size:1rem;margin:1.3em 0 .4em}
h4{font-size:.95rem;margin:1.1em 0 .3em}
.sub{color:var(--text-secondary);font-size:.9rem;margin:.2em 0 1.1em}
.crumb{font-size:.82rem;color:var(--text-muted);margin-bottom:10px}
.crumb a{color:var(--text-muted)}

.card{
  background:var(--surface-1);border:1px solid var(--border);border-radius:var(--radius-lg);
  padding:16px 18px;margin:12px 0;box-shadow:var(--shadow-sm);
}
.card>h2:first-child,.card>h3:first-child,.card>h4:first-child{margin-top:0}
.card-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:2px}
.card-head h3{margin:0}
.card-note{color:var(--text-muted);font-size:.82rem;margin:.2em 0 0}

.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.cols{display:grid;grid-template-columns:1fr;gap:14px}
@media(min-width:820px){.cols.two{grid-template-columns:1fr 1fr}}

.badge{
  display:inline-block;border-radius:var(--radius-sm);padding:2px 8px;font-size:.72rem;font-weight:700;
  background:var(--surface-2);color:var(--text-secondary);border:1px solid var(--border);
  vertical-align:middle;letter-spacing:.01em;
}
.badge.accent{background:var(--accent);color:var(--accent-ink);border-color:transparent}
.badge.swim{background:var(--accent-quiet);color:var(--accent);border-color:transparent}
.badge.good{color:var(--good-text);border-color:currentColor;background:transparent}
.badge.warn{color:var(--text-primary);border-color:var(--warning);background:transparent}
.badge.crit{color:var(--critical-text);border-color:currentColor;background:transparent}
.badge.hot{background:var(--highlight);color:var(--highlight-ink);border-color:transparent}
.muted{color:var(--text-muted);font-size:.86rem}

/* ---------- buttons ---------- */
.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:8px;
  min-height:44px;padding:10px 18px;border-radius:var(--radius-md);
  font-size:.95rem;font-weight:700;cursor:pointer;text-decoration:none;
  border:1px solid var(--border);background:transparent;color:var(--text-primary);
  transition:background .1s,filter .1s;
}
.btn:hover{background:var(--surface-2)}
.btn.primary{background:var(--accent);color:var(--accent-ink);border-color:transparent}
.btn.primary:hover{background:var(--accent-strong)}
.btn.stop{color:var(--critical-text);border-color:var(--critical)}
.btn.stop:hover{background:var(--surface-2)}
.btn.block{width:100%}
.btn.lg{min-height:52px;font-size:1.02rem;padding:12px 22px}
.btn[disabled]{opacity:.5;cursor:not-allowed}
.btn-row{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0 0}
.btn-row .btn{flex:1;min-width:130px}

/* ---------- list rows ---------- */
.rows{list-style:none;margin:8px 0 0;padding:0;border-top:1px solid var(--border)}
.rows li{border-bottom:1px solid var(--border)}
.rows a,.rows .row{
  display:flex;align-items:center;gap:12px;min-height:56px;padding:10px 2px;
  text-decoration:none;color:inherit;
}
.rows a:hover{background:var(--surface-2)}
.rows .main{flex:1;min-width:0}
.rows .t{font-weight:600;font-size:.95rem;display:block}
.rows .s{color:var(--text-muted);font-size:.8rem;display:block}
.rows .val{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.rows .chev{color:var(--text-muted);flex:none}

/* ---------- tables ---------- */
.table-wrap{overflow-x:auto;margin:10px 0}
table{border-collapse:collapse;width:100%;font-size:.9rem}
th,td{border-bottom:1px solid var(--grid);padding:7px 10px;text-align:left;vertical-align:top}
th{color:var(--text-secondary);font-size:.78rem;text-transform:uppercase;letter-spacing:.04em;font-weight:700}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
tbody tr:hover{background:var(--surface-2)}

/* ---------- KPI tiles ---------- */
.kpi-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(158px,1fr));gap:12px;margin:14px 0}
.tile{
  background:var(--surface-1);border:1px solid var(--border);border-radius:var(--radius-lg);
  padding:14px 16px;box-shadow:var(--shadow-sm);display:flex;flex-direction:column;gap:2px;
}
.tile .label{font-size:.78rem;color:var(--text-secondary);font-weight:600}
.tile .value{font-size:1.75rem;font-weight:650;letter-spacing:-.03em;line-height:1.15;font-variant-numeric:tabular-nums}
.tile .value .unit{font-size:.9rem;font-weight:600;color:var(--text-secondary);letter-spacing:0}
.tile .delta{font-size:.8rem;color:var(--text-secondary);font-variant-numeric:tabular-nums}
.tile .delta.up{color:var(--good-text)}
.tile .delta.down{color:var(--critical-text)}
.tile .delta .arrow{font-weight:700}
.tile .spark{margin-top:6px}

/* ---------- now card (the hero on Schedule) ---------- */
/* --pad is the card's own horizontal padding, published so a sticky child can
   bleed back out to the card edges instead of letting the list scroll past in
   the gutters beside it. */
.now{
  --pad:20px;
  background:var(--surface-1);border:1px solid var(--border);border-radius:var(--radius-lg);
  padding:18px var(--pad);box-shadow:var(--shadow-md);margin:12px 0 16px;
  border-top:4px solid var(--accent);
}
.now .when{
  display:flex;align-items:center;gap:8px;flex-wrap:wrap;
  font-size:.78rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;
  color:var(--accent);margin:0 0 6px;
}
.now .figure{font-size:2.1rem;font-weight:650;letter-spacing:-.03em;line-height:1.1;font-variant-numeric:tabular-nums}
.now .figure .unit{font-size:1rem;font-weight:600;color:var(--text-secondary);letter-spacing:0}
.now .what{margin:.35em 0 0;font-weight:600}

/* ---------- clock ---------- */
.clock{margin:14px 0 0;border-top:1px solid var(--border);padding-top:14px}
/* State on the left, elapsed on the right — and during a run the pair sticks
   below the app bar, so the total is in the same top-right place all session
   while the step list scrolls underneath it. */
.clock .head{display:flex;align-items:center;justify-content:space-between;gap:12px}
/* Bleeding out to the card edge (--pad) matters: a sticky strip inset from the
   sides lets the list scroll past in the gutters beside it, which reads as a
   glitch. Its own surface is a shade up so the steps pass behind, not through. */
.clock.running .head{
  position:sticky;top:56px;z-index:20;
  margin:0 calc(var(--pad,0px) * -1);padding:7px var(--pad,0px);
  background:var(--surface-1);border-bottom:1px solid var(--border);
}
.clock .readout{
  font-size:2.6rem;font-weight:650;letter-spacing:-.03em;line-height:1;
  font-variant-numeric:tabular-nums;display:block;
}
.clock.running .readout{font-size:2rem}
.clock .state{
  display:inline-flex;align-items:center;gap:7px;font-size:.82rem;font-weight:700;
  color:var(--text-secondary);margin:0;
}
.clock .state .bulb{width:9px;height:9px;border-radius:99px;background:var(--deemph);flex:none}
.clock.running .state{color:var(--live)}
.clock.running .state .bulb{background:var(--live);animation:pulse 2s ease-in-out infinite}
.clock .meta{color:var(--text-muted);font-size:.82rem;margin:6px 0 0;font-variant-numeric:tabular-nums}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}
.timer-stage{
  --pad:18px;
  text-align:center;padding:26px var(--pad);background:var(--surface-1);
  border:1px solid var(--border);border-radius:var(--radius-lg);box-shadow:var(--shadow-md);
}
/* On the Timer screen the clock IS the card, so it drops the divider it needs
   when it sits at the bottom of the now-card. */
.clock.timer-clock{margin:0;border-top:0;padding-top:0}
.timer-stage .readout{font-size:3rem}
.timer-stage .btn-row{justify-content:center;max-width:420px;margin:18px auto 0}
.timer-stage .copy-box{text-align:left}
/* With the step list in the card, centred text stops making sense — the list is
   read line by line — but the big idle readout still wants the middle. */
.timer-stage.with-steps{text-align:left}
.timer-stage.with-steps .steplist{margin-top:14px}
.timer-stage:not(.with-steps) .state{justify-content:center}
.timer-stage:not(.with-steps) .clock .head{flex-direction:column;align-items:center;gap:2px}

/* ---------- step list (today's plan, in order — and the runner) ---------- */
/* Out of the water this is the plan. During a session it IS the runner: the row
   being swum grows, takes the buttons, and is scrolled to the middle of the
   screen, while the elapsed total stays pinned top-right in .clock .head. One
   place to look, which is what a phone propped on a kickboard needs.
   Reading order is deliberate: the time and the set, then the meter, then the
   buttons — a thumb reaches the bottom of the row, an eye starts at the top. */
.steplist{list-style:none;margin:10px 0 0;padding:0;counter-reset:none}
.steplist li{
  display:flex;gap:11px;align-items:flex-start;padding:11px 12px;margin:7px 0;
  background:var(--surface-2);border-radius:var(--radius-md);
  border-left:3px solid transparent;scroll-margin:96px;
}
.steplist li .n{
  flex:none;width:23px;height:23px;border-radius:99px;background:var(--surface-1);
  border:1px solid var(--border);font-size:.76rem;font-weight:700;
  display:flex;align-items:center;justify-content:center;margin-top:1px;
  font-variant-numeric:tabular-nums;
}
.steplist li .b{flex:1;min-width:0}
/* The set line and its time share a row, so the time is top-right of the step
   and stays there when the row grows into the live card. */
.steplist li .hd{display:flex;gap:10px;align-items:baseline;justify-content:space-between}
.steplist li .t{flex:1;min-width:0;display:block;font-size:.92rem;line-height:1.45}
.steplist li .nt{display:block;font-size:.82rem;color:var(--text-muted);margin-top:2px}
.steplist li .s{
  flex:none;font-size:.78rem;font-weight:700;text-align:right;
  color:var(--text-muted);font-variant-numeric:tabular-nums;
}
.steplist li .s.good{color:var(--good-text)}
.steplist li .s.warn{color:var(--text-primary)}
/* Empty until the runtime fills it, and empty again the moment the step is not
   the current one — so the margin has to come from the content, not the box. */
.steplist li .live:empty{display:none}
.steplist li .live .meter{margin:10px 0 6px;height:8px}
.steplist li .live .meter>span.over{background:var(--warning)}
/* Resting: nothing is counting down, so the bar is not drawn as progress. */
.steplist li .live .meter.idle{background:var(--surface-1);border:1px dashed var(--border);height:6px}
.steplist li .live .lv{margin:0;font-size:.86rem;font-weight:600;color:var(--text-secondary)}
.steplist li .live .nx{margin:9px 0 0;font-size:.8rem;color:var(--text-muted)}
.steplist li .live .btn-row{margin:12px 0 0}
/* Done is the one to hit with a wet hand; Restart is the rare one, so it takes
   its natural width on a line of its own rather than an equal half. */
.steplist li .live .btn.restart{flex:0 0 auto;min-width:0;font-size:.86rem;min-height:44px}
.steplist li .live .btn.back{flex:0 0 auto;min-width:0;border-color:var(--warning);color:var(--text-primary)}

/* Status is never colour-alone (DESIGN 2.6): a finished step swaps its number
   for a tick, and the step in progress says what is left in words. */
.steplist li.is-now{background:var(--accent-quiet);border-left-color:var(--accent)}
.steplist li.is-now .n{background:var(--accent);color:var(--accent-ink);border-color:transparent}
.steplist li.is-now .t{font-weight:650}
.steplist li.is-done{opacity:.72}
/* font-size:0 hides the digit the tick replaces; the ::before restores a size. */
.steplist li.is-done .n{background:var(--surface-1);color:var(--good-text);font-size:0}
.steplist li.is-done .n::before{content:"✓";font-size:.86rem}

/* During a run the current step is the screen. It grows, the others recede to
   context — not hidden, because "what is coming" is half of why the list is
   there, but plainly not the thing being done now. */
.steplist.is-running li{opacity:.62;padding:9px 12px}
.steplist.is-running li .t{font-size:.88rem}
.steplist.is-running li.is-now{
  opacity:1;padding:15px 15px;margin:12px 0;
  border:1px solid var(--accent);border-left-width:3px;box-shadow:var(--shadow-sm);
}
.steplist.is-running li.is-now .n{width:27px;height:27px;font-size:.82rem}
.steplist.is-running li.is-now .t{font-size:1.06rem;line-height:1.35}
.steplist.is-running li.is-now .s{font-size:1.35rem;font-weight:700;letter-spacing:-.02em;color:var(--accent)}
.steplist.is-running li.is-now .s.warn{color:var(--text-primary)}
/* Resting is a state of its own, and it says so in the border as well as the
   words: a dashed edge for "waiting for you", solid for "swimming now". */
.steplist.is-running li.is-now.is-resting{border-style:dashed;background:var(--surface-2)}
.steplist.is-running li.is-now.is-resting .s{color:var(--text-secondary)}
/* Enough room below the last step for the current one to actually reach the
   middle of the screen when it is the last one. */
.steplist.is-running::after{content:"";display:block;height:26vh}

/* A phone on its side has ~350px of height between the app bar and the tab bar,
   and the current step has to fit in it whole — a Done button below the fold is
   a Done button that does not get pressed. So the landscape row lays the set and
   its controls side by side instead of stacking them, and everything that was
   breathing room gives its space up. Keyed on height, not orientation, because a
   short window on a laptop has exactly the same problem. */
@media(max-height:560px){
  .clock.running .readout{font-size:1.5rem}
  .clock.running .head{padding:4px 10px}
  .steplist.is-running li{margin:5px 0;padding:7px 10px}
  .steplist.is-running li .t{font-size:.84rem}
  .steplist.is-running li.is-now{padding:11px 13px;margin:9px 0}
  .steplist.is-running li.is-now .t{font-size:.98rem}
  .steplist.is-running li.is-now .s{font-size:1.2rem}
  /* The set on the left, the controls on the right: two shortish columns fit a
     landscape screen where one tall column does not. */
  .steplist.is-running li.is-now .b{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}
  .steplist.is-running li.is-now .hd{flex:1 1 190px;flex-direction:column;align-items:flex-start;gap:2px}
  .steplist.is-running li.is-now .live{flex:1 1 240px}
  .steplist.is-running li.is-now .live .meter{margin:2px 0 6px}
  .steplist.is-running li.is-now .live .btn-row{margin:8px 0 0}
  /* The next-step line is the first thing worth losing when height is scarce. */
  .steplist.is-running li.is-now .live .nx{display:none}
  .steplist.is-running::after{height:12vh}
}

/* Session-wide instructions, below the steps. Not timed, so deliberately not
   styled as one — no number chip, no estimate. */
.steplist-notes{margin:12px 0 0;padding-left:1.15em;font-size:.86rem;color:var(--text-secondary)}
.steplist-notes li{margin:4px 0}

.copy-box{
  width:100%;min-height:104px;margin:10px 0 0;padding:10px 12px;
  background:var(--surface-2);color:var(--text-primary);
  border:1px solid var(--border);border-radius:var(--radius-md);
  font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.8rem;line-height:1.5;
  resize:vertical;
}
/* A guided run's block carries the step table too, and a 104px box would show
   the athlete four lines of a twenty-line paste. */
.copy-box.tall{min-height:300px}

/* ---------- meter ---------- */
.meter{display:block;width:100%;height:10px;border-radius:99px;background:var(--surface-2);overflow:hidden;margin:8px 0 4px}
.meter>span{display:block;height:100%;border-radius:99px;background:var(--accent)}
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
  border-radius:var(--radius-md);padding:8px 10px;box-shadow:var(--shadow-md);font-size:.82rem;
  min-width:120px;max-width:250px;transition:opacity .1s;
}
.chart-tip .tip-head{font-weight:700;font-size:.78rem;color:var(--text-secondary);margin-bottom:4px}
.chart-tip .tip-row{display:flex;align-items:center;gap:7px;line-height:1.45}
.chart-tip .tip-key{width:12px;height:2px;border-radius:2px;flex:none}
.chart-tip .tip-val{font-weight:700;font-variant-numeric:tabular-nums}
.chart-tip .tip-name{color:var(--text-secondary)}
.table-toggle{
  background:transparent;border:1px solid var(--border);color:var(--text-secondary);
  border-radius:var(--radius-sm);padding:5px 10px;font-size:.78rem;font-weight:600;cursor:pointer;
}
.table-toggle:hover{color:var(--text-primary);background:var(--surface-2)}
.chart-table[hidden]{display:none}

/* ---------- calendar ---------- */
.cal-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0}
.seg{display:inline-flex;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--radius-md);padding:3px}
.seg button{
  background:transparent;border:0;border-radius:7px;padding:7px 14px;font-size:.85rem;
  font-weight:700;color:var(--text-secondary);cursor:pointer;min-height:38px;
}
.seg button[aria-pressed="true"]{background:var(--surface-1);color:var(--text-primary);box-shadow:var(--shadow-sm)}
.cal-nav{display:inline-flex;gap:6px;align-items:center}
.cal-nav button{
  background:var(--surface-1);border:1px solid var(--border);color:var(--text-primary);
  border-radius:var(--radius-md);min-width:44px;min-height:44px;font-size:1rem;cursor:pointer;
}
.cal-nav button:hover{background:var(--surface-2)}
.cal-nav button[disabled]{opacity:.4;cursor:not-allowed}
.cal-title{font-weight:700;font-size:1rem;min-width:9.5em}

.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}
.cal-dow{
  font-size:.7rem;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);
  font-weight:700;text-align:center;padding:2px 0;
}
.cal-cell{
  position:relative;background:var(--surface-1);border:1px solid var(--border);border-radius:var(--radius-md);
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
  display:block;font-size:.7rem;font-weight:700;border-radius:var(--radius-sm);padding:2px 5px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.cal-chip.swim{background:var(--accent-quiet);color:var(--accent)}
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
  .cal-grid .cal-cell{min-height:60px;padding:5px}
  .cal-chip{font-size:.6rem}
  /* Month cells are too small for a distance on a phone; the week strip's are not. */
  .cal-grid .cal-vol{display:none}
}

/* week strip — each cell carries its own weekday label (see components.js), so
   reflowing to fewer columns can never desync a header row from its cells. */
.week-strip{display:grid;grid-template-columns:repeat(7,1fr);gap:8px}
.week-strip .cal-cell{min-height:132px}
@media(max-width:720px){
  .week-strip{grid-template-columns:repeat(2,1fr)}
  .week-strip .cal-cell{min-height:104px}
}
@media(max-width:400px){.week-strip{grid-template-columns:1fr}}

/* ---------- session card ---------- */
.session-card{
  background:var(--surface-1);border:1px solid var(--border);border-radius:var(--radius-lg);
  padding:14px 16px;margin:10px 0;box-shadow:var(--shadow-sm);
  display:flex;gap:12px;align-items:flex-start;
}
.session-card .cal-mark{
  flex:none;width:48px;text-align:center;background:var(--surface-2);
  border-radius:var(--radius-md);padding:6px 0;
}
.session-card .cal-mark .d{font-size:1.15rem;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}
.session-card .cal-mark .w{font-size:.62rem;font-weight:700;text-transform:uppercase;color:var(--text-muted)}
.session-card .body{flex:1;min-width:0}
.session-card h4{margin:0 0 2px;font-size:.98rem}
.session-card .line{color:var(--text-secondary);font-size:.86rem;margin:0}

/* ---------- day detail / sheet ---------- */
.day-panel{scroll-margin-top:76px}
.session{border-left:3px solid var(--accent-bright);padding:2px 0 2px 12px;margin:12px 0}
.session.dry{border-left-color:var(--deemph)}
.session h4{margin:0 0 2px;font-size:.95rem}
.session .set{margin:4px 0;font-size:.9rem}
.session .set b{color:var(--text-primary)}
.status-line{display:flex;align-items:center;gap:8px;font-size:.86rem;font-weight:600;margin:6px 0;flex-wrap:wrap}
.alert{
  border:1px solid var(--critical);border-left-width:4px;border-radius:var(--radius-md);
  padding:12px 14px;margin:12px 0;background:var(--surface-1);
}
.alert .t{font-weight:700;color:var(--critical-text);margin:0 0 4px}
.reflect{list-style:none;padding:0;margin:8px 0 0}
.reflect li{
  position:relative;padding:10px 12px 10px 34px;margin:8px 0;background:var(--surface-2);
  border-radius:var(--radius-md);font-size:.9rem;
}
.reflect li::before{content:"?";position:absolute;left:12px;top:10px;font-weight:800;color:var(--accent)}
.empty{color:var(--text-muted);font-size:.9rem;padding:8px 0}
ul.tight{margin:6px 0;padding-left:1.2em}
ul.tight li{margin:3px 0}
footer{text-align:center;color:var(--text-muted);font-size:.78rem;padding:22px 16px 8px}

/* ---------- yearbook ---------- */
.yb-stage{position:relative;background:#000;border-radius:var(--radius-lg);overflow:hidden;aspect-ratio:8/5}
.yb-stage img{width:100%;height:100%;object-fit:contain}
.yb-caption{
  background:var(--surface-1);border:1px solid var(--border);border-top:0;
  padding:14px 18px;border-radius:0 0 var(--radius-lg) var(--radius-lg);
}
.yb-controls{display:flex;gap:8px;margin:14px 0;align-items:center}

@media print{
  .appbar,.tabbar,.rail,.cal-toolbar,.table-toggle,.chart-tip,.btn{display:none}
  .card,.tile,.now{box-shadow:none;break-inside:avoid}
  .chart-table{display:block!important}
  main{padding:0}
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

// Training clock — start / pause / finish, stored in the browser.
//
// GitHub Pages is static: there is no server to post to, and a kid on a pool
// deck may have no signal at all. So the clock is entirely client-side and
// writes to localStorage, which means it survives a reload, a locked screen,
// and being offline. The record is then handed to the `training-log` skill as a
// pasteable block, and THAT is what becomes permanent in logs/<date>.md — the
// browser is the stopwatch, the markdown file is the record.
//
// Store shape (localStorage key `tt-clock-v1`):
//   { "<slug>": { "<YYYY-MM-DD>": {
//       segments:[{s:<epoch ms>, e:<epoch ms|null>}],   // one per start/pause
//       done:<bool>, plannedMin:<number|null>,
//       run:{ id:"<plan signature>", legs:[{i,s,e,auto,ro,re}] }   // optional
//   } } }
// Elapsed = sum of finished segments + (now - open segment). Pausing closes a
// segment rather than storing a total, so a paused-and-resumed session still
// reports its real start and end times.
//
// ---------- the step runner ----------
//
// A planned day is a list of steps with estimated minutes (see lib/steps.js).
// The runner walks the athlete through them the way a fitness app does: the
// current step is on screen, and when its estimate runs out the next one comes
// up by itself.
//
// A `leg` is one stint on one step, measured in ELAPSED milliseconds — the
// clock's own timeline, which already excludes paused time, so a step can never
// be charged for a break. Legs tile that timeline end to end, which is why the
// per-step actuals always add back up to `duration_min`.
//
//   auto  — this leg began because the previous step's estimate ran out
//   ro    — this leg ended the same way ("rolled over", never confirmed)
//   re    — the athlete came back to this step: they were not finished when the
//           app moved on. This is the flag worth having; it is the honest record
//           of which sets ran long, and it is what shows up in the training log.
//
// A step the athlete ticks off is `confirmed`; one the clock rolled past is
// only `rolled over`, and the two are never reported as the same thing.

const { esc } = require('./md');

// Server-rendered widget. Every state (idle / running / paused / done) is drawn
// by the client from the store; the server ships the idle state so the markup is
// meaningful with JS off, and the buttons simply do nothing without it.
//
// `steps` is the payload from steps.js (`[{t,s}]`). When it is present the
// widget carries the runner panel — hidden until a run is live, because without
// JS there is no "current step", only the plan, which the page shows anyway.
function clockWidget({ slug, date, plannedMin, plannedLabel, big = false, steps = null, planId = '', stepsHref = '' }) {
  const id = `clock-${date}`;
  const hasSteps = Array.isArray(steps) && steps.length > 0;
  return `<div class="clock${big ? ' timer-clock' : ''}" data-clock
    data-slug="${esc(slug)}" data-date="${esc(date)}"
    data-planned-min="${plannedMin || ''}" id="${esc(id)}"
    ${hasSteps ? `data-steps="${esc(JSON.stringify(steps))}" data-plan-id="${esc(planId)}"` : ''}>
    <span class="state" data-clock-state><span class="bulb"></span><span data-clock-state-text>Not started</span></span>
    <span class="readout" data-clock-readout aria-hidden="true">0:00</span>
    <span class="visually-hidden" data-clock-live role="status" aria-live="polite"></span>
    <p class="meta" data-clock-meta>${plannedLabel ? esc(plannedLabel) : ''}</p>
    ${hasSteps ? runnerPanel(big, stepsHref) : ''}
    <div class="btn-row" data-clock-actions>
      <button type="button" class="btn primary" data-clock-btn="start">▶ Start training</button>
    </div>
    <div data-clock-copy hidden>
      <p class="muted" style="margin:12px 0 0">Paste this into your training log — the
        <code>training-log</code> skill will save it with the rest of the day.</p>
      <textarea class="copy-box" data-clock-copy-text readonly aria-label="Clock record for your training log"></textarea>
      <div class="btn-row">
        <button type="button" class="btn" data-clock-btn="copy">Copy for log</button>
        <button type="button" class="btn stop" data-clock-btn="clear">Clear this record</button>
      </div>
    </div>
  </div>`;
}

// The live "what am I doing right now" panel. Wherever the clock is, the run is
// followed there: pressing Start must not move the athlete off the screen they
// pressed it on. So both forms get the step controls, and the compact one on
// Schedule adds a link to the full ordered list on Timer as an extra, not as the
// place the run happens.
//
// That link is server-rendered rather than assembled in JS, so link-check.js can
// see it — a relative href built at runtime is exactly the kind of path that
// breaks under Pages' /<repo>/ prefix with no test to catch it.
function runnerPanel(full, stepsHref) {
  return `<div class="runner${full ? '' : ' compact'}" data-runner hidden>
    <p class="pos"><span data-run-pos>Step 1</span><span class="left" data-run-left></span></p>
    <p class="lbl" data-run-label></p>
    <div class="meter" data-run-meter><span data-run-bar style="width:0%"></span></div>
    <p class="nx" data-run-next></p>
    <div class="btn-row" data-run-actions></div>
    ${full || !stepsHref ? '' : `<p class="mv"><a href="${esc(stepsHref)}">See the whole list in Timer →</a></p>`}
  </div>`;
}

const CLOCK_JS = String.raw`
(function(){
var KEY='tt-clock-v1';
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{};}catch(e){return {};}}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
function rec(slug,date){var s=load();return (s[slug]&&s[slug][date])||null;}
function put(slug,date,r){
  var s=load();if(!s[slug])s[slug]={};
  if(r===null)delete s[slug][date];else s[slug][date]=r;
  save(s);
}

function elapsed(r,now){
  if(!r)return 0;
  var t=0;
  for(var i=0;i<r.segments.length;i++){
    var g=r.segments[i];
    t+=((g.e==null?now:g.e)-g.s);
  }
  return Math.max(0,t);
}
function openSeg(r){
  if(!r)return null;
  for(var i=0;i<r.segments.length;i++)if(r.segments[i].e==null)return r.segments[i];
  return null;
}
function state(r){
  if(!r)return 'idle';
  if(r.done)return 'done';
  return openSeg(r)?'running':'paused';
}
function hhmmss(ms){
  var s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor((s%3600)/60),ss=s%60;
  var p=function(n){return (n<10?'0':'')+n;};
  return h>0?(h+':'+p(m)+':'+p(ss)):(m+':'+p(ss));
}
function clockTime(ms){
  var d=new Date(ms),h=d.getHours(),m=d.getMinutes();
  return (h<10?'0':'')+h+':'+(m<10?'0':'')+m;
}
function minutes(ms){return Math.max(1,Math.round(ms/60000));}

/* ---------- the step runner ---------- */

/* Within this much of the estimate a step counts as on it. Kids do not tap a
   button the instant they touch the wall, and a 6-second "over" would be a lie
   dressed up as precision. */
var TOL_MS=15000;

function openLeg(run){
  if(!run||!run.legs)return null;
  for(var i=0;i<run.legs.length;i++)if(run.legs[i].e==null)return run.legs[i];
  return null;
}
function legsFor(run,i){
  var out=[];
  if(!run||!run.legs)return out;
  for(var k=0;k<run.legs.length;k++)if(run.legs[k].i===i)out.push(run.legs[k]);
  return out;
}
function estMs(steps,i){return steps&&steps[i]?steps[i].s*1000:0;}

/* Time actually spent on step i, and how that stint ended. The end argument is
   the moment the record closes — finish time for a still-open leg. */
function spentOn(run,i,end){
  var legs=legsFor(run,i),t=0;
  for(var k=0;k<legs.length;k++)t+=((legs[k].e==null?end:legs[k].e)-legs[k].s);
  return t;
}

/* One word for what happened to a step. The distinction that matters: a step
   the athlete ticked off is not the same as one the clock walked past. */
function resultOf(run,i,steps,end){
  var legs=legsFor(run,i);
  if(!legs.length)return 'not done';
  var act=spentOn(run,i,end),est=estMs(steps,i);
  for(var k=0;k<legs.length;k++)if(legs[k].re)return 'behind';
  if(est&&act>est+TOL_MS)return 'over';
  if(legs[legs.length-1].ro)return 'rolled over';
  if(est&&act<est-TOL_MS)return 'faster';
  return 'on est';
}

/* Roll the cursor forward for every estimate that has run out. Called on the
   1 Hz tick, so a phone that slept through three steps catches up at once.
   Two rules keep this from ever running away from the athlete:
     - a paused clock never rolls over (there is no elapsed time to spend);
     - a step they came back to (re) waits for them, because they have already
       told the app its estimate was wrong. */
function advance(slug,date,steps,now){
  var r=rec(slug,date);
  if(!r||!r.run||r.done||state(r)!=='running')return r;
  var ms=elapsed(r,now),moved=false,guard=0;
  while(guard++<400){
    var L=openLeg(r.run);
    if(!L||L.re)break;
    var est=estMs(steps,L.i);
    if(!est||ms-L.s<est)break;
    if(L.i>=steps.length-1)break;      /* the last step runs over in plain view */
    L.e=L.s+est;L.ro=true;
    r.run.legs.push({i:L.i+1,s:L.e,e:null,auto:true,ro:false,re:false});
    moved=true;
  }
  if(moved)put(slug,date,r);
  return r;
}

/* The frontmatter block the athlete pastes into their log, plus — when the day
   was a guided run — the step table. Frontmatter keys first so the training-log
   skill can lift them straight into logs/<date>.md. */
function logBlock(r,steps){
  var first=r.segments[0],last=r.segments[r.segments.length-1];
  var end=last.e||first.s;
  var total=elapsed(r,end);
  var lines=[
    'clock_in: '+clockTime(first.s),
    'clock_out: '+clockTime(end),
    'duration_min: '+minutes(total)
  ];
  if(r.segments.length>1)lines.push('clock_pauses: '+(r.segments.length-1));
  if(r.plannedMin)lines.push('planned_min: '+r.plannedMin);

  var run=r.run;
  if(!run||!steps||!steps.length)return lines.join('\n');

  var rows=[],confirmed=0,behind=0,missed=0;
  for(var i=0;i<steps.length;i++){
    var res=resultOf(run,i,steps,total),legs=legsFor(run,i);
    /* Confirmed means the athlete ticked it off. A step the clock walked past is
       neither confirmed nor missed — it is only 'rolled over', and counting it
       as done would put a claim in a log file that nobody made. */
    if(!legs.length)missed++;
    else if(res!=='rolled over')confirmed++;
    if(res==='behind')behind++;
    rows.push('| '+(i+1)+' | '+steps[i].t+' | '+hhmmss(estMs(steps,i))+' | '+
      (legs.length?hhmmss(spentOn(run,i,total)):'–')+' | '+res+' |');
  }
  lines.push('steps_total: '+steps.length);
  lines.push('steps_confirmed: '+confirmed);
  if(behind)lines.push('steps_behind: '+behind);
  if(missed)lines.push('steps_missed: '+missed);

  return lines.join('\n')+'\n\n## Step timing (from the app timer)\n\n'+
    '| # | Step | Est | Actual | Result |\n|---|------|-----|--------|--------|\n'+
    rows.join('\n');
}

/* ---------- painting ---------- */

var LIVE={};        /* last minute announced, per widget id — announcing every second is unusable */
var STEP_LIVE={};   /* last step announced, per widget id */

function stepsOf(w){
  if(!w.dataset.steps)return null;
  try{return JSON.parse(w.dataset.steps);}catch(e){return null;}
}

/* The full text of step i, preferring the server-rendered list (it carries the
   whole set line, targets and all); the payload's short label is the fallback
   for the compact card on Schedule, which has no list. */
function stepText(w,steps,i){
  var list=document.querySelector('[data-run-list][data-slug="'+w.dataset.slug+'"][data-date="'+w.dataset.date+'"]');
  var row=list?list.querySelector('[data-step="'+i+'"] .t'):null;
  if(row&&row.textContent)return row.textContent;
  return steps[i]?steps[i].t:'';
}

function paintRunner(w,r,steps,now){
  var panel=w.querySelector('[data-runner]');
  if(!panel)return;
  var st=state(r),run=r&&r.run;
  var live=run&&(st==='running'||st==='paused');
  panel.hidden=!live;
  if(!live)return;

  var ms=elapsed(r,now),L=openLeg(run),i=L?L.i:steps.length-1;
  /* The countdown runs against the CURRENT stint, so restarting a step gives it
     its full estimate again. The total is every stint on this step added up,
     which is what the log will report — after a restart the two differ, and the
     panel shows both rather than letting the fresh countdown imply the earlier
     minutes never happened. */
  var est=estMs(steps,i),spent=L?ms-L.s:spentOn(run,i,ms),total=spentOn(run,i,ms);
  var left=est-spent;

  panel.querySelector('[data-run-pos]').textContent='Step '+(i+1)+' of '+steps.length+
    (total-spent>1000?' · '+hhmmss(total)+' total':'');
  var leftEl=panel.querySelector('[data-run-left]');
  leftEl.textContent=est?(left>=0?hhmmss(left)+' left of '+hhmmss(est):hhmmss(-left)+' over '+hhmmss(est)):'';
  leftEl.className='left'+(est&&left<0?' over':'');
  panel.querySelector('[data-run-label]').textContent=stepText(w,steps,i);

  var bar=panel.querySelector('[data-run-bar]');
  var pct=est?Math.min(100,Math.round((spent/est)*100)):0;
  bar.style.width=pct+'%';
  bar.className=(est&&left<0?'over':'');

  var nx=panel.querySelector('[data-run-next]');
  nx.textContent=i+1<steps.length?'Next: '+steps[i+1].t:'Last step — finish when you are out.';

  var actions=panel.querySelector('[data-run-actions]');
  if(actions){
    var lastStep=i>=steps.length-1;
    var html='<button type="button" class="btn primary" data-clock-btn="step-done">'+
      (lastStep?'✓ Done — finish session':'✓ Done — next step')+'</button>';
    /* Only offered when the clock moved on by itself: that is the moment the
       athlete needs to say "I was not finished", and the tap is what records it. */
    if(L&&L.auto&&i>0)html+='<button type="button" class="btn back" data-clock-btn="step-back">◀ Still on step '+i+'</button>';
    if(actions.dataset.k!==html){actions.innerHTML=html;actions.dataset.k=html;}
  }
  paintList(w,r,steps,ms);
}

/* The static plan list, decorated with what has happened so far. */
function paintList(w,r,steps,ms){
  var list=document.querySelector('[data-run-list][data-slug="'+w.dataset.slug+'"][data-date="'+w.dataset.date+'"]');
  if(!list)return;
  var run=r&&r.run,L=run?openLeg(run):null;
  for(var i=0;i<steps.length;i++){
    var li=list.querySelector('[data-step="'+i+'"]');
    if(!li)continue;
    var now=!!(L&&L.i===i);
    var legs=run?legsFor(run,i):[];
    li.classList.toggle('is-now',now);
    li.classList.toggle('is-done',!!(legs.length&&!now));
    var badge=li.querySelector('[data-step-status]');
    if(!badge)continue;
    var text=badge.dataset.est||'';
    if(run&&legs.length){
      var res=resultOf(run,i,steps,ms);
      text=hhmmss(spentOn(run,i,ms))+(now?' so far':' · '+res)+' · est '+hhmmss(estMs(steps,i));
    }
    if(badge.textContent!==text)badge.textContent=text;
    var cls='s';
    if(run&&legs.length&&!now){
      var res2=resultOf(run,i,steps,ms);
      cls+=res2==='behind'||res2==='over'?' warn':res2==='not done'?'':' good';
    }
    if(badge.className!==cls)badge.className=cls;
  }
}

function paint(w,now){
  var slug=w.dataset.slug,date=w.dataset.date;
  var steps=stepsOf(w);
  if(steps)advance(slug,date,steps,now);
  var r=rec(slug,date),st=state(r),ms=elapsed(r,now);
  var readout=w.querySelector('[data-clock-readout]');
  var stateText=w.querySelector('[data-clock-state-text]');
  var meta=w.querySelector('[data-clock-meta]');
  var actions=w.querySelector('[data-clock-actions]');
  var copy=w.querySelector('[data-clock-copy]');
  var live=w.querySelector('[data-clock-live]');
  var planned=Number(w.dataset.plannedMin)||null;

  w.classList.toggle('running',st==='running');
  readout.textContent=hhmmss(ms);

  var label={idle:'Not started',running:'Training now',paused:'Paused',done:'Finished'}[st];
  stateText.textContent=label;

  var bits=[];
  if(r&&r.segments.length)bits.push('started '+clockTime(r.segments[0].s));
  if(st==='done')bits.push('finished '+clockTime(r.segments[r.segments.length-1].e));
  if(st==='done')bits.push(minutes(ms)+' min recorded');
  if(planned)bits.push(planned+' min planned');
  if(r&&r.segments.length>1&&st!=='idle')bits.push((r.segments.length-1)+' pause'+(r.segments.length>2?'s':''));
  meta.textContent=bits.join(' · ');

  /* Restart puts the CURRENT STEP's countdown back to its full estimate and
     leaves the training clock running, so it only means anything during a guided
     run — an unplanned session has no step to restart and does not get it. */
  var hasRun=!!(r&&r.run&&steps);
  var restart=hasRun?'<button type="button" class="btn restart" data-clock-btn="restart">↺ Restart step</button>':'';
  /* With a run going, Finish steps back: the filled button is "Done — next
     step", and two primaries side by side would be a coin toss with wet hands. */
  var running=hasRun?
    '<button type="button" class="btn" data-clock-btn="pause">❙❙ Pause</button>'+restart+
    '<button type="button" class="btn stop" data-clock-btn="finish">Finish</button>'
    :'<button type="button" class="btn" data-clock-btn="pause">❙❙ Pause</button>'+
     '<button type="button" class="btn primary" data-clock-btn="finish">Finish</button>';
  var btns={
    idle:'<button type="button" class="btn primary lg" data-clock-btn="start">▶ Start training</button>',
    running:running,
    paused:'<button type="button" class="btn primary" data-clock-btn="start">▶ Resume</button>'+restart+
           '<button type="button" class="btn stop" data-clock-btn="finish">Finish</button>',
    done:''
  }[st];
  if(actions.dataset.k!==btns){actions.innerHTML=btns;actions.dataset.k=btns;actions.hidden=!btns;}
  copy.hidden=st!=='done';
  if(st==='done'){
    var txt=w.querySelector('[data-clock-copy-text]');
    var block=logBlock(r,steps);
    if(txt.value!==block){txt.value=block;txt.classList.toggle('tall',block.indexOf('|')>=0);}
  }
  if(steps)paintRunner(w,r,steps,now);

  /* Announce on the minute only — a per-second live region is unusable with a
     screen reader. A step change pre-empts the minute tick: during a guided run
     it is the thing the athlete actually needs told, and it is rarer. */
  if(st==='running'){
    var stepNow=r&&r.run&&steps?(function(){var L=openLeg(r.run);return L?L.i:null;})():null;
    if(stepNow!=null&&STEP_LIVE[w.id]!==stepNow){
      STEP_LIVE[w.id]=stepNow;
      LIVE[w.id]=Math.floor(ms/60000);
      live.textContent='Step '+(stepNow+1)+' of '+steps.length+', '+steps[stepNow].t+
        ', about '+minutes(estMs(steps,stepNow))+' minutes';
    }else{
      var mins=Math.floor(ms/60000);
      if(LIVE[w.id]!==mins){LIVE[w.id]=mins;live.textContent=mins+' minutes of training';}
    }
  }else if(LIVE[w.id]!=null&&st!=='running'){
    LIVE[w.id]=null;STEP_LIVE[w.id]=null;
    live.textContent=label+(st==='done'?', '+minutes(ms)+' minutes recorded':'');
  }
}

function widgets(){return Array.prototype.slice.call(document.querySelectorAll('[data-clock]'));}

function tick(){
  var now=Date.now();
  widgets().forEach(function(w){paint(w,now);});
  paintPip();
}

/* The running state must be visible from every screen, not just the timer. */
function paintPip(){
  var pip=document.getElementById('live-pip');if(!pip)return;
  var s=load(),any=null;
  for(var slug in s)for(var d in s[slug]){
    var r=s[slug][d];
    if(!r.done&&openSeg(r))any={r:r,slug:slug,date:d};
  }
  pip.hidden=!any;
  if(any){
    var lbl=pip.querySelector('[data-pip-text]');
    if(lbl)lbl.textContent=hhmmss(elapsed(any.r,Date.now()));
  }
}

document.addEventListener('click',function(e){
  var btn=e.target.closest?e.target.closest('[data-clock-btn]'):null;
  if(!btn)return;
  var w=btn.closest('[data-clock]');if(!w)return;
  var slug=w.dataset.slug,date=w.dataset.date,act=btn.dataset.clockBtn;
  var steps=stepsOf(w),planId=w.dataset.planId||'';
  var r=rec(slug,date),now=Date.now();
  var ms=r?elapsed(r,now):0;

  if(act==='start'){
    if(!r)r={segments:[],done:false,plannedMin:Number(w.dataset.plannedMin)||null};
    if(!openSeg(r))r.segments.push({s:now,e:null});
    r.done=false;
    /* A run belongs to the plan it started from. If the week file was edited
       since, the old per-step record would be pinned to the wrong sets, so it
       is dropped rather than silently remapped. */
    if(steps&&steps.length&&(!r.run||r.run.id!==planId)){
      r.run={id:planId,legs:[{i:0,s:elapsed(r,now),e:null,auto:false,ro:false,re:false}]};
    }
    put(slug,date,r);
  }else if(act==='restart'){
    /* Give this step's estimate another run at it — the countdown starts over.
       The training clock is NOT touched: the athlete is still in the water and
       that time was really swum, so it keeps counting and duration_min stays a
       measurement. Splitting the leg rather than replacing it is what keeps that
       true — the earlier stint stays on the record, so the step's actual still
       counts every minute spent on it and the legs still tile the timeline. */
    if(!r||!r.run||!steps)return;
    var R=openLeg(r.run);if(!R)return;
    R.e=ms;
    r.run.legs.push({i:R.i,s:ms,e:null,auto:false,ro:false,re:false});
    put(slug,date,r);
  }else if(act==='pause'){
    var g=openSeg(r);if(g)g.e=now;put(slug,date,r);
  }else if(act==='finish'){
    if(!r)return;
    var o=openSeg(r);if(o)o.e=now;
    if(r.run){var fl=openLeg(r.run);if(fl)fl.e=elapsed(r,now);}
    r.done=true;put(slug,date,r);
  }else if(act==='step-done'){
    if(!r||!r.run||!steps)return;
    var L=openLeg(r.run);if(!L)return;
    L.e=ms;
    if(L.i+1<steps.length){
      r.run.legs.push({i:L.i+1,s:ms,e:null,auto:false,ro:false,re:false});
      put(slug,date,r);
    }else{
      var os=openSeg(r);if(os)os.e=now;
      r.done=true;put(slug,date,r);
    }
  }else if(act==='step-back'){
    if(!r||!r.run)return;
    var C=openLeg(r.run);if(!C||C.i<=0)return;
    var prev=C.i-1,merged=null;
    /* The app moved on by itself and the athlete was still swimming, so that
       time was never step C's — give it back to the step they were really on
       instead of leaving a stint that never happened on the record. */
    if(C.auto){
      var lg=legsFor(r.run,prev);
      for(var k=0;k<lg.length;k++)if(lg[k].e===C.s)merged=lg[k];
    }
    if(merged){
      r.run.legs.splice(r.run.legs.indexOf(C),1);
      merged.e=null;merged.ro=false;merged.re=true;
    }else{
      C.e=ms;
      r.run.legs.push({i:prev,s:ms,e:null,auto:false,ro:false,re:true});
    }
    put(slug,date,r);
  }else if(act==='clear'){
    if(!window.confirm('Delete this clock record? Your training log file is not affected.'))return;
    put(slug,date,null);
  }else if(act==='copy'){
    var txt=w.querySelector('[data-clock-copy-text]');
    txt.select();
    var ok=false;
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt.value).then(function(){flash(btn,'Copied ✓');},function(){flash(btn,'Select and copy');});
      ok=true;
    }
    if(!ok){try{document.execCommand('copy');flash(btn,'Copied ✓');}catch(err){flash(btn,'Select and copy');}}
    return;
  }
  tick();
},false);

function flash(btn,msg){
  var old=btn.textContent;btn.textContent=msg;
  setTimeout(function(){btn.textContent=old;},1600);
}

/* Another tab may have started or finished a session. */
window.addEventListener('storage',function(e){if(e.key===KEY)tick();});
window.addEventListener('focus',tick);

if(widgets().length||document.getElementById('live-pip')){
  tick();
  setInterval(tick,1000);
}

/* Exposed for web/test/clock-check.js — there is no headless browser here, so the
   arithmetic that turns segments into a log block has to be testable directly. */
window.ttClock={elapsed:elapsed,state:state,logBlock:logBlock,hhmmss:hhmmss,minutes:minutes,rec:rec,put:put,
  openLeg:openLeg,legsFor:legsFor,spentOn:spentOn,resultOf:resultOf,advance:advance};
})();
`;

module.exports = { CLOCK_JS, clockWidget };

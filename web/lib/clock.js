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
//       run:{ id:"<plan signature>", legs:[{i,s,e,auto,rest,ro,re}] }   // optional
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
//   rest  — this leg began because the athlete ticked the previous step off and
//           has not said they started this one yet
//   ro    — this leg ended the same way ("rolled over", never confirmed)
//   re    — the athlete came back to this step: they were not finished when the
//           app moved on. This is the flag worth having; it is the honest record
//           of which sets ran long, and it is what shows up in the training log.
//
// A step the athlete ticks off is `confirmed`; one the clock rolled past is
// only `rolled over`, and the two are never reported as the same thing.
//
// ---------- rest between steps ----------
//
// Swimmers finish a set, breathe, look at the phone, and only then push off. So
// `auto` and `rest` both mean the same thing — NOT STARTED YET — and while a leg
// is unstarted no countdown runs; the app waits instead of racing ahead. When the
// athlete taps *Start step N* the unstarted time is handed back to the step
// before it, because that is where it was really spent: that set plus the rest
// after it. One tap per set is therefore enough to log the whole day.
//
// The consequence to be honest about downstream: a step's `Actual` is wall-clock
// on that step, so it INCLUDES the rest taken before the next one began.

const { esc } = require('./md');

// Server-rendered widget. Every state (idle / running / paused / done) is drawn
// by the client from the store; the server ships the idle state so the markup is
// meaningful with JS off, and the buttons simply do nothing without it.
//
// `steps` is the payload from steps.js (`[{t,s}]`). When it is present the page
// must also carry that day's `stepList` (components.js): the run happens IN the
// list, not in a panel of its own, so the clock here is only the session — the
// total, and Pause/Finish.
function clockWidget({ slug, date, plannedMin, plannedLabel, big = false, steps = null, planId = '' }) {
  const id = `clock-${date}`;
  const hasSteps = Array.isArray(steps) && steps.length > 0;
  return `<div class="clock${big ? ' timer-clock' : ''}" data-clock
    data-slug="${esc(slug)}" data-date="${esc(date)}"
    data-planned-min="${plannedMin || ''}" id="${esc(id)}"
    ${hasSteps ? `data-steps="${esc(JSON.stringify(steps))}" data-plan-id="${esc(planId)}"` : ''}>
    <div class="head">
      <span class="state" data-clock-state><span class="bulb"></span><span data-clock-state-text>Not started</span></span>
      <span class="readout" data-clock-readout aria-hidden="true">0:00</span>
    </div>
    <span class="visually-hidden" data-clock-live role="status" aria-live="polite"></span>
    <p class="meta" data-clock-meta>${plannedLabel ? esc(plannedLabel) : ''}</p>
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
  /* Every leg still waiting to be started: the athlete never swam this one, so
     however much clock sat against it, it is not a set that ran long. */
  var any=false;
  for(var j=0;j<legs.length;j++)if(started(legs[j]))any=true;
  if(!any)return 'not done';
  var act=spentOn(run,i,end),est=estMs(steps,i);
  for(var k=0;k<legs.length;k++)if(legs[k].re)return 'behind';
  if(est&&act>est+TOL_MS)return 'over';
  if(legs[legs.length-1].ro)return 'rolled over';
  if(est&&act<est-TOL_MS)return 'faster';
  return 'on est';
}

/* Has the athlete told us they are actually swimming this step? A leg the app
   opened on their behalf is waiting, not running: auto because an estimate ran
   out, rest because they ticked the previous step off and are getting their
   breath back. Nothing counts down until they push off. */
function started(L){return !!L&&!L.auto&&!L.rest;}

/* The waiting time in front of leg L was spent on the step BEFORE it — that set
   plus the rest after it — so credit it there and let L begin at that moment. Keeping
   the two legs butted together is what keeps them tiling the clock's timeline,
   which is why the per-step actuals still sum to duration_min. Step 1 has nothing
   behind it, so its wait simply falls away. */
function handBack(run,L,at){
  var prev=legsFor(run,L.i-1);
  for(var i=0;i<prev.length;i++)if(prev[i].e===L.s){prev[i].e=at;return true;}
  return false;
}

/* Give an unstarted leg's waiting time to the step before it, and only then move
   this leg's start — if there was nothing to hand it back to (step 1 has nothing
   behind it), the leg keeps the time rather than letting it fall into a gap
   between legs. The legs must tile the clock's timeline with no holes, because
   that is what makes the per-step actuals sum to duration_min. */
function claimRest(run,L,at){if(handBack(run,L,at))L.s=at;}

/* Roll the cursor forward when the estimate for the step being swum has run out.
   Called on the 1 Hz tick. It moves AT MOST ONE step, ever: the step it opens is
   unstarted, and an unstarted step is never rolled through. So a phone that slept
   for an hour comes back showing one step waiting to be started, not four sets
   ticked off that nobody claimed — the athlete's tap is the only thing that can
   walk the list forward.
   Three rules keep this from running away from them:
     - a paused clock never rolls over (there is no elapsed time to spend);
     - a step they came back to (re) waits for them, because they have already
       told the app its estimate was wrong;
     - a step they have not started waits too. Resting between sets is part of
       training, and rolling through it would spend the next set's estimate
       before the athlete was even off the wall. */
function advance(slug,date,steps,now){
  var r=rec(slug,date);
  if(!r||!r.run||r.done||state(r)!=='running')return r;
  var ms=elapsed(r,now);
  var L=openLeg(r.run);
  if(!L||L.re||!started(L))return r;
  var est=estMs(steps,L.i);
  if(!est||ms-L.s<est)return r;
  if(L.i>=steps.length-1)return r;      /* the last step runs over in plain view */
  L.e=L.s+est;L.ro=true;
  r.run.legs.push({i:L.i+1,s:L.e,e:null,auto:true,rest:false,ro:false,re:false});
  put(slug,date,r);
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
    if(res==='not done')missed++;
    else if(res!=='rolled over')confirmed++;
    if(res==='behind')behind++;
    rows.push('| '+(i+1)+' | '+steps[i].t+' | '+hhmmss(estMs(steps,i))+' | '+
      (res==='not done'?'–':hhmmss(spentOn(run,i,total)))+' | '+res+' |');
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

/* The step list belonging to this clock. A clock that carries steps is always on
   a page that renders that day's list (build.js does both together). */
function listFor(w){
  return document.querySelector('[data-run-list][data-slug="'+w.dataset.slug+'"][data-date="'+w.dataset.date+'"]');
}

/* Everything the live step needs said about it, worked out in one place so the
   badge, the meter and the buttons can never disagree about what is happening. */
function runFace(steps,run,ms,i,L){
  var est=estMs(steps,i);
  var resting=!started(L);
  /* The countdown runs against the CURRENT stint, so a restarted step gets its
     full estimate again. The total is every stint added up, which is what the log
     reports — after a restart the two differ, and the UI shows both rather than
     letting a fresh countdown imply the earlier minutes never happened. */
  var spent=L?ms-L.s:spentOn(run,i,ms),total=spentOn(run,i,ms);
  var left=est-spent;
  var lastStep=i>=steps.length-1;

  /* Resting is a state of its own: nothing counts down, and the row says which
     tap starts the swimming. Rest is still training, so the clock keeps running.
     The badge is read at arm's length from a pool deck, so it holds the number
     and nothing else; the sentence under it does the explaining. */
  var badge=resting?(est?'est '+hhmmss(est):'ready'):(est?(left>=0?hhmmss(left):'+'+hhmmss(-left)):hhmmss(spent));
  var note=resting
    ?(i>0?'Resting. Tap when you push off — this time counts on step '+i+'.'
         :'Ready. Tap when you push off.')
    :(est?(left>=0?hhmmss(left)+' left of '+hhmmss(est)+' estimated':hhmmss(-left)+' over the '+hhmmss(est)+' estimate')
        :hhmmss(spent)+' on this step');
  if(!resting&&total-spent>1000)note+=' · '+hhmmss(total)+' on it in total';

  var acts=[];
  if(resting){
    acts.push('<button type="button" class="btn primary lg" data-clock-btn="step-go">▶ Start step '+(i+1)+'</button>');
    /* The app moved on by itself, so the athlete may still have been on the last
       one. Both ways out are offered, and neither is guessed for them. */
    if(i>0)acts.push('<button type="button" class="btn back" data-clock-btn="step-back">◀ Still on step '+i+'</button>');
  }else{
    acts.push('<button type="button" class="btn primary lg" data-clock-btn="step-done">'+
      (lastStep?'✓ Done — finish':'✓ Done — next step')+'</button>');
    acts.push('<button type="button" class="btn restart" data-clock-btn="restart">↺ Restart step</button>');
  }
  return {
    badge:badge, note:note, over:!resting&&!!est&&left<0, resting:resting,
    pct:resting?0:(est?Math.min(100,Math.round((spent/est)*100)):0),
    next:lastStep?'Last step — finish when you are out.':'Next: '+steps[i+1].t,
    actions:acts.join('')
  };
}

/* The run happens in the step list: the current row grows, takes the controls,
   and is scrolled to the middle of the screen. There is no separate "current
   step" panel, because restating the step somewhere else is exactly what split
   the athlete's attention between two places on a phone. */
function paintRunner(w,r,steps,now){
  var st=state(r),run=r&&r.run;
  var live=!!(run&&(st==='running'||st==='paused'));
  var ms=elapsed(r,now),L=live?openLeg(run):null,i=L?L.i:steps.length-1;
  var face=live?runFace(steps,run,ms,i,L):null;
  paintList(w,r,steps,ms,live?i:-1,face);
}

/* The static plan list, decorated with what has happened so far. During a run it
   IS the runner: cur is the live step (-1 when nothing is running) and face
   is what runFace() worked out about it. */
function paintList(w,r,steps,ms,cur,face){
  var list=listFor(w);
  if(!list)return;
  var run=r&&r.run;
  list.classList.toggle('is-running',cur>=0);
  for(var i=0;i<steps.length;i++){
    var li=list.querySelector('[data-step="'+i+'"]');
    if(!li)continue;
    var now=i===cur;
    var legs=run?legsFor(run,i):[];
    var res0=run&&legs.length?resultOf(run,i,steps,ms):'';
    li.classList.toggle('is-now',now);
    li.classList.toggle('is-resting',!!(now&&face&&face.resting));
    /* Done means the athlete actually swam it and moved on — a step still waiting
       to be started is neither current nor finished, whatever legs sit on it. */
    li.classList.toggle('is-done',!!(legs.length&&!now&&res0!=='not done'));
    var badge=li.querySelector('[data-step-status]');
    if(badge){
      var text=badge.dataset.est||'';
      if(now&&face)text=face.badge;
      else if(run&&legs.length&&res0!=='not done'){
        text=hhmmss(spentOn(run,i,ms))+' · '+res0;
      }
      if(badge.textContent!==text)badge.textContent=text;
      var cls='s';
      if(now&&face)cls+=face.over?' warn':'';
      else if(run&&legs.length&&res0!=='not done'){
        cls+=res0==='behind'||res0==='over'?' warn':' good';
      }
      if(badge.className!==cls)badge.className=cls;
    }
    /* The controls belong to the row being swum. A row that is not current must
       not keep a stale copy of them — that would put two Done buttons on screen,
       and the wrong one is the one under a wet thumb. */
    var slot=li.querySelector('[data-step-live]');
    if(slot){
      var html=now&&face
        ?'<div class="meter'+(face.resting?' idle':'')+'"><span style="width:'+face.pct+'%"'+
           (face.over?' class="over"':'')+'></span></div>'+
         '<p class="lv">'+esc0(face.note)+'</p>'+
         '<div class="btn-row">'+face.actions+'</div>'+
         '<p class="nx">'+esc0(face.next)+'</p>'
        :'';
      if(slot.dataset.k!==html){slot.innerHTML=html;slot.dataset.k=html;}
    }
  }
  /* Keep the live step where the eye already is: centred, and only re-centred
     when the step actually changes. Scrolling on every tick would drag the tap
     targets out from under a wet finger. */
  if(cur>=0&&list.dataset.at!==String(cur)){
    list.dataset.at=String(cur);
    var el=list.querySelector('[data-step="'+cur+'"]');
    if(el&&el.scrollIntoView){
      try{el.scrollIntoView({block:'center',inline:'nearest',behavior:'smooth'});}
      catch(err){el.scrollIntoView(false);}
    }
  }
  if(cur<0&&list.dataset.at)delete list.dataset.at;
}

/* The runner writes plan text into the row, so it escapes like the builder does.
   Only the four characters that can end an attribute or open a tag matter here. */
function esc0(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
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

  /* Two buttons here, never three. The step's own controls (Done, Start step,
     Restart step) belong to the step and are rendered in its row; adding them to
     this row put five targets on a phone and wrapped them into an unreadable
     stack. Pause and Finish are session-wide, so they are what stays.
     With a run going Finish also steps back to the stop outline — the filled
     button is the step's, and two primaries would be a coin toss with wet hands. */
  var hasRun=!!(r&&r.run&&steps);
  var btns={
    idle:'<button type="button" class="btn primary lg" data-clock-btn="start">▶ Start training</button>',
    running:'<button type="button" class="btn" data-clock-btn="pause">❙❙ Pause</button>'+
      (hasRun?'<button type="button" class="btn stop" data-clock-btn="finish">Finish</button>'
             :'<button type="button" class="btn primary" data-clock-btn="finish">Finish</button>'),
    paused:'<button type="button" class="btn primary" data-clock-btn="start">▶ Resume</button>'+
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
      r.run={id:planId,legs:[{i:0,s:elapsed(r,now),e:null,auto:false,rest:false,ro:false,re:false}]};
    }
    put(slug,date,r);
  }else if(act==='step-go'){
    /* "Start step N" — the athlete is off the wall. The leg was opened for them
       when the previous step ended, so the time since then was rest, and rest
       belongs to the step BEFORE it: that set plus the recovery after it. Handing
       it back keeps the legs tiling the clock's timeline, so the per-step actuals
       still sum to duration_min, and it means one tap per set is enough. */
    if(!r||!r.run)return;
    var G=openLeg(r.run);if(!G||started(G))return;
    claimRest(r.run,G,ms);
    G.auto=false;G.rest=false;
    put(slug,date,r);
  }else if(act==='restart'){
    /* "Restart step" is pressed when the app has already moved on by itself and
       the athlete wants THIS step from the top. The time up to the tap was never
       theirs — the athlete was still on the previous step, or resting after it —
       so it is recorded there, and this step starts clean.
       If they HAD started this step and want another go at it, that time was
       really swum on this step: it stays here as a first stint and only the
       countdown starts over.
       Either way the training clock is untouched, so duration_min stays a
       measurement and the readout never rewinds. */
    if(!r||!r.run||!steps)return;
    var R=openLeg(r.run);if(!R)return;
    if(started(R)){
      R.e=ms;
      r.run.legs.push({i:R.i,s:ms,e:null,auto:false,rest:false,ro:false,re:false});
    }else{
      claimRest(r.run,R,ms);
      R.auto=false;R.rest=false;R.ro=false;
    }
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
      /* The next step opens as a rest leg: the athlete has touched the wall but is not
         off again yet, so nothing counts down until they tap Start step. The wait
         is credited to the step they just finished when they do. */
      r.run.legs.push({i:L.i+1,s:ms,e:null,auto:false,rest:true,ro:false,re:false});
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
    if(!started(C)){
      var lg=legsFor(r.run,prev);
      for(var k=0;k<lg.length;k++)if(lg[k].e===C.s)merged=lg[k];
    }
    if(merged){
      r.run.legs.splice(r.run.legs.indexOf(C),1);
      merged.e=null;merged.ro=false;merged.re=true;
    }else{
      C.e=ms;
      r.run.legs.push({i:prev,s:ms,e:null,auto:false,rest:false,ro:false,re:true});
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
  openLeg:openLeg,legsFor:legsFor,spentOn:spentOn,resultOf:resultOf,advance:advance,runFace:runFace};
})();
`;

module.exports = { CLOCK_JS, clockWidget };

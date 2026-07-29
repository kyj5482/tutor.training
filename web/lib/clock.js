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
//       done:<bool>, plannedMin:<number|null>
//   } } }
// Elapsed = sum of finished segments + (now - open segment). Pausing closes a
// segment rather than storing a total, so a paused-and-resumed session still
// reports its real start and end times.

const { esc } = require('./md');

// Server-rendered widget. Every state (idle / running / paused / done) is drawn
// by the client from the store; the server ships the idle state so the markup is
// meaningful with JS off, and the buttons simply do nothing without it.
function clockWidget({ slug, date, plannedMin, plannedLabel, big = false }) {
  const id = `clock-${date}`;
  return `<div class="clock${big ? ' timer-clock' : ''}" data-clock
    data-slug="${esc(slug)}" data-date="${esc(date)}"
    data-planned-min="${plannedMin || ''}" id="${esc(id)}">
    <span class="state" data-clock-state><span class="bulb"></span><span data-clock-state-text>Not started</span></span>
    <span class="readout" data-clock-readout aria-hidden="true">0:00</span>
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

/* The block the athlete pastes into their log. Frontmatter keys, so the
   training-log skill can drop them straight into logs/<date>.md. */
function logBlock(r){
  var first=r.segments[0],last=r.segments[r.segments.length-1];
  var total=elapsed(r,last.e||first.s);
  var lines=[
    'clock_in: '+clockTime(first.s),
    'clock_out: '+clockTime(last.e||first.s),
    'duration_min: '+minutes(total)
  ];
  if(r.segments.length>1)lines.push('clock_pauses: '+(r.segments.length-1));
  if(r.plannedMin)lines.push('planned_min: '+r.plannedMin);
  return lines.join('\n');
}

var LIVE={};   /* last minute announced, per widget id — announcing every second is unusable */

function paint(w,now){
  var slug=w.dataset.slug,date=w.dataset.date;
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

  var btns={
    idle:'<button type="button" class="btn primary lg" data-clock-btn="start">▶ Start training</button>',
    running:'<button type="button" class="btn" data-clock-btn="pause">❙❙ Pause</button>'+
            '<button type="button" class="btn primary" data-clock-btn="finish">Finish</button>',
    paused:'<button type="button" class="btn primary" data-clock-btn="start">▶ Resume</button>'+
           '<button type="button" class="btn stop" data-clock-btn="finish">Finish</button>',
    done:''
  }[st];
  if(actions.dataset.st!==st){actions.innerHTML=btns;actions.dataset.st=st;actions.hidden=!btns;}
  copy.hidden=st!=='done';
  if(st==='done'){
    var txt=w.querySelector('[data-clock-copy-text]');
    var block=logBlock(r);
    if(txt.value!==block)txt.value=block;
  }

  /* Announce on the minute only. */
  if(st==='running'){
    var mins=Math.floor(ms/60000);
    if(LIVE[w.id]!==mins){LIVE[w.id]=mins;live.textContent=mins+' minutes of training';}
  }else if(LIVE[w.id]!=null&&st!=='running'){
    LIVE[w.id]=null;live.textContent=label+(st==='done'?', '+minutes(ms)+' minutes recorded':'');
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
  var r=rec(slug,date),now=Date.now();

  if(act==='start'){
    if(!r)r={segments:[],done:false,plannedMin:Number(w.dataset.plannedMin)||null};
    if(!openSeg(r))r.segments.push({s:now,e:null});
    r.done=false;
    put(slug,date,r);
  }else if(act==='pause'){
    var g=openSeg(r);if(g)g.e=now;put(slug,date,r);
  }else if(act==='finish'){
    if(!r)return;
    var o=openSeg(r);if(o)o.e=now;
    r.done=true;put(slug,date,r);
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
window.ttClock={elapsed:elapsed,state:state,logBlock:logBlock,hhmmss:hhmmss,minutes:minutes,rec:rec,put:put};
})();
`;

module.exports = { CLOCK_JS, clockWidget };

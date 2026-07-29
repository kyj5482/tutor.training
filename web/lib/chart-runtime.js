// Client-side chart runtime, emitted inline into every page (no dependencies).
//
// Why client-side: an SVG scaled with viewBox scales its TEXT too — 11px labels
// become 5px on a phone and 30px on a desktop. The runtime measures the real
// container width and draws at device pixels, so type size is honest at every
// breakpoint, and it redraws on resize and on the theme toggle (dark mode gets
// its own validated palette steps, not an automatic flip).
//
// Without JS the server-rendered table twin stays visible — every value is
// reachable, so the chart is an enhancement and never a gate.

const CHART_JS = String.raw`
(function(){
var NS='http://www.w3.org/2000/svg';
function el(n,a){var e=document.createElementNS(NS,n);if(a)for(var k in a){if(a[k]!=null)e.setAttribute(k,a[k]);}return e;}
function tok(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim();}
function slot(i){return tok('--series-'+((i-1)%6+1));}
/* bin 1..4 → the four validated ordinal steps, in order. */
function seq(bin){return tok('--seq-'+Math.max(1,Math.min(4,bin)));}

/* ---------- formatting ---------- */
function comma(n){return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');}
function fmtTime(s){if(s==null||!isFinite(s))return '–';
  var neg=s<0,v=Math.abs(s);if(v<60){var t=v.toFixed(2).replace(/\.00$/,'');return (neg?'-':'')+t;}
  var m=Math.floor(v/60),r=v-m*60;return (neg?'-':'')+m+':'+(r<10?'0':'')+r.toFixed(2).replace(/\.00$/,'');}
var FMT={
  m:function(v){return v>=10000?(v/1000).toFixed(1)+' km':comma(v)+' m';},
  mShort:function(v){return v>=10000?(v/1000).toFixed(0)+'k':comma(v);},
  int:function(v){return comma(v);},
  pct:function(v){return Math.round(v*100)+'%';},
  cond:function(v){return (Math.round(v*10)/10)+'/5';},
  time:fmtTime,
  min:function(v){return comma(v)+' min';}
};
function fmt(name,v){return (FMT[name]||FMT.int)(v);}

/* ---------- tooltip ---------- */
var tip=null;
function tipEl(){if(!tip){tip=document.createElement('div');tip.className='chart-tip';tip.setAttribute('role','status');document.body.appendChild(tip);}return tip;}
function showTip(x,y,head,rows){
  var t=tipEl();t.textContent='';
  var h=document.createElement('div');h.className='tip-head';h.textContent=head;t.appendChild(h);
  rows.forEach(function(r){
    var row=document.createElement('div');row.className='tip-row';
    if(r.color){var k=document.createElement('span');k.className='tip-key';k.style.background=r.color;row.appendChild(k);}
    var v=document.createElement('span');v.className='tip-val';v.textContent=r.value;row.appendChild(v);
    if(r.name){var n=document.createElement('span');n.className='tip-name';n.textContent=r.name;row.appendChild(n);}
    t.appendChild(row);
  });
  var pad=10,w=t.offsetWidth||160;
  t.style.left=Math.max(pad+w/2,Math.min(window.innerWidth-pad-w/2,x))+'px';
  t.style.top=Math.max(y-10,54)+'px';
  t.style.opacity='1';
}
function hideTip(){if(tip)tip.style.opacity='0';}
window.addEventListener('scroll',hideTip,{passive:true});

/* hit target: transparent rect that carries the tooltip, ≥24px where possible */
function hit(g,x,y,w,h,head,rows,onHover){
  var r=el('rect',{x:x,y:y,width:Math.max(w,1),height:Math.max(h,1),class:'hit',tabindex:'0','role':'img'});
  var aria=head+': '+rows.map(function(o){return (o.name?o.name+' ':'')+o.value;}).join(', ');
  r.setAttribute('aria-label',aria);
  function on(ev){
    var b=r.getBoundingClientRect();
    showTip(ev.clientX||b.left+b.width/2,(ev.clientY!=null?ev.clientY:b.top),head,rows);
    if(onHover)onHover(true);
  }
  function off(){hideTip();if(onHover)onHover(false);}
  r.addEventListener('pointerenter',on);r.addEventListener('pointermove',on);
  r.addEventListener('pointerleave',off);r.addEventListener('focus',on);r.addEventListener('blur',off);
  g.appendChild(r);return r;
}

/* ---------- scales & ticks ---------- */
function niceTicks(min,max,count){
  if(max===min){max=min+1;}
  var span=max-min,step=Math.pow(10,Math.floor(Math.log(span/count)/Math.LN10));
  var err=span/count/step;
  if(err>=7.5)step*=10;else if(err>=3)step*=5;else if(err>=1.5)step*=2;
  var lo=Math.floor(min/step)*step,hi=Math.ceil(max/step)*step,out=[];
  for(var v=lo;v<=hi+step/2;v+=step)out.push(Math.round(v*1e6)/1e6);
  return out;
}

/* ---------- chart: grouped / single columns ---------- */
function columns(svg,W,spec){
  var pad={t:spec.series.length>1?8:18,r:8,b:34,l:44};
  var H=spec.height||250,plotW=W-pad.l-pad.r,plotH=H-pad.t-pad.b;
  svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('width',W);svg.setAttribute('height',H);
  var vals=[];spec.series.forEach(function(s){s.values.forEach(function(v){if(v!=null)vals.push(v);});});
  if(spec.target!=null)vals.push(spec.target);
  var ticks=niceTicks(0,Math.max.apply(null,vals.concat([0]))||1,4);
  var maxY=ticks[ticks.length-1];
  var y=function(v){return pad.t+plotH-(v/maxY)*plotH;};
  var n=spec.x.length,band=plotW/n;
  var ns=spec.series.length,gap=2;
  var bw=Math.min(24,Math.max(6,(band*0.62-gap*(ns-1))/ns));
  var g=el('g');svg.appendChild(g);

  ticks.forEach(function(t){
    g.appendChild(el('line',{x1:pad.l,x2:W-pad.r,y1:y(t),y2:y(t),class:t===0?'axis':'gridline'}));
    var lb=el('text',{x:pad.l-7,y:y(t)+4,class:'tick','text-anchor':'end'});
    lb.textContent=fmt(spec.tickFmt||spec.fmt,t);g.appendChild(lb);
  });
  if(spec.target!=null){
    g.appendChild(el('line',{x1:pad.l,x2:W-pad.r,y1:y(spec.target),y2:y(spec.target),
      stroke:tok('--axis'),'stroke-width':1}));
    var tl=el('text',{x:W-pad.r,y:y(spec.target)-5,class:'baseline-label','text-anchor':'end'});
    tl.textContent=spec.targetLabel||('target '+fmt(spec.fmt,spec.target));g.appendChild(tl);
  }

  spec.x.forEach(function(lab,i){
    var cx=pad.l+band*i+band/2;
    var groupW=bw*ns+gap*(ns-1),x0=cx-groupW/2;
    spec.series.forEach(function(s,si){
      var v=s.values[i];if(v==null)return;
      var color=s.color||slot(s.slot||si+1);
      var h=Math.max(0,(v/maxY)*plotH),bx=x0+si*(bw+gap);
      if(h>0){
        var r=Math.min(4,h);
        // 4px rounded top, square at the baseline
        var p='M'+bx+' '+(pad.t+plotH)+'V'+(y(v)+r)+'a'+r+' '+r+' 0 0 1 '+r+' '+(-r)+'h'+(bw-2*r)+
              'a'+r+' '+r+' 0 0 1 '+r+' '+r+'V'+(pad.t+plotH)+'Z';
        var mk=el('path',{d:p,fill:color,class:'mark'});
        if(s.dim&&s.dim[i])mk.setAttribute('opacity','.45');
        g.appendChild(mk);
      }
    });
    var rows=spec.series.map(function(s,si){
      return {color:s.color||slot(s.slot||si+1),name:s.name,
        value:s.values[i]==null?'no log':fmt(s.fmt||spec.fmt,s.values[i])};
    });
    if(spec.extra&&spec.extra[i])rows=rows.concat(spec.extra[i]);
    hit(g,pad.l+band*i,pad.t,band,plotH,spec.xFull?spec.xFull[i]:lab,rows);
    var xl=el('text',{x:cx,y:H-14,class:'tick','text-anchor':'middle'});
    xl.textContent=lab;g.appendChild(xl);
    if(spec.x2&&spec.x2[i]){var x2=el('text',{x:cx,y:H-3,class:'tick','text-anchor':'middle'});
      x2.textContent=spec.x2[i];x2.style.opacity='.8';g.appendChild(x2);}
  });

  // Direct-label the last (current) column of the lead series — selectively, never every point.
  var lead=spec.series[0],li=lead.values.length-1;
  while(li>=0&&lead.values[li]==null)li--;
  if(li>=0&&lead.values[li]>0){
    var cx=pad.l+band*li+band/2,gw=bw*ns+gap*(ns-1);
    var lx=cx-gw/2+bw/2;
    var t=el('text',{x:lx,y:y(lead.values[li])-7,class:'dlabel','text-anchor':'middle'});
    t.textContent=fmt(spec.fmt,lead.values[li]);
    if(lx<pad.l+16)t.setAttribute('text-anchor','start');
    if(lx>W-pad.r-16)t.setAttribute('text-anchor','end');
    g.appendChild(t);
  }
}

/* Ink for a label set inside a colored fill — the one place text may sit on a
   series color, so pick white or near-black by the fill's own luminance. */
function inkOn(hex){
  var m=/^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if(!m)return '#ffffff';
  var n=parseInt(m[1],16),c=[(n>>16)&255,(n>>8)&255,n&255].map(function(v){
    v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});
  var L=0.2126*c[0]+0.7152*c[1]+0.0722*c[2];
  return L>0.42?'#0b1620':'#ffffff';
}

/* ---------- chart: horizontal stacked bars ---------- */
function stack(svg,W,spec){
  var totals=spec.rows.map(function(r){return r.segments.reduce(function(a,s){return a+s.value;},0);});
  var max=Math.max.apply(null,totals.concat([1]));
  var totalW=Math.max.apply(null,totals.map(function(t){return fmt(spec.fmt,t).length;}))*7+12;
  var labW=Math.max.apply(null,spec.rows.map(function(r){return r.label.length;}))*6.6+14;
  // Narrow viewports: the row label goes ABOVE its bar rather than being squeezed
  // into a side gutter that would clip it.
  var stacked=labW+totalW+90>W;
  var rowH=stacked?42:30,gapY=stacked?8:10,padT=2;
  var rows=spec.rows,H=padT+rows.length*(rowH+gapY);
  svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('width',W);svg.setAttribute('height',H);
  var g=el('g');svg.appendChild(g);
  // The total always sits OUTSIDE the bar — never squeezed into a segment where its
  // contrast would depend on the hue underneath.
  var padL=stacked?0:Math.min(112,Math.max(52,labW));
  var padR=Math.min(96,Math.max(34,totalW));
  var plotW=Math.max(40,W-padL-padR);
  rows.forEach(function(r,ri){
    var y0=padT+ri*(rowH+gapY),bh=Math.min(22,(stacked?rowH-18:rowH)-6);
    var by=stacked?y0+16:y0+(rowH-bh)/2;
    var lab=el('text',{class:'tick','font-weight':'600'});
    if(stacked){lab.setAttribute('x',0);lab.setAttribute('y',y0+10);}
    else{lab.setAttribute('x',padL-10);lab.setAttribute('y',by+bh/2+4);lab.setAttribute('text-anchor','end');}
    lab.textContent=r.label;g.appendChild(lab);
    var x=padL,total=totals[ri];
    r.segments.forEach(function(s,si){
      if(s.value<=0)return;
      var w=(s.value/max)*plotW;
      var color=s.color||slot(s.slot||si+1);
      var gapX=x===padL?0:2;                     // 2px surface gap between segments
      var segW=Math.max(1,w-gapX);
      g.appendChild(el('rect',{x:x+gapX,y:by,width:segW,height:bh,fill:color,class:'mark'}));
      var pctv=Math.round(s.value/total*100);
      var txt=pctv+'%';
      if(txt.length*7+14<=segW){                 // only label when it fits with padding
        var t=el('text',{x:x+gapX+segW/2,y:by+bh/2+4,'text-anchor':'middle'});
        t.setAttribute('font-size','11');t.setAttribute('font-weight','700');
        t.setAttribute('fill',inkOn(color));
        t.textContent=txt;g.appendChild(t);
      }
      hit(g,x,by-4,Math.max(segW+gapX,6),bh+8,r.label+' · '+s.name,
        [{color:color,name:s.name,value:fmt(spec.fmt,s.value)},
         {name:'of '+r.label,value:pctv+'%'}]);
      x+=w;
    });
    var tot=el('text',{x:Math.min(W-4,x+8),y:by+bh/2+4,class:'dlabel'});
    tot.textContent=fmt(spec.fmt,total);
    if(x+8+totalW>W){tot.setAttribute('x',W-4);tot.setAttribute('text-anchor','end');}
    g.appendChild(tot);
  });
}

/* ---------- chart: line (times over sessions) ---------- */
function line(svg,W,spec){
  var pad={t:16,r:52,b:34,l:52},H=spec.height||260;
  var plotW=W-pad.l-pad.r,plotH=H-pad.t-pad.b;
  svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('width',W);svg.setAttribute('height',H);
  var xs=spec.x,n=xs.length;
  var vals=[];spec.series.forEach(function(s){s.values.forEach(function(v){if(v!=null)vals.push(v);});});
  if(spec.baseline!=null)vals.push(spec.baseline);
  var lo=Math.min.apply(null,vals),hi=Math.max.apply(null,vals);
  var padY=(hi-lo)*0.18||Math.max(0.5,hi*0.02);
  var ticks=niceTicks(lo-padY,hi+padY,3);
  var y0=ticks[0],y1=ticks[ticks.length-1];
  var y=function(v){return pad.t+plotH-((v-y0)/(y1-y0))*plotH;};
  var x=function(i){return n===1?pad.l+plotW/2:pad.l+(i/(n-1))*plotW;};
  var g=el('g');svg.appendChild(g);

  ticks.forEach(function(t){
    g.appendChild(el('line',{x1:pad.l,x2:W-pad.r,y1:y(t),y2:y(t),class:'gridline'}));
    var lb=el('text',{x:pad.l-7,y:y(t)+4,class:'tick','text-anchor':'end'});
    lb.textContent=fmt(spec.fmt,t);g.appendChild(lb);
  });
  if(spec.baseline!=null){
    var byv=y(spec.baseline);
    g.appendChild(el('line',{x1:pad.l,x2:W-pad.r,y1:byv,y2:byv,stroke:tok('--axis'),'stroke-width':1}));
    // Sits above the rule, right-anchored inside the canvas — the right gutter is
    // reserved for the series end-label, so a label placed there would overflow.
    var bl=el('text',{x:W-pad.r,y:Math.max(10,byv-6),class:'baseline-label','text-anchor':'end'});
    bl.textContent=spec.baselineLabel||'target';g.appendChild(bl);
  }
  var cross=el('line',{y1:pad.t,y2:pad.t+plotH,class:'crosshair'});g.appendChild(cross);

  spec.series.forEach(function(s,si){
    var color=s.color||slot(s.slot||si+1),d='',started=false;
    s.values.forEach(function(v,i){
      if(v==null){started=false;return;}
      d+=(started?'L':'M')+x(i)+' '+y(v);started=true;
    });
    if(d)g.appendChild(el('path',{d:d,fill:'none',stroke:color,'stroke-width':2,
      'stroke-linejoin':'round','stroke-linecap':'round',class:'mark'}));
    s.values.forEach(function(v,i){
      if(v==null)return;
      g.appendChild(el('circle',{cx:x(i),cy:y(v),r:4,fill:color,class:'ring'}));
    });
    // label the last point of each series (they separate by construction here)
    var li=s.values.length-1;while(li>=0&&s.values[li]==null)li--;
    if(li>=0){
      var t=el('text',{x:x(li)+8,y:y(s.values[li])-8,class:'dlabel'});
      t.textContent=fmt(spec.fmt,s.values[li]);
      if(x(li)+8>W-pad.r-8){t.setAttribute('x',x(li)-8);t.setAttribute('text-anchor','end');}
      g.appendChild(t);
    }
  });

  xs.forEach(function(lab,i){
    if(n>7&&i%Math.ceil(n/6)!==0&&i!==n-1)return;
    var t=el('text',{x:x(i),y:H-14,class:'tick','text-anchor':'middle'});
    t.textContent=lab;g.appendChild(t);
  });

  // Hit bands: one per x position, at least 24px wide, clipped to the plot area so
  // a sparse series never leaves a tooltip trigger sitting over empty space.
  var bandW=n===1?plotW:plotW/(n-1);
  var loX=pad.l-(n===1?0:Math.min(bandW/2,pad.l)),hiX=W-pad.r;
  xs.forEach(function(lab,i){
    var rows=spec.series.filter(function(s){return s.values[i]!=null;}).map(function(s){
      return {color:s.color||slot(s.slot||spec.series.indexOf(s)+1),name:s.name,value:fmt(spec.fmt,s.values[i])};
    });
    if(!rows.length)return;
    if(spec.extra&&spec.extra[i])rows=rows.concat(spec.extra[i]);
    var want=Math.max(bandW,24);
    var x0=Math.max(loX,x(i)-want/2),x1=Math.min(hiX,x(i)+want/2);
    if(x1-x0<8){x0=Math.max(loX,x(i)-8);x1=Math.min(hiX,x(i)+8);}
    hit(g,x0,pad.t,x1-x0,plotH,spec.xFull?spec.xFull[i]:lab,rows,function(on){
      cross.setAttribute('x1',x(i));cross.setAttribute('x2',x(i));
      cross.style.opacity=on?'1':'0';
    });
  });
}

/* ---------- chart: consistency heatmap (weeks x days) ---------- */
function heat(svg,W,spec){
  var labW=42,cell=Math.max(14,Math.min(30,(W-labW-8)/7-4)),gap=4;
  var rows=spec.rows,H=18+rows.length*(cell+gap);
  svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('width',W);svg.setAttribute('height',H);
  var g=el('g');svg.appendChild(g);
  spec.dow.forEach(function(d,i){
    var t=el('text',{x:labW+i*(cell+gap)+cell/2,y:10,class:'tick','text-anchor':'middle'});
    t.textContent=d;g.appendChild(t);
  });
  var max=1;rows.forEach(function(r){r.cells.forEach(function(c){if(c&&c.value>max)max=c.value;});});
  rows.forEach(function(r,ri){
    var y=18+ri*(cell+gap);
    var lb=el('text',{x:labW-8,y:y+cell/2+4,class:'tick','text-anchor':'end'});
    lb.textContent=r.label;g.appendChild(lb);
    r.cells.forEach(function(c,ci){
      var x=labW+ci*(cell+gap);
      var fill=tok('--surface-2'),stroke=tok('--border'),bin=-1;
      if(c&&c.value>0){bin=Math.min(4,1+Math.floor((c.value/max)*3.999));fill=seq(bin);stroke='transparent';}
      g.appendChild(el('rect',{x:x,y:y,width:cell,height:cell,rx:5,fill:fill,
        stroke:stroke,'stroke-width':1,class:'mark'}));
      if(c&&c.planned&&!c.logged){
        g.appendChild(el('circle',{cx:x+cell/2,cy:y+cell/2,r:2.5,fill:tok('--text-muted')}));
      }
      if(c){
        hit(g,x-2,y-2,cell+4,cell+4,c.label,
          c.logged?[{color:seq(Math.max(1,bin)),name:'logged',value:fmt(spec.fmt,c.value)}]
                  :[{name:c.planned?'planned, no log yet':'rest day',value:c.planned?'—':'rest'}]);
      }
    });
  });
}

/* ---------- sparkline ---------- */
function spark(svg,W,spec){
  var H=spec.height||30,pad=3,vals=spec.values.filter(function(v){return v!=null;});
  svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('width',W);svg.setAttribute('height',H);
  if(vals.length<2)return;
  var lo=Math.min.apply(null,vals),hi=Math.max.apply(null,vals);
  if(hi===lo){hi=lo+1;}
  var n=spec.values.length;
  var x=function(i){return pad+(i/(n-1))*(W-2*pad);};
  var y=function(v){return H-pad-((v-lo)/(hi-lo))*(H-2*pad);};
  var d='',started=false;
  spec.values.forEach(function(v,i){if(v==null){started=false;return;}d+=(started?'L':'M')+x(i)+' '+y(v);started=true;});
  var g=el('g');svg.appendChild(g);
  g.appendChild(el('path',{d:d,fill:'none',stroke:tok('--deemph'),'stroke-width':2,
    'stroke-linecap':'round','stroke-linejoin':'round'}));
  var li=n-1;while(li>=0&&spec.values[li]==null)li--;
  var pi=li-1;while(pi>=0&&spec.values[pi]==null)pi--;
  if(pi>=0){                                     // current period in the accent
    g.appendChild(el('path',{d:'M'+x(pi)+' '+y(spec.values[pi])+'L'+x(li)+' '+y(spec.values[li]),
      fill:'none',stroke:slot(1),'stroke-width':2,'stroke-linecap':'round'}));
  }
  if(li>=0)g.appendChild(el('circle',{cx:x(li),cy:y(spec.values[li]),r:3,fill:slot(1),class:'ring'}));
}

var KIND={columns:columns,stack:stack,line:line,heat:heat,spark:spark};

function draw(fig){
  var spec;
  try{spec=JSON.parse(fig.getAttribute('data-chart'));}catch(e){return;}
  var svg=fig.querySelector('svg.viz');if(!svg)return;
  var host=svg.parentNode;
  var W=Math.max(240,Math.round(host.getBoundingClientRect().width)||300);
  while(svg.firstChild)svg.removeChild(svg.firstChild);
  (KIND[spec.type]||columns)(svg,W,spec);
}

function initTables(){
  document.querySelectorAll('.chart-table').forEach(function(tbl){
    var btn=document.querySelector('[data-table-for="'+tbl.id+'"]');
    tbl.hidden=true;
    if(!btn)return;
    btn.hidden=false;btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls',tbl.id);
    btn.addEventListener('click',function(){
      var open=tbl.hidden;tbl.hidden=!open;
      btn.setAttribute('aria-expanded',String(open));
      btn.textContent=open?'Hide table':'Table view';
    });
  });
}

function drawAll(){document.querySelectorAll('figure.chart[data-chart]').forEach(draw);}
var rt;
window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(drawAll,120);});
window.addEventListener('tt-theme-change',drawAll);
if(window.matchMedia)try{window.matchMedia('(prefers-color-scheme:dark)').addEventListener('change',drawAll);}catch(e){}
initTables();drawAll();
window.ttDrawCharts=drawAll;
})();
`;

module.exports = { CHART_JS };

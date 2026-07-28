#!/usr/bin/env node
// tutor.training 정적 사이트 빌더
// data/athletes/**를 읽어 dist/에 HTML 생성. 의존성 없음, 링크는 전부 상대 경로.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'data', 'athletes');
const DIST = path.join(ROOT, 'dist');

// ---------- md 파싱 ----------

function parseFrontmatter(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w[\w-]*):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].replace(/\s+#.*$/, '').trim();
  }
  return { meta, body: raw.slice(m[0].length) };
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}

// 최소 마크다운 렌더러: 헤더, 표, 리스트(체크박스 포함), 문단
function mdToHtml(md) {
  const lines = md.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*$/.test(line)) { i++; continue; }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { out.push(`<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`); i++; continue; }
    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const header = cells(rows[0]);
      const body = rows.slice(2);
      out.push('<table><thead><tr>' + header.map(c => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' +
        body.map(r => '<tr>' + cells(r).map(c => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') +
        '</tbody></table>');
      continue;
    }
    if (/^-\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^-\s+/.test(lines[i])) {
        let t = lines[i].replace(/^-\s+/, '');
        t = t.replace(/^\[ \]\s*/, '<span class="todo">☐</span> ').replace(/^\[x\]\s*/i, '<span class="done">☑</span> ');
        items.push(`<li>${t.startsWith('<span') ? t.slice(0, t.indexOf('>') + 1) + inline(t.slice(t.indexOf('>') + 1)) : inline(t)}</li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    const para = [];
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^(#|\||-\s)/.test(lines[i])) { para.push(lines[i]); i++; }
    out.push(`<p>${para.map(inline).join('<br>')}</p>`);
  }
  return out.join('\n');
}

function readMd(file) {
  return parseFrontmatter(fs.readFileSync(file, 'utf8'));
}

// ---------- 데이터 로드 ----------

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
      return {
        season,
        plan: fs.existsSync(planFile) ? readMd(planFile) : null,
        weeks: listDir(path.join(sdir, 'weeks'), f => f.endsWith('.md')).map(f => ({ file: f, ...readMd(path.join(sdir, 'weeks', f)) })),
        logs: listDir(path.join(sdir, 'logs'), f => f.endsWith('.md')).map(f => ({ file: f, ...readMd(path.join(sdir, 'logs', f)) })),
        feedback: listDir(path.join(sdir, 'feedback'), f => f.endsWith('.md')).map(f => ({ file: f, ...readMd(path.join(sdir, 'feedback', f)) })),
        records: listDir(path.join(sdir, 'yearbook', 'records'), f => f.endsWith('.md')).map(f => ({ file: f, ...readMd(path.join(sdir, 'yearbook', 'records', f)) })),
        photos: listDir(path.join(sdir, 'yearbook', 'photos')),
        dir: sdir,
      };
    }).reverse(); // 최신 시즌 먼저
    return { slug, profile, seasons };
  });
}

// ---------- HTML 템플릿 ----------

const CSS = `
:root{--navy:#0e3a5c;--blue:#1e7fc2;--sky:#e8f3fb;--ink:#1c2b36;--muted:#5a7184;--card:#fff;--line:#d7e5ef;--gold:#f5c542}
*{box-sizing:border-box}body{margin:0;font-family:'Apple SD Gothic Neo','Noto Sans KR',sans-serif;background:var(--sky);color:var(--ink);line-height:1.65}
header{background:var(--navy);color:#fff;padding:14px 20px;display:flex;gap:14px;align-items:baseline;flex-wrap:wrap}
header a{color:#fff;text-decoration:none;font-weight:700}header .sub{color:#9fc3de;font-size:.85rem}
main{max-width:960px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:1.5rem}h2{font-size:1.2rem;border-bottom:2px solid var(--line);padding-bottom:6px;margin-top:2em}
h3{font-size:1.05rem;color:var(--navy)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px 20px;margin:14px 0}
.card a{color:var(--blue);text-decoration:none}.card a:hover{text-decoration:underline}
table{border-collapse:collapse;width:100%;margin:10px 0;font-size:.92rem}
th,td{border:1px solid var(--line);padding:6px 10px;text-align:left}th{background:var(--sky)}
.badge{display:inline-block;background:var(--blue);color:#fff;border-radius:99px;padding:2px 12px;font-size:.78rem;margin-left:6px}
.badge.gold{background:var(--gold);color:var(--navy)}
.stat-row{display:flex;gap:12px;flex-wrap:wrap;margin:14px 0}
.stat{flex:1;min-width:130px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;text-align:center}
.stat b{display:block;font-size:1.5rem;color:var(--navy)}.stat span{font-size:.8rem;color:var(--muted)}
.phase-list{list-style:none;padding:0}.phase-list li{padding:8px 12px;border-left:4px solid var(--line);margin:6px 0;background:var(--card);border-radius:0 8px 8px 0}
.phase-list li.now{border-left-color:var(--gold);font-weight:700}
ul{padding-left:1.3em}.todo,.done{margin-right:2px}
.crumb{font-size:.85rem;color:var(--muted);margin-bottom:8px}.crumb a{color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
.yb-stage{position:relative;background:#000;border-radius:12px;overflow:hidden;aspect-ratio:8/5}
.yb-stage img{width:100%;height:100%;object-fit:contain}
.yb-caption{background:var(--navy);color:#fff;padding:14px 18px;border-radius:0 0 12px 12px;margin-top:-12px}
.yb-controls{display:flex;gap:10px;margin:14px 0;align-items:center}
.yb-controls button{background:var(--blue);color:#fff;border:0;border-radius:8px;padding:8px 18px;font-size:1rem;cursor:pointer}
.yb-controls button:hover{background:var(--navy)}
.muted{color:var(--muted);font-size:.88rem}
footer{text-align:center;color:var(--muted);font-size:.8rem;padding:24px}
`;

function page({ title, crumb, body, depth }) {
  const home = '../'.repeat(depth) || './';
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · tutor.training</title><style>${CSS}</style></head><body>
<header><a href="${home}index.html">🏊 tutor.training</a><span class="sub">스스로 계획하고 기록하는 수영 선수</span></header>
<main>${crumb ? `<div class="crumb">${crumb}</div>` : ''}${body}</main>
<footer>선수 · 부모 · 코치가 함께 만드는 성장 기록</footer></body></html>`;
}

function write(rel, html) {
  const file = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

// ---------- 페이지 생성 ----------

function seasonLabel(a, s) {
  return a.profile.meta.country === 'USA' ? `${s.season} 시즌 (USA)` : `${s.season} 시즌 (KOR)`;
}

function currentPhaseName(plan) {
  if (!plan) return null;
  const m = plan.body.match(/^###\s+(.+?)\s*[—-]\s*\*\*진행 중\*\*/m) || plan.body.match(/^###\s+(.+진행 중.*)$/m);
  return m ? m[1].replace(/\*\*/g, '').trim() : null;
}

function buildIndex(athletes) {
  const cards = athletes.map(a => {
    const s = a.seasons[0];
    const phase = s ? currentPhaseName(s.plan) : null;
    return `<div class="card">
      <h3><a href="athletes/${a.slug}/index.html">${esc(a.profile.meta.name)}</a>
        <span class="badge">${a.profile.meta.country}</span></h3>
      <p class="muted">${s ? seasonLabel(a, s) : '시즌 없음'}${phase ? ` · ${esc(phase)}` : ''}<br>
      ${s && s.plan ? '🎯 ' + esc(s.plan.meta.goal || '') : ''}</p>
      <p class="muted">주간 계획 ${s ? s.weeks.length : 0} · 일지 ${s ? s.logs.length : 0} · 피드백 ${s ? s.feedback.length : 0}</p>
    </div>`;
  }).join('');
  write('index.html', page({
    title: '선수 목록', depth: 0,
    body: `<h1>선수</h1><div class="grid">${cards}</div>`,
  }));
}

function buildAthlete(a) {
  const depth = 2; // dist/athletes/<slug>/index.html
  const sections = a.seasons.map((s, idx) => {
    const phase = currentPhaseName(s.plan);
    const goal = s.plan ? s.plan.meta.goal : '';
    const links = (items, sub, label) => items.length
      ? `<h3>${label}</h3><ul>` + items.slice().reverse().map(it => {
          const name = it.file.replace(/\.md$/, '');
          const extra = it.meta.focus || it.meta.coach_grade || it.meta.session || '';
          return `<li><a href="seasons/${s.season}/${sub}/${name}.html">${name}</a>${extra ? ` — <span class="muted">${esc(extra)}</span>` : ''}</li>`;
        }).join('') + '</ul>'
      : '';
    const done = s.logs.filter(l => l.meta.completed === 'true').length;
    return `<h2>${seasonLabel(a, s)}${idx === 0 ? '<span class="badge gold">현재</span>' : ''}</h2>
      ${goal ? `<p>🎯 <strong>${esc(goal)}</strong>${phase ? ` <span class="badge">${esc(phase)}</span>` : ''}</p>` : ''}
      <div class="stat-row">
        <div class="stat"><b>${s.weeks.length}</b><span>주간 계획</span></div>
        <div class="stat"><b>${s.logs.length}</b><span>훈련 일지</span></div>
        <div class="stat"><b>${s.logs.length ? Math.round(done / s.logs.length * 100) + '%' : '–'}</b><span>계획 완주율</span></div>
        <div class="stat"><b>${s.records.length}</b><span>yearbook 기록</span></div>
      </div>
      <div class="card">
        ${s.plan ? `<h3><a href="seasons/${s.season}/season-plan.html">연간 계획 (수영 + Dryland)</a></h3>` : ''}
        ${links(s.weeks, 'weeks', '주간 훈련 계획')}
        ${links(s.logs, 'logs', '훈련 일지')}
        ${links(s.feedback, 'feedback', '코치 피드백')}
        <h3><a href="seasons/${s.season}/yearbook.html">📖 Yearbook — 한 해의 성장 앨범</a></h3>
      </div>`;
  }).join('');

  const pbTable = mdToHtml(a.profile.body);
  write(`athletes/${a.slug}/index.html`, page({
    title: a.profile.meta.name, depth,
    crumb: `<a href="../../index.html">선수 목록</a> / ${esc(a.profile.meta.name)}`,
    body: `<h1>${esc(a.profile.meta.name)} <span class="badge">${a.profile.meta.country}</span></h1>
      <p class="muted">${a.profile.meta.birth_year}년생 · 등록 ${a.profile.meta.registered}</p>
      ${pbTable}${sections}`,
  }));

  for (const s of a.seasons) {
    const base = `athletes/${a.slug}/seasons/${s.season}`;
    const crumbBase = (d) => `<a href="${'../'.repeat(d)}index.html">선수 목록</a> / <a href="${'../'.repeat(d - 2)}index.html">${esc(a.profile.meta.name)}</a>`;
    if (s.plan) {
      write(`${base}/season-plan.html`, page({
        title: `${a.profile.meta.name} 연간 계획`, depth: 4,
        crumb: crumbBase(4) + ' / 연간 계획',
        body: `<h1>연간 계획 — ${seasonLabel(a, s)}</h1>${mdToHtml(s.plan.body)}`,
      }));
    }
    const renderDocs = (items, sub, titlePrefix) => {
      for (const it of items) {
        const name = it.file.replace(/\.md$/, '');
        const metaLine = Object.entries(it.meta).map(([k, v]) => `<strong>${esc(k)}</strong> ${esc(v)}`).join(' · ');
        write(`${base}/${sub}/${name}.html`, page({
          title: `${titlePrefix} ${name}`, depth: 5,
          crumb: crumbBase(5) + ` / ${titlePrefix}`,
          body: `<h1>${titlePrefix} — ${name}</h1><p class="muted">${metaLine}</p>${mdToHtml(it.body)}`,
        }));
      }
    };
    renderDocs(s.weeks, 'weeks', '주간 계획');
    renderDocs(s.logs, 'logs', '훈련 일지');
    renderDocs(s.feedback, 'feedback', '코치 피드백');
    buildYearbook(a, s, base);
  }
}

function buildYearbook(a, s, base) {
  // 사진 복사
  for (const ph of s.photos) {
    const src = path.join(s.dir, 'yearbook', 'photos', ph);
    const dst = path.join(DIST, base, 'photos', ph);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  const slides = s.records.map(r => ({
    title: r.meta.title || r.file,
    date: r.meta.date || '',
    photo: r.meta.photo && s.photos.includes(r.meta.photo) ? `photos/${r.meta.photo}` : null,
    html: mdToHtml(r.body),
  }));
  const slidesJson = JSON.stringify(slides);
  const body = `<h1>📖 Yearbook — ${esc(a.profile.meta.name)} · ${seasonLabel(a, s)}</h1>
  <p class="muted">한 해의 대회 기록과 순간들. ▶ 재생을 누르면 앨범이 자동으로 넘어갑니다.
  사진은 <code>yearbook/photos/</code>에, 기록은 <code>yearbook/records/*.md</code>에 추가하면 됩니다.</p>
  ${slides.length === 0 ? '<div class="card">아직 기록이 없습니다. 첫 대회의 순간을 남겨보세요!</div>' : `
  <div class="yb-controls">
    <button id="prev">◀</button><button id="play">▶ 재생</button><button id="next">▶</button>
    <span class="muted" id="pos"></span>
  </div>
  <div class="yb-stage"><img id="yb-img" alt=""></div>
  <div class="yb-caption"><h3 id="yb-title" style="margin:0;color:#fff"></h3><div id="yb-body"></div></div>
  <script>
  const slides=${slidesJson};let i=0,timer=null;
  const img=document.getElementById('yb-img');
  function show(n){i=(n+slides.length)%slides.length;const s=slides[i];
    img.style.display=s.photo?'':'none';if(s.photo)img.src=s.photo;
    document.getElementById('yb-title').textContent=(s.date?s.date+' — ':'')+s.title;
    document.getElementById('yb-body').innerHTML=s.html;
    document.getElementById('pos').textContent=(i+1)+' / '+slides.length;}
  document.getElementById('prev').onclick=()=>show(i-1);
  document.getElementById('next').onclick=()=>show(i+1);
  document.getElementById('play').onclick=function(){
    if(timer){clearInterval(timer);timer=null;this.textContent='▶ 재생';}
    else{timer=setInterval(()=>show(i+1),5000);this.textContent='⏸ 정지';show(i+1);}};
  show(0);
  </script>`}`;
  write(`${base}/yearbook.html`, page({
    title: `Yearbook ${s.season}`, depth: 4,
    crumb: `<a href="../../../../index.html">선수 목록</a> / <a href="../../index.html">${esc(a.profile.meta.name)}</a> / Yearbook`,
    body,
  }));
}

// ---------- 실행 ----------

fs.rmSync(DIST, { recursive: true, force: true });
const athletes = loadAthletes();
buildIndex(athletes);
athletes.forEach(buildAthlete);
console.log(`✅ ${athletes.length}명 선수, dist/ 생성 완료`);

#!/usr/bin/env node
// Headless smoke test for the chart runtime.
//
// No browser is available in CI, so this drives chart-runtime.js against a minimal
// DOM/SVG stub: every chart spec in every built page is drawn at three widths, and
// the test fails if a chart throws, emits no marks, or puts geometry off-canvas.
// It cannot see visual polish — it catches blank and broken.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const { CHART_JS } = require('../lib/chart-runtime');
const DIST = path.join(__dirname, '..', '..', 'docs');

const TOKENS = {
  '--series-1': '#2a78d6', '--series-2': '#eb6834', '--series-3': '#1baf7a',
  '--series-4': '#eda100', '--series-5': '#e87ba4', '--series-6': '#008300',
  '--deemph': '#c3ccd5', '--axis': '#c3ccd5', '--grid': '#e4eaf0',
  '--text-primary': '#0b1620', '--text-muted': '#6f7f8d', '--surface-1': '#ffffff',
  '--surface-2': '#f4f7fa', '--border': 'rgba(11,22,32,.10)',
  '--seq-100': '#cde2fb', '--seq-250': '#86b6ef', '--seq-350': '#5598e7',
  '--seq-450': '#2a78d6', '--seq-600': '#184f95',
};

function makeNode(name, ns) {
  const node = {
    nodeName: name, namespaceURI: ns, attributes: {}, children: [], style: {},
    parentNode: null, firstChild: null, textContent: '',
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; },
    removeAttribute(k) { delete this.attributes[k]; },
    appendChild(c) { c.parentNode = this; this.children.push(c); this.firstChild = this.children[0]; return c; },
    removeChild(c) {
      this.children = this.children.filter(x => x !== c);
      this.firstChild = this.children[0] || null;
      return c;
    },
    addEventListener() {}, removeEventListener() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: this._w || 0, height: 0 }; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    get offsetWidth() { return 160; },
  };
  return node;
}

function walk(node, out = []) {
  out.push(node);
  for (const c of node.children) walk(c, out);
  return out;
}

function run(specs, width) {
  const problems = [];
  for (const { file, spec } of specs) {
    const svg = makeNode('svg', 'http://www.w3.org/2000/svg');
    const host = makeNode('div', null);
    host._w = width;
    host.appendChild(svg);
    svg.classList = { contains: () => true };

    const figure = makeNode('figure', null);
    figure.setAttribute('data-chart', JSON.stringify(spec));
    figure.querySelector = (sel) => (sel === 'svg.viz' ? svg : null);

    const doc = {
      documentElement: { getAttribute: () => null, setAttribute() {} },
      createElementNS: (ns, n) => makeNode(n, ns),
      createElement: (n) => makeNode(n, null),
      createTextNode: (t) => ({ nodeName: '#text', textContent: t, children: [] }),
      body: makeNode('body', null),
      addEventListener() {},
      querySelector: () => null,
      querySelectorAll: (sel) => {
        if (sel === 'figure.chart[data-chart]') return [figure];
        return [];
      },
    };
    const sandbox = {
      document: doc,
      window: {
        addEventListener() {},
        innerWidth: width,
        matchMedia: () => ({ matches: false, addEventListener() {} }),
        getComputedStyle: () => ({ getPropertyValue: (k) => TOKENS[k] || '#000000' }),
      },
      getComputedStyle: () => ({ getPropertyValue: (k) => TOKENS[k] || '#000000' }),
      setTimeout, clearTimeout, Math, JSON, String, Number, isFinite, Array, Object,
    };
    sandbox.window.document = doc;
    sandbox.self = sandbox.window;

    try {
      vm.createContext(sandbox);
      vm.runInContext(CHART_JS, sandbox, { timeout: 5000 });
    } catch (e) {
      problems.push(`${file} [${spec.type}] threw: ${e.message}`);
      continue;
    }

    const nodes = walk(svg);
    const marks = nodes.filter(n => ['rect', 'path', 'circle', 'line'].includes(n.nodeName));
    const dataMarks = marks.filter(n => (n.getAttribute('class') || '').includes('mark') || n.nodeName === 'circle');
    if (spec.type !== 'spark' && marks.length === 0) {
      problems.push(`${file} [${spec.type}] drew nothing`);
      continue;
    }
    if (spec.type !== 'spark' && spec.type !== 'heat' && dataMarks.length === 0) {
      problems.push(`${file} [${spec.type}] drew grid/axis but no data marks`);
    }

    const H = Number(svg.getAttribute('height'));
    const W = Number(svg.getAttribute('width'));
    if (!(H > 0) || !(W > 0)) problems.push(`${file} [${spec.type}] has no size (${W}x${H})`);

    // Geometry sanity: nothing negative-sized, nothing past the right edge.
    for (const n of nodes) {
      for (const attr of ['width', 'height', 'r']) {
        const v = n.getAttribute(attr);
        if (v != null && Number(v) < 0) problems.push(`${file} [${spec.type}] <${n.nodeName} ${attr}=${v}> is negative`);
      }
      const x = Number(n.getAttribute('x'));
      const w = Number(n.getAttribute('width'));
      if (isFinite(x) && isFinite(w) && x + w > W + 1) {
        problems.push(`${file} [${spec.type}] <${n.nodeName}> overflows right edge by ${(x + w - W).toFixed(1)}px`);
      }
      const cy = Number(n.getAttribute('cy'));
      if (isFinite(cy) && (cy < -1 || cy > H + 1)) {
        problems.push(`${file} [${spec.type}] marker cy=${cy} outside 0..${H}`);
      }
      if (n.nodeName === 'text' && n.textContent === 'NaN') {
        problems.push(`${file} [${spec.type}] rendered a NaN label`);
      }
      const d = n.getAttribute('d');
      if (d && /NaN|undefined/.test(d)) problems.push(`${file} [${spec.type}] path has NaN/undefined: ${d.slice(0, 60)}`);
    }
    // Labels must not be empty strings where a value was expected.
    const dlabels = nodes.filter(n => n.nodeName === 'text' && (n.getAttribute('class') || '').includes('dlabel'));
    for (const l of dlabels) {
      if (!String(l.textContent).trim()) problems.push(`${file} [${spec.type}] has an empty direct label`);
    }

    // Text must stay inside the canvas at its own anchor (approx 6.6px/char).
    for (const n of nodes) {
      if (n.nodeName !== 'text') continue;
      const t = String(n.textContent || '');
      if (!t) continue;
      const x = Number(n.getAttribute('x'));
      const y = Number(n.getAttribute('y'));
      if (!isFinite(x) || !isFinite(y)) { problems.push(`${file} [${spec.type}] text "${t}" has no position`); continue; }
      const est = t.length * 6.6;
      const anchor = n.getAttribute('text-anchor') || 'start';
      const left = anchor === 'end' ? x - est : anchor === 'middle' ? x - est / 2 : x;
      const right = left + est;
      // 2px slack for the estimate; y-axis ticks legitimately sit in the left gutter.
      if (left < -2) problems.push(`${file} [${spec.type}] text "${t}" starts ${(-left).toFixed(0)}px left of canvas`);
      if (right > W + 2) problems.push(`${file} [${spec.type}] text "${t}" runs ${(right - W).toFixed(0)}px past right edge`);
      if (y < 0 || y > H) problems.push(`${file} [${spec.type}] text "${t}" at y=${y} outside 0..${H}`);
    }

    // In-fill percentage labels must fit their segment (the clipped-label anti-pattern).
    if (spec.type === 'stack') {
      const segs = nodes.filter(n => n.nodeName === 'rect' && (n.getAttribute('class') || '').includes('mark'));
      const inFill = nodes.filter(n => n.nodeName === 'text' && /^\d+%$/.test(String(n.textContent)));
      for (const l of inFill) {
        const cx = Number(l.getAttribute('x'));
        const seg = segs.find(s => {
          const sx = Number(s.getAttribute('x')), sw = Number(s.getAttribute('width'));
          return cx >= sx && cx <= sx + sw;
        });
        if (!seg) { problems.push(`${file} [stack] label "${l.textContent}" sits on no segment`); continue; }
        const sw = Number(seg.getAttribute('width'));
        if (String(l.textContent).length * 7 + 10 > sw) {
          problems.push(`${file} [stack] label "${l.textContent}" needs ${(String(l.textContent).length * 7 + 10).toFixed(0)}px in a ${sw.toFixed(0)}px segment`);
        }
      }
    }
  }
  return problems;
}

// ---------- collect specs from the built HTML ----------

function walkFiles(dir, acc = []) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walkFiles(p, acc);
    else if (f.endsWith('.html')) acc.push(p);
  }
  return acc;
}

function decode(s) {
  return s.replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
}

if (!fs.existsSync(DIST)) {
  console.error('docs/ not built — run `node web/build.js` first');
  process.exit(1);
}

const specs = [];
for (const file of walkFiles(DIST)) {
  const html = fs.readFileSync(file, 'utf8');
  const re = /data-chart='([^']*)'/g;
  let m;
  while ((m = re.exec(html))) {
    let spec;
    try { spec = JSON.parse(decode(m[1])); }
    catch (e) { specs.push({ file: path.relative(DIST, file), spec: { type: 'INVALID' }, bad: e.message }); continue; }
    specs.push({ file: path.relative(DIST, file), spec });
  }
}

const invalid = specs.filter(s => s.bad);
let fails = invalid.map(s => `${s.file}: data-chart is not valid JSON (${s.bad})`);

const WIDTHS = [320, 640, 1040];
for (const w of WIDTHS) {
  const problems = run(specs.filter(s => !s.bad), w);
  fails = fails.concat(problems.map(p => `@${w}px  ${p}`));
}

const byType = specs.reduce((a, s) => { a[s.spec.type] = (a[s.spec.type] || 0) + 1; return a; }, {});
console.log(`checked ${specs.length} chart specs at ${WIDTHS.join('/')}px — ${JSON.stringify(byType)}`);

if (fails.length) {
  console.error(`\n❌ ${fails.length} problem(s):`);
  for (const f of fails.slice(0, 40)) console.error('  ' + f);
  process.exit(1);
}
console.log('✅ every chart draws marks, sized, on-canvas, no NaN');

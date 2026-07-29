// Minimal markdown: frontmatter, headings, tables, lists, paragraphs.
// No dependencies on purpose — the data files are ours, the subset is small.
const fs = require('fs');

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
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}

function splitRow(r) {
  return r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
}

function mdToHtml(md) {
  const lines = String(md || '').split('\n');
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
      const header = splitRow(rows[0]);
      const body = rows.slice(2);
      out.push('<div class="table-wrap"><table><thead><tr>' +
        header.map(c => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' +
        body.map(r => '<tr>' + splitRow(r).map(c => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }
    if (/^-\s+/.test(line)) {
      const items = [];
      while (i < lines.length && (/^-\s+/.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))) {
        if (/^\s{2,}\S/.test(lines[i]) && items.length) {          // continuation line
          items[items.length - 1] += ' ' + inline(lines[i].trim());
          i++;
          continue;
        }
        let t = lines[i].replace(/^-\s+/, '');
        const box = t.match(/^\[( |x|X)\]\s*/);
        if (box) {
          const mark = box[1] === ' ' ? '<span class="todo">☐</span> ' : '<span class="done">☑</span> ';
          items.push(mark + inline(t.slice(box[0].length)));
        } else {
          items.push(inline(t));
        }
        i++;
      }
      out.push(`<ul>${items.map(t => `<li>${t}</li>`).join('')}</ul>`);
      continue;
    }
    const para = [];
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^(#|\||-\s)/.test(lines[i])) { para.push(lines[i]); i++; }
    out.push(`<p>${para.map(inline).join('<br>')}</p>`);
  }
  return out.join('\n');
}

// Every markdown table in a document, as { header:[], rows:[[]] }.
function extractTables(md) {
  const lines = String(md || '').split('\n');
  const tables = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\|/.test(lines[i])) continue;
    const rows = [];
    while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
    if (rows.length < 2) continue;
    tables.push({ header: splitRow(rows[0]), rows: rows.slice(2).map(splitRow) });
  }
  return tables;
}

// Bullet items directly under a "## Heading" (heading matched case-insensitively).
function bulletsUnder(md, headingRe) {
  const lines = String(md || '').split('\n');
  const items = [];
  let on = false;
  for (const line of lines) {
    const h = line.match(/^#{2,3}\s+(.*)$/);
    if (h) { on = headingRe.test(h[1]); continue; }
    if (!on) continue;
    if (/^-\s+/.test(line)) items.push(line.replace(/^-\s+/, '').replace(/^\[( |x|X)\]\s*/, '').trim());
    else if (/^\s{2,}\S/.test(line) && items.length) items[items.length - 1] += ' ' + line.trim();
  }
  return items;
}

function readMd(file) {
  return parseFrontmatter(fs.readFileSync(file, 'utf8'));
}

module.exports = { parseFrontmatter, esc, inline, mdToHtml, extractTables, bulletsUnder, readMd };

// Turns the model's Markdown into page elements. Everything from the model goes in as text, never as HTML,
// so nothing a web page slips into an answer can run. Images are not loaded.
'use strict';

function element(tag, ...children) {
  const node = document.createElement(tag);
  node.append(...children);
  return node;
}

function link(label, url) {
  if (!/^https?:\/\//i.test(url)) return document.createTextNode(`${label} (${url})`);
  const a = element('a', label);
  a.href = url;
  a.title = url; // hover shows where it really goes
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

// Bold, italics, `code`, links and bare addresses inside one line or paragraph.
function inline(text) {
  const pattern = /(`+)([\s\S]*?)\1|\*\*(?=\S)([\s\S]*?\S)\*\*|(?<![\w*])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![\w*])|(!?)\[([^\]\n]*)\]\(([^()\s]+)\)|(https?:\/\/[^\s<>()`]*[^\s<>()`.,;:!?'"*\]])/g;
  const nodes = [];
  let last = 0;
  const plain = (chunk) => {
    chunk.split('\n').forEach((part, i) => {
      if (i) nodes.push(document.createElement('br'));
      if (part) nodes.push(document.createTextNode(part));
    });
  };
  for (const m of text.matchAll(pattern)) {
    plain(text.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1]) nodes.push(element('code', m[2]));
    else if (m[3] !== undefined) nodes.push(element('strong', ...inline(m[3])));
    else if (m[4] !== undefined) nodes.push(element('em', ...inline(m[4])));
    else if (m[7] !== undefined) nodes.push(m[5] ? document.createTextNode(`[image: ${m[6]}] ${m[7]}`) : link(m[6] || m[7], m[7]));
    else nodes.push(link(m[8], m[8]));
  }
  plain(text.slice(last));
  return nodes;
}

const FENCE = /^\s*```/;
const HEADING = /^\s*(#{1,6})\s+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const QUOTE = /^\s*>\s?/;
const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const isDivider = (line = '') => line.includes('-') && line.includes('|') && /^[\s|:-]+$/.test(line);
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

function startsBlock(line, next) {
  return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || ITEM.test(line) || (line.includes('|') && isDivider(next));
}

function renderMarkdown(source) {
  const out = document.createDocumentFragment();
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
    } else if (FENCE.test(line)) {
      const code = [];
      for (i++; i < lines.length && !FENCE.test(lines[i]); i++) code.push(lines[i]);
      i++;
      out.append(element('pre', element('code', code.join('\n'))));
    } else if (HEADING.test(line)) {
      const [, marks, title] = HEADING.exec(line);
      out.append(element(`h${Math.min(marks.length + 2, 6)}`, ...inline(title)));
      i++;
    } else if (RULE.test(line)) {
      out.append(element('hr'));
      i++;
    } else if (line.includes('|') && isDivider(lines[i + 1])) {
      const table = element('table', element('tr', ...cells(line).map((c) => element('th', ...inline(c)))));
      for (i += 2; i < lines.length && lines[i].includes('|'); i++) {
        table.append(element('tr', ...cells(lines[i]).map((c) => element('td', ...inline(c)))));
      }
      const scroller = element('div', table);
      scroller.className = 'table';
      out.append(scroller);
    } else if (QUOTE.test(line)) {
      const quoted = [];
      while (i < lines.length && QUOTE.test(lines[i])) quoted.push(lines[i++].replace(QUOTE, ''));
      out.append(element('blockquote', renderMarkdown(quoted.join('\n'))));
    } else if (ITEM.test(line)) {
      const open = []; // lists we are inside, outermost first
      while (i < lines.length) {
        const item = ITEM.exec(lines[i]);
        if (item) {
          const indent = item[1].length;
          const tag = /\d/.test(item[2]) ? 'ol' : 'ul';
          while (open.length && (indent < open.at(-1).indent || (indent === open.at(-1).indent && tag !== open.at(-1).tag))) open.pop();
          if (!open.length || indent > open.at(-1).indent) {
            const list = element(tag);
            if (tag === 'ol') list.start = parseInt(item[2], 10);
            if (open.length) open.at(-1).list.lastElementChild.append(list);
            else out.append(list);
            open.push({ indent, tag, list });
          }
          open.at(-1).list.append(element('li', ...inline(item[3])));
        } else if (/^\s+\S/.test(lines[i]) && !FENCE.test(lines[i])) {
          open.at(-1).list.lastElementChild.append(element('br'), ...inline(lines[i].trim()));
        } else if (!(lines[i].trim() === '' && ITEM.test(lines[i + 1] || ''))) {
          break;
        }
        i++;
      }
    } else {
      const paragraph = [line];
      for (i++; i < lines.length && lines[i].trim() && !startsBlock(lines[i], lines[i + 1]); i++) paragraph.push(lines[i]);
      out.append(element('p', ...inline(paragraph.join('\n'))));
    }
  }
  return out;
}

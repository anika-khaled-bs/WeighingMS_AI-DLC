/**
 * Render a Markdown evidence file to PNG.
 *
 * The Workbook asks for several evidence artifacts as screenshots. A screenshot
 * of a terminal is unreadable at review size and cannot be diffed, so the
 * analysis is written as Markdown — the reviewable source of truth — and this
 * renders the image the Workbook asks for from it. One source, two formats.
 *
 * Usage: node scripts/render-evidence.mjs <input.md> <output.png>
 */
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const [, , input, output] = process.argv;
if (input === undefined || output === undefined) {
  console.error('usage: render-evidence.mjs <input.md> <output.png>');
  process.exit(1);
}

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Inline: code, bold, italic, links. Applied after escaping. */
const inline = (s) =>
  escapeHtml(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a>$1</a>')
    .replace(/&lt;br&gt;/g, '<br>');

function toHtml(md) {
  const out = [];
  const lines = md.split('\n');
  let table = null;
  // Fenced code and blockquotes: without these, ``` leaks into the page as a
  // stray backtick pair and every quoted line renders with a literal '>'.
  let fence = null;
  let quote = [];
  // Markdown wraps paragraphs across source lines; joining them is what makes
  // the rendered text read as prose rather than as a column of fragments.
  let para = [];

  const flushPara = () => {
    if (para.length === 0) return;
    out.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };

  const flushTable = () => {
    if (table === null) return;
    const [head, ...body] = table;
    out.push('<table><thead><tr>');
    for (const cell of head) out.push(`<th>${inline(cell)}</th>`);
    out.push('</tr></thead><tbody>');
    for (const row of body) {
      out.push('<tr>');
      for (const cell of row) out.push(`<td>${inline(cell)}</td>`);
      out.push('</tr>');
    }
    out.push('</tbody></table>');
    table = null;
  };

  const flushQuote = () => {
    if (quote.length === 0) return;
    out.push(`<blockquote>${quote.map((q) => inline(q)).join(' ')}</blockquote>`);
    quote = [];
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      if (fence === null) {
        flushPara();
        flushQuote();
        flushTable();
        fence = [];
      } else {
        out.push(`<pre>${escapeHtml(fence.join('\n'))}</pre>`);
        fence = null;
      }
      continue;
    }
    if (fence !== null) {
      fence.push(line);
      continue;
    }

    const quoted = /^>\s?(.*)$/.exec(line);
    if (quoted !== null) {
      flushPara();
      flushTable();
      quote.push(quoted[1]);
      continue;
    }
    flushQuote();

    const cells = /^\|(.+)\|\s*$/.exec(line);
    if (cells !== null) {
      const parts = cells[1].split('|').map((c) => c.trim());
      // The |---|---| separator row carries no content.
      if (parts.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      flushPara();
      table ??= [];
      table.push(parts);
      continue;
    }
    flushTable();

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading !== null) {
      flushPara();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    if (/^---+$/.test(line.trim())) {
      flushPara();
      out.push('<hr>');
      continue;
    }
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (bullet !== null) {
      flushPara();
      out.push(`<li>${inline(bullet[1])}</li>`);
      continue;
    }
    if (line.trim() === '') {
      flushPara();
      continue;
    }
    para.push(line.trim());
  }
  flushPara();
  flushQuote();
  flushTable();
  if (fence !== null) out.push(`<pre>${escapeHtml(fence.join('\n'))}</pre>`);
  return out.join('\n');
}

const md = await readFile(input, 'utf8');

// The station's own palette, so the evidence looks like the product it documents.
const html = `<!doctype html><meta charset="utf-8"><style>
  :root { color-scheme: dark; }
  body { background:#0d1117; color:#d7dde5; font:15px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;
         margin:0; padding:40px 48px; width:1000px; }
  h1 { font-size:30px; margin:0 0 6px; color:#fff; border-bottom:2px solid #2fbf6b; padding-bottom:10px; }
  h2 { font-size:21px; margin:30px 0 10px; color:#2fbf6b; }
  h3 { font-size:17px; margin:22px 0 8px; color:#fff; }
  p { margin:8px 0; }
  li { margin:4px 0 4px 20px; }
  hr { border:0; border-top:1px solid #222a35; margin:26px 0; }
  code { background:#161b22; color:#ffb454; padding:1px 5px; border-radius:3px;
         font:13px ui-monospace,SFMono-Regular,Menlo,monospace; }
  strong { color:#fff; }
  a { color:#58a6ff; text-decoration:none; }
  blockquote { margin:14px 0; padding:12px 16px; border-left:3px solid #ffb454;
               background:#1a1710; color:#e8d9bd; border-radius:0 5px 5px 0; }
  pre { background:#0b0f15; border:1px solid #222a35; border-radius:6px; padding:14px 16px;
        font:12.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace; color:#c9d4e2;
        overflow-x:auto; white-space:pre-wrap; word-break:break-word; margin:12px 0; }
  table { border-collapse:collapse; margin:12px 0; width:100%; }
  th,td { border:1px solid #222a35; padding:7px 11px; text-align:left; vertical-align:top; font-size:14px; }
  th { background:#161b22; color:#fff; font-weight:600; }
  tbody tr:nth-child(even) { background:#11161d; }
</style>${toHtml(md)}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'load' });
await page.screenshot({ path: output, fullPage: true });
await browser.close();
console.log(`wrote ${output}`);

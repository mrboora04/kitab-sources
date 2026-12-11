#!/usr/bin/env node
// Builds catalogs/nasa-ebooks.json: NASA History Series books (US government works, generally
// public domain) from NASA's own list. Only rows whose title links straight to a PDF on a
// nasa.gov host are kept; rows linking elsewhere (NTRS, video, other sites) are left out.
//   node tools/catalogs/nasa-ebooks.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { parseHTML } from 'linkedom';

const UA = 'Kitab-sources-catalog/1.0 (https://github.com/mrboora04/kitab-sources; builds a list of NASA history books)';
const PAGE = 'https://www.nasa.gov/history/history-publications-and-resources/nasa-history-series/';
const r = await fetch(PAGE, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(120000) });
if (!r.ok) throw new Error(`NASA answered ${r.status}`);
const { document } = parseHTML(await r.text());

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const books = [];
const seen = new Set();
for (const tr of document.querySelectorAll('table tbody tr')) {
  const cells = tr.querySelectorAll('td');
  if (cells.length < 4) continue;
  const link = cells[1].querySelector('a[href]');
  if (!link) continue;
  let url;
  try { url = new URL(link.getAttribute('href'), PAGE); } catch { continue; }
  if (url.protocol !== 'https:' || !(url.hostname === 'nasa.gov' || url.hostname.endsWith('.nasa.gov'))) continue;
  if (!/\.pdf$/i.test(url.pathname)) continue;
  const title = clean(link.textContent);
  const pub = clean(cells[0].textContent);
  const id = (pub || title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!title || seen.has(id + url.pathname)) continue;
  seen.add(id + url.pathname);
  const author = clean(cells[2].textContent);
  const year = parseInt(clean(cells[3].textContent), 10);
  const keywords = cells[4] ? clean(cells[4].textContent).split(/[,;]/).map(clean).filter(Boolean).slice(0, 8) : [];
  books.push({
    id, title, authors: author ? [author] : [], summary: pub ? `NASA History Series ${pub}` : 'NASA History Series',
    lang: 'en', language: 'English', topic: 'History', levelName: 'Public domain (US government work)',
    tags: keywords, added: year > 1900 ? Math.round(Date.UTC(year, 0, 1) / 1000) : 0, cover: '',
    formats: [{ format: 'PDF', url: url.href }],
  });
}
if (books.length < 50) throw new Error(`only ${books.length} NASA books found; the page may have changed`);
books.sort((a, b) => b.added - a.added);
mkdirSync('catalogs', { recursive: true });
writeFileSync('catalogs/nasa-ebooks.json', JSON.stringify({ schema: 1, name: 'NASA e-Books', site: 'https://www.nasa.gov/ebooks',
  license: 'US government works, generally public domain', updated: new Date().toISOString(),
  count: books.length, topics: { History: books.length }, books }) + '\n');
console.log(`nasa-ebooks: ${books.length} books`);

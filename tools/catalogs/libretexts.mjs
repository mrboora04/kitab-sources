#!/usr/bin/env node
// Builds catalogs/libretexts.json: LibreTexts' open textbooks (Creative Commons or public domain), each with its PDF.
// Books whose licence is not stated are left out. Kitab downloads the PDFs straight from LibreTexts.
//   node tools/catalogs/libretexts.mjs
import { writeFileSync, mkdirSync } from 'node:fs';

const UA = 'Kitab-sources-catalog/1.0 (https://github.com/mrboora04/kitab-sources; builds a list of open textbooks)';
const r = await fetch('https://commons.libretexts.org/api/v1/commons/catalog?limit=10000', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(180000) });
if (!r.ok) throw new Error(`LibreTexts answered ${r.status}`);
const data = await r.json();

// LibreTexts' libraries are its subjects
const TOPIC = { chem: 'Chemistry', bio: 'Biology', phys: 'Physics', math: 'Mathematics', stats: 'Statistics', eng: 'Engineering', med: 'Medicine',
  geo: 'Earth sciences', human: 'Humanities', socialsci: 'Social sciences', biz: 'Business', workforce: 'Trades', k12: 'School', espanol: 'Español' };
const LICENSE = { ccby: 'CC BY', ccbysa: 'CC BY-SA', ccbync: 'CC BY-NC', ccbyncsa: 'CC BY-NC-SA', ccbynd: 'CC BY-ND', ccbyncnd: 'CC BY-NC-ND', publicdomain: 'Public domain', gnu: 'GNU FDL', gnufdl: 'GNU FDL', mixed: 'Mixed open licences' };

const books = [];
const seen = new Set();
for (const b of data.books || []) {
  const pdf = b.links && b.links.pdf;
  if (!pdf || !/^https:\/\/downloads\.libretexts\.org\//.test(pdf) || !LICENSE[b.license] || seen.has(b.bookID)) continue;
  seen.add(b.bookID);
  books.push({
    id: b.bookID, title: String(b.title || '').trim(), authors: b.author ? [String(b.author)] : [],
    summary: String(b.summary || '').replace(/\s+/g, ' ').trim().slice(0, 300),
    lang: b.library === 'espanol' ? 'es' : 'en', language: b.library === 'espanol' ? 'Spanish' : 'English',
    topic: TOPIC[b.library] || 'Other', levelName: LICENSE[b.license], tags: [b.subject].filter(Boolean),
    added: Math.round(Date.parse(b.lastUpdated) / 1000) || 0,
    cover: /^https:\/\/[a-z0-9]+\.libretexts\.org\//.test(b.thumbnail || '') ? b.thumbnail : '',
    formats: [{ format: 'PDF', url: pdf }],
  });
}
books.sort((a, b) => b.added - a.added);
const counts = {};
for (const b of books) counts[b.topic] = (counts[b.topic] || 0) + 1;
mkdirSync('catalogs', { recursive: true });
writeFileSync('catalogs/libretexts.json', JSON.stringify({ schema: 1, name: 'LibreTexts', site: 'https://libretexts.org', license: 'Creative Commons and public domain',
  updated: new Date().toISOString(), count: books.length, topics: counts, books }) + '\n');
console.log(`libretexts: ${books.length} books; ${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(', ')}`);

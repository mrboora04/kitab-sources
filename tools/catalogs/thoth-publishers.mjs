#!/usr/bin/env node
// Builds catalogs/<publisher>.json for open-access publishers that list their books in Thoth, the open book-data
// service (every published book, Creative Commons). The publishers' own file servers can be behind bot checks that
// apps cannot pass, so each book is read from its copy on the Internet Archive (listed in Thoth too): a PDF to keep,
// and its pages to read online.
//   node tools/catalogs/thoth-publishers.mjs
import { writeFileSync, mkdirSync } from 'node:fs';

const PUBLISHERS = [
  { file: 'open-book-publishers', name: 'Open Book Publishers', site: 'https://www.openbookpublishers.com', thoth: '85fd969a-a16c-480b-b641-cb9adf979c3b' },
  { file: 'punctum-books', name: 'punctum books', site: 'https://punctumbooks.com', thoth: '9c41b13c-cecc-4f6a-a151-be4682915ef5' },
];
const UA = 'Kitab-sources-catalog/1.0 (https://github.com/mrboora04/kitab-sources; builds a list of open-access books)';

const LANG = { ENG: ['en', 'English'], FRE: ['fr', 'French'], GER: ['de', 'German'], ITA: ['it', 'Italian'], SPA: ['es', 'Spanish'], POR: ['pt', 'Portuguese'], LAT: ['la', 'Latin'], RUS: ['ru', 'Russian'] };
// the book's first BISAC subject, in a few broad shelves
const TOPIC = { HIS: 'History', LIT: 'Literature', LCO: 'Literature', FIC: 'Literature', POE: 'Literature', DRA: 'Literature', PHI: 'Philosophy',
  SOC: 'Society', POL: 'Society', LAW: 'Society', BUS: 'Society', PSY: 'Society', SCI: 'Science', MAT: 'Science', NAT: 'Science', TEC: 'Science',
  COM: 'Science', MED: 'Science', ART: 'Arts', MUS: 'Arts', PER: 'Arts', PHO: 'Arts', ARC: 'Arts', EDU: 'Education', LAN: 'Languages',
  FOR: 'Languages', REL: 'Religion', BIO: 'History', TRV: 'Society' };

async function build(pub) {
const r = await fetch('https://api.thoth.pub/graphql', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(120000),
  body: JSON.stringify({ query: `{ works(publishers:["${pub.thoth}"], workTypes:[MONOGRAPH, EDITED_BOOK, TEXTBOOK], limit:2000, order:{field:PUBLICATION_DATE, direction:DESC}) {
    workId fullTitle workStatus shortAbstract longAbstract license publicationDate
    contributions { fullName contributionType contributionOrdinal } languages { languageCode }
    subjects { subjectType subjectCode subjectOrdinal } publications { publicationType locations { fullTextUrl } } } }` }),
});
if (!r.ok) throw new Error(`Thoth answered ${r.status}`);
const data = await r.json();
if (data.errors) throw new Error('Thoth: ' + JSON.stringify(data.errors).slice(0, 300));

const books = [];
for (const w of data.data.works) {
  if (w.workStatus !== 'ACTIVE') continue;
  const ia = w.publications.filter((p) => p.publicationType === 'PDF').flatMap((p) => p.locations).map((l) => /^https:\/\/archive\.org\/download\/([^/]+)\/[^/]+\.pdf$/.exec(l.fullTextUrl || '')).find(Boolean);
  if (!ia) continue;
  const id = ia[1];
  const people = w.contributions.slice().sort((a, b) => a.contributionOrdinal - b.contributionOrdinal);
  const authors = people.filter((c) => c.contributionType === 'AUTHOR').map((c) => c.fullName);
  const editors = people.filter((c) => c.contributionType === 'EDITOR').map((c) => c.fullName);
  const lang = (w.languages[0] || {}).languageCode;
  const [code, language] = LANG[lang] || ['', ''];
  const bisac = w.subjects.filter((s) => s.subjectType === 'BISAC').sort((a, b) => a.subjectOrdinal - b.subjectOrdinal)[0];
  const keywords = w.subjects.filter((s) => s.subjectType === 'KEYWORD').sort((a, b) => a.subjectOrdinal - b.subjectOrdinal).map((s) => s.subjectCode).slice(0, 8);
  books.push({
    id: w.workId, title: w.fullTitle, authors: authors.length ? authors : editors.map((e) => e + ' (ed.)'),
    summary: String(w.shortAbstract || w.longAbstract || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 900),
    lang: code, language, topic: (bisac && TOPIC[bisac.subjectCode.slice(0, 3)]) || 'Other',
    added: Math.round(Date.parse(w.publicationDate) / 1000) || 0, tags: keywords,
    cover: `https://archive.org/services/img/${id}`,
    formats: [{ format: 'PDF', url: ia[0] }],
    read: `https://iiif.archive.org/iiif/3/${id}/manifest.json`,
  });
}

const counts = {};
for (const b of books) counts[b.topic] = (counts[b.topic] || 0) + 1;
mkdirSync('catalogs', { recursive: true });
writeFileSync(`catalogs/${pub.file}.json`, JSON.stringify({ schema: 1, name: pub.name, site: pub.site, license: 'Creative Commons (open access)',
  updated: new Date().toISOString(), count: books.length, topics: counts, books }) + '\n');
console.log(`${pub.file}: ${books.length} books; ${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(', ')}`);
}

// one publisher failing does not stop the others (yesterday's list stays)
let failed = 0;
for (const pub of PUBLISHERS) { try { await build(pub); } catch (e) { failed++; console.error(`${pub.file}: ${e.message}`); } }
if (failed) process.exitCode = 1;

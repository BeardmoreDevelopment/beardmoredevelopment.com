// Checks the built site before it is published. Fails if
//   - a private string appears anywhere in the output, in any of the usual disguises
//   - a link, image, redirect or #section points at something that was not built
//   - a source map was built
//
// The private strings are not kept in this repository, because it is public. They come from the
// BANNED_STRINGS environment variable (an Actions secret) or from an untracked file called
// .banned-strings beside package.json: one per line, words or a run of digits. Failures name the
// line number, never the string, because build logs are public too. Without a list the check fails,
// except where BANNED_LIST_OPTIONAL is "true": GitHub gives no secrets to pull requests from
// Dependabot or from forks, and nothing is published from those.
//
// This file is the same in matthewbeardmore.com and beardmoredevelopment.com. Change both.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const listFile = join(root, '.banned-strings');

const list = process.env.BANNED_STRINGS || (existsSync(listFile) ? readFileSync(listFile, 'utf8') : '');
const banned = list.split(/[\n|]/).map((line) => line.trim()).filter(Boolean);
if (!banned.length && process.env.BANNED_LIST_OPTIONAL === 'true') {
  console.warn('check-dist: no list of private strings, so only the links are checked.');
} else if (!banned.length) {
  console.error('check-dist: no list of private strings. Set BANNED_STRINGS or create .banned-strings (see README.md).');
  process.exit(1);
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isDigits = (term) => /^\d+$/.test(term);
// Three ways a word is recognised: on its own in any case, including beside a digit or an
// underscore; and joined to another word in a file or class name, before it (NameClient) or after
// it (MyName), where only the capital letters show where it starts and ends.
const patterns = banned.map((term) => {
  if (isDigits(term)) return [new RegExp([...term].join('[\\s().\\-\\u00a0]*'))];
  const [first, rest] = [term[0], escape(term.slice(1))];
  return [
    new RegExp(`(?<!\\p{L})${escape(term)}(?!\\p{L})`, 'iu'),
    new RegExp(`(?<!\\p{L})[${escape(first.toUpperCase() + first.toLowerCase())}]${rest}(?!\\p{Ll})`, 'u'),
    new RegExp(`(?<!\\p{Lu})${escape(first.toUpperCase())}${rest}(?!\\p{Ll})`, 'u'),
  ];
});

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '' };
const decode = (text) =>
  text
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
      hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (NAMED[name.toLowerCase()] ?? all),
    )
    .normalize('NFKC')
    .replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '');
const INLINE = /<\/?(?:a|abbr|b|code|em|i|mark|small|span|strong|sub|sup|wbr)\b[^>]*>/gi;

const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
const failures = [];
const pages = new Map();

/** Look for the private strings in some views of a file: as written, and as a reader would see it. */
function scan(name, views, digitViews) {
  banned.forEach((term, i) => {
    const hit = (isDigits(term) ? digitViews : views).some((view) => patterns[i].some((pattern) => pattern.test(view)));
    if (hit) failures.push(`${name}: contains private string ${i + 1}`);
  });
}

/** The words, details and links of a PDF, with its lines joined in each way a word could be split. */
async function readPdf(file) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(file)), verbosity: 0 }).promise;
  const parts = [JSON.stringify((await pdf.getMetadata()).info)];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    parts.push(...(await page.getTextContent()).items.map((item) => item.str ?? ''));
    parts.push(...(await page.getAnnotations()).map((note) => note.url ?? ''));
  }
  // The dates in the details are full of digits that mean nothing.
  const clean = parts.map((part) => part.replace(/D:\d{14}/g, ''));
  return [clean.join(''), clean.join(' ')].map(decode);
}

for (const file of files) {
  const name = relative(dist, file);
  scan(`file name ${files.indexOf(file) + 1}`, [name], [name.replace(/^_astro\/.*/, '')]);
  if (file.endsWith('.map')) failures.push(`${name}: source map in the output`);
  if (file.endsWith('.pdf')) {
    // The text in a PDF is compressed, so it has to be extracted to be searched.
    try {
      const text = await readPdf(file);
      scan(name, text, text);
    } catch (error) {
      failures.push(`${name}: could not be read (${error.message}). PDFs need the pdfjs-dist package`);
    }
    continue;
  }
  if (/\.(?:woff2?|png|jpe?g|webp|avif|ico)$/i.test(file)) continue;
  const raw = decode(readFileSync(file, 'utf8'));
  const html = file.endsWith('.html');
  const text = html ? raw.replace(INLINE, '').replace(/<[^>]*>/g, ' ') : raw;
  // In a page, digits are looked for in what a reader sees, as hashes are full of them.
  const seen = raw.replace(/sha(?:256|384|512)-[\w+/=]+/g, '').replace(/\/_astro\/[^"]*/g, '');
  const attributes = [...seen.matchAll(/(?:href|content|title|alt|aria-label|data-copy)="([^"]*)"/g)].map((m) => m[1]);
  // Elsewhere only the unbroken number counts, as spaced-out digits are everywhere in code.
  const unbroken = seen.replace(/(?<=\d)[\s().\-\u00a0]+(?=\d)/g, '|');
  scan(name, [raw, text], html ? [text, ...attributes] : [unbroken]);
  if (html) pages.set(file, raw);
}

// ---------- links
const idsOf = new Map();
const hasId = (file, id) => {
  if (!idsOf.has(file)) idsOf.set(file, new Set([...(pages.get(file) ?? '').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  return idsOf.get(file).has(id);
};
let links = 0;
for (const [file, html] of pages) {
  const name = relative(dist, file);
  const urls = [
    ...[...html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/content="\d+;\s*url=([^"]*)"/gi)].map((m) => m[1]),
  ];
  for (const url of urls) {
    if (!url || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) continue;
    links++;
    const [address, id] = url.split('#');
    const path = address.split('?')[0];
    let target = file;
    if (path) {
      const full = posix.resolve('/', posix.dirname(name), path);
      const plain = join(dist, path.endsWith('/') ? join(full, 'index.html') : full);
      // GitHub Pages also serves /404 from 404.html.
      target = existsSync(plain) ? plain : `${plain}.html`;
    }
    if (!existsSync(target)) failures.push(`${name}: broken link ${url}`);
    else if (id && !hasId(target, id)) failures.push(`${name}: nothing has the id "${id}" for ${url}`);
  }
}

if (failures.length) {
  console.error(`check-dist: failed\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`check-dist: ok (${pages.size} pages, ${links} internal links)`);

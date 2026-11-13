// Fails the build if the output mentions anything the site must never show.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;

const banned = [
  /\bREDACTED\b/,
  /\bREDACTED\b/,
  // The body font is called "REDACTED Plex Sans"; that name (and its "REDACTED+Plex" URL form) is the one allowed use.
  /\bREDACTED\b(?![ +]Plex)/,
  /\bREDACTED\b/,
  /\bREDACTED\b/,
  /REDACTED/,
];

const failures = [];
for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  const content = readFileSync(file, 'latin1');
  for (const pattern of banned) {
    if (pattern.test(content)) failures.push(`${file}: matches ${pattern}`);
  }
}

if (failures.length) {
  console.error('check-dist: banned content found\n' + failures.join('\n'));
  process.exit(1);
}
console.log('check-dist: ok');

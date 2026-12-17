// Keep only the seed images that seed/content.mjs and seed/moments.json use.
import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
const imp = existsSync('seed/import.json') ? JSON.parse(readFileSync('seed/import.json', 'utf8')) : null;
if (imp) writeFileSync('seed/moments.json', JSON.stringify(imp.moments.map(({ title, date, category, caption, photos }) => ({ title, date, category, caption, photos })), null, 1));
const moments = JSON.parse(readFileSync('seed/moments.json', 'utf8'));
const content = readFileSync('seed/content.mjs', 'utf8');
const keep = new Set([...moments.flatMap((m) => m.photos), ...content.match(/[\w.-]+\.jpg/g)]);
let removed = 0;
for (const f of readdirSync('seed/media')) if (!keep.has(f)) { rmSync(`seed/media/${f}`); removed++; }
console.log('kept', keep.size, 'removed', removed);

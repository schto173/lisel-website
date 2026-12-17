// One-off import of the old WordPress site (lisel.lu) into seed/.
// Run: npm run import:wp   → writes seed/import.json and seed/media/*.jpg
// The hand-curated seed/seed.json is what the app actually loads; this
// script only gathers the raw material (texts, photos, flyers).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const BASE = 'https://lisel.lu/wp-json/wp/v2';
const OUT = path.resolve('seed');
const MEDIA = path.join(OUT, 'media');
const UA = { 'User-Agent': 'lisel-site-import' };

const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const strip = (h) => decode(h.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, '')
  .replace(/<br\s*\/?>/g, '\n').replace(/<\/(p|div|h\d|li)>/g, '\n').replace(/<[^>]+>/g, ''))
  .replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

async function json(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

// Prefer the 1024px rendition of an uploaded image; fall back to the original.
function bestSrc(imgTag) {
  const srcset = /srcset="([^"]+)"/.exec(imgTag)?.[1];
  if (srcset) {
    const cands = srcset.split(',').map((c) => c.trim().split(/\s+/)).map(([u, w]) => [u, parseInt(w)]);
    const pick = cands.filter(([, w]) => w >= 900).sort((a, b) => a[1] - b[1])[0] || cands.sort((a, b) => b[1] - a[1])[0];
    if (pick) return pick[0];
  }
  return /src="([^"]+)"/.exec(imgTag)?.[1];
}

const saved = new Map();
async function grab(url, name) {
  if (!url) return null;
  if (saved.has(url)) return saved.get(url);
  const file = `${name}.jpg`;
  try {
    const r = await fetch(url, { headers: UA });
    if (!r.ok) throw new Error(r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    await sharp(buf).rotate().resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 78, mozjpeg: true }).toFile(path.join(MEDIA, file));
    saved.set(url, file);
    return file;
  } catch (e) {
    console.warn('skip', url, e.message);
    return null;
  }
}

await mkdir(MEDIA, { recursive: true });
const pages = Object.fromEntries((await json(`${BASE}/pages?per_page=100`)).map((p) => [p.slug, p]));
const posts = await json(`${BASE}/posts?per_page=100&_embed=wp:term`);

// Moments: one entry per photo post, up to 3 photos each.
const moments = [];
for (const p of posts) {
  const title = decode(p.title.rendered);
  const imgs = [...p.content.rendered.matchAll(/<img[^>]*>/g)].map((m) => bestSrc(m[0])).filter((u) => u?.includes('/wp-content/uploads/'));
  const slug = slugify(title);
  const photos = [];
  for (const [i, u] of imgs.slice(0, 3).entries()) {
    const f = await grab(u, `moment-${slug}-${i + 1}`);
    if (f) photos.push(f);
  }
  const cats = (p._embedded?.['wp:term'] || []).flat().map((t) => decode(t.name));
  moments.push({ title, date: p.date.slice(0, 10), category: cats[0] || '', caption: strip(p.content.rendered), photos });
  console.log('moment', title, photos.length);
}

// Event announcements: the "Events" page is a long list of text blocks, each followed by its flyer.
const ev = pages.students.content.rendered.replace(/<img[^>]*fbcdn[^>]*>/g, '');
const parts = ev.split(/(<img[^>]*wp-content\/uploads[^>]*>)/);
const announcements = [];
for (let i = 0; i + 1 < parts.length && announcements.length < 40; i += 2) {
  const text = strip(parts[i]);
  const src = bestSrc(parts[i + 1]);
  const flyer = await grab(src, `flyer-${slugify(text.split('\n')[0] || 'event')}-${i / 2}`);
  announcements.push({ text, flyer, source: src });
}

// Team photos on the association page, in page order.
const team = [];
for (const [i, m] of [...pages.association.content.rendered.matchAll(/<img[^>]*>/g)].entries()) {
  team.push(await grab(bestSrc(m[0]), `team-${i + 1}`));
}

const home = [];
for (const [i, m] of [...pages['create-your-website-with-blocks'].content.rendered.matchAll(/<img[^>]*>/g)].entries()) {
  home.push(await grab(bestSrc(m[0]), `home-${i + 1}`));
}
const qr = await grab(bestSrc(/<img[^>]*>/.exec(pages['become-our-friend'].content.rendered)[0]), 'donate-qr');

const texts = Object.fromEntries(['about', 'association', 'become-our-friend', 'contact', 'create-your-website-with-blocks']
  .map((s) => [s, strip(pages[s].content.rendered).replace(/xnxx[\s\S]*$/, '').trim()]));

await writeFile(path.join(OUT, 'import.json'), JSON.stringify({ texts, moments, announcements, team, home, qr }, null, 1));
console.log('done:', moments.length, 'moments,', announcements.length, 'announcements,', saved.size, 'images');

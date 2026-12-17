// Fills an empty database with the curated starting content in seed/.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { saveImage } from './media.js';
import { slugFor } from './util.js';

const SEED = path.resolve('seed');

export async function seedIfEmpty(q, log = console.log) {
  if (q.get("SELECT 1 FROM settings WHERE key = 'site'")) return false;
  const content = await import(new URL('../seed/content.mjs', import.meta.url));
  const moments = JSON.parse(await readFile(path.join(SEED, 'moments.json'), 'utf8'));
  log('Seeding database with starting content…');

  const byFile = new Map();
  async function media(file, alt = '') {
    if (!file) return null;
    if (byFile.has(file)) return byFile.get(file);
    const p = path.join(SEED, 'media', file);
    if (!existsSync(p)) { log(`  missing seed image ${file}`); return null; }
    const m = await saveImage(q, await readFile(p), { alt });
    byFile.set(file, m.id);
    return m.id;
  }

  const s = structuredClone(content.settings);
  s.site.heroImageId = await media(s.site.heroImage, 'LISEL students on a summer hike by the lake in Insenborn');
  delete s.site.heroImage;
  s.help.qrId = await media(s.help.qr, 'QR code for a donation with Wero');
  delete s.help.qr;
  for (const [k, v] of Object.entries(s)) q.setSetting(k, v);

  for (const [i, p] of content.people.entries()) {
    q.run('INSERT INTO people (grp, name, role, photo_id, sort) VALUES (?, ?, ?, ?, ?)', p.group, p.name, p.role, await media(p.photo, p.name), i);
  }

  for (const e of content.events) {
    q.run(`INSERT INTO events (slug, title, kind, starts_at, ends_at, place, meeting, bring, body, image_id, link_url, link_label, notified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    slugFor(q, e.title, e.start), e.title, e.kind, e.start, e.end || '', e.place || '', e.meeting || '', e.bring || '',
    e.body || '', await media(e.image, `Poster: ${e.title}`), e.link || '', e.linkLabel || '');
  }

  for (const m of moments) {
    const title = content.titleFixes[m.title] || m.title;
    const ids = [];
    for (const f of m.photos) { const id = await media(f, title); if (id) ids.push(id); }
    if (!ids.length) continue;
    q.run('INSERT INTO moments (title, date, kind, caption, photo_ids) VALUES (?, ?, ?, ?, ?)',
      title, m.date, content.momentKind(m.category, m.title), m.caption || '', JSON.stringify(ids));
  }
  log(`  ${byFile.size} images, ${content.events.length} events, ${moments.length} moments`);
  return true;
}

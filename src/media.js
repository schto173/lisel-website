import sharp from 'sharp';
import crypto from 'node:crypto';
import path from 'node:path';
import { mkdirSync, rmSync } from 'node:fs';
import { config } from './config.js';
import { html } from './html.js';

export const WIDTHS = [480, 960, 1600];
const fileFor = (name, w) => path.join(config.uploadDir, `${name}-${w}.webp`);
export const urlFor = (name, w) => `/media/${name}-${w}.webp`;

// Store an uploaded or imported picture as WebP in three widths.
export async function saveImage(q, buffer, { alt = '', userId = null } = {}) {
  mkdirSync(config.uploadDir, { recursive: true });
  const base = sharp(buffer, { failOn: 'error' }).rotate();
  const meta = await base.metadata();
  if (!meta.width || !meta.height) throw new Error('Not a picture');
  // Orientation is applied by rotate(), so swap for 90° EXIF orientations.
  const turned = (meta.orientation || 1) >= 5;
  const width = turned ? meta.height : meta.width;
  const height = turned ? meta.width : meta.height;
  const name = crypto.randomBytes(9).toString('base64url');
  for (const w of WIDTHS) {
    await base.clone().resize({ width: Math.min(w, width), withoutEnlargement: true })
      .webp({ quality: w > 1000 ? 78 : 74 }).toFile(fileFor(name, w));
  }
  const r = q.run('INSERT INTO media (name, alt, width, height, created_by) VALUES (?, ?, ?, ?, ?)', name, alt, width, height, userId);
  return q.get('SELECT * FROM media WHERE id = ?', Number(r.lastInsertRowid));
}

export function deleteImageFiles(name) {
  for (const w of WIDTHS) rmSync(fileFor(name, w), { force: true });
}

export const mediaJson = (m) => m && ({
  id: m.id, alt: m.alt, width: m.width, height: m.height, createdAt: m.created_at,
  thumb: urlFor(m.name, 480), url: urlFor(m.name, 960), large: urlFor(m.name, 1600),
});

// <img> with srcset; `sizes` says how wide it shows on screen.
export function img(m, { sizes = '100vw', cls = '', alt, eager = false } = {}) {
  if (!m) return '';
  const srcset = WIDTHS.filter((w, i) => i === 0 || m.width > WIDTHS[i - 1]).map((w) => `${urlFor(m.name, w)} ${Math.min(w, m.width)}w`).join(', ');
  return html`<img src="${urlFor(m.name, 960)}" srcset="${srcset}" sizes="${sizes}" width="${m.width}" height="${m.height}" alt="${alt ?? m.alt}" class="${cls}" ${eager ? html`fetchpriority="high"` : html`loading="lazy"`} decoding="async">`;
}

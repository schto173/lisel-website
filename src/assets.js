// Versioned asset URLs: a hash of the static files, so a new deploy busts caches.
import crypto from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

function hashDir(dir, h) {
  for (const f of readdirSync(dir).sort()) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) hashDir(p, h);
    else h.update(f).update(readFileSync(p));
  }
}
const h = crypto.createHash('sha1');
hashDir(path.resolve('public'), h);
export const ASSET_VERSION = h.digest('hex').slice(0, 10);

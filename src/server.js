import express from 'express';
import path from 'node:path';
import { config } from './config.js';
import { openDb, helpers } from './db.js';
import { hashPassword, tempPassword } from './auth.js';
import { seedIfEmpty } from './seed.js';
import { setupPush } from './push.js';
import { publicRoutes } from './public-routes.js';
import { apiRoutes } from './api.js';

export async function createApp({ dbFile = config.dbFile, seed = true, log = console.log } = {}) {
  const q = helpers(openDb(dbFile));
  if (seed) await seedIfEmpty(q, log);
  await ensureOwner(q, log);
  const vapidPublicKey = setupPush(q);

  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', true);

  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'SAMEORIGIN',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    next();
  });

  const root = path.resolve('.');
  const year = { maxAge: '365d', immutable: true };
  app.use('/assets', express.static(path.join(root, 'public/assets'), year));
  app.use('/icons', express.static(path.join(root, 'public/icons'), { maxAge: '7d' }));
  app.use('/media', express.static(config.uploadDir, { ...year, fallthrough: false }));
  app.get('/fonts/bricolage-latin.woff2', fontFile('@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2'));
  app.get('/fonts/bricolage-latin-ext.woff2', fontFile('@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-ext-standard-normal.woff2'));
  for (const w of [400, 700]) {
    app.get(`/fonts/atkinson-${w}.woff2`, fontFile(`@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-${w}-normal.woff2`));
    app.get(`/fonts/atkinson-${w}-ext.woff2`, fontFile(`@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-ext-${w}-normal.woff2`));
  }
  // The service worker must live at the root to control the whole site.
  app.get('/sw.js', (req, res) => res.set({ 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' }).sendFile(path.join(root, 'public/sw.js')));
  app.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /admin/\nDisallow: /api/\n`));

  app.use('/api', apiRoutes(q, { vapidPublicKey }));
  app.get(['/admin', '/admin/'], (req, res) => res.set('Cache-Control', 'no-store').sendFile(path.join(root, 'public/admin/index.html')));
  app.use('/admin', express.static(path.join(root, 'public/admin'), { maxAge: 0 }));

  const pub = publicRoutes(q);
  app.use(pub);
  app.use(pub.notFound);
  app.use((err, req, res, next) => {
    if (err.status === 404 || err.code === 'ENOENT') return pub.notFound(req, res);
    console.error(err);
    res.status(500).type('text').send('Something went wrong. Please try again in a moment.');
  });
  return { app, q };

  function fontFile(rel) {
    const file = path.join(root, 'node_modules', rel);
    return (req, res) => res.set('Cache-Control', 'public, max-age=31536000, immutable').type('font/woff2').sendFile(file);
  }
}

// The owner account comes from OWNER_EMAIL. Without OWNER_PASSWORD a temporary
// one is printed once in the logs.
async function ensureOwner(q, log) {
  if (q.get("SELECT 1 FROM users WHERE role = 'owner'")) return;
  const email = config.owner.email.toLowerCase();
  if (!email) { log('No owner account yet: set OWNER_EMAIL (and optionally OWNER_PASSWORD) and restart.'); return; }
  const password = config.owner.password || tempPassword();
  q.run('INSERT INTO users (email, name, role, password_hash, must_change) VALUES (?, ?, ?, ?, ?)',
    email, config.owner.name, 'owner', await hashPassword(password), config.owner.password ? 0 : 1);
  log(`Owner account created for ${email}.${config.owner.password ? '' : ` Temporary password: ${password}`}`);
}

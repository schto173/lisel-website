import path from 'node:path';

const env = process.env;
const DATA_DIR = path.resolve(env.DATA_DIR || 'data');

export const config = {
  port: Number(env.PORT || 3000),
  dataDir: DATA_DIR,
  dbFile: path.join(DATA_DIR, 'lisel.db'),
  uploadDir: path.join(DATA_DIR, 'uploads'),
  publicUrl: (env.PUBLIC_URL || 'http://localhost:3000').replace(/\/$/, ''),
  // Behind Traefik + Cloudflare the real client IP comes from a header.
  trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true',
  owner: { email: env.OWNER_EMAIL || '', password: env.OWNER_PASSWORD || '', name: env.OWNER_NAME || 'Site owner' },
  vapidSubject: env.VAPID_SUBJECT || 'mailto:info@lisel.lu',
  timeZone: 'Europe/Luxembourg',
  secureCookies: (env.PUBLIC_URL || '').startsWith('https://'),
};

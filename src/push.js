import * as webpush from 'web-push';
import { config } from './config.js';

// VAPID keys are made once and kept in the database, so subscriptions survive restarts.
export function setupPush(q) {
  let keys = q.getSetting('_vapid');
  if (!keys) {
    keys = webpush.generateVAPIDKeys();
    q.setSetting('_vapid', keys);
  }
  webpush.setVapidDetails(config.vapidSubject, keys.publicKey, keys.privateKey);
  return keys.publicKey;
}

export function saveSubscription(q, sub) {
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
    throw new Error('Invalid subscription');
  }
  const data = JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } });
  q.run('INSERT INTO push_subs (endpoint, data) VALUES (?, ?) ON CONFLICT(endpoint) DO UPDATE SET data = excluded.data', sub.endpoint, data);
}

export function removeSubscription(q, endpoint) {
  q.run('DELETE FROM push_subs WHERE endpoint = ?', String(endpoint || ''));
}

export async function sendToAll(q, payload) {
  const subs = q.all('SELECT endpoint, data FROM push_subs');
  const body = JSON.stringify(payload);
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(JSON.parse(s.data), body, { TTL: 60 * 60 * 24 });
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) removeSubscription(q, s.endpoint);
    }
  }));
  return { sent, total: subs.length };
}

import express from 'express';
import * as V from './views/pages.js';
import { calendar } from './ics.js';
import { nowLocal, effectiveEnd, KINDS, absUrl } from './util.js';

export function publicRoutes(q) {
  const r = express.Router();

  // Old WordPress addresses → new pages.
  const moved = { '/about/': '/about', '/association/': '/about', '/students/': '/events', '/blog/': '/moments', '/memories/': '/moments',
    '/what-we-do/': '/#what', '/become-our-friend/': '/get-involved', '/contact/': '/contact', '/whatever/': '/moments' };
  r.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (moved[req.path]) return res.redirect(301, moved[req.path]);
    if (/^\/\d{4}\/\d{2}\/\d{2}\/[^/]+\/?$/.test(req.path)) return res.redirect(301, '/moments');
    next();
  });


  const mediaById = (id) => (id ? q.get('SELECT * FROM media WHERE id = ?', id) : null);
  const site = () => {
    const s = q.getSetting('site', {});
    return { ...s, calendarWebcal: absUrl('/calendar.ics').replace(/^https?:/, 'webcal:') };
  };
  const upcoming = (now, kind) => q.all(
    `SELECT * FROM events WHERE published = 1 AND (CASE WHEN ends_at != '' THEN ends_at ELSE substr(starts_at,1,10) || 'T23:59' END) >= ?
     ${kind ? 'AND kind = ?' : ''} ORDER BY starts_at`, now, ...(kind ? [kind] : []));
  const momentPhotos = (m) => JSON.parse(m.photo_ids).map(mediaById).filter(Boolean);
  const send = (res, page) => res.type('html').send(String(page));

  r.get('/', (req, res) => {
    const now = nowLocal();
    const s = site();
    send(res, V.homePage({
      site: s, now,
      weekly: q.getSetting('weekly', {}),
      pillars: q.getSetting('pillars', []),
      help: q.getSetting('help', {}),
      upcoming: upcoming(now),
      moments: q.all('SELECT * FROM moments WHERE published = 1 ORDER BY date DESC, id DESC LIMIT 8'),
      momentPhotos,
      hero: mediaById(s.heroImageId),
    }));
  });

  r.get('/events', (req, res) => {
    const now = nowLocal();
    const kind = KINDS[req.query.kind] ? String(req.query.kind) : '';
    const past = q.all(`SELECT * FROM events WHERE published = 1 AND (CASE WHEN ends_at != '' THEN ends_at ELSE substr(starts_at,1,10) || 'T23:59' END) < ?
      ${kind ? 'AND kind = ?' : ''} ORDER BY starts_at DESC LIMIT 12`, now, ...(kind ? [kind] : []));
    send(res, V.eventsPage({ site: site(), upcoming: upcoming(now, kind), past, kind, now }));
  });

  r.get('/events/:slug.ics', (req, res, next) => {
    const e = q.get('SELECT * FROM events WHERE slug = ? AND published = 1', req.params.slug);
    if (!e) return next();
    res.type('text/calendar').set('Content-Disposition', `attachment; filename="lisel-${e.slug}.ics"`).send(calendar([e], e.title));
  });

  r.get('/events/:slug', (req, res, next) => {
    const e = q.get('SELECT * FROM events WHERE slug = ? AND published = 1', req.params.slug);
    if (!e) return next();
    send(res, V.eventPage({ site: site(), e, image: mediaById(e.image_id), now: nowLocal() }));
  });

  r.get('/calendar.ics', (req, res) => {
    // Everything from the last 60 days on, so a fresh subscription isn't empty.
    const since = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
    const events = q.all('SELECT * FROM events WHERE published = 1 AND starts_at >= ? ORDER BY starts_at', since);
    res.type('text/calendar').set('Cache-Control', 'public, max-age=900').send(calendar(events));
  });

  r.get('/moments', (req, res) => {
    send(res, V.momentsPage({ site: site(), moments: q.all('SELECT * FROM moments WHERE published = 1 ORDER BY date DESC, id DESC'), momentPhotos }));
  });

  r.get('/about', (req, res) => {
    const people = q.all('SELECT * FROM people WHERE published = 1 ORDER BY sort, id').map((p) => ({ ...p, photo: mediaById(p.photo_id) }));
    send(res, V.aboutPage({
      site: site(), about: q.getSetting('about', {}),
      team: people.filter((p) => p.grp === 'team'), board: people.filter((p) => p.grp === 'board'),
      orgs: q.getSetting('orgs', []), partners: q.getSetting('partners', []),
      photo: people[0]?.photo,
    }));
  });

  r.get('/get-involved', (req, res) => {
    const help = q.getSetting('help', {});
    send(res, V.involvedPage({ site: site(), help, qr: mediaById(help.qrId) }));
  });
  r.get('/contact', (req, res) => send(res, V.contactPage({ site: site() })));
  r.get('/app', (req, res) => send(res, V.appPage({ site: site() })));
  r.get('/offline', (req, res) => send(res, V.offlinePage({ site: site() })));


  r.get('/manifest.webmanifest', (req, res) => {
    const s = site();
    res.type('application/manifest+json').send(JSON.stringify({
      id: '/', name: 'LISEL', short_name: 'LISEL',
      description: s.intro, lang: 'en', start_url: '/?source=app', scope: '/', display: 'standalone',
      background_color: '#ffffff', theme_color: '#ffffff',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      shortcuts: [
        { name: 'What’s on', url: '/events', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        { name: 'Visit us', url: '/contact', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      ],
    }));
  });

  r.notFound = (req, res) => res.status(404).type('html').send(String(V.notFoundPage({ site: site() })));
  r.effectiveEnd = effectiveEnd;
  return r;
}

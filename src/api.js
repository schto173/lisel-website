import express from 'express';
import multer from 'multer';
import {
  COOKIE, cookieHeader, createSession, destroySession, sessionUser, hashPassword, verifyPassword,
  tempPassword, passwordProblem, loginBlocked, noteFailure, isManager, canManage, canAssignRole, publicUser,
} from './auth.js';
import { saveImage, deleteImageFiles, mediaJson } from './media.js';
import { sendToAll, saveSubscription, removeSubscription } from './push.js';
import { KINDS, slugFor, kindLabel, whenText } from './util.js';
import { config } from './config.js';

class Bad extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

// ---------- input checking ----------
const str = (v, max = 500) => (v == null ? '' : String(v).trim().slice(0, max));
const need = (v, name, max) => { const s = str(v, max); if (!s) throw new Bad(`${name} is required.`); return s; };
const url = (v) => {
  const s = str(v, 1000);
  if (s && !/^(https?:\/\/|mailto:|tel:)/i.test(s)) throw new Bad(`Links must start with https:// (got “${s.slice(0, 40)}”).`);
  return s;
};
const dt = (v, name, optional = false) => {
  const s = str(v, 16);
  if (!s && optional) return '';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) throw new Bad(`${name} needs a date and time.`);
  return s;
};
const day = (v, name) => { const s = str(v, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Bad(`${name} needs a date.`); return s; };
const intOrNull = (v) => (v === '' || v == null ? null : Number.isInteger(Number(v)) ? Number(v) : null);
const bool = (v) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);

// Settings: which blocks exist, and which fields hold links or picture ids.
const SETTING_KEYS = ['site', 'weekly', 'pillars', 'about', 'help', 'orgs', 'partners'];
const URL_FIELDS = new Set(['url', 'instagram', 'facebook', 'linkedin', 'whatsapp', 'mapUrl']);
const ID_FIELDS = new Set(['heroImageId', 'qrId']);
function cleanSetting(value, depth = 0) {
  if (depth > 4) throw new Bad('That content is nested too deeply.');
  if (Array.isArray(value)) return value.slice(0, 60).map((v) => cleanSetting(v, depth + 1));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value).slice(0, 60)) {
      if (!/^[a-zA-Z]{1,30}$/.test(k)) continue;
      if (URL_FIELDS.has(k)) out[k] = url(v);
      else if (ID_FIELDS.has(k)) out[k] = intOrNull(v);
      else out[k] = cleanSetting(v, depth + 1);
    }
    return out;
  }
  if (typeof value === 'number' || typeof value === 'boolean' || value == null) return value ?? '';
  return String(value).slice(0, 8000);
}

export function apiRoutes(q, { vapidPublicKey }) {
  const r = express.Router();
  r.use(express.json({ limit: '1mb' }));

  // Every change must come from our own admin page: the cookie is SameSite=Strict
  // and these requests carry a header a cross-site form cannot set.
  r.use((req, res, next) => {
    if (req.method !== 'GET' && req.get('X-Lisel') !== '1') return res.status(403).json({ error: 'Missing request header.' });
    next();
  });

  const clientIp = (req) => (config.trustProxy ? req.get('CF-Connecting-IP') || req.ip : req.socket.remoteAddress) || '?';
  const wrap = (fn) => async (req, res) => {
    try {
      const out = await fn(req, res);
      if (out !== undefined && !res.headersSent) res.json(out);
    } catch (e) {
      if (e instanceof Bad) return res.status(e.status).json({ error: e.message });
      if (/UNIQUE constraint failed: users.email/.test(e.message)) return res.status(409).json({ error: 'Someone already uses that email address.' });
      console.error(e);
      res.status(500).json({ error: 'Something went wrong on the server. Try again; if it keeps happening, tell the site owner.' });
    }
  };
  const auth = (req, res, next) => {
    const u = sessionUser(q, req);
    if (!u) return res.status(401).json({ error: 'Please sign in again.' });
    req.user = u;
    // A temporary password must be replaced before anything else.
    if (u.must_change && !['/auth/me', '/auth/password', '/auth/logout'].includes(req.path)) {
      return res.status(403).json({ error: 'Choose your own password first.', mustChange: true });
    }
    next();
  };
  const managers = (req, res, next) => (isManager(req.user) ? next() : res.status(403).json({ error: 'Only the site owner and the organiser can do this.' }));

  // ---------- notifications for app users (no sign-in) ----------
  r.get('/push/key', (req, res) => res.json({ key: vapidPublicKey }));
  r.post('/push/subscribe', (req, res) => {
    try { saveSubscription(q, req.body); res.json({ ok: true }); } catch { res.status(400).json({ error: 'That subscription could not be saved.' }); }
  });
  r.post('/push/unsubscribe', (req, res) => { removeSubscription(q, req.body?.endpoint); res.json({ ok: true }); });

  // ---------- auth ----------
  r.post('/auth/login', wrap(async (req, res) => {
    const email = str(req.body.email, 200).toLowerCase();
    const keys = [`ip:${clientIp(req)}`, `email:${email}`];
    if (loginBlocked(keys)) throw new Bad('Too many attempts. Wait 15 minutes and try again.', 429);
    const u = q.get('SELECT * FROM users WHERE email = ?', email);
    const ok = u && u.active && await verifyPassword(String(req.body.password || ''), u.password_hash);
    if (!ok) { noteFailure(keys); throw new Bad('That email and password don’t match an active account.', 401); }
    q.run("UPDATE users SET last_login = datetime('now') WHERE id = ?", u.id);
    res.set('Set-Cookie', cookieHeader(createSession(q, u.id)));
    q.audit(u.id, 'signed in');
    return { user: publicUser(u) };
  }));
  r.post('/auth/logout', (req, res) => {
    destroySession(q, req);
    res.set('Set-Cookie', cookieHeader('', 0)).json({ ok: true });
  });
  r.get('/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user), kinds: KINDS }));
  r.post('/auth/password', auth, wrap(async (req) => {
    const u = req.user;
    if (!u.must_change && !(await verifyPassword(String(req.body.current || ''), u.password_hash))) throw new Bad('Your current password is not right.');
    const next = String(req.body.next || '');
    const problem = passwordProblem(next);
    if (problem) throw new Bad(problem);
    q.run('UPDATE users SET password_hash = ?, must_change = 0 WHERE id = ?', await hashPassword(next), u.id);
    q.audit(u.id, 'changed own password');
    return { ok: true };
  }));

  r.use('/admin', auth);

  // ---------- overview ----------
  r.get('/admin/overview', (req, res) => {
    res.json({
      events: q.get('SELECT COUNT(*) n FROM events').n,
      moments: q.get('SELECT COUNT(*) n FROM moments').n,
      media: q.get('SELECT COUNT(*) n FROM media').n,
      subscribers: q.get('SELECT COUNT(*) n FROM push_subs').n,
      activity: q.all(`SELECT a.action, a.detail, a.at, u.name FROM audit a LEFT JOIN users u ON u.id = a.user_id
        WHERE a.action != 'signed in' ORDER BY a.id DESC LIMIT 15`),
    });
  });

  // ---------- media ----------
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 20 } });
  r.get('/admin/media', (req, res) => {
    const rows = q.all('SELECT m.*, u.name AS by_name FROM media m LEFT JOIN users u ON u.id = m.created_by ORDER BY m.id DESC LIMIT 500');
    res.json(rows.map((m) => ({ ...mediaJson(m), by: m.by_name })));
  });
  r.post('/admin/media', upload.array('files', 20), wrap(async (req) => {
    if (!req.files?.length) throw new Bad('Choose at least one picture.');
    const out = [];
    for (const f of req.files) {
      try {
        out.push(mediaJson(await saveImage(q, f.buffer, { alt: str(req.body.alt, 300), userId: req.user.id })));
      } catch {
        throw new Bad(`“${f.originalname}” is not a picture we can read. Use JPG, PNG, WebP or HEIC.`);
      }
    }
    q.audit(req.user.id, 'uploaded pictures', `${out.length}`);
    return out;
  }));
  r.put('/admin/media/:id', wrap((req) => {
    q.run('UPDATE media SET alt = ? WHERE id = ?', str(req.body.alt, 300), Number(req.params.id));
    return mediaJson(q.get('SELECT * FROM media WHERE id = ?', Number(req.params.id)));
  }));
  r.delete('/admin/media/:id', wrap((req) => {
    const id = Number(req.params.id);
    const m = q.get('SELECT * FROM media WHERE id = ?', id);
    if (!m) throw new Bad('That picture no longer exists.', 404);
    q.tx(() => {
      for (const mo of q.all('SELECT id, photo_ids FROM moments')) {
        const ids = JSON.parse(mo.photo_ids);
        if (ids.includes(id)) q.run('UPDATE moments SET photo_ids = ? WHERE id = ?', JSON.stringify(ids.filter((x) => x !== id)), mo.id);
      }
      for (const key of ['site', 'help']) {
        const s = q.getSetting(key, {});
        let changed = false;
        for (const f of ID_FIELDS) if (s[f] === id) { s[f] = null; changed = true; }
        if (changed) q.setSetting(key, s);
      }
      q.run('DELETE FROM media WHERE id = ?', id);
    });
    deleteImageFiles(m.name);
    q.audit(req.user.id, 'deleted a picture', m.alt);
    return { ok: true };
  }));

  // ---------- events ----------
  const eventJson = (e) => ({ ...e, published: !!e.published, image: mediaJson(q.get('SELECT * FROM media WHERE id = ?', e.image_id)) });
  const readEvent = (b) => {
    const kind = KINDS[b.kind] ? b.kind : 'special';
    const starts = dt(b.starts_at, 'Start');
    const ends = dt(b.ends_at, 'End', true);
    if (ends && ends < starts) throw new Bad('The end is before the start.');
    return {
      title: need(b.title, 'Title', 160), kind, starts_at: starts, ends_at: ends,
      place: str(b.place, 200), meeting: str(b.meeting, 1500), bring: str(b.bring, 600), body: str(b.body, 8000),
      image_id: intOrNull(b.image_id), link_url: url(b.link_url), link_label: str(b.link_label, 80), published: bool(b.published ?? 1),
    };
  };
  async function notify(e) {
    const result = await sendToAll(q, {
      title: `${kindLabel(e.kind)}: ${e.title}`,
      body: `${whenText(e)}${e.place ? ` · ${e.place.split(',')[0]}` : ''}`,
      url: `/events/${e.slug}`, tag: `event-${e.id}`,
    });
    q.run("UPDATE events SET notified_at = datetime('now') WHERE id = ?", e.id);
    return result;
  }
  r.get('/admin/events', (req, res) => res.json(q.all('SELECT * FROM events ORDER BY starts_at DESC').map(eventJson)));
  r.post('/admin/events', wrap(async (req) => {
    const e = readEvent(req.body);
    const slug = slugFor(q, e.title, e.starts_at);
    const id = Number(q.run(`INSERT INTO events (slug, title, kind, starts_at, ends_at, place, meeting, bring, body, image_id, link_url, link_label, published, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, slug, e.title, e.kind, e.starts_at, e.ends_at, e.place, e.meeting, e.bring, e.body,
    e.image_id, e.link_url, e.link_label, e.published, req.user.id).lastInsertRowid);
    q.audit(req.user.id, 'added event', e.title);
    const saved = q.get('SELECT * FROM events WHERE id = ?', id);
    const pushed = req.body.notify && saved.published ? await notify(saved) : null;
    return { event: eventJson(q.get('SELECT * FROM events WHERE id = ?', id)), pushed };
  }));
  r.put('/admin/events/:id', wrap(async (req) => {
    const id = Number(req.params.id);
    const old = q.get('SELECT * FROM events WHERE id = ?', id);
    if (!old) throw new Bad('That event no longer exists.', 404);
    const e = readEvent(req.body);
    // Keep the address stable once published, unless the date changed.
    const slug = old.starts_at.slice(0, 10) === e.starts_at.slice(0, 10) && old.title === e.title ? old.slug : slugFor(q, e.title, e.starts_at, id);
    q.run(`UPDATE events SET slug=?, title=?, kind=?, starts_at=?, ends_at=?, place=?, meeting=?, bring=?, body=?, image_id=?, link_url=?, link_label=?,
      published=?, updated_by=?, updated_at=datetime('now') WHERE id=?`, slug, e.title, e.kind, e.starts_at, e.ends_at, e.place, e.meeting, e.bring, e.body,
    e.image_id, e.link_url, e.link_label, e.published, req.user.id, id);
    q.audit(req.user.id, 'edited event', e.title);
    const saved = q.get('SELECT * FROM events WHERE id = ?', id);
    const pushed = req.body.notify && saved.published ? await notify(saved) : null;
    return { event: eventJson(q.get('SELECT * FROM events WHERE id = ?', id)), pushed };
  }));
  r.delete('/admin/events/:id', wrap((req) => {
    const e = q.get('SELECT title FROM events WHERE id = ?', Number(req.params.id));
    q.run('DELETE FROM events WHERE id = ?', Number(req.params.id));
    if (e) q.audit(req.user.id, 'deleted event', e.title);
    return { ok: true };
  }));

  // ---------- moments ----------
  const momentJson = (m) => ({ ...m, published: !!m.published, photos: JSON.parse(m.photo_ids).map((id) => mediaJson(q.get('SELECT * FROM media WHERE id = ?', id))).filter(Boolean) });
  const readMoment = (b) => ({
    title: need(b.title, 'Title', 160), date: day(b.date, 'Date'), kind: KINDS[b.kind] ? b.kind : 'visit',
    caption: str(b.caption, 1000), link_url: url(b.link_url), published: bool(b.published ?? 1),
    photo_ids: JSON.stringify((Array.isArray(b.photo_ids) ? b.photo_ids : []).map(Number).filter(Number.isInteger).slice(0, 12)),
  });
  r.get('/admin/moments', (req, res) => res.json(q.all('SELECT * FROM moments ORDER BY date DESC, id DESC').map(momentJson)));
  r.post('/admin/moments', wrap((req) => {
    const m = readMoment(req.body);
    const id = Number(q.run('INSERT INTO moments (title, date, kind, caption, photo_ids, link_url, published, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      m.title, m.date, m.kind, m.caption, m.photo_ids, m.link_url, m.published, req.user.id).lastInsertRowid);
    q.audit(req.user.id, 'added moment', m.title);
    return momentJson(q.get('SELECT * FROM moments WHERE id = ?', id));
  }));
  r.put('/admin/moments/:id', wrap((req) => {
    const m = readMoment(req.body);
    const id = Number(req.params.id);
    q.run("UPDATE moments SET title=?, date=?, kind=?, caption=?, photo_ids=?, link_url=?, published=?, updated_by=?, updated_at=datetime('now') WHERE id=?",
      m.title, m.date, m.kind, m.caption, m.photo_ids, m.link_url, m.published, req.user.id, id);
    q.audit(req.user.id, 'edited moment', m.title);
    return momentJson(q.get('SELECT * FROM moments WHERE id = ?', id));
  }));
  r.delete('/admin/moments/:id', wrap((req) => {
    const m = q.get('SELECT title FROM moments WHERE id = ?', Number(req.params.id));
    q.run('DELETE FROM moments WHERE id = ?', Number(req.params.id));
    if (m) q.audit(req.user.id, 'deleted moment', m.title);
    return { ok: true };
  }));

  // ---------- people ----------
  const personJson = (p) => ({ ...p, published: !!p.published, photo: mediaJson(q.get('SELECT * FROM media WHERE id = ?', p.photo_id)) });
  const readPerson = (b) => ({
    grp: b.grp === 'board' ? 'board' : 'team', name: need(b.name, 'Name', 120), role: str(b.role, 300),
    photo_id: intOrNull(b.photo_id), published: bool(b.published ?? 1),
  });
  r.get('/admin/people', (req, res) => res.json(q.all('SELECT * FROM people ORDER BY grp DESC, sort, id').map(personJson)));
  r.post('/admin/people', wrap((req) => {
    const p = readPerson(req.body);
    const sort = (q.get('SELECT MAX(sort) m FROM people').m ?? 0) + 1;
    const id = Number(q.run('INSERT INTO people (grp, name, role, photo_id, published, sort) VALUES (?, ?, ?, ?, ?, ?)', p.grp, p.name, p.role, p.photo_id, p.published, sort).lastInsertRowid);
    q.audit(req.user.id, 'added person', p.name);
    return personJson(q.get('SELECT * FROM people WHERE id = ?', id));
  }));
  r.put('/admin/people/:id', wrap((req) => {
    const p = readPerson(req.body);
    q.run('UPDATE people SET grp=?, name=?, role=?, photo_id=?, published=? WHERE id=?', p.grp, p.name, p.role, p.photo_id, p.published, Number(req.params.id));
    q.audit(req.user.id, 'edited person', p.name);
    return personJson(q.get('SELECT * FROM people WHERE id = ?', Number(req.params.id)));
  }));
  r.post('/admin/people/order', wrap((req) => {
    const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(Number);
    q.tx(() => ids.forEach((id, i) => q.run('UPDATE people SET sort = ? WHERE id = ?', i, id)));
    return { ok: true };
  }));
  r.delete('/admin/people/:id', wrap((req) => {
    const p = q.get('SELECT name FROM people WHERE id = ?', Number(req.params.id));
    q.run('DELETE FROM people WHERE id = ?', Number(req.params.id));
    if (p) q.audit(req.user.id, 'removed person', p.name);
    return { ok: true };
  }));

  // ---------- page texts ----------
  r.get('/admin/settings', (req, res) => res.json(Object.fromEntries(SETTING_KEYS.map((k) => [k, q.getSetting(k, null)]))));
  r.put('/admin/settings/:key', wrap((req) => {
    const key = req.params.key;
    if (!SETTING_KEYS.includes(key)) throw new Bad('Unknown section.', 404);
    const value = cleanSetting(req.body.value);
    q.setSetting(key, value);
    q.audit(req.user.id, 'edited page text', key);
    return { [key]: value };
  }));

  // ---------- push ----------
  r.post('/admin/events/:id/notify', wrap(async (req) => {
    const e = q.get('SELECT * FROM events WHERE id = ? AND published = 1', Number(req.params.id));
    if (!e) throw new Bad('Publish the event before sending a notification.');
    const out = await notify(e);
    q.audit(req.user.id, 'sent notification', e.title);
    return out;
  }));

  // ---------- users (owner + organiser) ----------
  r.get('/admin/users', managers, (req, res) => res.json(q.all("SELECT * FROM users ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'organiser' THEN 1 ELSE 2 END, active DESC, cohort DESC, name").map(publicUser)));
  r.post('/admin/users', managers, wrap(async (req) => {
    const role = req.body.role || 'volunteer';
    if (!canAssignRole(req.user, role)) throw new Bad('You can’t give that role.', 403);
    const email = need(req.body.email, 'Email', 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Bad('That email address doesn’t look right.');
    const password = tempPassword();
    const id = Number(q.run('INSERT INTO users (email, name, role, cohort, password_hash, must_change) VALUES (?, ?, ?, ?, ?, 1)',
      email, need(req.body.name, 'Name', 120), role, str(req.body.cohort, 20), await hashPassword(password)).lastInsertRowid);
    q.audit(req.user.id, 'added account', email);
    return { user: publicUser(q.get('SELECT * FROM users WHERE id = ?', id)), password };
  }));
  const target = (req) => {
    const t = q.get('SELECT * FROM users WHERE id = ?', Number(req.params.id));
    if (!t) throw new Bad('That account no longer exists.', 404);
    if (!canManage(req.user, t)) throw new Bad('You can’t change this account.', 403);
    return t;
  };
  r.put('/admin/users/:id', managers, wrap((req) => {
    const t = target(req);
    const self = t.id === req.user.id;
    let role = t.role;
    if (!self && req.body.role && req.body.role !== t.role) {
      if (!canAssignRole(req.user, req.body.role)) throw new Bad('You can’t give that role.', 403);
      role = req.body.role;
    }
    const active = self ? 1 : bool(req.body.active ?? t.active);
    const email = need(req.body.email ?? t.email, 'Email', 200).toLowerCase();
    q.run('UPDATE users SET name=?, email=?, cohort=?, role=?, active=? WHERE id=?', need(req.body.name ?? t.name, 'Name', 120), email, str(req.body.cohort ?? t.cohort, 20), role, active, t.id);
    if (!active) q.run('DELETE FROM sessions WHERE user_id = ?', t.id);
    q.audit(req.user.id, 'edited account', email);
    return publicUser(q.get('SELECT * FROM users WHERE id = ?', t.id));
  }));
  r.post('/admin/users/:id/reset', managers, wrap(async (req) => {
    const t = target(req);
    if (t.id === req.user.id) throw new Bad('Change your own password under “My account”.');
    const password = tempPassword();
    q.run('UPDATE users SET password_hash = ?, must_change = 1 WHERE id = ?', await hashPassword(password), t.id);
    q.run('DELETE FROM sessions WHERE user_id = ?', t.id);
    q.audit(req.user.id, 'reset password', t.email);
    return { password };
  }));
  r.post('/admin/users/deactivate-cohort', managers, wrap((req) => {
    const cohort = need(req.body.cohort, 'Year group', 20);
    const ids = q.all("SELECT id FROM users WHERE role = 'volunteer' AND cohort = ? AND active = 1", cohort).map((u) => u.id);
    q.tx(() => ids.forEach((id) => { q.run('UPDATE users SET active = 0 WHERE id = ?', id); q.run('DELETE FROM sessions WHERE user_id = ?', id); }));
    q.audit(req.user.id, 'deactivated year group', `${cohort} (${ids.length})`);
    return { count: ids.length };
  }));
  r.delete('/admin/users/:id', managers, wrap((req) => {
    const t = target(req);
    if (t.id === req.user.id) throw new Bad('You can’t remove your own account.');
    q.run('DELETE FROM users WHERE id = ?', t.id);
    q.audit(req.user.id, 'removed account', t.email);
    return { ok: true };
  }));

  r.use((req, res) => res.status(404).json({ error: 'Not found.' }));
  return r;
}

export { COOKIE };

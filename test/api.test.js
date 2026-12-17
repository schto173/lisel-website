import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const dir = mkdtempSync(path.join(tmpdir(), 'lisel-test-'));
process.env.DATA_DIR = dir;
process.env.OWNER_EMAIL = 'owner@example.test';
process.env.OWNER_PASSWORD = 'owner-password-1';
process.env.OWNER_NAME = 'Owner';

const { createApp } = await import('../src/server.js');
let server, base, db;

before(async () => {
  const { app, q } = await createApp({ seed: false, log: () => {} });
  db = q.db;
  q.setSetting('site', { name: 'LISEL', headline: 'Test', intro: 'Intro', address: 'Here', email: 'a@b.c', phones: [], hours: [], longName: 'x' });
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://localhost:${server.address().port}`;
});
after(() => { server.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });

// A minimal client that keeps its own session cookie.
function client() {
  let cookie = '';
  const call = async (method, p, body, { raw = false, headers = {} } = {}) => {
    const opts = { method, headers: { 'X-Lisel': '1', ...headers, ...(cookie ? { Cookie: cookie } : {}) } };
    if (body instanceof FormData) opts.body = body;
    else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    const res = await fetch(base + p, opts);
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    if (raw) return res;
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  return { call, login: (email, password) => call('POST', '/api/auth/login', { email, password }) };
}

let owner, edith, vol;
let edithPw, volPw;

test('owner signs in; wrong passwords are refused', async () => {
  owner = client();
  assert.equal((await owner.login('owner@example.test', 'nope')).status, 401);
  const r = await owner.login('owner@example.test', 'owner-password-1');
  assert.equal(r.status, 200);
  assert.equal(r.body.user.role, 'owner');
});

test('changes without the X-Lisel header are rejected', async () => {
  const r = await owner.call('POST', '/api/admin/events', { title: 'x', starts_at: '2030-01-01T10:00' }, { headers: { 'X-Lisel': '0' } });
  assert.equal(r.status, 403);
});

test('owner creates the organiser, who must choose a password first', async () => {
  const r = await owner.call('POST', '/api/admin/users', { name: 'Edith', email: 'edith@example.test', role: 'organiser', cohort: '' });
  assert.equal(r.status, 200);
  edithPw = r.body.password;
  edith = client();
  assert.equal((await edith.login('edith@example.test', edithPw)).status, 200);
  const blocked = await edith.call('GET', '/api/admin/events');
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.mustChange, true);
  assert.equal((await edith.call('POST', '/api/auth/password', { next: 'short' })).status, 400);
  assert.equal((await edith.call('POST', '/api/auth/password', { next: 'edith-new-password' })).status, 200);
  assert.equal((await edith.call('GET', '/api/admin/events')).status, 200);
});

test('organiser can add volunteers but not organisers, and cannot touch the owner', async () => {
  assert.equal((await edith.call('POST', '/api/admin/users', { name: 'X', email: 'x@example.test', role: 'organiser' })).status, 403);
  const r = await edith.call('POST', '/api/admin/users', { name: 'Vol', email: 'vol@example.test', role: 'volunteer', cohort: '2026/27' });
  assert.equal(r.status, 200);
  volPw = r.body.password;
  const users = (await edith.call('GET', '/api/admin/users')).body;
  const ownerRow = users.find((u) => u.role === 'owner');
  assert.equal((await edith.call('PUT', `/api/admin/users/${ownerRow.id}`, { active: false })).status, 403);
  assert.equal((await edith.call('DELETE', `/api/admin/users/${ownerRow.id}`)).status, 403);
  assert.equal((await owner.call('POST', '/api/admin/users', { name: 'Dup', email: 'VOL@example.test' })).status, 409);
});

test('volunteer edits content but cannot see accounts', async () => {
  vol = client();
  await vol.login('vol@example.test', volPw);
  await vol.call('POST', '/api/auth/password', { next: 'volunteer-password' });
  assert.equal((await vol.call('GET', '/api/admin/users')).status, 403);
  const e = await vol.call('POST', '/api/admin/events', { title: 'Hike in Müllerthal', kind: 'hike', starts_at: '2030-05-04T10:00', place: 'Berdorf', body: 'Come <script>alert(1)</script>' });
  assert.equal(e.status, 200);
  assert.equal(e.body.event.slug, '2030-05-04-hike-in-mullerthal');
  const page = await (await fetch(`${base}/events/${e.body.event.slug}`)).text();
  assert.ok(page.includes('Hike in Müllerthal'));
  assert.ok(!page.includes('<script>alert'), 'raw HTML in descriptions must be escaped');
  assert.equal((await vol.call('POST', '/api/admin/events', { title: 'Bad', starts_at: '2030-05-04T10:00', link_url: 'javascript:alert(1)' })).status, 400);
  assert.equal((await vol.call('POST', '/api/admin/events', { title: 'Bad', starts_at: '2030-05-04T10:00', ends_at: '2030-05-03T10:00' })).status, 400);
});

test('upcoming events appear on the site and in the calendar', async () => {
  const html = await (await fetch(`${base}/events`)).text();
  assert.ok(html.includes('Hike in Müllerthal'));
  const ics = await (await fetch(`${base}/calendar.ics`)).text();
  assert.ok(ics.includes('DTSTART;TZID=Europe/Luxembourg:20300504T100000'));
  assert.ok(ics.includes('SUMMARY:Hike in Müllerthal'));
});

test('pictures upload, show up and can be deleted', async () => {
  const png = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#a6d13a' } }).jpeg().toBuffer();
  const fd = new FormData();
  fd.append('files', new Blob([png], { type: 'image/jpeg' }), 'green.jpg');
  const up = await vol.call('POST', '/api/admin/media', fd);
  assert.equal(up.status, 200);
  const m = up.body[0];
  assert.equal(m.width, 1200);
  assert.equal((await fetch(base + m.thumb)).status, 200);
  const bad = new FormData();
  bad.append('files', new Blob([Buffer.from('not an image')], { type: 'image/jpeg' }), 'x.jpg');
  assert.equal((await vol.call('POST', '/api/admin/media', bad)).status, 400);
  const mo = await vol.call('POST', '/api/admin/moments', { title: 'Green day', date: '2030-05-04', kind: 'hike', photo_ids: [m.id] });
  assert.equal(mo.body.photos.length, 1);
  assert.equal((await vol.call('DELETE', `/api/admin/media/${m.id}`)).status, 200);
  const after = (await vol.call('GET', '/api/admin/moments')).body.find((x) => x.id === mo.body.id);
  assert.equal(after.photos.length, 0);
  assert.equal((await fetch(base + m.thumb)).status, 404);
});

test('page texts save and render, with links checked', async () => {
  const site = (await vol.call('GET', '/api/admin/settings')).body.site;
  assert.equal((await vol.call('PUT', '/api/admin/settings/site', { value: { ...site, instagram: 'ftp://x' } })).status, 400);
  assert.equal((await vol.call('PUT', '/api/admin/settings/site', { value: { ...site, headline: 'Hello <b>students</b>' } })).status, 200);
  const home = await (await fetch(base + '/')).text();
  assert.ok(home.includes('Hello &lt;b&gt;students&lt;/b&gt;'));
  assert.equal((await vol.call('PUT', '/api/admin/settings/_vapid', { value: {} })).status, 404);
});

test('switching off a year group signs those volunteers out', async () => {
  const r = await edith.call('POST', '/api/admin/users/deactivate-cohort', { cohort: '2026/27' });
  assert.equal(r.body.count, 1);
  assert.equal((await vol.call('GET', '/api/admin/events')).status, 401);
  assert.equal((await vol.login('vol@example.test', 'volunteer-password')).status, 401);
});

test('owner can remove the organiser; nobody can remove themselves', async () => {
  const users = (await owner.call('GET', '/api/admin/users')).body;
  const me = users.find((u) => u.role === 'owner');
  assert.equal((await owner.call('DELETE', `/api/admin/users/${me.id}`)).status, 400);
  const e = users.find((u) => u.role === 'organiser');
  assert.equal((await owner.call('DELETE', `/api/admin/users/${e.id}`)).status, 200);
});

test('push subscriptions are validated', async () => {
  const bad = await fetch(`${base}/api/push/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lisel': '1' }, body: JSON.stringify({ endpoint: 'http://evil' }) });
  assert.equal(bad.status, 400);
  const key = await (await fetch(`${base}/api/push/key`)).json();
  assert.ok(key.key.length > 40);
});

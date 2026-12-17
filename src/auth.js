import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { config } from './config.js';

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 30;
export const COOKIE = 'lisel_session';

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(pw, stored) {
  const [alg, salt, key] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !key) return false;
  const want = Buffer.from(key, 'base64');
  const got = await scrypt(pw, Buffer.from(salt, 'base64'), want.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(want, got);
}

// Readable temporary password: three short words of letters plus digits.
export function tempPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyz';
  const part = (n) => Array.from(crypto.randomBytes(n), (b) => abc[b % abc.length]).join('');
  return `${part(4)}-${part(4)}-${crypto.randomInt(1000, 9999)}`;
}

export function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 10) return 'Use at least 10 characters.';
  if (pw.length > 200) return 'That password is too long.';
  return null;
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

export function createSession(q, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  q.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha(token), userId, expires);
  return token;
}

export function cookieHeader(token, maxAgeDays = SESSION_DAYS) {
  const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${Math.round(maxAgeDays * 86400)}`];
  if (config.secureCookies) parts.push('Secure');
  return parts.join('; ');
}

export function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function sessionUser(q, req) {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const row = q.get(`SELECT u.*, s.token_hash FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`, sha(token), new Date().toISOString());
  return row || null;
}

export function destroySession(q, req) {
  const token = readCookie(req, COOKIE);
  if (token) q.run('DELETE FROM sessions WHERE token_hash = ?', sha(token));
}

// Brute-force brake: at most 8 failed logins per IP and per address in 15 minutes.
const failures = new Map();
const WINDOW = 15 * 60 * 1000;
export function loginBlocked(keys) {
  const now = Date.now();
  return keys.some((k) => (failures.get(k) || []).filter((t) => now - t < WINDOW).length >= 8);
}
export function noteFailure(keys) {
  const now = Date.now();
  for (const k of keys) failures.set(k, [...(failures.get(k) || []).filter((t) => now - t < WINDOW), now]);
}

export const ROLE_RANK = { volunteer: 1, organiser: 2, owner: 3 };
export const isManager = (u) => u && (u.role === 'owner' || u.role === 'organiser');

// Who may create/edit/remove whom.
//  owner     → everyone except themselves being demoted/removed
//  organiser → volunteers only
export function canManage(actor, target) {
  if (!isManager(actor)) return false;
  if (actor.role === 'owner') return target.role !== 'owner' || target.id === actor.id;
  return target.role === 'volunteer';
}
export function canAssignRole(actor, role) {
  if (actor.role === 'owner') return role === 'organiser' || role === 'volunteer';
  if (actor.role === 'organiser') return role === 'volunteer';
  return false;
}

export function publicUser(u) {
  return { id: u.id, email: u.email, name: u.name, role: u.role, cohort: u.cohort, active: !!u.active, mustChange: !!u.must_change, lastLogin: u.last_login, createdAt: u.created_at };
}

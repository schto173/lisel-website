import { config } from './config.js';

export const KINDS = {
  friday: { label: 'Friday evening', plural: 'Friday evenings' },
  hike: { label: 'Hike', plural: 'Hikes' },
  trip: { label: 'Trip', plural: 'Trips' },
  visit: { label: 'Visit', plural: 'Visits' },
  talk: { label: 'Lisel Talk', plural: 'Lisel Talks' },
  special: { label: 'Special', plural: 'Specials' },
};
export const kindLabel = (k) => KINDS[k]?.label || 'Event';

export function slugify(s) {
  return String(s).toLowerCase().replace(/ł/g, 'l').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'event';
}

// Unique slug: "2026-12-18-christmas-quiz", with -2, -3 if needed.
export function slugFor(q, title, start, exceptId = 0) {
  const base = `${String(start).slice(0, 10)}-${slugify(title)}`;
  let slug = base;
  for (let n = 2; q.get('SELECT 1 FROM events WHERE slug = ? AND id != ?', slug, exceptId); n++) slug = `${base}-${n}`;
  return slug;
}

// Current wall-clock time in Luxembourg as "YYYY-MM-DDTHH:MM", comparable with stored event times.
export function nowLocal(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: config.timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

// When does an event stop counting as "coming up"? Its end, or the end of its start day.
export const effectiveEnd = (e) => e.ends_at || `${e.starts_at.slice(0, 10)}T23:59`;

const asDate = (s) => new Date(`${s.slice(0, 10)}T12:00:00Z`);
const fmt = (opts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...opts });
export const dayName = (s) => fmt({ weekday: 'long' }).format(asDate(s));
export const dayShort = (s) => fmt({ weekday: 'short' }).format(asDate(s));
export const dayNum = (s) => String(Number(s.slice(8, 10)));
export const monthShort = (s) => fmt({ month: 'short' }).format(asDate(s));
export const monthYear = (s) => fmt({ month: 'long', year: 'numeric' }).format(asDate(s));
export const longDate = (s) => fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(asDate(s));
export const time = (s) => (s && s.length >= 16 && s.slice(11, 16) !== '00:00' ? s.slice(11, 16) : '');

export function whenText(e) {
  const start = e.starts_at;
  const end = e.ends_at;
  if (end && end.slice(0, 10) !== start.slice(0, 10)) {
    const sameYear = start.slice(0, 4) === end.slice(0, 4);
    const a = fmt({ day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) }).format(asDate(start));
    return `${a} – ${fmt({ day: 'numeric', month: 'long', year: 'numeric' }).format(asDate(end))}`;
  }
  const t1 = time(start);
  const t2 = end ? time(end) : '';
  return `${longDate(start)}${t1 ? `, ${t1}${t2 ? `–${t2}` : ''}` : ''}`;
}

// "today", "tomorrow", "in 5 days", or null when further out than two weeks.
export function relativeDay(s, now = nowLocal()) {
  const d = Math.round((asDate(s) - asDate(now)) / 864e5);
  if (d < 0) return null;
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d < 14) return `In ${d} days`;
  return null;
}

export const absUrl = (p) => `${config.publicUrl}${p}`;

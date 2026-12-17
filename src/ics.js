// iCalendar output so people can add one event, or subscribe to all of them.
import { absUrl, effectiveEnd } from './util.js';

const TZ = `BEGIN:VTIMEZONE
TZID:Europe/Luxembourg
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`;

const escText = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const local = (s) => s.replace(/[-:]/g, '').slice(0, 13) + '00';
const dateOnly = (s) => s.slice(0, 10).replace(/-/g, '');

// Lines longer than 75 octets must be folded.
function fold(line) {
  const bytes = Buffer.from(line);
  if (bytes.length <= 75) return line;
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
    cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}

function vevent(e, stamp) {
  const allDay = e.starts_at.slice(11, 16) === '00:00' && (!e.ends_at || e.ends_at.slice(11, 16) === '23:59');
  const lines = ['BEGIN:VEVENT', `UID:event-${e.id}@lisel.lu`, `DTSTAMP:${stamp}`];
  if (allDay) {
    const end = new Date(`${effectiveEnd(e).slice(0, 10)}T12:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${dateOnly(e.starts_at)}`, `DTEND;VALUE=DATE:${end.toISOString().slice(0, 10).replace(/-/g, '')}`);
  } else {
    lines.push(`DTSTART;TZID=Europe/Luxembourg:${local(e.starts_at)}`);
    // Without an end time, assume three hours.
    let end = e.ends_at;
    if (!end) {
      const d = new Date(`${e.starts_at}:00Z`);
      d.setUTCHours(d.getUTCHours() + 3);
      end = d.toISOString().slice(0, 16);
    }
    lines.push(`DTEND;TZID=Europe/Luxembourg:${local(end)}`);
  }
  const desc = [e.body, e.meeting, e.bring && `Bring: ${e.bring}`, absUrl(`/events/${e.slug}`)].filter(Boolean).join('\n\n');
  lines.push(`SUMMARY:${escText(e.title)}`, `DESCRIPTION:${escText(desc)}`, `URL:${absUrl(`/events/${e.slug}`)}`);
  if (e.place) lines.push(`LOCATION:${escText(e.place)}`);
  lines.push('END:VEVENT');
  return lines;
}

export function calendar(events, name = 'LISEL') {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LISEL asbl//Events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escText(name)}`, 'X-WR-TIMEZONE:Europe/Luxembourg', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', ...TZ.split('\n'),
    ...events.flatMap((e) => vevent(e, stamp)), 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}

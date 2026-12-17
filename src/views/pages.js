import { html, md, raw } from '../html.js';
import { img, urlFor } from '../media.js';
import { icon, layout } from './layout.js';
import { KINDS, kindLabel, dayShort, dayNum, monthShort, monthYear, time, whenText, relativeDay, absUrl } from '../util.js';

const tel = (p) => p.replace(/[^\d+]/g, '');

// ---------- shared pieces ----------

export function ticket(e, { big = false, now } = {}) {
  const multi = e.ends_at && e.ends_at.slice(0, 10) !== e.starts_at.slice(0, 10);
  const t1 = time(e.starts_at);
  const t2 = e.ends_at && !multi ? time(e.ends_at) : '';
  const soon = relativeDay(e.starts_at, now);
  const running = now && e.starts_at <= now;
  return html`<a class="ticket k-${e.kind} ${big ? 'ticket-big' : ''}" href="/events/${e.slug}">
  <span class="stub" aria-hidden="true"><span class="stub-day">${dayShort(e.starts_at)}</span><span class="stub-num">${dayNum(e.starts_at)}</span><span class="stub-mon">${monthShort(e.starts_at)}</span></span>
  <span class="tk-body">
    <span class="tk-meta"><span class="tag">${kindLabel(e.kind)}</span>${running ? html`<span class="soon">Happening now</span>` : soon ? html`<span class="soon">${soon}</span>` : ''}</span>
    <span class="tk-title">${e.title}</span>
    <span class="tk-line">
      <span class="sr">${whenText(e)}</span>
      ${multi ? html`<span aria-hidden="true">${icon('calendar')}${whenText(e)}</span>` : t1 ? html`<span aria-hidden="true">${icon('clock')}${t1}${t2 ? html`–${t2}` : ''}</span>` : ''}
      ${e.place ? html`<span>${icon('pin')}${e.place.split(',')[0]}</span>` : ''}
    </span>
  </span>
</a>`;
}

const pageHead = (title, lead, extra = '') => html`<header class="page-head"><h1>${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ''}${extra}</header>`;

function momentTile(m, photos) {
  const cover = photos[0];
  if (!cover) return '';
  const data = JSON.stringify(photos.map((p) => ({ src: urlFor(p.name, 1600), w: p.width, h: p.height, alt: p.alt })));
  return html`<figure class="moment k-${m.kind}">
  <button type="button" class="moment-open" data-gallery="${data}" data-title="${m.title}" aria-label="Open photos: ${m.title}">
    ${img(cover, { sizes: '(min-width: 900px) 25vw, 50vw', alt: '' })}
    ${photos.length > 1 ? html`<span class="moment-count">${photos.length} photos</span>` : ''}
  </button>
  <figcaption><strong>${m.title}</strong><span>${monthYear(m.date)}</span></figcaption>
</figure>`;
}

// ---------- home ----------

export function homePage({ site, weekly, pillars, upcoming, moments, momentPhotos, hero, help, now }) {
  const [next, ...rest] = upcoming;
  const body = html`
<section class="hero">
  <div class="hero-copy">
    <h1>${site.headline}</h1>
    <p class="lead">${site.intro}</p>
    <p class="actions">
      <a class="btn btn-ink" href="/events">See what’s on</a>
      <a class="btn" href="#friday">Come on Friday</a>
    </p>
  </div>
  <div class="hero-visual">
    ${hero ? img(hero, { sizes: '(min-width: 900px) 50vw, 100vw', cls: 'hero-photo', eager: true }) : ''}
    ${next ? html`<div class="next-up"><p class="next-label">Next up</p>${ticket(next, { big: true, now })}</div>` : ''}
  </div>
</section>

<section class="friday" id="friday">
  <div class="friday-sign" aria-hidden="true"><span>Fri</span><span class="friday-time">19:00</span></div>
  <div class="friday-copy">
    <h2>${weekly.title}</h2>
    <p class="friday-when">${weekly.when}</p>
    <p>${weekly.text}</p>
    <p class="muted">${weekly.note} ${icon('pin')} ${site.address.split('\n')[0]}</p>
  </div>
</section>

${rest.length ? html`<section class="block">
  <div class="block-head"><h2>Coming up</h2><a class="more" href="/events">All events</a></div>
  <div class="tickets">${rest.slice(0, 4).map((e) => ticket(e, { now }))}</div>
</section>` : ''}

<section class="block what" id="what">
  <div class="block-head"><h2>What we do</h2></div>
  <ul class="pillars">
    ${pillars.map((p) => html`<li class="pillar k-${p.kind}"><span class="dot" aria-hidden="true"></span><div><h3>${p.title}</h3><p>${p.text}</p></div></li>`)}
  </ul>
</section>

${moments.length ? html`<section class="block">
  <div class="block-head"><h2>Moments</h2><a class="more" href="/moments">All moments</a></div>
  <div class="strip">${moments.map((m) => momentTile(m, momentPhotos(m)))}</div>
  ${site.instagram ? html`<p class="muted">More photos every week on <a href="${site.instagram}" rel="noopener" target="_blank">Instagram</a>.</p>` : ''}
</section>` : ''}

<section class="block involve">
  <div class="involve-card">
    <h2>Lend a hand</h2>
    <p>Lead a hike, cook on a Friday, offer a language tandem. You don’t need to be a student to be part of LISEL.</p>
    <a class="btn" href="/get-involved">Ways to help</a>
  </div>
  <div class="involve-card">
    <h2>Support the students</h2>
    <p>${help.donate}</p>
    <a class="btn" href="/get-involved#donate">Donate</a>
  </div>
</section>

<section class="block app-cta">
  <div>
    <h2>LISEL on your phone</h2>
    <p>Add LISEL to your home screen and get a notification when a new event is announced.</p>
  </div>
  <a class="btn btn-ink" href="/app">${icon('phone')}Get the app</a>
</section>`;
  return layout({ title: '', path: '/', body, site, og: hero ? absUrl(urlFor(hero.name, 1600)) : null });
}

// ---------- events ----------

export function eventsPage({ site, upcoming, past, kind, now }) {
  const kinds = Object.entries(KINDS).filter(([k]) => k !== 'visit');
  const body = html`
${pageHead('What’s on', 'Friday evenings, hikes, trips and talks. Everyone is welcome.')}
<nav class="chips" aria-label="Filter by type">
  <a href="/events" ${!kind ? html`aria-current="true"` : ''}>Everything</a>
  ${kinds.map(([k, v]) => html`<a class="k-${k}" href="/events?kind=${k}" ${kind === k ? html`aria-current="true"` : ''}>${v.plural}</a>`)}
</nav>
<section class="block">
  ${upcoming.length
    ? html`<div class="tickets">${upcoming.map((e) => ticket(e, { now }))}</div>`
    : html`<div class="empty"><p><strong>Nothing announced here yet.</strong></p><p>New dates usually appear a few days ahead. Get the app to hear about them first, or come by on Friday evening.</p><p><a class="btn" href="/app">${icon('bell')}Get notified</a></p></div>`}
  <p class="cal-links">
    <a class="btn btn-quiet" href="${site.calendarWebcal}">${icon('calendar')}Subscribe in your calendar</a>
  </p>
</section>
${past.length ? html`<section class="block">
  <div class="block-head"><h2>Recently</h2><a class="more" href="/moments">Photos in Moments</a></div>
  <ul class="past">${past.map((e) => html`<li class="k-${e.kind}"><a href="/events/${e.slug}"><span class="past-date">${dayNum(e.starts_at)} ${monthShort(e.starts_at)}</span><span class="past-title">${e.title}</span><span class="tag">${kindLabel(e.kind)}</span></a></li>`)}</ul>
</section>` : ''}`;
  return layout({ title: 'What’s on', path: '/events', body, site, description: 'Upcoming LISEL events: Friday evenings, hikes, trips and talks for students in Luxembourg.' });
}

export function eventPage({ site, e, image, now }) {
  const isPast = (e.ends_at || `${e.starts_at.slice(0, 10)}T23:59`) < now;
  const meeting = e.meeting.split('\n').map((s) => s.trim()).filter(Boolean);
  const body = html`
<article class="event k-${e.kind}">
  <p class="back"><a href="/events">${icon('arrowLeft')}All events</a></p>
  <div class="event-grid">
    <div class="event-main">
      <p class="tk-meta"><span class="tag">${kindLabel(e.kind)}</span>${isPast ? html`<span class="soon past-flag">This has already happened</span>` : relativeDay(e.starts_at, now) ? html`<span class="soon">${relativeDay(e.starts_at, now)}</span>` : ''}</p>
      <h1>${e.title}</h1>
      <dl class="facts">
        <div>${icon('calendar')}<dt>When</dt><dd>${whenText(e)}</dd></div>
        ${e.place ? html`<div>${icon('pin')}<dt>Where</dt><dd>${e.place}</dd></div>` : ''}
        ${meeting.length ? html`<div>${icon('clock')}<dt>Getting there</dt><dd><ul>${meeting.map((m) => html`<li>${m}</li>`)}</ul></dd></div>` : ''}
        ${e.bring ? html`<div>${icon('bag')}<dt>Bring</dt><dd>${e.bring}</dd></div>` : ''}
      </dl>
      <div class="prose">${md(e.body)}</div>
      <p class="actions">
        ${e.link_url ? html`<a class="btn btn-ink" href="${e.link_url}" rel="noopener" target="_blank">${icon('external')}${e.link_label || 'More information'}</a>` : ''}
        ${!isPast ? html`<a class="btn" href="/events/${e.slug}.ics">${icon('plus')}Add to calendar</a>` : ''}
        <button class="btn btn-quiet" type="button" data-share="${absUrl(`/events/${e.slug}`)}" data-share-title="${e.title}" hidden>${icon('share')}Share</button>
      </p>
    </div>
    ${image ? html`<figure class="poster">${img(image, { sizes: '(min-width: 900px) 420px, 100vw', eager: true })}</figure>` : ''}
  </div>
</article>`;
  return layout({ title: e.title, path: '/events', body, site, description: `${whenText(e)}${e.place ? ` · ${e.place}` : ''}. ${e.body.slice(0, 140)}`, og: image ? absUrl(urlFor(image.name, 960)) : null });
}

// ---------- moments ----------

export function momentsPage({ site, moments, momentPhotos }) {
  const years = new Map();
  for (const m of moments) {
    const y = m.date.slice(0, 4);
    if (!years.has(y)) years.set(y, []);
    years.get(y).push(m);
  }
  const body = html`
${pageHead('Moments', 'A look back at hikes, trips and evenings together.', site.instagram ? html`<p><a class="btn" href="${site.instagram}" rel="noopener" target="_blank">${icon('instagram')}Follow us on Instagram</a></p>` : '')}
${[...years].map(([y, list]) => html`<section class="block"><h2 class="year">${y}</h2><div class="moments">${list.map((m) => momentTile(m, momentPhotos(m)))}</div></section>`)}`;
  return layout({ title: 'Moments', path: '/moments', body, site, description: 'Photos from LISEL hikes, trips and Friday evenings.' });
}

// ---------- about ----------

export function aboutPage({ site, about, team, board, orgs, partners, photo }) {
  const person = (p) => html`<li class="person">${p.photo ? img(p.photo, { sizes: '160px', alt: '' }) : html`<span class="person-blank" aria-hidden="true">${p.name[0]}</span>`}<div><strong>${p.name}</strong><span>${p.role}</span></div></li>`;
  const body = html`
${pageHead('About LISEL', about.lead)}
<section class="block about-grid">
  <div class="prose">${md(about.body)}</div>
  <aside class="about-facts">
    <dl>
      <div><dt>Since</dt><dd>June 2006</dd></div>
      <div><dt>Every Friday</dt><dd>19:00 – 22:00</dd></div>
      <div><dt>Most weekends</dt><dd>Hikes and trips</dd></div>
      <div><dt>For</dt><dd>Students of every origin, age and belief</dd></div>
    </dl>
  </aside>
</section>
${team.length ? html`<section class="block"><h2>The team</h2><ul class="people">${team.map(person)}</ul></section>` : ''}
${board.length ? html`<section class="block"><h2>Board of directors</h2><ul class="people people-small">${board.map(person)}</ul></section>` : ''}
${orgs.length ? html`<section class="block"><h2>Our member organisations</h2>
  <ul class="orgs">${orgs.map((o) => html`<li>${o.url ? html`<a href="${o.url}" rel="noopener" target="_blank">${o.name}</a>` : html`<strong>${o.name}</strong>`}<span>${o.text}</span></li>`)}</ul>
</section>` : ''}
${partners.length ? html`<section class="block"><h2>Supported by</h2>
  <p class="partners">${partners.map((p, i) => html`${i ? ', ' : ''}<a href="${p.url}" rel="noopener" target="_blank">${p.name}</a>`)}</p>
</section>` : ''}`;
  return layout({ title: 'About us', path: '/about', body, site, og: photo ? absUrl(urlFor(photo.name, 960)) : null });
}

// ---------- get involved ----------

export function involvedPage({ site, help, qr }) {
  const body = html`
${pageHead('Get involved', 'LISEL runs on people who give a little time, a recipe, a route or a donation.')}
<section class="block involve-grid">
  <div class="involve-step k-friday">
    <h2>Come along</h2>
    <p>The easiest way in: drop by on a Friday evening, from 19:00. No registration, no fee. Bring a friend if you like.</p>
    <p><a href="/events">See what’s on</a></p>
  </div>
  <div class="involve-step k-hike">
    <h2>Volunteer</h2>
    <div class="prose">${md(help.volunteer)}</div>
    <p><a href="mailto:${site.email}?subject=${encodeURIComponent('I would like to volunteer')}">Write to ${site.email}</a></p>
  </div>
</section>
<section class="block donate" id="donate">
  <div>
    <h2>Donate</h2>
    <p>${help.donate}</p>
    <dl class="bank">
      <div><dt>Account holder</dt><dd>LISEL asbl</dd></div>
      <div><dt>IBAN</dt><dd><code>${help.iban}</code> <button class="copy" type="button" data-copy="${help.iban.replace(/\s/g, '')}">Copy</button></dd></div>
      <div><dt>BIC</dt><dd><code>${help.bic}</code></dd></div>
    </dl>
  </div>
  ${qr ? html`<figure class="qr">${img(qr, { sizes: '220px' })}<figcaption>Or scan with the Wero app</figcaption></figure>` : ''}
</section>`;
  return layout({ title: 'Get involved', path: '/get-involved', body, site });
}

// ---------- contact ----------

export function contactPage({ site }) {
  const socials = [['instagram', site.instagram, 'Instagram'], ['facebook', site.facebook, 'Facebook'], ['whatsapp', site.whatsapp, 'WhatsApp community'], ['linkedin', site.linkedin, 'LinkedIn']].filter(([, u]) => u);
  const body = html`
${pageHead('Visit us', 'We’re in the centre of Luxembourg City, a few minutes’ walk from the old town.')}
<section class="block contact-grid">
  <div class="contact-card">
    <h2>${icon('pin')}Address</h2>
    <p class="pre">${site.address}</p>
    ${site.mapUrl ? html`<p><a href="${site.mapUrl}" rel="noopener" target="_blank">Open in a map</a></p>` : ''}
  </div>
  <div class="contact-card">
    <h2>${icon('clock')}Opening hours</h2>
    <dl class="hours">${site.hours.map((h) => html`<dt>${h.day}</dt><dd>${h.time}</dd>`)}</dl>
  </div>
  <div class="contact-card">
    <h2>${icon('phone')}Call or write</h2>
    <ul class="plain">
      ${site.phones.map((p) => html`<li><a href="tel:${tel(p)}">${p}</a></li>`)}
      <li><a href="mailto:${site.email}">${site.email}</a></li>
    </ul>
  </div>
  <div class="contact-card">
    <h2>${icon('heart')}Social media</h2>
    <ul class="plain">${socials.map(([k, u, label]) => html`<li><a href="${u}" rel="noopener" target="_blank">${icon(k)}${label}</a></li>`)}</ul>
  </div>
</section>`;
  return layout({ title: 'Contact', path: '/contact', body, site, description: `${site.address.replace(/\n/g, ', ')} · ${site.email}` });
}

// ---------- app ----------

export function appPage({ site }) {
  const body = html`
${pageHead('LISEL on your phone', 'No app store needed. Add this site to your home screen and it works like an app, even with a weak connection.')}
<section class="block app-grid">
  <div class="app-step">
    <h2>1. Install</h2>
    <p class="install-ready" hidden><button class="btn btn-ink" type="button" data-install-button>${icon('phone')}Install LISEL</button></p>
    <p class="install-done" hidden><strong>LISEL is installed.</strong> You can open it from your home screen.</p>
    <div class="install-help">
      <p><strong>iPhone and iPad:</strong> open this page in Safari, tap the Share button, then <em>Add to Home Screen</em>.</p>
      <p><strong>Android:</strong> open this page in Chrome, tap the ⋮ menu, then <em>Install app</em> or <em>Add to Home screen</em>.</p>
      <p><strong>Computer:</strong> in Chrome or Edge, click the install icon at the right of the address bar.</p>
    </div>
  </div>
  <div class="app-step">
    <h2>2. Get notified</h2>
    <p>We send a notification when a new event is announced. Nothing else, and you can switch it off any time.</p>
    <p><button class="btn" type="button" data-push hidden>${icon('bell')}<span>Turn on notifications</span></button></p>
    <p class="push-note muted" data-push-note>On iPhone, notifications work once LISEL is installed on your home screen.</p>
  </div>
  <div class="app-step">
    <h2>3. Or use your calendar</h2>
    <p>Subscribe once and every LISEL event shows up in your phone’s calendar.</p>
    <p><a class="btn" href="${site.calendarWebcal}">${icon('calendar')}Subscribe to the calendar</a></p>
    <p class="muted">Calendar address: <code>${absUrl('/calendar.ics')}</code></p>
  </div>
</section>`;
  return layout({ title: 'Get the app', path: '/app', body, site });
}

export function offlinePage({ site }) {
  return layout({ title: 'Offline', path: '/offline', site, noindex: true, body: html`${pageHead('You’re offline', 'This page isn’t saved on your phone yet. Pages you have opened before still work. Try again when you have a connection.')}<p class="block"><a class="btn" href="/">Back to the start</a></p>` });
}

export function notFoundPage({ site }) {
  return layout({ title: 'Page not found', path: '/404', site, noindex: true, body: html`${pageHead('We couldn’t find that page', 'It may have moved when we rebuilt the website.')}<p class="block actions"><a class="btn btn-ink" href="/">Go to the start</a> <a class="btn" href="/events">See what’s on</a></p>` });
}

export { raw };

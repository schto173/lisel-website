import { html, raw } from '../html.js';
import { ASSET_VERSION } from '../assets.js';

const NAV = [
  ['/events', 'What’s on', 'calendar'],
  ['/moments', 'Moments', 'camera'],
  ['/about', 'About us', 'people'],
  ['/get-involved', 'Get involved', 'heart'],
  ['/contact', 'Contact', 'pin'],
];

export const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  camera: '<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c.6-3.6 3-5.5 6-5.5s5.4 1.9 6 5.5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16.5 14.6c2.5.2 4 1.9 4.5 4.9"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  bag: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="m8.2 10.8 7-3.6M8.2 13.2l7 3.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>',
  facebook: '<path d="M14.5 8.5H17V5h-2.5A3.5 3.5 0 0 0 11 8.5V11H8.5v3.5H11V21h3.5v-6.5H17l.5-3.5h-3V9a.5.5 0 0 1 .5-.5z"/>',
  linkedin: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 10.5V16M8 8v.01M11.5 16v-5.5M11.5 13c0-1.6 1-2.5 2.3-2.5s2.2.9 2.2 2.5v3"/>',
  whatsapp: '<path d="M4 20l1.2-3.8A8.3 8.3 0 1 1 8 19z"/><path d="M9 9.2c.3 2.6 2.2 4.6 5 5.4l1.2-1.2-1.8-1-.8.7a4.5 4.5 0 0 1-2.4-2.4l.7-.8-1-1.8z"/>',
};

export const icon = (name, cls = 'ico') => html`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${raw(ICONS[name] || '')}</svg>`;

// The LISEL wordmark, drawn in type: the "i" is the lime sign from the logo.
export const wordmark = (cls = '') => html`<span class="wordmark ${cls}" aria-label="LISEL"><span aria-hidden="true">l</span><span class="wm-i" aria-hidden="true"><span class="wm-sign"></span><span class="wm-stem"></span></span><span aria-hidden="true">sel</span></span>`;

export function layout({ title, description = '', path = '/', body, site, og = null, noindex = false }) {
  const fullTitle = title ? `${title} · LISEL` : 'LISEL · Students from everywhere, at home in Luxembourg';
  const current = (href) => (href === '/' ? path === '/' : path.startsWith(href));
  const v = ASSET_VERSION;
  const socials = [['instagram', site.instagram, 'Instagram'], ['facebook', site.facebook, 'Facebook'], ['whatsapp', site.whatsapp, 'WhatsApp community'], ['linkedin', site.linkedin, 'LinkedIn']].filter(([, u]) => u);
  return html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${fullTitle}</title>
<meta name="description" content="${description || site.intro}">
${noindex ? html`<meta name="robots" content="noindex">` : ''}
<meta name="theme-color" content="#ffffff">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="alternate" type="text/calendar" title="LISEL events" href="/calendar.ics">
<meta property="og:site_name" content="LISEL">
<meta property="og:title" content="${title || site.headline}">
<meta property="og:description" content="${description || site.intro}">
${og ? html`<meta property="og:image" content="${og}">` : ''}
<link rel="preload" href="/fonts/bricolage-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css?v=${v}">
<script src="/assets/app.js?v=${v}" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="top-in">
    <a class="brand" href="/" aria-label="LISEL home">${wordmark()}</a>
    <nav class="nav" aria-label="Main">
      ${NAV.map(([href, label]) => html`<a href="${href}" ${current(href) ? html`aria-current="page"` : ''}>${label}</a>`)}
    </nav>
    <a class="pill pill-app" href="/app" data-install>${icon('phone')}<span>Get the app</span></a>
  </div>
</header>
<main id="main">
${body}
</main>
<dialog class="lightbox" aria-label="Photos">
  <form method="dialog"><button class="lb-close" aria-label="Close">×</button></form>
  <p class="lb-title"></p>
  <div class="lb-photos"></div>
</dialog>
<footer class="foot">
  <div class="foot-in">
    <div class="foot-brand">
      ${wordmark('wm-big')}
      <p>${site.longName}</p>
    </div>
    <div>
      <h2>Find us</h2>
      <p class="pre">${site.address}</p>
      <p><a href="mailto:${site.email}">${site.email}</a><br>${site.phones[0] ? html`<a href="tel:${site.phones[0].replace(/\s/g, '')}">${site.phones[0]}</a>` : ''}</p>
    </div>
    <div>
      <h2>Office hours</h2>
      <dl class="hours">${site.hours.map((h) => html`<dt>${h.day}</dt><dd>${h.time}</dd>`)}</dl>
    </div>
    <div>
      <h2>Follow along</h2>
      <ul class="social">${socials.map(([k, u, label]) => html`<li><a href="${u}" rel="noopener" target="_blank">${icon(k)}${label}</a></li>`)}</ul>
    </div>
  </div>
  <div class="foot-base">
    <span>LISEL asbl · non-profit since 2006</span>
    <a href="/admin/">Volunteer login</a>
  </div>
</footer>
<nav class="tabbar" aria-label="App">
  <a href="/" ${path === '/' ? html`aria-current="page"` : ''}>${icon('home')}<span>Home</span></a>
  ${NAV.slice(0, 3).map(([href, label, ico]) => html`<a href="${href}" ${current(href) ? html`aria-current="page"` : ''}>${icon(ico)}<span>${label.replace('About us', 'About')}</span></a>`)}
  <a href="/contact" ${current('/contact') || current('/get-involved') || current('/app') ? html`aria-current="page"` : ''}>${icon('pin')}<span>Visit</span></a>
</nav>
</body>
</html>`;
}

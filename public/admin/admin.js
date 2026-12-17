// LISEL volunteer area: a small CMS for events, moments, people, page texts,
// pictures and volunteer accounts. Plain DOM, no build step.

// ---------- tiny helpers ----------
const $ = (s, el = document) => el.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden' || k === 'required' || k === 'multiple') el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
const app = () => $('#app');
const toast = (msg) => {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2800);
};
const fmtDate = (s) => (s ? new Date(`${s.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
const fmtWhen = (s) => (s ? `${fmtDate(s)}${s.slice(11, 16) && s.slice(11, 16) !== '00:00' ? `, ${s.slice(11, 16)}` : ''}` : '');
const fmtAgo = (s) => (s ? new Date(`${s.replace(' ', 'T')}Z`).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never');
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const academicYear = () => { const d = new Date(); const y = d.getFullYear(); return d.getMonth() >= 7 ? `${y}/${String(y + 1).slice(2)}` : `${y - 1}/${String(y).slice(2)}`; };

class ApiError extends Error {}
async function api(method, path, body) {
  const opts = { method, headers: { 'X-Lisel': '1' } };
  if (body instanceof FormData) opts.body = body;
  else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  let res;
  try { res = await fetch(`/api${path}`, opts); } catch { throw new ApiError('No connection to the server. Check your internet and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') { state.me = null; render(); throw new ApiError(data.error || 'Please sign in again.'); }
  if (res.status === 403 && data.mustChange) { state.me.mustChange = true; render(); throw new ApiError(data.error); }
  if (!res.ok) throw new ApiError(data.error || `The server answered ${res.status}.`);
  return data;
}

// Run an action from a button: disables it, shows errors inline.
async function act(btn, errBox, fn) {
  if (btn) btn.disabled = true;
  if (errBox) errBox.replaceChildren();
  try { return await fn(); } catch (e) {
    if (errBox) errBox.replaceChildren(h('p', { class: 'error' }, e.message)); else toast(e.message);
  } finally { if (btn) btn.disabled = false; }
}

const state = { me: null, kinds: {}, media: null };
const isManager = () => state.me && (state.me.role === 'owner' || state.me.role === 'organiser');
const ROLE_NAMES = { owner: 'Site owner', organiser: 'Organiser', volunteer: 'Volunteer' };
const kindOptions = (current) => Object.entries(state.kinds).map(([k, v]) => h('option', { value: k, selected: k === current }, v.label));

// ---------- fields ----------
const field = (label, input, hint) => h('label', { class: 'f' }, label, hint ? h('span', { class: 'hint' }, hint) : null, input);
const text = (name, value = '', attrs = {}) => h('input', { type: 'text', name, value, ...attrs });
const area = (name, value = '', attrs = {}) => h('textarea', { name, ...attrs }, value);

async function mediaLib(force = false) {
  if (!state.media || force) state.media = await api('GET', '/admin/media');
  return state.media;
}
const mediaById = (id) => state.media?.find((m) => m.id === id) || null;

// One picture, with "Choose" and "Remove".
function imageField(current, onChange, { label = 'Choose picture' } = {}) {
  let value = current;
  const box = h('div', { class: 'picked' });
  const draw = () => {
    box.replaceChildren(
      value ? h('figure', {}, h('img', { src: value.thumb, alt: value.alt || '' })) : h('span', { class: 'muted' }, 'No picture'),
      h('button', { type: 'button', class: 'btn btn-small', onclick: async () => { const [m] = (await pickMedia({ multiple: false })) || []; if (m) { value = m; onChange(m); draw(); } } }, value ? 'Change' : label),
      value ? h('button', { type: 'button', class: 'link', onclick: () => { value = null; onChange(null); draw(); } }, 'Remove') : null,
    );
  };
  draw();
  return box;
}

// Several pictures in order (for moments).
function galleryField(list, onChange) {
  let items = [...list];
  const box = h('div', { class: 'picked' });
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]]; onChange(items); draw(); };
  const draw = () => {
    box.replaceChildren(
      ...items.map((m, i) => h('figure', {},
        h('img', { src: m.thumb, alt: m.alt || '' }),
        h('button', { type: 'button', class: 'x', 'aria-label': 'Remove picture', onclick: () => { items.splice(i, 1); onChange(items); draw(); } }, '×'),
        h('div', { class: 'order' },
          h('button', { type: 'button', class: 'btn btn-small', 'aria-label': 'Move left', disabled: i === 0, onclick: () => move(i, -1) }, '←'),
          h('button', { type: 'button', class: 'btn btn-small', 'aria-label': 'Move right', disabled: i === items.length - 1, onclick: () => move(i, 1) }, '→')))),
      h('button', { type: 'button', class: 'btn', onclick: async () => {
        const picked = await pickMedia({ multiple: true, exclude: items.map((m) => m.id) });
        if (picked?.length) { items = [...items, ...picked].slice(0, 12); onChange(items); draw(); }
      } }, '+ Add pictures'),
    );
  };
  draw();
  return box;
}

// Upload area used by the picker and the Pictures page.
function uploader(onDone) {
  const input = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr', id: `up${Math.random().toString(36).slice(2)}` });
  const status = h('p', { class: 'small muted' });
  const err = h('div');
  const send = async (files) => {
    if (!files.length) return;
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    status.textContent = `Uploading ${files.length} picture${files.length > 1 ? 's' : ''}…`;
    await act(null, err, async () => {
      const added = await api('POST', '/admin/media', fd);
      await mediaLib(true);
      toast(`${added.length} picture${added.length > 1 ? 's' : ''} uploaded`);
      onDone(added);
    });
    status.textContent = '';
    input.value = '';
  };
  input.addEventListener('change', () => send([...input.files]));
  const drop = h('div', { class: 'drop' },
    h('p', {}, 'Drag pictures here, or ', h('label', { for: input.id, class: 'link' }, 'choose from your device'), '.'),
    h('p', { class: 'small' }, 'JPG, PNG, WebP or HEIC, up to 20 MB each. They are resized automatically.'),
    input, status, err);
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); send([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))); });
  return drop;
}

// Modal picture library. Resolves to the chosen pictures, or null.
function pickMedia({ multiple = false, exclude = [] } = {}) {
  return new Promise(async (resolve) => {
    const chosen = new Map();
    const grid = h('div', { class: 'pics' });
    const search = h('input', { type: 'search', placeholder: 'Search by description' });
    const useBtn = h('button', { type: 'button', class: 'btn btn-ink', disabled: true }, multiple ? 'Add selected' : 'Use picture');
    const dlg = h('dialog', { class: 'picker' },
      h('div', { class: 'picker-head' }, h('h2', {}, multiple ? 'Choose pictures' : 'Choose a picture'), h('div', { class: 'row' }, search,
        h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Cancel'), useBtn)),
      h('div', { class: 'picker-body' }, uploader((added) => { added.forEach((m) => { if (!multiple) chosen.clear(); chosen.set(m.id, m); }); draw(); }), h('div', { class: 'section-title' }), grid));
    const draw = async () => {
      const q = search.value.trim().toLowerCase();
      const all = (await mediaLib()).filter((m) => !exclude.includes(m.id) && (!q || (m.alt || '').toLowerCase().includes(q)));
      grid.replaceChildren(...all.slice(0, 300).map((m) => h('button', {
        type: 'button', class: 'pic', 'aria-pressed': String(chosen.has(m.id)),
        onclick: () => { if (chosen.has(m.id)) chosen.delete(m.id); else { if (!multiple) chosen.clear(); chosen.set(m.id, m); } draw(); },
      }, h('img', { src: m.thumb, alt: '', loading: 'lazy' }), h('span', { class: 'cap' }, m.alt || 'No description'))));
      useBtn.disabled = !chosen.size;
      useBtn.textContent = multiple ? `Add selected (${chosen.size})` : 'Use picture';
    };
    search.addEventListener('input', draw);
    useBtn.addEventListener('click', () => { const out = [...chosen.values()]; dlg.close(); resolve(out); });
    dlg.addEventListener('close', () => { dlg.remove(); resolve(null); });
    document.body.append(dlg);
    dlg.showModal();
    await draw();
  });
}

// ---------- shell ----------
const NAV = [
  ['overview', 'Overview'], ['events', 'Events'], ['moments', 'Moments'], ['people', 'Team'],
  ['pages', 'Page texts'], ['pictures', 'Pictures'], ['accounts', 'Accounts', true], ['me', 'My account'],
];
function shell(active, ...content) {
  return h('div', { class: 'shell' },
    h('nav', { class: 'side', 'aria-label': 'Sections' },
      h('a', { class: 'brand', href: '/', title: 'Open the website' }, 'lisel', h('small', {}, 'volunteers')),
      NAV.filter(([, , mgr]) => !mgr || isManager()).map(([id, label]) => h('a', { class: 'nav', href: `#/${id}`, 'aria-current': active === id ? 'page' : null }, label)),
      h('div', { class: 'spacer' }),
      h('div', { class: 'who' }, h('strong', {}, state.me.name), ROLE_NAMES[state.me.role], state.me.cohort ? ` · ${state.me.cohort}` : '', h('br'),
        h('a', { href: '/', target: '_blank' }, 'View website'))),
    h('main', { class: 'main' }, ...content));
}
const head = (title, ...actions) => h('div', { class: 'head' }, h('h1', {}, title), h('div', { class: 'row' }, ...actions));

// ---------- login / password ----------
function loginView() {
  const err = h('div');
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'username', required: true });
  const pw = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
  const btn = h('button', { class: 'btn btn-ink', type: 'submit' }, 'Sign in');
  return h('div', { class: 'login' }, h('form', { class: 'panel form', onsubmit: (e) => {
    e.preventDefault();
    act(btn, err, async () => { const { user } = await api('POST', '/auth/login', { email: email.value, password: pw.value }); await boot(user); });
  } },
  h('div', { class: 'mark' }, 'lisel', h('span')),
  h('h1', {}, 'Volunteer sign-in'),
  h('p', { class: 'muted' }, 'For the LISEL team and this year’s volunteers. No account yet? Ask Edith.'),
  field('Email', email), field('Password', pw), err, btn));
}

function passwordForm({ forced }) {
  const err = h('div');
  const cur = h('input', { type: 'password', autocomplete: 'current-password' });
  const next = h('input', { type: 'password', autocomplete: 'new-password', minlength: 10, required: true });
  const again = h('input', { type: 'password', autocomplete: 'new-password', required: true });
  const btn = h('button', { class: 'btn btn-ink', type: 'submit' }, 'Save password');
  return h('form', { class: 'form', onsubmit: (e) => {
    e.preventDefault();
    if (next.value !== again.value) { err.replaceChildren(h('p', { class: 'error' }, 'The two new passwords are not the same.')); return; }
    act(btn, err, async () => {
      await api('POST', '/auth/password', { current: cur.value, next: next.value });
      state.me.mustChange = false;
      toast('Password saved');
      if (forced) { location.hash = '#/overview'; render(); } else e.target.reset();
    });
  } },
  forced ? null : field('Current password', cur),
  field('New password', next, 'At least 10 characters. A short sentence works well.'),
  field('New password again', again), err, h('div', {}, btn));
}

function forcedPasswordView() {
  return h('div', { class: 'login' }, h('div', { class: 'panel' },
    h('div', { class: 'mark' }, 'lisel', h('span')),
    h('h1', {}, `Welcome, ${state.me.name.split(' ')[0]}`),
    h('p', {}, 'You signed in with a temporary password. Choose your own to continue.'),
    passwordForm({ forced: true })));
}

// ---------- overview ----------
async function overviewView() {
  const [o, events] = await Promise.all([api('GET', '/admin/overview'), api('GET', '/admin/events')]);
  const now = nowLocal();
  const next = events.filter((e) => (e.ends_at || `${e.starts_at.slice(0, 10)}T23:59`) >= now).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 5);
  return shell('overview',
    head(`Hello ${state.me.name.split(' ')[0]}`, h('a', { class: 'btn btn-ink', href: '#/events/new' }, '+ Add an event')),
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', {}, next.length), 'events coming up'),
      h('div', { class: 'stat' }, h('b', {}, o.subscribers), 'phones get notifications'),
      h('div', { class: 'stat' }, h('b', {}, o.moments), 'moments'),
      h('div', { class: 'stat' }, h('b', {}, o.media), 'pictures')),
    h('h2', { class: 'section-title' }, 'Coming up'),
    next.length ? eventList(next) : h('div', { class: 'panel' }, h('p', {}, 'Nothing is announced yet. ', h('a', { href: '#/events/new' }, 'Add the next event'), ' so people can find it.')),
    h('h2', { class: 'section-title' }, 'Recent changes'),
    h('div', { class: 'panel' }, o.activity.length ? h('ul', { class: 'activity' }, o.activity.map((a) => h('li', {}, h('strong', {}, a.name || 'Someone'), ` ${a.action}`, a.detail ? `: ${a.detail}` : '', h('time', {}, fmtAgo(a.at))))) : h('p', { class: 'muted' }, 'No changes yet.')));
}

// ---------- events ----------
function eventList(list) {
  return h('ul', { class: 'list' }, list.map((e) => h('li', {},
    h('div', { class: `date-chip k-${e.kind}` }, e.starts_at.slice(8, 10).replace(/^0/, ''), h('small', {}, new Date(`${e.starts_at.slice(0, 10)}T12:00Z`).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }))),
    h('div', {}, h('div', { class: 'title' }, e.title), h('div', { class: 'meta' }, h('span', { class: `tag k-${e.kind}` }, state.kinds[e.kind]?.label || e.kind), ' ', fmtWhen(e.starts_at), e.place ? ` · ${e.place.split(',')[0]}` : '', e.published ? '' : h('span', { class: 'tag tag-off' }, ' Draft'))),
    h('div', { class: 'row' }, h('a', { class: 'btn btn-small', href: `#/events/${e.id}` }, 'Edit'), e.published ? h('a', { class: 'link small', href: `/events/${e.slug}`, target: '_blank' }, 'View') : null))));
}

async function eventsView() {
  const events = await api('GET', '/admin/events');
  const now = nowLocal();
  const isUp = (e) => (e.ends_at || `${e.starts_at.slice(0, 10)}T23:59`) >= now;
  const up = events.filter(isUp).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const past = events.filter((e) => !isUp(e));
  const search = h('input', { type: 'search', placeholder: 'Search past events' });
  const pastBox = h('div');
  const drawPast = () => {
    const q = search.value.trim().toLowerCase();
    const list = past.filter((e) => !q || e.title.toLowerCase().includes(q)).slice(0, 60);
    pastBox.replaceChildren(list.length ? eventList(list) : h('p', { class: 'muted' }, 'No past events match.'));
  };
  search.addEventListener('input', drawPast);
  drawPast();
  return shell('events',
    head('Events', h('a', { class: 'btn btn-ink', href: '#/events/new' }, '+ Add an event')),
    h('h2', { class: 'section-title' }, 'Coming up'),
    up.length ? eventList(up) : h('div', { class: 'panel' }, h('p', {}, 'No upcoming events.')),
    h('div', { class: 'head' }, h('h2', { class: 'section-title' }, 'Past'), search),
    pastBox);
}

async function eventEditView(id, copyFrom) {
  const [events] = await Promise.all([api('GET', '/admin/events'), mediaLib()]);
  let e = id === 'new' ? null : events.find((x) => String(x.id) === id);
  if (id !== 'new' && !e) return shell('events', head('Event not found'), h('p', {}, h('a', { href: '#/events' }, 'Back to events')));
  const source = e || (copyFrom && events.find((x) => String(x.id) === copyFrom)) || null;
  const plusWeek = (s) => { if (!s) return ''; const d = new Date(`${s}:00Z`); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 16); };
  const v = source ? { ...source } : { kind: 'friday', starts_at: '', ends_at: '', published: true };
  if (!e && source) { v.starts_at = plusWeek(source.starts_at); v.ends_at = plusWeek(source.ends_at); v.published = true; }
  let image = source?.image || null;

  const f = {
    title: text('title', v.title || '', { required: true, maxlength: 160 }),
    kind: h('select', { name: 'kind' }, kindOptions(v.kind)),
    starts_at: h('input', { type: 'datetime-local', name: 'starts_at', value: v.starts_at || '', required: true }),
    ends_at: h('input', { type: 'datetime-local', name: 'ends_at', value: v.ends_at || '' }),
    place: text('place', v.place || '', { placeholder: 'LISEL, 5 Avenue Marie-Thérèse, Luxembourg', list: 'places' }),
    meeting: area('meeting', v.meeting || '', { placeholder: 'Meet in front of Luxembourg station at 9:20\nTrain at 9:44, platform 10' }),
    bring: text('bring', v.bring || ''),
    body: area('body', v.body || '', { class: 'tall' }),
    link_url: h('input', { type: 'url', name: 'link_url', value: v.link_url || '', placeholder: 'https://' }),
    link_label: text('link_label', v.link_label || '', { placeholder: 'Register here' }),
    published: h('input', { type: 'checkbox', checked: v.published }),
    notify: h('input', { type: 'checkbox', checked: !e }),
  };
  const places = h('datalist', { id: 'places' }, [...new Set(events.map((x) => x.place).filter(Boolean))].slice(0, 30).map((p) => h('option', { value: p })));
  const err = h('div');
  const save = h('button', { class: 'btn btn-ink', type: 'submit' }, e ? 'Save changes' : 'Publish event');
  f.published.addEventListener('change', () => { save.textContent = f.published.checked ? (e ? 'Save changes' : 'Publish event') : 'Save as draft'; });

  const form = h('form', { class: 'form', onsubmit: (ev) => {
    ev.preventDefault();
    act(save, err, async () => {
      const body = Object.fromEntries(['title', 'kind', 'starts_at', 'ends_at', 'place', 'meeting', 'bring', 'body', 'link_url', 'link_label'].map((k) => [k, f[k].value]));
      Object.assign(body, { image_id: image?.id ?? null, published: f.published.checked, notify: f.notify.checked });
      const out = e ? await api('PUT', `/admin/events/${e.id}`, body) : await api('POST', '/admin/events', body);
      toast(out.pushed ? `Saved and sent to ${out.pushed.sent} phone${out.pushed.sent === 1 ? '' : 's'}` : 'Saved');
      location.hash = '#/events';
    });
  } },
  h('div', { class: 'panel form' },
    field('Title', f.title, 'Short and clear: “Hike in Müllerthal”, “Discover Georgia”.'),
    h('div', { class: 'grid2' }, field('Type', f.kind), field('Starts', f.starts_at), field('Ends', f.ends_at, 'Optional.')),
    field('Where', f.place),
    field('Getting there', f.meeting, 'Meeting point, times, bus or train. One line each.'),
    field('Bring', f.bring, 'Shoes, lunch, ticket…'),
    field('Description', f.body, 'Plain text. **bold**, - lists and links like [text](https://…) work.')),
  h('div', { class: 'panel form' },
    h('h2', {}, 'Poster or photo'),
    imageField(image, (m) => { image = m; }, { label: 'Choose poster' }),
    h('div', { class: 'grid2' }, field('Extra link', f.link_url, 'Registration form, tickets…'), field('Link text', f.link_label))),
  h('div', { class: 'panel form' },
    h('label', { class: 'check' }, f.published, 'Show on the website'),
    h('label', { class: 'check' }, f.notify, 'Send a notification to everyone with the app'),
    e?.notified_at ? h('p', { class: 'small muted' }, `A notification was already sent ${fmtAgo(e.notified_at)}.`) : null),
  err,
  h('div', { class: 'row' }, save, h('a', { class: 'btn', href: '#/events' }, 'Cancel'),
    e ? h('a', { class: 'btn', href: `#/events/new?copy=${e.id}` }, 'Duplicate for next week') : null,
    e ? h('button', { type: 'button', class: 'btn btn-danger', onclick: (ev) => {
      if (!confirm(`Delete “${e.title}”? This can’t be undone.`)) return;
      act(ev.target, err, async () => { await api('DELETE', `/admin/events/${e.id}`); toast('Event deleted'); location.hash = '#/events'; });
    } }, 'Delete') : null));
  return shell('events', head(e ? 'Edit event' : source ? 'New event (copy)' : 'New event'), places, form);
}

// ---------- moments ----------
async function momentsView() {
  const list = await api('GET', '/admin/moments');
  return shell('moments',
    head('Moments', h('a', { class: 'btn btn-ink', href: '#/moments/new' }, '+ Add a moment')),
    h('p', { class: 'muted' }, 'A few photos per outing for the website. Full albums belong on Instagram or Facebook.'),
    h('ul', { class: 'list' }, list.map((m) => h('li', {},
      m.photos[0] ? h('img', { class: 'thumb', src: m.photos[0].thumb, alt: '' }) : h('div', { class: 'thumb' }),
      h('div', {}, h('div', { class: 'title' }, m.title), h('div', { class: 'meta' }, h('span', { class: `tag k-${m.kind}` }, state.kinds[m.kind]?.label), ` ${fmtDate(m.date)} · ${m.photos.length} photo${m.photos.length === 1 ? '' : 's'}`, m.published ? '' : ' · hidden')),
      h('a', { class: 'btn btn-small', href: `#/moments/${m.id}` }, 'Edit')))));
}

async function momentEditView(id) {
  const [list] = await Promise.all([api('GET', '/admin/moments'), mediaLib()]);
  const m = id === 'new' ? null : list.find((x) => String(x.id) === id);
  let photos = m?.photos || [];
  const f = {
    title: text('title', m?.title || '', { required: true }),
    date: h('input', { type: 'date', value: m?.date || nowLocal().slice(0, 10), required: true }),
    kind: h('select', {}, kindOptions(m?.kind || 'hike')),
    caption: area('caption', m?.caption || ''),
    link_url: h('input', { type: 'url', value: m?.link_url || '', placeholder: 'https://www.instagram.com/p/…' }),
    published: h('input', { type: 'checkbox', checked: m ? m.published : true }),
  };
  const err = h('div');
  const save = h('button', { class: 'btn btn-ink', type: 'submit' }, 'Save');
  return shell('moments', head(m ? 'Edit moment' : 'New moment'), h('form', { class: 'form', onsubmit: (ev) => {
    ev.preventDefault();
    act(save, err, async () => {
      const body = { title: f.title.value, date: f.date.value, kind: f.kind.value, caption: f.caption.value, link_url: f.link_url.value, published: f.published.checked, photo_ids: photos.map((p) => p.id) };
      if (m) await api('PUT', `/admin/moments/${m.id}`, body); else await api('POST', '/admin/moments', body);
      toast('Saved');
      location.hash = '#/moments';
    });
  } },
  h('div', { class: 'panel form' },
    field('Title', f.title),
    h('div', { class: 'grid2' }, field('Date', f.date), field('Type', f.kind)),
    field('Caption', f.caption, 'Optional, one or two lines.'),
    field('Album link', f.link_url, 'Optional link to the full album on Instagram or Facebook.'),
    h('label', { class: 'check' }, f.published, 'Show on the website')),
  h('div', { class: 'panel form' }, h('h2', {}, 'Photos'), h('p', { class: 'small muted' }, 'The first photo is the cover. Up to 12.'), galleryField(photos, (p) => { photos = p; })),
  err,
  h('div', { class: 'row' }, save, h('a', { class: 'btn', href: '#/moments' }, 'Cancel'),
    m ? h('button', { type: 'button', class: 'btn btn-danger', onclick: (ev) => {
      if (!confirm(`Delete “${m.title}”? The photos stay in the picture library.`)) return;
      act(ev.target, err, async () => { await api('DELETE', `/admin/moments/${m.id}`); toast('Moment deleted'); location.hash = '#/moments'; });
    } }, 'Delete') : null)));
}

// ---------- people ----------
async function peopleView() {
  const [people] = await Promise.all([api('GET', '/admin/people'), mediaLib()]);
  const groups = { team: 'The team', board: 'Board of directors' };
  const err = h('div');
  const saveOrder = (ids) => act(null, err, async () => { await api('POST', '/admin/people/order', { ids }); render(); });
  const all = people.map((p) => p.id);
  const move = (id, d) => {
    const i = all.indexOf(id); const j = i + d;
    if (j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j], all[i]];
    saveOrder(all);
  };
  return shell('people',
    head('Team', h('a', { class: 'btn btn-ink', href: '#/people/new' }, '+ Add a person')),
    h('p', { class: 'muted' }, 'The people shown on the About page. Volunteer accounts for this area are under Accounts.'),
    err,
    Object.entries(groups).map(([g, label]) => [
      h('h2', { class: 'section-title' }, label),
      h('ul', { class: 'list' }, people.filter((p) => p.grp === g).map((p) => h('li', {},
        p.photo ? h('img', { class: 'thumb', src: p.photo.thumb, alt: '' }) : h('div', { class: 'thumb' }),
        h('div', {}, h('div', { class: 'title' }, p.name, p.published ? '' : ' (hidden)'), h('div', { class: 'meta' }, p.role)),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-small', 'aria-label': `Move ${p.name} up`, onclick: () => move(p.id, -1) }, '↑'),
          h('button', { class: 'btn btn-small', 'aria-label': `Move ${p.name} down`, onclick: () => move(p.id, 1) }, '↓'),
          h('a', { class: 'btn btn-small', href: `#/people/${p.id}` }, 'Edit'))))),
    ]));
}

async function personEditView(id) {
  const [people] = await Promise.all([api('GET', '/admin/people'), mediaLib()]);
  const p = id === 'new' ? null : people.find((x) => String(x.id) === id);
  let photo = p?.photo || null;
  const f = {
    name: text('name', p?.name || '', { required: true }),
    role: area('role', p?.role || '', { rows: 2 }),
    grp: h('select', {}, h('option', { value: 'team', selected: p?.grp !== 'board' }, 'The team'), h('option', { value: 'board', selected: p?.grp === 'board' }, 'Board of directors')),
    published: h('input', { type: 'checkbox', checked: p ? p.published : true }),
  };
  const err = h('div');
  const save = h('button', { class: 'btn btn-ink', type: 'submit' }, 'Save');
  return shell('people', head(p ? `Edit ${p.name}` : 'New person'), h('form', { class: 'form', onsubmit: (ev) => {
    ev.preventDefault();
    act(save, err, async () => {
      const body = { name: f.name.value, role: f.role.value, grp: f.grp.value, published: f.published.checked, photo_id: photo?.id ?? null };
      if (p) await api('PUT', `/admin/people/${p.id}`, body); else await api('POST', '/admin/people', body);
      toast('Saved');
      location.hash = '#/people';
    });
  } },
  h('div', { class: 'panel form' },
    field('Name', f.name), field('Role', f.role, 'E.g. “ESC volunteer from Georgia”.'), field('Group', f.grp),
    h('h3', {}, 'Photo'), imageField(photo, (m) => { photo = m; }, { label: 'Choose photo' }),
    h('label', { class: 'check' }, f.published, 'Show on the website')),
  err,
  h('div', { class: 'row' }, save, h('a', { class: 'btn', href: '#/people' }, 'Cancel'),
    p ? h('button', { type: 'button', class: 'btn btn-danger', onclick: (ev) => {
      if (!confirm(`Remove ${p.name} from the website?`)) return;
      act(ev.target, err, async () => { await api('DELETE', `/admin/people/${p.id}`); toast('Removed'); location.hash = '#/people'; });
    } }, 'Remove') : null)));
}

// ---------- page texts ----------
const PAGES = [
  { id: 'home', label: 'Home page', parts: [
    { key: 'site', title: 'Top of the page', fields: [['headline', 'Headline', 'text'], ['intro', 'Introduction', 'textarea'], ['heroImageId', 'Big photo', 'image']] },
    { key: 'weekly', title: 'Friday evenings box', fields: [['title', 'Title', 'text'], ['when', 'When', 'text'], ['note', 'Small print', 'text'], ['text', 'Text', 'textarea']] },
    { key: 'pillars', title: 'What we do', list: { fields: [['kind', 'Colour', 'kind'], ['title', 'Title', 'text'], ['text', 'Text', 'textarea']], blank: { kind: 'special', title: '', text: '' }, max: 8 } },
  ] },
  { id: 'about', label: 'About us', parts: [
    { key: 'about', title: 'Who we are', fields: [['lead', 'Opening line', 'textarea'], ['body', 'Text', 'markdown']] },
    { key: 'orgs', title: 'Member organisations', list: { fields: [['name', 'Name', 'text'], ['text', 'Description', 'text'], ['url', 'Website', 'url']], blank: { name: '', text: '', url: '' }, max: 20 } },
    { key: 'partners', title: 'Supported by', list: { fields: [['name', 'Name', 'text'], ['url', 'Website', 'url']], blank: { name: '', url: '' }, max: 20 } },
  ] },
  { id: 'involved', label: 'Get involved', parts: [
    { key: 'help', title: 'Volunteering and donations', fields: [['volunteer', 'Ways to volunteer', 'markdown'], ['donate', 'Donation text', 'textarea'], ['iban', 'IBAN', 'text'], ['bic', 'BIC', 'text'], ['qrId', 'Wero QR code', 'image']] },
  ] },
  { id: 'contact', label: 'Contact', parts: [
    { key: 'site', title: 'Address and contact', fields: [['address', 'Address', 'textarea'], ['mapUrl', 'Map link', 'url'], ['email', 'Email', 'text'], ['phones', 'Phone numbers', 'strings']] },
    { key: 'site', title: 'Opening hours', fields: [['hours', null, 'hours']] },
    { key: 'site', title: 'Social media', fields: [['instagram', 'Instagram', 'url'], ['facebook', 'Facebook', 'url'], ['whatsapp', 'WhatsApp community', 'url'], ['linkedin', 'LinkedIn', 'url']] },
  ] },
];

function inputFor(type, value, set) {
  if (type === 'textarea') { const el = area('', value || ''); el.addEventListener('input', () => set(el.value)); return el; }
  if (type === 'markdown') { const el = area('', value || '', { class: 'tall' }); el.addEventListener('input', () => set(el.value)); return el; }
  if (type === 'kind') { const el = h('select', {}, kindOptions(value)); el.addEventListener('change', () => set(el.value)); return el; }
  if (type === 'image') return imageField(mediaById(value), (m) => set(m?.id ?? null));
  if (type === 'strings') {
    const el = area('', (value || []).join('\n'), { rows: 3 });
    el.addEventListener('input', () => set(el.value.split('\n').map((s) => s.trim()).filter(Boolean)));
    return el;
  }
  if (type === 'hours') {
    return listEditor(value || [], { fields: [['day', 'Day', 'text'], ['time', 'Time', 'text']], blank: { day: '', time: '' }, max: 7 }, set);
  }
  const el = h('input', { type: type === 'url' ? 'url' : 'text', value: value || '' });
  el.addEventListener('input', () => set(el.value));
  return el;
}
const HINTS = { markdown: 'Plain text. Leave an empty line between paragraphs; - starts a list item.', strings: 'One per line.' };

function listEditor(items, spec, onChange) {
  const data = items.map((x) => ({ ...x }));
  const box = h('div', { class: 'repeat' });
  const draw = () => {
    box.replaceChildren(
      ...data.map((item, i) => h('div', { class: 'repeat-item' },
        h('div', { class: 'grid2' }, spec.fields.map(([k, label, type]) => field(label, inputFor(type, item[k], (v) => { item[k] = v; onChange(data); })))),
        h('div', { class: 'repeat-tools' },
          h('button', { type: 'button', class: 'btn btn-small', disabled: i === 0, onclick: () => { [data[i - 1], data[i]] = [data[i], data[i - 1]]; onChange(data); draw(); } }, '↑'),
          h('button', { type: 'button', class: 'btn btn-small', disabled: i === data.length - 1, onclick: () => { [data[i + 1], data[i]] = [data[i], data[i + 1]]; onChange(data); draw(); } }, '↓'),
          h('button', { type: 'button', class: 'btn btn-small btn-danger', onclick: () => { data.splice(i, 1); onChange(data); draw(); } }, 'Remove')))),
      data.length < (spec.max || 20) ? h('div', {}, h('button', { type: 'button', class: 'btn btn-small', onclick: () => { data.push({ ...spec.blank }); onChange(data); draw(); } }, '+ Add')) : null);
  };
  draw();
  return box;
}

async function pagesView(tab = 'home') {
  const [settings] = await Promise.all([api('GET', '/admin/settings'), mediaLib()]);
  const page = PAGES.find((p) => p.id === tab) || PAGES[0];
  const draft = structuredClone(settings);
  const touched = new Set();
  const err = h('div');
  const save = h('button', { class: 'btn btn-ink', type: 'submit' }, 'Save page');
  const parts = page.parts.map((part) => {
    if (part.list) {
      return h('div', { class: 'panel form' }, h('h2', {}, part.title), listEditor(draft[part.key] || [], part.list, (v) => { draft[part.key] = v; touched.add(part.key); }));
    }
    draft[part.key] ||= {};
    return h('div', { class: 'panel form' }, h('h2', {}, part.title), part.fields.map(([k, label, type]) => {
      const input = inputFor(type, draft[part.key][k], (v) => { draft[part.key][k] = v; touched.add(part.key); });
      return label ? field(label, input, HINTS[type]) : input;
    }));
  });
  return shell('pages',
    head('Page texts', h('a', { class: 'btn', href: page.id === 'home' ? '/' : page.id === 'involved' ? '/get-involved' : `/${page.id}`, target: '_blank' }, 'View page')),
    h('div', { class: 'row', role: 'tablist' }, PAGES.map((p) => h('a', { class: `btn btn-small ${p.id === page.id ? 'btn-ink' : ''}`, href: `#/pages/${p.id}`, 'aria-current': p.id === page.id ? 'page' : null }, p.label))),
    h('div', { class: 'section-title' }),
    h('form', { class: 'form', onsubmit: (ev) => {
      ev.preventDefault();
      act(save, err, async () => {
        if (!touched.size) { toast('Nothing changed'); return; }
        for (const key of touched) await api('PUT', `/admin/settings/${key}`, { value: draft[key] });
        touched.clear();
        toast('Page saved');
      });
    } }, parts, err, h('div', { class: 'row' }, save)));
}

// ---------- pictures ----------
async function picturesView() {
  const media = await mediaLib(true);
  const err = h('div');
  const grid = h('div', { class: 'pics' });
  const detail = h('div');
  const draw = () => grid.replaceChildren(...state.media.map((m) => h('button', { type: 'button', class: 'pic', onclick: () => open(m) },
    h('img', { src: m.thumb, alt: '', loading: 'lazy' }), h('span', { class: 'cap' }, m.alt || 'No description'))));
  const open = (m) => {
    const alt = text('alt', m.alt || '');
    const save = h('button', { type: 'submit', class: 'btn btn-ink' }, 'Save description');
    detail.replaceChildren(h('form', { class: 'panel form', onsubmit: (ev) => {
      ev.preventDefault();
      act(save, err, async () => { const u = await api('PUT', `/admin/media/${m.id}`, { alt: alt.value }); Object.assign(m, u); draw(); toast('Saved'); });
    } },
    h('div', { class: 'grid2' }, h('img', { src: m.url, alt: '' }), h('div', { class: 'form' },
      field('Description', alt, 'What’s in the picture, for people who can’t see it. Also used for search.'),
      h('p', { class: 'small muted' }, `${m.width} × ${m.height} px${m.by ? ` · uploaded by ${m.by}` : ''}`),
      h('p', { class: 'small' }, h('a', { href: m.large, target: '_blank' }, 'Open full size')),
      h('div', { class: 'row' }, save,
        h('button', { type: 'button', class: 'btn btn-danger', onclick: (ev) => {
          if (!confirm('Delete this picture everywhere on the website? This can’t be undone.')) return;
          act(ev.target, err, async () => { await api('DELETE', `/admin/media/${m.id}`); state.media = state.media.filter((x) => x.id !== m.id); detail.replaceChildren(); draw(); toast('Picture deleted'); });
        } }, 'Delete'),
        h('button', { type: 'button', class: 'link', onclick: () => detail.replaceChildren() }, 'Close'))))));
    detail.scrollIntoView({ behavior: 'smooth' });
  };
  draw();
  return shell('pictures', head('Pictures', h('span', { class: 'muted' }, `${media.length} pictures`)),
    h('div', { class: 'panel' }, uploader(() => draw())), err, detail, grid);
}

// ---------- accounts ----------
async function accountsView() {
  const users = await api('GET', '/admin/users');
  const err = h('div');
  const created = h('div');
  const mine = state.me.role;
  const roleSelect = (current) => h('select', {}, (mine === 'owner' ? ['volunteer', 'organiser'] : ['volunteer']).map((r) => h('option', { value: r, selected: r === current }, ROLE_NAMES[r])));
  const canEdit = (u) => (mine === 'owner' ? u.role !== 'owner' : u.role === 'volunteer');

  const nf = { name: text('name', '', { required: true }), email: h('input', { type: 'email', required: true }), cohort: text('cohort', academicYear()), role: roleSelect('volunteer') };
  const addBtn = h('button', { class: 'btn btn-ink', type: 'submit' }, 'Create account');
  const showSecret = (who, password) => created.replaceChildren(h('div', { class: 'panel note' },
    h('h2', {}, `Temporary password for ${who}`),
    h('p', {}, h('span', { class: 'secret' }, password)),
    h('p', {}, 'Give it to them in person or by message. They sign in at ', h('strong', {}, `${location.origin}/admin`), ' and choose their own password right away. This password is shown only once.')));

  const cohorts = [...new Set(users.filter((u) => u.role === 'volunteer' && u.active && u.cohort).map((u) => u.cohort))].sort().reverse();
  const cohortSel = h('select', {}, cohorts.map((c) => h('option', { value: c }, c)));

  const row = (u) => {
    const li = h('li', {},
      h('div', { class: 'date-chip' }, (u.name[0] || '?').toUpperCase()),
      h('div', {},
        h('div', { class: 'title' }, u.name, u.id === state.me.id ? ' (you)' : ''),
        h('div', { class: 'meta' }, `${ROLE_NAMES[u.role]}${u.cohort ? ` · ${u.cohort}` : ''} · ${u.email} · last sign-in ${fmtAgo(u.lastLogin)}`,
          u.active ? '' : h('span', { class: 'tag tag-off' }, ' Inactive'), u.mustChange && u.active ? h('span', { class: 'tag' }, ' Hasn’t signed in yet') : null)),
      canEdit(u) ? h('div', { class: 'row' },
        h('button', { class: 'btn btn-small', onclick: () => edit(u, li) }, 'Edit'),
        h('button', { class: 'btn btn-small', onclick: (ev) => {
          if (!confirm(`Make a new temporary password for ${u.name}? Their current password stops working.`)) return;
          act(ev.target, err, async () => { const { password } = await api('POST', `/admin/users/${u.id}/reset`); showSecret(u.name, password); created.scrollIntoView({ behavior: 'smooth' }); });
        } }, 'New password')) : h('span'));
    return li;
  };
  const edit = (u, li) => {
    const f = { name: text('name', u.name), email: h('input', { type: 'email', value: u.email }), cohort: text('cohort', u.cohort), role: roleSelect(u.role), active: h('input', { type: 'checkbox', checked: u.active }) };
    const save = h('button', { class: 'btn btn-ink btn-small', type: 'submit' }, 'Save');
    const box = h('form', { class: 'form', onsubmit: (ev) => {
      ev.preventDefault();
      act(save, err, async () => { await api('PUT', `/admin/users/${u.id}`, { name: f.name.value, email: f.email.value, cohort: f.cohort.value, role: f.role.value, active: f.active.checked }); toast('Account saved'); render(); });
    } },
    h('div', { class: 'grid2' }, field('Name', f.name), field('Email', f.email), field('Year group', f.cohort), field('Role', f.role)),
    h('label', { class: 'check' }, f.active, 'Can sign in'),
    h('div', { class: 'row' }, save, h('button', { type: 'button', class: 'btn btn-small', onclick: () => render() }, 'Cancel'),
      h('button', { type: 'button', class: 'btn btn-small btn-danger', onclick: (ev) => {
        if (!confirm(`Remove ${u.name}’s account? Their past changes stay on the website. To keep the account for later, untick “Can sign in” instead.`)) return;
        act(ev.target, err, async () => { await api('DELETE', `/admin/users/${u.id}`); toast('Account removed'); render(); });
      } }, 'Remove account')));
    li.replaceChildren(h('div', { class: 'date-chip' }, (u.name[0] || '?').toUpperCase()), box);
  };

  return shell('accounts',
    head('Accounts'),
    h('p', { class: 'muted' }, mine === 'owner'
      ? 'You can add volunteers and organisers. Organisers can add and remove volunteers. Volunteers can edit all content but not accounts.'
      : 'You can add, change and remove volunteer accounts. Volunteers can edit all content but not accounts.'),
    created, err,
    h('ul', { class: 'list' }, users.map(row)),
    h('h2', { class: 'section-title' }, 'Add someone'),
    h('form', { class: 'panel form', onsubmit: (ev) => {
      ev.preventDefault();
      act(addBtn, err, async () => {
        const { user, password } = await api('POST', '/admin/users', { name: nf.name.value, email: nf.email.value, cohort: nf.cohort.value, role: nf.role.value });
        await render();
        showSecret(user.name, password);
        created.scrollIntoView({ behavior: 'smooth' });
      });
    } },
    h('div', { class: 'grid2' }, field('Name', nf.name), field('Email', nf.email, 'They sign in with this.'), field('Year group', nf.cohort, 'E.g. 2026/27. Helps when a year’s volunteers leave.'), field('Role', nf.role)),
    h('div', {}, addBtn)),
    cohorts.length ? [
      h('h2', { class: 'section-title' }, 'End of the year'),
      h('div', { class: 'panel form' },
        h('p', {}, 'When a year’s volunteers leave, switch off all their accounts at once. You can switch single accounts back on later.'),
        h('div', { class: 'row' }, cohortSel, h('button', { class: 'btn btn-danger', onclick: (ev) => {
          if (!confirm(`Switch off all volunteer accounts of ${cohortSel.value}?`)) return;
          act(ev.target, err, async () => { const { count } = await api('POST', '/admin/users/deactivate-cohort', { cohort: cohortSel.value }); toast(`${count} account${count === 1 ? '' : 's'} switched off`); render(); });
        } }, 'Switch off this year group'))),
    ] : null);
}

// ---------- my account ----------
function meView() {
  return shell('me', head('My account'),
    h('div', { class: 'panel' }, h('p', {}, h('strong', {}, state.me.name), h('br'), state.me.email, h('br'), ROLE_NAMES[state.me.role], state.me.cohort ? ` · ${state.me.cohort}` : '')),
    h('div', { class: 'panel' }, h('h2', {}, 'Change password'), passwordForm({ forced: false })),
    h('div', { class: 'panel' }, h('button', { class: 'btn', onclick: async () => { await api('POST', '/auth/logout').catch(() => {}); state.me = null; render(); } }, 'Sign out')));
}

// ---------- router ----------
async function render() {
  if (!state.me) { app().replaceChildren(loginView()); return; }
  if (state.me.mustChange) { app().replaceChildren(forcedPasswordView()); return; }
  const [path, query = ''] = (location.hash.slice(2) || 'overview').split('?');
  const [section, id] = path.split('/');
  const params = new URLSearchParams(query);
  const views = {
    overview: overviewView,
    events: () => (id ? eventEditView(id, params.get('copy')) : eventsView()),
    moments: () => (id ? momentEditView(id) : momentsView()),
    people: () => (id ? personEditView(id) : peopleView()),
    pages: () => pagesView(id),
    pictures: picturesView,
    accounts: () => (isManager() ? accountsView() : overviewView()),
    me: meView,
  };
  try {
    const view = await (views[section] || overviewView)();
    app().replaceChildren(view);
    document.title = `${NAV.find(([s]) => s === section)?.[1] || 'Overview'} · LISEL volunteers`;
  } catch (e) {
    if (state.me && !state.me.mustChange) app().replaceChildren(shell(section, h('p', { class: 'error' }, e.message)));
  }
}

async function boot(user) {
  try {
    const me = user ? { user } : await api('GET', '/auth/me');
    if (!user) state.kinds = me.kinds;
    else state.kinds = (await api('GET', '/auth/me')).kinds;
    state.me = me.user;
  } catch { state.me = null; }
  render();
}

addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
fetch('/api/auth/me').then((r) => r.json().then((d) => ({ ok: r.ok, d }))).then(({ ok, d }) => {
  if (ok) { state.me = d.user; state.kinds = d.kinds; }
  render();
}).catch(() => render());

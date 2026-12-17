// LISEL public site: offline support, install, notifications, photo viewer.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  if ('serviceWorker' in navigator) {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }

  // ---- install ----
  let deferred = null;
  const showInstall = () => {
    $$('.install-ready').forEach((el) => { el.hidden = !deferred; });
    $$('.install-done').forEach((el) => { el.hidden = !standalone; });
    if (standalone) $$('.install-help').forEach((el) => { el.hidden = true; });
  };
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; showInstall(); });
  addEventListener('appinstalled', () => { deferred = null; showInstall(); });
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-install-button], a[data-install]');
    if (!btn || !deferred) return;
    e.preventDefault();
    deferred.prompt();
    await deferred.userChoice.catch(() => {});
    deferred = null;
    showInstall();
  });
  showInstall();

  // ---- notifications ----
  const pushBtn = $('[data-push]');
  const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lisel': '1' }, body: JSON.stringify(body) });
  async function pushState() {
    if (!pushBtn) return;
    if (!pushSupported) return;
    const note = $('[data-push-note]');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    pushBtn.hidden = false;
    if (note) note.hidden = true;
    pushBtn.dataset.on = sub ? '1' : '';
    $('span', pushBtn).textContent = sub ? 'Turn off notifications' : 'Turn on notifications';
    if (Notification.permission === 'denied') {
      pushBtn.disabled = true;
      if (note) { note.hidden = false; note.textContent = 'Notifications are blocked for this site. Allow them in your browser settings to turn them on.'; }
    }
  }
  pushBtn?.addEventListener('click', async () => {
    pushBtn.disabled = true;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await post('/api/push/unsubscribe', { endpoint: sub.endpoint });
        await sub.unsubscribe();
      } else {
        if ((await Notification.requestPermission()) !== 'granted') return;
        const { key } = await (await fetch('/api/push/key')).json();
        const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
        await post('/api/push/subscribe', s.toJSON());
      }
    } catch (err) {
      const note = $('[data-push-note]');
      if (note) { note.hidden = false; note.textContent = 'Notifications could not be turned on in this browser.'; }
    } finally {
      pushBtn.disabled = false;
      pushState();
    }
  });
  pushState();

  // ---- photo viewer ----
  const dlg = $('.lightbox');
  document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-gallery]');
    if (!open) return;
    if (!dlg) return;
    const photos = JSON.parse(open.dataset.gallery);
    $('.lb-title', dlg).textContent = open.dataset.title;
    const box = $('.lb-photos', dlg);
    box.replaceChildren(...photos.map((p) => Object.assign(document.createElement('img'), { src: p.src, width: p.w, height: p.h, alt: p.alt || '', loading: 'lazy' })));
    dlg.showModal();
    dlg.scrollTop = 0;
  });
  dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  // ---- share & copy ----
  $$('[data-share]').forEach((b) => {
    if (!navigator.share) return;
    b.hidden = false;
    b.addEventListener('click', () => navigator.share({ title: b.dataset.shareTitle, url: b.dataset.share }).catch(() => {}));
  });
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 2000); } catch {}
  }));
})();

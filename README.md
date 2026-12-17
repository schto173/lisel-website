# LISEL website

The website of **LISEL asbl** (*Lieu d'initiatives et de services des étudiants au Luxembourg*), with an installable app for phones and a volunteer area to keep it up to date.

- **Public site**: Home, What's on, Moments, About us, Get involved, Contact
- **App**: installable from the browser (PWA). It works offline for pages already visited and can send a notification when a new event is announced. People can also subscribe to a calendar feed (`/calendar.ics`).
- **Volunteer area** at `/admin`: events, moments (photos), team, page texts, the picture library and accounts.

No WordPress, no build step: one small Node.js app with a SQLite database, in one Docker container.

## Who can do what

| Role | Who | Can |
|------|-----|-----|
| Site owner | one person, set via `OWNER_EMAIL` | everything; adds and removes organisers and volunteers |
| Organiser | e.g. Edith | all content; adds, edits, switches off and removes volunteer accounts |
| Volunteer | this year's volunteers | all content (events, moments, team, page texts, pictures) |

New accounts get a temporary password, which is shown once to whoever created them. At first sign-in the new user must choose their own. Each volunteer has a **year group** (e.g. `2026/27`). When a year's volunteers leave, *Accounts → End of the year* switches all of them off in one go.

Every change is logged and shows up under *Recent changes* on the overview.

## Run it locally

Needs Node.js 22.13 or newer (it uses the built-in `node:sqlite`).

```sh
npm install
OWNER_EMAIL=you@example.com OWNER_PASSWORD='choose-a-long-one' npm start
```

Open http://localhost:3000, and sign in at http://localhost:3000/admin.

On first start the database (`data/lisel.db`) is filled with the starting content in `seed/`: texts, team, recent events and photo moments taken from the old WordPress site.

```sh
npm test         # API and permission tests
```

## Deploy (Docker + Traefik)

```sh
cp .env.example .env    # set DOMAIN, PUBLIC_URL, OWNER_EMAIL, …
docker compose up -d --build
docker compose logs web # shows the owner's temporary password if OWNER_PASSWORD was empty
```

`docker-compose.traefik.yml` adds the Traefik labels (network `traefik_default`, entrypoint `websecure`, cert resolver `letsencrypt`). With Cloudflare in front, keep `TRUST_PROXY=1`, so the login brake sees real visitor IPs.

All data lives in the `lisel-data` volume: `lisel.db` (content, accounts, notification keys) and `uploads/` (pictures). **Back up that volume.** For a consistent copy while the site runs:

```sh
docker compose exec web node -e "new (require('node:sqlite').DatabaseSync)('/data/lisel.db').exec(\"VACUUM INTO '/data/backup.db'\")"
```

Old WordPress addresses (`/about/`, `/students/`, `/2026/06/03/…`) redirect to the new pages.

## Project layout

```
src/
  server.js          app setup, security headers, static files
  start.js           entry point
  public-routes.js   public pages, calendar feeds, manifest
  api.js             sign-in and the admin API (roles checked here)
  views/             page templates (escaped by default, see html.js)
  db.js  auth.js  media.js  push.js  ics.js  seed.js  util.js
public/
  assets/            site.css, app.js (install, notifications, photo viewer)
  admin/             the volunteer area (plain JS, no framework)
  sw.js              service worker (offline + notifications)
  icons/             app icons (made by scripts/make-icons.mjs)
seed/                starting content and photos
scripts/
  import-wp.mjs      pulls texts and photos from the old WordPress site
  prune-seed.mjs     keeps only the seed photos that are used
test/                node:test API tests
```

## Notes

- Pictures are stored as WebP in three sizes (480, 960 and 1600 px) and served with long cache times.
- Descriptions accept simple Markdown (`**bold**`, lists, links). Raw HTML is escaped, and only http(s), mailto and tel links are allowed.
- The keys for notifications (VAPID) are generated on first start and kept in the database. If you lose the database, people have to turn notifications on again.
- The text is English only for now.

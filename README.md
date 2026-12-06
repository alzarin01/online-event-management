# Eventide: Online Event Management and Registration System

A simple full-stack web app. Organizers create and manage events; participants browse, register and cancel.

**Stack:** HTML, CSS, Vanilla JavaScript · Node.js + Express · SQLite (better-sqlite3) · bcrypt (bcryptjs) · express-session

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
cp .env.example .env     # optional locally; defaults work
npm start
```

Open http://localhost:3000. The database file `database/events.db` is created automatically with sample data.

**Demo accounts** (password `Password123`): `organizer@example.com` and `participant@example.com`.

**Admin account** (created automatically on first start): `admin@example.com` / `Admin12345`. The admin sees and can manage all events and participants. On Render, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables to choose your own credentials.

## Features

Register, log in and log out · two roles (organizer, participant) · event create/edit/view/delete · search · seats left · register with a unique registration ID (`REG-XXXXXXXX`) · cancel · participant list · duplicate, capacity and deadline checks · validation on frontend and backend · transactions for register/cancel.

The registration fee is informational only; no payment is processed.

## Project structure

```
server.js            Express setup, sessions, page routes
routes/              auth.js, events.js, registrations.js (JSON API)
middleware/          auth.js (login/role checks), errors.js
database/            db.js (schema + sample data), registrations.js (transactions), sessionStore.js
views/               10 HTML pages
public/css, js       style.css, app.js (shared helpers)
```

## Deploy: GitHub + Render

1. Push to GitHub: `git init && git add . && git commit -m "Initial commit"`, create a repository, then `git remote add origin <url> && git push -u origin main`.
2. On Render: **New → Web Service**, connect the repository.
   - Build command: `npm install`
   - Start command: `npm start`
3. Environment variables: `NODE_ENV=production`, `SESSION_SECRET=<long random string>`, `DB_PATH=/var/data/events.db`.
4. Add a **Persistent Disk** (Render paid plans) with mount path `/var/data`. Without a disk, SQLite data is erased on each redeploy or restart.
5. Deploy. The database and sample events are created on first start.

## Notes

- `bcryptjs` is the pure-JavaScript bcrypt implementation, so no native compiler is needed on Render.
- Sessions are stored in the SQLite file, so logins survive restarts.

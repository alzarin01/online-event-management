const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

// On Render, set DB_PATH to a file on the Persistent Disk (e.g. /var/data/events.db)
const dbPath = process.env.DB_PATH || path.join(__dirname, 'events.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin', 'organizer', 'participant')),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE IF NOT EXISTS events (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  organizer_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title                 TEXT NOT NULL,
  description           TEXT NOT NULL,
  event_date            TEXT NOT NULL,
  event_time            TEXT NOT NULL,
  venue                 TEXT NOT NULL,
  registration_deadline TEXT NOT NULL,
  capacity              INTEGER NOT NULL CHECK (capacity > 0),
  fee                   REAL NOT NULL DEFAULT 0 CHECK (fee >= 0),
  created_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE IF NOT EXISTS registrations (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  registration_code TEXT NOT NULL UNIQUE,
  event_id          INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status            TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'cancelled')),
  registered_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  cancelled_at      TEXT,
  UNIQUE (event_id, user_id)
);

-- Technical table used by the session store (not one of the three main tables)
CREATE TABLE IF NOT EXISTS sessions (
  sid     TEXT PRIMARY KEY,
  data    TEXT NOT NULL,
  expires INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date);
CREATE INDEX IF NOT EXISTS idx_reg_event ON registrations(event_id, status);
`);

// Upgrade databases created before the 'admin' role existed (keeps all data).
function migrateRoles() {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get();
  if (!row || row.sql.includes("'admin'")) return;
  db.pragma('foreign_keys = OFF');
  db.transaction(() => {
    db.exec(`
      CREATE TABLE users_new (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        name          TEXT NOT NULL,
        email         TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role          TEXT NOT NULL CHECK (role IN ('admin', 'organizer', 'participant')),
        created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
      );
      INSERT INTO users_new SELECT id, name, email, password_hash, role, created_at FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `);
  })();
  db.pragma('foreign_keys = ON');
}
migrateRoles();

// Creates the admin account automatically if it does not exist yet.
// Override with ADMIN_EMAIL / ADMIN_PASSWORD environment variables (recommended on Render).
function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin12345';
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return;
  db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run('Administrator', email, bcrypt.hashSync(password, 10), 'admin');
}
seedAdmin();

function seed() {
  if (db.prepare('SELECT COUNT(*) AS c FROM events').get().c > 0) return;
  const hash = bcrypt.hashSync('Password123', 10);
  const addUser = db.prepare('INSERT OR IGNORE INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
  addUser.run('Demo Organizer', 'organizer@example.com', hash, 'organizer');
  addUser.run('Demo Participant', 'participant@example.com', hash, 'participant');
  const org = db.prepare("SELECT id FROM users WHERE email = 'organizer@example.com'").get().id;

  const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const at = (n) => new Date(Date.now() + n * 86400000).toISOString();
  const add = db.prepare(`INSERT INTO events
    (organizer_id, title, description, event_date, event_time, venue, registration_deadline, capacity, fee)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  add.run(org, 'Intro to Web Development Workshop', 'A hands-on beginner workshop covering HTML, CSS and JavaScript. Bring a laptop; no prior experience needed.', day(14), '10:00', 'Room 204, Tech Hub', at(12), 30, 15);
  add.run(org, 'Community Book Fair', 'Meet local authors, swap books and join short reading sessions for all ages.', day(21), '09:30', 'Central Library Hall', at(19), 100, 0);
  add.run(org, 'Startup Pitch Night (limited seats)', 'Five early-stage teams pitch to a panel of mentors. Only a few seats are available.', day(7), '18:00', 'Innovation Lounge', at(5), 3, 10);
  add.run(org, 'Sunrise Photography Walk', 'A guided walk focused on light and composition. Any camera or phone is welcome.', day(30), '06:30', 'Riverside Park, Gate 2', at(28), 20, 5);
  add.run(org, 'Data Science Meetup (registration closed)', 'Lightning talks on practical data science. Registration for this sample event has already closed.', day(3), '17:00', 'Lab 3, Science Building', at(-1), 40, 0);
}
seed();

module.exports = db;

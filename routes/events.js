const express = require('express');
const db = require('../database/db');
const { requireRole } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');
const { registerForEvent } = require('../database/registrations');

const router = express.Router();

const BASE = `SELECT e.*, u.name AS organizer_name,
  (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'registered') AS registered_count
  FROM events e JOIN users u ON u.id = e.organizer_id`;
const ORDER = "ORDER BY (e.event_date < date('now')), e.event_date, e.event_time";

function decorate(e) {
  e.seats_left = Math.max(0, e.capacity - e.registered_count);
  e.deadline_passed = new Date(e.registration_deadline) <= new Date();
  e.registration_open = e.seats_left > 0 && !e.deadline_passed;
  return e;
}

function eventId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'Event not found');
  return id;
}

function ownedEvent(req) {
  const event = db.prepare(BASE + ' WHERE e.id = ?').get(eventId(req));
  if (!event) throw new HttpError(404, 'Event not found');
  if (req.session.user.role !== 'admin' && event.organizer_id !== req.session.user.id) throw new HttpError(403, 'You can only manage your own events');
  return decorate(event);
}

function validateEvent(b) {
  const bad = (m) => { throw new HttpError(400, m); };
  const text = (v) => String(v ?? '').trim();
  const d = {
    title: text(b.title), description: text(b.description), event_date: text(b.event_date),
    event_time: text(b.event_time), venue: text(b.venue)
  };
  if (d.title.length < 3 || d.title.length > 100) bad('Title must be 3–100 characters');
  if (d.description.length < 10 || d.description.length > 2000) bad('Description must be 10–2000 characters');
  if (d.venue.length < 2 || d.venue.length > 120) bad('Venue must be 2–120 characters');

  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.event_date);
  const check = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!m || check.getUTCFullYear() !== +m[1] || check.getUTCMonth() !== +m[2] - 1 || check.getUTCDate() !== +m[3]) {
    bad('Enter a valid event date');
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.event_time)) bad('Enter a valid event time');

  if (typeof b.registration_deadline !== 'string' || !b.registration_deadline || isNaN(new Date(b.registration_deadline))) {
    bad('Enter a valid registration deadline');
  }
  d.registration_deadline = new Date(b.registration_deadline).toISOString();

  const capacity = Number(b.capacity);
  if (b.capacity === '' || b.capacity == null || !Number.isInteger(capacity) || capacity < 1 || capacity > 100000) {
    bad('Capacity must be a whole number between 1 and 100000');
  }
  d.capacity = capacity;

  const fee = Number(b.fee);
  if (b.fee === '' || b.fee == null || !Number.isFinite(fee) || fee < 0 || fee > 100000) {
    bad('Fee must be a number from 0 to 100000 (use 0 for free events)');
  }
  d.fee = Math.round(fee * 100) / 100;
  return d;
}

// Public: browse and search
router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  let rows;
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    rows = db.prepare(`${BASE} WHERE e.title LIKE ? ESCAPE '\\' OR e.description LIKE ? ESCAPE '\\' OR e.venue LIKE ? ESCAPE '\\' ${ORDER}`)
      .all(like, like, like);
  } else {
    rows = db.prepare(`${BASE} ${ORDER}`).all();
  }
  res.json({ events: rows.map(decorate) });
});

// Organizer: own events (must come before '/:id')
router.get('/mine', requireRole('organizer'), (req, res) => {
  if (req.session.user.role === 'admin') {
    return res.json({ events: db.prepare(`${BASE} ORDER BY e.event_date DESC, e.event_time DESC`).all().map(decorate) });
  }
  const rows = db.prepare(`${BASE} WHERE e.organizer_id = ? ORDER BY e.event_date DESC, e.event_time DESC`).all(req.session.user.id);
  res.json({ events: rows.map(decorate) });
});

router.get('/:id', (req, res) => {
  const event = db.prepare(BASE + ' WHERE e.id = ?').get(eventId(req));
  if (!event) throw new HttpError(404, 'Event not found');
  decorate(event);
  const user = req.session.user;
  event.is_owner = !!user && (user.id === event.organizer_id || user.role === 'admin');
  event.my_registration = null;
  if (user && user.role === 'participant') {
    event.my_registration = db.prepare('SELECT id, registration_code, status FROM registrations WHERE event_id = ? AND user_id = ?')
      .get(event.id, user.id) || null;
  }
  res.json({ event });
});

router.post('/', requireRole('organizer'), (req, res) => {
  const d = validateEvent(req.body);
  const info = db.prepare(`INSERT INTO events (organizer_id, title, description, event_date, event_time, venue, registration_deadline, capacity, fee)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(req.session.user.id, d.title, d.description, d.event_date, d.event_time, d.venue, d.registration_deadline, d.capacity, d.fee);
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

router.put('/:id', requireRole('organizer'), (req, res) => {
  const event = ownedEvent(req);
  const d = validateEvent(req.body);
  if (d.capacity < event.registered_count) {
    throw new HttpError(400, `Capacity cannot be lower than the ${event.registered_count} current registrations`);
  }
  db.prepare(`UPDATE events SET title = ?, description = ?, event_date = ?, event_time = ?, venue = ?,
    registration_deadline = ?, capacity = ?, fee = ? WHERE id = ?`)
    .run(d.title, d.description, d.event_date, d.event_time, d.venue, d.registration_deadline, d.capacity, d.fee, event.id);
  res.json({ id: event.id });
});

router.delete('/:id', requireRole('organizer'), (req, res) => {
  const event = ownedEvent(req);
  db.prepare('DELETE FROM events WHERE id = ?').run(event.id); // registrations removed by ON DELETE CASCADE
  res.json({ ok: true });
});

router.get('/:id/participants', requireRole('organizer'), (req, res) => {
  const event = ownedEvent(req);
  const participants = db.prepare(`SELECT r.id, r.registration_code, r.status, r.registered_at, r.cancelled_at, u.name, u.email
    FROM registrations r JOIN users u ON u.id = r.user_id WHERE r.event_id = ? ORDER BY r.registered_at`).all(event.id);
  res.json({ event, participants });
});

router.post('/:id/register', requireRole('participant'), (req, res) => {
  const result = registerForEvent(eventId(req), req.session.user.id);
  res.status(201).json({ registration_id: result.id, registration_code: result.code });
});

module.exports = router;

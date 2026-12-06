// Registration and cancellation run inside SQLite transactions to prevent overbooking.
const crypto = require('crypto');
const db = require('./db');
const { HttpError } = require('../middleware/errors');

const newCode = () => 'REG-' + crypto.randomBytes(4).toString('hex').toUpperCase();

const registerForEvent = db.transaction((eventId, userId) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
  if (!event) throw new HttpError(404, 'Event not found');

  const existing = db.prepare('SELECT * FROM registrations WHERE event_id = ? AND user_id = ?').get(eventId, userId);
  if (existing && existing.status === 'registered') {
    throw new HttpError(409, 'You are already registered for this event');
  }
  if (new Date(event.registration_deadline) <= new Date()) {
    throw new HttpError(400, 'The registration deadline for this event has passed');
  }
  const taken = db.prepare("SELECT COUNT(*) AS c FROM registrations WHERE event_id = ? AND status = 'registered'").get(eventId).c;
  if (taken >= event.capacity) throw new HttpError(409, 'This event is full');

  const code = newCode();
  if (existing) { // re-registering after a cancellation reuses the row (unique event_id + user_id)
    db.prepare(`UPDATE registrations SET status = 'registered', registration_code = ?,
                registered_at = strftime('%Y-%m-%dT%H:%M:%SZ','now'), cancelled_at = NULL WHERE id = ?`)
      .run(code, existing.id);
    return { id: existing.id, code };
  }
  const info = db.prepare('INSERT INTO registrations (registration_code, event_id, user_id) VALUES (?, ?, ?)')
    .run(code, eventId, userId);
  return { id: Number(info.lastInsertRowid), code };
});

const cancelRegistration = db.transaction((registrationId, userId) => {
  const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(registrationId);
  if (!reg) throw new HttpError(404, 'Registration not found');
  if (reg.user_id !== userId) throw new HttpError(403, 'You can only cancel your own registration');
  if (reg.status === 'cancelled') throw new HttpError(409, 'This registration is already cancelled');
  db.prepare(`UPDATE registrations SET status = 'cancelled', cancelled_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?`)
    .run(registrationId);
});

module.exports = { registerForEvent, cancelRegistration };

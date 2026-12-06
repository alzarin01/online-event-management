const express = require('express');
const db = require('../database/db');
const { requireLogin, requireRole } = require('../middleware/auth');
const { HttpError } = require('../middleware/errors');
const { cancelRegistration } = require('../database/registrations');

const router = express.Router();

function regId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(404, 'Registration not found');
  return id;
}

router.get('/mine', requireRole('participant'), (req, res) => {
  const registrations = db.prepare(`SELECT r.id, r.registration_code, r.status, r.registered_at,
      e.id AS event_id, e.title, e.event_date, e.event_time, e.venue, e.fee
    FROM registrations r JOIN events e ON e.id = r.event_id
    WHERE r.user_id = ? ORDER BY r.registered_at DESC`).all(req.session.user.id);
  res.json({ registrations });
});

router.get('/:id', requireLogin, (req, res) => {
  const reg = db.prepare(`SELECT r.id, r.registration_code, r.status, r.registered_at, r.cancelled_at, r.user_id,
      e.id AS event_id, e.title, e.event_date, e.event_time, e.venue, e.fee, e.organizer_id,
      u.name AS participant_name, u.email AS participant_email
    FROM registrations r JOIN events e ON e.id = r.event_id JOIN users u ON u.id = r.user_id
    WHERE r.id = ?`).get(regId(req));
  if (!reg) throw new HttpError(404, 'Registration not found');
  const me = req.session.user.id;
  if (reg.user_id !== me && reg.organizer_id !== me && req.session.user.role !== 'admin') throw new HttpError(403, 'You cannot view this registration');
  res.json({ registration: reg });
});

router.post('/:id/cancel', requireRole('participant'), (req, res) => {
  cancelRegistration(regId(req), req.session.user.id);
  res.json({ ok: true });
});

module.exports = router;

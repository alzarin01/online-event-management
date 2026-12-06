const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database/db');
const { HttpError } = require('../middleware/errors');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function startSession(req, res, next, user, status) {
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.user = { id: user.id, name: user.name, role: user.role };
    res.status(status).json({ user: req.session.user });
  });
}

router.post('/register', (req, res, next) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const role = req.body.role;

  if (name.length < 2 || name.length > 60) throw new HttpError(400, 'Name must be 2–60 characters');
  if (!EMAIL_RE.test(email) || email.length > 120) throw new HttpError(400, 'Enter a valid email address');
  if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new HttpError(400, 'Password must be 8–72 characters and include a letter and a number');
  }
  if (!['organizer', 'participant'].includes(role)) throw new HttpError(400, 'Choose a role: organizer or participant');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    throw new HttpError(409, 'An account with this email already exists');
  }

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)').run(name, email, hash, role);
  startSession(req, res, next, { id: Number(info.lastInsertRowid), name, role }, 201);
});

router.post('/login', (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) throw new HttpError(400, 'Enter your email and password');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  startSession(req, res, next, user, 200);
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('eventide.sid');
    res.json({ ok: true });
  });
});

router.get('/me', (req, res) => res.json({ user: req.session.user || null }));

module.exports = router;

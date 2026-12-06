require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const db = require('./database/db');
const createSessionStore = require('./database/sessionStore');

const app = express();
const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET must be set when NODE_ENV=production');
  process.exit(1);
}
if (isProd) app.set('trust proxy', 1); // Render terminates HTTPS in front of the app

app.use(express.json({ limit: '10kb' }));
app.use(session({
  store: createSessionStore(session, db),
  name: 'eventide.sid',
  secret: process.env.SESSION_SECRET || 'dev-only-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/registrations', require('./routes/registrations'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

const pages = {
  '/': 'home.html',
  '/login': 'login.html',
  '/register': 'register.html',
  '/events': 'events.html',
  '/event': 'event-details.html',
  '/dashboard': 'dashboard.html',
  '/event-form': 'event-form.html',
  '/participants': 'participants.html',
  '/my-registrations': 'my-registrations.html',
  '/confirmation': 'confirmation.html'
};
for (const [route, file] of Object.entries(pages)) {
  app.get(route, (req, res) => res.sendFile(path.join(__dirname, 'views', file)));
}
app.use((req, res) => res.status(404).type('text').send('Page not found'));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong on the server' : err.message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Eventide running on port ${PORT}`));

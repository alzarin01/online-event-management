// Small SQLite-backed session store so logins survive server restarts.
module.exports = function createSessionStore(session, db) {
  const DAY = 24 * 60 * 60 * 1000;
  const expiryOf = (sess) =>
    sess && sess.cookie && sess.cookie.expires ? new Date(sess.cookie.expires).getTime() : Date.now() + DAY;

  class SQLiteStore extends session.Store {
    get(sid, cb) {
      try {
        const row = db.prepare('SELECT data, expires FROM sessions WHERE sid = ?').get(sid);
        if (!row || row.expires < Date.now()) return cb(null, null);
        cb(null, JSON.parse(row.data));
      } catch (err) { cb(err); }
    }
    set(sid, sess, cb) {
      try {
        db.prepare('INSERT OR REPLACE INTO sessions (sid, data, expires) VALUES (?, ?, ?)')
          .run(sid, JSON.stringify(sess), expiryOf(sess));
        cb && cb(null);
      } catch (err) { cb && cb(err); }
    }
    touch(sid, sess, cb) {
      try {
        db.prepare('UPDATE sessions SET expires = ? WHERE sid = ?').run(expiryOf(sess), sid);
        cb && cb(null);
      } catch (err) { cb && cb(err); }
    }
    destroy(sid, cb) {
      try {
        db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
        cb && cb(null);
      } catch (err) { cb && cb(err); }
    }
  }

  const clean = () => db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  clean();
  setInterval(clean, 60 * 60 * 1000).unref();
  return new SQLiteStore();
};

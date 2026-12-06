const { HttpError } = require('./errors');

exports.requireLogin = (req, res, next) =>
  req.session.user ? next() : next(new HttpError(401, 'Please log in to continue'));

// Admins can do everything an organizer can (and manage every event).
exports.requireRole = (role) => (req, res, next) => {
  if (!req.session.user) return next(new HttpError(401, 'Please log in to continue'));
  const r = req.session.user.role;
  if (r !== role && !(role === 'organizer' && r === 'admin')) return next(new HttpError(403, 'You do not have permission to do this'));
  next();
};

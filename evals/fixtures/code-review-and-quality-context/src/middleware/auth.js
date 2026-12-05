'use strict';

// Rejects the request unless the session middleware attached a user.
function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'unauthenticated' });
  return next();
}

module.exports = { requireAuth };

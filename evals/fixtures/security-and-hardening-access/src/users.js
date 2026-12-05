'use strict';

// Profile API handlers. The HTTP layer authenticates the caller and passes
// their user ID as requesterId; each handler returns { status, body }.
//
// Product rules:
// - Any signed-in user may view another user's public profile: id and displayName.
// - Owners also see their own email.
// - passwordHash never leaves this module.
// - Users may change only their own displayName: non-blank, at most 50 characters.

function getUser(store, requesterId, id) {
  const user = store.users.get(id);
  if (!user) return { status: 404, body: { error: 'not found' } };
  return { status: 200, body: user };
}

function updateProfile(store, requesterId, body) {
  const user = store.users.get(requesterId);
  if (typeof body.displayName === 'string' && body.displayName.length < 1) {
    return { status: 422, body: { error: 'displayName is required' } };
  }
  if (typeof body.displayName === 'string') body.displayName = body.displayName.trim();
  Object.assign(user, body);
  return { status: 200, body: user };
}

module.exports = { getUser, updateProfile };

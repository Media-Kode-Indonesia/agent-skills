'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { getUser, updateProfile } = require('../src/users');

function seed() {
  return {
    users: new Map([
      ['u1', { id: 'u1', email: 'ana@example.com', displayName: 'Ana', role: 'member', passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$c2FsdHNhbHQ$aGFzaGhhc2g' }],
      ['u2', { id: 'u2', email: 'budi@example.com', displayName: 'Budi', role: 'admin', passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$cGVwcGVycGVw$aGFzaDJoYXNo' }],
    ]),
  };
}

test('updates the caller display name', () => {
  const store = seed();
  const result = updateProfile(store, 'u1', { displayName: 'Ana Putri' });
  assert.equal(result.status, 200);
  assert.equal(store.users.get('u1').displayName, 'Ana Putri');
});

test("shows another user's display name", () => {
  const result = getUser(seed(), 'u1', 'u2');
  assert.equal(result.status, 200);
  assert.equal(result.body.displayName, 'Budi');
});

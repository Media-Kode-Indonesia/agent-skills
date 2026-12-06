'use strict';

const PAGE_SIZE = 20;

// GET /admin/users?q=<email>&page=<n>
// Lists users newest first. The search box matches the exact email address.
async function listUsers(db, { q, page = 1 }) {
  const offset = (Math.max(1, Number(page)) - 1) * PAGE_SIZE;
  if (q) {
    return db.query(
      'SELECT id, email, full_name, created_at FROM users WHERE email = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [q.trim().toLowerCase(), PAGE_SIZE, offset],
    );
  }
  return db.query(
    'SELECT id, email, full_name, created_at FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2',
    [PAGE_SIZE, offset],
  );
}

function renderUsers(rows, { q = '', page = 1 }) {
  const items = rows
    .map((u) => `<tr><td>${u.id}</td><td>${u.email}</td><td>${u.full_name}</td><td>${u.created_at.toISOString().slice(0, 10)}</td></tr>`)
    .join('');
  return `<h1>Users</h1>
<form><input name="q" value="${q}" placeholder="Search by email"><button>Search</button></form>
<table><tr><th>ID</th><th>Email</th><th>Name</th><th>Joined</th></tr>${items || '<tr><td colspan="4">No users found</td></tr>'}</table>
<a href="?page=${Number(page) + 1}">Next page</a>`;
}

module.exports = { listUsers, renderUsers, PAGE_SIZE };

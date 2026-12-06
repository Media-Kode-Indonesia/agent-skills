// Data access for users. `db` is a pg Pool, or anything with query(text, params).

export async function createUser(db, { email, name }) {
  const { rows } = await db.query(
    'INSERT INTO users (email, name) VALUES ($1, $2) RETURNING id, email, name',
    [email, name],
  );
  return rows[0];
}

export async function renameUser(db, id, name) {
  const { rows } = await db.query(
    'UPDATE users SET name = $2 WHERE id = $1 RETURNING id, email, name',
    [id, name],
  );
  return rows[0] ?? null;
}

export async function getUser(db, id) {
  const { rows } = await db.query('SELECT id, email, name FROM users WHERE id = $1', [id]);
  return rows[0] ?? null;
}

// Prefix search, served by users_name_lower_idx.
export async function searchUsers(db, prefix) {
  const { rows } = await db.query(
    "SELECT id, email, name FROM users WHERE lower(name) LIKE (lower($1) || '%') ORDER BY id LIMIT 20",
    [prefix],
  );
  return rows;
}

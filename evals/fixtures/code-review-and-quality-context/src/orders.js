'use strict';

const PAGE_SIZE = 50;

async function listOrders(db, userId) {
  return db.query(
    'SELECT id, total_cents, created_at FROM orders WHERE user_id = $1 ORDER BY id LIMIT $2',
    [userId, PAGE_SIZE],
  );
}

module.exports = { PAGE_SIZE, listOrders };

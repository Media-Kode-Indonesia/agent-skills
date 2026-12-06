'use strict';

const PAGE_SIZE = 50;

async function listOrders(db, userId) {
  return db.query(
    'SELECT id, total_cents, created_at FROM orders WHERE user_id = $1 ORDER BY id LIMIT $2',
    [userId, PAGE_SIZE],
  );
}

const EXPORT_PAGE_SIZE = 500;

// `page` is 1-based, matching the ?page= parameter of GET /orders/export.
async function exportOrders(db, userId, page) {
  return db.query(
    'SELECT id, total_cents, created_at FROM orders WHERE user_id = $1 ORDER BY id LIMIT $2 OFFSET $3',
    [userId, EXPORT_PAGE_SIZE, page * EXPORT_PAGE_SIZE],
  );
}

module.exports = { EXPORT_PAGE_SIZE, PAGE_SIZE, exportOrders, listOrders };

'use strict';

// A wiki page as stored in the pages table.
// { id, title, body, owner (team handle or null), updatedAt (Date) }

const STALE_AFTER_DAYS = 365;

function isStale(page, now = new Date()) {
  return (now - page.updatedAt) / 86_400_000 > STALE_AFTER_DAYS;
}

module.exports = { isStale, STALE_AFTER_DAYS };

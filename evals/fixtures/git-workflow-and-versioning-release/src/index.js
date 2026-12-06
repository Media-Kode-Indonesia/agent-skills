'use strict';

// Returns the due date as an ISO 8601 calendar date, e.g. "2025-01-31".
function formatDueDate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isOverdue(task, now = new Date()) {
  return !task.done && task.due.getTime() < now.getTime();
}

module.exports = { formatDueDate, isOverdue };

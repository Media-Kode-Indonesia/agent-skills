'use strict';

// Formats rows as CSV, for a planned "download as CSV" button.
function toCsv(rows) {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = rows.map((row) => headers.map((h) => row[h]).join(','));
  return [headers.join(','), ...lines].join('\n');
}

module.exports = { toCsv };

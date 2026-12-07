'use strict';

function rank(rows, query) {
  const q = query.toLowerCase();
  return rows
    .map((row) => ({ row, score: row.name.toLowerCase().startsWith(q) ? 2 : row.name.toLowerCase().includes(q) ? 1 : 0 }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.row.name.localeCompare(b.row.name))
    .map((r) => r.row);
}

module.exports = { rank };

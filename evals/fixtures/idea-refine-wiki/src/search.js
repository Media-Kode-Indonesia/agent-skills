'use strict';

// Teamwiki search: returns pages whose title contains the query.
// Page bodies are not indexed.
function searchPages(pages, query) {
  const q = query.trim();
  if (!q) return [];
  return pages
    .filter((page) => page.title.includes(q))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 10);
}

module.exports = { searchPages };

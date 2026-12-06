'use strict';

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderTaskList(tasks) {
  const rows = tasks.map((t) => `<li>${escapeHtml(t.title)}
      <form method="post" action="/api/tasks/${t.id}/share"><input name="email" type="email" aria-label="Share with (email)"><button>Share</button></form>
    </li>`);
  return `<!doctype html><html lang="en"><title>Tasks</title><ul>${rows.join('')}</ul></html>`;
}

module.exports = { renderTaskList };

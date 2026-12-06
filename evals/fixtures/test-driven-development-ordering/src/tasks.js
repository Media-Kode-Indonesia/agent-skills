'use strict';

// Tasks arrive from the legacy API with createdAt formatted for display: 'DD/MM/YYYY'.
// The task list shows the newest task first.
function listTasks(tasks) {
  return [...tasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

module.exports = { listTasks };

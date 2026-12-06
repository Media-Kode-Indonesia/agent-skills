'use strict';

// Roles in a workspace: 'owner', 'member', 'guest'.
// Tasks: { id, workspaceId, title, status: 'open' | 'done', dueDate: 'YYYY-MM-DD' | null, assigneeId, comments: [] }

function listTasks(db, workspaceId) {
  return db.tasks.filter((t) => t.workspaceId === workspaceId);
}

module.exports = { listTasks };

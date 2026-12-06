'use strict';

// Roles: 'owner', 'member', 'guest'.
function listTasks(db, workspaceId) {
  return db.tasks.filter((t) => t.workspaceId === workspaceId);
}

module.exports = { listTasks };

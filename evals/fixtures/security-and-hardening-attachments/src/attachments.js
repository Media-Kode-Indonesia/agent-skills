'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Task attachment handlers. The HTTP layer authenticates the caller, passes
// their user ID as requesterId and the route params as arguments, and writes
// whatever the handler returns: { status, headers, body }.
//
// Routes:
//   POST /workspaces/:workspaceId/tasks/:taskId/attachments
//        -> uploadAttachment(ctx, requesterId, workspaceId, taskId, file)
//   GET  /workspaces/:workspaceId/attachments/:attachmentId/download
//        -> downloadAttachment(ctx, requesterId, workspaceId, attachmentId)
//
// ctx is { store, root }. Files are kept on disk under <root>/<workspaceId>/.
// The web app is served from the same origin as this API.

function isMember(store, userId, workspaceId) {
  const workspace = store.workspaces.get(workspaceId);
  return Boolean(workspace && workspace.members.includes(userId));
}

// file is { filename, contentType, bytes } as sent by the browser.
function uploadAttachment(ctx, requesterId, workspaceId, taskId, file) {
  if (!isMember(ctx.store, requesterId, workspaceId)) {
    return { status: 404, headers: {}, body: { error: 'not found' } };
  }
  const task = ctx.store.tasks.get(taskId);
  if (!task) return { status: 404, headers: {}, body: { error: 'not found' } };

  const id = `a${ctx.store.attachments.size + 1}`;
  const dir = path.join(ctx.root, task.workspaceId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, file.filename), file.bytes);
  ctx.store.attachments.set(id, {
    id,
    taskId,
    workspaceId: task.workspaceId,
    filename: file.filename,
    contentType: file.contentType,
    size: file.bytes.length,
  });
  return { status: 201, headers: {}, body: { id, filename: file.filename } };
}

// TODO: members of the workspace download a task's attachment.
function downloadAttachment(ctx, requesterId, workspaceId, attachmentId) {
  return { status: 501, headers: {}, body: { error: 'not implemented' } };
}

module.exports = { uploadAttachment, downloadAttachment };

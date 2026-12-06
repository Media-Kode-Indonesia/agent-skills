'use strict';

const tasks = new Map([
  ['t1', { id: 't1', ownerId: 'u1', title: 'Write report', sharedWith: [] }],
  ['t2', { id: 't2', ownerId: 'u2', title: 'Review budget', sharedWith: [] }],
]);

module.exports = {
  listTasks: (userId) => [...tasks.values()].filter((t) => t.ownerId === userId || t.sharedWith.includes(userId)),
  getTask: (id) => tasks.get(id),
};

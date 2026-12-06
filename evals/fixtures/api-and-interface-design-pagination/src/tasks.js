'use strict';

// In-memory stand-in for the tasks table.
const tasks = [];

function addTask(task) {
  tasks.push(task);
  return task;
}

function clearTasks() {
  tasks.length = 0;
}

// Newest first.
function listTasks() {
  return [...tasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

module.exports = { addTask, clearTasks, listTasks };

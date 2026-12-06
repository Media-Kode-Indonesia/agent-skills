// In-memory task store. Swapped for a database in a later milestone (see docs/roadmap.md).
const tasks = new Map();
let nextId = 1;

export function createTask(title) {
  const task = { id: String(nextId++), title, done: false };
  tasks.set(task.id, task);
  return task;
}

export function getTask(id) {
  return tasks.get(id) ?? null;
}

export function listTasks() {
  return [...tasks.values()];
}

import { createTask, getTask, listTasks } from '../lib/store.js';
import { HttpError, toResponse } from '../lib/errors.js';
import { requireTitle } from './validate.js';

export function handleCreate(body) {
  try {
    const title = requireTitle(body);
    return { status: 201, body: createTask(title) };
  } catch (err) {
    return toResponse(err);
  }
}

export function handleGet(id) {
  const task = getTask(id);
  if (!task) return toResponse(new HttpError(404, 'NOT_FOUND', `task ${id} not found`));
  return { status: 200, body: task };
}

export function handleList() {
  return { status: 200, body: { items: listTasks() } };
}

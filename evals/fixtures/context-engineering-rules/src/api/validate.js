import { HttpError } from '../lib/errors.js';

export function requireTitle(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  if (!title) throw new HttpError(400, 'VALIDATION', 'title is required');
  if (title.length > 200) throw new HttpError(400, 'VALIDATION', 'title must be at most 200 characters');
  return title;
}

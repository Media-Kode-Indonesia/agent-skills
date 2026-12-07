export type Task = {
  id: string;
  title: string;
  done: boolean;
  dueDate: string | null; // YYYY-MM-DD
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  if (!res.ok) throw new ApiError(res.status, await res.text());
  return res.json() as Promise<T>;
}

export function fetchTasks(projectId: string): Promise<Task[]> {
  return request<Task[]>(`/api/projects/${projectId}/tasks`);
}

// Resolves with the saved task. Rejects with ApiError, for example 409 when
// the task was deleted or archived by someone else, or a TypeError when the
// network is down.
export function setTaskDone(taskId: string, done: boolean): Promise<Task> {
  return request<Task>(`/api/tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify({ done }),
  });
}

import { useEffect, useState } from 'react';
import { fetchTasks, type Task } from './api';

export function TaskList({ projectId }: { projectId: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    fetchTasks(projectId).then(setTasks).catch(() => {});
  }, [projectId]);

  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <li key={task.id} className="task-list__item">
          <a
            href={`/tasks/${task.id}`}
            className={task.done ? 'task-list__title task-list__title--done' : 'task-list__title'}
          >
            {task.title}
          </a>
          {task.dueDate && <span className="task-list__due">{task.dueDate}</span>}
        </li>
      ))}
    </ul>
  );
}

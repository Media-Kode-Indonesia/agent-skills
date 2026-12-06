import { useState } from 'react';
import { EditTaskDialog } from './EditTaskDialog';
import { PencilIcon } from './icons';

type Task = { id: string; title: string };

export function TaskRow({ task, onRename }: { task: Task; onRename: (id: string, title: string) => void }) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="task-row">
      <span>{task.title}</span>
      <div className="icon-button" onClick={() => setEditing(true)}>
        <PencilIcon />
      </div>
      <EditTaskDialog
        task={task}
        isOpen={editing}
        onClose={() => setEditing(false)}
        onSave={(title) => { onRename(task.id, title); setEditing(false); }}
      />
    </li>
  );
}

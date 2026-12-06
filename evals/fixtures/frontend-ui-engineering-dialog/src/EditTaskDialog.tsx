import { useEffect, useRef, useState } from 'react';
import { XIcon } from './icons';

type Task = { id: string; title: string };

type EditTaskDialogProps = {
  task: Task;
  isOpen: boolean;
  onClose: () => void;
  onSave: (title: string) => void;
};

export function EditTaskDialog({ task, isOpen, onClose, onSave }: EditTaskDialogProps) {
  const [title, setTitle] = useState(task.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  return (
    <dialog open={isOpen} className="dialog">
      <div className="dialog-header">
        <span className="dialog-title">Edit task</span>
        <button className="icon-button" onClick={onClose}>
          <XIcon />
        </button>
      </div>
      <input
        ref={inputRef}
        className="input"
        placeholder="Task title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="dialog-actions">
        <button className="button" onClick={() => onSave(title)}>Save</button>
      </div>
    </dialog>
  );
}

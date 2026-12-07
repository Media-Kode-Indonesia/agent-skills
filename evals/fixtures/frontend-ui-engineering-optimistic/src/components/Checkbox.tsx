import { useId, type ReactNode } from 'react';

type CheckboxProps = {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
};

export function Checkbox({ label, checked, onChange, hideLabel = false, disabled = false, className = '' }: CheckboxProps) {
  const id = useId();
  return (
    <span className={`checkbox ${className}`.trim()}>
      <input
        id={id}
        type="checkbox"
        className="checkbox__input"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'checkbox__label'}>
        {label}
      </label>
    </span>
  );
}

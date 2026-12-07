// Placeholder rows while content loads. Announces `label` once to screen readers.
export function Skeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div role="status" className="skeleton">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} aria-hidden="true" className="skeleton__row" />
      ))}
    </div>
  );
}

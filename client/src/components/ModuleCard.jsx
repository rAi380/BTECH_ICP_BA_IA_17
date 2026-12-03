export default function ModuleCard({ name, onRemove }) {
  return (
    <article className="module-card">
      <span className="module-symbol" aria-hidden="true">
        +
      </span>
      <div className="module-card-copy">
        <strong>{name}</strong>
        <span>Draft selection · not yet validated</span>
      </div>
      <button
        className="icon-button"
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name}`}
        title={`Remove ${name}`}
      >
        ×
      </button>
    </article>
  );
}

export default function BuildSummary({ basics, modules, options }) {
  return (
    <section className="summary-card" aria-labelledby="summary-title">
      <div className="summary-heading">
        <div>
          <span className="eyebrow">YOUR PROJECT</span>
          <h3 id="summary-title">{basics.projectName || "Untitled project"}</h3>
        </div>
        <span className="status-pill">Draft</span>
      </div>
      <dl className="summary-list">
        <div>
          <dt>Store name</dt>
          <dd>{basics.storeName || "Not set"}</dd>
        </div>
        <div>
          <dt>Industry</dt>
          <dd>{basics.industry || "Not set"}</dd>
        </div>
        <div>
          <dt>Draft modules</dt>
          <dd>{modules.length ? modules.join(", ") : "None selected"}</dd>
        </div>
        <div>
          <dt>Preferences</dt>
          <dd>
            {options.visualStyle} · {options.language}
            {options.includeSampleData ? " · Sample data requested" : ""}
          </dd>
        </div>
      </dl>
      {basics.description && (
        <div className="summary-description">
          <span className="eyebrow">DESCRIPTION</span>
          <p>{basics.description}</p>
        </div>
      )}
    </section>
  );
}

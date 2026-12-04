import { Pencil, Wrench, X } from 'lucide-react';

export default function BuildDetailModal({ build, isLoading, onEdit, onOpenBuilder, onClose }) {
  if (!build && !isLoading) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="detail-title">{build?.name || 'Build Details'}</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {isLoading ? (
          <div className="state-box" style={{ padding: '28px 12px' }}>
            <div className="spinner" />
            <p>Loading build configuration...</p>
          </div>
        ) : (
          <div className="form-stack">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <span className="currency-badge">Currency: {build.currency || 'INR'}</span>
              {(build.store?.theme?.primary || build.theme?.primaryColor) && (
                <span className="color-swatch-row">
                  <span
                    className="color-swatch"
                    style={{ backgroundColor: build.store?.theme?.primary || build.theme.primaryColor }}
                  />
                  {build.store?.theme?.primary || build.theme.primaryColor}
                </span>
              )}
              {build.updatedAt && (
                <span className="build-meta">
                  Updated {new Date(build.updatedAt).toLocaleString()}
                </span>
              )}
            </div>

            <div>
              <div className="form-label" style={{ marginBottom: 6 }}>
                Modules
              </div>
              {build.modules?.length ? (
                <div className="modules-list">
                  {build.modules.map((mod) => (
                    <span key={mod} className="module-chip">
                      {mod}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="build-meta">No modules selected</span>
              )}
            </div>

            <div>
              <div className="form-label" style={{ marginBottom: 6 }}>
                Full Configuration Payload
              </div>
              <pre className="code-preview">
                {JSON.stringify(
                  {
                    name: build.name,
                    currency: build.currency,
                    theme: build.theme,
                    modules: build.modules,
                    options: build.options
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          </div>
        )}

        {!isLoading && build && (
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onEdit(build)}>
              <Pencil size={15} />
              Edit
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onOpenBuilder(build)}>
              <Wrench size={15} />
              Open in Builder
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

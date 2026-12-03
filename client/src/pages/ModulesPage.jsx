import { useNavigate } from 'react-router-dom';
import { ArrowRight, Package } from 'lucide-react';
import { MODULES_CATALOG } from '../data/modulesCatalog';

export default function ModulesPage() {
  const navigate = useNavigate();

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Module Catalogue</h1>
          <p className="page-subtitle">
            Core commerce modules available for your generated MERN e-commerce store.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/builder')}>
          Launch 5-Step Wizard
          <ArrowRight size={16} />
        </button>
      </div>

      <div className="modules-catalog-grid">
        {MODULES_CATALOG.map((mod) => (
          <div
            key={mod.key}
            className="card"
            style={{
              padding: 20,
              borderTop: `3px solid ${mod.accent}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span
                  className="stat-icon"
                  style={{
                    width: 36,
                    height: 36,
                    background: `${mod.accent}22`,
                    color: mod.accent
                  }}
                >
                  <Package size={18} />
                </span>
                <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{mod.name}</h2>
              </div>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                {mod.description}
              </p>
            </div>

            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              <div>
                <strong>Required deps:</strong>{' '}
                {mod.requiredDeps.length ? mod.requiredDeps.join(', ') : 'None'}
              </div>
              <div>
                <strong>Optional deps:</strong>{' '}
                {mod.optionalDeps.length ? mod.optionalDeps.join(', ') : 'None'}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

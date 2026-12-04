import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Package, RefreshCw } from 'lucide-react';
import { generatorApi } from '../services/api';

export default function ModulesPage() {
  const navigate = useNavigate();
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadModules = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await generatorApi.getModules();
      setModules(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load module catalogue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadModules();
  }, []);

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

      {loading ? (
        <div className="card state-box">
          <div className="spinner" />
          <p>Loading module catalogue...</p>
        </div>
      ) : error ? (
        <div className="card state-box">
          <AlertCircle size={32} color="var(--danger)" />
          <h3>Could not load modules</h3>
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={loadModules}>
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      ) : (
        <div className="modules-catalog-grid">
          {modules.map((mod) => (
            <div
              key={mod.key}
              className="card"
              style={{
                padding: 20,
                borderTop: '3px solid #6366F1',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <span className="stat-icon" style={{ width: 36, height: 36 }}>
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
                  <strong>Dependencies:</strong>{' '}
                  {mod.dependsOn?.length ? mod.dependsOn.join(', ') : 'None'}
                </div>
                <div>
                  <strong>Options:</strong>{' '}
                  {Object.keys(mod.options || {}).length
                    ? Object.keys(mod.options).join(', ')
                    : 'None'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

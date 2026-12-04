import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Cpu,
  Eye,
  FolderKanban,
  Layers,
  Package,
  Pencil,
  PlusCircle,
  RefreshCw,
  Sparkles,
  Trash2
} from 'lucide-react';
import { buildsApi } from '../services/api';
import { MODULES_CATALOG } from '../data/modulesCatalog';
import { useToast } from '../context/ToastContext';
import BuildDetailModal from '../components/BuildDetailModal';
import BuildFormModal from '../components/BuildFormModal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [builds, setBuilds] = useState([]);
  const [totalBuilds, setTotalBuilds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewingBuild, setViewingBuild] = useState(null);
  const [editingBuild, setEditingBuild] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingBuild, setDeletingBuild] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await buildsApi.getMine({ page: 1, limit: 6 });
      setBuilds(res.data.items || []);
      setTotalBuilds(res.data.total ?? (res.data.items?.length || 0));
    } catch (err) {
      setError(err.message || 'Unable to fetch dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSaveEdit = async (payload) => {
    if (!editingBuild?._id) return;
    setSaving(true);
    try {
      await buildsApi.update(editingBuild._id, payload);
      showToast({
        type: 'success',
        title: 'Build updated',
        message: `"${payload.name}" was updated.`
      });
      setEditingBuild(null);
      await loadDashboard();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingBuild) return;
    setDeleting(true);
    try {
      await buildsApi.remove(deletingBuild._id);
      showToast({
        type: 'success',
        title: 'Build deleted',
        message: `"${deletingBuild.name}" was removed.`
      });
      setDeletingBuild(null);
      await loadDashboard();
    } catch (err) {
      showToast({ type: 'error', title: 'Delete failed', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      {/* Hero Banner */}
      <section className="hero-banner">
        <div>
          <div className="hero-badge">
            <Sparkles size={14} />
            Autonomous MERN E-Commerce Platform
          </div>
          <h1 className="hero-title">Turn your idea into a complete e-commerce platform.</h1>
          <p className="hero-subtitle">
            Configure your store, select modules, resolve dependencies, and generate a runnable MERN
            application.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => navigate('/builder')}
            >
              <PlusCircle size={18} />
              Create New Store
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              onClick={() => navigate('/builds')}
            >
              View All Builds
              <ArrowRight size={17} />
            </button>
          </div>
        </div>

        <div>
          <pre className="code-preview">
            {`// 5-Step Builder Pipeline
1. Basics   -> Store name, currency, theme
2. Modules  -> Products, Cart, Orders, Payments
3. Options  -> Razorpay / Stripe & catalog flags
4. Review   -> Save blueprint to MongoDB
5. Generate -> Download runnable MERN ZIP`}
          </pre>
        </div>
      </section>

      {/* Real Statistics */}
      <section className="stats-grid" aria-label="Dashboard statistics">
        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'var(--primary-soft)', color: '#a78bfa' }}>
            <FolderKanban size={22} />
          </div>
          <div>
            <div className="stat-value">{loading ? '—' : totalBuilds}</div>
            <div className="stat-label">Total Saved Builds</div>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'rgba(6, 182, 212, 0.16)', color: '#22d3ee' }}>
            <Package size={22} />
          </div>
          <div>
            <div className="stat-value">{MODULES_CATALOG.length}</div>
            <div className="stat-label">Available Modules</div>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
            <Layers size={22} />
          </div>
          <div>
            <div className="stat-value">{loading ? '—' : builds.length}</div>
            <div className="stat-label">Recent Projects Loaded</div>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning-text)' }}>
            <Cpu size={22} />
          </div>
          <div>
            <div className="stat-value" style={{ fontSize: '1rem' }}>
              Pending Merge
            </div>
            <div className="stat-label">Generator Engine API</div>
          </div>
        </div>
      </section>

      {/* Recent Builds */}
      <div className="page-header" style={{ marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Recent Builds</h2>
          <p className="page-subtitle">Latest store configurations saved to your account</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard}>
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="card state-box">
          <div className="spinner" />
          <p>Loading recent builds...</p>
        </div>
      ) : error ? (
        <div className="card state-box">
          <AlertCircle size={30} color="var(--danger)" />
          <h3>Unable to load builds</h3>
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={loadDashboard}>
            Retry
          </button>
        </div>
      ) : builds.length === 0 ? (
        <div className="card state-box">
          <h3>No builds saved yet</h3>
          <p>Launch the 5-step wizard to configure and save your first e-commerce platform.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/builder')}>
            <PlusCircle size={16} />
            Create New Store
          </button>
        </div>
      ) : (
        <div className="builds-grid">
          {builds.map((build) => (
            <article key={build._id} className="card build-card">
              <div className="form-stack" style={{ gap: 10 }}>
                <div className="build-card-top">
                  <h3 className="build-name">{build.name}</h3>
                  <span className="currency-badge">{build.currency || 'INR'}</span>
                </div>

                {(build.store?.theme?.primary || build.theme?.primaryColor) && (
                  <div className="color-swatch-row">
                    <span
                      className="color-swatch"
                      style={{ backgroundColor: build.store?.theme?.primary || build.theme.primaryColor }}
                    />
                    <span>Theme: {build.store?.theme?.primary || build.theme.primaryColor}</span>
                  </div>
                )}

                <div className="modules-list">
                  {build.modules?.length ? (
                    build.modules.map((mod) => (
                      <span key={mod} className="module-chip">
                        {mod}
                      </span>
                    ))
                  ) : (
                    <span className="build-meta">No modules selected</span>
                  )}
                </div>

                {build.updatedAt && (
                  <div className="build-meta">
                    Updated {new Date(build.updatedAt).toLocaleDateString()}
                  </div>
                )}
              </div>

              <div className="build-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setViewingBuild(build)}
                >
                  <Eye size={14} />
                  View
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingBuild(build)}
                >
                  <Pencil size={14} />
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--danger)' }}
                  onClick={() => setDeletingBuild(build)}
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <BuildDetailModal
        build={viewingBuild}
        isLoading={false}
        onEdit={(b) => {
          setViewingBuild(null);
          setEditingBuild(b);
        }}
        onOpenBuilder={(b) => navigate(`/builder/${b._id}`)}
        onClose={() => setViewingBuild(null)}
      />

      <BuildFormModal
        isOpen={Boolean(editingBuild)}
        initialBuild={editingBuild}
        isSaving={saving}
        onSave={handleSaveEdit}
        onClose={() => {
          if (!saving) setEditingBuild(null);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingBuild)}
        title="Delete Saved Build"
        message={`Are you sure you want to delete "${deletingBuild?.name}"?`}
        confirmLabel="Delete Build"
        isProcessing={deleting}
        onConfirm={handleDelete}
        onCancel={() => {
          if (!deleting) setDeletingBuild(null);
        }}
      />
    </div>
  );
}

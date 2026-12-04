import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FolderOpen,
  Pencil,
  Plus,
  RefreshCw,
  Trash2
} from 'lucide-react';
import { buildsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import BuildFormModal from '../components/BuildFormModal';
import BuildDetailModal from '../components/BuildDetailModal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function MyBuildsPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [builds, setBuilds] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 9, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal states
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingBuild, setEditingBuild] = useState(null);
  const [saving, setSaving] = useState(false);

  const [viewingBuild, setViewingBuild] = useState(null);
  const [viewingLoading, setViewingLoading] = useState(false);

  const [deletingBuild, setDeletingBuild] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState('');

  const fetchBuilds = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const res = await buildsApi.getMine({ page: targetPage, limit: 9 });
      setBuilds(res.data.items || []);
      setPagination(
        {
          page: targetPage,
          limit: 9,
          total: res.data.total ?? res.data.items?.length ?? 0,
          totalPages: res.data.totalPages ?? 1
        }
      );
    } catch (err) {
      setError(err.message || 'Failed to load your saved builds.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchBuilds(page);
  }, [fetchBuilds, page]);

  const handleOpenCreate = () => {
    setEditingBuild(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (build) => {
    setViewingBuild(null);
    setEditingBuild(build);
    setFormModalOpen(true);
  };

  const handleView = async (build) => {
    setViewingBuild(build);
    setViewingLoading(true);
    try {
      const res = await buildsApi.getById(build._id);
      setViewingBuild(res.data.build);
    } catch (err) {
      setViewingBuild(null);
      showToast({ type: 'error', title: 'Unable to load build', message: err.message });
    } finally {
      setViewingLoading(false);
    }
  };

  const handleSaveBuild = async (payload) => {
    setSaving(true);
    try {
      if (editingBuild?._id) {
        await buildsApi.update(editingBuild._id, payload);
        showToast({
          type: 'success',
          title: 'Build updated',
          message: `"${payload.name}" was updated successfully.`
        });
      } else {
        await buildsApi.create(payload);
        showToast({
          type: 'success',
          title: 'Build saved',
          message: `"${payload.name}" was created successfully.`
        });
      }
      setFormModalOpen(false);
      setEditingBuild(null);
      await fetchBuilds(page);
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (build) => {
    setDuplicatingId(build._id);
    try {
      await buildsApi.duplicate(build._id);
      showToast({
        type: 'success',
        title: 'Build duplicated',
        message: `"${build.name}" copy was created.`
      });
      await fetchBuilds(page);
    } catch (err) {
      showToast({ type: 'error', title: 'Duplicate failed', message: err.message });
    } finally {
      setDuplicatingId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingBuild) return;
    setDeleting(true);
    try {
      await buildsApi.remove(deletingBuild._id);
      showToast({
        type: 'success',
        title: 'Build deleted',
        message: `"${deletingBuild.name}" has been removed.`
      });
      setDeletingBuild(null);
      const nextPage = builds.length === 1 && page > 1 ? page - 1 : page;
      if (nextPage !== page) {
        setPage(nextPage);
      } else {
        await fetchBuilds(nextPage);
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Delete failed', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Builds</h1>
          <p className="page-subtitle">
            View, edit, and manage your saved e-commerce store configurations.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
          <Plus size={16} />
          New Build
        </button>
      </div>

      {loading ? (
        <div className="card state-box">
          <div className="spinner" />
          <p>Loading your saved builds...</p>
        </div>
      ) : error ? (
        <div className="card state-box">
          <AlertCircle size={32} color="var(--danger)" />
          <h3>Could not load builds</h3>
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={() => fetchBuilds(page)}>
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      ) : builds.length === 0 ? (
        <div className="card state-box">
          <FolderOpen size={36} color="var(--text-subtle)" />
          <h3>No saved builds yet</h3>
          <p>
            Create your first store configuration to save your theme, currency, modules, and module
            options.
          </p>
          <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
            <Plus size={16} />
            Create Your First Build
          </button>
        </div>
      ) : (
        <>
          <div className="builds-grid">
            {builds.map((build) => (
              <article key={build._id} className="card build-card">
                <div className="form-stack" style={{ gap: 10 }}>
                  <div className="build-card-top">
                    <h2 className="build-name">{build.name}</h2>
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
                      Updated {new Date(build.updatedAt).toLocaleDateString()} at{' '}
                      {new Date(build.updatedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                  )}
                </div>

                <div className="build-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleView(build)}
                  >
                    <Eye size={14} />
                    View
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleOpenEdit(build)}
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleDuplicate(build)}
                    disabled={duplicatingId === build._id}
                  >
                    <Copy size={14} />
                    {duplicatingId === build._id ? 'Duplicating...' : 'Duplicate'}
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

          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={15} />
                Previous
              </button>
              <span className="pagination-info">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          )}
        </>
      )}

      <BuildFormModal
        isOpen={formModalOpen}
        initialBuild={editingBuild}
        isSaving={saving}
        onSave={handleSaveBuild}
        onClose={() => {
          if (!saving) {
            setFormModalOpen(false);
            setEditingBuild(null);
          }
        }}
      />

      <BuildDetailModal
        build={viewingBuild}
        isLoading={viewingLoading}
        onEdit={handleOpenEdit}
        onOpenBuilder={(build) => navigate(`/builder/${build._id}`)}
        onClose={() => setViewingBuild(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingBuild)}
        title="Delete Saved Build"
        message={`Are you sure you want to delete "${deletingBuild?.name}"? This action cannot be undone.`}
        confirmLabel="Delete Build"
        isProcessing={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setDeletingBuild(null);
        }}
      />
    </div>
  );
}

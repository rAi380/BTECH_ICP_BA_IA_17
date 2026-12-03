import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Copy, Trash2, Download, Pencil, Search } from 'lucide-react';
import { api, triggerZipDownload, extractApiError } from '../api/client';
import { useBuilderStore } from '../store/useBuilderStore';

export default function Dashboard() {
  const navigate = useNavigate();
  const { loadBuild, resetBlueprint } = useBuilderStore();
  const [builds, setBuilds] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState('');

  const fetchBuilds = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/builds/mine', {
        params: search.trim() ? { search: search.trim() } : {},
      });
      setBuilds(res.data.data.items || []);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to load your saved builds');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuilds();
  }, [search]);

  const handleOpen = (build) => {
    loadBuild(build);
    navigate(`/build/${build._id}`);
  };

  const handleDuplicate = async (id) => {
    await api.post(`/builds/${id}/duplicate`);
    fetchBuilds();
  };

  const handleDelete = async (id) => {
    await api.delete(`/builds/${id}`);
    fetchBuilds();
  };

  const handleRegenerate = async (build) => {
    setDownloadingId(build._id);
    setError('');
    try {
      const res = await api.post(
        '/generate',
        { buildId: build._id },
        { responseType: 'blob' }
      );
      const slug = build.store?.slug || 'store';
      triggerZipDownload(res.data, `${slug}.zip`);
      fetchBuilds();
    } catch (err) {
      setError(await extractApiError(err, 'Generation failed'));
    } finally {
      setDownloadingId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#E5E9F5]">My Saved Builds</h1>
          <p className="text-sm text-[#8A93AD]">
            Re-open, duplicate, or regenerate any store blueprint.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8A93AD]" />
            <input
              type="search"
              placeholder="Search builds..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border border-[#27304A] bg-[#151B2E] pl-9 pr-3 py-2 text-sm text-[#E5E9F5] focus:border-[#6366F1] focus:outline-none"
            />
          </div>
          <Link
            to="/build"
            onClick={resetBlueprint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#14B8A6] px-4 py-2 text-sm font-semibold text-[#0B1020] hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>New Build</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-sm text-[#F59E0B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl bg-[#151B2E]" />
          ))}
        </div>
      ) : builds.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#27304A] bg-[#151B2E] p-12 text-center">
          <p className="text-[#8A93AD]">No saved builds yet.</p>
          <Link
            to="/build"
            onClick={resetBlueprint}
            className="mt-4 inline-block rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-semibold text-white"
          >
            Create your first store
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {builds.map((build) => (
            <div
              key={build._id}
              className="flex flex-col justify-between rounded-xl border border-[#27304A] bg-[#151B2E] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-[#E5E9F5]">{build.name}</h2>
                    <p className="font-mono text-xs text-[#8A93AD]">
                      {build.store?.slug} · {build.store?.currency}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-4 w-4 rounded-full border border-[#27304A]"
                      style={{ backgroundColor: build.store?.theme?.primary }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-[#27304A]"
                      style={{ backgroundColor: build.store?.theme?.accent }}
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {build.modules.map((m) => (
                    <span
                      key={m}
                      className="rounded border border-[#27304A] bg-[#0B1020] px-2 py-0.5 font-mono text-[11px] text-[#14B8A6]"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#27304A] pt-3">
                <span className="text-[11px] text-[#8A93AD]">
                  Created {new Date(build.createdAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpen(build)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#27304A] bg-[#0B1020] px-2.5 py-1 text-xs text-[#E5E9F5] hover:border-[#6366F1]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Open</span>
                  </button>
                  <button
                    onClick={() => handleDuplicate(build._id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#27304A] bg-[#0B1020] px-2.5 py-1 text-xs text-[#E5E9F5] hover:border-[#6366F1]"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    onClick={() => handleRegenerate(build)}
                    disabled={downloadingId === build._id}
                    className="inline-flex items-center gap-1 rounded-md bg-[#14B8A6] px-2.5 py-1 text-xs font-semibold text-[#0B1020] disabled:opacity-60"
                  >
                    <Download className="h-3 w-3" />
                    <span>{downloadingId === build._id ? 'Zipping...' : 'Zip'}</span>
                  </button>
                  <button
                    onClick={() => handleDelete(build._id)}
                    className="rounded-md border border-[#27304A] p-1 text-[#8A93AD] hover:text-red-400"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

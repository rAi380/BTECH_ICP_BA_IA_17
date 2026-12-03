import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Admin() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const res = await api.get('/admin/modules');
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Admin access required');
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') load();
  }, [user]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-6 text-sm text-[#F59E0B]">
        Sign in with an ADMIN account (<code>admin@demo.com / Admin@123</code>) to manage modules
        and view platform generation stats.
      </div>
    );
  }

  const toggleActive = async (mod) => {
    await api.patch(`/admin/modules/${mod.key}`, { isActive: !mod.isActive });
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#E5E9F5]">Admin — Catalogue & Usage</h1>
      {error && (
        <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-sm text-[#F59E0B]">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-4">
              <p className="text-xs text-[#8A93AD]">Catalogue Modules</p>
              <p className="mt-1 text-2xl font-bold text-[#E5E9F5]">{data.modules.length}</p>
            </div>
            <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-4">
              <p className="text-xs text-[#8A93AD]">Saved Builds</p>
              <p className="mt-1 text-2xl font-bold text-[#E5E9F5]">{data.stats.totalBuilds}</p>
            </div>
            <div className="rounded-xl border border-[#27304A] bg-[#151B2E] p-4">
              <p className="text-xs text-[#8A93AD]">Total Generations</p>
              <p className="mt-1 text-2xl font-bold text-[#14B8A6]">
                {data.stats.totalGenerations}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#27304A] bg-[#151B2E]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#27304A] text-[#8A93AD]">
                <tr>
                  <th className="p-3">Key</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Depends On</th>
                  <th className="p-3">Env Keys</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27304A]">
                {data.modules.map((mod) => (
                  <tr key={mod.key}>
                    <td className="p-3 font-mono text-[#6366F1]">{mod.key}</td>
                    <td className="p-3 font-medium text-[#E5E9F5]">{mod.name}</td>
                    <td className="p-3 font-mono text-[#8A93AD]">
                      {mod.dependsOn?.join(', ') || '—'}
                    </td>
                    <td className="p-3 font-mono text-[#8A93AD]">
                      {mod.envKeys?.map((e) => e.key).join(', ') || '—'}
                    </td>
                    <td className="p-3">
                      <button
                        onClick={() => toggleActive(mod)}
                        className={`rounded px-2.5 py-1 font-mono text-[11px] ${
                          mod.isActive !== false
                            ? 'bg-[#14B8A6]/15 text-[#14B8A6]'
                            : 'bg-[#F59E0B]/15 text-[#F59E0B]'
                        }`}
                      >
                        {mod.isActive !== false ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

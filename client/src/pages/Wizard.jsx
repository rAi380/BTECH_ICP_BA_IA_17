import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, Save } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useBuilderStore } from '../store/useBuilderStore';
import ModuleCard from '../components/ModuleCard';
import LivePreviewPanel from '../components/LivePreviewPanel';

const STEPS = ['Basics', 'Modules', 'Options', 'Review'];

export default function Wizard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    catalogue,
    catalogueLoading,
    fetchCatalogue,
    blueprint,
    preview,
    previewLoading,
    previewError,
    setBasics,
    setModules,
    setModuleOption,
    loadBuild,
    refreshPreview,
  } = useBuilderStore();

  const [step, setStep] = useState(0);
  const [warning, setWarning] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchCatalogue();
    if (id) {
      api
        .get(`/builds/${id}`)
        .then((res) => loadBuild(res.data.data))
        .catch(() => {});
    } else {
      refreshPreview();
    }
  }, [id]);

  const autoAddedMap = Object.fromEntries(
    (preview.autoAdded || []).map((item) => [item.module, item])
  );

  // Find selected modules that depend on `targetKey` so toggling OFF warns the user.
  const findDependents = (targetKey, selected) => {
    const depLookup = Object.fromEntries(catalogue.map((m) => [m.key, m.dependsOn || []]));
    const hits = new Set();
    const queue = [targetKey];
    while (queue.length > 0) {
      const curr = queue.shift();
      for (const key of selected) {
        if (key !== targetKey && !hits.has(key) && (depLookup[key] || []).includes(curr)) {
          hits.add(key);
          queue.push(key);
        }
      }
    }
    return [...hits];
  };

  const handleToggleModule = (key) => {
    setWarning(null);
    const selected = blueprint.modules;
    const isSelected = selected.includes(key);

    if (!isSelected) {
      setModules([...selected, key]);
      return;
    }

    const dependents = findDependents(key, selected);
    if (dependents.length > 0) {
      setWarning({ key, dependents });
      return;
    }

    setModules(selected.filter((m) => m !== key));
  };

  const confirmCascadeRemove = () => {
    if (!warning) return;
    const removeSet = new Set([warning.key, ...warning.dependents]);
    setModules(blueprint.modules.filter((m) => !removeSet.has(m)));
    setWarning(null);
  };

  const canProceed = () => {
    if (step === 0) {
      return (
        blueprint.name.trim().length >= 2 &&
        blueprint.name.trim().length <= 60 &&
        /^[A-Za-z]{3}$/.test(blueprint.store.currency)
      );
    }
    if (step === 1) {
      return (preview.resolved || []).includes('products');
    }
    return true;
  };

  const handleContinueToReview = async () => {
    setSaveError('');
    if (!user) {
      navigate('/build/review');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: blueprint.name,
        store: {
          currency: blueprint.store.currency,
          theme: blueprint.store.theme,
          ...(blueprint.store.logoUrl?.trim() ? { logoUrl: blueprint.store.logoUrl.trim() } : {}),
        },
        modules: blueprint.modules,
        options: blueprint.options,
      };
      const res = blueprint.buildId
        ? await api.patch(`/builds/${blueprint.buildId}`, payload)
        : await api.post('/builds', payload);
      loadBuild(res.data.data);
      navigate('/build/review');
    } catch (err) {
      setSaveError(err.response?.data?.error?.message || 'Validation failed');
    } finally {
      setSaving(false);
    }
  };

  const resolvedModules = catalogue.filter((m) => (preview.resolved || []).includes(m.key));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#27304A] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#E5E9F5]">Store Builder Wizard</h1>
          <p className="text-xs text-[#8A93AD]">
            Configure your store, resolve dependencies, and preview generated source files live.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                step === idx
                  ? 'bg-[#6366F1] text-white'
                  : idx < step
                    ? 'border border-[#14B8A6]/40 bg-[#14B8A6]/10 text-[#14B8A6]'
                    : 'border border-[#27304A] bg-[#151B2E] text-[#8A93AD]'
              }`}
            >
              {idx + 1}. {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {step === 0 && (
            <div className="space-y-4 rounded-xl border border-[#27304A] bg-[#151B2E] p-6">
              <h2 className="text-lg font-semibold text-[#E5E9F5]">1. Store Basics</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#8A93AD]">Store Name</label>
                  <input
                    type="text"
                    minLength={2}
                    maxLength={60}
                    value={blueprint.name}
                    onChange={(e) => setBasics({ name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 text-sm text-[#E5E9F5] focus:border-[#6366F1] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8A93AD]">
                    Currency (3-letter ISO)
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={blueprint.store.currency}
                    onChange={(e) =>
                      setBasics({ store: { currency: e.target.value.toUpperCase() } })
                    }
                    className="mt-1 w-full rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 font-mono text-sm text-[#E5E9F5] focus:border-[#6366F1] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#8A93AD]">Primary Color</label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={blueprint.store.theme.primary}
                      onChange={(e) => setBasics({ store: { theme: { primary: e.target.value } } })}
                      className="h-9 w-12 cursor-pointer rounded border border-[#27304A] bg-[#0B1020]"
                    />
                    <input
                      type="text"
                      value={blueprint.store.theme.primary}
                      onChange={(e) => setBasics({ store: { theme: { primary: e.target.value } } })}
                      className="flex-1 rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 font-mono text-xs text-[#E5E9F5]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8A93AD]">Accent Color</label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={blueprint.store.theme.accent}
                      onChange={(e) => setBasics({ store: { theme: { accent: e.target.value } } })}
                      className="h-9 w-12 cursor-pointer rounded border border-[#27304A] bg-[#0B1020]"
                    />
                    <input
                      type="text"
                      value={blueprint.store.theme.accent}
                      onChange={(e) => setBasics({ store: { theme: { accent: e.target.value } } })}
                      className="flex-1 rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 font-mono text-xs text-[#E5E9F5]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#8A93AD]">
                  Logo URL (optional)
                </label>
                <input
                  type="url"
                  placeholder="https://example.com/logo.png"
                  value={blueprint.store.logoUrl || ''}
                  onChange={(e) => setBasics({ store: { logoUrl: e.target.value } })}
                  className="mt-1 w-full rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 text-sm text-[#E5E9F5]"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              {warning && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/10 p-4 text-xs text-[#F59E0B]">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      <strong>{warning.key}</strong> is required by{' '}
                      <strong>{warning.dependents.join(', ')}</strong>. Remove all of them?
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setWarning(null)}
                      className="rounded border border-[#F59E0B]/40 px-2.5 py-1"
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      onClick={confirmCascadeRemove}
                      className="rounded bg-[#F59E0B] px-2.5 py-1 font-semibold text-[#0B1020]"
                    >
                      Cascade Remove
                    </button>
                  </div>
                </div>
              )}

              {!(preview.resolved || []).includes('products') && (
                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#F59E0B]">
                  A usable e-commerce store requires the <strong>products</strong> module (selected
                  directly or via dependencies).
                </div>
              )}

              {catalogueLoading ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="h-32 animate-pulse rounded-xl bg-[#151B2E]" />
                  ))}
                </div>
              ) : catalogue.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#27304A] bg-[#151B2E] p-8 text-center text-xs text-[#8A93AD]">
                  Could not load module catalogue. Ensure the builder server is running.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {catalogue.map((mod) => (
                    <ModuleCard
                      key={mod.key}
                      mod={mod}
                      isSelected={blueprint.modules.includes(mod.key)}
                      autoAddedInfo={
                        !blueprint.modules.includes(mod.key) ? autoAddedMap[mod.key] : null
                      }
                      onToggle={handleToggleModule}
                      optionsValue={blueprint.options[mod.key]}
                      onOptionChange={setModuleOption}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 rounded-xl border border-[#27304A] bg-[#151B2E] p-6">
              <h2 className="text-lg font-semibold text-[#E5E9F5]">3. Per-Module Options</h2>
              <p className="text-xs text-[#8A93AD]">
                Options directly alter the generated Mongoose models, routes, and React UI.
              </p>
              <div className="space-y-4">
                {resolvedModules
                  .filter((m) => Object.keys(m.options || {}).length > 0)
                  .map((mod) => (
                    <div
                      key={mod.key}
                      className="rounded-lg border border-[#27304A] bg-[#0B1020] p-4 space-y-3"
                    >
                      <h3 className="font-semibold text-sm text-[#E5E9F5]">{mod.name}</h3>
                      {Object.entries(mod.options).map(([optKey, def]) => {
                        const val = blueprint.options[mod.key]?.[optKey] ?? def.default;
                        return (
                          <div key={optKey} className="flex items-center justify-between text-xs">
                            <span className="text-[#8A93AD]">{def.label || optKey}</span>
                            {def.type === 'boolean' ? (
                              <input
                                type="checkbox"
                                checked={Boolean(val)}
                                onChange={(e) =>
                                  setModuleOption(mod.key, optKey, e.target.checked)
                                }
                                className="h-4 w-4 accent-[#6366F1]"
                              />
                            ) : (
                              <select
                                value={val}
                                onChange={(e) => setModuleOption(mod.key, optKey, e.target.value)}
                                className="rounded border border-[#27304A] bg-[#151B2E] px-2.5 py-1 font-mono text-xs text-[#E5E9F5]"
                              >
                                {(def.values || []).map((v) => (
                                  <option key={v} value={v}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 rounded-xl border border-[#27304A] bg-[#151B2E] p-6">
              <h2 className="text-lg font-semibold text-[#E5E9F5]">4. Ready to Generate</h2>
              {saveError && (
                <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#F59E0B]">
                  {saveError}
                </div>
              )}
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-[#27304A] bg-[#0B1020] p-3">
                  <p className="text-[#8A93AD]">Store Name & Currency</p>
                  <p className="mt-1 font-semibold text-[#E5E9F5]">
                    {blueprint.name} ({blueprint.store.currency})
                  </p>
                </div>
                <div className="rounded-lg border border-[#27304A] bg-[#0B1020] p-3">
                  <p className="text-[#8A93AD]">Resolved Modules</p>
                  <p className="mt-1 font-mono text-[#14B8A6]">
                    {(preview.resolved || []).join(', ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving || !(preview.resolved || []).includes('products')}
                onClick={handleContinueToReview}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#14B8A6] py-3 text-sm font-semibold text-[#0B1020] hover:opacity-90 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>
                  {saving
                    ? 'Saving Build...'
                    : user
                      ? 'Save Build & Open Generate Page'
                      : 'Continue to Review & Generate'}
                </span>
              </button>
            </div>
          )}

          <div className="flex justify-between">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#27304A] bg-[#151B2E] px-4 py-2 text-xs font-semibold text-[#E5E9F5] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            {step < 3 && (
              <button
                type="button"
                disabled={!canProceed()}
                onClick={() => setStep((s) => Math.min(3, s + 1))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                <span>Next Step</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="sticky top-20">
            <LivePreviewPanel
              preview={preview}
              loading={previewLoading}
              error={previewError}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Package,
  Save,
  Sparkles
} from 'lucide-react';
import { buildsApi, generatorApi } from '../services/api';
import { MODULES_CATALOG } from '../data/modulesCatalog';
import { useToast } from '../context/ToastContext';

const STEPS = ['Basics', 'Modules', 'Options', 'Review', 'Generate'];
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

export default function BuilderPage() {
  const { buildId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(Boolean(buildId));
  const [saving, setSaving] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [catalogue, setCatalogue] = useState(MODULES_CATALOG);
  const [resolvedPreview, setResolvedPreview] = useState(null);
  const [error, setError] = useState('');

  // Wizard state (preserved across steps)
  const [name, setName] = useState('Bloom Boutique');
  const [currency, setCurrency] = useState('INR');
  const [primaryColor, setPrimaryColor] = useState('#7c3aed');
  const [accentColor, setAccentColor] = useState('#14B8A6');
  const [logo, setLogo] = useState('');
  const [modules, setModules] = useState(['products', 'payments']);
  const [optionsText, setOptionsText] = useState(
    JSON.stringify(
      {
        products: { categories: true },
        payments: { provider: 'razorpay' }
      },
      null,
      2
    )
  );

  useEffect(() => {
    generatorApi
      .getModules()
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setCatalogue(res.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!buildId) return;

    let active = true;
    setLoading(true);
    setError('');

    buildsApi
      .getById(buildId)
      .then((res) => {
        if (!active) return;
        const b = res.data.build;
        setName(b.name || '');
        setCurrency(b.store?.currency || b.currency || 'INR');
        setPrimaryColor(b.store?.theme?.primary || b.theme?.primaryColor || '#7c3aed');
        setAccentColor(b.store?.theme?.accent || '#14B8A6');
        setLogo(b.store?.logoUrl || b.theme?.logo || '');
        setModules(Array.isArray(b.modules) ? b.modules : []);
        setOptionsText(JSON.stringify(b.options || {}, null, 2));
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Failed to load saved build.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [buildId]);

  const toggleModule = (modKey) => {
    setModules((prev) =>
      prev.includes(modKey) ? prev.filter((m) => m !== modKey) : [...prev, modKey]
    );
  };

  const buildPayload = () => {
    let parsedOptions = {};
    if (optionsText.trim()) {
      parsedOptions = JSON.parse(optionsText);
      if (typeof parsedOptions !== 'object' || parsedOptions === null || Array.isArray(parsedOptions)) {
        throw new Error('Options must be a valid JSON object.');
      }
    }

    return {
      name: name.trim(),
      store: {
        name: name.trim(),
        currency,
        theme: {
          primary: primaryColor.trim() || '#7c3aed',
          accent: accentColor.trim() || '#14B8A6'
        },
        ...(logo.trim() ? { logoUrl: logo.trim() } : {})
      },
      modules,
      options: parsedOptions
    };
  };

  const buildGeneratorBlueprint = () => {
    return buildPayload();
  };

  // Call real backend POST /api/v1/resolve whenever modules/options change on Modules/Review/Generate steps
  useEffect(() => {
    if (step !== 1 && step !== 3 && step !== 4) return;
    if (!modules.length || name.trim().length < 2) {
      setResolvedPreview(null);
      return;
    }

    let active = true;
    setResolving(true);
    try {
      const blueprint = buildGeneratorBlueprint();
      generatorApi
        .resolve(blueprint)
        .then((res) => {
          if (active) setResolvedPreview(res.data);
        })
        .catch(() => {
          if (active) setResolvedPreview(null);
        })
        .finally(() => {
          if (active) setResolving(false);
        });
    } catch {
      setResolving(false);
    }

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, modules, name, currency, primaryColor, accentColor, logo, optionsText]);

  const handleNext = () => {
    setError('');
    if (step === 0 && name.trim().length < 2) {
      setError('Store name must be at least 2 characters.');
      return;
    }
    if (step === 2) {
      try {
        buildPayload();
      } catch (err) {
        setError(err.message || 'Options contains invalid JSON.');
        return;
      }
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSaveBuild = async () => {
    setError('');
    let payload;
    try {
      if (name.trim().length < 2) {
        setError('Store name must be at least 2 characters.');
        return;
      }
      payload = buildPayload();
    } catch (err) {
      setError(err.message || 'Invalid configuration.');
      return;
    }

    setSaving(true);
    try {
      if (buildId) {
        await buildsApi.update(buildId, payload);
        showToast({
          type: 'success',
          title: 'Build updated',
          message: `"${payload.name}" updated in MongoDB.`
        });
      } else {
        const res = await buildsApi.create(payload);
        showToast({
          type: 'success',
          title: 'Build saved',
          message: `"${payload.name}" saved to My Builds.`
        });
        navigate(`/builder/${res.data.build._id}`, { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Failed to save build.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateZip = async () => {
    setError('');
    let blueprint;
    try {
      blueprint = buildGeneratorBlueprint();
    } catch (err) {
      setError(err.message || 'Invalid configuration.');
      return;
    }

    setGenerating(true);
    try {
      const result = await generatorApi.generateZip(blueprint, `${blueprint.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`);
      showToast({
        type: 'success',
        title: 'Store ZIP generated',
        message: `Downloaded ${result.filename} (${Math.round(result.sizeBytes / 1024)} KB).`
      });
    } catch (err) {
      setError(err.message || 'Failed to generate ZIP.');
      showToast({ type: 'error', title: 'Generation failed', message: err.message });
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="card state-box">
        <div className="spinner" />
        <p>Loading build into 5-step wizard...</p>
      </div>
    );
  }

  let previewPayload = null;
  try {
    previewPayload = buildPayload();
  } catch {
    previewPayload = {
      name,
      store: {
        currency,
        theme: { primary: primaryColor, accent: accentColor },
        ...(logo ? { logoUrl: logo } : {})
      },
      modules,
      options: {}
    };
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{buildId ? 'Edit Store Wizard' : 'Create New Store'}</h1>
          <p className="page-subtitle">
            5-Step Autonomous E-Commerce Builder: Basics → Modules → Options → Review → Generate
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/builds')}>
          <ArrowLeft size={16} />
          My Builds
        </button>
      </div>

      {/* 5-Step Stepper */}
      <div className="stepper" role="tablist" aria-label="Builder steps">
        {STEPS.map((label, idx) => {
          const isActive = idx === step;
          const isCompleted = idx < step;
          return (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`step-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
              onClick={() => setStep(idx)}
            >
              <span className="step-num">{isCompleted ? <Check size={14} /> : idx + 1}</span>
              <span style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text)' }}>
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <div className="card" style={{ padding: 26 }}>
        {/* Step 1: Basics */}
        {step === 0 && (
          <div className="form-stack">
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Step 1: Store Basics</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Define your store identity, default currency, and brand theme colors.
            </p>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="wiz-name" className="form-label">
                  Store / Project Name
                </label>
                <input
                  id="wiz-name"
                  type="text"
                  className="form-input"
                  placeholder="Bloom Boutique"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="wiz-currency" className="form-label">
                  Currency
                </label>
                <select
                  id="wiz-currency"
                  className="form-select"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="wiz-color" className="form-label">
                  Theme Primary Color
                </label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : '#7c3aed'}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    style={{ width: 44, height: 40, border: 'none', background: 'transparent', cursor: 'pointer' }}
                  />
                  <input
                    id="wiz-color"
                    type="text"
                    className="form-input"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="wiz-accent" className="form-label">
                  Theme Accent Color
                </label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#14B8A6'}
                    onChange={(e) => setAccentColor(e.target.value)}
                    style={{ width: 44, height: 40, border: 'none', background: 'transparent', cursor: 'pointer' }}
                  />
                  <input
                    id="wiz-accent"
                    type="text"
                    className="form-input"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="wiz-logo" className="form-label">
                  Logo URL (optional)
                </label>
                <input
                  id="wiz-logo"
                  type="text"
                  className="form-input"
                  placeholder="https://example.com/logo.png"
                  value={logo}
                  onChange={(e) => setLogo(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Modules */}
        {step === 1 && (
          <div className="form-stack">
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Step 2: Select Modules</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Choose the commerce capabilities to include. Dependencies are resolved via{' '}
              <code>POST /api/v1/resolve</code>.
            </p>

            {resolvedPreview?.autoAdded?.length > 0 && (
              <div className="alert alert-warning" role="status" style={{ marginBottom: 4 }}>
                <Sparkles size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Auto-Resolved Dependencies:</strong>{' '}
                  {resolvedPreview.autoAdded
                    .map((item) => `${item.module} (required by ${item.requiredBy?.join(', ')})`)
                    .join(' • ')}
                </div>
              </div>
            )}

            <div className="modules-catalog-grid">
              {catalogue.map((mod) => {
                const selected = modules.includes(mod.key);
                const autoIncluded =
                  !selected && resolvedPreview?.resolved?.includes(mod.key);
                return (
                  <div
                    key={mod.key}
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleModule(mod.key)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleModule(mod.key);
                      }
                    }}
                    className={`module-select-card ${selected || autoIncluded ? 'selected' : ''}`}
                    style={{ borderTop: `3px solid ${mod.accent || '#6366F1'}` }}
                  >
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 8
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Package size={17} color={mod.accent || '#6366F1'} />
                          <strong>{mod.name}</strong>
                        </div>
                        <input
                          type="checkbox"
                          checked={selected || Boolean(autoIncluded)}
                          onChange={() => {}}
                          aria-label={`Select ${mod.name}`}
                        />
                      </div>
                      <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                        {mod.description}
                      </p>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-subtle)' }}>
                      {autoIncluded
                        ? 'Added automatically by dependency resolver'
                        : `Requires: ${(mod.dependsOn || mod.requiredDeps || []).length ? (mod.dependsOn || mod.requiredDeps).join(', ') : 'None'}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Options */}
        {step === 2 && (
          <div className="form-stack">
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Step 3: Module Options</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Configure module-specific options (JSON) stored in your build configuration.
            </p>

            <div className="form-group">
              <label htmlFor="wiz-options" className="form-label">
                Options Payload (JSON)
              </label>
              <textarea
                id="wiz-options"
                className="form-textarea"
                style={{ minHeight: 190 }}
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Step 4: Review */}
        {step === 3 && (
          <div className="form-stack">
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Step 4: Review &amp; Save Configuration</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Verify your store blueprint, resolved modules, and generated file tree preview.
            </p>

            <div className="modules-list">
              <span className="currency-badge">Store: {previewPayload.name}</span>
              <span className="currency-badge">Currency: {previewPayload.store?.currency || previewPayload.currency}</span>
              <span className="currency-badge">
                Theme: {previewPayload.store?.theme?.primary || previewPayload.theme?.primaryColor || '#7c3aed'}
              </span>
              {resolvedPreview?.resolved && (
                <span className="currency-badge">
                  Resolved Modules: {resolvedPreview.resolved.join(', ')}
                </span>
              )}
              {resolving && <span className="build-meta">Resolving preview...</span>}
            </div>

            <pre className="code-preview">{JSON.stringify(previewPayload, null, 2)}</pre>

            {resolvedPreview?.fileTree?.length > 0 && (
              <div>
                <div className="form-label" style={{ marginBottom: 6 }}>
                  Generated File Tree Preview ({resolvedPreview.fileTree.length} files)
                </div>
                <pre className="code-preview" style={{ maxHeight: 200 }}>
                  {resolvedPreview.fileTree.join('\n')}
                </pre>
              </div>
            )}

            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveBuild}
                disabled={saving}
              >
                <Save size={16} />
                {saving
                  ? 'Saving...'
                  : buildId
                  ? 'Update Saved Build'
                  : 'Save Build to My Builds'}
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Generate */}
        {step === 4 && (
          <div className="form-stack">
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Step 5: Generate MERN Storefront</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Save your configuration to MongoDB or generate and download the complete runnable
              MERN e-commerce ZIP via <code>POST /api/v1/generate</code>.
            </p>

            <pre className="code-preview">{JSON.stringify(previewPayload, null, 2)}</pre>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleSaveBuild}
                disabled={saving || generating}
              >
                <Save size={16} />
                {saving ? 'Saving...' : buildId ? 'Update Saved Build' : 'Save Build Configuration'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleGenerateZip}
                disabled={generating || saving}
              >
                <Download size={16} />
                {generating ? 'Generating ZIP...' : 'Generate & Download MERN ZIP'}
              </button>
            </div>
          </div>
        )}

        {/* Wizard Footer Navigation */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 26,
            paddingTop: 18,
            borderTop: '1px solid var(--border)'
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ArrowLeft size={16} />
            Previous
          </button>

          {step < STEPS.length - 1 && (
            <button type="button" className="btn btn-primary" onClick={handleNext}>
              Next
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

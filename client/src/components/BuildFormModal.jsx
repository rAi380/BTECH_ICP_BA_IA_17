import { useEffect, useState } from 'react';
import { AlertCircle, Save, X } from 'lucide-react';

const AVAILABLE_MODULES = ['auth', 'products', 'cart', 'orders', 'payments', 'admin', 'reviews'];
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];

const DEFAULT_OPTIONS = {
  products: { categories: true },
  payments: { provider: 'razorpay' }
};

export default function BuildFormModal({ isOpen, initialBuild, isSaving, onSave, onClose }) {
  const isEditing = Boolean(initialBuild?._id);

  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [primaryColor, setPrimaryColor] = useState('#6366F1');
  const [accentColor, setAccentColor] = useState('#14B8A6');
  const [logo, setLogo] = useState('');
  const [modules, setModules] = useState(['products', 'payments']);
  const [optionsText, setOptionsText] = useState(JSON.stringify(DEFAULT_OPTIONS, null, 2));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');

    if (initialBuild) {
      setName(initialBuild.name || '');
      setCurrency(initialBuild.currency || 'INR');
      setPrimaryColor(initialBuild.store?.theme?.primary || initialBuild.theme?.primaryColor || '#6366F1');
      setAccentColor(initialBuild.store?.theme?.accent || '#14B8A6');
      setLogo(initialBuild.store?.logoUrl || initialBuild.theme?.logo || '');
      setModules(Array.isArray(initialBuild.modules) ? initialBuild.modules : []);
      setOptionsText(JSON.stringify(initialBuild.options || {}, null, 2));
    } else {
      setName('');
      setCurrency('INR');
      setPrimaryColor('#6366F1');
      setAccentColor('#14B8A6');
      setLogo('');
      setModules(['products', 'payments']);
      setOptionsText(JSON.stringify(DEFAULT_OPTIONS, null, 2));
    }
  }, [isOpen, initialBuild]);

  if (!isOpen) return null;

  const toggleModule = (mod) => {
    setModules((prev) => (prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Build name must be at least 2 characters.');
      return;
    }

    let parsedOptions = {};
    if (optionsText.trim()) {
      try {
        parsedOptions = JSON.parse(optionsText);
        if (typeof parsedOptions !== 'object' || parsedOptions === null || Array.isArray(parsedOptions)) {
          setError('Options must be a valid JSON object.');
          return;
        }
      } catch {
        setError('Options contains invalid JSON.');
        return;
      }
    }

    const payload = {
      name: name.trim(),
      store: {
        name: name.trim(),
        currency: currency.trim().toUpperCase() || 'INR',
        theme: {
          primary: primaryColor.trim() || '#6366F1',
          accent: accentColor.trim() || '#14B8A6'
        },
        ...(logo.trim() ? { logoUrl: logo.trim() } : {})
      },
      modules,
      options: parsedOptions
    };

    try {
      await onSave(payload);
    } catch (err) {
      setError(err.message || 'Failed to save build');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="build-form-title">
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="build-form-title">{isEditing ? 'Edit Build Configuration' : 'Create Saved Build'}</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="build-name" className="form-label">
                Store / Build Name
              </label>
              <input
                id="build-name"
                type="text"
                className="form-input"
                placeholder="Bloom Boutique"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSaving}
              />
            </div>

            <div className="form-group">
              <label htmlFor="build-currency" className="form-label">
                Currency
              </label>
              <select
                id="build-currency"
                className="form-select"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                disabled={isSaving}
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
              <label htmlFor="build-color" className="form-label">
                Primary Color
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : '#6366F1'}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  disabled={isSaving}
                  style={{ width: 42, height: 38, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
                <input
                  id="build-color"
                  type="text"
                  className="form-input"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="build-accent" className="form-label">
                Accent Color
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#14B8A6'}
                  onChange={(e) => setAccentColor(e.target.value)}
                  disabled={isSaving}
                  style={{ width: 42, height: 38, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
                <input
                  id="build-accent"
                  type="text"
                  className="form-input"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="build-logo" className="form-label">
                Logo URL (optional)
              </label>
              <input
                id="build-logo"
                type="text"
                className="form-input"
                placeholder="https://example.com/logo.png"
                value={logo}
                onChange={(e) => setLogo(e.target.value)}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="form-group">
            <span className="form-label">Modules</span>
            <div className="checkbox-grid">
              {AVAILABLE_MODULES.map((mod) => {
                const checked = modules.includes(mod);
                return (
                  <label key={mod} className={`checkbox-card ${checked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleModule(mod)}
                      disabled={isSaving}
                    />
                    <span>{mod}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="build-options" className="form-label">
              Module Options (JSON)
            </label>
            <textarea
              id="build-options"
              className="form-textarea"
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              disabled={isSaving}
            />
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              <Save size={16} />
              {isSaving ? 'Saving...' : isEditing ? 'Update Build' : 'Save Build'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

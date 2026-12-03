import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { API_BASE_URL } from '../services/api';

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Customize appearance and inspect API connection settings.</p>
        </div>
      </div>

      <div className="form-stack" style={{ maxWidth: 640 }}>
        <div
          className="card"
          style={{
            padding: 20,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Color Theme</h2>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Currently using <strong>{theme}</strong> mode. Saved automatically to browser storage.
            </p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            Switch to {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>Backend API Endpoint</h2>
          <p style={{ margin: '0 0 10px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Configured via <code>VITE_API_URL</code>.
          </p>
          <pre className="code-preview">{API_BASE_URL}</pre>
        </div>
      </div>
    </div>
  );
}

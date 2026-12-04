import { useState } from 'react';
import { RefreshCw, Shield, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshUser();
      showToast({
        type: 'success',
        title: 'Session verified',
        message: 'Profile synced from /api/v1/auth/me.'
      });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Profile</h1>
          <p className="page-subtitle">Authenticated account details from Member 4 backend.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleRefresh}
          disabled={refreshing}
        >
          <RefreshCw size={15} />
          {refreshing ? 'Refreshing...' : 'Verify Session (/auth/me)'}
        </button>
      </div>

      <div className="card" style={{ padding: 24, maxWidth: 560 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
          <span className="brand-badge" style={{ width: 48, height: 48 }}>
            <User size={22} />
          </span>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{user?.name}</h2>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{user?.email}</div>
          </div>
        </div>

        <div className="form-stack" style={{ gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>Role</span>
            <span className="role-tag">
              <Shield size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              {user?.role}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
            <span style={{ color: 'var(--text-muted)' }}>User ID</span>
            <code>{user?.id || 'Unavailable'}</code>
          </div>
          {user?.createdAt && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>Joined</span>
              <span>{new Date(user.createdAt).toLocaleDateString()}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

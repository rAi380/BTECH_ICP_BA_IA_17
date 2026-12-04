import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Blocks,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  PlusCircle,
  Settings,
  Sun,
  User,
  ShieldCheck,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/builder', label: 'Create Project', icon: PlusCircle },
  { to: '/builds', label: 'My Builds', icon: FolderKanban },
  { to: '/modules', label: 'Module Catalogue', icon: Package },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/profile', label: 'User Profile', icon: User }
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigationItems =
    user?.role === 'ADMIN'
      ? [...NAV_ITEMS, { to: '/admin', label: 'Admin Console', icon: ShieldCheck }]
      : NAV_ITEMS;

  const handleLogout = async () => {
    await logout();
    showToast({ type: 'success', title: 'Signed out', message: 'You have been logged out.' });
    navigate('/login', { replace: true });
  };

  const renderNavItems = (onNavigate) =>
    navigationItems.map(({ to, label, icon: Icon }) => (
      <NavLink
        key={to}
        to={to}
        onClick={onNavigate}
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
        title={collapsed ? label : undefined}
      >
        <Icon size={18} style={{ flexShrink: 0 }} />
        {!collapsed && <span>{label}</span>}
      </NavLink>
    ));

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-top">
          <div className="brand-row">
            <NavLink to="/dashboard" className="brand">
              <span className="brand-badge">
                <Blocks size={18} />
              </span>
              {!collapsed && <span>PS-17 Builder</span>}
            </NavLink>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              style={{ padding: 6 }}
            >
              {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Primary navigation">
            {renderNavItems(undefined)}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="nav-link"
            style={{ width: '100%', background: 'transparent', cursor: 'pointer', textAlign: 'left' }}
            onClick={handleLogout}
            title={collapsed ? 'Logout' : undefined}
          >
            <LogOut size={18} style={{ flexShrink: 0, color: 'var(--danger)' }} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="mobile-drawer-backdrop" onClick={() => setMobileOpen(false)}>
          <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sidebar-top">
              <div className="brand-row">
                <NavLink to="/dashboard" className="brand" onClick={() => setMobileOpen(false)}>
                  <span className="brand-badge">
                    <Blocks size={18} />
                  </span>
                  <span>PS-17 Builder</span>
                </NavLink>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <X size={18} />
                </button>
              </div>
              <nav className="sidebar-nav">
                {navigationItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
            <div className="sidebar-bottom">
              <button
                type="button"
                className="nav-link"
                style={{ width: '100%', background: 'transparent', cursor: 'pointer' }}
                onClick={handleLogout}
              >
                <LogOut size={18} style={{ color: 'var(--danger)' }} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="shell-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-only"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              Autonomous E-Commerce Code Generator
            </span>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <NavLink to="/profile" className="user-pill" style={{ textDecoration: 'none' }}>
              <User size={14} />
              <span>{user?.name}</span>
              <span className="role-tag">{user?.role}</span>
            </NavLink>
          </div>
        </header>

        <main className="page-container">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

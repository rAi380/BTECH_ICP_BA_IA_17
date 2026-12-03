import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Code2, LogOut, Shield, Layers, FolderKanban } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'bg-[#6366F1]/20 text-[#E5E9F5]' : 'text-[#8A93AD] hover:text-[#E5E9F5]'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#27304A] bg-[#0B1020]/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-[#E5E9F5]">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#6366F1] text-white">
            <Code2 className="h-4 w-4" />
          </div>
          <div>
            <span className="font-bold tracking-tight">ForgeCart</span>
            <span className="ml-2 hidden rounded border border-[#27304A] bg-[#151B2E] px-1.5 py-0.5 font-mono text-[10px] text-[#14B8A6] sm:inline">
              MERN GEN
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          <NavLink to="/build" className={linkClass}>
            <Layers className="h-4 w-4" />
            <span>Builder</span>
          </NavLink>
          {user && (
            <NavLink to="/dashboard" className={linkClass}>
              <FolderKanban className="h-4 w-4" />
              <span>My Builds</span>
            </NavLink>
          )}
          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className={linkClass}>
              <Shield className="h-4 w-4" />
              <span>Admin</span>
            </NavLink>
          )}

          {user ? (
            <div className="ml-2 flex items-center gap-2 border-l border-[#27304A] pl-3">
              <span className="hidden text-xs text-[#8A93AD] md:inline">{user.email}</span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 rounded-lg border border-[#27304A] bg-[#151B2E] px-2.5 py-1.5 text-xs font-medium text-[#E5E9F5] hover:border-[#6366F1]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="ml-2 flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#8A93AD] hover:text-[#E5E9F5]"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-[#6366F1] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#5558E6]"
              >
                Get Started
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

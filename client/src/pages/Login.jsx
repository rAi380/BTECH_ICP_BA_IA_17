import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('user@demo.com');
  const [password, setPassword] = useState('User@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-[#27304A] bg-[#151B2E] p-6">
      <h1 className="text-2xl font-bold text-[#E5E9F5]">Sign in to Builder</h1>
      <p className="mt-1 text-xs text-[#8A93AD]">
        Demo: <code className="font-mono text-[#14B8A6]">user@demo.com / User@123</code> or{' '}
        <code className="font-mono text-[#14B8A6]">admin@demo.com / Admin@123</code>
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#F59E0B]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#8A93AD]">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 text-sm text-[#E5E9F5] focus:border-[#6366F1] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#8A93AD]">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 text-sm text-[#E5E9F5] focus:border-[#6366F1] focus:outline-none"
          />
        </div>
        <button
          disabled={submitting}
          className="w-full rounded-lg bg-[#6366F1] py-2.5 text-sm font-semibold text-white hover:bg-[#5558E6] disabled:opacity-60"
        >
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setEmail('user@demo.com');
            setPassword('User@123');
          }}
          className="flex-1 rounded-lg border border-[#27304A] bg-[#0B1020] py-1.5 font-mono text-[11px] text-[#8A93AD] hover:text-[#E5E9F5]"
        >
          Fill User Demo
        </button>
        <button
          type="button"
          onClick={() => {
            setEmail('admin@demo.com');
            setPassword('Admin@123');
          }}
          className="flex-1 rounded-lg border border-[#27304A] bg-[#0B1020] py-1.5 font-mono text-[11px] text-[#8A93AD] hover:text-[#E5E9F5]"
        >
          Fill Admin Demo
        </button>
      </div>

      <p className="mt-4 text-center text-xs text-[#8A93AD]">
        No account yet?{' '}
        <Link to="/signup" className="text-[#14B8A6] hover:underline">
          Create one
        </Link>
      </p>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Signup() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Signup failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-[#27304A] bg-[#151B2E] p-6">
      <h1 className="text-2xl font-bold text-[#E5E9F5]">Create Builder Account</h1>
      {error && (
        <div className="mt-4 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#F59E0B]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#8A93AD]">Name</label>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 text-sm text-[#E5E9F5] focus:border-[#6366F1] focus:outline-none"
          />
        </div>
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
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#27304A] bg-[#0B1020] px-3 py-2 text-sm text-[#E5E9F5] focus:border-[#6366F1] focus:outline-none"
          />
        </div>
        <button
          disabled={submitting}
          className="w-full rounded-lg bg-[#6366F1] py-2.5 text-sm font-semibold text-white hover:bg-[#5558E6] disabled:opacity-60"
        >
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-[#8A93AD]">
        Already have an account?{' '}
        <Link to="/login" className="text-[#14B8A6] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

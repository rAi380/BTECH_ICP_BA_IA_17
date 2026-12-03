import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Blocks, Eye, EyeOff, LogIn, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || '/dashboard';

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const validateForm = () => {
    const errors = {};
    if (!email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address';
    }
    if (!password) {
      errors.password = 'Password is required';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      showToast({ type: 'success', title: 'Welcome back', message: 'Signed in successfully.' });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setApiError(err.message || 'Failed to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-showcase">
        <div className="brand" style={{ color: '#f8fafc' }}>
          <span className="brand-badge">
            <Blocks size={18} />
          </span>
          <span>PS-17 Autonomous E-Commerce Builder</span>
        </div>

        <div style={{ maxWidth: 460 }}>
          <div className="hero-badge">
            <Sparkles size={14} />
            MERN Store Code Generator
          </div>
          <h2 style={{ fontSize: '2.25rem', lineHeight: 1.15, margin: '0 0 14px' }}>
            Build your next e-commerce platform in minutes.
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '1rem', margin: '0 0 24px' }}>
            Configure store themes, select commerce modules, save reusable build blueprints, and
            prepare full-stack MERN storefronts.
          </p>
          <pre className="code-preview">
            {`POST /api/v1/builds
{
  "name": "Bloom Boutique",
  "currency": "INR",
  "modules": ["products", "cart", "orders", "payments"],
  "options": { "payments": { "provider": "razorpay" } }
}`}
          </pre>
        </div>

        <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
          BTECH_ICP_BA_IA_17 • Secure JWT Authentication &amp; MongoDB Persistence
        </div>
      </div>

      <div className="auth-form-pane">
        <div className="card auth-card">
          <div className="auth-header">
            <span className="brand-badge" style={{ width: 42, height: 42 }}>
              <Blocks size={22} />
            </span>
            <h1>Sign in</h1>
            <p>Access your dashboard, wizard, and saved builds</p>
          </div>

          {apiError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{apiError}</span>
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="login-email" className="form-label">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                disabled={submitting}
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="login-password" className="form-label">
                Password
              </label>
              <div className="input-with-icon">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  style={{ paddingRight: 40 }}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="input-toggle-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              <LogIn size={17} />
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={() => {
                setEmail('demo@ps17builder.dev');
                setPassword('DemoUser@123');
                setFieldErrors({});
                setApiError('');
              }}
            >
              Fill Demo User Credentials
            </button>
          </form>

          <div className="auth-footer">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

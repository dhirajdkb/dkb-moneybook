import { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Cloud,
  BarChart3,
  Download,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  registerAccount,
  loginAccount,
  requestPasswordReset,
  mapAuthError,
} from '../lib/storageService';
import { isFirebaseConfigured, missingFirebaseKeys } from '../lib/firebase';
import { normalizeFullName } from '../lib/constants';

export default function AuthScreen({ storageMode, onSwitchMode }) {
  const [tab, setTab] = useState('login'); // 'login' | 'register' | 'reset'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const switchTab = (next) => {
    setTab(next);
    setError('');
    setMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (tab === 'register') {
        await registerAccount({ fullName, email, password }, storageMode);
      } else if (tab === 'login') {
        await loginAccount({ email, password }, storageMode);
      } else if (tab === 'reset') {
        await requestPasswordReset(email, storageMode);
        setMessage('Password reset email sent. Check your inbox and spam folder.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const previewName = normalizeFullName(fullName).toUpperCase();

  return (
    <div className="auth-page">
      <aside className="auth-hero">
        <div className="auth-hero-brand">
          <img src="./icon-192.png" alt="DKB MoneyBook" />
          <span className="auth-hero-brand-name">DKB MoneyBook</span>
        </div>

        <div className="auth-hero-content">
          <h1>Clear daily ledger, synced securely to your account.</h1>
          <p>
            Track every income and expense by date, review crisp monthly reports,
            and keep backups at hand—linked automatically to your Firebase account across every device.
          </p>
          <ul className="auth-feature-list">
            <li className="auth-feature-item">
              <span className="auth-feature-icon"><ShieldCheck size={16} /></span>
              <span>Private user-scoped Firebase Authentication &amp; Firestore rules</span>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon"><Cloud size={16} /></span>
              <span>Real-time profile name &amp; transaction sync across devices</span>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon"><BarChart3 size={16} /></span>
              <span>Date filters, category breakdowns, and monthly reports</span>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon"><Download size={16} /></span>
              <span>One-click JSON backup restore and CSV export</span>
            </li>
          </ul>
        </div>

        <div className="auth-hero-footer">
          DKB MoneyBook &bull; Email &amp; Password Cloud Ledger
        </div>
      </aside>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <img src="./icon-192.png" alt="DKB MoneyBook" />
            <span style={{ fontWeight: 800, fontSize: 17 }}>DKB MoneyBook</span>
          </div>

          {!isFirebaseConfigured && (
            <div className="setup-box" role="status">
              <div>
                <strong>Firebase keys not configured yet.</strong> Missing:{' '}
                <code>{missingFirebaseKeys.join(', ')}</code>.
              </div>
              <div>
                You are using <strong>Local Preview Mode</strong> (stored in this browser only).
                Add your keys to <code>.env</code> using <code>FIREBASE_SETUP.md</code> to enable real Firebase cloud sync.
              </div>
            </div>
          )}

          {isFirebaseConfigured && storageMode === 'preview' && (
            <div className="setup-box" role="status">
              <div>
                <strong>Local Preview Mode active.</strong>{' '}
                <button
                  type="button"
                  className="auth-footer-link"
                  onClick={() => onSwitchMode('firebase')}
                >
                  Switch to Firebase Cloud
                </button>
              </div>
            </div>
          )}

          {tab !== 'reset' && (
            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button
                id="auth-tab-login"
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                className={`auth-tab ${tab === 'login' ? 'active' : ''}`}
                onClick={() => switchTab('login')}
              >
                Sign In
              </button>
              <button
                id="auth-tab-register"
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                className={`auth-tab ${tab === 'register' ? 'active' : ''}`}
                onClick={() => switchTab('register')}
              >
                Create Account
              </button>
            </div>
          )}

          <h2 className="auth-title">
            {tab === 'login' && 'Welcome back'}
            {tab === 'register' && 'Create your account'}
            {tab === 'reset' && 'Reset password'}
          </h2>
          <p className="auth-subtitle">
            {tab === 'login' && 'Sign in to access your synced DKB MoneyBook ledger.'}
            {tab === 'register' && 'Register with your Full Name, Email, and Password.'}
            {tab === 'reset' && 'We will send a password reset link to your email address.'}
          </p>

          {error && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="alert alert-success" role="status" style={{ marginBottom: 14 }}>
              <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{message}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {tab === 'register' && (
              <div className="field">
                <label className="field-label" htmlFor="auth-fullname">
                  Full Name
                </label>
                <div className="input-with-icon">
                  <span className="input-icon-left"><User size={17} /></span>
                  <input
                    id="auth-fullname"
                    type="text"
                    className="input"
                    placeholder="e.g. Dhiraj DKB"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    required
                    maxLength={80}
                  />
                </div>
                {previewName && (
                  <div className="brand-name-preview" aria-label="Header name preview">
                    <span className="brand-name-preview-label">DKB MoneyBook</span>
                    <span className="brand-name-preview-user">{previewName}</span>
                  </div>
                )}
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="auth-email">
                Email Address
              </label>
              <div className="input-with-icon">
                <span className="input-icon-left"><Mail size={17} /></span>
                <input
                  id="auth-email"
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            {tab !== 'reset' && (
              <div className="field">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label className="field-label" htmlFor="auth-password">
                    Password
                  </label>
                  {tab === 'login' && (
                    <button
                      type="button"
                      className="auth-footer-link"
                      onClick={() => switchTab('reset')}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="input-with-icon">
                  <span className="input-icon-left"><Lock size={17} /></span>
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    className="input"
                    style={{ paddingRight: 44 }}
                    placeholder={tab === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    className="input-action-right"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
            )}

            <button
              id="auth-submit-btn"
              type="submit"
              className="btn btn-primary btn-full"
              disabled={loading}
              style={{ marginTop: 4 }}
            >
              {loading && <span className="spinner spinner-sm" style={{ borderTopColor: '#fff', borderColor: 'rgba(255,255,255,0.35)' }} />}
              {tab === 'login' && (loading ? 'Signing in...' : 'Sign In')}
              {tab === 'register' && (loading ? 'Creating account...' : 'Create Account')}
              {tab === 'reset' && (loading ? 'Sending link...' : 'Send Reset Link')}
            </button>
          </form>

          {tab === 'reset' && (
            <div style={{ textAlign: 'center', marginTop: 18 }}>
              <button
                type="button"
                className="auth-footer-link"
                onClick={() => switchTab('login')}
              >
                &larr; Back to Sign In
              </button>
            </div>
          )}

          {tab === 'register' && (
            <p className="field-hint" style={{ marginTop: 14, textAlign: 'center' }}>
              Your registered Full Name is permanently linked to your account and displayed across all devices.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

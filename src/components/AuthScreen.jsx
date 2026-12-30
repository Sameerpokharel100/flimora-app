import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import {
  isFirebaseConfigured,
  missingFirebaseKeys,
  signInWithEmail,
  signUpWithEmail,
  resetPassword,
  friendlyAuthError,
} from '../firebase/client';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthScreen() {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'forgot'
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const clearFeedback = () => {
    setError('');
    setNotice('');
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setConfirmPassword('');
    clearFeedback();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode !== 'forgot' && !password) {
      setError('Please enter your password.');
      return;
    }

    if (mode === 'signup') {
      if (!displayName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'forgot') {
        await resetPassword(trimmedEmail);
        setNotice('Password reset email sent. Check your inbox and spam folder.');
      } else if (mode === 'signup') {
        await signUpWithEmail(trimmedEmail, password, displayName.trim());
        setNotice('Account created! A verification email has been sent to your inbox.');
      } else {
        await signInWithEmail(trimmedEmail, password);
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <img
        src="/brand/welcome-ribbon-frame.jpg"
        alt=""
        className="auth-backdrop-ribbon"
        aria-hidden="true"
      />
      <section className="auth-card" aria-label="Sign in to Flimora">
        <div className="auth-brand">
          <img src="/icons/icon-192.png" alt="Flimora icon" className="auth-logo" />
          <div>
            <h1>Flimora</h1>
            <p>Obsidian Cinema · 2020–2027 Tracker</p>
          </div>
        </div>

        {!isFirebaseConfigured && (
          <div className="alert alert-warn" role="alert">
            <AlertCircle size={16} />
            <div>
              Firebase is not configured yet (missing:{' '}
              <code>{missingFirebaseKeys.join(', ')}</code>). Add your real{' '}
              <code>VITE_FIREBASE_*</code> variables to <code>.env</code> and rebuild.
            </div>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="alert alert-success" role="status">
            <CheckCircle2 size={16} />
            <span>{notice}</span>
          </div>
        )}

        {mode !== 'forgot' ? (
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={`auth-tab${mode === 'signin' ? ' active' : ''}`}
              onClick={() => switchMode('signin')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab${mode === 'signup' ? ' active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Create Account
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn-ghost"
            style={{ marginBottom: '1rem' }}
            onClick={() => switchMode('signin')}
          >
            <ArrowLeft size={15} />
            Back to Sign In
          </button>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'signup' && (
            <div className="field-group">
              <label htmlFor="auth-name">Full Name</label>
              <div className="input-wrap">
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Mercer"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="field-group">
            <label htmlFor="auth-email">Email Address</label>
            <div className="input-wrap">
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div className="field-group">
              <label htmlFor="auth-password">Password</label>
              <div className="input-wrap has-icon">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-toggle"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <div className="field-group">
              <label htmlFor="auth-confirm-password">Confirm Password</label>
              <div className="input-wrap has-icon">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-toggle"
                  onClick={() => setShowConfirmPassword((s) => !s)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          )}

          {mode === 'signin' && (
            <div className="auth-link-row">
              <button
                type="button"
                className="text-link"
                onClick={() => switchMode('forgot')}
              >
                Forgot password?
              </button>
            </div>
          )}

          <button
            id="auth-submit-btn"
            type="submit"
            className="btn-primary"
            disabled={busy || !isFirebaseConfigured}
          >
            {busy && <Loader2 size={16} className="spin" />}
            {mode === 'signin' && 'Sign In'}
            {mode === 'signup' && 'Create Account'}
            {mode === 'forgot' && 'Send Reset Link'}
          </button>
        </form>

        <p className="auth-footer">
          Your Watchlist, Favorites, Watched History &amp; Filter Presets sync privately
          via Firebase. Movie data powered by{' '}
          <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
            TMDB
          </a>
          .
        </p>
      </section>
    </main>
  );
}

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
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  resetPassword,
  friendlyAuthError,
} from '../firebase/client';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.11A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.3A7.2 7.2 0 0 1 4.91 12c0-.8.14-1.57.38-2.3V6.59H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.41l4.01-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.59l4.01 3.11c.94-2.84 3.59-4.95 6.71-4.95z"
      />
    </svg>
  );
}

export default function AuthScreen() {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'forgot'
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const clearFeedback = () => {
    setError('');
    setNotice('');
  };

  const handleGoogle = async () => {
    clearFeedback();
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'forgot') {
        await resetPassword(email);
        setNotice('Password reset email sent. Check your inbox and spam folder.');
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        await signUpWithEmail(email, password, displayName);
        setNotice('Account created! A verification email has been sent to your inbox.');
      } else {
        await signInWithEmail(email, password);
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
          <>
            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={`auth-tab${mode === 'signin' ? ' active' : ''}`}
                onClick={() => {
                  setMode('signin');
                  clearFeedback();
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className={`auth-tab${mode === 'signup' ? ' active' : ''}`}
                onClick={() => {
                  setMode('signup');
                  clearFeedback();
                }}
              >
                Create Account
              </button>
            </div>

            <button
              id="google-signin-btn"
              type="button"
              className="btn-google"
              onClick={handleGoogle}
              disabled={busy || !isFirebaseConfigured}
            >
              <GoogleMark />
              <span>Continue with Google</span>
            </button>

            <div className="auth-divider">or with email</div>
          </>
        ) : (
          <button
            type="button"
            className="btn-ghost"
            style={{ marginBottom: '1rem' }}
            onClick={() => {
              setMode('signin');
              clearFeedback();
            }}
          >
            <ArrowLeft size={15} />
            Back to Sign In
          </button>
        )}

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'signup' && (
            <div className="field-group">
              <label htmlFor="auth-name">Display name (optional)</label>
              <div className="input-wrap">
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Mercer"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="field-group">
            <label htmlFor="auth-email">Email address</label>
            <div className="input-wrap">
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@gmail.com"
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

          {mode === 'signin' && (
            <div className="auth-link-row">
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  setMode('forgot');
                  clearFeedback();
                }}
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
            {mode === 'signup' && 'Create Account & Send Verification'}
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

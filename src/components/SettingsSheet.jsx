import React, { useState } from 'react';
import {
  X,
  LogOut,
  Download,
  Trash2,
  MailCheck,
  ExternalLink,
  AlertCircle,
  Play,
} from 'lucide-react';
import { resendVerification, missingWebAppId } from '../firebase/client';

export default function SettingsSheet({
  open,
  onClose,
  user,
  onSignOut,
  onReplayWelcome,
  presets,
  onApplyPreset,
  onDeletePreset,
  catalogMeta,
  syncError,
}) {
  const [verifyMsg, setVerifyMsg] = useState('');

  if (!open) return null;

  const handleResend = async () => {
    try {
      await resendVerification(user);
      setVerifyMsg('Verification email sent! Check your inbox.');
    } catch (err) {
      setVerifyMsg(err?.message || 'Unable to send verification email.');
    }
  };

  return (
    <div
      className="sheet-backdrop align-right"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Settings and About"
    >
      <div className="sheet-panel">
        <div className="sheet-header">
          <h3>Account &amp; Settings</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close Settings">
            <X size={18} />
          </button>
        </div>

        <div className="sheet-scroll">
          {/* Account */}
          <div className="settings-card">
            <h4>Account</h4>
            <p>
              <strong>{user?.displayName || 'Flimora Member'}</strong>
              <br />
              {user?.email}
            </p>
            {user && !user.emailVerified && (
              <div className="alert alert-warn" style={{ marginBottom: 0 }}>
                <AlertCircle size={15} />
                <div>
                  Email not verified yet.{' '}
                  <button type="button" className="text-link" onClick={handleResend}>
                    Resend email
                  </button>
                </div>
              </div>
            )}
            {verifyMsg && (
              <p style={{ color: 'var(--emerald)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <MailCheck size={14} /> {verifyMsg}
              </p>
            )}
            {syncError && (
              <div className="alert alert-error" style={{ marginBottom: 0 }}>
                <AlertCircle size={15} />
                <span>Cloud sync notice: {syncError}</span>
              </div>
            )}
            {missingWebAppId && (
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Tip: Add <code>VITE_FIREBASE_APP_ID</code> from Firebase Console Web app settings to complete web analytics linkage.
              </p>
            )}
            <button type="button" className="btn-ghost" onClick={onSignOut}>
              <LogOut size={15} />
              Log Out
            </button>
          </div>

          {/* Saved Presets */}
          <div className="settings-card">
            <h4>Saved Filter Presets ({presets.length})</h4>
            {presets.length === 0 ? (
              <p>Save custom combinations inside the Smart Filter Studio.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {presets.map((p) => (
                  <div key={p.id} className="preset-row">
                    <button
                      type="button"
                      style={{ textAlign: 'left', flex: 1, fontSize: '0.86rem', fontWeight: 500 }}
                      onClick={() => {
                        onApplyPreset(p.filters);
                        onClose();
                      }}
                    >
                      {p.name}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 30, height: 30 }}
                      onClick={() => onDeletePreset(p.id)}
                      aria-label={`Delete preset ${p.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Offline CSV Export */}
          <div className="settings-card">
            <h4>Catalog Dataset</h4>
            <p>
              Loaded directly from the bundled real TMDB dataset — no API key required for users.
              {catalogMeta?.count ? ` (${catalogMeta.count.toLocaleString()} real titles)` : ''}
            </p>
            {catalogMeta?.generatedAt && (
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Last updated: {new Date(catalogMeta.generatedAt).toUTCString()}
              </p>
            )}
            <a
              href="/data/tmdb_catalog.csv"
              download="tmdb_catalog.csv"
              className="btn-ghost"
              style={{ textDecoration: 'none', width: 'fit-content' }}
            >
              <Download size={15} />
              Download tmdb_catalog.csv
            </a>
          </div>

          {/* Welcome Intro Replay */}
          {onReplayWelcome && (
            <div className="settings-card">
              <h4>Welcome Intro</h4>
              <p>Replay the Flimora Obsidian Cinema welcome animation.</p>
              <button
                type="button"
                className="btn-ghost"
                style={{ width: 'fit-content' }}
                onClick={onReplayWelcome}
              >
                <Play size={14} />
                Replay Welcome Intro
              </button>
            </div>
          )}

          {/* Official Data Attribution / Credits */}
          <div className="settings-card">
            <h4>About / Credits</h4>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span className="tmdb-badge">TMDB</span>
              <span className="active-chip">OMDb</span>
              <span className="active-chip">TVmaze</span>
            </div>
            <p>
              This product uses the TMDB API but is not endorsed or certified by TMDB.
              Movie/TV metadata, posters, backdrops, trailers, watch providers, and official
              platform logos are sourced from{' '}
              <a
                href="https://www.themoviedb.org/"
                target="_blank"
                rel="noreferrer"
                className="text-link"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
              >
                The Movie Database (TMDB) <ExternalLink size={12} />
              </a>
              .
            </p>
            <p>
              External IMDb, Rotten Tomatoes, and Metacritic ratings (when enriched) are
              provided by{' '}
              <a
                href="https://www.omdbapi.com/"
                target="_blank"
                rel="noreferrer"
                className="text-link"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
              >
                OMDb API <ExternalLink size={12} />
              </a>
              . TV broadcast schedules and episode air dates are enriched via{' '}
              <a
                href="https://www.tvmaze.com/"
                target="_blank"
                rel="noreferrer"
                className="text-link"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
              >
                TVmaze <ExternalLink size={12} />
              </a>
              .
            </p>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Note: On regional Indian watch-provider feeds, TMDB lists merged JioHotstar
              availability under Hotstar.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

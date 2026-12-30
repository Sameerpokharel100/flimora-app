import React, { useEffect, useRef, useState } from 'react';

const MEDIA_VIDEO_SRC = '/media/welcome.mp4';
const MEDIA_GIF_SRC = '/media/welcome.gif';
const FALLBACK_RIBBON_SRC = '/brand/welcome-ribbon-frame.jpg';

export default function WelcomeSplash({ onDone, isReplay = false }) {
  const [leaving, setLeaving] = useState(false);
  // 'video' -> 'gif' -> 'ribbon'
  const [mediaMode, setMediaMode] = useState('video');
  const videoRef = useRef(null);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    setTimeout(() => onDone?.(), 320);
  };

  useEffect(() => {
    if (mediaMode !== 'video') return;
    const vid = videoRef.current;
    if (!vid) return;

    // Ensure muted/playsInline flags are set imperatively for strict Android WebView autoplay
    vid.muted = true;
    vid.defaultMuted = true;
    vid.playsInline = true;

    const playPromise = vid.play?.();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Keep graceful fallback if autoplay is blocked or file is missing
        setMediaMode('gif');
      });
    }
  }, [mediaMode]);

  useEffect(() => {
    // Give replays slightly longer viewing; never block user from dismissing immediately
    const autoMs = isReplay ? 6500 : 5200;
    const timer = setTimeout(() => {
      finish();
    }, autoMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReplay]);

  return (
    <div
      className={`splash-overlay${leaving ? ' is-leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Flimora"
    >
      {mediaMode === 'video' && (
        <video
          ref={videoRef}
          className="splash-video"
          src={MEDIA_VIDEO_SRC}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={FALLBACK_RIBBON_SRC}
          onError={() => setMediaMode('gif')}
        />
      )}

      {mediaMode === 'gif' && (
        <img
          src={MEDIA_GIF_SRC}
          alt=""
          className="splash-gif"
          aria-hidden="true"
          onError={() => setMediaMode('ribbon')}
        />
      )}

      {mediaMode === 'ribbon' && (
        <img
          src={FALLBACK_RIBBON_SRC}
          alt=""
          className="splash-ribbon"
          aria-hidden="true"
        />
      )}

      <div className="splash-scrim" aria-hidden="true" />

      <div className="splash-core">
        <img
          src="/icons/icon-192.png"
          alt="Flimora app icon"
          className="splash-icon"
        />
        <h1 className="splash-title">Flimora</h1>
        <p className="splash-sub">Obsidian Cinema · 2020 – 2027 Release Tracker</p>
      </div>

      <div className="splash-cta-group">
        <button
          id="welcome-get-started-btn"
          type="button"
          className="splash-get-started"
          onClick={finish}
        >
          Get Started
        </button>
        <button
          id="welcome-skip-btn"
          type="button"
          className="splash-skip"
          onClick={finish}
        >
          Skip
        </button>
      </div>
    </div>
  );
}

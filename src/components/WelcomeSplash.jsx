import React, { useEffect, useState } from 'react';

export default function WelcomeSplash({ onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setLeaving(true), 1750);
    const t2 = setTimeout(() => onDone?.(), 2250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  const handleSkip = () => {
    setLeaving(true);
    setTimeout(() => onDone?.(), 260);
  };

  return (
    <div
      className={`splash-overlay${leaving ? ' is-leaving' : ''}`}
      onClick={handleSkip}
      role="dialog"
      aria-label="Welcome to Flimora"
    >
      <img
        src="/brand/welcome-ribbon-frame.jpg"
        alt=""
        className="splash-ribbon"
        aria-hidden="true"
      />
      <div className="splash-core">
        <img
          src="/icons/icon-192.png"
          alt="Flimora app icon"
          className="splash-icon"
        />
        <h1 className="splash-title">Flimora</h1>
        <p className="splash-sub">2020 – 2027 Release Tracker</p>
      </div>
      <button type="button" className="splash-skip" onClick={handleSkip}>
        Skip
      </button>
    </div>
  );
}

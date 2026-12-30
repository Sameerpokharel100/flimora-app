import React from 'react';
import { Clapperboard, Sparkles } from 'lucide-react';

export default function PlatformStrip({ platforms, selected, onSelect }) {
  return (
    <div
      className="horizontal-strip"
      role="tablist"
      aria-label="Streaming and theatrical platforms"
    >
      {platforms.map((p) => {
        const active = selected === p.name;
        return (
          <button
            key={p.name}
            type="button"
            role="tab"
            aria-selected={active}
            className={`platform-pill${active ? ' active' : ''}`}
            onClick={() => onSelect(p.name)}
          >
            {p.name === 'All' && <Sparkles size={14} />}
            {p.name === 'Theaters' && <Clapperboard size={14} />}
            {p.logoUrl && (
              <img src={p.logoUrl} alt="" loading="lazy" />
            )}
            <span>{p.name}</span>
            <span className="p-count">{p.count}</span>
          </button>
        );
      })}
    </div>
  );
}

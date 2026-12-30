import React, { useMemo, useState, useEffect } from 'react';
import { X, RotateCcw, BookmarkPlus, Clapperboard, Sparkles } from 'lucide-react';
import {
  MIN_YEAR,
  MAX_YEAR,
  YEAR_QUICK_CHIPS,
  RELEASE_STATUSES,
  MEDIA_TYPES,
  SORT_OPTIONS,
  DEFAULT_FILTERS,
  filterAndSortTitles,
} from '../data/catalog';

export default function FilterStudio({
  open,
  onClose,
  allTitles,
  facets,
  appliedFilters,
  onApply,
  onSavePreset,
  libraryTab,
  library,
}) {
  const [draft, setDraft] = useState(appliedFilters);
  const [presetName, setPresetName] = useState('');
  const [presetMsg, setPresetMsg] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(appliedFilters);
      setPresetMsg('');
    }
  }, [open, appliedFilters]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const matchCount = useMemo(
    () => filterAndSortTitles(allTitles, draft, libraryTab, library).length,
    [allTitles, draft, libraryTab, library]
  );

  if (!open) return null;

  const span = MAX_YEAR - MIN_YEAR;
  const leftPct = ((draft.yearMin - MIN_YEAR) / span) * 100;
  const rightPct = ((draft.yearMax - MIN_YEAR) / span) * 100;

  const toggleArrayValue = (key, value) => {
    setDraft((prev) => {
      const exists = prev[key].includes(value);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((x) => x !== value) : [...prev[key], value],
      };
    });
  };

  const handleSavePreset = async () => {
    if (!presetName.trim()) return;
    try {
      await onSavePreset(presetName.trim(), draft);
      setPresetName('');
      setPresetMsg('Preset saved to cloud.');
    } catch (err) {
      setPresetMsg(err?.message || 'Could not save preset.');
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
      aria-label="Smart Filter Studio"
    >
      <div className="sheet-panel">
        <div className="sheet-header">
          <h3>Smart Filter Studio</h3>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close Filter Studio"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sheet-scroll">
          {/* Media Type */}
          <section>
            <div className="section-label">
              <span>Media Type</span>
            </div>
            <div className="segmented">
              {MEDIA_TYPES.map((mt) => (
                <button
                  key={mt.id}
                  type="button"
                  className={`auth-tab${draft.mediaType === mt.id ? ' active' : ''}`}
                  onClick={() => setDraft((p) => ({ ...p, mediaType: mt.id }))}
                >
                  {mt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Dual-Handle Year Range Slider (2020–2027) */}
          <section>
            <div className="section-label">
              <span>Year Range</span>
              <span className="section-value">
                {draft.yearMin === draft.yearMax
                  ? draft.yearMin
                  : `${draft.yearMin} – ${draft.yearMax}`}
              </span>
            </div>
            <div className="dual-slider">
              <div className="dual-slider-track" />
              <div
                className="dual-slider-range"
                style={{ left: `${leftPct}%`, width: `${Math.max(0, rightPct - leftPct)}%` }}
              />
              <input
                type="range"
                min={MIN_YEAR}
                max={MAX_YEAR}
                step={1}
                value={draft.yearMin}
                aria-label="Minimum release year"
                onChange={(e) => {
                  const val = Math.min(Number(e.target.value), draft.yearMax);
                  setDraft((p) => ({ ...p, yearMin: val }));
                }}
              />
              <input
                type="range"
                min={MIN_YEAR}
                max={MAX_YEAR}
                step={1}
                value={draft.yearMax}
                aria-label="Maximum release year"
                onChange={(e) => {
                  const val = Math.max(Number(e.target.value), draft.yearMin);
                  setDraft((p) => ({ ...p, yearMax: val }));
                }}
              />
            </div>
            <div className="horizontal-strip" aria-label="Quick year presets">
              {YEAR_QUICK_CHIPS.map((c) => {
                const active = draft.yearMin === c.min && draft.yearMax === c.max;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip-btn${active ? ' active' : ''}`}
                    style={{ flex: '0 0 auto', whiteSpace: 'nowrap' }}
                    onClick={() => setDraft((p) => ({ ...p, yearMin: c.min, yearMax: c.max }))}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Platform Strip */}
          <section>
            <div className="section-label">
              <span>Platform</span>
              <span className="section-value">{draft.platform}</span>
            </div>
            <div className="horizontal-strip">
              {facets.platforms.map((p) => {
                const active = draft.platform === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    className={`platform-pill${active ? ' active' : ''}`}
                    onClick={() => setDraft((prev) => ({ ...prev, platform: p.name }))}
                  >
                    {p.name === 'All' && <Sparkles size={13} />}
                    {p.name === 'Theaters' && <Clapperboard size={13} />}
                    {p.logoUrl && <img src={p.logoUrl} alt="" loading="lazy" />}
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Release Status */}
          <section>
            <div className="section-label">
              <span>Release Status</span>
            </div>
            <div className="chip-wrap">
              {RELEASE_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`chip-btn${draft.statuses.includes(st) ? ' active' : ''}`}
                  onClick={() => toggleArrayValue('statuses', st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </section>

          {/* Minimum Rating */}
          <section>
            <div className="section-label">
              <span>Minimum Rating</span>
              <span className="section-value">
                {draft.minRating > 0 ? `${draft.minRating.toFixed(1)} / 10` : 'Any'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={9}
              step={0.5}
              value={draft.minRating}
              className="single-slider"
              aria-label="Minimum TMDB rating"
              onChange={(e) => setDraft((p) => ({ ...p, minRating: Number(e.target.value) }))}
            />
          </section>

          {/* Genres */}
          <section>
            <div className="section-label">
              <span>Genres</span>
              {draft.genres.length > 0 && (
                <span className="section-value">{draft.genres.length} selected</span>
              )}
            </div>
            <div className="chip-wrap">
              {facets.genres.map((g) => (
                <button
                  key={g.name}
                  type="button"
                  className={`chip-btn${draft.genres.includes(g.name) ? ' active' : ''}`}
                  onClick={() => toggleArrayValue('genres', g.name)}
                >
                  {g.name}
                </button>
              ))}
            </div>
          </section>

          {/* Languages */}
          <section>
            <div className="section-label">
              <span>Languages</span>
              {draft.languages.length > 0 && (
                <span className="section-value">{draft.languages.length} selected</span>
              )}
            </div>
            <div className="chip-wrap">
              {facets.languages.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  className={`chip-btn${draft.languages.includes(l.code) ? ' active' : ''}`}
                  onClick={() => toggleArrayValue('languages', l.code)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </section>

          {/* Sort */}
          <section>
            <div className="section-label">
              <span>Sort By</span>
            </div>
            <div className="chip-wrap">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-btn${draft.sort === opt.id ? ' active' : ''}`}
                  onClick={() => setDraft((p) => ({ ...p, sort: opt.id }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Save Preset */}
          <section>
            <div className="section-label">
              <span>Save Filter Preset</span>
            </div>
            <div className="preset-save-row">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="e.g. Top 2026 Sci-Fi on Netflix"
                maxLength={40}
              />
              <button
                type="button"
                className="btn-ghost"
                onClick={handleSavePreset}
                disabled={!presetName.trim()}
              >
                <BookmarkPlus size={15} />
                Save
              </button>
            </div>
            {presetMsg && (
              <p style={{ margin: '0.45rem 0 0', fontSize: '0.78rem', color: 'var(--violet-bright)' }}>
                {presetMsg}
              </p>
            )}
          </section>
        </div>

        <div className="sheet-footer">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setDraft({ ...DEFAULT_FILTERS, query: appliedFilters.query })}
          >
            <RotateCcw size={15} />
            Reset All
          </button>
          <button
            id="apply-filters-btn"
            type="button"
            className="btn-primary"
            style={{ flex: 1 }}
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Show {matchCount} {matchCount === 1 ? 'Title' : 'Titles'}
          </button>
        </div>
      </div>
    </div>
  );
}

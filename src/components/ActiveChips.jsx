import React from 'react';
import { X } from 'lucide-react';
import { MIN_YEAR, MAX_YEAR, SORT_OPTIONS, languageLabel } from '../data/catalog';

export default function ActiveChips({ filters, onChange, onReset }) {
  const chips = [];

  if (filters.yearMin > MIN_YEAR || filters.yearMax < MAX_YEAR) {
    const label =
      filters.yearMin === filters.yearMax
        ? `${filters.yearMin}`
        : `${filters.yearMin}–${filters.yearMax}`;
    chips.push({
      id: 'year',
      label,
      remove: () => onChange({ ...filters, yearMin: MIN_YEAR, yearMax: MAX_YEAR }),
    });
  }

  if (filters.platform !== 'All') {
    chips.push({
      id: 'platform',
      label: filters.platform,
      remove: () => onChange({ ...filters, platform: 'All' }),
    });
  }

  if (filters.mediaType !== 'all') {
    chips.push({
      id: 'mediaType',
      label: filters.mediaType === 'movie' ? 'Movies' : 'TV',
      remove: () => onChange({ ...filters, mediaType: 'all' }),
    });
  }

  filters.genres.forEach((g) => {
    chips.push({
      id: `genre-${g}`,
      label: g,
      remove: () => onChange({ ...filters, genres: filters.genres.filter((x) => x !== g) }),
    });
  });

  filters.languages.forEach((code) => {
    chips.push({
      id: `lang-${code}`,
      label: languageLabel(code),
      remove: () => onChange({ ...filters, languages: filters.languages.filter((x) => x !== code) }),
    });
  });

  filters.statuses.forEach((st) => {
    chips.push({
      id: `status-${st}`,
      label: st,
      remove: () => onChange({ ...filters, statuses: filters.statuses.filter((x) => x !== st) }),
    });
  });

  if (filters.minRating > 0) {
    chips.push({
      id: 'rating',
      label: `★ ${filters.minRating.toFixed(1)}+`,
      remove: () => onChange({ ...filters, minRating: 0 }),
    });
  }

  if (filters.sort !== 'popularity_desc') {
    const s = SORT_OPTIONS.find((o) => o.id === filters.sort);
    chips.push({
      id: 'sort',
      label: s ? s.label : filters.sort,
      remove: () => onChange({ ...filters, sort: 'popularity_desc' }),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="active-chips-row" aria-label="Active filters">
      {chips.map((c) => (
        <button key={c.id} type="button" className="active-chip" onClick={c.remove}>
          <span>{c.label}</span>
          <X size={12} />
        </button>
      ))}
      <button type="button" className="active-chip-reset" onClick={onReset}>
        Reset All
      </button>
    </div>
  );
}

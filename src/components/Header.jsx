import React from 'react';
import { Search, SlidersHorizontal, X, User } from 'lucide-react';

export default function Header({
  query,
  onQueryChange,
  activeFilterCount,
  onOpenFilters,
  onOpenSettings,
  user,
}) {
  return (
    <header className="top-header">
      <div className="header-inner">
        <div className="brand-mark">
          <img src="/icons/icon-192.png" alt="Flimora" />
          <span className="brand-name">Flimora</span>
        </div>

        <div className="search-box">
          <Search size={16} aria-hidden="true" />
          <input
            id="catalog-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search movies, TV, genres, platforms…"
            aria-label="Search catalog"
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="header-actions">
          <button
            id="open-filter-studio"
            type="button"
            className="filter-trigger"
            onClick={onOpenFilters}
          >
            <SlidersHorizontal size={15} />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="badge-count">{activeFilterCount}</span>
            )}
          </button>

          <button
            id="open-settings"
            type="button"
            className="icon-btn"
            onClick={onOpenSettings}
            aria-label="Settings and account"
          >
            {user?.photoURL ? (
              <img src={user.photoURL} alt="" className="avatar-img" referrerPolicy="no-referrer" />
            ) : (
              <User size={17} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

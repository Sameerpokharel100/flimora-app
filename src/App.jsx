import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Compass,
  Bookmark,
  Heart,
  CheckCircle2,
  SlidersHorizontal,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  subscribeToAuth,
  signOutUser,
  resendVerification,
} from './firebase/client';
import {
  EMPTY_LIBRARY,
  titleKey,
  subscribeUserLibrary,
  toggleUserList,
  savePreset,
  deletePreset,
} from './firebase/library';
import {
  DEFAULT_FILTERS,
  loadCatalog,
  extractCatalogFacets,
  filterAndSortTitles,
  countActiveFilters,
} from './data/catalog';
import WelcomeSplash from './components/WelcomeSplash';
import AuthScreen from './components/AuthScreen';
import Header from './components/Header';
import PlatformStrip from './components/PlatformStrip';
import ActiveChips from './components/ActiveChips';
import TitleCard from './components/TitleCard';
import TitleModal from './components/TitleModal';
import FilterStudio from './components/FilterStudio';
import SettingsSheet from './components/SettingsSheet';

const PAGE_SIZE = 40;

const TABS = [
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'watched', label: 'Watched', icon: CheckCircle2 },
];

const WELCOME_SEEN_KEY = 'flimora_welcome_seen';

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return !localStorage.getItem(WELCOME_SEEN_KEY);
    } catch {
      return true;
    }
  });
  const [isReplaySplash, setIsReplaySplash] = useState(false);
  const [user, setUser] = useState(undefined); // undefined = loading, null = signed out
  const [library, setLibrary] = useState(EMPTY_LIBRARY);
  const [syncError, setSyncError] = useState('');

  const [titles, setTitles] = useState([]);
  const [catalogMeta, setCatalogMeta] = useState({ generatedAt: '', count: 0 });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [activeTab, setActiveTab] = useState('discover');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [filterOpen, setFilterOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState(null);
  const [verifySent, setVerifySent] = useState(false);

  const handleSplashDone = useCallback(() => {
    try {
      localStorage.setItem(WELCOME_SEEN_KEY, '1');
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    setShowSplash(false);
    setIsReplaySplash(false);
  }, []);

  const handleReplayWelcome = useCallback(() => {
    setSettingsOpen(false);
    setIsReplaySplash(true);
    setShowSplash(true);
  }, []);

  // Auth subscription
  useEffect(() => {
    return subscribeToAuth((u) => setUser(u));
  }, []);

  // Cloud Firestore library subscription
  useEffect(() => {
    if (!user) {
      setLibrary(EMPTY_LIBRARY);
      setSyncError('');
      return undefined;
    }
    setSyncError('');
    return subscribeUserLibrary(
      user,
      (data) => {
        setLibrary(data);
        setSyncError('');
      },
      (err) => {
        setSyncError(err?.message || 'Unable to sync with Cloud Firestore.');
      }
    );
  }, [user]);

  // Load real bundled TMDB catalog from public/data/releases.json
  useEffect(() => {
    let active = true;
    loadCatalog()
      .then((res) => {
        if (!active) return;
        setTitles(res.titles);
        setCatalogMeta({ generatedAt: res.generatedAt, count: res.titles.length });
      })
      .catch((err) => {
        if (!active) return;
        setCatalogError(err?.message || 'Failed to load catalog.');
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Reset pagination whenever filters or tab change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters, activeTab]);

  const facets = useMemo(() => extractCatalogFacets(titles), [titles]);
  const filteredTitles = useMemo(
    () => filterAndSortTitles(titles, filters, activeTab, library),
    [titles, filters, activeTab, library]
  );
  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);

  const visibleTitles = filteredTitles.slice(0, visibleCount);
  const watchlistSet = useMemo(() => new Set(library.watchlist), [library.watchlist]);
  const favoritesSet = useMemo(() => new Set(library.favorites), [library.favorites]);
  const watchedSet = useMemo(() => new Set(library.watched), [library.watched]);

  const handleToggleList = async (listName, item) => {
    if (!user) return;
    const key = titleKey(item);
    const present =
      listName === 'watchlist'
        ? watchlistSet.has(key)
        : listName === 'favorites'
        ? favoritesSet.has(key)
        : watchedSet.has(key);
    try {
      await toggleUserList(user, listName, key, present);
    } catch (err) {
      setSyncError(err?.message || 'Failed to update cloud library.');
    }
  };

  const handleSavePreset = async (name, nextFilters) => {
    if (!user) return;
    await savePreset(user, library.presets, name, nextFilters);
  };

  const handleDeletePreset = async (presetId) => {
    if (!user) return;
    await deletePreset(user, library.presets, presetId);
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const tabHeading = {
    discover: 'Discover Releases',
    watchlist: 'Your Watchlist',
    favorites: 'Your Favorites',
    watched: 'Watched History',
  }[activeTab];

  // Show loading spinner while Firebase Auth initializes
  if (user === undefined) {
    return (
      <>
        {showSplash && <WelcomeSplash onDone={handleSplashDone} isReplay={isReplaySplash} />}
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.6rem',
            color: 'var(--text-secondary)',
          }}
        >
          <Loader2 size={20} />
          <span>Loading Flimora…</span>
        </div>
      </>
    );
  }

  // Gate the app behind Obsidian-themed Firebase Authentication (no fake logins)
  if (!user) {
    return (
      <>
        {showSplash && <WelcomeSplash onDone={handleSplashDone} isReplay={isReplaySplash} />}
        <AuthScreen />
      </>
    );
  }

  return (
    <div className="app-shell">
      {showSplash && <WelcomeSplash onDone={handleSplashDone} isReplay={isReplaySplash} />}

      <Header
        query={filters.query}
        onQueryChange={(q) => setFilters((p) => ({ ...p, query: q }))}
        activeFilterCount={activeFilterCount}
        onOpenFilters={() => setFilterOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        user={user}
      />

      <main className="main-content">
        {!user.emailVerified && (
          <div className="verify-banner" role="status">
            <span>
              Please verify <strong>{user.email}</strong> to secure your account.
            </span>
            {verifySent ? (
              <span style={{ color: 'var(--emerald)' }}>Verification email sent</span>
            ) : (
              <button
                type="button"
                className="text-link"
                onClick={() =>
                  resendVerification(user)
                    .then(() => setVerifySent(true))
                    .catch(() => {})
                }
              >
                Resend link
              </button>
            )}
          </div>
        )}

        <PlatformStrip
          platforms={facets.platforms}
          selected={filters.platform}
          onSelect={(platform) => setFilters((p) => ({ ...p, platform }))}
        />

        <ActiveChips
          filters={filters}
          onChange={setFilters}
          onReset={handleResetFilters}
        />

        <div className="feed-meta">
          <h2>{tabHeading}</h2>
          <span className="feed-count">
            {catalogLoading
              ? 'Loading catalog…'
              : `${filteredTitles.length.toLocaleString()} ${
                  filteredTitles.length === 1 ? 'title' : 'titles'
                }`}
          </span>
        </div>

        {catalogError && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={16} />
            <span>{catalogError}</span>
          </div>
        )}

        {syncError && (
          <div className="alert alert-warn" role="status">
            <AlertCircle size={16} />
            <span>Cloud sync notice: {syncError}</span>
          </div>
        )}

        {!catalogLoading && filteredTitles.length === 0 ? (
          <div className="empty-state">
            <SlidersHorizontal size={28} color="var(--violet-bright)" />
            <h3>No matching titles</h3>
            <p>
              {activeTab === 'discover'
                ? 'Try widening your year range, clearing a genre chip, or switching platforms.'
                : `You have no titles in ${tabHeading.toLowerCase()} matching the current filters yet.`}
            </p>
            <button type="button" className="btn-ghost" onClick={handleResetFilters}>
              Reset Filters
            </button>
          </div>
        ) : (
          <section className="catalog-grid" aria-label={tabHeading}>
            {visibleTitles.map((item) => {
              const key = titleKey(item);
              return (
                <TitleCard
                  key={key}
                  item={item}
                  inWatchlist={watchlistSet.has(key)}
                  inFavorites={favoritesSet.has(key)}
                  inWatched={watchedSet.has(key)}
                  onOpen={setSelectedTitle}
                  onToggleList={handleToggleList}
                />
              );
            })}
          </section>
        )}

        {visibleCount < filteredTitles.length && (
          <div className="load-more-wrap">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            >
              Load More ({filteredTitles.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </main>

      <nav className="bottom-nav" aria-label="Primary navigation">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`nav-item${active ? ' active' : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              <Icon size={18} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      <FilterStudio
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        allTitles={titles}
        facets={facets}
        appliedFilters={filters}
        onApply={setFilters}
        onSavePreset={handleSavePreset}
        libraryTab={activeTab}
        library={library}
      />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={user}
        onSignOut={() => signOutUser().catch(() => {})}
        onReplayWelcome={handleReplayWelcome}
        presets={library.presets}
        onApplyPreset={(f) => setFilters({ ...DEFAULT_FILTERS, ...f })}
        onDeletePreset={handleDeletePreset}
        catalogMeta={catalogMeta}
        syncError={syncError}
      />

      <TitleModal
        item={selectedTitle}
        inWatchlist={selectedTitle ? watchlistSet.has(titleKey(selectedTitle)) : false}
        inFavorites={selectedTitle ? favoritesSet.has(titleKey(selectedTitle)) : false}
        inWatched={selectedTitle ? watchedSet.has(titleKey(selectedTitle)) : false}
        onToggleList={handleToggleList}
        onClose={() => setSelectedTitle(null)}
      />
    </div>
  );
}

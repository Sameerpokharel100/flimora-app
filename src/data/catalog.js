export const MIN_YEAR = 2020;
export const MAX_YEAR = 2027;

export const PLATFORM_STRIP_ORDER = [
  'All',
  'Theaters',
  'Netflix',
  'Amazon Prime Video',
  'Hotstar',
  'Apple TV+',
  'SonyLIV',
  'ZEE5',
  'JioCinema',
];

export const YEAR_QUICK_CHIPS = [
  { id: 'all', label: 'All Years', min: 2020, max: 2027 },
  { id: '2027', label: '2027 Upcoming', min: 2027, max: 2027 },
  { id: '2026', label: '2026 New', min: 2026, max: 2026 },
  { id: '2025', label: '2025', min: 2025, max: 2025 },
  { id: '2024', label: '2024', min: 2024, max: 2024 },
  { id: '2023', label: '2023', min: 2023, max: 2023 },
  { id: '2022', label: '2022', min: 2022, max: 2022 },
  { id: '2021', label: '2021', min: 2021, max: 2021 },
  { id: '2020', label: '2020', min: 2020, max: 2020 },
  { id: '2020-2022', label: '2020–2022', min: 2020, max: 2022 },
  { id: '2023-2025', label: '2023–2025', min: 2023, max: 2025 },
  { id: '2025-2027', label: '2025–2027', min: 2025, max: 2027 },
];

export const RELEASE_STATUSES = [
  'In Theaters',
  'Streaming',
  'Already Released',
  'Upcoming',
];

export const MEDIA_TYPES = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'TV' },
];

export const SORT_OPTIONS = [
  { id: 'popularity_desc', label: 'Most Popular' },
  { id: 'release_desc', label: 'Newest Release' },
  { id: 'release_asc', label: 'Oldest Release' },
  { id: 'rating_desc', label: 'Highest Rated' },
  { id: 'title_asc', label: 'Title A–Z' },
];

export const LANGUAGE_LABELS = {
  en: 'English',
  hi: 'Hindi',
  ko: 'Korean',
  ja: 'Japanese',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  zh: 'Chinese',
  cn: 'Cantonese',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  ne: 'Nepali',
  bn: 'Bengali',
  mr: 'Marathi',
  pa: 'Punjabi',
  tr: 'Turkish',
  ru: 'Russian',
  th: 'Thai',
  tl: 'Tagalog',
  id: 'Indonesian',
  ar: 'Arabic',
  pl: 'Polish',
  sv: 'Swedish',
  da: 'Danish',
  no: 'Norwegian',
  nl: 'Dutch',
  fa: 'Persian',
};

export function languageLabel(code) {
  if (!code) return 'Unknown';
  return LANGUAGE_LABELS[code] || code.toUpperCase();
}

export const DEFAULT_FILTERS = {
  query: '',
  yearMin: MIN_YEAR,
  yearMax: MAX_YEAR,
  platform: 'All',
  mediaType: 'all',
  genres: [],
  languages: [],
  statuses: [],
  minRating: 0,
  sort: 'popularity_desc',
};

export async function loadCatalog() {
  const res = await fetch('/data/releases.json', { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Unable to load catalog data (HTTP ${res.status}).`);
  }
  const payload = await res.json();
  const titles = Array.isArray(payload?.titles) ? payload.titles : [];
  return {
    generatedAt: payload?.generated_at || '',
    source: payload?.source || 'TMDB API v3',
    titles,
  };
}

export function extractCatalogFacets(titles) {
  const platformLogoMap = {};
  const platformCounts = {};
  const genreCounts = {};
  const languageCounts = {};
  const statusCounts = {};

  for (const item of titles) {
    (item.platforms || []).forEach((name, idx) => {
      platformCounts[name] = (platformCounts[name] || 0) + 1;
      const logo = item.platform_logos?.[idx] || '';
      if (logo && !platformLogoMap[name]) {
        platformLogoMap[name] = logo;
      }
    });
    (item.genres || []).forEach((g) => {
      genreCounts[g] = (genreCounts[g] || 0) + 1;
    });
    if (item.original_language) {
      languageCounts[item.original_language] = (languageCounts[item.original_language] || 0) + 1;
    }
    if (item.release_status) {
      statusCounts[item.release_status] = (statusCounts[item.release_status] || 0) + 1;
    }
  }

  const genres = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));

  const languages = Object.entries(languageCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([code, count]) => ({ code, label: languageLabel(code), count }));

  const platforms = PLATFORM_STRIP_ORDER.map((name) => ({
    name,
    count: name === 'All' ? titles.length : platformCounts[name] || 0,
    logoUrl: platformLogoMap[name] || '',
  }));

  return { platforms, platformLogoMap, genres, languages, statusCounts };
}

export function filterAndSortTitles(titles, filters, libraryTab = 'discover', library = null) {
  const q = (filters.query || '').trim().toLowerCase();
  const watchlistSet = new Set(library?.watchlist || []);
  const favoritesSet = new Set(library?.favorites || []);
  const watchedSet = new Set(library?.watched || []);

  const filtered = titles.filter((item) => {
    const key = `${item.media_type}:${item.tmdb_id}`;
    if (libraryTab === 'watchlist' && !watchlistSet.has(key)) return false;
    if (libraryTab === 'favorites' && !favoritesSet.has(key)) return false;
    if (libraryTab === 'watched' && !watchedSet.has(key)) return false;

    if (item.year < filters.yearMin || item.year > filters.yearMax) return false;
    if (filters.mediaType !== 'all' && item.media_type !== filters.mediaType) return false;

    if (filters.platform && filters.platform !== 'All') {
      const hasPlatform = (item.platforms || []).includes(filters.platform);
      // Treat JioCinema gracefully note: TMDB reports merged JioHotstar titles as Hotstar.
      if (!hasPlatform) return false;
    }

    if (filters.genres.length > 0) {
      const hasAnyGenre = filters.genres.some((g) => (item.genres || []).includes(g));
      if (!hasAnyGenre) return false;
    }

    if (filters.languages.length > 0 && !filters.languages.includes(item.original_language)) {
      return false;
    }

    if (filters.statuses.length > 0 && !filters.statuses.includes(item.release_status)) {
      return false;
    }

    if (filters.minRating > 0 && (item.vote_average || 0) < filters.minRating) {
      return false;
    }

    if (q) {
      const hay = `${item.title} ${item.overview} ${(item.genres || []).join(' ')} ${(item.platforms || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  switch (filters.sort) {
    case 'release_desc':
      sorted.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
      break;
    case 'release_asc':
      sorted.sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''));
      break;
    case 'rating_desc':
      sorted.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0) || (b.vote_count || 0) - (a.vote_count || 0));
      break;
    case 'title_asc':
      sorted.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
      break;
    case 'popularity_desc':
    default:
      sorted.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
      break;
  }
  return sorted;
}

export function countActiveFilters(filters) {
  let count = 0;
  if (filters.yearMin > MIN_YEAR || filters.yearMax < MAX_YEAR) count += 1;
  if (filters.platform !== 'All') count += 1;
  if (filters.mediaType !== 'all') count += 1;
  count += filters.genres.length;
  count += filters.languages.length;
  count += filters.statuses.length;
  if (filters.minRating > 0) count += 1;
  if (filters.sort !== 'popularity_desc') count += 1;
  return count;
}

export function formatDateShort(dateStr) {
  if (!dateStr) return 'TBA';
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function formatRuntime(mins, mediaType) {
  if (!mins || mins <= 0) return mediaType === 'tv' ? 'Series' : '';
  if (mediaType === 'tv') return `${mins}m / ep`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

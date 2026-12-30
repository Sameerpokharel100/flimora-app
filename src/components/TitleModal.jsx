import React, { useEffect } from 'react';
import {
  X,
  Star,
  Bookmark,
  Heart,
  Check,
  ExternalLink,
  Play,
  Clapperboard,
} from 'lucide-react';
import { formatDateShort, formatRuntime, languageLabel } from '../data/catalog';

export default function TitleModal({
  item,
  inWatchlist,
  inFavorites,
  inWatched,
  onToggleList,
  onClose,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!item) return null;

  const runtimeText = formatRuntime(item.runtime, item.media_type);
  const tmdbUrl = `https://www.themoviedb.org/${item.media_type}/${item.tmdb_id}`;
  const imdbUrl = item.imdb_id ? `https://www.imdb.com/title/${item.imdb_id}/` : '';

  return (
    <div
      className="sheet-backdrop align-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div className="sheet-panel">
        <div className="detail-hero">
          {(item.backdrop_url || item.poster_url) && (
            <img src={item.backdrop_url || item.poster_url} alt="" />
          )}
          <div className="detail-hero-grad" />
          <button
            type="button"
            className="detail-close"
            onClick={onClose}
            aria-label="Close details"
          >
            <X size={18} />
          </button>
          <div className="detail-hero-title">
            <h2>{item.title}</h2>
            <div className="detail-badges">
              <span>{item.media_type === 'movie' ? 'Movie' : 'TV Series'}</span>
              <span>•</span>
              <span>{formatDateShort(item.release_date)}</span>
              {runtimeText && (
                <>
                  <span>•</span>
                  <span>{runtimeText}</span>
                </>
              )}
              <span>•</span>
              <span>{languageLabel(item.original_language)}</span>
              {item.vote_average > 0 && (
                <>
                  <span>•</span>
                  <span style={{ color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    <Star size={12} fill="#FDE68A" /> {item.vote_average.toFixed(1)}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="sheet-scroll">
          <div className="detail-actions">
            <button
              type="button"
              className={`card-action-btn${inWatchlist ? ' active-watchlist' : ''}`}
              style={{ height: 40, gap: 6, fontSize: '0.82rem', fontWeight: 600 }}
              onClick={() => onToggleList('watchlist', item)}
            >
              <Bookmark size={15} fill={inWatchlist ? 'currentColor' : 'none'} />
              <span>Watchlist</span>
            </button>
            <button
              type="button"
              className={`card-action-btn${inFavorites ? ' active-favorite' : ''}`}
              style={{ height: 40, gap: 6, fontSize: '0.82rem', fontWeight: 600 }}
              onClick={() => onToggleList('favorites', item)}
            >
              <Heart size={15} fill={inFavorites ? 'currentColor' : 'none'} />
              <span>Favorite</span>
            </button>
            <button
              type="button"
              className={`card-action-btn${inWatched ? ' active-watched' : ''}`}
              style={{ height: 40, gap: 6, fontSize: '0.82rem', fontWeight: 600 }}
              onClick={() => onToggleList('watched', item)}
            >
              <Check size={15} />
              <span>Watched</span>
            </button>
          </div>

          {item.overview && (
            <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
              {item.overview}
            </p>
          )}

          {item.genres?.length > 0 && (
            <div className="chip-wrap">
              {item.genres.map((g) => (
                <span key={g} className="active-chip">
                  {g}
                </span>
              ))}
            </div>
          )}

          {(item.imdb_rating || item.rotten_tomatoes || item.metacritic) && (
            <div className="chip-wrap" aria-label="External ratings">
              {item.imdb_rating && <span className="active-chip">IMDb {item.imdb_rating}</span>}
              {item.rotten_tomatoes && <span className="active-chip">RT {item.rotten_tomatoes}</span>}
              {item.metacritic && <span className="active-chip">Metacritic {item.metacritic}</span>}
            </div>
          )}

          {(item.tv_schedule || item.next_episode_air_date) && (
            <div className="settings-card" style={{ padding: '0.75rem 0.9rem' }}>
              <h4 style={{ fontSize: '0.84rem' }}>TV Schedule &amp; Next Episode</h4>
              {item.tv_schedule && <p style={{ fontSize: '0.8rem' }}>{item.tv_schedule}</p>}
              {item.next_episode_air_date && (
                <p style={{ fontSize: '0.8rem', color: 'var(--violet-bright)' }}>
                  Next episode: {formatDateShort(item.next_episode_air_date)}
                  {item.next_episode_name ? ` — “${item.next_episode_name}”` : ''}
                </p>
              )}
            </div>
          )}

          <div>
            <div className="section-label">
              <span>Where to Watch</span>
              <span className="section-value">{item.release_status}</span>
            </div>
            {item.platforms?.length > 0 ? (
              <div className="provider-grid">
                {item.platforms.map((name, idx) => {
                  const logo = item.platform_logos?.[idx];
                  return (
                    <div key={name} className="provider-chip">
                      {logo ? (
                        <img src={logo} alt="" loading="lazy" />
                      ) : (
                        <Clapperboard size={16} />
                      )}
                      <span>{name}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                No regional streaming provider listed on TMDB yet.
              </p>
            )}
            {Array.isArray(item.streaming_links) && item.streaming_links.length > 0 && (
              <div className="chip-wrap" style={{ marginTop: '0.65rem' }}>
                {item.streaming_links.map((s) => (
                  <a
                    key={`${s.service}-${s.link}`}
                    href={s.link}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-ghost"
                    style={{ textDecoration: 'none', padding: '0.4rem 0.72rem', fontSize: '0.78rem' }}
                  >
                    <span>{s.service}</span>
                    <ExternalLink size={12} />
                  </a>
                ))}
              </div>
            )}
          </div>

          {item.trailer_youtube_key && (
            <div>
              <div className="section-label">
                <span>Trailer</span>
                <a
                  href={`https://www.youtube.com/watch?v=${item.trailer_youtube_key}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-link"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textTransform: 'none', letterSpacing: 0 }}
                >
                  <Play size={12} /> Watch on YouTube
                </a>
              </div>
              <iframe
                className="trailer-frame"
                src={`https://www.youtube-nocookie.com/embed/${item.trailer_youtube_key}`}
                title={`${item.title} trailer`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <a
              href={tmdbUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost"
              style={{ textDecoration: 'none' }}
            >
              <span>View on TMDB</span>
              <ExternalLink size={14} />
            </a>
            {imdbUrl && (
              <a
                href={imdbUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost"
                style={{ textDecoration: 'none' }}
              >
                <span>View on IMDb</span>
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

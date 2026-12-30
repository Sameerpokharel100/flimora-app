import React from 'react';
import { Bookmark, Heart, Check, Star, Film } from 'lucide-react';
import { formatDateShort } from '../data/catalog';

function statusClass(status) {
  switch (status) {
    case 'Upcoming':
      return 'status-upcoming';
    case 'In Theaters':
      return 'status-theaters';
    case 'Streaming':
      return 'status-streaming';
    default:
      return 'status-released';
  }
}

export default function TitleCard({
  item,
  inWatchlist,
  inFavorites,
  inWatched,
  onOpen,
  onToggleList,
}) {
  const logos = (item.platform_logos || []).filter(Boolean).slice(0, 3);

  return (
    <article className="title-card">
      <div className="poster-wrap" onClick={() => onOpen(item)}>
        {item.poster_url ? (
          <img
            src={item.poster_url}
            alt={item.title}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="poster-fallback">
            <Film size={28} />
            <span>{item.title}</span>
          </div>
        )}
        <div className="poster-gradient" />

        {item.vote_average > 0 && (
          <span className="rating-pill" title="TMDB Rating">
            <Star size={11} fill="#FDE68A" color="#FDE68A" />
            {item.vote_average.toFixed(1)}
          </span>
        )}

        {item.release_status && (
          <span className={`status-pill ${statusClass(item.release_status)}`}>
            {item.release_status === 'Already Released' ? 'Released' : item.release_status}
          </span>
        )}

        {logos.length > 0 && (
          <div className="poster-logos" aria-hidden="true">
            {logos.map((src, i) => (
              <img key={src + i} src={src} alt="" loading="lazy" />
            ))}
          </div>
        )}
      </div>

      <div className="card-body">
        <h3 className="card-title" onClick={() => onOpen(item)}>
          {item.title}
        </h3>
        <div className="card-meta">
          <span>{item.media_type === 'movie' ? 'Movie' : 'TV'}</span>
          <span>•</span>
          <span>{formatDateShort(item.release_date)}</span>
        </div>

        <div className="card-actions">
          <button
            type="button"
            className={`card-action-btn${inWatchlist ? ' active-watchlist' : ''}`}
            onClick={() => onToggleList('watchlist', item)}
            aria-label={inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
            title="Watchlist"
          >
            <Bookmark size={14} fill={inWatchlist ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            className={`card-action-btn${inFavorites ? ' active-favorite' : ''}`}
            onClick={() => onToggleList('favorites', item)}
            aria-label={inFavorites ? 'Remove from favorites' : 'Add to favorites'}
            title="Favorite"
          >
            <Heart size={14} fill={inFavorites ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            className={`card-action-btn${inWatched ? ' active-watched' : ''}`}
            onClick={() => onToggleList('watched', item)}
            aria-label={inWatched ? 'Mark unwatched' : 'Mark watched'}
            title="Watched"
          >
            <Check size={14} />
          </button>
        </div>
      </div>
    </article>
  );
}

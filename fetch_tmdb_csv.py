#!/usr/bin/env python3
"""Fetch real Movie & TV catalog data (2020-2027) from official APIs:
  1. TMDB API v3 (primary catalog, posters, backdrops, trailers, watch providers)
  2. TVmaze API (public TV show schedules & next episode air dates — no key needed)
  3. OMDb API (optional IMDb rating, Rotten Tomatoes, Metacritic via imdb_id)
  4. Streaming Availability API by Movie of the Night (optional RapidAPI streaming links)

Produces:
  - public/data/tmdb_catalog.csv  (primary downloadable CSV)
  - public/data/releases.json     (matching JSON generated directly from the CSV)

Credentials are read strictly from environment variables (or a local .env file):
  - TMDB_READ_TOKEN (preferred; sent as Authorization: Bearer <token>)
  - TMDB_API_KEY    (fallback; sent as ?api_key=<key>)
  - OMDB_API_KEY    (optional; IMDb / RT / Metacritic ratings)
  - RAPIDAPI_KEY    (optional; Streaming Availability deep links)

Uses Python standard library only so it runs anywhere with Python 3.9+.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import csv
import datetime as dt
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p"
TVMAZE_BASE_URL = "https://api.tvmaze.com"
OMDB_BASE_URL = "https://www.omdbapi.com/"
STREAMING_AVAIL_BASE = "https://streaming-availability.p.rapidapi.com"
STREAMING_AVAIL_HOST = "streaming-availability.p.rapidapi.com"

POSTER_SIZE = "w500"
BACKDROP_SIZE = "w1280"
LOGO_SIZE = "w92"

# Separate language passes ensure regional titles are never crowded out by global popularity.
REGIONAL_LANGUAGE_PASSES = [
    ("en", "English"),
    ("hi", "Hindi"),
    ("ta", "Tamil"),
    ("te", "Telugu"),
    ("ml", "Malayalam"),
    ("kn", "Kannada"),
    ("ne", "Nepali"),
    ("ko", "Korean"),
    ("ja", "Japanese"),
]

CSV_COLUMNS = [
    "tmdb_id",
    "imdb_id",
    "media_type",
    "title",
    "original_language",
    "release_date",
    "year",
    "runtime",
    "genres",
    "vote_average",
    "vote_count",
    "popularity",
    "release_status",
    "platforms",
    "platform_logos",
    "poster_url",
    "backdrop_url",
    "trailer_youtube_key",
    "overview",
    "imdb_rating",
    "rotten_tomatoes",
    "metacritic",
    "next_episode_air_date",
    "next_episode_name",
    "tv_schedule",
    "streaming_links",
]

# Normalize regional TMDB provider names so the Flimora Platform Strip matches cleanly
# while still preserving TMDB's official logo_path URLs.
PROVIDER_ALIASES = {
    "netflix": "Netflix",
    "netflix standard with ads": "Netflix",
    "netflix basic with ads": "Netflix",
    "amazon prime video": "Amazon Prime Video",
    "amazon prime video with ads": "Amazon Prime Video",
    "prime video": "Amazon Prime Video",
    "disney plus hotstar": "Hotstar",
    "jiohotstar": "Hotstar",
    "hotstar": "Hotstar",
    "disney+": "Disney+",
    "disney plus": "Disney+",
    "apple tv+": "Apple TV+",
    "apple tv plus": "Apple TV+",
    "apple tv": "Apple TV+",
    "sonyliv": "SonyLIV",
    "sony liv": "SonyLIV",
    "zee5": "ZEE5",
    "jiocinema": "JioCinema",
    "jio cinema": "JioCinema",
    "max": "Max",
    "hbo max": "Max",
    "hulu": "Hulu",
    "paramount+": "Paramount+",
    "paramount plus": "Paramount+",
    "crunchyroll": "Crunchyroll",
    "peacock": "Peacock",
    "peacock premium": "Peacock",
    "peacock premium plus": "Peacock",
    "mubi": "MUBI",
    "hoichoi": "Hoichoi",
    "lionsgate play": "Lionsgate Play",
    "discovery+": "discovery+",
    "mx player": "MX Player",
    "amazon mx player": "MX Player",
}

PRIORITY_PLATFORMS = [
    "Theaters",
    "Netflix",
    "Amazon Prime Video",
    "Hotstar",
    "Apple TV+",
    "SonyLIV",
    "ZEE5",
    "JioCinema",
]

_TMDB_LOCK = threading.Lock()
_TMDB_LAST_TS = 0.0
_TMDB_MIN_INTERVAL = 0.035  # ~28 req/sec soft cap with 429 retry/backoff

_TVMAZE_LOCK = threading.Lock()
_TVMAZE_LAST_TS = 0.0
_TVMAZE_MIN_INTERVAL = 0.52  # TVmaze allows ~20 req / 10 sec


def load_dotenv_file(dotenv_path: Path) -> None:
    """Minimal .env loader (does not override existing environment variables)."""
    if not dotenv_path.is_file():
        return
    for raw_line in dotenv_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[7:].strip()
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        if key and key not in os.environ:
            os.environ[key] = value


def get_credentials() -> Dict[str, Optional[str]]:
    script_dir = Path(__file__).resolve().parent
    load_dotenv_file(Path.cwd() / ".env")
    load_dotenv_file(script_dir / ".env")
    return {
        "tmdb_read_token": (os.environ.get("TMDB_READ_TOKEN") or "").strip() or None,
        "tmdb_api_key": (os.environ.get("TMDB_API_KEY") or "").strip() or None,
        "omdb_api_key": (os.environ.get("OMDB_API_KEY") or "").strip() or None,
        "rapidapi_key": (os.environ.get("RAPIDAPI_KEY") or "").strip() or None,
    }


def _throttle_tmdb() -> None:
    global _TMDB_LAST_TS
    with _TMDB_LOCK:
        now = time.monotonic()
        elapsed = now - _TMDB_LAST_TS
        if elapsed < _TMDB_MIN_INTERVAL:
            time.sleep(_TMDB_MIN_INTERVAL - elapsed)
        _TMDB_LAST_TS = time.monotonic()


def _throttle_tvmaze() -> None:
    global _TVMAZE_LAST_TS
    with _TVMAZE_LOCK:
        now = time.monotonic()
        elapsed = now - _TVMAZE_LAST_TS
        if elapsed < _TVMAZE_MIN_INTERVAL:
            time.sleep(_TVMAZE_MIN_INTERVAL - elapsed)
        _TVMAZE_LAST_TS = time.monotonic()


def _http_get_json(
    url: str,
    headers: Optional[Dict[str, str]] = None,
    retries: int = 4,
    timeout: int = 20,
    throttle_fn=None,
    label: str = "API",
) -> Tuple[int, Dict[str, Any]]:
    req_headers = {"Accept": "application/json", "User-Agent": "FlimoraCatalogFetcher/2.0"}
    if headers:
        req_headers.update(headers)

    last_err: Optional[Exception] = None
    for attempt in range(retries):
        if throttle_fn:
            throttle_fn()
        req = urllib.request.Request(url, headers=req_headers, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return resp.status, data if isinstance(data, dict) else {"data": data}
        except urllib.error.HTTPError as err:
            last_err = err
            if err.code in (401, 403):
                return err.code, {}
            if err.code == 404:
                return 404, {}
            if err.code == 429:
                retry_after = err.headers.get("Retry-After")
                wait = (
                    float(retry_after)
                    if retry_after and retry_after.replace(".", "", 1).isdigit()
                    else min(2.0 * (2 ** attempt), 30.0)
                )
                time.sleep(wait)
                continue
            if 500 <= err.code < 600:
                time.sleep(min(1.5 * (attempt + 1), 10.0))
                continue
            return err.code, {}
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as err:
            last_err = err
            time.sleep(min(1.2 * (attempt + 1), 10.0))

    raise RuntimeError(f"{label} request failed after {retries} attempts: {last_err}")


def tmdb_get(
    path: str,
    params: Optional[Dict[str, Any]],
    read_token: Optional[str],
    api_key: Optional[str],
    retries: int = 5,
) -> Dict[str, Any]:
    query = dict(params or {})
    headers: Dict[str, str] = {}
    if read_token:
        headers["Authorization"] = f"Bearer {read_token}"
    elif api_key:
        query["api_key"] = api_key
    else:
        raise RuntimeError("Missing TMDB credentials.")

    url = f"{TMDB_BASE_URL}{path}"
    if query:
        url = f"{url}?{urllib.parse.urlencode(query)}"

    status, payload = _http_get_json(
        url, headers=headers, retries=retries, timeout=20, throttle_fn=_throttle_tmdb, label="TMDB"
    )
    if status == 401:
        raise RuntimeError(
            "TMDB returned HTTP 401 Unauthorized. Check your TMDB_READ_TOKEN or TMDB_API_KEY."
        )
    if status >= 400 and status != 404:
        return {}
    return payload


def clean_text(value: Any) -> str:
    if not value:
        return ""
    return " ".join(str(value).replace("\r", " ").replace("\n", " ").split())


def normalize_provider_name(raw_name: str) -> str:
    key = raw_name.strip().lower()
    return PROVIDER_ALIASES.get(key, raw_name.strip())


def pick_youtube_trailer(videos_payload: Dict[str, Any]) -> str:
    results = videos_payload.get("results") or []
    yt = [v for v in results if isinstance(v, dict) and v.get("site") == "YouTube" and v.get("key")]
    if not yt:
        return ""

    def score(v: Dict[str, Any]) -> Tuple[int, int, int]:
        vtype = (v.get("type") or "").lower()
        type_score = 3 if vtype == "trailer" else (2 if vtype == "teaser" else (1 if vtype == "clip" else 0))
        official_score = 1 if v.get("official") else 0
        lang_score = 1 if (v.get("iso_639_1") or "").lower() == "en" else 0
        return (type_score, official_score, lang_score)

    best = max(yt, key=score)
    return str(best.get("key") or "")


def extract_providers(
    wp_payload: Dict[str, Any],
    regions: List[str],
    is_theatrical: bool,
) -> Tuple[List[str], List[str]]:
    region_results = wp_payload.get("results") or {}
    found: Dict[str, str] = {}

    if is_theatrical:
        found["Theaters"] = ""

    for region in regions:
        rdata = region_results.get(region) or {}
        for bucket in ("flatrate", "free", "ads"):
            for prov in rdata.get(bucket) or []:
                raw_name = (prov.get("provider_name") or "").strip()
                if not raw_name:
                    continue
                norm_name = normalize_provider_name(raw_name)
                logo_path = (prov.get("logo_path") or "").strip()
                logo_url = f"{TMDB_IMAGE_BASE}/{LOGO_SIZE}{logo_path}" if logo_path else ""
                if norm_name not in found or (not found[norm_name] and logo_url):
                    found[norm_name] = logo_url

    def sort_key(name: str) -> Tuple[int, str]:
        try:
            return (PRIORITY_PLATFORMS.index(name), name.lower())
        except ValueError:
            return (len(PRIORITY_PLATFORMS), name.lower())

    names = sorted(found.keys(), key=sort_key)
    logos = [found[n] for n in names]
    return names, logos


def parse_date(date_str: str) -> Optional[dt.date]:
    if not date_str:
        return None
    try:
        return dt.date.fromisoformat(date_str[:10])
    except ValueError:
        return None


def determine_status(
    media_type: str,
    release_date_str: str,
    tmdb_status: str,
    has_streaming: bool,
    today: dt.date,
) -> Tuple[str, bool]:
    rdate = parse_date(release_date_str)
    status_lower = (tmdb_status or "").strip().lower()

    if rdate is not None and rdate > today:
        return "Upcoming", False

    if status_lower in {"planned", "in production", "post production", "rumored"}:
        return "Upcoming", False

    if media_type == "movie" and rdate is not None:
        days_since = (today - rdate).days
        if 0 <= days_since <= 60:
            return ("In Theaters", True) if not has_streaming else ("Streaming", True)

    if has_streaming:
        return "Streaming", False

    return "Already Released", False


def _discover_paginated(
    media_type: str,
    base_params: Dict[str, Any],
    max_pages: int,
    read_token: Optional[str],
    api_key: Optional[str],
    add_fn,
) -> int:
    endpoint = "/discover/movie" if media_type == "movie" else "/discover/tv"
    added_total = 0
    for page in range(1, max_pages + 1):
        params = dict(base_params)
        params["page"] = page
        payload = tmdb_get(endpoint, params, read_token, api_key)
        if not payload:
            break
        added_total += add_fn(media_type, payload)
        total_pages = int(payload.get("total_pages") or 0)
        # TMDB discover endpoints cap at page 500
        if page >= min(total_pages, 500):
            break
    return added_total


def discover_ids(
    read_token: Optional[str],
    api_key: Optional[str],
    start_year: int,
    end_year: int,
    pages_per_year: int,
    lang_pages: int,
    ne_pages: int,
    upcoming_pages: int,
    today: dt.date,
) -> List[Tuple[str, int]]:
    seen = set()
    ordered: List[Tuple[str, int]] = []

    def add_results(media_type: str, payload: Dict[str, Any]) -> int:
        added = 0
        for item in payload.get("results") or []:
            tmdb_id = item.get("id")
            if not isinstance(tmdb_id, int):
                continue
            key = (media_type, tmdb_id)
            if key in seen:
                continue
            seen.add(key)
            ordered.append(key)
            added += 1
        return added

    for year in range(start_year, end_year + 1):
        print(f"Discovering {year} global movies & TV (up to {pages_per_year} pages)...", flush=True)
        _discover_paginated(
            "movie",
            {
                "primary_release_year": year,
                "sort_by": "popularity.desc",
                "include_adult": "false",
                "include_video": "false",
            },
            pages_per_year,
            read_token,
            api_key,
            add_results,
        )
        _discover_paginated(
            "tv",
            {
                "first_air_date_year": year,
                "sort_by": "popularity.desc",
                "include_adult": "false",
            },
            pages_per_year,
            read_token,
            api_key,
            add_results,
        )

        # Dedicated language passes prevent regional cinema from being drowned out.
        for lang_code, lang_name in REGIONAL_LANGUAGE_PASSES:
            depth = ne_pages if lang_code == "ne" else lang_pages
            if depth <= 0:
                continue
            added_m = _discover_paginated(
                "movie",
                {
                    "primary_release_year": year,
                    "with_original_language": lang_code,
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "include_video": "false",
                },
                depth,
                read_token,
                api_key,
                add_results,
            )
            added_t = _discover_paginated(
                "tv",
                {
                    "first_air_date_year": year,
                    "with_original_language": lang_code,
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                },
                depth,
                read_token,
                api_key,
                add_results,
            )
            if added_m or added_t:
                print(f"  + {lang_name} ({lang_code}): {added_m} movies, {added_t} TV", flush=True)

    # Extra upcoming pass covering today through end_year-12-31
    if upcoming_pages > 0 and end_year >= today.year:
        end_date = f"{end_year}-12-31"
        today_str = today.isoformat()
        print(f"Discovering upcoming releases ({today_str} to {end_date})...", flush=True)
        _discover_paginated(
            "movie",
            {
                "primary_release_date.gte": today_str,
                "primary_release_date.lte": end_date,
                "sort_by": "popularity.desc",
                "include_adult": "false",
                "include_video": "false",
            },
            upcoming_pages,
            read_token,
            api_key,
            add_results,
        )
        _discover_paginated(
            "tv",
            {
                "first_air_date.gte": today_str,
                "first_air_date.lte": end_date,
                "sort_by": "popularity.desc",
                "include_adult": "false",
            },
            upcoming_pages,
            read_token,
            api_key,
            add_results,
        )

    return ordered


def load_existing_enrichment_cache(csv_path: Path) -> Dict[Tuple[str, int], Dict[str, str]]:
    """Reuse previously enriched optional API fields so free-tier quotas aren't wasted."""
    cache: Dict[Tuple[str, int], Dict[str, str]] = {}
    if not csv_path.is_file():
        return cache
    fields = (
        "imdb_rating",
        "rotten_tomatoes",
        "metacritic",
        "next_episode_air_date",
        "next_episode_name",
        "tv_schedule",
        "streaming_links",
    )
    try:
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                mt = (row.get("media_type") or "").strip()
                tid = row.get("tmdb_id")
                if not mt or not tid or not tid.isdigit():
                    continue
                entry = {k: (row.get(k) or "").strip() for k in fields}
                if any(entry.values()):
                    cache[(mt, int(tid))] = entry
    except Exception:
        return {}
    return cache


def fetch_title_row(
    item: Tuple[str, int],
    read_token: Optional[str],
    api_key: Optional[str],
    regions: List[str],
    start_year: int,
    end_year: int,
    today: dt.date,
    cached_extra: Optional[Dict[str, str]] = None,
) -> Optional[Dict[str, Any]]:
    media_type, tmdb_id = item
    endpoint = f"/movie/{tmdb_id}" if media_type == "movie" else f"/tv/{tmdb_id}"
    detail = tmdb_get(
        endpoint,
        {"append_to_response": "watch/providers,videos,external_ids"},
        read_token,
        api_key,
    )
    if not detail:
        return None

    title = clean_text(detail.get("title") if media_type == "movie" else detail.get("name"))
    if not title:
        return None

    release_date = str(
        (detail.get("release_date") if media_type == "movie" else detail.get("first_air_date")) or ""
    ).strip()
    rdate = parse_date(release_date)
    if rdate is None or rdate.year < start_year or rdate.year > end_year:
        return None

    if media_type == "movie":
        runtime = int(detail.get("runtime") or 0)
    else:
        ert = detail.get("episode_run_time") or []
        last_ep = detail.get("last_episode_to_air") or {}
        if ert and isinstance(ert[0], int):
            runtime = ert[0]
        elif isinstance(last_ep.get("runtime"), int):
            runtime = last_ep["runtime"]
        else:
            runtime = 0

    genres = [clean_text(g.get("name")) for g in (detail.get("genres") or []) if g.get("name")]
    ext = detail.get("external_ids") or {}
    imdb_id = str(ext.get("imdb_id") or detail.get("imdb_id") or "").strip()

    wp_payload = detail.get("watch/providers") or {}
    stream_names, _ = extract_providers(wp_payload, regions, is_theatrical=False)
    release_status, is_theatrical = determine_status(
        media_type=media_type,
        release_date_str=release_date,
        tmdb_status=str(detail.get("status") or ""),
        has_streaming=bool(stream_names),
        today=today,
    )
    platform_names, platform_logos = extract_providers(wp_payload, regions, is_theatrical=is_theatrical)

    poster_path = (detail.get("poster_path") or "").strip()
    backdrop_path = (detail.get("backdrop_path") or "").strip()
    poster_url = f"{TMDB_IMAGE_BASE}/{POSTER_SIZE}{poster_path}" if poster_path else ""
    backdrop_url = f"{TMDB_IMAGE_BASE}/{BACKDROP_SIZE}{backdrop_path}" if backdrop_path else ""

    trailer_key = pick_youtube_trailer(detail.get("videos") or {})

    # Pull TMDB's native next_episode_to_air if present before TVmaze enrichment.
    next_ep_air = ""
    next_ep_name = ""
    if media_type == "tv":
        tmdb_next = detail.get("next_episode_to_air") or {}
        if isinstance(tmdb_next, dict):
            next_ep_air = str(tmdb_next.get("air_date") or "").strip()
            next_ep_name = clean_text(tmdb_next.get("name"))

    extra = cached_extra or {}
    return {
        "tmdb_id": tmdb_id,
        "imdb_id": imdb_id,
        "media_type": media_type,
        "title": title,
        "original_language": str(detail.get("original_language") or "").strip(),
        "release_date": release_date,
        "year": rdate.year,
        "runtime": runtime,
        "genres": "|".join(genres),
        "vote_average": round(float(detail.get("vote_average") or 0.0), 2),
        "vote_count": int(detail.get("vote_count") or 0),
        "popularity": round(float(detail.get("popularity") or 0.0), 3),
        "release_status": release_status,
        "platforms": "|".join(platform_names),
        "platform_logos": "|".join(platform_logos),
        "poster_url": poster_url,
        "backdrop_url": backdrop_url,
        "trailer_youtube_key": trailer_key,
        "overview": clean_text(detail.get("overview")),
        "imdb_rating": extra.get("imdb_rating", ""),
        "rotten_tomatoes": extra.get("rotten_tomatoes", ""),
        "metacritic": extra.get("metacritic", ""),
        "next_episode_air_date": next_ep_air or extra.get("next_episode_air_date", ""),
        "next_episode_name": next_ep_name or extra.get("next_episode_name", ""),
        "tv_schedule": extra.get("tv_schedule", ""),
        "streaming_links": extra.get("streaming_links", ""),
    }


def enrich_tvmaze(rows: List[Dict[str, Any]], max_calls: int) -> int:
    """Enrich TV series with public TVmaze schedules & next episode air dates (no API key)."""
    if max_calls <= 0:
        return 0
    targets = [
        r for r in rows
        if r["media_type"] == "tv" and not r.get("tv_schedule")
    ]
    targets.sort(key=lambda r: float(r.get("popularity") or 0.0), reverse=True)
    targets = targets[:max_calls]
    if not targets:
        return 0

    print(f"Enriching up to {len(targets)} TV shows via TVmaze (no key required)...", flush=True)
    enriched = 0
    for idx, row in enumerate(targets, 1):
        try:
            show: Dict[str, Any] = {}
            imdb_id = row.get("imdb_id") or ""
            if imdb_id:
                status, lookup = _http_get_json(
                    f"{TVMAZE_BASE_URL}/lookup/shows?imdb={urllib.parse.quote(imdb_id)}",
                    throttle_fn=_throttle_tvmaze,
                    label="TVmaze",
                )
                if status == 200 and lookup.get("id"):
                    show_id = lookup["id"]
                    st2, full_show = _http_get_json(
                        f"{TVMAZE_BASE_URL}/shows/{show_id}?embed=nextepisode",
                        throttle_fn=_throttle_tvmaze,
                        label="TVmaze",
                    )
                    show = full_show if st2 == 200 else lookup
            if not show and row.get("title"):
                q = urllib.parse.urlencode({"q": row["title"], "embed": "nextepisode"})
                status, found = _http_get_json(
                    f"{TVMAZE_BASE_URL}/singlesearch/shows?{q}",
                    throttle_fn=_throttle_tvmaze,
                    label="TVmaze",
                )
                if status == 200 and found.get("name"):
                    # Only accept reasonably close title matches to avoid wrong schedules.
                    if found["name"].strip().lower() == row["title"].strip().lower():
                        show = found
            if not show:
                continue

            sched = show.get("schedule") or {}
            days = ", ".join(sched.get("days") or [])
            time_str = str(sched.get("time") or "").strip()
            net = (show.get("network") or {}).get("name") or (show.get("webChannel") or {}).get("name") or ""
            parts = [p for p in [days, time_str, net] if p]
            if parts:
                row["tv_schedule"] = " · ".join(parts)

            next_ep = (show.get("_embedded") or {}).get("nextepisode") or {}
            if next_ep:
                if next_ep.get("airdate") and not row.get("next_episode_air_date"):
                    row["next_episode_air_date"] = str(next_ep["airdate"]).strip()
                if next_ep.get("name") and not row.get("next_episode_name"):
                    row["next_episode_name"] = clean_text(next_ep["name"])

            if row.get("tv_schedule") or row.get("next_episode_air_date"):
                enriched += 1
        except Exception as err:
            print(f"WARN: TVmaze skipped {row.get('title')}: {err}", file=sys.stderr, flush=True)

        if idx % 100 == 0 or idx == len(targets):
            print(f"  TVmaze progress: {idx}/{len(targets)} ({enriched} enriched)", flush=True)
    return enriched


def enrich_omdb(rows: List[Dict[str, Any]], api_key: Optional[str], max_calls: int) -> int:
    """Optionally enrich IMDb rating, Rotten Tomatoes & Metacritic via OMDb."""
    if not api_key or max_calls <= 0:
        return 0
    targets = [
        r for r in rows
        if r.get("imdb_id") and not r.get("imdb_rating")
    ]
    targets.sort(key=lambda r: float(r.get("popularity") or 0.0), reverse=True)
    targets = targets[:max_calls]
    if not targets:
        return 0

    print(f"Enriching up to {len(targets)} titles via OMDb API...", flush=True)
    enriched = 0
    for idx, row in enumerate(targets, 1):
        params = urllib.parse.urlencode({"i": row["imdb_id"], "apikey": api_key})
        try:
            status, payload = _http_get_json(f"{OMDB_BASE_URL}?{params}", retries=3, timeout=15, label="OMDb")
            if status in (401, 403):
                print("WARN: OMDb returned unauthorized/quota error; stopping OMDb pass.", file=sys.stderr, flush=True)
                break
            if payload.get("Response") == "False":
                msg = str(payload.get("Error") or "")
                if "limit" in msg.lower():
                    print(f"WARN: OMDb limit reached ({msg}); stopping OMDb pass.", file=sys.stderr, flush=True)
                    break
                continue
            imdb_r = str(payload.get("imdbRating") or "").strip()
            if imdb_r and imdb_r != "N/A":
                row["imdb_rating"] = imdb_r
            meta_r = str(payload.get("Metascore") or "").strip()
            if meta_r and meta_r != "N/A":
                row["metacritic"] = meta_r
            for rating_obj in payload.get("Ratings") or []:
                src = str(rating_obj.get("Source") or "")
                val = str(rating_obj.get("Value") or "").strip()
                if "Rotten Tomatoes" in src and val and val != "N/A":
                    row["rotten_tomatoes"] = val
            if row.get("imdb_rating") or row.get("rotten_tomatoes") or row.get("metacritic"):
                enriched += 1
        except Exception as err:
            print(f"WARN: OMDb skipped {row.get('imdb_id')}: {err}", file=sys.stderr, flush=True)

        if idx % 100 == 0 or idx == len(targets):
            print(f"  OMDb progress: {idx}/{len(targets)} ({enriched} enriched)", flush=True)
    return enriched


def enrich_streaming_availability(
    rows: List[Dict[str, Any]],
    rapidapi_key: Optional[str],
    country: str,
    max_calls: int,
) -> int:
    """Optionally enrich exact deep-link streaming URLs via Movie of the Night Streaming Availability API."""
    if not rapidapi_key or max_calls <= 0:
        return 0
    targets = [
        r for r in rows
        if r.get("imdb_id") and not r.get("streaming_links")
    ]
    targets.sort(key=lambda r: float(r.get("popularity") or 0.0), reverse=True)
    targets = targets[:max_calls]
    if not targets:
        return 0

    print(f"Enriching up to {len(targets)} titles via Streaming Availability API ({country})...", flush=True)
    headers = {
        "x-rapidapi-key": rapidapi_key,
        "x-rapidapi-host": STREAMING_AVAIL_HOST,
    }
    enriched = 0
    cc = country.lower()
    for idx, row in enumerate(targets, 1):
        url = f"{STREAMING_AVAIL_BASE}/shows/{urllib.parse.quote(row['imdb_id'])}?country={urllib.parse.quote(cc)}"
        try:
            status, payload = _http_get_json(url, headers=headers, retries=2, timeout=15, label="StreamingAvail")
            if status in (401, 403, 429):
                print(f"WARN: Streaming Availability stopped (HTTP {status}).", file=sys.stderr, flush=True)
                break
            options = ((payload.get("streamingOptions") or {}).get(cc)) or []
            seen_links = set()
            links_out: List[Dict[str, str]] = []
            for opt in options:
                svc = clean_text(((opt.get("service") or {}).get("name")) or "")
                link = str(opt.get("link") or "").strip()
                stype = str(opt.get("type") or "").strip()
                if svc and link and (svc, link) not in seen_links:
                    seen_links.add((svc, link))
                    links_out.append({"service": svc, "link": link, "type": stype})
            if links_out:
                row["streaming_links"] = json.dumps(links_out[:8], ensure_ascii=False, separators=(",", ":"))
                enriched += 1
        except Exception as err:
            print(f"WARN: Streaming Availability skipped {row.get('imdb_id')}: {err}", file=sys.stderr, flush=True)

        if idx % 50 == 0 or idx == len(targets):
            print(f"  Streaming Availability progress: {idx}/{len(targets)} ({enriched} enriched)", flush=True)
    return enriched


def write_csv_atomic(rows: List[Dict[str, Any]], csv_path: Path) -> None:
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = csv_path.with_suffix(".csv.tmp")
    with tmp_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_COLUMNS, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow(row)
    tmp_path.replace(csv_path)


def generate_json_from_csv(csv_path: Path, json_path: Path) -> List[Dict[str, Any]]:
    """Build releases.json directly from tmdb_catalog.csv so both files stay identical."""
    if not csv_path.is_file():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    records: List[Dict[str, Any]] = []
    seen = set()
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            media_type = (row.get("media_type") or "").strip()
            tmdb_id = int(row["tmdb_id"])
            key = (media_type, tmdb_id)
            if key in seen:
                continue
            seen.add(key)

            genres = [g for g in (row.get("genres") or "").split("|") if g]
            platforms = [p for p in (row.get("platforms") or "").split("|") if p]
            raw_logos = (row.get("platform_logos") or "").split("|") if row.get("platforms") else []
            if len(raw_logos) < len(platforms):
                raw_logos.extend([""] * (len(platforms) - len(raw_logos)))
            platform_logos = raw_logos[: len(platforms)]

            streaming_links: List[Dict[str, str]] = []
            raw_links = (row.get("streaming_links") or "").strip()
            if raw_links:
                try:
                    parsed = json.loads(raw_links)
                    if isinstance(parsed, list):
                        streaming_links = parsed
                except json.JSONDecodeError:
                    streaming_links = []

            records.append(
                {
                    "tmdb_id": tmdb_id,
                    "imdb_id": row.get("imdb_id") or "",
                    "media_type": media_type,
                    "title": row.get("title") or "",
                    "original_language": row.get("original_language") or "",
                    "release_date": row.get("release_date") or "",
                    "year": int(row["year"]) if row.get("year") else 0,
                    "runtime": int(row["runtime"]) if row.get("runtime") else 0,
                    "genres": genres,
                    "vote_average": float(row["vote_average"]) if row.get("vote_average") else 0.0,
                    "vote_count": int(row["vote_count"]) if row.get("vote_count") else 0,
                    "popularity": float(row["popularity"]) if row.get("popularity") else 0.0,
                    "release_status": row.get("release_status") or "",
                    "platforms": platforms,
                    "platform_logos": platform_logos,
                    "poster_url": row.get("poster_url") or "",
                    "backdrop_url": row.get("backdrop_url") or "",
                    "trailer_youtube_key": row.get("trailer_youtube_key") or "",
                    "overview": row.get("overview") or "",
                    "imdb_rating": row.get("imdb_rating") or "",
                    "rotten_tomatoes": row.get("rotten_tomatoes") or "",
                    "metacritic": row.get("metacritic") or "",
                    "next_episode_air_date": row.get("next_episode_air_date") or "",
                    "next_episode_name": row.get("next_episode_name") or "",
                    "tv_schedule": row.get("tv_schedule") or "",
                    "streaming_links": streaming_links,
                }
            )

    json_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = json_path.with_suffix(".json.tmp")
    payload = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "source": "TMDB API v3, TVmaze API, and optional OMDb / Streaming Availability APIs",
        "count": len(records),
        "titles": records,
    }
    tmp_path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp_path.replace(json_path)
    return records


def print_summary(records: List[Dict[str, Any]], csv_path: Path, json_path: Path) -> None:
    by_year: Dict[int, int] = {}
    by_lang: Dict[str, int] = {}
    by_type: Dict[str, int] = {}
    by_status: Dict[str, int] = {}
    by_platform: Dict[str, int] = {}
    omdb_count = 0
    tvmaze_count = 0
    links_count = 0

    for rec in records:
        y = rec["year"]
        by_year[y] = by_year.get(y, 0) + 1
        lang = rec["original_language"] or "unknown"
        by_lang[lang] = by_lang.get(lang, 0) + 1
        mt = rec["media_type"]
        by_type[mt] = by_type.get(mt, 0) + 1
        st = rec["release_status"]
        by_status[st] = by_status.get(st, 0) + 1
        for p in rec["platforms"]:
            by_platform[p] = by_platform.get(p, 0) + 1
        if rec.get("imdb_rating") or rec.get("rotten_tomatoes"):
            omdb_count += 1
        if rec.get("tv_schedule") or rec.get("next_episode_air_date"):
            tvmaze_count += 1
        if rec.get("streaming_links"):
            links_count += 1

    top_langs = sorted(by_lang.items(), key=lambda kv: kv[1], reverse=True)[:18]
    top_platforms = sorted(by_platform.items(), key=lambda kv: kv[1], reverse=True)[:12]

    print("\n=== Flimora Multi-API Catalog Summary ===")
    print(f"Total unique titles : {len(records)}")
    print(f"Movies / TV         : {by_type.get('movie', 0)} movies, {by_type.get('tv', 0)} TV series")
    print(f"By year             : {dict(sorted(by_year.items()))}")
    print(f"By language (top)   : {dict(top_langs)}")
    print(f"By release status   : {dict(sorted(by_status.items()))}")
    print(f"Top platforms       : {dict(top_platforms)}")
    print(f"Enrichment coverage : OMDb={omdb_count}, TVmaze/NextEp={tvmaze_count}, StreamingLinks={links_count}")
    print(f"CSV saved           : {csv_path} ({csv_path.stat().st_size:,} bytes)")
    print(f"JSON saved          : {json_path} ({json_path.stat().st_size:,} bytes)")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Fetch real multi-API catalog CSV & JSON for Flimora.")
    parser.add_argument("--start-year", type=int, default=2020)
    parser.add_argument("--end-year", type=int, default=2027)
    parser.add_argument("--pages", type=int, default=25, help="Global discover pages per year per media type (25-50)")
    parser.add_argument("--lang-pages", type=int, default=5, help="Extra discover pages per year per regional language")
    parser.add_argument("--ne-pages", type=int, default=10, help="Extra discover pages per year for Nepali (ne)")
    parser.add_argument("--upcoming-pages", type=int, default=12, help="Extra discover pages for upcoming titles")
    parser.add_argument("--regions", type=str, default="IN,NP,US", help="Comma-separated watch provider regions")
    parser.add_argument("--streaming-country", type=str, default="in", help="Country code for RapidAPI Streaming Availability")
    parser.add_argument("--workers", type=int, default=8, help="Concurrent TMDB detail fetch workers")
    parser.add_argument("--tvmaze-max", type=int, default=600, help="Max TVmaze schedule enrichments per run (0 to skip)")
    parser.add_argument("--omdb-max", type=int, default=800, help="Max OMDb enrichments per run when OMDB_API_KEY is set")
    parser.add_argument("--rapidapi-max", type=int, default=150, help="Max RapidAPI enrichments per run when RAPIDAPI_KEY is set")
    parser.add_argument("--csv-out", type=Path, default=Path("public/data/tmdb_catalog.csv"))
    parser.add_argument("--json-out", type=Path, default=Path("public/data/releases.json"))
    parser.add_argument("--json-only", action="store_true", help="Regenerate releases.json from existing CSV")
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    if args.json_only:
        records = generate_json_from_csv(args.csv_out, args.json_out)
        print_summary(records, args.csv_out, args.json_out)
        return 0

    creds = get_credentials()
    read_token = creds["tmdb_read_token"]
    api_key = creds["tmdb_api_key"]
    omdb_key = creds["omdb_api_key"]
    rapidapi_key = creds["rapidapi_key"]

    if not read_token and not api_key:
        print(
            "ERROR: Missing TMDB credentials. Set TMDB_READ_TOKEN or TMDB_API_KEY in your environment "
            "or inside a local .env file (see .env.example). No fake data was generated.",
            file=sys.stderr,
        )
        return 1

    auth_mode = "Bearer token (TMDB_READ_TOKEN)" if read_token else "API key query param (TMDB_API_KEY)"
    print(f"Using TMDB auth mode: {auth_mode}", flush=True)
    print(
        f"Optional enrichers: OMDb={'enabled' if omdb_key else 'skipped'}, "
        f"RapidAPI={'enabled' if rapidapi_key else 'skipped'}, TVmaze=enabled (public)",
        flush=True,
    )

    # Fail fast if TMDB credentials are invalid.
    tmdb_get("/configuration", None, read_token, api_key)

    today = dt.datetime.now(dt.timezone.utc).date()
    regions = [r.strip().upper() for r in args.regions.split(",") if r.strip()]
    enrichment_cache = load_existing_enrichment_cache(args.csv_out)

    candidates = discover_ids(
        read_token=read_token,
        api_key=api_key,
        start_year=args.start_year,
        end_year=args.end_year,
        pages_per_year=args.pages,
        lang_pages=args.lang_pages,
        ne_pages=args.ne_pages,
        upcoming_pages=args.upcoming_pages,
        today=today,
    )
    print(f"Discovered {len(candidates)} unique movie/TV IDs. Fetching full details...", flush=True)

    rows_by_key: Dict[Tuple[str, int], Dict[str, Any]] = {}
    errors = 0

    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = {
            pool.submit(
                fetch_title_row,
                item,
                read_token,
                api_key,
                regions,
                args.start_year,
                args.end_year,
                today,
                enrichment_cache.get(item),
            ): item
            for item in candidates
        }
        completed = 0
        total = len(futures)
        for future in concurrent.futures.as_completed(futures):
            completed += 1
            item = futures[future]
            try:
                row = future.result()
                if row is not None:
                    rows_by_key[(row["media_type"], row["tmdb_id"])] = row
            except Exception as err:
                errors += 1
                print(f"WARN: skipped {item}: {err}", file=sys.stderr, flush=True)
            if completed % 250 == 0 or completed == total:
                print(f"Progress: {completed}/{total} fetched ({len(rows_by_key)} kept, {errors} errors)", flush=True)

    if not rows_by_key:
        print("ERROR: Zero valid titles fetched from TMDB. Aborting without writing empty files.", file=sys.stderr)
        return 1

    rows = sorted(
        rows_by_key.values(),
        key=lambda r: (int(r["year"]), float(r["popularity"]), int(r["tmdb_id"])),
        reverse=True,
    )

    # Enrich real TV schedules & optional third-party ratings/links.
    enrich_tvmaze(rows, args.tvmaze_max)
    enrich_omdb(rows, omdb_key, args.omdb_max)
    enrich_streaming_availability(rows, rapidapi_key, args.streaming_country, args.rapidapi_max)

    write_csv_atomic(rows, args.csv_out)
    records = generate_json_from_csv(args.csv_out, args.json_out)
    print_summary(records, args.csv_out, args.json_out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""Fetch real Movie & TV catalog data (2020-2027) from TMDB API v3.

Produces:
  - public/data/tmdb_catalog.csv  (primary downloadable CSV)
  - public/data/releases.json     (matching JSON generated directly from the CSV)

Credentials are read strictly from environment variables (or a local .env file):
  - TMDB_READ_TOKEN (preferred; sent as Authorization: Bearer <token>)
  - TMDB_API_KEY    (fallback; sent as ?api_key=<key>)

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
POSTER_SIZE = "w500"
BACKDROP_SIZE = "w1280"
LOGO_SIZE = "w92"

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

# Keep preferred platform strip order near the front of each title's list.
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

_RATE_LOCK = threading.Lock()
_LAST_REQUEST_TS = 0.0
_MIN_INTERVAL = 0.04  # ~25 req/sec soft cap well under TMDB limits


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


def get_credentials() -> Tuple[Optional[str], Optional[str]]:
    script_dir = Path(__file__).resolve().parent
    load_dotenv_file(Path.cwd() / ".env")
    load_dotenv_file(script_dir / ".env")
    read_token = (os.environ.get("TMDB_READ_TOKEN") or "").strip() or None
    api_key = (os.environ.get("TMDB_API_KEY") or "").strip() or None
    return read_token, api_key


def _throttle() -> None:
    global _LAST_REQUEST_TS
    with _RATE_LOCK:
        now = time.monotonic()
        elapsed = now - _LAST_REQUEST_TS
        if elapsed < _MIN_INTERVAL:
            time.sleep(_MIN_INTERVAL - elapsed)
        _LAST_REQUEST_TS = time.monotonic()


def tmdb_get(
    path: str,
    params: Optional[Dict[str, Any]],
    read_token: Optional[str],
    api_key: Optional[str],
    retries: int = 4,
) -> Dict[str, Any]:
    query = dict(params or {})
    headers = {
        "Accept": "application/json",
        "User-Agent": "FlimoraCatalogFetcher/1.0",
    }
    if read_token:
        headers["Authorization"] = f"Bearer {read_token}"
    elif api_key:
        query["api_key"] = api_key
    else:
        raise RuntimeError("Missing TMDB credentials.")

    url = f"{TMDB_BASE_URL}{path}"
    if query:
        url = f"{url}?{urllib.parse.urlencode(query)}"

    last_err: Optional[Exception] = None
    for attempt in range(retries):
        _throttle()
        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            last_err = err
            if err.code == 401:
                raise RuntimeError(
                    "TMDB returned HTTP 401 Unauthorized. Check your TMDB_READ_TOKEN or TMDB_API_KEY."
                ) from err
            if err.code == 404:
                return {}
            if err.code == 429:
                retry_after = err.headers.get("Retry-After")
                wait = float(retry_after) if retry_after and retry_after.isdigit() else (1.5 * (attempt + 1))
                time.sleep(min(wait, 15.0))
                continue
            if 500 <= err.code < 600:
                time.sleep(1.0 * (attempt + 1))
                continue
            raise
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as err:
            last_err = err
            time.sleep(1.0 * (attempt + 1))

    raise RuntimeError(f"Failed TMDB request after {retries} attempts: {path} ({last_err})")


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

    # Prioritize regions in listed order; inspect flatrate first, then free/ads.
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
    """Return (release_status, is_currently_in_theaters)."""
    rdate = parse_date(release_date_str)
    status_lower = (tmdb_status or "").strip().lower()

    if rdate is not None and rdate > today:
        return "Upcoming", False

    if status_lower in {"planned", "in production", "post production", "rumored"}:
        return "Upcoming", False

    if media_type == "movie" and rdate is not None:
        days_since = (today - rdate).days
        if 0 <= days_since <= 60:
            # Recent theatrical releases stay tagged as In Theaters until window closes
            return ("In Theaters", True) if not has_streaming else ("Streaming", True)

    if has_streaming:
        return "Streaming", False

    return "Already Released", False


def discover_ids(
    read_token: Optional[str],
    api_key: Optional[str],
    start_year: int,
    end_year: int,
    pages_per_year: int,
    upcoming_pages: int,
    hi_pages: int,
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
        print(f"Discovering {year} movies & TV...", flush=True)
        for page in range(1, pages_per_year + 1):
            mp = tmdb_get(
                "/discover/movie",
                {
                    "primary_release_year": year,
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "include_video": "false",
                    "page": page,
                },
                read_token,
                api_key,
            )
            add_results("movie", mp)
            if page >= int(mp.get("total_pages") or 0):
                break

        for page in range(1, pages_per_year + 1):
            tp = tmdb_get(
                "/discover/tv",
                {
                    "first_air_date_year": year,
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "page": page,
                },
                read_token,
                api_key,
            )
            add_results("tv", tp)
            if page >= int(tp.get("total_pages") or 0):
                break

        # Extra Hindi pass so regional platforms (Hotstar, SonyLIV, ZEE5, JioCinema) are well covered.
        for page in range(1, hi_pages + 1):
            mp_hi = tmdb_get(
                "/discover/movie",
                {
                    "primary_release_year": year,
                    "with_original_language": "hi",
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "page": page,
                },
                read_token,
                api_key,
            )
            add_results("movie", mp_hi)
            if page >= int(mp_hi.get("total_pages") or 0):
                break

            tp_hi = tmdb_get(
                "/discover/tv",
                {
                    "first_air_date_year": year,
                    "with_original_language": "hi",
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "page": page,
                },
                read_token,
                api_key,
            )
            add_results("tv", tp_hi)
            if page >= int(tp_hi.get("total_pages") or 0):
                break

    # Extra upcoming pass covering today through end_year-12-31
    if upcoming_pages > 0 and end_year >= today.year:
        end_date = f"{end_year}-12-31"
        today_str = today.isoformat()
        print(f"Discovering upcoming releases ({today_str} to {end_date})...", flush=True)
        for page in range(1, upcoming_pages + 1):
            mp_up = tmdb_get(
                "/discover/movie",
                {
                    "primary_release_date.gte": today_str,
                    "primary_release_date.lte": end_date,
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "page": page,
                },
                read_token,
                api_key,
            )
            add_results("movie", mp_up)
            if page >= int(mp_up.get("total_pages") or 0):
                break

        for page in range(1, upcoming_pages + 1):
            tp_up = tmdb_get(
                "/discover/tv",
                {
                    "first_air_date.gte": today_str,
                    "first_air_date.lte": end_date,
                    "sort_by": "popularity.desc",
                    "include_adult": "false",
                    "page": page,
                },
                read_token,
                api_key,
            )
            add_results("tv", tp_up)
            if page >= int(tp_up.get("total_pages") or 0):
                break

    return ordered


def fetch_title_row(
    item: Tuple[str, int],
    read_token: Optional[str],
    api_key: Optional[str],
    regions: List[str],
    start_year: int,
    end_year: int,
    today: dt.date,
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
    }


def write_csv_atomic(rows: List[Dict[str, Any]], csv_path: Path) -> None:
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = csv_path.with_suffix(".csv.tmp")
    with tmp_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_COLUMNS)
        writer.writeheader()
        for row in rows:
            writer.writerow(row)
    tmp_path.replace(csv_path)


def generate_json_from_csv(csv_path: Path, json_path: Path) -> List[Dict[str, Any]]:
    """Build releases.json directly from tmdb_catalog.csv so both files stay identical."""
    if not csv_path.is_file():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    records: List[Dict[str, Any]] = []
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            genres = [g for g in (row.get("genres") or "").split("|") if g]
            platforms = [p for p in (row.get("platforms") or "").split("|") if p]
            raw_logos = (row.get("platform_logos") or "").split("|") if row.get("platforms") else []
            # Keep logo array length aligned index-for-index with platforms.
            if len(raw_logos) < len(platforms):
                raw_logos.extend([""] * (len(platforms) - len(raw_logos)))
            platform_logos = raw_logos[: len(platforms)]

            records.append(
                {
                    "tmdb_id": int(row["tmdb_id"]),
                    "imdb_id": row.get("imdb_id") or "",
                    "media_type": row.get("media_type") or "",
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
                }
            )

    json_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = json_path.with_suffix(".json.tmp")
    payload = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "source": "TMDB API v3 (https://www.themoviedb.org/)",
        "count": len(records),
        "titles": records,
    }
    tmp_path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp_path.replace(json_path)
    return records


def print_summary(records: List[Dict[str, Any]], csv_path: Path, json_path: Path) -> None:
    by_year: Dict[int, int] = {}
    by_type: Dict[str, int] = {}
    by_status: Dict[str, int] = {}
    by_platform: Dict[str, int] = {}

    for rec in records:
        y = rec["year"]
        by_year[y] = by_year.get(y, 0) + 1
        mt = rec["media_type"]
        by_type[mt] = by_type.get(mt, 0) + 1
        st = rec["release_status"]
        by_status[st] = by_status.get(st, 0) + 1
        for p in rec["platforms"]:
            by_platform[p] = by_platform.get(p, 0) + 1

    print("\n=== Flimora TMDB Catalog Summary ===")
    print(f"Total unique titles : {len(records)}")
    print(f"Movies / TV         : {by_type.get('movie', 0)} movies, {by_type.get('tv', 0)} TV series")
    print(f"By year             : {dict(sorted(by_year.items()))}")
    print(f"By release status   : {dict(sorted(by_status.items()))}")
    top_platforms = sorted(by_platform.items(), key=lambda kv: kv[1], reverse=True)[:12]
    print(f"Top platforms       : {dict(top_platforms)}")
    print(f"CSV saved           : {csv_path} ({csv_path.stat().st_size:,} bytes)")
    print(f"JSON saved          : {json_path} ({json_path.stat().st_size:,} bytes)")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Fetch real TMDB catalog CSV & JSON for Flimora.")
    parser.add_argument("--start-year", type=int, default=2020)
    parser.add_argument("--end-year", type=int, default=2027)
    parser.add_argument("--pages", type=int, default=3, help="Discover pages per year per media type")
    parser.add_argument("--upcoming-pages", type=int, default=2, help="Extra discover pages for upcoming titles")
    parser.add_argument("--hi-pages", type=int, default=1, help="Extra discover pages per year for Hindi titles")
    parser.add_argument("--regions", type=str, default="IN,US", help="Comma-separated watch provider regions")
    parser.add_argument("--workers", type=int, default=6, help="Concurrent detail fetch workers")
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

    read_token, api_key = get_credentials()
    if not read_token and not api_key:
        print(
            "ERROR: Missing TMDB credentials. Set TMDB_READ_TOKEN or TMDB_API_KEY in your environment "
            "or inside a local .env file (see .env.example). No fake data was generated.",
            file=sys.stderr,
        )
        return 1

    auth_mode = "Bearer token (TMDB_READ_TOKEN)" if read_token else "API key query param (TMDB_API_KEY)"
    print(f"Using TMDB auth mode: {auth_mode}", flush=True)

    # Fail fast with credential validation before discovering hundreds of titles.
    tmdb_get("/configuration", None, read_token, api_key)

    today = dt.datetime.now(dt.timezone.utc).date()
    regions = [r.strip().upper() for r in args.regions.split(",") if r.strip()]

    candidates = discover_ids(
        read_token=read_token,
        api_key=api_key,
        start_year=args.start_year,
        end_year=args.end_year,
        pages_per_year=args.pages,
        upcoming_pages=args.upcoming_pages,
        hi_pages=args.hi_pages,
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
            if completed % 100 == 0 or completed == total:
                print(f"Progress: {completed}/{total} fetched ({len(rows_by_key)} kept, {errors} errors)", flush=True)

    if not rows_by_key:
        print("ERROR: Zero valid titles fetched from TMDB. Aborting without writing empty files.", file=sys.stderr)
        return 1

    rows = sorted(
        rows_by_key.values(),
        key=lambda r: (int(r["year"]), float(r["popularity"]), int(r["tmdb_id"])),
        reverse=True,
    )

    write_csv_atomic(rows, args.csv_out)
    records = generate_json_from_csv(args.csv_out, args.json_out)
    print_summary(records, args.csv_out, args.json_out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

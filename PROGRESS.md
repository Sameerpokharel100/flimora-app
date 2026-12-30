# Flimora — Progress Tracker

This file is updated after every completed step so any session or account can clone the repo and continue immediately.

## Completed
- [x] Verified outbound network connectivity to `api.themoviedb.org` (`HTTP 401` — reachable, awaiting credentials).
- [x] Created `fetch_tmdb_csv.py` (Python stdlib-only TMDB API v3 fetcher covering **2020–2027** movies & TV series, `/discover/movie`, `/discover/tv`, `watch/providers` for `IN,US` + Hindi pass, `/videos`, `external_ids`, deduplicated CSV + matching JSON generated directly from CSV).
- [x] Verified `fetch_tmdb_csv.py` compiles cleanly (`python3 -m py_compile`) and exits non-zero without generating fake data when keys are missing.
- [x] Created `.gitignore` (excludes `.env`, `android/app/google-services.json`, keystores, `node_modules/`, `dist/`) and `.env.example`.
- [x] Initialized local git repository on branch `main` with remote `origin` set to `https://github.com/Sameerpokharel100/Flimora.git`.
- [x] Saved uploaded **Flimora app icon** (`1024x1024` JPG) to `public/brand/app-icon-source.jpg` and generated `assets/icon.png` (`1024x1024`), `public/icons/icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, and `favicon-64.png`.
- [x] Saved uploaded welcome visual (`440x389` JPG still frame — orange-to-magenta light trail) to `public/brand/welcome-ribbon-frame.jpg`.

## In Progress / Blocked
- [ ] **Welcoming Video Clip (optional check):** The second uploaded file arrived as a `440x389` JPEG still image, not an `.mp4`/`.webm` video clip. Ask user whether to upload the actual video file or animate this ribbon frame + app icon as the splash/welcome intro.
- [ ] **GitHub Push Access:** `Sameerpokharel100/Flimora` exists (private, empty), but this session's scoped GitHub token returned `HTTP 403: Write access to repository not granted` because the conversation is not attached to a project with `Sameerpokharel100/Flimora` (or the GitHub integration does not yet have write access to `Flimora`).
- [ ] **Phase 1 — TMDB Credentials:** `TMDB_READ_TOKEN` and `TMDB_API_KEY` are not set in the environment yet. `public/data/tmdb_catalog.csv` and `public/data/releases.json` have NOT been generated yet.

## Exact Next Step
1. Grant this session write access to `Sameerpokharel100/Flimora` (create a project with `Sameerpokharel100/Flimora` attached, or authorize the GitHub integration for that repo) and push the local `main` branch (`git push -u origin main`).
2. Provide `TMDB_READ_TOKEN` (preferred) or `TMDB_API_KEY` (via credential card or local `.env`) and run:
   ```bash
   python3 fetch_tmdb_csv.py
   ```
3. Confirm real TMDB row counts across **2020–2027** in `public/data/tmdb_catalog.csv` and `public/data/releases.json`, commit, and push to `origin main`.
4. **Only after Phase 1 is verified**, proceed to Phase 2 (Firebase Auth + Firestore) using the user's `VITE_FIREBASE_*` config, `google-services.json`, and Android SHA-1 fingerprint.
5. Then Phase 3 (Obsidian Cinema UI, Smart Filter Studio, mobile scroll fix, TMDB attribution) and Phase 4 (Capacitor Android API 36 + GitHub Actions `update_movies.yml` and `build-apk.yml`).

## Notes for Handoff
- Repo path in VM: `/home/antigravity/flimora`
- Existing related repos spotted on GitHub account `Sameerpokharel100`:
  - `Sameerpokharel100/Flimora` (private, empty — target repo)
  - `Sameerpokharel100/Flimora.a` (public, contains earlier files including `google-services.json`, `firestore.rules`, `public/data/releases.json` — do not reuse without user confirmation)
- Operating rule: **NO fake/mock data**, **NO hardcoded secrets**, **push after every completed step**.

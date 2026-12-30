# Flimora — Progress Tracker

This file is updated after every completed step so any session or account can clone the repo and continue immediately.

- **Repository:** `https://github.com/Sameerpokharel100/flimora-app` (fresh repo — separate from `Flimora.a`)
- **Branch:** `main`

## Completed
- [x] Created new public GitHub repo `Sameerpokharel100/flimora-app` and attached it to the Antigravity **Flimora** project.
- [x] Verified outbound network connectivity to `api.themoviedb.org`.
- [x] Created `fetch_tmdb_csv.py` (Python stdlib-only TMDB API v3 fetcher covering **2020–2027** movies & TV series, `/discover/movie`, `/discover/tv`, `watch/providers` for `IN,US` + Hindi pass, `/videos`, `external_ids`, deduplicated CSV + matching JSON generated directly from CSV).
- [x] Created `.gitignore` (excludes `.env`, `android/app/google-services.json`, keystores, `node_modules/`, `dist/`) and `.env.example`.
- [x] Saved uploaded **Flimora app icon** (`1024x1024` JPG) to `public/brand/app-icon-source.jpg` and generated `assets/icon.png` (`1024x1024`), `public/icons/icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, and `favicon-64.png`.
- [x] Saved uploaded welcome visual (`440x389` JPG still frame — orange-to-magenta light trail) to `public/brand/welcome-ribbon-frame.jpg`.
- [x] Stored TMDB credentials strictly in gitignored local `.env` (never committed).

## In Progress
- [ ] **Phase 1 — Running `fetch_tmdb_csv.py`:** Discovering and enriching ~1,260 real TMDB movies & TV series (2020–2027) into `public/data/tmdb_catalog.csv` and `public/data/releases.json`.

## Pending / Next Steps
1. Verify real TMDB row counts across **2020–2027** in `public/data/tmdb_catalog.csv` and `public/data/releases.json`, update `PROGRESS.md`, commit, and push to `origin main`.
2. **Phase 2 — Firebase Auth & Firestore:** Set up Google Sign-In (`firebase` + `@capacitor-firebase/authentication`), Email/Password auth (Sign Up, Sign In, Forgot Password, Email Verification notice), and Cloud Firestore sync under `users/{uid}`. (Need Firebase web config `VITE_FIREBASE_*` + `google-services.json` from user — never fake login.)
3. **Phase 3 — Obsidian Cinema UI & Smart Filter Studio:** Load strictly from `public/data/releases.json`, animated welcome intro (ribbon frame + glowing F icon, or user's `.mp4` if provided), Smart Filter Studio bottom sheet/slide-over (2020–2027 dual-handle slider, quick chips, platform strip with official TMDB `logo_path` images, genres, languages, release status, media type, rating slider, sort, presets), strict mobile scroll fix (`min-height: 100dvh`, `touch-action: pan-x pan-y`), and official TMDB attribution in Settings.
4. **Phase 4 — Capacitor Android API 36 & GitHub Actions:** Configure `capacitor.config.json` (`appId: "com.flimora.app"`, `appName: "Flimora"`, `webDir: "dist"`), Android `compileSdkVersion = 36` & `targetSdkVersion = 36`, `.github/workflows/update_movies.yml`, and `.github/workflows/build-apk.yml`.

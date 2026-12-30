# Flimora — Progress Tracker

This file is updated after every completed step so any session or account can clone the repo and continue immediately.

- **Repository:** `https://github.com/Sameerpokharel100/flimora-app` (fresh repo — separate from `Flimora.a`)
- **Branch:** `main`

## Completed
- [x] Created new public GitHub repo `Sameerpokharel100/flimora-app` and attached it to the Antigravity **Flimora** project.
- [x] Created `fetch_tmdb_csv.py` (Python stdlib-only TMDB API v3 fetcher covering **2020–2027** movies & TV series, `/discover/movie`, `/discover/tv`, `watch/providers` for `IN,US` + Hindi pass, `/videos`, `external_ids`, deduplicated CSV + matching JSON generated directly from CSV).
- [x] Created `.gitignore` (excludes `.env`, `android/app/google-services.json`, keystores, `node_modules/`, `dist/`) and `.env.example`.
- [x] Saved uploaded **Flimora app icon** (`1024x1024` JPG) to `public/brand/app-icon-source.jpg` and generated `assets/icon.png` (`1024x1024`), `public/icons/icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, and `favicon-64.png`.
- [x] Saved uploaded welcome visual (`440x389` JPG still frame — orange-to-magenta light trail) to `public/brand/welcome-ribbon-frame.jpg`.
- [x] **Phase 1 Complete — Real TMDB Catalog Verified:**
  - `public/data/tmdb_catalog.csv` (851,857 bytes, 19 exact columns) & `public/data/releases.json` (1,216,294 bytes, generated directly from CSV)
  - **1,260 unique real titles** (638 movies, 622 TV series), **0 fetch errors**, **0 duplicates**
  - By year: `2020: 158, 2021: 160, 2022: 159, 2023: 160, 2024: 159, 2025: 159, 2026: 163, 2027: 142`
  - By status: `Streaming: 925, Already Released: 163, Upcoming: 148, In Theaters: 24`
  - Platforms with official TMDB logos: `Netflix: 321, Hotstar: 267, Amazon Prime Video: 189, SonyLIV: 70, ZEE5: 38, Apple TV+: 29` (`Theaters: 39`; TMDB now reports merged JioHotstar titles under Hotstar)
  - Coverage: `922` YouTube trailers, `1,170` IMDb IDs, `1,243` posters, `1,224` backdrops

- [x] **GitHub Actions Secrets Configured** (encrypted, never committed): `TMDB_READ_TOKEN`, `TMDB_API_KEY`, `ANDROID_DEBUG_KEYSTORE_BASE64`.
- [x] **Fixed Android Debug Keystore Generated** (outside repo at `/home/antigravity/.android/flimora-debug.keystore`, backed up as `ANDROID_DEBUG_KEYSTORE_BASE64` secret for consistent CI APK signing):
  - **SHA-1:** `05:54:8D:26:F5:C1:58:1D:58:92:DB:9D:01:69:FF:5A:5F:91:8A:DC`
  - **SHA-256:** `C1:58:93:9E:9D:E4:8A:B3:20:47:9F:70:A4:B1:39:43:8F:E4:4E:68:14:DB:73:FF:6E:56:45:9D:C8:A7:5C:77`

## In Progress / Blocked
- [ ] **Phase 2 — Waiting on Firebase Console Manual Steps:** Paste the SHA-1 & SHA-256 above into Firebase Console (`com.flimora.app`), enable Google & Email/Password Auth, re-download & upload `google-services.json`, and paste the Web `firebaseConfig` (`VITE_FIREBASE_*`). (No Firebase CLI/plugin or browser sign-in is available in this remote session.)

## Pending / Next Steps
1. Scaffold Vite + React + Tailwind + Firebase Auth + Firestore (`users/{uid}`) once Firebase config is confirmed (or wire real Firebase SDK ready for `.env` + `google-services.json`).
2. **Phase 3 — Obsidian Cinema UI & Smart Filter Studio:** Load strictly from `public/data/releases.json`, animated welcome intro, Smart Filter Studio bottom sheet/slide-over (2020–2027 dual-handle slider, quick chips, platform strip with official TMDB `logo_path` images, genres, languages, release status, media type, rating slider, sort, presets), strict mobile scroll fix (`min-height: 100dvh`, `touch-action: pan-x pan-y`), and official TMDB attribution in Settings.
3. **Phase 4 — Capacitor Android API 36 & GitHub Actions:** Configure `capacitor.config.json` (`appId: "com.flimora.app"`, `appName: "Flimora"`, `webDir: "dist"`), Android `compileSdkVersion = 36` & `targetSdkVersion = 36`, `.github/workflows/update_movies.yml`, and `.github/workflows/build-apk.yml`.

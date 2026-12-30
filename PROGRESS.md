# Flimora — Progress Tracker

This file is updated after every completed step so any session or account can clone the repo and continue immediately.

- **Repository:** `https://github.com/Sameerpokharel100/flimora-app` (fresh repo — separate from `Flimora.a`)
- **Branch:** `main`
- **Firebase Project Linked:** `prayan-pharmacy-daily-cash` (Android package `com.flimora.app`, SHA-1 registered in `google-services.json`)

## Completed
- [x] Created new public GitHub repo `Sameerpokharel100/flimora-app` and attached it to the Antigravity **Flimora** project.
- [x] **Phase 1 Complete — Real TMDB Catalog Verified:**
  - `fetch_tmdb_csv.py`, `public/data/tmdb_catalog.csv` (851 KB, 19 columns), `public/data/releases.json` (1.22 MB)
  - **1,260 unique real titles** (638 movies, 622 TV series), `2020–2027`, **0 fetch errors**, **0 duplicates**
- [x] **Brand Assets & PWA Icons:** Saved uploaded app icon + welcome light-trail frame; generated `assets/icon.png` (1024×1024), PWA icons, and all Android `mipmap-*` launcher icons (`#0A0A0F` adaptive background).
- [x] **GitHub Actions Secrets Configured** (encrypted, never committed): `TMDB_READ_TOKEN`, `TMDB_API_KEY`, `ANDROID_DEBUG_KEYSTORE_BASE64`, `GOOGLE_SERVICES_JSON_BASE64`.
- [x] **Fixed Android Debug Keystore Generated** (outside repo at `/home/antigravity/.android/flimora-debug.keystore`):
  - **SHA-1:** `05:54:8D:26:F5:C1:58:1D:58:92:DB:9D:01:69:FF:5A:5F:91:8A:DC` (verified inside uploaded `google-services.json`)
  - **SHA-256:** `C1:58:93:9E:9D:E4:8A:B3:20:47:9F:70:A4:B1:39:43:8F:E4:4E:68:14:DB:73:FF:6E:56:45:9D:C8:A7:5C:77`
- [x] **Phase 2 Complete — Firebase Auth & Cloud Firestore:**
  - `src/firebase/client.js`, `src/firebase/library.js`, `firestore.rules`
- [x] **Phase 3 Complete — Obsidian Cinema UI & Smart Filter Studio:**
  - Clean `npm run build` verified
  - Smart Filter Studio, Platform Strip w/ official TMDB logos, mobile scroll fix, Settings TMDB Attribution
- [x] **Phase 4 Complete — Capacitor Android API 36 & GitHub Actions:**
  - `capacitor.config.json` (`appId: "com.flimora.app"`, `appName: "Flimora"`, `webDir: "dist"`)
  - `android/variables.gradle` (`compileSdkVersion = 36`, `targetSdkVersion = 36`), AGP `8.9.1`, Gradle `8.11.1`
  - `.github/workflows/update_movies.yml` (daily cron refreshing CSV & JSON)
  - `.github/workflows/build-apk.yml` (Node 20, Java 21 Temurin, Android SDK 36, `flimora-debug-apk` artifact)
  - Verified `npx cap sync android` succeeded cleanly

## Verified CI Build
- [x] **Android Debug APK (API 36) Built & Uploaded:** Run [`52666777874`](https://github.com/Sameerpokharel100/flimora-app/actions/runs/52666777874) passed in `2m 2s` on the first try and uploaded artifact **`flimora-debug-apk`** (`app-debug.apk`).

## Current Upgrade Run (6-Phase Plan)
- [x] **Phase 1 — Welcome Media (`welcome.mp4` + fallback):**
  - Updated `src/components/WelcomeSplash.jsx` to render `<video src="/media/welcome.mp4" autoPlay muted loop playsInline preload="auto" />` (`object-cover`) with automatic fallback chain (`welcome.mp4` → `welcome.gif` → animated ribbon logo).
  - Added **Get Started** & **Skip** controls, switched persistence to `localStorage` (`flimora_welcome_seen`) so returning users skip straight to the app, and added a **Replay Welcome Intro** option in Settings.
  - Added `public/media/README.md`, verified `vite.config.js` copies `public/media/` into `dist/media/`, and bypassed service worker caching for `/media/` so range playback never stalls.
  - **Pending asset:** `welcome.mp4` Google Drive link (`1kSmVpZGBinhF7sOzbIfF0DovIsQAT0oX`) currently requires Google sign-in; share as "Anyone with the link" or upload directly to `public/media/welcome.mp4`.

- [x] **Phase 2 — Multi-API Movie & TV Data Pipeline (2020–2027):**
  - Expanded `fetch_tmdb_csv.py` with deeper pagination (default `--pages 25`, configurable 25–50), HTTP 429 `Retry-After` + exponential backoff, and separate language passes (`en`, `hi`, `ta`, `te`, `ml`, `kn`, `ne`, `ko`, `ja`).
  - Added TVmaze public schedule/next-episode enrichment (no key needed), optional OMDb enrichment (`OMDB_API_KEY`: IMDb rating, Rotten Tomatoes, Metacritic), and optional Movie of the Night Streaming Availability enrichment (`RAPIDAPI_KEY`), with existing-CSV enrichment cache reuse.
  - Updated `print_summary` to report totals **per year** and **per language** plus enrichment coverage.
  - Updated `.github/workflows/update_movies.yml` (daily cron + manual `workflow_dispatch` inputs) and `.env.example`.
  - *(Note: existing verified 1,260-title `public/data/tmdb_catalog.csv` kept intact locally since `TMDB_READ_TOKEN` / `TMDB_API_KEY` are only stored as encrypted GitHub Secrets; run the `Update Multi-API Movie & TV Catalog` workflow once pushed to fetch thousands of titles.)*

- [x] **Phase 3 — Bulletproof Email & Password Auth + Firestore Sync:**
  - Removed Google Sign-In popup button and `@capacitor-firebase/authentication` Google OAuth dependency from `src/components/AuthScreen.jsx`, `src/firebase/client.js`, and `capacitor.config.json`.
  - Upgraded `AuthScreen.jsx` with **Sign In** (show/hide password, Forgot Password reset-email flow, clear inline errors) and **Create Account** (Full Name, Email, Password, Confirm Password, min 6 chars & matching validation).
  - Enforced `browserLocalPersistence` for reliable WebView session persistence across restarts and updated **Log Out** in Settings.
  - Verified `users/{uid}` Firestore sync for Watchlist, Favorites, Watched History, Saved Filter Presets, and `displayName` backfill.

- [x] **Phase 4 — Smart Filter Studio, Mobile Scroll Polish & Credits:**
  - Verified catalog loads directly from `public/data/releases.json` with zero end-user API setup.
  - Added Nepali (`ne`) to `LANGUAGE_LABELS` and expanded language facet cap to 24 in `src/data/catalog.js` so regional languages appear cleanly.
  - Enhanced `src/components/TitleModal.jsx` to render real OMDb ratings, TVmaze schedules/next episode air dates, and optional Streaming Availability links when present.
  - Added `overscroll-behavior-y: contain` and `touch-action: pan-y` on `.sheet-scroll` while keeping `html`/`body`/`#root` unlocked (`min-height: 100dvh`) and horizontal strips using `overflow-x: auto; overflow-y: hidden; touch-action: pan-x pan-y;`.
  - Updated **About / Credits** in `SettingsSheet.jsx` with official attribution for **TMDB**, **OMDb**, and **TVmaze**.

- [x] **Phase 5 — Google Play–Ready Signed `.aab` (API 36), 16 KB Check & Easy Download:**
  - Verified `capacitor.config.json` (`webDir: "dist"`, kept `appId: "com.flimora.app"` to match existing Firebase `google-services.json` registration — rename only after adding a new package in Firebase Console).
  - Verified `android/variables.gradle` (`compileSdkVersion = 36`, `targetSdkVersion = 36`) and zero broad storage permissions in `AndroidManifest.xml` (`INTERNET` only).
  - Updated `android/app/build.gradle`: bumped `versionCode 2` / `versionName "1.1.0"`, added 64-bit `abiFilters`, set `packagingOptions { jniLibs { useLegacyPackaging = false } }` for **16 KB page-size alignment**, and configured `signingConfigs.release` reading strictly from environment variables.
  - Added `.github/workflows/build-aab.yml` (Node 20, Java 21 Temurin, Android SDK 36, `workflow_dispatch` + `v*` tags) to decode `KEYSTORE_BASE64`, build signed `app-release.aab` + optional `app-debug.apk`, upload artifacts, and publish GitHub Releases via `softprops/action-gh-release@v2`.
  - **Required GitHub Secrets for signed AAB:** `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.

- [x] **Phase 6 — Play Store Testing & Upload Checklist:**
  - Created `PLAY_STORE_CHECKLIST.md` covering keystore creation command, 4 GitHub Secrets, `.aab` download steps (Actions Artifacts & Releases), Internal/Closed testing tracks, Store Listing assets, Privacy Policy / Data Safety / App Access compliance, and TMDB/OMDb/TVmaze credits.
  - **GitHub Actions URL:** `https://github.com/Sameerpokharel100/flimora-app/actions/workflows/build-aab.yml`

## Optional Follow-up From User
- Share the `welcome.mp4` Google Drive file (`1kSmVpZGBinhF7sOzbIfF0DovIsQAT0oX`) as "Anyone with the link" or upload the actual animated `.gif`/`.mp4` (the attached `.jpg` is byte-for-byte identical to the existing single-frame `public/brand/welcome-ribbon-frame.jpg`).
- Add `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` to GitHub Secrets before running `build-aab.yml`.
- Add `VITE_FIREBASE_APP_ID` (`1:980002112583:web:...`) to GitHub Secrets (optional) for full Web App Analytics linkage.
- Optionally add `OMDB_API_KEY` and `RAPIDAPI_KEY` to GitHub Secrets for ratings & streaming deep links.
- Verify in Firebase Console that **Email/Password** is enabled under *Authentication → Sign-in method* and Firestore rules from `firestore.rules` are deployed.

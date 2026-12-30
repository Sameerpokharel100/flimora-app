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
- [x] **Brand Assets & PWA Icons:** Saved uploaded app icon + welcome light-trail frame and generated `assets/icon.png` (1024×1024), `icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, `favicon-64.png`.
- [x] **GitHub Actions Secrets Configured** (encrypted, never committed): `TMDB_READ_TOKEN`, `TMDB_API_KEY`, `ANDROID_DEBUG_KEYSTORE_BASE64`, `GOOGLE_SERVICES_JSON_BASE64`.
- [x] **Fixed Android Debug Keystore Generated** (outside repo at `/home/antigravity/.android/flimora-debug.keystore`):
  - **SHA-1:** `05:54:8D:26:F5:C1:58:1D:58:92:DB:9D:01:69:FF:5A:5F:91:8A:DC` (verified inside uploaded `google-services.json`!)
  - **SHA-256:** `C1:58:93:9E:9D:E4:8A:B3:20:47:9F:70:A4:B1:39:43:8F:E4:4E:68:14:DB:73:FF:6E:56:45:9D:C8:A7:5C:77`
- [x] **Phase 2 Complete — Firebase Auth & Cloud Firestore:**
  - `src/firebase/client.js` (real Google Sign-In via `@capacitor-firebase/authentication` on Android + popup/redirect on Web, Email/Password Sign In/Up, Forgot Password, Email Verification notice, password show/hide toggle)
  - `src/firebase/library.js` & `firestore.rules` (Watchlist, Favorites, Watched History, Saved Filter Presets under `users/{uid}`)
- [x] **Phase 3 Complete — Obsidian Cinema UI & Smart Filter Studio:**
  - `#0A0A0F` glassmorphism + violet/magenta neon accents (`src/styles.css`, vanilla CSS)
  - Animated `WelcomeSplash` using user's uploaded glowing ribbon & icon
  - Loads strictly from `public/data/releases.json` (zero API keys needed by end users)
  - `FilterStudio`: Dual-handle **Year Range Slider (2020–2027)** + 12 quick chips, horizontal Platform Strip with official TMDB `logo_path` images, multi-select Genres / Languages / Release Status, Media Type, Min Rating Slider, Sort, live `Show X Titles` CTA, Reset All, Save Preset
  - Strict mobile scroll fix (`min-height: 100dvh`, never locking `overflow: hidden` on `html/body/#root`, `overflow-x: auto; overflow-y: hidden; touch-action: pan-x pan-y;` on horizontal strips)
  - `SettingsSheet`: Account info, resend verification, CSV download, saved presets, official TMDB attribution notice + link
  - Verified clean production build (`npm run build` passed in 5.61s)

## In Progress
- [ ] **Phase 4 — Capacitor Android API 36 & GitHub Actions Workflows:** Configure `capacitor.config.json`, run `npx cap add android`, set `compileSdkVersion = 36` & `targetSdkVersion = 36`, generate launcher icons from `assets/icon.png`, add `.github/workflows/update_movies.yml` and `.github/workflows/build-apk.yml`, verify CI build!

## Optional Follow-up From User
- Paste `VITE_FIREBASE_APP_ID` (`1:980002112583:web:...`) from Firebase Console Web app settings if you want full Web App Analytics linkage.
- Confirm in Firebase Console that **Google** and **Email/Password** are enabled under *Authentication → Sign-in method* and Firestore rules from `firestore.rules` are deployed.
- If you want an `.mp4` welcoming video instead of the animated ribbon frame, attach the `.mp4` anytime.

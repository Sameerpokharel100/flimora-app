# Flimora — Movie & TV Release Tracker

Production-ready **Movie & TV Release Tracker** (Web, PWA, and Capacitor Android API 36) built with an **Obsidian Cinema** aesthetic (`#0A0A0F`, glassmorphism, violet/magenta neon accents).

## Highlights
- **Strictly Real TMDB Data (2020–2027):** Bundled `public/data/tmdb_catalog.csv` (19 columns) and `public/data/releases.json` generated directly from that CSV — **1,260 unique real movies & TV series** with zero API key needed by end users.
- **Firebase Authentication & Cloud Firestore:** Real Google (Gmail) Sign-In (`@capacitor-firebase/authentication` + Web popup/redirect), Email/Password Auth (Sign Up, Sign In, Forgot Password, Email Verification), and real-time Cloud Firestore sync under `users/{uid}` for Watchlist, Favorites, Watched History, and Saved Filter Presets.
- **Smart Filter Studio:** Dual-handle Year Range Slider (2020–2027), 12 quick year chips, horizontal Platform Strip using official TMDB `logo_path` images, multi-select Genres / Languages / Release Status, Media Type, Min Rating Slider, Sort, live `Show X Titles` button, removable active chips, Reset All, and Save Preset.
- **Mobile Scroll Safe:** Uses `min-height: 100dvh` and `touch-action: pan-x pan-y` on horizontal strips.
- **Google Play Ready (Android API 36):** Capacitor 7 configured with `compileSdkVersion = 36` & `targetSdkVersion = 36`.
- **Automated GitHub Actions:**
  - `.github/workflows/update_movies.yml` — daily TMDB catalog refresh using repository secrets.
  - `.github/workflows/build-apk.yml` — builds and uploads `flimora-debug-apk` on Node 20, Java 21 Temurin, and Android SDK 36.

## Local Development
```bash
cp .env.example .env
# Fill in TMDB_READ_TOKEN (or TMDB_API_KEY) and VITE_FIREBASE_*
npm install
npm run dev
```

### Refreshing TMDB Data
```bash
python3 fetch_tmdb_csv.py
```

## Security
- `.env` and `android/app/google-services.json` are gitignored and never committed.
- GitHub Actions uses encrypted Repository Secrets (`TMDB_READ_TOKEN`, `TMDB_API_KEY`, `GOOGLE_SERVICES_JSON_BASE64`, `ANDROID_DEBUG_KEYSTORE_BASE64`, optional `VITE_FIREBASE_APP_ID`).

## Data Attribution
This product uses the TMDB API but is not endorsed or certified by TMDB. Data, images, and watch provider logos are provided by [The Movie Database (TMDB)](https://www.themoviedb.org/).

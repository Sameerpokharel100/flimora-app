# Flimora — Google Play Store Testing & Upload Checklist

This checklist covers everything needed to download your signed API 36 `.aab`, test on real Android phones, and publish **Flimora** to Google Play Console.

---

## 1. Required GitHub Actions Secrets (Before Building Signed `.aab`)

Add these 4 encrypted secrets under **GitHub → Repo → Settings → Secrets and variables → Actions**:

- `KEYSTORE_BASE64`
- `KEYSTORE_PASSWORD`
- `KEY_ALIAS`
- `KEY_PASSWORD`

### One-line command to create & base64-encode a release keystore (run locally, NEVER commit `.jks`!)
```bash
keytool -genkeypair -v -keystore flimora-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias flimora && base64 -w 0 flimora-release.jks > flimora-release.jks.b64
```
*(Store `flimora-release.jks` and your passwords safely in a password manager — losing your upload key blocks future updates unless you request a reset in Play Console.)*

Existing Firebase/catalog secrets already noted in `PROGRESS.md`:
- `TMDB_READ_TOKEN`, `TMDB_API_KEY` (required for catalog updates)
- `OMDB_API_KEY` (optional — IMDb / Rotten Tomatoes / Metacritic)
- `RAPIDAPI_KEY` (optional — Movie of the Night Streaming Availability deep links)
- `GOOGLE_SERVICES_JSON_BASE64` (required — currently bound to package `com.flimora.app`)
- `ANDROID_DEBUG_KEYSTORE_BASE64` (debug APK builds)
- `VITE_FIREBASE_APP_ID` (optional — full web analytics linkage)

> **Package ID & Trademark Note:** Current `applicationId` is `com.flimora.app` to match the existing Firebase `google-services.json`. Before publishing, consider renaming to a distinct ID (e.g., `com.greensoft.flimora`) and registering that new package in Firebase Console + updating `GOOGLE_SERVICES_JSON_BASE64` to avoid any trademark confusion with Wondershare Filmora.

---

## 2. How to Build & Download `app-release.aab`

1. Go to **GitHub Actions**:  
   `https://github.com/Sameerpokharel100/flimora-app/actions/workflows/build-aab.yml`
2. Click **Run workflow** on branch `main`:
   - Optionally check **Also build app-debug.apk** for quick direct phone testing.
   - Optionally check **Publish app-release.aab to a GitHub Release** (or push a version tag like `git tag v1.1.0 && git push origin v1.1.0`).
3. Download `app-release.aab`:
   - **From Actions Artifacts:** Open the finished run → **Artifacts** → download **`flimora-release-aab`** → unzip to get `app-release.aab`.
   - **From GitHub Releases (one-click link):** `https://github.com/Sameerpokharel100/flimora-app/releases` → download `app-release.aab` directly to share with your Play Console uploader.

### Technical Compliance Verified
- `compileSdkVersion = 36`, `targetSdkVersion = 36` (Android 16)
- `versionCode = 2`, `versionName = "1.1.0"` (increment `versionCode` on every Play Console upload!)
- 64-bit ABIs enabled (`arm64-v8a`, `x86_64`, plus `armeabi-v7a`)
- `packagingOptions { jniLibs { useLegacyPackaging = false } }` for **16 KB page-size alignment** (mandatory for Android 15+ updates starting Feb 1, 2027)
- Permissions: `android.permission.INTERNET` ONLY (zero broad device storage permissions)

---

## 3. Testing Tracks (Recommended Rollout)

1. **Internal testing** *(first — fast phone verification, up to 100 testers)*:
   - Upload `app-release.aab` → Roll out to Internal testing.
   - Copy the opt-in link, install from Google Play on your Android phone, and test:
     - Welcome splash (`welcome.mp4` / fallback + **Get Started** / **Skip** + replay in Settings)
     - Create Account, Email/Password Sign In, Forgot Password, Log Out, persistence across restart
     - Watchlist, Favorites, Watched History, and Saved Filter Presets syncing via Firestore
     - Smart Filter Studio (2020–2027 dual-handle slider, platform strip logos, horizontal chip scrolling, mobile vertical scroll)
     - Title modal trailers, TMDB/IMDb links, and Settings **About / Credits**
2. **Closed testing** *(if required by Google Play for new personal developer accounts)*:
   - Recruit the required minimum opted-in testers (currently 12+ testers for 14 continuous days on new personal accounts).
   - Fix any reported issues, bump `versionCode`, rebuild `.aab`, and promote.
3. **Production**:
   - Complete all store listing & policy forms below, then submit for review.

---

## 4. Store Listing Assets Checklist

- [ ] **App Icon:** `512 × 512` PNG (32-bit, no transparency issues; see `public/icons/icon-512.png`)
- [ ] **Feature Graphic:** `1024 × 500` PNG/JPG (Obsidian Cinema dark theme `#0A0A0F`)
- [ ] **Phone Screenshots:** 2–8 screenshots (`16:9` or `9:16`, min 320px, max 3840px):
  1. Welcome / Obsidian Cinema splash
  2. Discover feed with real posters & platform badges
  3. Smart Filter Studio (year slider 2020–2027, platforms, genres, languages)
  4. Title detail modal (trailer, ratings, streaming providers)
  5. Watchlist / Favorites / Watched tabs
- [ ] **Short Description** (≤ 80 chars) — clearly describes a **movie & TV release tracker** (NOT a video editor; distinct from Wondershare Filmora!)
  - Example: `Track real movie & TV releases (2020–2027) across theaters and streaming.`
- [ ] **Full Description** (≤ 4,000 chars) — explain discovery, platform filtering, personal watchlists, and include non-endorsement notice for TMDB.
- [ ] **Category:** Entertainment

---

## 5. Google Play Compliance Forms

- [ ] **Privacy Policy URL:** Required public HTTPS URL explaining:
  - What data is collected: Email address & optional display name (Firebase Authentication), Watchlist/Favorites/Watched/Filter Presets (Cloud Firestore under `users/{uid}`).
  - No ads, no selling personal data, no broad storage/camera/location access.
  - How users can delete their account & associated data (include contact email).
- [ ] **Data safety form:**
  - Data collected: **Personal info → Name, Email address** (Account management, App functionality)
  - **App activity / User content:** Watchlist, Favorites, Watched items, Filter Presets synced to Firestore (App functionality)
  - **Encrypted in transit:** Yes (HTTPS / TLS via Firebase)
  - **Users can request deletion:** Yes
  - **Data shared with third parties for ads/tracking:** No
  - **Ads:** No ads
- [ ] **Content Rating (IARC questionnaire):** Complete questionnaire honestly (note movie/TV posters, synopses, and embedded YouTube trailers — not a streaming piracy app).
- [ ] **Target Audience:** Recommended **13+** or **16+/18+** (movie/TV database contains PG-13/R-rated release metadata).
- [ ] **App access (Demo Account for Google Reviewers):**
  - Provide a working test **Email** and **Password** created inside Flimora's Firebase Auth so Play reviewers can sign in past the login gate and inspect the full app.
  - Verify the demo account stays active and is NOT blocked by 2FA or email-verification lockouts.

---

## 6. Required Data Source Attribution Credits

Confirm these remain visible inside the app (**Settings → About / Credits**) and store description where appropriate:
- **TMDB (The Movie Database):** *"This product uses the TMDB API but is not endorsed or certified by TMDB."* — https://www.themoviedb.org/
- **OMDb API:** External IMDb, Rotten Tomatoes, and Metacritic ratings (when enriched) — https://www.omdbapi.com/
- **TVmaze:** TV broadcast schedules and episode air dates — https://www.tvmaze.com/

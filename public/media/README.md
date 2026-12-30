# Welcome Media Assets

Place your welcome screen media files in this directory so Vite copies them into `dist/media/` and Capacitor bundles them inside the Android `.aab` / `.apk`:

- `welcome.mp4` — primary welcome video (recommended: H.264/MP4, muted, looped, < 10 MB for fast app launch).
- `welcome.gif` — optional fallback GIF used automatically if `welcome.mp4` fails to load or play inside WebView.

If neither file is present, Flimora gracefully falls back to the bundled Obsidian Cinema animated logo screen.

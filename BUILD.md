# 🛠 Build & Release Pipeline

This repository builds an **Android APK** and a **portable Windows EXE** entirely in GitHub Actions.
Nothing has to be installed on the developer's PC, and build outputs are never committed.

Workflow: [`.github/workflows/build-release.yml`](.github/workflows/build-release.yml)

---

## What happens on every commit to `main`

```
push / merge to main
        │
        ▼
┌────────────────────┐
│ 1. Calculate version│  latest git tag → semver bump
└─────────┬──────────┘
          │
   ┌──────┴───────┐
   ▼              ▼
┌─────────────┐  ┌──────────────────┐
│ 2. Android  │  │ 3. Windows EXE   │
│ Capacitor + │  │ Electron +       │
│ Gradle      │  │ electron-builder │
└──────┬──────┘  └────────┬─────────┘
       └───────┬──────────┘
               ▼
     ┌────────────────────┐
     │ 4. GitHub Release  │
     │ APK + EXE + SHA256 │
     │ auto notes + tag   │
     └────────────────────┘
```

The release is published at:
`https://github.com/yasinULLAH/myMadrasaApp/releases`

Fixed asset names make permanent download links possible:
- `releases/latest/download/MadrasaManagement.apk`
- `releases/latest/download/MadrasaManagement-Portable.exe`

---

## Versioning

Versions are derived from the newest `v*` git tag and the commits since that tag:

| Commit contains | Bump |
|---|---|
| `BREAKING CHANGE:` or `feat!:` / `fix!:` | major |
| `feat:` | minor |
| anything else (`fix:`, `docs:`, `ci:`, …) | patch |
| first release ever | `1.0.0` |

The Android `versionCode` is `major * 10000 + minor * 100 + patch`
(for example `1.4.2` → `10402`).

The tag and the release are created only after **both** builds succeed. The workflow runs
serially (`concurrency`), so two pushes cannot publish the same version.

---

## Offline asset vendoring

`scripts/prepare-web.mjs` creates `dist/www`:

1. Copies the app files (`index.html`, `hifz*.js`, icons, manifest, …).
2. Downloads every CDN dependency into `dist/www/vendor/` (including Font Awesome webfonts).
3. Rewrites `index.html` to use only local paths.
4. Removes online-only tags (Google Identity Services, Google Fonts preconnect, service worker).
5. Injects the version/build date and writes third-party licence notices.
6. **Fails the build** if any remote asset is still referenced or a local file is missing.

That folder is what both the APK and the EXE load. The packaged app therefore works with the
network completely disabled.

---

## Android build details

- **Capacitor 6** wraps the web build into a native WebView project.
- `npx cap add android` generates `android/` in CI (not committed).
- `npx @capacitor/assets generate` creates the launcher icon and splash screen from
  `assets/logo.png`.
- `scripts/patch-android.mjs` applies:
  - `versionName` / `versionCode` from `package.json`
  - release signing configuration
  - immersive fullscreen (`SYSTEM_UI_FLAG_IMMERSIVE_STICKY`)
  - Urdu launcher label, brand colours, cutout support
- `./gradlew assembleRelease` produces `app-release.apk`.

### Signing key (important for updates)

A stable key is required so Android accepts new APKs as updates. Two options:

1. **Recommended — repository secrets** (used automatically when present):
   - `ANDROID_KEYSTORE_BASE64` — base64 of your `.jks`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`

   ```bash
   base64 -w0 madrasa-release.jks
   ```

2. **Bundled key** — `build-tools/madrasa-release.jks` is committed so the project works
   out of the box. Its password is in `scripts/patch-android.mjs`.
   This is convenient for a personal app, but anyone with repository access can sign an APK
   with it. Rotate to secrets if the app is distributed widely.

> Keep the same key forever. Losing it means users must uninstall the app before installing
> a new version (their data would be lost unless they exported a backup).

---

## Windows EXE details

- **Electron 31** loads `dist/www/index.html` from inside the asar archive.
- `electron/main.cjs`:
  - opens fullscreen, F11 toggles
  - blocks in-app navigation to external sites (opens the default browser instead)
  - stores data in `MadrasaData` next to the portable EXE
  - single-instance lock
- `electron-builder --win portable` creates one self-contained `.exe`.
- Builds are unsigned, so Windows SmartScreen shows a warning on first run.

---

## Local development

```bash
npm install
npm run prepare:web        # creates dist/www and downloads vendor assets
```

Serve the offline build with any static server, for example:

```bash
npx serve dist/www
# or: php -S localhost:8080 -t dist/www
```

Run the desktop shell without packaging (downloads Electron once):

```bash
npx electron .
```

Build the portable EXE locally (optional, ~100 MB in `release/`):

```bash
npm run build:exe
```

Build the APK locally (requires JDK 17 + Android SDK):

```bash
npm run prepare:web
npx cap add android
npx @capacitor/assets generate --android \
  --iconBackgroundColor '#0f4a28' --splashBackgroundColor '#0f4a28'
node scripts/patch-android.mjs
cd android && ./gradlew assembleRelease
```

---

## Release assets

Each release contains:

| File | Purpose |
|---|---|
| `MadrasaManagement.apk` | Latest APK (fixed name for direct links) |
| `MadrasaManagement-<version>.apk` | Versioned APK |
| `MadrasaManagement-Portable.exe` | Latest portable EXE |
| `MadrasaManagement-<version>-Portable.exe` | Versioned EXE |
| `SHA256SUMS.txt` | Integrity hashes |
| `version.json` | Machine-readable version + download URLs |

Release notes are generated from conventional commits by `scripts/release-notes.mjs`.

---

## Files added for the pipeline

```
.github/workflows/build-release.yml   CI: version → APK + EXE → release
capacitor.config.json                 Capacitor app id / web dir
electron/main.cjs                     Desktop shell (fullscreen + portable data)
scripts/prepare-web.mjs               Offline vendoring + HTML rewrite
scripts/patch-android.mjs             Android signing/fullscreen/version patches
scripts/release-notes.mjs             Release body generator
assets/logo.png                       Source for Android icons/splash
build-tools/app-icon.png              Electron window/EXE icon
build-tools/madrasa-release.jks       Default Android signing key
package.json / package-lock.json      Pinned build toolchain
DOWNLOAD.md                           User-facing install guide
```

---

## Manual re-run

Open **Actions → Build & Release (APK + Portable EXE) → Run workflow**.
A manual run on the same commit creates the next patch release.

# 📥 Download & Install — Madrasa Management System

**مدرسہ مینجمنٹ سسٹم — ڈاؤن لوڈ اور انسٹالیشن**

Every commit to `main` is automatically built by GitHub Actions and published as a new release.
Both downloads are **fully offline** — the app never needs an internet connection for its core
features. Optional Google Drive backup is the only feature that uses the internet.

---

## ⬇️ Direct download links (always the newest version)

| Platform | Download | Requirements |
|---|---|---|
| **Android APK** | **[⬇ MadrasaManagement.apk](https://github.com/yasinULLAH/myMadrasaApp/releases/latest/download/MadrasaManagement.apk)** | Android 7.0+ |
| **Windows Portable EXE** | **[⬇ MadrasaManagement-Portable.exe](https://github.com/yasinULLAH/myMadrasaApp/releases/latest/download/MadrasaManagement-Portable.exe)** | Windows 10 / 11 (64-bit) |
| **All releases & version history** | [github.com/yasinULLAH/myMadrasaApp/releases](https://github.com/yasinULLAH/myMadrasaApp/releases) | — |
| **Checksums** | [SHA256SUMS.txt](https://github.com/yasinULLAH/myMadrasaApp/releases/latest/download/SHA256SUMS.txt) | — |
| **Version manifest** | [version.json](https://github.com/yasinULLAH/myMadrasaApp/releases/latest/download/version.json) | — |

> The links above always point to the latest published release, so they can be shared safely.
> Each release also contains versioned copies such as `MadrasaManagement-1.4.2.apk`.

---

## 🤖 Android APK

1. Download **`MadrasaManagement.apk`** on your phone.
2. Open the downloaded file. If Android asks, allow **Install unknown apps** for the browser or file manager you used.
3. Tap **Install**.
4. Launch **مدرسہ مینجمنٹ سسٹم** from the home screen. It opens in fullscreen.
5. Sign in with the demo account `admin` / `admin@123` (change it in **Settings**).

### Updating
- Download the new APK and install it over the old one. Your data is kept.
- Releases are signed with the same key, so Android accepts them as updates.
- If you previously installed the old standalone APK (`Madrasa management app apk installer.apk`), it may have a different signature. Export a backup from **Settings → Data**, uninstall the old app once, then install the new APK and import the backup.

### Where is my data stored?
Inside the app's private storage (Android WebView IndexedDB). Use **Settings → Data Backup** to export a ZIP regularly. No account or server is required.

---

## 🖥️ Windows Portable EXE

1. Download **`MadrasaManagement-Portable.exe`**.
2. Put it in a folder where you have write permission (for example `D:\Madrasa` or `Documents\Madrasa`).
3. Double-click it — there is no installer and no admin rights are required.
4. Windows SmartScreen may warn because the build is not code-signed. Choose **More info → Run anyway**.
5. The app opens in fullscreen. Press **F11** to toggle fullscreen.

### Portable data folder
All data is stored in a **`MadrasaData`** folder created next to the EXE:

```
D:\Madrasa\
├── MadrasaManagement-Portable.exe
└── MadrasaData\          ← IndexedDB, browser storage, caches
```

To move the app to another PC or USB drive, copy the EXE **and** the `MadrasaData` folder together.
If the EXE is placed in a read-only location (for example `Program Files`), the app automatically
falls back to `%APPDATA%\Madrasa Management`.

### Updating
Replace the old EXE with the new one. Keep the `MadrasaData` folder in the same place.

---

## 📴 Offline behaviour

| Feature | Offline |
|---|---|
| Login, students, teachers, classes | ✅ |
| Fees, salary, expenses, fines, donations | ✅ |
| Hifz, attendance, exams, timetable | ✅ |
| Library, hostel, inventory, certificates | ✅ |
| Reports, printing, PDF export | ✅ |
| Backup / restore to a ZIP file | ✅ |
| Google Drive sync (optional) | ❌ needs internet |
| Google sign-in button | ❌ needs internet |

All CDN libraries (Bootstrap, jQuery, DataTables, Chart.js, Font Awesome, etc.) are downloaded
and bundled into the APK/EXE at build time. The packaged app makes **zero external requests**
during normal use.

---

## ✅ Verify your download

```powershell
Get-FileHash .\MadrasaManagement.apk -Algorithm SHA256
Get-FileHash .\MadrasaManagement-Portable.exe -Algorithm SHA256
```

Compare the output with the values in `SHA256SUMS.txt` from the same release.

---

## 🆘 Troubleshooting

| Problem | Fix |
|---|---|
| Android says “App not installed” | Uninstall the old version once (export a backup first), then install again. |
| “Blocked by Play Protect” | Tap **More details → Install anyway**. The APK is not distributed through Play Store. |
| Windows SmartScreen warning | **More info → Run anyway**. The EXE is unsigned. |
| Exe does not save data | Move it out of `Program Files`; it needs write access for `MadrasaData`. |
| Blank window on Windows | Make sure you extracted/downloaded the full EXE and did not rename the `MadrasaData` folder while the app was running. |
| Forgot password | Use another admin account, or restore a backup ZIP from the login screen. |

---

**Bannu Software Solutions** · Yasin Ullah · WhatsApp **03361593533** · [www.yasinbss.com](https://www.yasinbss.com)

#!/usr/bin/env node
/*
 * Generates the GitHub Release body.
 * Reads history between PREV_TAG and HEAD and groups conventional commits.
 */
import { execFileSync } from 'node:child_process';

const VERSION = process.env.VERSION || '0.0.0';
const PREV_TAG = process.env.PREV_TAG || '';
const REPO = process.env.GITHUB_REPOSITORY || 'yasinULLAH/myMadrasaApp';
const RELEASE_URL = `https://github.com/${REPO}/releases/tag/v${VERSION}`;
const LATEST = `https://github.com/${REPO}/releases/latest/download`;

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

let log = '';
try {
  const range = PREV_TAG ? `${PREV_TAG}..HEAD` : 'HEAD';
  log = git(['log', range, '--pretty=format:%h%x1f%s%x1f%an', '--no-merges']);
} catch {
  log = '';
}

const commits = log
  .split('\n')
  .filter(Boolean)
  .map(line => {
    const [hash, subject, author] = line.split('\x1f');
    return { hash, subject, author };
  });

const groups = [
  { title: '✨ New features', keys: ['feat'] },
  { title: '🐞 Bug fixes', keys: ['fix', 'hotfix'] },
  { title: '⚡ Improvements', keys: ['perf', 'refactor', 'style', 'ui', 'ux'] },
  { title: '🧪 Tests & quality', keys: ['test', 'lint'] },
  { title: '📝 Documentation', keys: ['docs'] },
  { title: '🤖 Build & CI', keys: ['ci', 'build', 'chore'] },
  { title: '🔧 Other changes', keys: [] },
];

const parsed = commits.map(c => {
  const m = c.subject.match(/^([a-zA-Z]+)(?:\(([^)]*)\))?(!)?:\s*(.*)$/);
  return {
    ...c,
    type: m ? m[1].toLowerCase() : '',
    scope: m ? (m[2] || '') : '',
    breaking: Boolean(m && m[3]),
    text: m ? m[4] : c.subject,
  };
});

const breaking = parsed.filter(c => c.breaking || /BREAKING[ -]CHANGE/i.test(c.subject));
const used = new Set();
const parts = [];

for (const group of groups) {
  let items;
  if (group.keys.length === 0) {
    items = parsed.filter(c => !used.has(c.hash));
  } else {
    items = parsed.filter(c => group.keys.includes(c.type) && !used.has(c.hash));
  }
  if (!items.length) continue;
  items.forEach(c => used.add(c.hash));
  parts.push(
    `### ${group.title}\n\n` +
    items.map(c => {
      const scope = c.scope ? `**${c.scope}:** ` : '';
      const badge = c.breaking ? ' **⚠ BREAKING**' : '';
      return `- ${scope}${c.text.replace(/\|/g, '\\|')} ([\`${c.hash}\`](https://github.com/${REPO}/commit/${c.hash})) — ${c.author}`;
    }).join('\n')
  );
}

if (!parts.length) {
  parts.push('### Changes\n\n- Maintenance release with the latest app code and dependencies.');
}

const breakingSection = breaking.length
  ? `\n> [!WARNING]\n> **Breaking changes in this release**\n>\n${breaking.map(c => `> - ${c.text}`).join('\n')}\n`
  : '';

const notes = `# Madrasa Management System v${VERSION}

**Bannu Software Solutions — by Yasin Ullah**  
A complete, offline-first, Urdu (RTL) management system for madrasas and Islamic schools.

${breakingSection}
## 📥 Download

| Platform | Direct download | Notes |
|---|---|---|
| **Android APK** | [MadrasaManagement.apk](${LATEST}/MadrasaManagement.apk) | Android 7.0+ · installs over older releases |
| **Windows Portable EXE** | [MadrasaManagement-Portable.exe](${LATEST}/MadrasaManagement-Portable.exe) | Windows 10/11 x64 · no installation required |
| All files & checksums | [Release assets](${RELEASE_URL}) | Includes versioned filenames and \`SHA256SUMS.txt\` |

> Both builds are **fully offline**. All app data (IndexedDB) stays on the device.
> The portable EXE stores its data in a \`MadrasaData\` folder next to the executable.

### Install — Android
1. Download \`MadrasaManagement.apk\`.
2. Open the file and allow **Install unknown apps** for your browser/file manager if asked.
3. Launch **مدرسہ مینجمنٹ سسٹم** from the home screen.
4. Default demo login: \`admin\` / \`admin@123\`.

### Install — Windows
1. Download \`MadrasaManagement-Portable.exe\`.
2. Run it directly — no installer, no admin rights.
3. If SmartScreen appears, choose **More info → Run anyway** (the build is not code-signed).
4. Press **F11** to toggle fullscreen.

## 🛠 What's changed

${parts.join('\n\n')}

## 🔐 Integrity

Verify downloads with \`SHA256SUMS.txt\`:

\`\`\`powershell
Get-FileHash .\\MadrasaManagement.apk -Algorithm SHA256
Get-FileHash .\\MadrasaManagement-Portable.exe -Algorithm SHA256
\`\`\`

\`\`\`bash
sha256sum -c SHA256SUMS.txt
\`\`\`

## 🧾 Build information

- Version: **${VERSION}**
- Built automatically by **GitHub Actions** on every commit to \`main\`.
- Web runtime: Chromium WebView (Android) / Electron (Windows)
- Data: local IndexedDB only; optional Google Drive backup needs internet.
- Full source and build instructions: [BUILD.md](https://github.com/${REPO}/blob/main/BUILD.md)

---

**Bannu Software Solutions** · Yasin Ullah · WhatsApp 03361593533 · [www.yasinbss.com](https://www.yasinbss.com)
`;

process.stdout.write(notes);

#!/usr/bin/env node
/*
 * Builds dist/www: a 100% offline copy of the app.
 *
 * - copies every local app file
 * - downloads all CDN dependencies into dist/www/vendor
 * - rewrites index.html to point at the local copies
 * - removes online-only scripts (Google Identity Services, service worker,
 *   Google Fonts preconnects) that are not needed inside the packaged app
 * - embeds the release version in the page and in manifest.json
 *
 * Usage: node scripts/prepare-web.mjs [--out dist/www]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const args = process.argv.slice(2);
const outArg = args.indexOf('--out');
const OUT = path.resolve(ROOT, outArg >= 0 ? args[outArg + 1] : 'dist/www');
const VERSION = process.env.APP_VERSION || pkg.version;
const BUILD_DATE = new Date().toISOString();

const REMOTE_ASSETS = [
  // CSS
  ['https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css', 'vendor/bootstrap/bootstrap.min.css'],
  ['https://cdn.datatables.net/1.13.8/css/dataTables.bootstrap5.min.css', 'vendor/datatables/dataTables.bootstrap5.min.css'],
  ['https://cdn.datatables.net/responsive/2.5.0/css/responsive.bootstrap5.min.css', 'vendor/datatables/responsive.bootstrap5.min.css'],
  ['https://cdn.jsdelivr.net/npm/sweetalert2@11.26.26/dist/sweetalert2.min.css', 'vendor/sweetalert2/sweetalert2.min.css'],
  ['https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css', 'vendor/animate.css/animate.min.css'],
  ['https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/css/select2.min.css', 'vendor/select2/select2.min.css'],
  ['https://cdn.jsdelivr.net/npm/select2-bootstrap-5-theme@1.3.0/dist/select2-bootstrap-5-theme.min.css', 'vendor/select2/select2-bootstrap-5-theme.min.css'],
  ['https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css', 'vendor/font-awesome/css/all.min.css'],
  ['https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.css', 'vendor/flatpickr/flatpickr.min.css'],
  ['https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/plugins/monthSelect/style.css', 'vendor/flatpickr/monthSelect/style.css'],
  // JavaScript
  ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'vendor/jszip/jszip.min.js'],
  ['https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js', 'vendor/jquery/jquery.min.js'],
  ['https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js', 'vendor/bootstrap/bootstrap.bundle.min.js'],
  ['https://cdn.datatables.net/1.13.8/js/jquery.dataTables.min.js', 'vendor/datatables/jquery.dataTables.min.js'],
  ['https://cdn.datatables.net/1.13.8/js/dataTables.bootstrap5.min.js', 'vendor/datatables/dataTables.bootstrap5.min.js'],
  ['https://cdn.datatables.net/responsive/2.5.0/js/dataTables.responsive.min.js', 'vendor/datatables/dataTables.responsive.min.js'],
  ['https://cdn.datatables.net/responsive/2.5.0/js/responsive.bootstrap5.min.js', 'vendor/datatables/responsive.bootstrap5.min.js'],
  ['https://cdn.jsdelivr.net/npm/sweetalert2@11.26.26/dist/sweetalert2.all.min.js', 'vendor/sweetalert2/sweetalert2.all.min.js'],
  ['https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/js/select2.min.js', 'vendor/select2/select2.min.js'],
  ['https://cdn.jsdelivr.net/npm/chart.js@4.4.2/dist/chart.umd.min.js', 'vendor/chart.js/chart.umd.min.js'],
  ['https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js', 'vendor/html2pdf/html2pdf.bundle.min.js'],
  ['https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/flatpickr.min.js', 'vendor/flatpickr/flatpickr.min.js'],
  ['https://cdn.jsdelivr.net/npm/flatpickr@4.6.13/dist/plugins/monthSelect/index.js', 'vendor/flatpickr/monthSelect/index.js'],
];

const COPY_FILES = [
  'index.html',
  'manifest.json',
  'favicon.ico',
  'apple-touch-icon.png',
  'offline.html',
  'hifz.js',
  'hifz2.js',
  'hifz3.js',
  'pwa-register.js',
  'sw.js',
  'icon-72.png',
  'icon-96.png',
  'icon-128.png',
  'icon-144.png',
  'icon-152.png',
  'icon-192.png',
  'icon-384.png',
  'icon-512.png',
  'icon-maskable-192.png',
  'icon-maskable-512.png',
];

const NO_PHOTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="No photo">
  <rect width="120" height="120" rx="18" fill="#e8f5ee"/>
  <circle cx="60" cy="46" r="20" fill="#9fc6ae"/>
  <path d="M24 108c2-22 18-34 36-34s34 12 36 34z" fill="#9fc6ae"/>
</svg>`;

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchBuffer(url, attempt = 1) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; MadrasaBuild/1.0)' },
      signal: AbortSignal.timeout(45000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    if (attempt >= 4) throw new Error(`Failed to download ${url}: ${err.message}`);
    await sleep(400 * attempt);
    return fetchBuffer(url, attempt + 1);
  }
}

async function downloadTo(url, localRel) {
  const dest = path.join(OUT, localRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const data = await fetchBuffer(url);
  fs.writeFileSync(dest, data);
  return data.length;
}

/**
 * Download a stylesheet and every asset it references (fonts, images) while
 * keeping the relative layout intact (Font Awesome expects ../webfonts/...).
 */
async function downloadCss(url, localRel) {
  let css = (await fetchBuffer(url)).toString('utf8');
  const localDir = path.posix.dirname(localRel.replace(/\\/g, '/'));
  const urlRe = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
  const refs = new Map();

  for (const match of css.matchAll(urlRe)) {
    const raw = match[2].trim();
    if (!raw || raw.startsWith('data:') || raw.startsWith('#') || raw.startsWith('blob:')) continue;
    if (/^(?:[a-z]+:)?\/\//i.test(raw)) continue; // no absolute external refs in these stylesheets
    try {
      const abs = new URL(raw, url);
      const cleanRef = decodeURIComponent(raw.split(/[?#]/)[0]);
      const localRef = path.posix.normalize(
        path.posix.join(localDir, cleanRef.startsWith('/') ? cleanRef.slice(1) : cleanRef)
      );
      refs.set(raw, { abs: abs.origin + abs.pathname, localRef });
    } catch {
      /* ignore malformed url() */
    }
  }

  for (const [raw, info] of refs) {
    const ext = path.posix.extname(info.localRef) || '.bin';
    const localRef = ext ? info.localRef : info.localRef + '.bin';
    await downloadTo(info.abs, localRef);
    css = css.split(raw).join(path.posix.relative(localDir, localRef));
  }

  const dest = path.join(OUT, localRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, css);
  return css.length;
}

function rewriteHtml(html) {
  // Longest URL first: avoids a short URL (for example ".../sweetalert2@11")
  // matching the prefix of a longer one before it was replaced.
  const replacements = [...REMOTE_ASSETS].sort((a, b) => b[0].length - a[0].length);
  for (const [remote, local] of replacements) {
    html = html.split(remote).join(local);
  }

  // Online-only pieces: not usable inside a packaged offline app.
  html = html.replace(/[ \t]*<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/gi, '');
  html = html.replace(/[ \t]*<script\b[^>]*accounts\.google\.com\/gsi\/client[^>]*>\s*<\/script>\s*/gi, '');
  html = html.replace(/[ \t]*<script\b[^>]*pwa-register\.js[^>]*>\s*<\/script>\s*/gi, '');
  html = html.replace(/https:\/\/via\.placeholder\.com\/80\?text=No\+Photo/g, 'vendor/no-photo.svg');

  // Keep the packaged app on a single, explicit origin.
  html = html.replace(/<meta name="theme-color" content="[^"]*"/i, '<meta name="theme-color" content="#1a6b3c"');
  html = html.replace(
    /<\/head>/i,
    `  <meta name="app-version" content="${VERSION}" />\n  <meta name="app-build-date" content="${BUILD_DATE}" />\n  <meta name="app-packaged" content="true" />\n</head>`
  );
  return html;
}

function verify(html) {
  const problems = [];
  const remoteLeft = [...html.matchAll(/(?:src|href)=["'](https?:\/\/[^"']+)["']/g)]
    .map(m => m[1])
    .filter(u => /cdn|fonts\.(googleapis|gstatic)|accounts\.google|placeholder/i.test(u));
  for (const url of remoteLeft) problems.push(`Remote asset still referenced: ${url}`);
  for (const [, local] of REMOTE_ASSETS) {
    if (!fs.existsSync(path.join(OUT, local))) problems.push(`Missing downloaded asset: ${local}`);
  }
  for (const file of COPY_FILES) {
    if (!fs.existsSync(path.join(OUT, file))) problems.push(`Missing app file: ${file}`);
  }
  if (problems.length) {
    throw new Error('Offline build verification failed:\n  - ' + problems.join('\n  - '));
  }
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  for (const file of COPY_FILES) {
    const src = path.join(ROOT, file);
    if (!fs.existsSync(src)) throw new Error(`Missing source file: ${file}`);
    fs.copyFileSync(src, path.join(OUT, file));
  }

  let downloaded = 0;
  for (const [url, local] of REMOTE_ASSETS) {
    const bytes = local.endsWith('.css') ? await downloadCss(url, local) : await downloadTo(url, local);
    downloaded += bytes;
    process.stdout.write(`  ✓ ${local}\n`);
  }

  const noPhoto = path.join(OUT, 'vendor', 'no-photo.svg');
  fs.mkdirSync(path.dirname(noPhoto), { recursive: true });
  fs.writeFileSync(noPhoto, NO_PHOTO_SVG);

  const indexPath = path.join(OUT, 'index.html');
  const html = rewriteHtml(fs.readFileSync(indexPath, 'utf8'));
  fs.writeFileSync(indexPath, html);

  // Give the manifest the real app metadata and version.
  const manifestPath = path.join(OUT, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.start_url = './index.html';
  manifest.scope = './';
  manifest.version = VERSION;
  manifest.description = manifest.description && manifest.description !== 'A description of the web application.'
    ? manifest.description
    : 'Offline-first Madrasa Management System for students, fees, Hifz, attendance, exams, payroll, hostel and reports.';
  manifest.lang = 'ur';
  manifest.dir = 'rtl';
  manifest.theme_color = '#1a6b3c';
  manifest.background_color = '#f4f7f5';
  manifest.orientation = 'any';
  manifest.display = 'standalone';
  manifest.display_override = ['fullscreen', 'standalone', 'minimal-ui'];
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

  fs.writeFileSync(
    path.join(OUT, 'vendor', 'THIRD-PARTY-NOTICES.txt'),
    [
      'Third-party components bundled with Madrasa Management System',
      '============================================================',
      'Bootstrap 5.3.3                     MIT License',
      'jQuery 3.7.1                        MIT License',
      'DataTables 1.13.8 + Responsive      MIT License',
      'SweetAlert2 11.26.26                MIT License',
      'Select2 4.1.0-rc.0                  MIT License',
      'select2-bootstrap-5-theme 1.3.0     MIT License',
      'Flatpickr 4.6.13                    MIT License',
      'Chart.js 4.4.2                      MIT License',
      'JSZip 3.10.1                        MIT License (dual GPLv3)',
      'html2pdf.js 0.10.1                  MIT License',
      'Animate.css 4.1.1                   MIT License',
      'Font Awesome Free 6.5.0             Icons CC BY 4.0, Fonts SIL OFL 1.1, Code MIT',
      '',
      `App version: ${VERSION}`,
      `Build date:  ${BUILD_DATE}`,
      ''
    ].join('\n')
  );

  verify(html);

  const size = fs.readdirSync(OUT, { recursive: true })
    .map(f => {
      try { return fs.statSync(path.join(OUT, f)).size; } catch { return 0; }
    })
    .reduce((a, b) => a + b, 0);

  console.log(`\nOffline web build ready: ${path.relative(ROOT, OUT)}`);
  console.log(`Version: ${VERSION}`);
  console.log(`Files: ${fs.readdirSync(OUT, { recursive: true }).length}, size: ${(size / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Downloaded CDN payload: ${(downloaded / 1024 / 1024).toFixed(2)} MB`);
  console.log(`SHA256(index.html): ${crypto.createHash('sha256').update(html).digest('hex')}`);
}

main().catch(err => {
  console.error('\nBuild failed:', err.message);
  process.exit(1);
});

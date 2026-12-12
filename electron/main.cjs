/*
 * Madrasa Management System - portable desktop shell
 * ------------------------------------------------
 * Loads the fully offline, vendored web build from dist/www.
 * In the portable build all user data (IndexedDB, backups) is stored in a
 * "MadrasaData" folder next to the .exe, so the whole app stays portable.
 */
'use strict';

const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_ID = 'com.bannusoftware.madrasa';
const isPortable = Boolean(process.env.PORTABLE_EXECUTABLE_DIR);

function configurePortableDataFolder() {
  if (!isPortable) return;
  const dataDir = path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'MadrasaData');
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const probe = path.join(dataDir, '.write-test');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    app.setPath('userData', dataDir);
  } catch (err) {
    // Read-only location (for example Program Files): fall back to AppData.
    console.warn('[Madrasa] Portable data folder is not writable:', err.message);
  }
}

configurePortableDataFolder();
app.setAppUserModelId(APP_ID);

let mainWindow = null;
const gotLock = app.requestSingleInstanceLock();

if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}

function createWindow() {
  const windowIcon = path.join(__dirname, '..', 'build-tools', 'app-icon.png');
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    show: false,
    fullscreen: true,
    fullscreenable: true,
    autoHideMenuBar: true,
    backgroundColor: '#0f4a28',
    title: 'Madrasa Management System',
    icon: fs.existsSync(windowIcon) ? windowIcon : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
      partition: 'persist:madrasa'
    }
  });

  const indexPath = path.join(__dirname, '..', 'dist', 'www', 'index.html');
  if (!fs.existsSync(indexPath)) {
    dialog.showErrorBox(
      'Madrasa Management',
      'The application files are missing (dist/www/index.html). Please re-download the application.'
    );
    app.quit();
    return;
  }

  mainWindow.loadFile(indexPath);

  mainWindow.once('ready-to-show', () => {
    mainWindow.setFullScreen(true);
    mainWindow.show();
    mainWindow.focus();
  });

  // Keep the app self-contained: open external links in the default browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://')) return;
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
  });

  // F11 = fullscreen, Ctrl+R = reload, Ctrl+Shift+I = devtools (dev builds only)
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
      return;
    }
    if (input.control && input.shift && input.key.toLowerCase() === 'i' && !app.isPackaged) {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

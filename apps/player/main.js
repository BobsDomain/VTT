// Tabletop Player: desktop app that connects to a DM's Tabletop server.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
const { checkForUpdates } = require('../shared/update');
const { saveGuide } = require('../shared/guides');
const { openSplash } = require('../shared/splash');

process.on('uncaughtException', (e) => { try { require('electron').dialog.showErrorBox('Tabletop hit a problem', String((e && e.stack) || e)); } catch { /* not ready yet */ } });
app.setName('Tabletop Player'); // own settings folder and single-instance lock, separate from the DM app
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
let win = null;
const connectPage = path.join(__dirname, 'connect.html');

function create() {
  const splash = openSplash('Player', 'Starting…'); // the loading screen (#23); the table has its own while it loads
  win = new BrowserWindow({
    width: 1400, height: 880, minWidth: 900, minHeight: 600,
    title: 'Tabletop', backgroundColor: '#121212', show: false,
    icon: path.join(__dirname, '..', '..', 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  let shown = false;
  // the same start-up window as the DM app stays at least 5 seconds (#32), then the connect screen takes over
  const MIN_SPLASH_MS = 5000;
  setTimeout(() => splash.status('Opening your table…'), 1800);
  setTimeout(() => splash.status('Getting ready to connect…'), 3500);
  const showMain = () => { if (shown || !win || win.isDestroyed()) return; shown = true; setTimeout(() => { if (win.isDestroyed()) return; win.show(); splash.close(0); setTimeout(() => checkForUpdates(win), 4000); }, Math.max(0, MIN_SPLASH_MS - splash.shownFor())); };
  win.once('ready-to-show', showMain);
  setTimeout(showMain, 8000); // slow or odd graphics: show it anyway
  win.on('page-title-updated', (e) => e.preventDefault());
  // Links that open new windows (e.g. a D&D Beyond sheet later) go to the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  // Only ever show the connect page or a Tabletop server's own pages.
  win.webContents.on('will-navigate', (e, url) => {
    const cur = win.webContents.getURL();
    const ok = url.startsWith('file:') || (cur.startsWith('file:') && /^https?:/.test(url)) || (/^https?:/.test(cur) && new URL(url).origin === new URL(cur).origin);
    if (!ok) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); }
  });
  win.loadFile(connectPage);

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Table', submenu: [
      { label: 'Disconnect', accelerator: 'CmdOrCtrl+D', click: () => win.loadFile(connectPage, { query: { left: '1' } }) },
      { type: 'separator' },
      { role: 'quit', label: 'Exit' }
    ] },
    { label: 'View', submenu: [
      { role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' },
      { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' },
      { label: 'Put all panels back in the sidebar', click: () => win && win.webContents.executeJavaScript('window.tabletop && window.tabletop.resetPanels()').catch(() => {}) }, { type: 'separator' },
      { role: 'toggleDevTools' }
    ] },
    { label: 'Help', submenu: [
      { label: 'Check for updates…', click: () => checkForUpdates(win, { manual: true }) },
      { label: 'Download the player guide (PDF)…', click: () => saveGuide(win, 'player') },
      { label: 'Newest player guide online (PDF)', click: () => shell.openExternal('https://github.com/BobsDomain/VTT/releases/latest/download/Tabletop-Player-Guide.pdf') },
      { label: 'Player guide on GitHub', click: () => shell.openExternal('https://github.com/BobsDomain/VTT/blob/HEAD/docs/PLAYER-GUIDE.md') },
      { type: 'separator' },
      { label: `About Tabletop Player ${require("../../package.json").version}`, enabled: false }
    ] }
  ]));
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());

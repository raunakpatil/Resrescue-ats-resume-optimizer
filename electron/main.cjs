const { app, BrowserWindow, shell, nativeTheme, Menu, MenuItem, session } = require('electron')
const path = require('path')
const fs = require('fs')
const { pathToFileURL } = require('url')
const { registerIpcHandlers } = require('./ipc.cjs')
const { secureWebPreferences, hardenSession, guardWebContents, guardAppNavigation } = require('./security.cjs')
const { createCrashLogger } = require('./crashLog.cjs')

const APP_INDEX = path.join(__dirname, '../dist/index.html')
const APP_URL = pathToFileURL(APP_INDEX).href
const openExternal = (url) => shell.openExternal(url)

// Clear all GPU-related caches to prevent crashes after version upgrades
const cacheDirs = ['GPUCache', 'DawnGraphiteCache', 'DawnWebGPUCache'];
const userDataPath = app.getPath('userData');
for (const dir of cacheDirs) {
  const cachePath = path.join(userDataPath, dir);
  if (fs.existsSync(cachePath)) {
    try { fs.rmSync(cachePath, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

// Crash reports go to the app's logs folder (on Windows: %APPDATA%\Raunak's ResRescue\logs)
const logCrash = createCrashLogger({ getDir: () => app.getPath('logs') })

process.on('uncaughtException', (error) => {
  logCrash('Uncaught exception', (error && error.stack) || String(error))
});

process.on('unhandledRejection', (reason) => {
  logCrash('Unhandled rejection', (reason && reason.stack) || String(reason))
});

registerIpcHandlers({ appUrl: APP_URL })

// Every web contents (the window, the PDF viewer...): no new windows and no <webview>
app.on('web-contents-created', (_event, contents) => {
  guardWebContents(contents, openExternal)
})

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    webPreferences: secureWebPreferences(path.join(__dirname, 'preload.cjs')),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0f172a',
      symbolColor: '#f0f0f5', // We'll need to dynamically update this based on theme later if needed
      height: 32
    },
    title: `Raunak's ResRescue (v${app.getVersion()})`,
    ...(app.isPackaged ? {} : { icon: path.join(__dirname, '../build/icon.png') }),
    show: true,
    backgroundColor: '#0f172a', // Safe solid fallback color to prevent GPU crash
  })

  // The window only ever shows the app; web links open in the default browser
  guardAppNavigation(mainWindow.webContents, { appUrl: APP_URL, openExternal })

  // Load the Vite-built app
  mainWindow.loadFile(APP_INDEX)

  // Native Context Menu for Copy/Paste
  mainWindow.webContents.on('context-menu', (event, params) => {
    const menu = new Menu()

    if (params.isEditable) {
      menu.append(new MenuItem({ role: 'cut' }))
      menu.append(new MenuItem({ role: 'copy' }))
      menu.append(new MenuItem({ role: 'paste' }))
      menu.append(new MenuItem({ type: 'separator' }))
      menu.append(new MenuItem({ role: 'selectAll' }))
    } else if (params.selectionText.trim().length > 0) {
      menu.append(new MenuItem({ role: 'copy' }))
      menu.append(new MenuItem({ type: 'separator' }))
      menu.append(new MenuItem({ role: 'selectAll' }))
    }

    if (menu.items.length > 0) {
      menu.popup({ window: mainWindow })
    }
  })

  // Window Focus Events for UI Dimming
  mainWindow.on('blur', () => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-blur')
    }
  })

  mainWindow.on('focus', () => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window-focus')
    }
  })
}

// Watch OS Theme changes
nativeTheme.on('updated', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('theme-changed', nativeTheme.shouldUseDarkColors ? 'dark' : 'light')
  }
})

app.whenReady().then(() => {
  hardenSession(session.defaultSession)
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

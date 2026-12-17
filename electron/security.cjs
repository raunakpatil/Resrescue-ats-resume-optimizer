'use strict'
// Renderer security settings and guards (see https://www.electronjs.org/docs/latest/tutorial/security).
const { isSafeExternalUrl, isAppUrl } = require('./validation.cjs')

// Copy Plain Text uses the clipboard; nothing else in the app needs a browser permission.
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write'])

function secureWebPreferences(preloadPath) {
  return {
    preload: preloadPath,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
  }
}

/** Denies every permission request (camera, location, notifications...) except clipboard writes. */
function hardenSession(session) {
  session.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(ALLOWED_PERMISSIONS.has(permission))
  })
  session.setPermissionCheckHandler((_contents, permission) => ALLOWED_PERMISSIONS.has(permission))
}

/** Any web contents: no new windows (web links open in the default browser) and no <webview>. */
function guardWebContents(contents, openExternal) {
  contents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) openExternal(url)
    return { action: 'deny' }
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())
}

/** The app window also never navigates away from the app's own page. */
function guardAppNavigation(contents, { appUrl, openExternal }) {
  const keepInApp = (event, url) => {
    if (isAppUrl(url, appUrl)) return
    event.preventDefault()
    if (isSafeExternalUrl(url)) openExternal(url)
  }
  contents.on('will-navigate', keepInApp)
  contents.on('will-redirect', keepInApp)
}

module.exports = {
  ALLOWED_PERMISSIONS,
  secureWebPreferences,
  hardenSession,
  guardWebContents,
  guardAppNavigation,
}

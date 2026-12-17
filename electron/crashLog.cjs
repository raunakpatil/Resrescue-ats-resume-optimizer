'use strict'
// Crash reports go to the app's own logs folder (on Windows: %APPDATA%\Raunak's ResRescue\logs),
// not the Desktop. The log is rotated once it passes maxBytes.
const fs = require('fs')
const path = require('path')

function createCrashLogger({ getDir, maxBytes = 1024 * 1024, now = () => new Date() }) {
  return function logCrash(title, detail) {
    try {
      const dir = getDir()
      fs.mkdirSync(dir, { recursive: true })
      const file = path.join(dir, 'crash.log')
      try {
        if (fs.statSync(file).size > maxBytes) fs.renameSync(file, `${file}.old`)
      } catch {
        // no log yet
      }
      fs.appendFileSync(file, `[${now().toISOString()}] ${title}\n${detail}\n\n`)
      return file
    } catch {
      return null // never let crash logging crash the app
    }
  }
}

module.exports = { createCrashLogger }

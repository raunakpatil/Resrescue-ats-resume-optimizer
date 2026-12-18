'use strict'
// Main-process handlers for the renderer's window.electronAPI calls (see preload.cjs).
// Every call must come from the app's own page, and its input is checked before use.
const { app, ipcMain, nativeTheme, safeStorage } = require('electron')
const path = require('path')
const fs = require('fs')
const { execFile } = require('child_process')
const v = require('./validation.cjs')
const { createApiKeyStore } = require('./apiKeyStore.cjs')
const { createApplicationsStore } = require('./applicationsStore.cjs')
const { createProfileStore } = require('./profileStore.cjs')
const { extractPdfText } = require('./pdfText.cjs')

const SCRAPER_TIMEOUT_MS = 3 * 60 * 1000

function registerIpcHandlers({ appUrl }) {
  const handle = (channel, handler) => {
    ipcMain.handle(channel, (event, ...args) => {
      if (!v.isTrustedSender(event, appUrl)) {
        throw new Error(`Blocked "${channel}" from a page outside the app`)
      }
      return handler(...args)
    })
  }

  const resRescueFolder = () => {
    const folder = path.join(app.getPath('documents'), 'ResRescue')
    fs.mkdirSync(folder, { recursive: true })
    return folder
  }
  const applications = createApplicationsStore({
    getDir: () => path.join(resRescueFolder(), 'applications'),
    getLegacyHistoryFile: () => path.join(resRescueFolder(), 'resume-history.json'),
  })
  const profile = createProfileStore({ getFilePath: () => path.join(resRescueFolder(), 'profile.json') })

  const apiKeyStore = createApiKeyStore({
    getFilePath: () => path.join(app.getPath('userData'), 'gemini-api-key.bin'),
    safeStorage,
  })

  // Text of an uploaded resume PDF
  handle('parse-pdf', async (data) => {
    try {
      const buffer = v.toBoundedBuffer(data, v.MAX_PDF_BYTES)
      if (!v.isPdf(buffer)) throw new Error('This file is not a PDF')
      return await extractPdfText(buffer)
    } catch (err) {
      console.error('PDF parsing error in main process:', err)
      throw new Error(err.message)
    }
  })

  // Job applications for the tracker board (Documents/ResRescue/applications)
  handle('applications:list', () => applications.list())
  handle('applications:get', (id) => applications.get(id))
  handle('applications:save', (record) => applications.save(record))
  handle('applications:update', (id, patch) => applications.update(id, patch))
  handle('applications:remove', (ids) => applications.remove(ids))

  // Master career profile (Documents/ResRescue/profile.json)
  handle('profile:get', () => profile.get())
  handle('profile:set', (input) => profile.set(input))
  handle('profile:clear', () => profile.clear())

  // Saves the finished resume PDF into Documents/ResRescue
  handle('save-pdf-to-disk', async (payload) => {
    try {
      const buffer = v.toBoundedBuffer(payload && payload.buffer, v.MAX_PDF_BYTES)
      if (!v.isPdf(buffer)) throw new Error('Refusing to save a file that is not a PDF')
      const filePath = path.join(resRescueFolder(), v.sanitizePdfFilename(payload && payload.filename))
      fs.writeFileSync(filePath, buffer)
      return filePath
    } catch (err) {
      console.error('Error saving PDF to disk:', err)
      throw err
    }
  })

  // Job search through the bundled JobSpy scraper
  handle('scrape-jobs', async (config) => {
    const settings = v.validateScrapeConfig(config)
    const executablePath = app.isPackaged
      ? path.join(process.resourcesPath, 'bin', 'scraper.exe')
      : path.join(__dirname, '..', 'bin', 'scraper.exe')

    return new Promise((resolve, reject) => {
      execFile(
        executablePath,
        [JSON.stringify(settings)],
        { maxBuffer: 10 * 1024 * 1024, timeout: SCRAPER_TIMEOUT_MS, windowsHide: true },
        (error, stdout, stderr) => {
          if (error) {
            console.error('Scraper error:', error, stderr)
            try {
              const parsed = JSON.parse(stdout)
              if (parsed && parsed.error) return reject(new Error(parsed.error))
            } catch {
              // fall through
            }
            if (error.killed) return reject(new Error('The job search took too long. Please try again.'))
            return reject(new Error(`Failed to run scraper: ${stderr || error.message}`))
          }
          try {
            const parsed = JSON.parse(stdout)
            if (parsed.error) reject(new Error(parsed.error))
            else resolve(Array.isArray(parsed.jobs) ? parsed.jobs : [])
          } catch {
            console.error('Failed to parse stdout:', stdout)
            reject(new Error('Invalid response from scraper'))
          }
        }
      )
    })
  })

  // Theme
  handle('theme:get', () => (nativeTheme.shouldUseDarkColors ? 'dark' : 'light'))
  handle('theme:set-source', (source) => {
    if (!v.isThemeSource(source)) throw new Error('Unknown theme')
    nativeTheme.themeSource = source
  })
  handle('get-prefers-reduced-motion', () => app.accessibilitySupportEnabled)

  // Gemini API key, encrypted at rest. When the OS has no encryption available (some Linux setups),
  // `available` is false and the renderer keeps its previous storage.
  handle('api-key:get', () => {
    const available = apiKeyStore.isAvailable()
    return { available, key: available ? apiKeyStore.get() : '' }
  })
  handle('api-key:set', (key) => {
    apiKeyStore.set(v.validateApiKeyInput(key))
    return true
  })
  handle('api-key:clear', () => {
    apiKeyStore.clear()
    return true
  })
}

module.exports = { registerIpcHandlers }

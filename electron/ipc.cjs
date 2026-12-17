'use strict'
// Main-process handlers for the renderer's window.electronAPI calls (see preload.cjs).
// Every call must come from the app's own page, and its input is checked before use.
const { app, ipcMain, nativeTheme, safeStorage } = require('electron')
const path = require('path')
const fs = require('fs')
const { execFile } = require('child_process')
const v = require('./validation.cjs')
const { createApiKeyStore, writeFileAtomic } = require('./apiKeyStore.cjs')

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
  const historyFile = () => path.join(resRescueFolder(), 'resume-history.json')

  const apiKeyStore = createApiKeyStore({
    getFilePath: () => path.join(app.getPath('userData'), 'gemini-api-key.bin'),
    safeStorage,
  })

  // Text of an uploaded resume PDF
  handle('parse-pdf', async (data) => {
    try {
      const buffer = v.toBoundedBuffer(data, v.MAX_PDF_BYTES)
      if (!v.isPdf(buffer)) throw new Error('This file is not a PDF')
      const pdfParse = require('pdf-parse')
      const parsed = await pdfParse(v.toPdfParseInput(buffer))
      return parsed.text.trim()
    } catch (err) {
      console.error('PDF parsing error in main process:', err)
      throw new Error(err.message)
    }
  })

  // Resume history (Documents/ResRescue/resume-history.json)
  handle('history:load', async () => {
    try {
      const file = historyFile()
      if (!fs.existsSync(file)) return []
      const data = JSON.parse(fs.readFileSync(file, 'utf-8'))
      return Array.isArray(data) ? data : []
    } catch (err) {
      console.error('Error loading history:', err)
      return []
    }
  })

  handle('history:save', async (historyData) => {
    try {
      if (!Array.isArray(historyData)) throw new Error('History must be a list')
      const json = JSON.stringify(historyData, null, 2)
      if (Buffer.byteLength(json) > v.MAX_HISTORY_BYTES) throw new Error('History is too large to save')
      writeFileAtomic(historyFile(), json) // a crash mid-write can't corrupt the file
      return true
    } catch (err) {
      console.error('Error saving history:', err)
      return false
    }
  })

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

'use strict'
// The Gemini API key, encrypted at rest with Electron's safeStorage (DPAPI on Windows, Keychain on
// macOS, the system keyring on Linux). Only this Windows/macOS/Linux user can decrypt it.
const fs = require('fs')
const path = require('path')

function writeFileAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const temp = `${filePath}.${process.pid}.tmp`
  fs.writeFileSync(temp, data)
  fs.renameSync(temp, filePath)
}

function createApiKeyStore({ getFilePath, safeStorage }) {
  return {
    isAvailable() {
      return safeStorage.isEncryptionAvailable()
    },
    get() {
      const filePath = getFilePath()
      if (!fs.existsSync(filePath)) return ''
      try {
        return safeStorage.decryptString(fs.readFileSync(filePath))
      } catch (err) {
        console.error('Could not decrypt the saved API key:', err)
        return ''
      }
    },
    set(key) {
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Encrypted storage is not available on this system')
      }
      writeFileAtomic(getFilePath(), safeStorage.encryptString(key))
    },
    clear() {
      fs.rmSync(getFilePath(), { force: true })
    },
  }
}

module.exports = { createApiKeyStore, writeFileAtomic }

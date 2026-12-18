'use strict'
// The master career profile: the user's full resume text, saved once and reused for every application,
// plus the structured version the resume parser made of it (so it isn't parsed again for each job).
// Stored in Documents/ResRescue/profile.json.
const fs = require('fs')
const { writeFileAtomic } = require('./apiKeyStore.cjs')

const MAX_PROFILE_TEXT = 100000
const MAX_PROFILE_BYTES = 2 * 1024 * 1024

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function toParsedCache(parsed) {
  if (!isPlainObject(parsed)) return null
  if (typeof parsed.key !== 'string' || !parsed.key || parsed.key.length > 200) return null
  if (!isPlainObject(parsed.resume)) return null
  return { key: parsed.key, resume: parsed.resume }
}

function createProfileStore({ getFilePath }) {
  return {
    /** { text, updatedAt, parsed } or null when no profile is saved. */
    get() {
      const file = getFilePath()
      if (!fs.existsSync(file)) return null
      try {
        const data = JSON.parse(fs.readFileSync(file, 'utf-8'))
        if (!isPlainObject(data) || typeof data.text !== 'string') return null
        return {
          text: data.text,
          updatedAt: Number.isFinite(data.updatedAt) ? data.updatedAt : null,
          parsed: toParsedCache(data.parsed),
        }
      } catch (err) {
        console.error('Could not read the saved profile:', err)
        return null
      }
    },

    set(input) {
      if (!isPlainObject(input) || typeof input.text !== 'string') throw new Error('Invalid profile')
      const text = input.text.trim()
      if (!text) throw new Error('The profile is empty')
      if (text.length > MAX_PROFILE_TEXT) throw new Error('The profile is too long')
      const profile = {
        version: 1,
        text,
        updatedAt: Date.now(),
        parsed: toParsedCache(input.parsed),
      }
      const json = JSON.stringify(profile, null, 2)
      if (Buffer.byteLength(json) > MAX_PROFILE_BYTES) throw new Error('The profile is too large to save')
      writeFileAtomic(getFilePath(), json)
      return { text: profile.text, updatedAt: profile.updatedAt, parsed: profile.parsed }
    },

    clear() {
      fs.rmSync(getFilePath(), { force: true })
      return true
    },
  }
}

module.exports = { createProfileStore, MAX_PROFILE_TEXT }

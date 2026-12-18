'use strict'
// Job applications for the tracker board: a small index (status, company, title, dates, notes) plus
// one file per application holding its resume and results, in Documents/ResRescue/applications.
// Moving a card or editing a note rewrites only the index; saving resume edits rewrites only that
// application's file. (The old history kept everything in one file, rewritten on every change.)
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { writeFileAtomic } = require('./apiKeyStore.cjs')

const STATUSES = ['saved', 'applied', 'interview', 'offer', 'closed']
const MAX_APPLICATIONS = 500
const MAX_RECORD_BYTES = 5 * 1024 * 1024
const MAX_JOB_DESCRIPTION = 20000
const ID_PATTERN = /^[A-Za-z0-9_-]{6,64}$/

// Text fields of an index entry and their maximum lengths
const TEXT_FIELDS = { companyName: 200, jobTitle: 300, jobUrl: 2000, template: 40, mode: 10, notes: 5000 }

// Pipeline outputs worth keeping; intermediate agent outputs are dropped once the resume is assembled.
const RESULT_KEYS = [
  'jdAnalysis',
  'parsedResume',
  'gapAnalysis',
  'finalResume',
  'atsScore',
  'keywordLock',
  'coverLetter',
  'interviewTips',
  'projectSuggestions',
  'errors',
]

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isApplicationId = (id) => typeof id === 'string' && ID_PATTERN.test(id)
const toTimestamp = (value, fallback) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback)
const toScore = (value) => (Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : null)

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLength)
}

/** The parts of a pipeline result the app shows later. */
function compactResult(result) {
  if (!isPlainObject(result)) return null
  const compact = {}
  for (const key of RESULT_KEYS) {
    if (result[key] !== undefined && result[key] !== null) compact[key] = result[key]
  }
  if (!compact.finalResume && isPlainObject(result.assembledResume)) compact.finalResume = result.assembledResume
  return compact
}

/** An index entry built from untrusted input; unknown fields are dropped and lengths capped. */
function toIndexEntry(input, existing) {
  const now = Date.now()
  const entry = {
    id: existing ? existing.id : input.id,
    status: STATUSES.includes(input.status) ? input.status : existing ? existing.status : 'saved',
    createdAt: existing ? existing.createdAt : toTimestamp(input.createdAt, now),
    updatedAt: now,
    score: input.score !== undefined ? toScore(input.score) : existing ? existing.score : null,
    baselineScore:
      input.baselineScore !== undefined ? toScore(input.baselineScore) : existing ? existing.baselineScore : null,
  }
  for (const [field, maxLength] of Object.entries(TEXT_FIELDS)) {
    entry[field] = input[field] !== undefined ? cleanText(input[field], maxLength) : existing ? existing[field] : ''
  }
  return entry
}

function createApplicationsStore({ getDir, getLegacyHistoryFile }) {
  const dir = () => {
    const folder = getDir()
    fs.mkdirSync(folder, { recursive: true })
    return folder
  }
  const indexFile = () => path.join(dir(), 'index.json')
  const recordFile = (id) => path.join(dir(), `${id}.json`)

  const writeIndex = (items) => writeFileAtomic(indexFile(), JSON.stringify({ version: 1, items }, null, 2))

  const writeRecord = (id, { result, review, jobDescription }) => {
    const json = JSON.stringify({ id, result: compactResult(result), review: review ?? null, jobDescription })
    if (Buffer.byteLength(json) > MAX_RECORD_BYTES) throw new Error('This application is too large to save')
    writeFileAtomic(recordFile(id), json)
  }

  // Older versions kept every resume in one history file. Import it once, then rename it.
  function migrateLegacyHistory() {
    const legacyFile = getLegacyHistoryFile && getLegacyHistoryFile()
    if (!legacyFile || !fs.existsSync(legacyFile)) return []
    let entries
    try {
      entries = JSON.parse(fs.readFileSync(legacyFile, 'utf-8'))
    } catch (err) {
      console.error('Could not read the old resume history; leaving it in place:', err)
      return []
    }
    if (!Array.isArray(entries)) return []

    const items = []
    for (const old of entries.slice(0, MAX_APPLICATIONS)) {
      if (!isPlainObject(old)) continue
      const id = isApplicationId(old.id) ? old.id : crypto.randomUUID()
      if (items.some((item) => item.id === id)) continue
      const entry = toIndexEntry({
        id,
        status: 'saved',
        createdAt: old.timestamp,
        companyName: old.companyName,
        jobTitle: old.jobTitle,
        template: old.selectedTemplate,
        score: old.atsScore?.overall_score,
        baselineScore: old.atsScore?.baseline_score,
      })
      entry.updatedAt = entry.createdAt
      try {
        writeRecord(id, { result: old, review: null, jobDescription: '' })
        items.push(entry)
      } catch (err) {
        console.error('Skipped an old history entry:', err)
      }
    }
    writeIndex(items)
    fs.renameSync(legacyFile, legacyFile.replace(/\.json$/i, '') + '.migrated.json')
    return items
  }

  function readIndex() {
    const file = indexFile()
    if (!fs.existsSync(file)) return migrateLegacyHistory()
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf-8'))
      const items = Array.isArray(data?.items) ? data.items : []
      return items.filter((item) => isPlainObject(item) && isApplicationId(item.id))
    } catch (err) {
      console.error('Could not read the applications index:', err)
      throw new Error('Your saved applications could not be read')
    }
  }

  function readRecord(id) {
    try {
      const data = JSON.parse(fs.readFileSync(recordFile(id), 'utf-8'))
      return isPlainObject(data) ? data : {}
    } catch (err) {
      if (err.code !== 'ENOENT') console.error(`Could not read application ${id}:`, err)
      return {}
    }
  }

  const requireId = (id) => {
    if (!isApplicationId(id)) throw new Error('Unknown application')
    return id
  }

  return {
    /** Index entries, most recently updated first. */
    list() {
      return readIndex().sort((a, b) => b.updatedAt - a.updatedAt)
    },

    /** One application with its resume and results, or null. */
    get(id) {
      requireId(id)
      const entry = readIndex().find((item) => item.id === id)
      if (!entry) return null
      const details = readRecord(id)
      return {
        ...entry,
        result: details.result ?? null,
        review: details.review ?? null,
        jobDescription: details.jobDescription ?? '',
      }
    },

    /**
     * Creates an application (needs `result`), or updates an existing one's index fields and any of
     * `result`, `review` and `jobDescription` that are given; the others are kept. Returns its index entry.
     */
    save(input) {
      if (!isPlainObject(input)) throw new Error('Invalid application')
      const id = input.id === undefined ? crypto.randomUUID() : requireId(input.id)
      if (input.review !== undefined && input.review !== null && !isPlainObject(input.review)) {
        throw new Error('Invalid review')
      }
      const items = readIndex()
      const index = items.findIndex((item) => item.id === id)
      if (index === -1 && items.length >= MAX_APPLICATIONS) {
        throw new Error(`You have ${MAX_APPLICATIONS} saved applications. Delete some to save more.`)
      }
      const existing = index === -1 ? {} : readRecord(id)
      const result = input.result !== undefined ? input.result : existing.result
      if (!isPlainObject(result)) throw new Error('An application needs its results')

      const entry = toIndexEntry({ ...input, id }, index === -1 ? null : items[index])
      writeRecord(id, {
        result,
        review: input.review !== undefined ? input.review : (existing.review ?? null),
        jobDescription:
          input.jobDescription !== undefined
            ? cleanText(input.jobDescription, MAX_JOB_DESCRIPTION)
            : (existing.jobDescription ?? ''),
      })
      if (index === -1) items.push(entry)
      else items[index] = entry
      writeIndex(items)
      return entry
    },

    /** Changes index fields only (status, notes, company, title, link, template). */
    update(id, patch) {
      requireId(id)
      if (!isPlainObject(patch)) throw new Error('Invalid change')
      if (patch.status !== undefined && !STATUSES.includes(patch.status)) throw new Error('Unknown status')
      const items = readIndex()
      const index = items.findIndex((item) => item.id === id)
      if (index === -1) throw new Error('Unknown application')
      const allowed = {}
      for (const field of ['status', ...Object.keys(TEXT_FIELDS)]) {
        if (patch[field] !== undefined) allowed[field] = patch[field]
      }
      items[index] = toIndexEntry(allowed, items[index])
      writeIndex(items)
      return items[index]
    },

    remove(ids) {
      if (!Array.isArray(ids) || !ids.every(isApplicationId)) throw new Error('Unknown application')
      const items = readIndex()
      const keep = items.filter((item) => !ids.includes(item.id))
      writeIndex(keep)
      for (const id of ids) fs.rmSync(recordFile(id), { force: true })
      return true
    },
  }
}

module.exports = {
  createApplicationsStore,
  compactResult,
  isApplicationId,
  STATUSES,
  MAX_APPLICATIONS,
  MAX_RECORD_BYTES,
}

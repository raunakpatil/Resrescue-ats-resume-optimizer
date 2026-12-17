'use strict'
// Input checks for the main process. Nothing here imports Electron, so it can be unit-tested in Node.
const path = require('path')
const { fileURLToPath } = require('url')

const MAX_PDF_BYTES = 25 * 1024 * 1024
const MAX_HISTORY_BYTES = 50 * 1024 * 1024
const MAX_API_KEY_LENGTH = 200
const THEME_SOURCES = new Set(['light', 'dark', 'system'])
const JOB_SITES = new Set(['indeed', 'linkedin', 'glassdoor', 'zip_recruiter', 'google'])
const JOB_TYPES = new Set(['', 'fulltime', 'parttime', 'contract', 'internship'])
const WINDOWS_RESERVED_NAMES = /^(con|prn|aux|nul|com\d|lpt\d)$/i

/** Only web links may leave the app: no file:, smb:, ms-msdt: or other protocol handlers. */
function isSafeExternalUrl(url) {
  try {
    const { protocol } = new URL(url)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

function toFilePath(url) {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'file:') return null
    parsed.hash = ''
    parsed.search = ''
    return path.resolve(fileURLToPath(parsed))
  } catch {
    return null
  }
}

/** True when `url` is the app's own page (same file; any hash or query). */
function isAppUrl(url, appUrl, platform = process.platform) {
  const a = toFilePath(url)
  const b = toFilePath(appUrl)
  if (!a || !b) return false
  return platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
}

/** IPC calls are only accepted from the app's own page, not from frames or anything it navigated to. */
function isTrustedSender(event, appUrl) {
  const url = event && event.senderFrame && event.senderFrame.url
  return Boolean(url) && isAppUrl(url, appUrl)
}

/** A plain "Name_Role_Resume.pdf" file name: no folders, odd characters or Windows device names. */
function sanitizePdfFilename(name) {
  const base = path.win32.basename(path.posix.basename(String(name || ''))).replace(/\.pdf$/i, '')
  let safe = base
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[.\s_]+|[.\s]+$/g, '')
    .slice(0, 120)
  if (!safe) safe = 'Resume'
  if (WINDOWS_RESERVED_NAMES.test(safe)) safe = `_${safe}`
  return `${safe}.pdf`
}

/** Binary data from the renderer as a Buffer, refusing empty or oversized input. */
function toBoundedBuffer(data, maxBytes) {
  let buffer
  if (Buffer.isBuffer(data)) buffer = data
  else if (data instanceof Uint8Array) buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  else if (data instanceof ArrayBuffer) buffer = Buffer.from(data)
  else throw new Error('Expected binary file data')
  if (buffer.length === 0) throw new Error('The file is empty')
  if (buffer.length > maxBytes) throw new Error(`The file is larger than ${Math.round(maxBytes / (1024 * 1024))} MB`)
  return buffer
}

function isPdf(buffer) {
  return buffer.subarray(0, 5).toString('latin1') === '%PDF-'
}

/**
 * pdf-parse input that its bundled pdf.js (1.10) can always read. pdf.js copies a Node Buffer with
 * `new Buffer(...)`, which puts files under 4 KB in Node's shared memory pool, and then reads parts of
 * the PDF from the start of that pool, failing at random with "bad XRef entry". A plain Uint8Array is
 * copied into memory of its own instead.
 */
function toPdfParseInput(buffer) {
  return new Uint8Array(buffer)
}

function isThemeSource(value) {
  return THEME_SOURCES.has(value)
}

function validateApiKeyInput(key) {
  if (typeof key !== 'string') throw new Error('The API key must be text')
  const trimmed = key.trim()
  // API keys are printable ASCII with no spaces
  if (!trimmed || trimmed.length > MAX_API_KEY_LENGTH || !/^[!-~]+$/.test(trimmed)) {
    throw new Error('That does not look like an API key')
  }
  return trimmed
}

/** The job search settings the scraper accepts, rebuilt from known fields only. */
function validateScrapeConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid search settings')

  const text = (value, field) => {
    if (value == null) return ''
    if (typeof value !== 'string' || value.length > 200) throw new Error(`Invalid ${field}`)
    return value.trim()
  }
  const role = text(config.role, 'role')
  if (!role) throw new Error('Enter a role to search for')

  const jobType = config.job_type == null ? '' : config.job_type
  if (!JOB_TYPES.has(jobType)) throw new Error('Invalid job type')

  const hours = config.hours_old == null ? '' : String(config.hours_old)
  if (hours !== '' && !(/^\d{1,4}$/.test(hours) && Number(hours) > 0)) throw new Error('Invalid posting age')

  const sites = Array.isArray(config.sites) ? [...new Set(config.sites)] : []
  if (sites.length === 0 || sites.some((site) => !JOB_SITES.has(site))) throw new Error('Invalid job sites')

  return {
    role,
    location: text(config.location, 'location'),
    is_remote: config.is_remote === true,
    easy_apply: config.easy_apply === true,
    job_type: jobType,
    hours_old: hours,
    sites,
  }
}

module.exports = {
  MAX_PDF_BYTES,
  MAX_HISTORY_BYTES,
  isSafeExternalUrl,
  isAppUrl,
  isTrustedSender,
  sanitizePdfFilename,
  toBoundedBuffer,
  isPdf,
  toPdfParseInput,
  isThemeSource,
  validateApiKeyInput,
  validateScrapeConfig,
}
